/** variables del espejo; se declaran solo en materiales que se mojan. */
export const WET_HEADER = /* glsl */ `
#ifdef WET
uniform sampler2D uMirror;
uniform mat4 uMirrorMatrix;
uniform float uMirrorHeight;
uniform float uMirrorPower;
uniform float uTime;
vec2 gRipple = vec2(0.0);

/** ondas de las gotas: cada celda del piso repite su propio impacto. */
vec2 rainRings(vec2 place, float shift) {
  vec2 cell = floor(place + shift);
  vec2 spot = 0.3 + 0.4 * vec2(hash13(vec3(cell, 1.0 + shift)), hash13(vec3(cell, 7.0 + shift)));
  vec2 away = fract(place + shift) - spot;
  float age = fract(uTime * 0.9 + hash13(vec3(cell, 13.0)));
  float reach = length(away);
  float ring = reach - age * 0.3;
  float wave = sin(ring * 95.0) * exp(-ring * ring * 1400.0) * (1.0 - age);
  return away / max(reach, 0.001) * wave;
}
#endif
`;

/** la lluvia se junta en las zonas bajas del piso; alrededor queda una pelicula humeda. */
export const WET_COLOR = /* glsl */ `
float puddle = 0.0;
float level = 0.0;
#ifdef WET
  level = smoothstep(0.8, 0.95, vFacing.y);
  #ifdef POLISHED
    // la cera se gasta apenas en las zonas de paso y el reflejo pierde nitidez ahi.
    puddle = mix(0.35, 0.8, smoothstep(0.3, 0.7, grime)) * level;
  #else
    puddle = smoothstep(0.42, 0.56, grime) * level;
  #endif
  diffuseColor.rgb *= 1.0 - (0.45 + 0.4 * puddle) * level;
  #ifndef POLISHED
  if (level > 0.0) gRipple = rainRings(vPlace.xz * 1.5, 0.0) + rainRings(vPlace.xz * 2.3, 0.5);
  #endif
#endif
`;

export const WET_NORMAL = /* glsl */ `
normal = normalize(mix(normal, nonPerturbedNormal, puddle * 0.92));
#ifdef WET
  normal = normalize(normal + vec3(gRipple.x, 0.0, gRipple.y) * 0.3 * level);
#endif
`;

/** mezcla el espejo: nitido en los charcos y estirado en vertical sobre el cemento humedo. */
export const WET_MIRROR = /* glsl */ `
#ifdef WET
  float onMirror = level * uMirrorPower * smoothstep(0.16, 0.06, abs(vPlace.y - uMirrorHeight));
  if (onMirror > 0.0) {
    vec4 projected = uMirrorMatrix * vec4(vPlace, 1.0);
    vec2 mirrorUv = projected.xy / projected.w;
    vec3 bump = normal - nonPerturbedNormal;
    mirrorUv += bump.xz * mix(0.05, 0.09, puddle);
    float blur = mix(3.4, 0.6, puddle);
    float reach = mix(0.05, 0.008, puddle);
    vec3 mirrored = textureLod(uMirror, mirrorUv, blur).rgb * 0.34
      + textureLod(uMirror, mirrorUv + vec2(0.0, reach), blur).rgb * 0.22
      + textureLod(uMirror, mirrorUv - vec2(0.0, reach), blur).rgb * 0.22
      + textureLod(uMirror, mirrorUv + vec2(0.0, reach * 2.2), blur + 0.6).rgb * 0.11
      + textureLod(uMirror, mirrorUv - vec2(0.0, reach * 2.2), blur + 0.6).rgb * 0.11;
    float strength = mix(0.6, 0.9, puddle) * onMirror;
    mirrored *= 1.7;
    reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mirrored, strength);
  }
#endif
`;
