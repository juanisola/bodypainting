/** cada tira nace en un parlante, se une a la otra y se trenza; la tercera es el halo que las envuelve. */
export const BEAM_VERTEX = /* glsl */ `
uniform vec3 uLeft;
uniform vec3 uRight;
uniform vec3 uEnd;
uniform float uWidth;
uniform float uTime;
varying float vAlong;
varying float vAcross;
varying float vStrand;
varying vec3 vPlace;
void main() {
  float strand = position.z;
  vec3 middle = (uLeft + uRight) * 0.5;
  vec3 origin = strand < 0.5 ? uLeft : (strand < 1.5 ? uRight : middle);
  float span = abs(uEnd.x - origin.x);
  float along = position.x * span;
  float join = smoothstep(0.0, 1.1, along);
  float side = strand < 0.5 ? 1.0 : -1.0;
  vec3 place = vec3(mix(origin.x, uEnd.x, position.x), mix(origin.yz, uEnd.yz, join));
  float reach = strand < 1.5 ? 0.0 : 1.0;
  float twist = along * 5.2 - uTime * 26.0;
  place.y += (1.0 - reach) * side * sin(twist) * uWidth * 0.34 * join;
  place.z += (1.0 - reach) * side * cos(twist) * uWidth * 0.34 * join;
  float open = mix(0.045, uWidth, smoothstep(0.0, 1.5, along));
  place.y += position.y * mix(uWidth * 0.19, open, reach);
  vAlong = along;
  vAcross = position.y;
  vStrand = reach;
  vPlace = place;
  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
}
`;

/** holograma: lineas de barrido, anillos de interferencia y color irisado que corre con la onda. */
export const BEAM_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uLife;
uniform float uPaint;
uniform float uSpan;
varying float vAlong;
varying float vAcross;
varying float vStrand;
varying vec3 vPlace;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float across = abs(vAcross);
  float phase = vAlong * 0.42 + vAcross * 0.35 - uTime * 1.6;
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (phase + vec3(0.0, 0.33, 0.67)));
  vec3 tone = mix(vec3(0.18, 0.85, 1.0), vec3(1.0, 0.16, 0.78), 0.5 + 0.5 * sin(phase * 6.2832));
  tone = mix(tone, mix(vec3(1.0, 0.1, 0.55), vec3(0.62, 0.16, 1.0), rainbow.x), uPaint * 0.75);
  vec3 color;
  if (vStrand < 0.5) {
    float core = pow(max(0.0, 1.0 - across), 2.4);
    color = mix(tone * 1.5, vec3(1.9), pow(core, 3.0)) * core;
  } else {
    // los anillos se curvan como frentes de onda que salen de un cono.
    float front = fract(vAlong * 1.15 - uTime * 8.5 + across * across * 0.55);
    float ring = smoothstep(0.72, 0.94, front) * (1.0 - smoothstep(0.94, 1.0, front));
    float fine = 0.5 + 0.5 * sin(vAlong * 34.0 - uTime * 90.0 + across * 9.0);
    float scan = 0.55 + 0.45 * sin(vPlace.y * 230.0 + uTime * 14.0);
    float block = step(0.16, hash(vec2(floor(vAlong * 5.0), floor(uTime * 24.0)) + floor(vAcross * 5.0)));
    float edge = smoothstep(0.8, 0.95, across) * (1.0 - smoothstep(0.95, 1.0, across));
    float body = 1.0 - smoothstep(0.55, 1.0, across);
    color = (tone * (0.10 + 0.10 * fine) + rainbow * tone * 0.22) * body * scan * block;
    color += tone * ring * 0.85 * (1.0 - smoothstep(0.9, 1.0, across)) * mix(0.7, 1.0, scan);
    color += mix(tone, vec3(1.0), 0.35) * edge * 0.75 * block;
  }
  float tip = 1.0 - smoothstep(uSpan - 0.35, uSpan, vAlong) * 0.7;
  // al apagarse se parte en franjas, como una proyeccion que pierde senal.
  float dying = step(hash(vec2(floor(vPlace.y * 70.0), floor(uTime * 30.0))), uLife * 1.6);
  gl_FragColor = vec4(color * tip * dying * smoothstep(0.0, 0.25, uLife) * 0.62, 1.0);
}
`;
