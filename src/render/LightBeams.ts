import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE_GLSL } from './noiseGlsl';

/** haz conico; angle en radianes desde la vertical y sway su balanceo. */
interface BeamSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly length: number;
  readonly spread: number;
  readonly angle: number;
  readonly sway: number;
  readonly color: number;
  readonly power: number;
}

const VIOLET = 0x8f4dff;
const MAGENTA = 0xff48b4;
const COOL = 0x7fb0ff;

/** los seis focos cuelgan de la viga del escenario modelado en blender. */
const STAGE_BEAMS: readonly BeamSpec[] = Array.from({ length: 6 }, (_, index) => ({
  x: 58.7 + index * 2.52, y: 6.1, z: -3.15, length: 6.4, spread: 1.7, angle: 0, sway: 0.26,
  color: index % 2 ? VIOLET : MAGENTA, power: 0.5,
}));

const BEAMS: readonly BeamSpec[] = [
  ...STAGE_BEAMS,
  { x: 27.6, y: 7.2, z: -3.4, length: 9, spread: 3, angle: 0.24, sway: 0, color: COOL, power: 0.3 },
  { x: 83, y: 10, z: -3.4, length: 9, spread: 3, angle: -0.2, sway: 0, color: COOL, power: 0.3 },
  { x: 109, y: 16.2, z: -3.4, length: 9.5, spread: 3.2, angle: 0.22, sway: 0, color: COOL, power: 0.3 },
  { x: 130, y: 16.2, z: -3.4, length: 9.5, spread: 3.2, angle: -0.2, sway: 0, color: COOL, power: 0.3 },
  { x: 143, y: 16.4, z: -3.4, length: 9.5, spread: 3.4, angle: 0, sway: 0.2, color: MAGENTA, power: 0.34 },
  // reflectores que barren el cielo desde la avenida.
  { x: 36, y: -14, z: -26, length: 62, spread: 7, angle: 2.8, sway: 0.24, color: COOL, power: 0.2 },
  { x: 74, y: -14, z: -28, length: 66, spread: 7, angle: 3.45, sway: 0.28, color: VIOLET, power: 0.26 },
  { x: 118, y: -10, z: -26, length: 66, spread: 7, angle: 2.85, sway: 0.26, color: COOL, power: 0.2 },
];

const VERTEX = /* glsl */ `
uniform float uTime;
attribute vec3 origin;
attribute vec3 swing;
attribute vec4 tint;
varying vec2 vPlane;
varying vec3 vWorld;
varying vec4 vTint;
void main() {
  float angle = swing.x + sin(uTime * 0.7 + swing.z) * swing.y;
  float c = cos(angle);
  float s = sin(angle);
  vWorld = origin + vec3(position.x * c - position.y * s, position.x * s + position.y * c, 0.0);
  vPlane = uv;
  vTint = tint;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vPlane;
varying vec3 vWorld;
varying vec4 vTint;
${NOISE_GLSL}
void main() {
  // el trapecio se deforma al interpolar: el ancho real viaja en la coordenada horizontal.
  float across = 1.0 - abs(vPlane.x);
  float along = 1.0 - vPlane.y;
  float body = across * across * (3.0 - 2.0 * across);
  float fade = pow(max(0.0, 1.0 - along), 1.5) * smoothstep(0.0, 0.03, along);
  float dust = 0.55 + 0.75 * fbm(vec3(vWorld.xy * vec2(0.8, 0.5) + vec2(uTime * 0.25, uTime * 0.12), uTime * 0.1));
  gl_FragColor = vec4(vTint.rgb * body * fade * dust * vTint.a, 1.0);
}`;

const SLICES = 8;

function createBeam(spec: BeamSpec, index: number): THREE.BufferGeometry {
  // las franjas evitan el quiebre diagonal de un trapecio de dos triangulos.
  const cone = new THREE.PlaneGeometry(2, spec.length, 2, SLICES).translate(0, -spec.length / 2, 0);
  const { position, uv } = cone.attributes;
  const { count } = position;
  const origin = new Float32Array(count * 3);
  const swing = new Float32Array(count * 3);
  const tint = new Float32Array(count * 4);
  const color = new THREE.Color(spec.color);
  for (let i = 0; i < count; i++) {
    const side = position.getX(i);
    const along = -position.getY(i) / spec.length;
    position.setX(i, side * (0.13 + along * spec.spread));
    uv.setXY(i, side, 1 - along);
    origin.set([spec.x, spec.y, spec.z], i * 3);
    swing.set([spec.angle, spec.sway, index * 1.7], i * 3);
    tint.set([color.r, color.g, color.b, spec.power], i * 4);
  }
  cone.setAttribute('origin', new THREE.BufferAttribute(origin, 3));
  cone.setAttribute('swing', new THREE.BufferAttribute(swing, 3));
  cone.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  return cone.deleteAttribute('normal');
}

/** haces visibles en la lluvia: un solo dibujo aditivo, sin trazar rayos en el volumen. */
export class LightBeams {
  readonly mesh: THREE.Mesh;
  private readonly time = { value: 0 };

  constructor() {
    this.mesh = new THREE.Mesh(mergeGeometries(BEAMS.map(createBeam)), new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTime: this.time },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    // el balanceo ocurre en la gpu y la caja calculada no lo contempla.
    this.mesh.frustumCulled = false;
  }

  update(time: number): void {
    this.time.value = time;
  }
}
