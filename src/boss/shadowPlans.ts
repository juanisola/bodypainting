import { MOVES, type ShadowMove } from './shadowMoves';

export interface ShadowPhase {
  /** parte de la vida con la que termina. */
  readonly until: number;
  /** segundos entre un ataque y el siguiente. */
  readonly rest: number;
  readonly combo: number;
  /** el primero abre la fase: es el ataque nuevo que se presenta. */
  readonly moves: readonly ShadowMove[];
  readonly hasBuoys?: true;
  readonly isDark?: true;
  readonly tip?: string;
}

/** un encuentro con la sombra: es siempre la misma, con mas recursos cada vez. */
export interface ShadowPlan {
  readonly touchDamage: number;
  /** se deshace en humo y se va en lugar de caer. */
  readonly escapes: boolean;
  /** anuncia y ataca con el pulso de la musica. */
  readonly isOnBeat: boolean;
  readonly phases: readonly ShadowPhase[];
}

const { slashes, dash, slam, march, flood, siege } = MOVES;

/** primer encuentro: ensena los tres ataques basicos, de a uno. */
export const WEAK_SHADOW: ShadowPlan = {
  touchDamage: 14, escapes: true, isOnBeat: false,
  phases: [{ until: 0.66, rest: 1, combo: 0, moves: [slashes, dash, slam] }],
};

/** pelea final: cada fase toma lo que enseno un nivel. */
export const FULL_SHADOW: ShadowPlan = {
  touchDamage: 18, escapes: false, isOnBeat: true,
  phases: [
    { until: 0.75, rest: 0.5, combo: 1, moves: [slashes, dash, slam] },
    { until: 0.5, rest: 0.5, combo: 1, moves: [march, slashes, dash, slam], tip: 'Un rayo por golpe: cuenta y cruza' },
    { until: 0.25, rest: 0.5, combo: 2, moves: [flood, dash, march, slam, slashes], hasBuoys: true, tip: 'Cuando la pintura suba, rebota en los drones' },
    { until: 0, rest: 0.25, combo: 2, moves: [siege, dash, slam, slashes, march], isDark: true, tip: 'Enciende un cartel y súbete: abajo no hay lugar seguro' },
  ],
};
