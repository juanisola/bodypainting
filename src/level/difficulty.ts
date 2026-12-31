import type { LevelId } from './levelData';

/** tiempos del rayo; pace acorta el ciclo de los sueltos: los que siguen la musica conservan su pulso. */
export interface LightningTiming {
  readonly pace: number;
  /** segundos de aviso. con menos de 0,6 no se llega a leer en un telefono parado. */
  readonly warn: number;
}

/** segundos que un dron apunta y los que espera entre un disparo y el siguiente. */
export interface DroneTiming {
  readonly aim: number;
  readonly rest: number;
}

export interface Difficulty {
  readonly lightning: LightningTiming;
  readonly drone: DroneTiming;
  /** segundos a salvo antes de que la vida empiece a volver. */
  readonly regenDelay: number;
}

/** la curva entera en un solo lugar: cada nivel aprieta un poco mas que el anterior. */
export const DIFFICULTY: Readonly<Record<LevelId, Difficulty>> = {
  azoteas: { lightning: { pace: 0.75, warn: 0.7 }, drone: { aim: 0.42, rest: 1.3 }, regenDelay: 4 },
  marea: { lightning: { pace: 0.72, warn: 0.7 }, drone: { aim: 0.4, rest: 1.2 }, regenDelay: 5 },
  apagon: { lightning: { pace: 0.68, warn: 0.65 }, drone: { aim: 0.38, rest: 1.1 }, regenDelay: 5 },
  ensayo: { lightning: { pace: 1, warn: 0.6 }, drone: { aim: 0.35, rest: 1 }, regenDelay: 7 },
};
