import type { LevelSpec, LightningSpec, PlatformSpec } from '../levelData';

/** el hueco del edificio: nueve metros entre pared y pared. */
const LEFT = 20;
const WIDTH = 9;
const RIGHT = LEFT + WIDTH;
const ROOF = 88.8;
const STOREY = 6;

const balcony = (x: number, top: number, width: 2.4 | 3 | 4 = 3): PlatformSpec => ({ kind: 'balcony', x, top, width, height: 0.22 });
const left = (top: number, width: 2.4 | 3 | 4 = 3): PlatformSpec => balcony(LEFT + 0.4, top, width);
const right = (top: number, width: 2.4 | 3 | 4 = 3): PlatformSpec => balcony(RIGHT - 0.4 - width, top, width);

/** cada rayo ocupa la mitad de afuera del balcon: queda lugar para esperar contra la pared. */
const spark = (side: 'left' | 'right', groundY: number, delay: number): LightningSpec =>
  ({ x: side === 'left' ? LEFT + 2.6 : RIGHT - 2.6, groundY, period: 3.2, delay, height: 3.9 });

const floors = (top: number): number[] => Array.from({ length: Math.ceil(top / STOREY) }, (_, index) => index * STOREY);

/** subida por el hueco de un edificio que la sombra inunda de pintura; la mecanica nueva es rebotar en los drones boya. */
export const TIDE: LevelSpec = {
  id: 'marea',
  name: 'Marea negra',
  bpm: 120,
  startX: 22,
  startY: 0,
  falls: [{ x: -Infinity, y: -6 }, { x: RIGHT + 1, y: ROOF - 9 }],
  elevatorX: 41,
  elevatorY: ROOF,
  platforms: [
    { kind: 'wall', x: LEFT - 6, top: ROOF + 14, width: 6, height: ROOF + 24 },
    { kind: 'roof', x: LEFT - 1, top: 0, width: 11, height: 10 },
    { kind: 'wall', x: RIGHT, top: ROOF - 0.1, width: 12, height: ROOF + 8 },
    // sin marea: aprender a subir en zigzag.
    right(2.2), left(4.4), right(6.6), left(8.8), right(10.8, 4),
    // el primer rebote: si falla, cae en un balcon.
    left(16.2, 4), right(18.2), left(20.2, 4),
    // la marea despierta.
    right(22.4), left(24.6), right(26.8, 4), left(32.2, 4), right(34.4),
    // secreto debajo del descanso.
    right(30.4, 2.4),
    // descanso.
    left(36.4, 4), balcony(24.4, 36.4, 4), right(38.6), left(40.8), right(43), left(45.2, 4),
    // rayos en los balcones.
    right(47.4), left(49.6), right(51.8), left(54), right(56.2), left(58.4), right(60.6), left(62.8), right(65, 4),
    // tres rebotes seguidos y una plataforma que sube.
    left(76.2, 4),
    { kind: 'mover', x: 25, top: 77.4, width: 2.4, height: 0.4, motion: { x: 0, y: 3.4, period: 5 } },
    left(82.4, 2.4), right(84.4, 2.4), balcony(23.4, 86.6, 2.4),
    { kind: 'roof', x: RIGHT, top: ROOF, width: 18, height: 8 },
  ],
  lightning: [
    spark('left', 49.6, 0), spark('right', 51.8, 1.2), spark('right', 56.2, 0.8), spark('left', 58.4, 2), spark('left', 62.8, 1.6),
  ],
  barriers: [],
  drones: [
    // uno solo que ataca, antes de la marea: ensena a pegar mientras se trepa.
    { x: 25, y: 10.2, range: 1.4 },
    { x: 24.3, y: 14.7, range: 0, bounces: true },
    { x: 24.6, y: 30.7, range: 0.6, bounces: true },
    { x: 24.5, y: 68.9, range: 0.3, bounces: true },
    { x: 24.2, y: 71.6, range: 0.3, bounces: true },
    { x: 24.6, y: 74.3, range: 0.3, bounces: true },
  ],
  pickups: [
    { kind: 'paint', x: 21.9, y: 5.4 }, { kind: 'paint', x: 22.2, y: 21.3 },
    { kind: 'paint', x: 27.4, y: 31.4 }, { kind: 'paint', x: 26.7, y: 31.4 }, { kind: 'health', x: 28.1, y: 31.4 },
    { kind: 'health', x: 22.4, y: 46.3 }, { kind: 'paint', x: 27, y: 66.1 }, { kind: 'health', x: 22, y: 77.3 },
  ],
  // siempre contra la pared contraria a la que sigue el camino.
  treasures: [
    { kind: 'lollipop', x: 28, y: 14.6 },
    { kind: 'headphones', x: 28.1, y: 59.4 },
    { kind: 'player', x: 21.2, y: 86 },
  ],
  hitLimit: 4,
  screens: [],
  props: [
    ...floors(ROOF).flatMap((y, index) => [
      { kind: index % 2 ? 'patio1' as const : 'patio0' as const, x: LEFT, y },
      ...[LEFT - 6, LEFT - 12, RIGHT, RIGHT + 6].map((x, column) => ({
        kind: (index + column) % 2 ? 'tower1' as const : 'tower0' as const, x, y: x < LEFT ? y : y - STOREY - 1.6,
      })),
    ]),
    { kind: 'tower0', x: LEFT - 6, y: ROOF + 1.2 }, { kind: 'tower1', x: LEFT - 6, y: ROOF + 7.2 },
    { kind: 'antenna', x: 32.4, y: ROOF }, { kind: 'tank', x: 45.2, y: ROOF }, { kind: 'air', x: 35.6, y: ROOF },
  ],
  billboards: [
    { poster: 'cruce', x: 24.5, y: 11.4, z: -2.6, height: 3.6 },
    { poster: 'rayo', x: 24.5, y: 51, z: -2.6, height: 3.6 },
    { poster: 'fecha', x: 36, y: ROOF },
  ],
  tide: {
    left: LEFT,
    width: WIDTH,
    legs: [
      { trigger: 21.8, from: -5, until: 29.2, speed: 0.9 },
      // entre los rayos hay que esperar: la marea da ese tiempo.
      { trigger: 47, from: 29.2, until: 57, speed: 0.75 },
      { trigger: 65.5, from: 57, until: 85.2, speed: 1.15 },
    ],
  },
  checkpoints: [{ x: 22, y: 20.2 }, { x: 24.4, y: 36.4 }, { x: 26.6, y: 65 }],
  haunt: { x: 24.6, y: 67.4 },
  chase: { from: 66.4, until: 87.5, left: LEFT, right: RIGHT, every: 2.8 },
  tips: [
    { minX: LEFT, maxX: RIGHT, minY: 9.5, maxY: 16, text: 'Salta y golpea el dron celeste en el aire: te impulsa hacia arriba' },
    { minX: LEFT, maxX: RIGHT, minY: 22, maxY: 24.4, text: 'La marea sube: no pares' },
    { minX: LEFT, maxX: RIGHT, minY: 36, maxY: 38, text: 'Aquí la marea frena: recupera el aliento' },
    { minX: LEFT, maxX: RIGHT, minY: 64.6, maxY: 67, text: 'La sombra te sigue: esquiva sus medias lunas o frénalas con el escudo' },
  ],
  victory: 'Escapaste de la marea y de la sombra',
  defeat: 'Golpea los drones celestes en pleno salto para subir más rápido que la pintura.',
};
