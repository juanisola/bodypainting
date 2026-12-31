import type { LevelId, LevelSpec, TreasureKind } from '../level/levelData';
import type { ModeId } from '../level/modes';
import { readText, saveText } from './preferences';

/** en este orden se guardan: cambiarlo mezclaria lo que cada persona ya junto. */
export const TREASURES: readonly TreasureKind[] = ['lollipop', 'headphones', 'player'];
export const TREASURE_NAMES: Readonly<Record<TreasureKind, string>> = {
  lollipop: 'el chupetín', headphones: 'los auriculares', player: 'el reproductor',
};
/** las tres notas del nivel: llegar, jugar bien y explorar. */
export const NOTE = { arrive: 1, clean: 2, explore: 4 } as const;
export const ALL = 7;

/** lo ganado en un nivel y modo; cada numero junta tres respuestas de si o no. */
export interface Score {
  readonly notes: number;
  readonly treasures: number;
}

/** como termino una partida, con lo necesario para explicar la nota que falte. */
export interface Outcome extends Score {
  /** las que no se tenian antes de esta partida. */
  readonly fresh: number;
  readonly hits: number;
  readonly hitLimit: LevelSpec['hitLimit'];
  readonly fromStart: boolean;
}

export const treasureBit = (kind: TreasureKind): number => 1 << TREASURES.indexOf(kind);

export const countBits = (value: number): number => [1, 2, 4].filter((bit) => value & bit).length;

const scoreKey = (level: LevelId, mode: ModeId): string => `emilia-notas-${level}-${mode}`;

/** lo guardado puede estar editado o venir cortado: lo que no se entienda cuenta como nada. */
export function readScore(level: LevelId, mode: ModeId): Score {
  const [notes = 0, treasures = 0] = (readText(scoreKey(level, mode)) ?? '').split(',').map((part) => Number(part) & ALL);
  return { notes, treasures };
}

/** suma lo nuevo a lo que ya estaba: una nota ganada no se pierde. */
export function addScore(level: LevelId, mode: ModeId, notes: number, treasures: number): Score {
  const saved = readScore(level, mode);
  const next = { notes: saved.notes | notes, treasures: saved.treasures | treasures };
  saveText(scoreKey(level, mode), `${next.notes},${next.treasures}`);
  return next;
}
