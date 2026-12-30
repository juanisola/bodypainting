/** la esfera se estira hacia adelante con cada golpe: se ve hasta donde llega de verdad. */
export const BUBBLE_VERTEX = /* glsl */ `
uniform float uFacing;
uniform float uStretch;
uniform float uTime;
varying vec3 vNormalView;
varying vec3 vToEye;
varying vec3 vPlace;
void main() {
  vec3 place = position;
  float ahead = max(0.0, position.x * uFacing);
  place.x += uFacing * uStretch * ahead * ahead;
  place *= 1.0 + 0.012 * sin(position.y * 14.0 - uTime * 7.0);
  vPlace = position;
  vec4 view = modelViewMatrix * vec4(place, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vToEye = normalize(-view.xyz);
  gl_Position = projectionMatrix * view;
}
`;

export const BUBBLE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform float uCharge;
uniform float uHit;
uniform vec3 uHitSide;
uniform vec3 uColor;
uniform vec3 uAccent;
varying vec3 vNormalView;
varying vec3 vToEye;
varying vec3 vPlace;
void main() {
  float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
  float rim = pow(1.0 - facing, 2.6);
  // anillos que suben y bajan como un ecualizador: es sonido, no vidrio.
  float beat = 0.5 + 0.5 * sin(uTime * 12.8);
  float band = pow(0.5 + 0.5 * sin(vPlace.y * 21.0 - uTime * 5.5), 10.0);
  float column = 0.5 + 0.5 * sin(atan(vPlace.z, vPlace.x) * 12.0 + sin(uTime * 2.3 + vPlace.y * 5.0) * 2.0);
  float waves = band * (0.35 + 0.65 * column) * (0.6 + 0.4 * beat);
  // con poca energia parpadea para avisar que se apaga.
  float low = 1.0 - smoothstep(0.08, 0.25, uCharge);
  float flicker = 1.0 - low * 0.6 * step(0.0, sin(uTime * 26.0));
  float spread = distance(normalize(vPlace), uHitSide);
  float impact = uHit * (exp(-spread * spread * 5.0) + 0.8 * exp(-pow((spread - (1.0 - uHit) * 2.0) * 7.0, 2.0)));
  vec3 color = mix(uColor, uAccent, clamp(rim * 0.6 + beat * 0.2, 0.0, 1.0));
  float glow = rim * 0.85 + waves * (0.1 + rim * 0.5) + 0.018;
  gl_FragColor = vec4((color * glow * flicker + uAccent * impact) * uPower, 1.0);
}
`;

/** arco del golpe cercano: un frente curvo que barre de arriba hacia abajo y se abre hasta el alcance. */
export const ARC_VERTEX = /* glsl */ `
varying vec2 vPlace;
void main() {
  vPlace = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ARC_FRAGMENT = /* glsl */ `
uniform float uLife;
uniform vec3 uColor;
varying vec2 vPlace;
void main() {
  float radius = length(vPlace);
  float angle = atan(vPlace.y, vPlace.x);
  float front = 0.35 + 0.62 * (1.0 - pow(uLife, 2.4));
  float edge = exp(-pow((radius - front) * 15.0, 2.0)) + 0.5 * exp(-pow((radius - front * 0.8) * 16.0, 2.0));
  float trail = smoothstep(front - 0.42, front, radius) * step(radius, front) * 0.3;
  float sides = smoothstep(1.15, 0.35, abs(angle));
  float grain = 0.75 + 0.25 * sin(angle * 42.0 + radius * 18.0);
  gl_FragColor = vec4(uColor * (edge + trail * grain) * sides * uLife, 1.0);
}
`;
