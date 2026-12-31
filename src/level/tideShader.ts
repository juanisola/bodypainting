import * as THREE from 'three';
import { NOISE_GLSL } from '../render/noiseGlsl';

const VERTEX = /* glsl */ `
#define FRONT 1.75
uniform float uTime;
uniform float uSwell;
varying vec3 vWorld;
varying vec3 vUp;
varying float vDepth;
float wave(vec2 p) {
  return sin(p.x * 1.7 + uTime * 1.9) * 0.09 + sin(p.x * 3.9 - uTime * 2.7 + p.y) * 0.05 + sin(p.y * 2.3 + uTime * 1.4) * 0.05;
}
void main() {
  vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
  // la ola se apaga hacia abajo: el frente comparte borde con la superficie.
  float reach = exp(position.y * 1.6) * (0.5 + uSwell * 0.9);
  world.y += wave(world.xz) * reach;
  float slope = (wave(world.xz + vec2(0.05, 0.0)) - wave(world.xz)) / 0.05;
  vUp = normalize(vec3(-slope * reach, 1.0, 0.0));
  // distancia al borde de adelante, por arriba o por el frente: ahi corre el filo de luz.
  vDepth = max(0.0, FRONT - position.z) - position.y;
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uSwell;
varying vec3 vWorld;
varying vec3 vUp;
varying float vDepth;
${NOISE_GLSL}
void main() {
  // negro casi puro: lo que lo vuelve liquido son los brillos que corren por la superficie.
  float flow = fbm(vec3(vWorld.x * 0.9, vWorld.y * 0.35 - uTime * 0.22, uTime * 0.12 + vWorld.z));
  float vein = smoothstep(0.045, 0.0, abs(flow - 0.5)) * exp(-vDepth * 0.35);
  float rim = exp(-vDepth * 7.0);
  float glint = pow(max(0.0, dot(vUp, normalize(vec3(0.35, 0.9, 0.2)))), 60.0);
  vec3 violet = vec3(0.50, 0.12, 1.0);
  vec3 magenta = vec3(1.0, 0.22, 0.70);
  vec3 color = vec3(0.006, 0.003, 0.012);
  color += violet * vein * 0.5;
  color += mix(violet, magenta, 0.5 + 0.5 * sin(vWorld.x * 1.3 + uTime)) * rim * (0.5 + uSwell * 0.9);
  color += vec3(0.55, 0.6, 0.9) * glint * 0.16;
  gl_FragColor = vec4(color, 1.0);
}`;

/** pintura negra, espesa y brillante; uSwell agranda las olas cuando esta subiendo. */
export const createTideMaterial = (uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide });
