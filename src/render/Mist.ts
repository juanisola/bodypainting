import * as THREE from 'three';
import { NOISE_GLSL } from './noiseGlsl';

const VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec2 vPlane;
void main() {
  vPlane = uv;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uFlash;
varying vec3 vWorld;
varying vec2 vPlane;
${NOISE_GLSL}
void main() {
  float cloud = fbm(vec3(vWorld.x * 0.16 - uTime * 0.12, vWorld.y * 0.24, uTime * 0.06));
  float band = exp(-(vPlane.y - 0.5) * (vPlane.y - 0.5) * 9.61);
  // haces oblicuos: simulan luz volumetrica sin trazar rayos.
  float slant = vWorld.x + vWorld.y * 0.42;
  float shaft = smoothstep(0.52, 0.95, valueNoise(vec3(slant * 0.42, 3.0, uTime * 0.05)));
  float density = band * (0.4 + cloud * 0.6) + shaft * 0.22 * smoothstep(0.2, 0.7, vPlane.y);
  vec3 violet = vec3(0.30, 0.07, 0.42);
  vec3 blue = vec3(0.03, 0.17, 0.40);
  vec3 color = mix(violet, blue, smoothstep(0.3, 0.7, valueNoise(vec3(vWorld.x * 0.05, 1.0, 2.0))));
  gl_FragColor = vec4(color * (0.26 + uFlash * 0.45), clamp(density, 0.0, 1.0) * 0.55);
}`;

/**
 * bruma luminosa entre el plano de juego y la ciudad: tapa detalle del fondo
 * y deja un tono claro detras del personaje, incluso cuando viste de negro.
 */
export class Mist {
  readonly mesh: THREE.Mesh;
  private readonly uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 18), new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false,
    }));
    this.mesh.renderOrder = -5;
  }

  update(time: number, cameraX: number, cameraY: number, flash: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uFlash.value = flash;
    this.mesh.position.set(cameraX, cameraY + 0.6, -10);
  }
}
