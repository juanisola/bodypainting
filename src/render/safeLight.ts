import * as THREE from 'three';

/** mas brillo que esto ya se ve blanco puro; el resplandor no necesita mas. */
const MAX_LIGHT = '60.0';

/**
 * impide que un material entregue luz infinita, negativa o indefinida.
 * un solo pixel asi alcanza para que el resplandor pinte de blanco toda la pantalla:
 * pasaba en iphone, donde normalizar un vector nulo no da cero.
 */
export function guardMaterialLight(): void {
  const chunks = THREE.ShaderChunk as Record<string, string>;
  // la comparacion tambien descarta lo indefinido, que nunca es mayor ni igual a nada.
  chunks.opaque_fragment = `
outgoingLight = mix(vec3(0.0), min(outgoingLight, vec3(${MAX_LIGHT})), greaterThanEqual(outgoingLight, vec3(0.0)));
${chunks.opaque_fragment}`;
}

const direction = new THREE.Vector3();

/** las normales nulas de triangulos degenerados son el origen del error: se reemplazan por una valida. */
export function repairNormals(normal: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): void {
  for (let i = 0; i < normal.count; i++) {
    if (direction.fromBufferAttribute(normal, i).lengthSq() < 0.1) normal.setXYZ(i, 0, 1, 0);
  }
}
