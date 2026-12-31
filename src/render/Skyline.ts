import * as THREE from 'three';
import { createRandom } from '../core/math';
import { NOISE_GLSL } from './noiseGlsl';

const BUILDING_COUNT = 190;
/** cuerpo, dos retiros superiores y aguja: la silueta escalonada del videoclip. */
const TIERS = [
  { width: 1, rise: 0 },
  { width: 0.74, rise: 0.10 },
  { width: 0.46, rise: 0.17 },
  { width: 0.05, rise: 0.36 },
] as const;
/** cada capa mas lejana es mas alta y mas azul: eso construye la profundidad. */
const LAYERS = [
  { z: -19, spread: 5, minTop: -8, maxTop: 1, width: 6 },
  { z: -34, spread: 9, minTop: -3, maxTop: 15, width: 7.5 },
  { z: -62, spread: 14, minTop: 4, maxTop: 36, width: 11 },
] as const;

const VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec3 vFace;
varying vec2 vEdge;
varying vec2 vSize;
varying float vSeed;
attribute float seed;
void main() {
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vFace = normal;
  vEdge = position.xy;
  vSize = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
  vSeed = seed;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = /* glsl */ `
uniform float uFlash;
uniform float uPower;
varying vec3 vWorld;
varying vec3 vFace;
varying vec2 vEdge;
varying vec2 vSize;
varying float vSeed;
${NOISE_GLSL}
void main() {
  float side = step(0.5, abs(vFace.x));
  float far = clamp((-vWorld.z - 14.0) / 70.0, 0.0, 1.0);
  vec2 surface = vec2(mix(vWorld.x, vWorld.z, side), vWorld.y);
  vec2 pane = vec2(0.17 + fract(vSeed * 7.0) * 0.16, 0.34) * (1.0 + far * 0.9);
  vec2 grid = surface / pane;
  vec2 cell = floor(grid);
  vec2 local = fract(grid);
  // lejos las ventanas miden menos que un pixel: se promedian para evitar parpadeo.
  float blur = clamp(max(fwidth(grid.x), fwidth(grid.y)) * 1.3, 0.0, 1.0);
  vec2 edge = smoothstep(0.12, 0.22, local) * (1.0 - smoothstep(0.66, 0.78, local));
  float window = mix(edge.x * edge.y, 0.3, blur);
  // las oficinas se encienden por tramos de piso, no de a una ventana suelta.
  float office = hash13(vec3(floor(cell.x / 5.0), cell.y, vSeed * 53.0));
  float random = hash13(vec3(cell, vSeed * 91.0));
  float lit = step(0.60, office) * step(0.22, random) + step(0.93, random) * 0.6;
  float glow = lit * window * (0.35 + 0.65 * hash13(vec3(cell.yx, vSeed)));
  vec3 cool = mix(vec3(0.30, 0.62, 1.0), vec3(0.80, 0.93, 1.0), hash13(vec3(cell, 3.0)));
  vec3 pink = vec3(1.0, 0.38, 0.86);
  vec3 tint = mix(cool, pink, step(0.80, fract(vSeed * 3.7)) * 0.8);
  tint = mix(tint, vec3(1.0, 0.78, 0.52), step(0.95, random));
  // la cara lateral recibe el resplandor de la avenida y separa los volumenes.
  vec3 base = mix(vec3(0.006, 0.008, 0.020), vec3(0.016, 0.026, 0.07), side);
  base += uFlash * vec3(0.10, 0.14, 0.28) * (0.35 + side);
  vec3 color = base + tint * glow * 0.34 * mix(0.05, 1.0, uPower) * (1.0 - step(0.5, vFace.y));
  // algunos edificios llevan el contorno de neon rosado de la referencia.
  vec2 rim = (0.5 - abs(vEdge)) * vSize;
  float outline = smoothstep(0.10, 0.03, rim.x) + smoothstep(0.10, 0.03, (0.5 - vEdge.y) * vSize.y);
  color += pink * outline * step(0.88, vSeed) * (1.0 - side) * 0.75 * uPower;
  color = mix(color, vec3(0.010, 0.020, 0.075) * (1.0 + uFlash), far * 0.6);
  float haze = smoothstep(5.0, -14.0, vWorld.y);
  // la avenida alterna zonas magenta y cian, como si cada cuadra tuviera sus propios carteles.
  float district = valueNoise(vec3(vWorld.x * 0.045, 4.0, 1.0));
  vec3 street = mix(vec3(0.02, 0.07, 0.17), vec3(0.13, 0.02, 0.15), smoothstep(0.35, 0.65, district));
  color = mix(color, street, haze * mix(0.3, 0.78, uPower));
  gl_FragColor = vec4(color, 1.0);
}`;

/** ciudad nocturna del fondo; toda la geometria sale de una sola malla instanciada. */
export class Skyline {
  readonly mesh: THREE.InstancedMesh;
  private readonly flash = { value: 0 };
  private readonly power = { value: 1 };

  constructor(minX: number, maxX: number) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uFlash: this.flash, uPower: this.power },
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, BUILDING_COUNT * TIERS.length);
    this.mesh.frustumCulled = false;
    this.placeBuildings(minX, maxX);
  }

  /** flash ilumina los edificios cuando cae un rayo lejano; power enciende ventanas y carteles. */
  setLight(flash: number, power: number): void {
    this.flash.value = flash;
    this.power.value = power;
  }

  private placeBuildings(minX: number, maxX: number): void {
    const random = createRandom(77);
    const seeds = new Float32Array(BUILDING_COUNT * TIERS.length);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < BUILDING_COUNT; i++) {
      const layer = LAYERS[i % LAYERS.length];
      const margin = -layer.z * 1.3;
      const x = minX - margin + random() * (maxX - minX + margin * 2);
      // el nivel asciende hacia el final y el horizonte lo acompana.
      const climb = THREE.MathUtils.smoothstep(x, 80, 110) * 6;
      const top = layer.minTop + random() ** 1.6 * (layer.maxTop - layer.minTop) + climb;
      const width = layer.width * (0.55 + random() * 0.7);
      const z = layer.z - random() * layer.spread;
      const depth = 5 + random() * 4;
      const seed = random();
      const isTiered = random() < 0.45;
      TIERS.forEach((tier, level) => {
        const index = i * TIERS.length + level;
        const rise = tier.rise * (layer.maxTop - layer.minTop);
        const height = level === 0 ? top + 60 : rise + 8;
        // los edificios de techo plano ocultan sus retiros con escala nula.
        const scale = level === 0 || isTiered ? 1 : 0;
        matrix.makeScale(width * tier.width * scale, height * scale, depth * tier.width * scale);
        matrix.setPosition(x, top + rise - height / 2, z);
        this.mesh.setMatrixAt(index, matrix);
        seeds[index] = seed;
      });
    }
    this.mesh.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
  }
}
