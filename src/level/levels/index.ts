import level from '../level.json';
import type { LevelId, LevelSpec } from '../levelData';
import { BLACKOUT } from './blackout';
import { REHEARSAL } from './rehearsal';
import { TIDE } from './tide';

/**
 * nivel principal: del departamento a las azoteas y de ahi al ascensor.
 * sus medidas viven en json porque el generador de mallas de tools/world tambien las lee.
 */
export const MAIN_LEVEL: LevelSpec = {
  ...(level as unknown as LevelSpec),
  id: 'azoteas',
  name: 'Azoteas',
  bpm: 120,
  // la segunda mitad esta mas alta, por eso el limite de caida sube con ella.
  falls: [{ x: -Infinity, y: -9 }, { x: 100, y: -1 }],
  // al fondo del departamento, sobre la segunda pasarela y encima del pozo de la plataforma movil.
  treasures: [
    { kind: 'lollipop', x: -1.6, y: 1 },
    { kind: 'headphones', x: 42, y: 6.3 },
    { kind: 'player', x: 126.4, y: 11.3 },
  ],
  hitLimit: 3,
  screens: [{ x: 65, y: 0.1, width: 15, height: 6.2 }, { x: 143.5, y: 8.9, width: 15, height: 6 }],
  billboards: [
    { poster: 'cruce', x: 28, y: -1 },
    { poster: 'rayo', x: 87, y: 3.7 },
    { poster: 'fecha', x: 122, y: 8 },
  ],
  victory: 'La sombra escapó y llegaste al ascensor',
  defeat: 'Espera el aviso naranja antes de cruzar cada rayo.',
};

const LEVELS: readonly LevelSpec[] = [MAIN_LEVEL, TIDE, BLACKOUT, REHEARSAL];

/** el que sigue en el orden del menu; despues del ultimo no hay. */
export const nextLevel = (id: LevelId): LevelSpec | undefined => LEVELS[LEVELS.findIndex((item) => item.id === id) + 1];

export const findLevel = (id: LevelId): LevelSpec => LEVELS.find((item) => item.id === id) ?? MAIN_LEVEL;
