import * as THREE from 'three';
import { NOISE_GLSL } from './noiseGlsl';

const VERTEX = /* glsl */ `
varying vec2 vPlane;
void main() {
  vPlane = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform float uScroll;
varying vec2 vPlane;
${NOISE_GLSL}
void main() {
  vec3 top = vec3(0.004, 0.01, 0.045);
  vec3 middle = vec3(0.012, 0.03, 0.17);
  vec3 horizon = vec3(0.20, 0.045, 0.30);
  vec3 color = mix(horizon, middle, smoothstep(0.25, 0.6, vPlane.y));
  color = mix(color, top, smoothstep(0.55, 1.0, vPlane.y));
  vec3 cloudPoint = vec3(vPlane.x * 4.0 + uScroll, vPlane.y * 7.0, uTime * 0.03);
  float cloud = smoothstep(0.42, 0.85, fbm(cloudPoint));
  color = mix(color, color * 0.4, cloud * 0.8);
  color += uFlash * vec3(0.32, 0.38, 0.75) * (0.25 + cloud);
  gl_FragColor = vec4(color, 1.0);
}`;

/** cielo a pantalla completa, dibujado detras de todo lo demas. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly uniforms = { uTime: { value: 0 }, uFlash: { value: 0 }, uScroll: { value: 0 } };

  constructor() {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    // despues de todo lo solido: las nubes solo se calculan en los pixeles que quedaron a la vista.
    this.mesh.renderOrder = 10;
  }

  update(time: number, cameraX: number, flash: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uScroll.value = cameraX * 0.008;
    this.uniforms.uFlash.value = flash;
  }
}
