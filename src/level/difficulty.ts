import type { LevelId } from './levelData';
import { MODES, type ModeId, type ModeRules } from './modes';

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

/** por debajo de esto un aviso no se llega a leer, por mas dificil que sea el modo. */
const FLOOR = { warn: 0.6, aim: 0.35 } as const;

/** la curva entera en un solo lugar: cada nivel aprieta un poco mas que el anterior. es el modo medio. */
const CURVE: Readonly<Record<LevelId, Difficulty>> = {
  azoteas: { lightning: { pace: 0.75, warn: 0.7 }, drone: { aim: 0.42, rest: 1.3 }, regenDelay: 4 },
  marea: { lightning: { pace: 0.72, warn: 0.7 }, drone: { aim: 0.4, rest: 1.2 }, regenDelay: 5 },
  apagon: { lightning: { pace: 0.68, warn: 0.65 }, drone: { aim: 0.38, rest: 1.1 }, regenDelay: 5 },
  ensayo: { lightning: { pace: 1, warn: 0.6 }, drone: { aim: 0.35, rest: 1 }, regenDelay: 7 },
};

const scale = ({ lightning, drone, regenDelay }: Difficulty, rules: ModeRules): Difficulty => ({
  lightning: { pace: lightning.pace * rules.boltPeriod, warn: Math.max(FLOOR.warn, lightning.warn * rules.boltWarn) },
  drone: { aim: Math.max(FLOOR.aim, drone.aim * rules.droneAim), rest: drone.rest * rules.droneRest },
  regenDelay: regenDelay * rules.regenDelay,
});

/** valores vigentes: los objetos se conservan y cambian por dentro, asi el modo se aplica sin rearmar el nivel. */
export const DIFFICULTY: Readonly<Record<LevelId, Difficulty>> = structuredClone(CURVE);
export const rules: ModeRules = { ...MODES.medio.rules };
let current: ModeId = 'medio';

export const currentMode = (): ModeId => current;

export function applyMode(mode: ModeId): void {
  current = mode;
  Object.assign(rules, MODES[mode].rules);
  for (const id of Object.keys(CURVE) as LevelId[]) {
    const next = scale(CURVE[id], rules);
    Object.assign(DIFFICULTY[id].lightning, next.lightning);
    Object.assign(DIFFICULTY[id].drone, next.drone);
    Object.assign(DIFFICULTY[id], { regenDelay: next.regenDelay });
  }
}
