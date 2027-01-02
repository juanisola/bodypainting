import * as THREE from 'three';
import bodyUrl from '../assets/character/gala/body.webp?url';
import bodyFinishUrl from '../assets/character/gala/body-finish.webp?url';
import modelUrl from '../assets/character/gala/gala.glb?url';
import headUrl from '../assets/character/gala/head.webp?url';
import headFineUrl from '../assets/character/gala/head-fine.webp?url';
import plumesUrl from '../assets/character/gala/plumes.webp?url';
import { loadModel } from '../core/models';
import { loadColorMap, loadDataMap } from '../core/textures';
import { prepareTint } from './characterMaterials';
import { cutGems } from './gemCutter';

/** piezas del vestuario de pedreria; las dos ultimas llegan como lista de piedras sin tallar. */
const GEM_LISTS: ReadonlySet<string> = new Set(['galaGems', 'galaGlow']);

export type GalaPieces = ReadonlyMap<string, THREE.BufferGeometry>;

/** lo que cambia de un cuerpo a otro: cuanto detalle llevan las piedras y el maquillaje. */
export interface GalaDetail {
  readonly pieces: GalaPieces;
  readonly head: THREE.Texture;
}

export interface GalaAssets {
  readonly player: GalaDetail;
  readonly portrait: GalaDetail;
  readonly body: THREE.Texture;
  /** rojo: oclusion con esta ropa puesta, verde: rugosidad, azul: metal. */
  readonly bodyFinish: THREE.Texture;
  readonly plumes: THREE.Texture;
}

/** el vestuario se descarga recien cuando alguien lo elige; detailed agrega la version de primer plano. */
export async function loadGala(detailed: boolean): Promise<GalaAssets> {
  const [{ scene }, head, headFine, body, bodyFinish, plumes] = await Promise.all([
    loadModel(modelUrl),
    loadColorMap(headUrl),
    detailed ? loadColorMap(headFineUrl) : null,
    loadColorMap(bodyUrl),
    loadDataMap(bodyFinishUrl),
    loadColorMap(plumesUrl),
  ]);
  const sources = new Map<string, THREE.BufferGeometry>();
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) sources.set(object.name, object.geometry as THREE.BufferGeometry);
  });
  const cut = (fine: boolean): GalaPieces => new Map([...sources].map(([name, geometry]) =>
    [name, prepareTint(GEM_LISTS.has(name) ? cutGems(geometry, fine) : geometry)]));
  const player: GalaDetail = { pieces: cut(false), head };
  return { player, portrait: headFine ? { pieces: cut(true), head: headFine } : player, body, bodyFinish, plumes };
}
