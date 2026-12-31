import type { PropKind } from './ModuleKit';

/** aspecto y comportamiento de una superficie; wall es una pared maciza sin pieza propia. */
export type PlatformKind = 'interior' | 'roof' | 'block' | 'gantry' | 'mover' | 'balcony' | 'wall';

export type LevelId = 'azoteas' | 'marea' | 'apagon' | 'ensayo';

/** ida y vuelta de una plataforma; con beats se mueve de a golpes, al pulso de la musica. */
export interface MotionSpec {
  readonly x: number;
  readonly y: number;
  /** segundos de un ciclo completo; lo ignora quien se mueve por pulsos. */
  readonly period: number;
  readonly beats?: { readonly every: number; readonly offset: number };
}

/** superficie pisable; x es el borde izquierdo y top la altura del piso. */
export interface PlatformSpec {
  readonly kind: PlatformKind;
  readonly x: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly motion?: MotionSpec;
}

/** rayo periodico; delay desfasa el ciclo para formar secuencias. */
export interface LightningSpec {
  readonly x: number;
  readonly groundY: number;
  readonly period: number;
  readonly delay: number;
  /** alto de la descarga; en un hueco angosto no puede atravesar los balcones de arriba. */
  readonly height?: number;
  /** pulsos entre descargas y pulso del compas en que cae; reemplaza a period y delay. */
  readonly beats?: { readonly every: number; readonly offset: number };
}

/** barrera continua que se apaga al romper su fusible. */
export interface BarrierSpec {
  readonly x: number;
  readonly groundY: number;
  readonly fuseX: number;
}

export interface DroneSpec {
  readonly x: number;
  readonly y: number;
  readonly range: number;
  /** no ataca ni se rompe: golpearlo en el aire impulsa hacia arriba. */
  readonly bounces?: boolean;
  /** pulso del compas en que dispara, contado desde cero. */
  readonly beat?: number;
}

export interface PickupSpec {
  readonly kind: 'paint' | 'health';
  readonly x: number;
  readonly y: number;
}

/** escenario de la jefa final, entre la cortina de rayos y el ascensor. */
export interface ArenaSpec {
  readonly left: number;
  readonly right: number;
  /** al cruzar esta linea empieza la pelea. */
  readonly trigger: number;
  readonly floor: number;
  /** bobinas que descargan solo cuando la jefa las llama. */
  readonly storm: readonly number[];
}

/** cartel que solo sostiene mientras tiene corriente. */
export interface SignSpec {
  readonly id: string;
  readonly text: string;
  readonly color: number;
  readonly x: number;
  readonly top: number;
  readonly width: number;
  readonly startsOn?: boolean;
  /** segundos que dura la corriente; sin valor queda encendido. */
  readonly hold?: number;
  /** numero del rayo que lo alimenta. */
  readonly rod?: number;
}

/** tablero que se activa de un disparo; con swaps invierte cada cartel en vez de encenderlo. */
export interface PanelSpec {
  readonly x: number;
  readonly groundY: number;
  readonly signs: readonly string[];
  readonly swaps?: boolean;
}

/** tramo de la marea: despierta cuando el personaje pasa trigger y sube de from a until. */
export interface TideLeg {
  readonly trigger: number;
  readonly from: number;
  readonly until: number;
  readonly speed: number;
}

export interface TideSpec {
  readonly left: number;
  readonly width: number;
  readonly legs: readonly TideLeg[];
}

/** focos que se rompen en orden con el rayo cargado y encienden un cartel escondido. */
export interface SoloSpec {
  readonly lamps: readonly { readonly x: number; readonly y: number }[];
  readonly opens: string;
}

/** ayuda corta que aparece al entrar en una zona. */
export interface TipSpec {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly text: string;
}

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface LevelSpec {
  readonly id: LevelId;
  readonly name: string;
  /** pulsos por minuto: la musica y los peligros a tempo salen de este unico numero. */
  readonly bpm: number;
  readonly startX: number;
  readonly startY: number;
  /** por debajo de cada altura, desde esa x en adelante, se considera caida. */
  readonly falls: readonly Place[];
  readonly elevatorX: number;
  readonly elevatorY: number;
  /** el cierre es bajo un foco en lugar del ascensor. */
  readonly spotlight?: boolean;
  readonly arena?: ArenaSpec;
  readonly platforms: readonly PlatformSpec[];
  readonly lightning: readonly LightningSpec[];
  readonly barriers: readonly BarrierSpec[];
  readonly drones: readonly DroneSpec[];
  readonly pickups: readonly PickupSpec[];
  /** pantallas de puntos led detras del plano de juego. */
  readonly screens: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[];
  readonly props?: readonly { readonly kind: PropKind; readonly x: number; readonly y: number }[];
  readonly signs?: readonly SignSpec[];
  readonly panels?: readonly PanelSpec[];
  readonly tide?: TideSpec;
  readonly solo?: SoloSpec;
  /** torres de parlantes gigantes que laten con la musica. */
  readonly speakers?: readonly Place[];
  /** desde aca se reintenta despues de perder. */
  readonly checkpoints?: readonly Place[];
  readonly tips?: readonly TipSpec[];
  /** la ciudad arranca sin luz y vuelve al cruzar esta x. */
  readonly blackoutUntil?: number;
  /** entre estas x la base de la musica calla. */
  readonly musicBreak?: readonly [number, number];
  /** la sombra se asoma en este punto la primera vez que se llega a su altura. */
  readonly haunt?: Place;
  readonly victory: string;
  readonly defeat: string;
}
