import level from './level.json';

/** aspecto y comportamiento de una superficie. */
export type PlatformKind = 'interior' | 'roof' | 'block' | 'gantry' | 'mover';

/** superficie pisable; x es el borde izquierdo y top la altura del piso. */
export interface PlatformSpec {
  readonly kind: PlatformKind;
  readonly x: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly motion?: { readonly x: number; readonly y: number; readonly period: number };
}

/** rayo periodico; delay desfasa el ciclo para formar secuencias. */
export interface LightningSpec {
  readonly x: number;
  readonly groundY: number;
  readonly period: number;
  readonly delay: number;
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

export interface LevelSpec {
  readonly startX: number;
  readonly startY: number;
  readonly killY: number;
  readonly elevatorX: number;
  readonly elevatorY: number;
  readonly arena: ArenaSpec;
  readonly platforms: readonly PlatformSpec[];
  readonly lightning: readonly LightningSpec[];
  readonly barriers: readonly BarrierSpec[];
  readonly drones: readonly DroneSpec[];
  readonly pickups: readonly PickupSpec[];
}

/**
 * unico nivel: del departamento a las azoteas y de ahi al ascensor.
 * vive en json porque el generador de mallas de tools/world lee las mismas medidas.
 */
export const LEVEL = level as LevelSpec;
