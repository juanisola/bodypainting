import * as THREE from 'three';
import { repairNormals } from '../render/safeLight';
import type { LevelMaterials } from '../render/worldMaterials';

/** solo los volumenes grandes proyectan sombra: los detalles finos costarian mas de lo que aportan. */
const SHADOW_CASTERS = new Set(['concrete', 'metal', 'panel', 'rubber', 'wood', 'ceiling', 'plaster']);

/**
 * viste las mallas del nivel. cada nombre sigue el formato zona-material
 * y las plataformas moviles usan la zona mover seguida de su numero.
 */
export function dressWorld(scene: THREE.Object3D, materials: LevelMaterials): THREE.Group[] {
  const movers: THREE.Group[] = [];
  for (const mesh of [...scene.children]) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const [zone, name] = mesh.name.split('-');
    const { geometry } = mesh;
    geometry.setAttribute('normal', geometry.getAttribute('_packed_normal'));
    repairNormals(geometry.getAttribute('normal'));
    geometry.setAttribute('bake', geometry.getAttribute('_bake'));
    geometry.deleteAttribute('_packed_normal').deleteAttribute('_bake');
    mesh.material = materials[name];
    const isSolid = !mesh.material.transparent && mesh.material instanceof THREE.MeshStandardMaterial;
    mesh.receiveShadow = isSolid;
    mesh.castShadow = SHADOW_CASTERS.has(name);
    if (!zone.startsWith('mover')) {
      // lo que nunca se mueve no necesita rehacer su matriz en cada cuadro.
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      continue;
    }
    const index = Number(zone.slice('mover'.length));
    movers[index] ??= new THREE.Group();
    movers[index].add(mesh);
  }
  return movers;
}
