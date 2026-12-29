import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const ANISOTROPY = 8;

async function loadMap(url: string, colorSpace: THREE.ColorSpace): Promise<THREE.Texture> {
  const texture = await loader.loadAsync(url);
  texture.colorSpace = colorSpace;
  // las mallas siguen la convencion gltf, con el origen arriba.
  texture.flipY = false;
  texture.anisotropy = ANISOTROPY;
  return texture;
}

/** textura con color visible, decodificada desde srgb. */
export const loadColorMap = (url: string): Promise<THREE.Texture> => loadMap(url, THREE.SRGBColorSpace);

/** textura con datos numericos, que no debe decodificarse. */
export const loadDataMap = (url: string): Promise<THREE.Texture> => loadMap(url, THREE.NoColorSpace);

/** version repetible de un mapa para cubrir superficies grandes. */
export function tiled(texture: THREE.Texture): THREE.Texture {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
