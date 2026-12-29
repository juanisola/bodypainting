import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** ajuste final de color: sombras azuladas, luces tibias, vineta y grano. */
export function createGradePass(): ShaderPass {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 }, uPaint: { value: 0 } },
    vertexShader: /* glsl */ `
varying vec2 vScreen;
void main() {
  vScreen = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uHurt;
uniform float uPaint;
varying vec2 vScreen;
void main() {
  vec2 fromCenter = vScreen - 0.5;
  float edge = dot(fromCenter, fromCenter);
  vec2 shift = fromCenter * edge * (0.006 + uHurt * 0.05);
  vec3 color = vec3(
    texture2D(tDiffuse, vScreen + shift).r,
    texture2D(tDiffuse, vScreen).g,
    texture2D(tDiffuse, vScreen - shift).b);
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luminance), color, 1.12 - uPaint * 0.2);
  color += mix(vec3(0.004, 0.004, 0.018), vec3(0.02, 0.008, 0.0), smoothstep(0.0, 0.9, luminance));
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.25);
  color *= 1.0 - edge * 0.75;
  color += uHurt * vec3(0.35, 0.02, 0.08) * edge * 2.2;
  float grain = fract(sin(dot(vScreen + fract(uTime), vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(color + (grain - 0.5) * 0.018, 1.0);
}`,
  });
}
