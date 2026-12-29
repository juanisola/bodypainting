/** pintura fresca sobre letras violetas planas: el mismo gesto del videoclip aplicado al titulo. */
export const TITLE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const TITLE_FRAGMENT = /* glsl */ `
uniform sampler2D uLetters;
uniform float uTime;
uniform float uPaint;
uniform float uOpacity;
uniform float uAspect;
uniform vec2 uGlint;
varying vec2 vUv;

const int STEPS = 18;
const float COLUMNS = 46.0;

float hash(float n) { return fract(sin(n * 91.345) * 47453.545); }

float noise(float x) {
  float cell = floor(x);
  float t = fract(x);
  return mix(hash(cell), hash(cell + 1.0), t * t * (3.0 - 2.0 * t));
}

float letters(vec2 uv) { return texture2D(uLetters, uv).r; }

// perfil redondeado de cada chorro: ancho arriba y con una gota en la punta.
float runner(float x, float seed, float reach) {
  float cell = floor(x * COLUMNS);
  float side = abs(fract(x * COLUMNS) - 0.5) * 2.0;
  float chance = hash(cell + seed);
  float slow = 0.5 + 0.5 * sin(uTime * (0.12 + 0.1 * chance) + chance * 40.0);
  float size = reach * step(0.42, chance) * (0.35 + chance * 0.65) * (0.72 + 0.28 * slow);
  return size * sqrt(max(0.0, 1.0 - side * side * 1.5));
}

void main() {
  float glyph = letters(vUv);
  // el borde se abre a un pixel de pantalla: con el titulo chico un corte fijo dejaba dientes.
  float soft = clamp(fwidth(glyph) * 0.6, 0.12, 0.5);
  float ink = smoothstep(0.5 - soft, 0.5 + soft, glyph);

  // hasta donde bajo la pintura en este punto, medido desde el borde de arriba.
  float row = texture2D(uLetters, vUv).g;
  float edge = uPaint * (0.62 + 0.55 * noise(vUv.x * 7.0 + 3.0)) + runner(vUv.x, 7.0, 0.34) * smoothstep(0.02, 0.3, uPaint);
  float covered = smoothstep(-0.02, 0.02, edge - (1.0 - row)) * ink;

  // lo que cae por debajo de la letra: se busca hacia arriba el borde del que cuelga.
  float reach = runner(vUv.x, 21.0, 0.2) * smoothstep(0.05, 0.6, uPaint);
  float drip = 0.0;
  float depth = 0.0;
  for (int i = 1; i <= STEPS; i++) {
    float up = reach * float(i) / float(STEPS);
    if (letters(vUv + vec2(0.0, up)) > 0.5) { drip = 1.0; depth = up / max(reach, 1e-3); break; }
  }
  drip *= 1.0 - ink;

  float shape = max(ink, drip);
  if (shape * uOpacity < 0.004) discard;

  // relieve: las versiones borrosas de la textura dan una superficie abombada sin otra imagen.
  vec2 texel = vec2(0.006, 0.006 * uAspect);
  float bias = 4.2;
  float slopeX = texture2D(uLetters, vUv + vec2(texel.x, 0.0), bias).r - texture2D(uLetters, vUv - vec2(texel.x, 0.0), bias).r;
  float slopeY = texture2D(uLetters, vUv + vec2(0.0, texel.y), bias).r - texture2D(uLetters, vUv - vec2(0.0, texel.y), bias).r;
  float ripple = (noise(vUv.x * 34.0 + vUv.y * 9.0) - 0.5) * 0.35;
  float column = (fract(vUv.x * COLUMNS) - 0.5) * 2.0;
  vec3 normal = normalize(vec3(mix(-slopeX * 1.7 + ripple, column * 1.2, drip), -slopeY * 1.7, 0.85));

  vec3 key = normalize(vec3(uGlint, 0.75));
  float gloss = pow(max(dot(normal, key), 0.0), 46.0);
  float sheen = pow(max(dot(normal, normalize(vec3(-0.75, 0.35, 0.4))), 0.0), 7.0);
  float rim = pow(max(0.0, 1.0 - normal.z), 1.6);

  // el violeta es plano, como en el afiche: solo la pintura que cae tiene volumen.
  vec3 flatInk = vec3(0.17, 0.016, 0.56);
  vec3 paint = vec3(0.020, 0.008, 0.045) + vec3(0.42, 0.16, 0.95) * sheen * 0.6 + vec3(0.62, 0.14, 0.95) * rim * 0.75 + vec3(1.0, 0.94, 1.0) * gloss * 1.5;

  vec3 color = mix(flatInk, paint, max(covered, drip));
  gl_FragColor = vec4(color, shape * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
