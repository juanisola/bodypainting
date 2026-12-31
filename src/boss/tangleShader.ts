import * as THREE from 'three';
import { NOISE_GLSL } from '../render/noiseGlsl';

export interface TangleUniforms {
  readonly uTime: THREE.IUniform<number>;
  /** metros que bajo el nudo desde su lugar de descanso. */
  readonly uDrop: THREE.IUniform<number>;
  readonly uFlash: THREE.IUniform<number>;
  /** agitacion, de cero a uno. */
  readonly uRage: THREE.IUniform<number>;
  /** presencia: al morir se seca y se deshace. */
  readonly uFade: THREE.IUniform<number>;
  readonly [name: string]: THREE.IUniform<number>;
}

const SHADE = /* glsl */ `
${NOISE_GLSL}
uniform float uTime;
uniform float uFlash;
uniform float uFade;
varying vec3 vNormalView;
varying vec3 vPlace;
void main() {
  float grain = fbm(vPlace * 3.2 + vec3(0.0, -uTime * 0.35, 0.0));
  if (grain > uFade * 1.2) discard;
  vec3 n = normalize(vNormalView);
  float rim = pow(1.0 - abs(n.z), 3.2);
  float glint = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.8, 0.5)))), 38.0);
  // caucho y pintura: negro con filos de color, igual que la marea.
  vec3 color = vec3(0.010, 0.008, 0.016);
  color += mix(vec3(0.45, 0.13, 1.0), vec3(1.0, 0.25, 0.72), 0.5 + 0.5 * sin(vPlace.x * 2.0 + uTime)) * rim * 0.5;
  color += vec3(0.62, 0.68, 1.0) * glint * 0.5;
  color += vec3(0.6, 0.15, 1.0) * smoothstep(0.05, 0.0, abs(grain - 0.5)) * VEINS;
  color += vec3(1.0, 0.5, 0.8) * uFlash * 0.7;
  gl_FragColor = vec4(color, 1.0);
}`;

/** masa de pintura que hierve alrededor del nucleo. */
export const createClotMaterial = (uniforms: TangleUniforms): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms, defines: { VEINS: '0.55' }, fragmentShader: SHADE,
  vertexShader: /* glsl */ `
uniform float uTime;
uniform float uRage;
varying vec3 vNormalView;
varying vec3 vPlace;
void main() {
  float boil = sin(position.x * 5.0 + uTime * 2.3) * sin(position.y * 6.0 - uTime * 1.7) * sin(position.z * 5.0 + uTime * 1.1);
  vec3 p = position + normal * boil * (0.10 + uRage * 0.12);
  vPlace = p;
  vNormalView = normalMatrix * normalize(normal + boil * 0.4 * normalize(position.yzx + 0.001));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
});

/** cables que unen el nudo con el armazon: el extremo de abajo lo sigue cuando cae. uv.x va de punta a punta. */
export const createCableMaterial = (uniforms: TangleUniforms): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms, defines: { VEINS: '0.0' }, fragmentShader: SHADE,
  vertexShader: /* glsl */ `
uniform float uTime;
uniform float uRage;
uniform float uDrop;
varying vec3 vNormalView;
varying vec3 vPlace;
void main() {
  float along = uv.x;
  float slack = sin(along * 3.14159);
  vec3 p = position;
  p.x += sin(uTime * 1.3 + position.z * 7.0 + along * 3.0) * slack * (0.07 + uRage * 0.16);
  p.z += cos(uTime * 1.1 + position.x * 3.0) * slack * 0.06;
  p.y -= uDrop * smoothstep(0.0, 1.0, along);
  vPlace = p;
  vNormalView = normalMatrix * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
});
