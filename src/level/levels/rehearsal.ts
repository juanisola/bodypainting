import type { LevelSpec, LightningSpec, PlatformSpec } from '../levelData';

/** un rayo por compas; cada bobina cae un pulso despues que la anterior, a la velocidad de la carrera. */
const stageBolt = (x: number, offset: number): LightningSpec => ({ x, groundY: 0, period: 2, delay: 0, beats: { every: 4, offset } });

/** sube y baja cada dos pulsos; las vecinas van a contramano. */
const riser = (x: number, top: number, offset: number): PlatformSpec =>
  ({ kind: 'mover', x, top, width: 3, height: 0.4, motion: { x: 0, y: 0.8, period: 4, beats: { every: 2, offset } } });

/**
 * azotea escenario donde todo sigue el pulso de la musica.
 * el tempo es el de bodypainting: si algun dia suena la cancion, los peligros ya caen con ella.
 */
export const REHEARSAL: LevelSpec = {
  id: 'ensayo',
  name: 'Ensayo general',
  bpm: 120,
  startX: 20,
  startY: 0,
  falls: [{ x: -Infinity, y: -8 }, { x: 90, y: -4 }, { x: 104, y: -1 }],
  elevatorX: 143,
  elevatorY: 8,
  spotlight: true,
  platforms: [
    { kind: 'roof', x: 18, top: 0, width: 38, height: 12 },
    { kind: 'roof', x: 58.4, top: 0, width: 15, height: 12 },
    riser(75.8, 0.8, 0), riser(81.2, 2.4, 2),
    { kind: 'roof', x: 86.8, top: 4, width: 6, height: 16 },
    riser(95.2, 4.8, 0), riser(100.6, 6.4, 2),
    { kind: 'roof', x: 106, top: 8, width: 19, height: 20 },
    { kind: 'block', x: 113, top: 10, width: 2, height: 2 },
    { kind: 'gantry', x: 116.4, top: 12, width: 4, height: 0.6 },
    { kind: 'roof', x: 127.6, top: 8, width: 26, height: 20 },
  ],
  lightning: [stageBolt(36, 0), stageBolt(39.6, 1), stageBolt(43.2, 2), stageBolt(46.8, 3), stageBolt(50.4, 0)],
  barriers: [],
  drones: [{ x: 91.6, y: 7.6, range: 0.6, beat: 3 }, { x: 107.4, y: 11.4, range: 0.8, beat: 3 }],
  pickups: [
    { kind: 'health', x: 64, y: 1.2 }, { kind: 'paint', x: 70.5, y: 1.2 }, { kind: 'health', x: 90, y: 5.2 },
    { kind: 'paint', x: 122.2, y: 17.6 }, { kind: 'paint', x: 123.2, y: 17.6 }, { kind: 'health', x: 124.2, y: 17.6 },
  ],
  signs: [{ id: 'bis', text: 'BIS', color: 0xff4fb8, x: 121.6, top: 14.2, width: 3.2 }],
  solo: {
    // tres alturas: desde el piso, desde el bloque y desde la pasarela.
    lamps: [{ x: 120.8, y: 9.3 }, { x: 119.4, y: 11.2 }, { x: 122.8, y: 13.3 }],
    opens: 'bis',
  },
  speakers: [{ x: 26.6, y: 0 }, { x: 31.4, y: 0 }, { x: 53.4, y: 0 }],
  screens: [{ x: 65.8, y: 0.1, width: 13.4, height: 6.2 }, { x: 143, y: 8.9, width: 15, height: 6 }],
  props: [
    { kind: 'air', x: 21, y: 0 }, { kind: 'antenna', x: 38, y: 0 }, { kind: 'duct', x: 43.6, y: 0 },
    { kind: 'speakers', x: 89.8, y: 4 }, { kind: 'duct', x: 107, y: 8 }, { kind: 'speakers', x: 130, y: 8 }, { kind: 'speakers', x: 152.2, y: 8 },
    { kind: 'frame', x: 135.2, y: 8 },
  ],
  checkpoints: [{ x: 60.6, y: 0 }, { x: 89.8, y: 4 }, { x: 109, y: 8 }],
  tips: [
    { minX: 23, maxX: 33.5, minY: -1, maxY: 4, text: 'Escucha el pulso: aquí todo cae con la música' },
    { minX: 72, maxX: 75.4, minY: -1, maxY: 2, text: 'Las plataformas saltan cada dos golpes' },
    { minX: 107, maxX: 112.8, minY: 7, maxY: 9.6, text: 'Toca los focos en orden con el rayo cargado: el que sigue late' },
  ],
  musicBreak: [56, 74],
  victory: 'Terminaste el ensayo',
  defeat: 'Cuenta hasta cuatro: los rayos caen uno por golpe, en fila.',
};
