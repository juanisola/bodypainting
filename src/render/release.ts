import * as THREE from 'three';

/**
 * devuelve la memoria de video de un nivel que se deja: el recolector no la libera por su cuenta.
 * los materiales quedan, porque soltarlos obligaria a compilar otra vez los sombreadores al volver.
 */
export function releaseGroup(group: THREE.Object3D): void {
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
    // una geometria compartida se vuelve a subir sola si otro objeto la sigue usando.
    (object.geometry as THREE.BufferGeometry).dispose();
    const { map } = object.material as THREE.MeshBasicMaterial;
    if (map instanceof THREE.CanvasTexture) map.dispose();
  });
}
