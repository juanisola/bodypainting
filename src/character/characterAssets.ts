import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from '../assets/character/emilia.glb?url';
import bodyFinishUrl from '../assets/character/body-finish.webp?url';
import bodyPaintUrl from '../assets/character/body-paint.webp?url';
import bodyStageUrl from '../assets/character/body-stage.webp?url';
import cardsUrl from '../assets/character/cards.webp?url';
import danceUrl from '../assets/character/dance.bin?url';
import portraitUrl from '../assets/character/emilia-menu.glb?url';
import headFineUrl from '../assets/character/head-fine.webp?url';
import headFinishUrl from '../assets/character/head-finish.webp?url';
import headPaintUrl from '../assets/character/head-paint.webp?url';
import headStageUrl from '../assets/character/head-stage.webp?url';
import hairUrl from '../assets/character/hair.webp?url';
import longHairUrl from '../assets/character/melena.webp?url';
import longHairFineUrl from '../assets/character/melena-fine.webp?url';
import longHairReliefUrl from '../assets/character/melena-normal.webp?url';
import shadowUrl from '../assets/character/shadow.glb?url';
import irisUrl from '../assets/character/iris.webp?url';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadColorMap, loadDataMap } from '../core/textures';
import { loadDance } from './danceClip';

/** piel con dos estados: maquillaje de escenario y pintura negra. */
export interface SkinMaps {
  readonly stage: THREE.Texture;
  readonly paint: THREE.Texture;
  /** rojo: rugosidad de la pintura, verde: rugosidad, azul: metal. */
  readonly finish: THREE.Texture;
}

export interface CharacterAssets {
  readonly scene: THREE.Group;
  readonly head: SkinMaps;
  readonly body: SkinMaps;
  readonly cards: THREE.Texture;
  readonly iris: THREE.Texture;
  /** fibras del pelo recortadas, de la raiz arriba a la punta abajo. */
  readonly hair: THREE.Texture;
  /** melena suelta: arriba la superficie desplegada y abajo las hebras sueltas. */
  readonly longHair: THREE.Texture;
  readonly longHairRelief: THREE.Texture;
  readonly clips: readonly THREE.AnimationClip[];
}

async function loadSkin(stageUrl: string, paintUrl: string, finishUrl: string): Promise<SkinMaps> {
  const [stage, paint, finish] = await Promise.all([loadColorMap(stageUrl), loadColorMap(paintUrl), loadDataMap(finishUrl)]);
  return { stage, paint, finish };
}

/** los tres cuerpos del juego; comparten texturas y esqueleto. */
export interface CastAssets {
  readonly player: CharacterAssets;
  /** version de primer plano: piel subdividida y casi el doble de pelo. */
  readonly portrait: CharacterAssets;
  /** silueta liviana de la jefa final. */
  readonly shadow: CharacterAssets;
}

/** las mallas viajan comprimidas con meshopt, que se decodifica al vuelo. */
const loadModel = (url: string): Promise<GLTF> => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);

/** copia con esqueleto propio: dos cuerpos pueden moverse distinto con la misma malla en memoria. */
export const cloneCharacter = (assets: CharacterAssets): CharacterAssets => ({ ...assets, scene: clone(assets.scene) as THREE.Group });

/** detailed agrega el modelo del menu; en equipos moviles se reutiliza el de juego para cuidar la memoria. */
export async function loadCast(detailed: boolean): Promise<CastAssets> {
  const [model, shadow, portrait, head, body, cards, iris, hair, longHair, longHairRelief, fineStage, dance] = await Promise.all([
    loadModel(modelUrl),
    loadModel(shadowUrl),
    detailed ? loadModel(portraitUrl) : null,
    loadSkin(headStageUrl, headPaintUrl, headFinishUrl),
    loadSkin(bodyStageUrl, bodyPaintUrl, bodyFinishUrl),
    loadColorMap(cardsUrl),
    loadColorMap(irisUrl),
    loadColorMap(hairUrl),
    loadColorMap(detailed ? longHairFineUrl : longHairUrl),
    loadDataMap(longHairReliefUrl),
    detailed ? loadColorMap(headFineUrl) : null,
    loadDance(danceUrl),
  ]);
  const shared = { head, body, cards, iris, hair, longHair, longHairRelief };
  const player = { ...shared, scene: model.scene, clips: [...model.animations, dance] };
  return {
    player,
    shadow: { ...shared, scene: shadow.scene, clips: [...shadow.animations, dance] },
    portrait: portrait && fineStage
      ? { ...shared, head: { ...head, stage: fineStage }, scene: portrait.scene, clips: [...portrait.animations, dance] }
      : cloneCharacter(player),
  };
}
