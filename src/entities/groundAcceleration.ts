import { PLAYER } from '../config/gameConfig';

/** arrancar y frenar cuestan; girar sobre la marcha sigue siendo inmediato para no perder control. */
export function groundAcceleration(axis: number, velocityX: number): number {
  if (axis === 0) return PLAYER.groundBrake;
  return axis * velocityX < 0 ? PLAYER.groundTurn : PLAYER.groundAcceleration;
}
