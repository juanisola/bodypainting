import type { LevelSpec, LightningSpec, SignSpec } from '../levelData';

const PINK = 0xff4fb8;
const CYAN = 0x3fe6ff;
const AMBER = 0xffa348;
const VIOLET = 0xa463ff;

const sign = (id: string, text: string, color: number, x: number, top: number, width: number, extra: Partial<SignSpec> = {}): SignSpec =>
  ({ id, text, color, x, top, width, ...extra });

/** el rayo cae en el medio del cartel que alimenta; la cadena avanza un cartel cada 1,3 segundos. */
const rod = (x: number, groundY: number, order: number): LightningSpec => ({ x, groundY, period: 5.2, delay: order * 1.3, height: 5 });

/** se corto la luz del barrio: los carteles de neon solo sostienen mientras tienen corriente. */
export const BLACKOUT: LevelSpec = {
  id: 'apagon',
  name: 'Apagón',
  bpm: 122,
  startX: 20,
  startY: 0,
  falls: [{ x: -Infinity, y: -8 }, { x: 60, y: -4 }, { x: 100, y: -2 }],
  elevatorX: 161,
  elevatorY: 6.4,
  platforms: [
    { kind: 'roof', x: 18, top: 0, width: 20, height: 12 },
    { kind: 'roof', x: 38, top: 4, width: 5, height: 16 },
    { kind: 'roof', x: 63.6, top: 4.4, width: 5, height: 16 },
    { kind: 'roof', x: 83.4, top: 4.4, width: 6, height: 16 },
    { kind: 'gantry', x: 91.4, top: 4.4, width: 6, height: 0.6 },
    { kind: 'roof', x: 99.6, top: 6.4, width: 14, height: 18 },
    { kind: 'roof', x: 128.8, top: 6.4, width: 5, height: 18 },
    { kind: 'roof', x: 149.2, top: 6.4, width: 18, height: 18 },
  ],
  signs: [
    // presentar: sin pozo abajo, el cartel es el escalon que falta.
    sign('bar', 'BAR', AMBER, 33.6, 2, 3.2),
    // desarrollar: tres sobre el vacio, cada uno con su tablero a la vista.
    sign('radio', 'RADIO', CYAN, 45.6, 4, 3.6), sign('hotel', 'HOTEL', PINK, 51.8, 5.2, 3.6), sign('disco', 'DISCO', VIOLET, 57.8, 5.2, 3.4),
    // girar: un solo tablero enciende uno y apaga el otro.
    sign('cine', 'CINE', PINK, 71.2, 4.4, 3.6), sign('teatro', 'TEATRO', AMBER, 77.4, 5.2, 3.6, { startsOn: true }),
    // riesgo opcional: arriba, con el tiempo contado.
    sign('tango', 'TANGO', CYAN, 90.6, 6.6, 3, { hold: 6.5 }), sign('noche', 'NOCHE', VIOLET, 95.6, 8.6, 3, { hold: 7.5 }), sign('vinilo', 'VINILO', PINK, 100.8, 10.4, 3, { hold: 8.5 }),
    // la tormenta hace de puente.
    sign('en', 'EN', CYAN, 116, 6.4, 4, { rod: 0 }), sign('vivo', 'VIVO', PINK, 122.4, 6.8, 4, { rod: 1 }),
    sign('hoy', 'HOY', AMBER, 136.2, 6.6, 4, { rod: 2 }), sign('gratis', 'GRATIS', VIOLET, 142.6, 7, 4, { rod: 3 }),
  ],
  panels: [
    { x: 31.4, groundY: 0, signs: ['bar'] },
    { x: 48.4, groundY: 4, signs: ['radio'] },
    { x: 54.6, groundY: 4, signs: ['hotel'] },
    { x: 60.4, groundY: 5.2, signs: ['disco'] },
    { x: 79.2, groundY: 4.6, signs: ['cine', 'teatro'], swaps: true },
    { x: 88, groundY: 4.4, signs: ['tango', 'noche', 'vinilo'] },
  ],
  lightning: [rod(118, 6.4, 0), rod(124.4, 6.8, 1), rod(138.2, 6.6, 0), rod(144.6, 7, 1)],
  barriers: [],
  drones: [{ x: 106.6, y: 9.6, range: 1.6 }],
  pickups: [
    { kind: 'paint', x: 35.2, y: 3.2 }, { kind: 'paint', x: 53.6, y: 6.5 }, { kind: 'health', x: 66, y: 5.6 },
    { kind: 'paint', x: 92.1, y: 7.8 }, { kind: 'paint', x: 97.1, y: 9.8 }, { kind: 'health', x: 102.3, y: 11.6 }, { kind: 'paint', x: 101.5, y: 11.6 },
    { kind: 'health', x: 111.6, y: 7.6 }, { kind: 'paint', x: 131.3, y: 7.6 },
  ],
  screens: [],
  props: [
    { kind: 'air', x: 23, y: 0 }, { kind: 'tank', x: 26.8, y: 0 }, { kind: 'antenna', x: 39.4, y: 4 }, { kind: 'air', x: 66.4, y: 4.4 },
    { kind: 'antenna', x: 85, y: 4.4 }, { kind: 'duct', x: 100.4, y: 6.4 }, { kind: 'tank', x: 109.8, y: 6.4 }, { kind: 'air', x: 131, y: 6.4 },
    { kind: 'duct', x: 150.4, y: 6.4 }, { kind: 'antenna', x: 155.6, y: 6.4 },
  ],
  checkpoints: [{ x: 66, y: 4.4 }, { x: 110.6, y: 6.4 }, { x: 131.3, y: 6.4 }],
  tips: [
    { minX: 24, maxX: 33.4, minY: -1, maxY: 1.5, text: 'Dispara al tablero: le da corriente al cartel y puedes pisarlo' },
    { minX: 63.6, maxX: 71, minY: 4, maxY: 6, text: 'Este tablero enciende un cartel y apaga el otro' },
    { minX: 84, maxX: 89.4, minY: 4, maxY: 5, text: 'Arriba hay premios, pero la luz dura poco' },
    { minX: 109, maxX: 113.6, minY: 6, maxY: 7.4, text: 'Cada rayo enciende el cartel donde cae: cruza detrás de él' },
  ],
  blackoutUntil: 150.5,
  victory: 'Le devolviste la luz a la ciudad',
  defeat: 'Busca el tablero que late: un disparo enciende el cartel que te falta.',
};
