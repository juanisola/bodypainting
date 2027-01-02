import * as THREE from 'three';
import type { SkinMaps } from './characterAssets';
import { COLOR, EMISSIVE, FRAGMENT_HEADER, METALNESS, NORMAL, OCCLUSION, ROUGHNESS, VERTEX_BODY, VERTEX_DEPTH, VERTEX_HEADER } from './characterShader';

/** valores compartidos por todas las piezas del personaje. */
export interface CharacterUniforms {
  readonly uPaint: { value: number };
  readonly uTime: { value: number };
  readonly uHit: { value: number };
  /** presencia del cuerpo: por debajo de uno se deshace en humo. */
  readonly uFade: { value: number };
  readonly uSway: { value: number };
  /** hacia donde quedan las plumas cuando el cuerpo se mueve, en metros del modelo. */
  readonly uDrag: { value: THREE.Vector3 };
  /** corrimiento del iris sobre el globo del ojo. */
  readonly uGaze: { value: THREE.Vector2 };
  /** direccion de la luz principal en espacio de camara. */
  readonly uKeyDirection: { value: THREE.Vector3 };
}

export const createCharacterUniforms = (): CharacterUniforms => ({
  uPaint: { value: 0 }, uTime: { value: 0 }, uHit: { value: 0 }, uFade: { value: 1 }, uSway: { value: 0 }, uDrag: { value: new THREE.Vector3() }, uGaze: { value: new THREE.Vector2() },
  uKeyDirection: { value: new THREE.Vector3(0.3, 0.7, 0.65).normalize() },
});

/** rasgos del sombreador que activa cada pieza. */
export type Feature = 'SKIN' | 'BARE' | 'BARE_NECK' | 'HAIR' | 'EYES' | 'FLUTTER' | 'MATTE' | 'BEADS' | 'STAGE_ONLY' | 'PAINT_ONLY' | 'SHADOW';

interface PieceOptions extends THREE.MeshStandardMaterialParameters {
  readonly features?: readonly Feature[];
  readonly skin?: SkinMaps;
  readonly rim?: number;
}

/** material pbr estandar ampliado con pintura, luz de contorno y oclusion por vertice. */
export function createPieceMaterial(uniforms: CharacterUniforms, options: PieceOptions = {}): THREE.MeshStandardMaterial {
  const { features = [], skin, rim = 0.5, ...parameters } = options;
  const material = new THREE.MeshStandardMaterial({ envMapIntensity: 1.35, ...parameters });
  if (skin) material.map = skin.stage;
  material.defines = {
    ...material.defines,
    RIM_STRENGTH: rim.toFixed(2),
    ...Object.fromEntries(features.map((feature) => [feature, ''])),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (skin) Object.assign(shader.uniforms, { uPaintMap: { value: skin.paint }, uFinishMap: { value: skin.finish } });
    shader.vertexShader = VERTEX_HEADER + shader.vertexShader
      .replace('#include <begin_vertex>', VERTEX_BODY)
      .replace('#include <project_vertex>', VERTEX_DEPTH);
    shader.fragmentShader = FRAGMENT_HEADER + shader.fragmentShader
      .replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', ROUGHNESS)
      .replace('#include <metalnessmap_fragment>', METALNESS)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <aomap_fragment>', OCCLUSION)
      .replace('#include <emissivemap_fragment>', EMISSIVE);
  };
  return material;
}

/**
 * el color del vertice guarda la oclusion en alfa, que three confundiria con transparencia.
 * las copias comparten geometria y llegan ya preparadas.
 */
export function prepareTint(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geometry.hasAttribute('tint')) return geometry;
  geometry.setAttribute('tint', geometry.getAttribute('color'));
  geometry.setAttribute('finish', geometry.getAttribute('_finish'));
  return geometry.deleteAttribute('color').deleteAttribute('_finish');
}

/** tarjetas recortadas: la cobertura por muestras suaviza el borde sin ordenar transparencias. */
export const cutout = (map: THREE.Texture, alphaTest: number): THREE.MeshStandardMaterialParameters => ({
  map, alphaTest, alphaToCoverage: true, side: THREE.DoubleSide,
});
