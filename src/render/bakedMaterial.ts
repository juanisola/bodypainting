import * as THREE from 'three';
import { NOISE_GLSL } from './noiseGlsl';
import type { MirrorUniforms } from './Reflection';
import { WET_COLOR, WET_HEADER, WET_MIRROR, WET_NORMAL } from './wetGlsl';
import type { SurfaceMaps } from './worldAssets';

const VERTEX_HEADER = /* glsl */ `
#ifdef HAS_BAKE
attribute vec4 bake;
#endif
varying vec4 vBake;
varying vec3 vPlace;
varying vec3 vFacing;
`;

const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
#ifdef HAS_BAKE
  vBake = bake;
#else
  vBake = vec4(0.03, 0.02, 0.05, 1.0);
#endif
vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
vFacing = normal;
`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec4 vBake;
varying vec3 vPlace;
varying vec3 vFacing;
${NOISE_GLSL}
${WET_HEADER}
`;

/** el tono del desgaste y una mancha amplia evitan que se note la repeticion de la textura. */
const COLOR = /* glsl */ `
#include <color_fragment>
float grime = valueNoise(vPlace * vec3(0.55, 0.35, 0.55)) * 0.6 + valueNoise(vPlace * vec3(1.7, 0.6, 1.7)) * 0.4;
#ifdef USE_ROUGHNESSMAP
  diffuseColor.rgb *= texture2D(roughnessMap, vRoughnessMapUv).r * mix(0.72, 1.18, grime);
#endif
${WET_COLOR}
`;

const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = mix(clamp(roughnessFactor * (1.0 - 0.4 * level), 0.05, 1.0), 0.06, puddle);
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
${WET_NORMAL}
`;

/** suma la luz calculada en blender; los metales la devuelven como brillo porque no tienen difuso. */
const BAKED_LIGHT = /* glsl */ `
#include <aomap_fragment>
reflectedLight.indirectDiffuse *= vBake.a * AMBIENT_SHARE;
reflectedLight.indirectSpecular *= vBake.a * AMBIENT_SHARE;
reflectedLight.directDiffuse *= DIRECT_SHARE;
reflectedLight.directSpecular *= DIRECT_SHARE;
vec3 bakedLight = vBake.rgb * LIGHT_RANGE;
reflectedLight.indirectDiffuse += bakedLight * diffuseColor.rgb * mix(1.0, 0.65, metalnessFactor);
${WET_MIRROR}
`;

interface BakedOptions extends THREE.MeshStandardMaterialParameters {
  readonly surface?: SurfaceMaps;
  /** repeticiones de la textura por metro. */
  readonly density?: number;
  /** espejo del piso; su presencia moja la superficie. */
  readonly mirror?: MirrorUniforms;
  /** piso interior encerado: refleja parejo y no recibe gotas. */
  readonly polished?: boolean;
  /** los interiores dependen casi por completo de la luz horneada. */
  readonly indoor?: boolean;
  /** parte de la luz en vivo que recibe; mas alta donde importa ver la sombra del personaje. */
  readonly directShare?: number;
  readonly baked?: boolean;
}

/** la textura se clona por densidad, pero la imagen se sube una sola vez a la gpu. */
function scaled(texture: THREE.Texture, density: number): THREE.Texture {
  const copy = texture.clone();
  copy.repeat.setScalar(density);
  return copy;
}

/** material pbr con luz y oclusion precalculadas por vertice. */
export function createBakedMaterial(options: BakedOptions): THREE.MeshStandardMaterial {
  const { surface, density = 0.4, mirror, polished = false, indoor = false, baked = true, directShare = indoor ? 0.1 : 1, ...parameters } = options;
  const material = new THREE.MeshStandardMaterial(parameters);
  if (surface) {
    material.normalMap = scaled(surface.normal, density);
    material.roughnessMap = scaled(surface.wear, density);
  }
  material.defines = {
    ...material.defines,
    LIGHT_RANGE: indoor ? '7.0' : '4.8',
    AMBIENT_SHARE: indoor ? '0.35' : '1.0',
    DIRECT_SHARE: directShare.toFixed(2),
    ...(baked && { HAS_BAKE: '' }),
    ...(mirror && { WET: '' }),
    ...(polished && { POLISHED: '' }),
  };
  material.onBeforeCompile = (shader) => {
    if (mirror) Object.assign(shader.uniforms, mirror);
    shader.vertexShader = VERTEX_HEADER + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_BODY);
    shader.fragmentShader = FRAGMENT_HEADER + shader.fragmentShader
      .replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', ROUGHNESS)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <aomap_fragment>', BAKED_LIGHT);
  };
  return material;
}
