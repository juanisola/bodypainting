import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import concreteNormalUrl from '../assets/world/concrete-normal.webp?url';
import concreteWearUrl from '../assets/world/concrete-wear.webp?url';
import fabricNormalUrl from '../assets/world/fabric-normal.webp?url';
import fabricWearUrl from '../assets/world/fabric-wear.webp?url';
import metalNormalUrl from '../assets/world/metal-normal.webp?url';
import metalWearUrl from '../assets/world/metal-wear.webp?url';
import plasterNormalUrl from '../assets/world/plaster-normal.webp?url';
import plasterWearUrl from '../assets/world/plaster-wear.webp?url';
import modulesUrl from '../assets/world/modules.glb?url';
import worldUrl from '../assets/world/world.glb?url';
import { loadDataMap, tiled } from '../core/textures';

/** relieve y desgaste de una superficie; el desgaste guarda tono en rojo y rugosidad en verde. */
export interface SurfaceMaps {
  readonly normal: THREE.Texture;
  readonly wear: THREE.Texture;
}

export type SurfaceName = 'concrete' | 'metal' | 'fabric' | 'plaster';

export interface WorldAssets {
  readonly scene: THREE.Group;
  /** piezas con las que se arman los niveles extra. */
  readonly modules: THREE.Group;
  readonly surfaces: Readonly<Record<SurfaceName, SurfaceMaps>>;
}

async function loadSurface(normalUrl: string, wearUrl: string): Promise<SurfaceMaps> {
  const [normal, wear] = await Promise.all([loadDataMap(normalUrl), loadDataMap(wearUrl)]);
  return { normal: tiled(normal), wear: tiled(wear) };
}

/** descarga el nivel ya iluminado y las texturas de sus superficies. */
export async function loadWorldAssets(): Promise<WorldAssets> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [gltf, modules, concrete, metal, fabric, plaster] = await Promise.all([
    loader.loadAsync(worldUrl),
    loader.loadAsync(modulesUrl),
    loadSurface(concreteNormalUrl, concreteWearUrl),
    loadSurface(metalNormalUrl, metalWearUrl),
    loadSurface(fabricNormalUrl, fabricWearUrl),
    loadSurface(plasterNormalUrl, plasterWearUrl),
  ]);
  return { scene: gltf.scene, modules: modules.scene, surfaces: { concrete, metal, fabric, plaster } };
}
