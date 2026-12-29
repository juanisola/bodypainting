import { NOISE_GLSL } from '../render/noiseGlsl';

export const SHOT_VERTEX = /* glsl */ `
attribute vec2 style;
varying vec2 vPlane;
varying vec2 vStyle;
void main() {
  vPlane = position.xy;
  vStyle = style;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

/** tres dibujos en un solo material: esfera, media luna y cresta de piso. */
export const SHOT_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vPlane;
varying vec2 vStyle;
${NOISE_GLSL}
vec3 orb(vec2 p) {
  float reach = length(p);
  float halo = pow(max(0.0, 1.0 - reach), 2.4) * (0.9 + 0.25 * sin(uTime * 26.0 + vStyle.y));
  float core = smoothstep(0.34, 0.2, reach);
  float ring = smoothstep(0.07, 0.0, abs(reach - 0.46 - 0.05 * sin(uTime * 18.0)));
  return vec3(1.0, 0.12, 0.28) * (halo * 1.1 + ring * 0.5) + vec3(1.0, 0.42, 0.5) * core * 1.1;
}
vec3 blade(vec2 p) {
  float outer = 0.95 - length(p);
  float inner = length(p + vec2(0.52, 0.0)) - 0.98;
  float body = min(outer, inner);
  float edge = smoothstep(0.0, 0.05, body) * smoothstep(0.24, 0.0, outer);
  float trail = smoothstep(0.0, 0.25, inner) * 0.35 + max(0.0, body) * 1.4;
  float grain = 0.6 + 0.6 * valueNoise(vec3(p * vec2(5.0, 9.0) + vec2(uTime * 9.0, 0.0), uTime * 3.0));
  return vec3(0.52, 0.16, 1.0) * trail * step(0.0, outer) * grain * 1.6 + vec3(0.85, 0.5, 1.0) * edge * 1.35;
}
vec3 crest(vec2 p) {
  float height = exp(-p.x * p.x * 5.0) * (0.75 + 0.45 * valueNoise(vec3(p.x * 6.0, uTime * 12.0, vStyle.y)));
  float level = (p.y + 1.0) * 0.5;
  float body = smoothstep(height, height * 0.35, level);
  float lip = smoothstep(0.09, 0.0, abs(level - height * 0.8));
  return vec3(0.6, 0.18, 1.0) * body * 1.2 + vec3(1.0, 0.55, 0.95) * lip * body * 2.6;
}
void main() {
  vec3 color = vStyle.x < 0.5 ? orb(vPlane) : vStyle.x < 1.5 ? blade(vPlane) : crest(vPlane);
  gl_FragColor = vec4(color, 1.0);
}`;
