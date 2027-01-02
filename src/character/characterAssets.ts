import * as THREE from 'three';
import modelUrl from '../assets/character/emilia.glb?url';
import bodyPaintUrl from '../assets/character/body-paint.webp?url';
import cardsUrl from '../assets/character/cards.webp?url';
import danceUrl from '../assets/character/dance.bin?url';
import portraitUrl from '../assets/character/emilia-menu.glb?url';
import headFinishUrl from '../assets/character/head-finish.webp?url';
import headPaintUrl from '../assets/character/head-paint.webp?url';
import longHairUrl from '../assets/character/melena.webp?url';
import longHairFineUrl from '../assets/character/melena-fine.webp?url';
import longHairReliefUrl from '../assets/character/melena-normal.webp?url';
import shadowUrl from '../assets/character/shadow.glb?url';
import irisUrl from '../assets/character/iris.webp?url';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from '../core/models';
import { loadColorMap, loadDataMap } from '../core/textures';
import { loadDance } from './danceClip';
import { loadOutfit, type OutfitAssets, type OutfitDetail } from './outfitAssets';

/** piel con dos estados: maquillaje de escenario y pintura negra. */
export interface SkinMaps {
  readonly stage: THREE.Texture;
  readonly paint: THREE.Texture;
  /** rojo: rugosidad de la pintura, verde: rugosidad, azul: metal. */
  readonly finish: THREE.Texture;
}

/** lo que la piel tiene igual con cualquier vestuario. */
export interface BaseSkin {
  readonly headPaint: THREE.Texture;
  readonly headFinish: THREE.Texture;
  readonly bodyPaint: THREE.Texture;
}

export interface CharacterAssets {
  readonly scene: THREE.Group;
  readonly skin: BaseSkin;
  /** vestuario principal, siempre disponible; la jefa sombra no lo usa. */
  readonly outfit: { readonly assets: OutfitAssets; readonly detail: OutfitDetail };
  /** tarjetas de pluma de la jefa sombra. */
  readonly cards: THREE.Texture;
  readonly iris: THREE.Texture;
  /** fibras del pelo recortadas, de la raiz arriba a la punta abajo. */
  /** melena suelta: arriba la superficie desplegada y abajo las hebras sueltas. */
  readonly longHair: THREE.Texture;
  readonly longHairRelief: THREE.Texture;
  readonly clips: readonly THREE.AnimationClip[];
}

/** los tres cuerpos del juego; comparten texturas y esqueleto. */
export interface CastAssets {
  readonly player: CharacterAssets;
  /** version de primer plano: piel subdividida y casi el doble de pelo. */
  readonly portrait: CharacterAssets;
  /** silueta liviana de la jefa final. */
  readonly shadow: CharacterAssets;
  /** el retrato es un modelo aparte y no una copia del de juego. */
  readonly detailed: boolean;
}

/** copia con esqueleto propio: dos cuerpos pueden moverse distinto con la misma malla en memoria. */
export const cloneCharacter = (assets: CharacterAssets): CharacterAssets => ({ ...assets, scene: clone(assets.scene) as THREE.Group });

/** detailed agrega el modelo del menu; en equipos moviles se reutiliza el de juego para cuidar la memoria. */
export async function loadCast(detailed: boolean): Promise<CastAssets> {
  const [model, shadow, portrait, outfit, headPaint, headFinish, bodyPaint, cards, iris, longHair, longHairRelief, dance] = await Promise.all([
    loadModel(modelUrl),
    loadModel(shadowUrl),
    detailed ? loadModel(portraitUrl) : null,
    loadOutfit('stage', detailed),
    loadColorMap(headPaintUrl),
    loadDataMap(headFinishUrl),
    loadColorMap(bodyPaintUrl),
    loadColorMap(cardsUrl),
    loadColorMap(irisUrl),
    loadColorMap(detailed ? longHairFineUrl : longHairUrl),
    loadDataMap(longHairReliefUrl),
    loadDance(danceUrl),
  ]);
  const shared = { skin: { headPaint, headFinish, bodyPaint }, outfit: { assets: outfit, detail: outfit.player }, cards, iris, longHair, longHairRelief };
  const player = { ...shared, scene: model.scene, clips: [...model.animations, dance] };
  return {
    player,
    detailed,
    shadow: { ...shared, scene: shadow.scene, clips: [...shadow.animations, dance] },
    portrait: portrait
      ? { ...shared, outfit: { assets: outfit, detail: outfit.portrait }, scene: portrait.scene, clips: [...portrait.animations, dance] }
      : cloneCharacter(player),
  };
}
