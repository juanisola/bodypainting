import * as THREE from 'three';

/**
 * pasada final: suma el resplandor, ajusta el tono y termina el color
 * con sombras azuladas, luces tibias, vineta y grano.
 * three define toneMapping y linearToOutputTexel porque se dibuja directo en la pantalla.
 */
export function createOutputMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, tGlow: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 }, uPaint: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
varying vec2 vScreen;
void main() {
  vScreen = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tGlow;
uniform float uTime;
uniform float uHurt;
uniform float uPaint;
varying vec2 vScreen;
vec3 shade(vec2 at) {
  vec3 light = texture2D(tScene, at).rgb + texture2D(tGlow, at).rgb;
  return linearToOutputTexel(vec4(toneMapping(light), 1.0)).rgb;
}
void main() {
  vec2 fromCenter = vScreen - 0.5;
  float edge = dot(fromCenter, fromCenter);
  vec2 shift = fromCenter * edge * (0.006 + uHurt * 0.05);
  vec3 color = vec3(shade(vScreen + shift).r, shade(vScreen).g, shade(vScreen - shift).b);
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
