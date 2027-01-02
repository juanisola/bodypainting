import { BEAT_SECONDS, DANCE_BEATS } from '../character/motion/danceSteps';
import type { ScreenName } from '../ui/Screens';

export type GameState = 'title' | 'briefing' | 'playing' | 'paused' | 'riding' | 'victory' | 'gameOver';

/** pantalla de cada estado; jugando y en el ascensor no hay ninguna. */
export const STATE_SCREENS: Partial<Record<GameState, ScreenName>> = {
  title: 'title', briefing: 'controls', paused: 'pause', victory: 'victory', gameOver: 'gameOver',
};

/** la pose final se sostiene un momento antes de mostrar el resultado. */
export const DANCE_TIME = DANCE_BEATS * BEAT_SECONDS + 1.9;
/** tope por si algo impide llegar al centro de la cabina. */
export const RIDE_LIMIT = 24;
