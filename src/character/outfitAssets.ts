import * as THREE from 'three';
import galaBodyUrl from '../assets/character/gala/body.webp?url';
import galaFinishUrl from '../assets/character/gala/body-finish.webp?url';
import galaHeadUrl from '../assets/character/gala/head.webp?url';
import galaHeadFineUrl from '../assets/character/gala/head-fine.webp?url';
import galaModelUrl from '../assets/character/gala/outfit.glb?url';
import plumesUrl from '../assets/character/plumes.webp?url';
import stageBodyUrl from '../assets/character/stage/body.webp?url';
import stageFinishUrl from '../assets/character/stage/body-finish.webp?url';
import stageHeadUrl from '../assets/character/stage/head.webp?url';
import stageHeadFineUrl from '../assets/character/stage/head-fine.webp?url';
import stageModelUrl from '../assets/character/stage/outfit.glb?url';
import { loadModel } from '../core/models';
import { loadColorMap, loadDataMap } from '../core/textures';
import { prepareTint } from './characterMaterials';
import { cutGems } from './gemCutter';
import type { OutfitId } from './outfits';

interface OutfitFiles {
  readonly model: string;
  readonly head: string;
  /** maquillaje en la resolucion del primer plano. */
  readonly headFine: string;
  readonly body: string;
  readonly bodyFinish: string;
}

const FILES: Readonly<Record<OutfitId, OutfitFiles>> = {
  stage: { model: stageModelUrl, head: stageHeadUrl, headFine: stageHeadFineUrl, body: stageBodyUrl, bodyFinish: stageFinishUrl },
  gala: { model: galaModelUrl, head: galaHeadUrl, headFine: galaHeadFineUrl, body: galaBodyUrl, bodyFinish: galaFinishUrl },
};
/** piezas que llegan como lista de piedras sin tallar. */
const GEM_LISTS: ReadonlySet<string> = new Set(['gems', 'glowGems']);

/** lo que cambia de un cuerpo a otro: cuanto detalle llevan las piedras y el maquillaje. */
export interface OutfitDetail {
  readonly pieces: ReadonlyMap<string, THREE.BufferGeometry>;
  readonly head: THREE.Texture;
}

export interface OutfitAssets {
  readonly player: OutfitDetail;
  readonly portrait: OutfitDetail;
  readonly body: THREE.Texture;
  /** rojo: oclusion con esta ropa puesta, verde: rugosidad, azul: metal. */
  readonly bodyFinish: THREE.Texture;
  readonly plumes: THREE.Texture;
}

/** las plumas son las mismas para todos: cada vestuario las tine en sus vertices. */
let plumage: Promise<THREE.Texture> | null = null;

/** descarga un vestuario; detailed agrega la version de primer plano. */
export async function loadOutfit(id: OutfitId, detailed: boolean): Promise<OutfitAssets> {
  const files = FILES[id];
  plumage ??= loadColorMap(plumesUrl).catch((error: unknown) => {
    plumage = null;
    throw error;
  });
  const [{ scene }, head, headFine, body, bodyFinish, plumes] = await Promise.all([
    loadModel(files.model),
    loadColorMap(files.head),
    detailed ? loadColorMap(files.headFine) : null,
    loadColorMap(files.body),
    loadDataMap(files.bodyFinish),
    plumage,
  ]);
  const sources = new Map<string, THREE.BufferGeometry>();
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) sources.set(object.name, object.geometry as THREE.BufferGeometry);
  });
  const cut = (fine: boolean): OutfitDetail['pieces'] => new Map([...sources].map(([name, geometry]) =>
    [name, prepareTint(GEM_LISTS.has(name) ? cutGems(geometry, fine) : geometry)]));
  const player: OutfitDetail = { pieces: cut(false), head };
  return { player, portrait: headFine ? { pieces: cut(true), head: headFine } : player, body, bodyFinish, plumes };
}
