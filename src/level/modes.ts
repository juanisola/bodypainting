/** de la mas suave a la mas exigente: el orden decide para cual cuenta una marca. */
export const MODE_IDS = ['historia', 'facil', 'medio', 'dificil'] as const;
export type ModeId = (typeof MODE_IDS)[number];

/** factores sobre los valores de cada nivel; uno deja el juego como fue pensado. */
export interface ModeRules {
  readonly damage: number;
  readonly bossDamage: number;
  readonly regenDelay: number;
  readonly boltWarn: number;
  readonly boltPeriod: number;
  readonly droneAim: number;
  readonly droneRest: number;
  readonly shotSpeed: number;
  readonly bossRest: number;
  readonly tideSpeed: number;
  readonly signHold: number;
  /** segundos sin recibir otro golpe. */
  readonly mercy: number;
  /** vida que vuelve por segundo. */
  readonly regenRate: number;
  /** segundos de margen que se suman antes y despues del borde al saltar. */
  readonly jumpGrace: number;
}

export interface Mode {
  readonly name: string;
  readonly text: string;
  readonly rules: ModeRules;
}

export const MODES: Readonly<Record<ModeId, Mode>> = {
  historia: {
    name: 'Historia', text: 'Para disfrutar el recorrido',
    rules: {
      damage: 0.35, bossDamage: 1.5, regenDelay: 0.6, boltWarn: 1.5, boltPeriod: 1.25, droneAim: 1.6, droneRest: 1.8,
      shotSpeed: 0.75, bossRest: 1.8, tideSpeed: 0.7, signHold: 1.5, mercy: 2, regenRate: 10, jumpGrace: 0.05,
    },
  },
  facil: {
    name: 'Fácil', text: 'Con más margen',
    rules: {
      damage: 0.6, bossDamage: 1.25, regenDelay: 0.75, boltWarn: 1.25, boltPeriod: 1.15, droneAim: 1.3, droneRest: 1.4,
      shotSpeed: 0.85, bossRest: 1.4, tideSpeed: 0.85, signHold: 1.25, mercy: 1.7, regenRate: 8, jumpGrace: 0.02,
    },
  },
  medio: {
    name: 'Medio', text: 'La experiencia pensada',
    rules: {
      damage: 1, bossDamage: 1, regenDelay: 1, boltWarn: 1, boltPeriod: 1, droneAim: 1, droneRest: 1,
      shotSpeed: 1, bossRest: 1, tideSpeed: 1, signHold: 1, mercy: 1.4, regenRate: 6, jumpGrace: 0,
    },
  },
  dificil: {
    name: 'Difícil', text: 'Para quien ya lo conoce',
    rules: {
      damage: 1.35, bossDamage: 0.85, regenDelay: 1.5, boltWarn: 0.9, boltPeriod: 0.9, droneAim: 0.9, droneRest: 0.8,
      shotSpeed: 1.1, bossRest: 0.8, tideSpeed: 1.1, signHold: 0.9, mercy: 1.2, regenRate: 4, jumpGrace: 0,
    },
  },
};
