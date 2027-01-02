import { NOISE_GLSL } from '../render/noiseGlsl';

export const VERTEX_HEADER = /* glsl */ `
attribute vec4 tint;
attribute vec4 finish;
varying vec4 vTint;
varying vec2 vFinish;
varying vec3 vBind;
varying vec2 vPieceUv;
#ifdef HAIR
varying vec3 vStrand;
#endif
uniform float uTime;
uniform float uSway;
uniform vec3 uDrag;
uniform vec2 uGaze;
`;

/** las plumas y los flecos ondulan mas cuanto mas lejos estan de su raiz. */
export const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vBind = position;
vPieceUv = uv;
#ifdef EYES
  vMapUv += uGaze;
#endif
#ifdef HAIR
  // la fibra viaja en los canales de acabado, que en el pelo son constantes.
  vStrand = normalMatrix * mat3(skinMatrix) * (finish.xyz * 2.0 - 1.0);
#endif
vTint = tint;
vFinish = finish.xy;
#ifdef FLUTTER
  // el dibujo puede traer dos filas de plumas: cada una va de su raiz a su punta.
  float reach = clamp(fract(uv.y * 2.0) * 1.04, 0.0, 1.0);
  vec3 wave = sin(vec3(5.3, 4.1, 6.2) * uTime + position.yzx * vec3(38.0, 27.0, 31.0));
  transformed += wave * reach * reach * (0.004 + uSway * 0.016);
#endif
`;

/** el pelo que descansa en hombros y espalda gana por dos centimetros: si roza la piel, la tapa en vez de cortarse. */
export const VERTEX_DEPTH = /* glsl */ `
#ifdef FLUTTER
  // despues del esqueleto, para que el arrastre apunte igual con el brazo en cualquier postura.
  transformed += uDrag * reach * reach;
#endif
#include <project_vertex>
#ifdef HAIR
  // solo la cara de afuera: el reves de la melena, visto de frente, tiene que quedar detras del hombro.
  float outer = smoothstep(0.0, 0.3, normalize(transformedNormal).z);
  float resting = 0.024 * outer * smoothstep(1.62, 1.52, position.y);
  vec4 closer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, resting, 0.0));
  gl_Position.z = closer.z / closer.w * gl_Position.w;
#endif
`;

export const FRAGMENT_HEADER = /* glsl */ `
varying vec4 vTint;
varying vec2 vFinish;
varying vec3 vBind;
varying vec2 vPieceUv;
#ifdef HAIR
varying vec3 vStrand;
#endif
uniform float uPaint;
uniform float uTime;
uniform float uHit;
uniform float uFade;
uniform vec3 uKeyDirection;
#ifdef BARE
#define BARE_PAINT_ROUGHNESS 0.22
#endif
#ifdef SKIN
uniform sampler2D uPaintMap;
uniform sampler2D uFinishMap;
#endif
${NOISE_GLSL}
`;

/** la pintura baja desde la cabeza con un frente irregular, como un liquido que chorrea. */
export const COLOR = /* glsl */ `
#include <color_fragment>
float drip = valueNoise(vec3(vBind.x * 26.0, vBind.y * 3.0, vBind.z * 26.0)) * 0.3;
float front = vBind.y + drip - mix(2.12, -0.12, uPaint);
float paintMask = smoothstep(-0.012, 0.012, front);
float paintEdge = paintMask * (1.0 - smoothstep(0.0, 0.07, front)) * step(0.01, uPaint) * step(uPaint, 0.99);
// cada vestuario existe solo de su lado del frente, asi la transformacion no tiene cortes.
#ifdef STAGE_ONLY
  if (paintMask > 0.5) discard;
#endif
#ifdef PAINT_ONLY
  if (paintMask < 0.5) discard;
#endif
diffuseColor.rgb *= vTint.rgb;
#ifdef SHADOW
  // el borde se come con ruido que sube: el cuerpo parece hecho de humo espeso.
  float smoke = valueNoise(vec3(vBind.x * 14.0, vBind.y * 9.0 - uTime * 1.6, vBind.z * 14.0));
  float dissolve = uFade * 1.12 - smoke;
  if (dissolve < 0.0) discard;
  diffuseColor.rgb = vec3(0.004, 0.002, 0.009);
#endif
#ifdef SKIN
  diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uPaintMap, vMapUv).rgb, paintMask);
  vec3 skinFinish = texture2D(uFinishMap, vMapUv).rgb;
#endif
float occlusion = vTint.a;
#ifdef BARE
  // con otra ropa encima la sombra horneada en el modelo no sirve: viene en el rojo del acabado.
  occlusion = mix(skinFinish.r, occlusion, paintMask);
  skinFinish.r = BARE_PAINT_ROUGHNESS;
#endif
#ifdef BARE_NECK
  occlusion = mix(0.95, occlusion, max(paintMask, smoothstep(1.535, 1.575, vBind.y)));
#endif
`;

export const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = vFinish.x;
#ifdef HAIR
  roughnessFactor = 0.5;
#endif
#ifdef SKIN
  roughnessFactor = mix(skinFinish.g, skinFinish.r, paintMask);
#endif
#ifdef EYES
  // el ojo esta mojado: una superficie mas aspera lo dejaba opaco.
  roughnessFactor = min(roughnessFactor, 0.14);
#endif
`;

export const METALNESS = /* glsl */ `
#include <metalnessmap_fragment>
metalnessFactor = vFinish.y;
#ifdef HAIR
  metalnessFactor = 0.0;
#endif
#ifdef SKIN
  metalnessFactor = skinFinish.b * (1.0 - paintMask);
#endif
`;

/** relieve: poros en la piel, cuentas en la falda y los botines y oleaje lento en la pintura fresca. */
export const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
#ifdef SKIN
  float wet = paintMask * smoothstep(0.4, 0.2, roughnessFactor);
  vec3 flow = vec3(vBind.x * 30.0, vBind.y * 12.0 + uTime * 0.35, vBind.z * 30.0);
  vec3 grain = mix(vBind * 900.0, flow, wet);
  float center = valueNoise(grain);
  vec3 slope = vec3(
    valueNoise(grain + vec3(0.35, 0.0, 0.0)) - center,
    valueNoise(grain + vec3(0.0, 0.35, 0.0)) - center,
    valueNoise(grain + vec3(0.0, 0.0, 0.35)) - center);
  normal = normalize(normal - slope * mix(0.10, 0.55, wet));
  // poros y pliegues de la cara: la altura viaja en el alfa del acabado, que en el cuerpo es constante.
  float relief = texture2D(uFinishMap, vMapUv).a;
  float reliefX = texture2D(uFinishMap, vMapUv + dFdx(vMapUv)).a - relief;
  float reliefY = texture2D(uFinishMap, vMapUv + dFdy(vMapUv)).a - relief;
  vec3 stepX = dFdx(-vViewPosition);
  vec3 stepY = dFdy(-vViewPosition);
  vec3 acrossX = cross(stepY, normal);
  vec3 acrossY = cross(normal, stepX);
  float area = dot(stepX, acrossX);
  vec3 bumped = abs(area) * normal - sign(area) * 0.00045 * (reliefX * acrossX + reliefY * acrossY);
  if (dot(bumped, bumped) > 0.0) normal = normalize(mix(normal, normalize(bumped), 1.0 - paintMask));
#elif defined(BEADS)
  if (vFinish.y > 0.45 && vFinish.y < 0.65) {
    vec2 bead = vPieceUv * 22.0;
    bead.x += 0.5 * mod(floor(bead.y), 2.0);
    // de lejos las cuentas son menores que un pixel: el relieve se apaga y queda el destello.
    float footprint = max(fwidth(bead.x), fwidth(bead.y));
    float detail = 1.0 - smoothstep(0.35, 1.0, footprint);
    vec2 dome = fract(bead) - 0.5;
    vec2 cell = floor(bead / exp2(ceil(log2(max(1.0, footprint * 1.4)))));
    vec2 tilt = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453) - 0.5;
    normal = normalize(normal + vec3(dome * 2.4 * detail + tilt * 0.55, 0.0));
    diffuseColor.rgb *= mix(1.0, 1.6 - 2.6 * dot(dome, dome) * 2.0, detail);
  }
#endif
`;

/** la oclusion horneada apaga por completo el ambiente y solo en parte la luz directa. */
export const OCCLUSION = /* glsl */ `
#include <aomap_fragment>
reflectedLight.indirectDiffuse *= occlusion;
reflectedLight.indirectSpecular *= occlusion;
#ifdef EYES
  // el brillo ancho de la luz principal lavaba el iris: quedan solo los reflejos chicos.
  reflectedLight.directSpecular *= 0.12;
#endif
reflectedLight.directDiffuse *= mix(0.55, 1.0, occlusion);
#ifdef MATTE
  // la pluma no tiene barniz: con el brillo completo parecia plastico.
  reflectedLight.directSpecular *= 0.3;
  reflectedLight.indirectSpecular *= 0.2;
#endif
#ifdef SKIN
  // adentro de los orificios de la nariz no llega la luz: sin esto se veian violetas.
  reflectedLight.directSpecular *= 1.0 - cavity;
  reflectedLight.indirectSpecular *= 1.0 - cavity;
  reflectedLight.indirectDiffuse *= 1.0 - cavity;
  reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, vec3(0.028, 0.008, 0.007), cavity);
#endif
#ifdef HAIR
  // el pelo negro casi no devuelve luz difusa: con toda, donde apoya en los hombros se veia gris.
  reflectedLight.directDiffuse *= 0.42;
  // el pelo brilla por sus dos lobulos: el brillo ancho del material lo dejaba gris.
  reflectedLight.directSpecular *= 0.4;
  reflectedLight.indirectSpecular *= 0.6;
#endif
// relleno propio: separa a la protagonista del fondo sin aclarar el resto de la escena.
float facing = 0.5 + 0.5 * dot(normal, uKeyDirection);
#ifdef SKIN
  // en la piel el relleno es neutro y cae mas rapido: un relleno parejo aplasta los rasgos.
  reflectedLight.directDiffuse += diffuseColor.rgb * mix(vec3(0.34, 0.29, 0.38), vec3(0.30, 0.27, 0.27) * facing, 1.0 - paintMask) * facing * occlusion;
#else
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.34, 0.29, 0.38) * facing * occlusion;
#endif
#ifdef SKIN
  // la luz que atraviesa la piel vuelve rojiza en el borde de la sombra.
  float wrap = dot(normal, uKeyDirection);
  float scatter = smoothstep(-0.35, 0.1, wrap) * (1.0 - smoothstep(0.1, 0.55, wrap));
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.20, 0.07, 0.05) * scatter * (1.0 - paintMask) * occlusion;
  // en la sombra la piel conserva su tono: el contraluz violeta solo dejaba manchas azules bajo el menton.
  const vec3 LUMA = vec3(0.3, 0.59, 0.11);
  float skinLight = dot(reflectedLight.directDiffuse, LUMA);
  vec3 ownTone = diffuseColor.rgb * (skinLight + 0.035) / max(dot(diffuseColor.rgb, LUMA), 0.02);
  float deepShade = (1.0 - smoothstep(0.06, 0.3, skinLight)) * (1.0 - paintMask);
  reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, ownTone, deepShade * 0.8);
  reflectedLight.indirectDiffuse *= 1.0 - deepShade * 0.45;
#endif
`;

/**
 * brillo del pelo en dos lobulos desplazados, segun la receta de humanoit:
 * uno blanco en la superficie y otro mas ancho con el tono de la fibra.
 */
export const EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
vec3 viewDirection = normalize(vViewPosition);
float fresnel = pow(1.0 - min(1.0, abs(dot(normal, viewDirection))), 3.0);
vec3 rimSide = mix(vec3(0.5, 0.18, 1.0), vec3(0.25, 0.55, 1.0), smoothstep(-0.5, 0.5, normal.x));
#ifdef HAIR
  vec3 strand = normalize(vStrand);
  vec3 halfway = normalize(uKeyDirection + viewDirection);
  float shift = (sampledDiffuseColor.r - 0.55) * 0.32;
  float primary = dot(normalize(strand + normal * (shift + 0.05)), halfway);
  float secondary = dot(normalize(strand + normal * (shift - 0.16)), halfway);
  float lit = smoothstep(-0.25, 0.45, dot(normal, uKeyDirection));
  // el surco entre mechones queda tapado: si brillara, se perderia el volumen.
  lit *= occlusion * occlusion;
  totalEmissiveRadiance += vec3(0.40, 0.44, 0.62) * pow(max(0.0, 1.0 - primary * primary), 110.0) * lit * 0.24;
  totalEmissiveRadiance += vec3(0.30, 0.17, 0.34) * pow(max(0.0, 1.0 - secondary * secondary), 26.0) * lit * 0.06;
  fresnel *= 0.35;
#endif
#ifdef SKIN
  // el contraluz viene de arriba: en la piel que mira al piso dejaba una franja azul bajo la mandibula.
  fresnel *= mix(smoothstep(-0.55, 0.05, normal.y), 1.0, paintMask) * smoothstep(0.45, 0.9, occlusion);
  // el hueco de la nariz se reconoce por ser aspero y estar tapado a la vez.
  float cavity = smoothstep(0.56, 0.784, skinFinish.g) * (1.0 - smoothstep(0.55, 0.9, occlusion));
  totalEmissiveRadiance += vec3(0.014, 0.003, 0.002) * cavity;
#endif
#ifdef SHADOW
  float veil = 0.5 + 0.7 * smoke;
  totalEmissiveRadiance += vec3(0.42, 0.1, 1.0) * fresnel * fresnel * veil * 1.3;
  totalEmissiveRadiance += vec3(0.8, 0.3, 1.0) * smoothstep(0.09, 0.0, dissolve) * step(uFade, 0.99) * 2.4;
#else
  totalEmissiveRadiance += rimSide * fresnel * occlusion * RIM_STRENGTH;
#endif
#ifdef EYES
  // los dos reflejos de estudio siguen al iris, uno arriba de la pupila y otro mas chico al lado.
  float glint = 1.0 - smoothstep(0.040, 0.056, length(vMapUv - vec2(0.525, 0.372)));
  glint += 0.6 * (1.0 - smoothstep(0.018, 0.032, length(vMapUv - vec2(0.440, 0.385))));
  totalEmissiveRadiance += vec3(1.0, 0.97, 0.95) * glint * 1.1 * smoothstep(0.2, 0.7, occlusion);
#endif
totalEmissiveRadiance += vec3(0.9, 0.25, 1.0) * paintEdge * 2.0;
totalEmissiveRadiance += vec3(1.0, 0.75, 0.85) * uHit * (0.2 + fresnel);
`;
