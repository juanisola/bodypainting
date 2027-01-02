import { loadCast, type CastAssets } from '../character/characterAssets';
import { passDetailReady } from '../character/passDetail';
import { loadWorldAssets, type WorldAssets } from '../render/worldAssets';

/** todo lo que se descarga antes de empezar. */
export interface GameAssets {
  readonly cast: CastAssets;
  readonly world: WorldAssets;
}

export async function loadGameAssets(): Promise<GameAssets> {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const [cast, world] = await Promise.all([loadCast(!isTouch), loadWorldAssets(), passDetailReady]);
  return { cast, world };
}
