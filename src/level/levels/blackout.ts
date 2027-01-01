import type { LevelSpec, LightningSpec, SignSpec } from '../levelData';

const PINK = 0xff4fb8;
const CYAN = 0x3fe6ff;
const AMBER = 0xffa348;
const VIOLET = 0xa463ff;

const sign = (id: string, text: string, color: number, x: number, top: number, width: number, extra: Partial<SignSpec> = {}): SignSpec =>
  ({ id, text, color, x, top, width, ...extra });

/** el rayo cae en el medio del cartel que alimenta; la cadena avanza un cartel cada 1,3 segundos. */
const rod = (x: number, groundY: number, order: number): LightningSpec => ({ x, groundY, period: 5.2, delay: order * 1.3, height: 5 });

/**
 * se corto la luz del barrio: los carteles de neon solo sostienen mientras tienen corriente.
 * sus nombres son canciones de los albumes de emilia, "¿tu crees en mi?" y ".mp3", como guiño.
 */
export const BLACKOUT: LevelSpec = {
  id: 'apagon',
  name: 'Apagón',
  bpm: 120,
  startX: 20,
  startY: 0,
  falls: [{ x: -Infinity, y: -8 }, { x: 60, y: -4 }, { x: 100, y: -2 }],
  elevatorX: 179,
  elevatorY: 6.4,
  platforms: [
    { kind: 'roof', x: 18, top: 0, width: 20, height: 12 },
    { kind: 'roof', x: 38, top: 4, width: 5, height: 16 },
    { kind: 'roof', x: 63.6, top: 4.4, width: 5, height: 16 },
    { kind: 'roof', x: 83.4, top: 4.4, width: 6, height: 16 },
    { kind: 'gantry', x: 91.4, top: 4.4, width: 6, height: 0.6 },
    { kind: 'roof', x: 99.6, top: 6.4, width: 14, height: 18 },
    { kind: 'roof', x: 128.8, top: 6.4, width: 5, height: 18 },
    { kind: 'roof', x: 149.2, top: 6.4, width: 36, height: 18 },
  ],
  signs: [
    // presentar: sin pozo abajo, el cartel es el escalon que falta.
    sign('bar', 'INTOXICAO', AMBER, 33.6, 2, 3.2),
    // desarrollar: tres sobre el vacio, cada uno con su tablero a la vista.
    sign('radio', 'JAGGER', CYAN, 45.6, 4, 3.6), sign('hotel', 'EXCLUSIVE', PINK, 51.8, 5.2, 3.6), sign('disco', 'GUERRERO', VIOLET, 57.8, 5.2, 3.4),
    // girar: encender uno apaga el otro.
    sign('cine', 'LATIN GIRL', PINK, 71.2, 4.4, 3.6), sign('teatro', 'LA ORIGINAL', AMBER, 77.4, 5.2, 3.6, { startsOn: true }),
    // riesgo opcional: arriba, con el tiempo contado.
    sign('tango', 'A 1000 KM', CYAN, 90.6, 6.6, 3, { hold: 5.5 }), sign('noche', 'MUÑECOS', VIOLET, 95.6, 8.6, 3, { hold: 6.5 }), sign('vinilo', 'LA BALADA', PINK, 100.8, 10.4, 3, { hold: 7.5 }),
    // unico lugar desde el que se alcanza el fusible de la barrera, ademas del camino alto.
    sign('luna', 'GTA', AMBER, 104.6, 8.9, 2.6),
    // la tormenta hace de puente.
    sign('en', 'JET', CYAN, 116, 6.4, 4, { rod: 0 }), sign('vivo', 'SET', PINK, 122.4, 6.8, 4, { rod: 1 }),
    sign('hoy', 'NO SE VE', AMBER, 136.2, 6.6, 4, { rod: 2 }), sign('gratis', 'OJITOS VERDES', VIOLET, 142.6, 7, 4, { rod: 3 }),
    // refugios de la pelea.
    sign('luz', '24 HS', CYAN, 156, 8.7, 3.2, { hold: 5 }), sign('club', 'FACTS', PINK, 166.8, 8.7, 3.2, { hold: 5 }),
  ],
  panels: [
    { x: 31.4, groundY: 0, signs: ['bar'] },
    // cada tablero va en el hueco, pegado al borde anterior: con el telefono parado, mas lejos no se ve.
    { x: 44.6, groundY: 4, signs: ['radio'] },
    { x: 50.6, groundY: 4, signs: ['hotel'] },
    { x: 56.8, groundY: 5.2, signs: ['disco'] },
    { x: 70, groundY: 4.4, signs: ['cine'], cuts: ['teatro'] },
    { x: 76, groundY: 4.4, signs: ['teatro'], cuts: ['cine'] },
    { x: 88, groundY: 4.4, signs: ['tango', 'noche', 'vinilo'] },
    { x: 103.6, groundY: 6.4, signs: ['luna'] },
    { x: 160.2, groundY: 6.4, signs: ['luz'], dormant: true },
    { x: 165.8, groundY: 6.4, signs: ['club'], dormant: true },
  ],
  lightning: [rod(118, 6.4, 0), rod(124.4, 6.8, 1), rod(138.2, 6.6, 0), rod(144.6, 7, 1)],
  barriers: [{ x: 108.8, groundY: 6.4, fuseX: 107, fuseHeight: 5.6, height: 8 }],
  // cada uno cuida un tablero: hay que elegir a que dispararle primero.
  drones: [
    { x: 48.6, y: 7.6, range: 0.9 }, { x: 60, y: 8.6, range: 1 }, { x: 79.6, y: 8.4, range: 1.1 }, { x: 87, y: 8.6, range: 1.4 }, { x: 105, y: 11.4, range: 1.2 },
  ],
  pickups: [
    { kind: 'paint', x: 35.2, y: 3.2 }, { kind: 'paint', x: 53.6, y: 6.5 }, { kind: 'health', x: 66, y: 5.6 },
    { kind: 'paint', x: 92.1, y: 7.8 }, { kind: 'paint', x: 97.1, y: 9.8 }, { kind: 'health', x: 102.3, y: 11.6 }, { kind: 'paint', x: 101.5, y: 11.6 },
    { kind: 'health', x: 111.8, y: 7.6 }, { kind: 'paint', x: 131.3, y: 7.6 }, { kind: 'health', x: 150.6, y: 7.6 }, { kind: 'paint', x: 152, y: 7.6 },
  ],
  // sobre dos huecos y arriba de LA BALADA, que dura poco.
  treasures: [
    { kind: 'lollipop', x: 50.4, y: 8.4 },
    { kind: 'headphones', x: 103.2, y: 14.2 },
    { kind: 'player', x: 141.4, y: 10.4 },
  ],
  billboards: [
    { poster: 'cruce', x: 30.6, y: 0 },
    { poster: 'rayo', x: 86.4, y: 4.4 },
    { poster: 'fecha', x: 150, y: 6.4 },
  ],
  hitLimit: 4,
  screens: [],
  props: [
    { kind: 'air', x: 23, y: 0 }, { kind: 'tank', x: 26.8, y: 0 }, { kind: 'antenna', x: 39.4, y: 4 }, { kind: 'air', x: 66.4, y: 4.4 },
    { kind: 'antenna', x: 85, y: 4.4 }, { kind: 'duct', x: 100.4, y: 6.4 }, { kind: 'tank', x: 109.8, y: 6.4 }, { kind: 'air', x: 131, y: 6.4 },
    { kind: 'duct', x: 150.4, y: 6.4 }, { kind: 'antenna', x: 173.4, y: 6.4 }, { kind: 'tank', x: 183, y: 6.4 },
  ],
  checkpoints: [{ x: 66, y: 4.4 }, { x: 112.2, y: 6.4 }, { x: 131.3, y: 6.4 }, { x: 151.4, y: 6.4 }],
  tips: [
    { minX: 24, maxX: 33.4, minY: -1, maxY: 1.5, text: 'Dispara al tablero: le da corriente al cartel y puedes pisarlo' },
    { minX: 63.6, maxX: 71, minY: 4, maxY: 6, text: 'Dispara al tablero para encender LATIN GIRL' },
    { minX: 71, maxX: 75.2, minY: 4, maxY: 6, text: 'El próximo enciende LA ORIGINAL y apaga LATIN GIRL: dispara y salta' },
    { minX: 84, maxX: 89.4, minY: 4, maxY: 5, text: 'Arriba hay premios, pero la luz dura poco' },
    { minX: 101, maxX: 108.6, minY: 6, maxY: 9.6, text: 'El fusible está arriba: súbete a GTA y dispara saltando' },
    { minX: 109.4, maxX: 113.6, minY: 6, maxY: 7.4, text: 'Cada rayo enciende el cartel donde cae: cruza detrás de él' },
  ],
  arena: { boss: 'marana', left: 154.5, right: 171.5, trigger: 157, floor: 6.4, storm: [163] },
  blackout: true,
  victory: 'Venciste a La Maraña y volvió la luz',
  defeat: 'Busca el tablero que late: un disparo enciende el cartel que te falta.',
};
