import { BEAT_SECONDS } from '../character/motion/danceSteps';
import type { Player } from '../entities/Player';
import type { Exit } from '../level/Exit';
import { clamp, damp } from './math';

/** paso tranquilo con el que llega a su lugar, en metros por segundo. */
const WALK_SPEED = 1.4;
/** de frente a camara, apenas de tres cuartos. */
const DANCE_YAW = 0.15;
/** pulsos de tolerancia para arrancar con el golpe, y cuanto puede apurar o demorar el paso sin que se note. */
const START_WINDOW = 0.08;
const MAX_NUDGE = 0.05;

/** cierre del nivel: camina hasta la meta y baila. */
export class Finale {
  isRunning = false;
  private speed = 0;

  constructor(private readonly player: Player) {}

  reset(): void {
    this.isRunning = false;
  }

  start(exit: Exit): void {
    this.isRunning = true;
    this.speed = Math.abs(this.player.body.velocityX) * 0.4;
    this.player.celebrate();
    exit.leave();
  }

  /** entra caminando; recien cuando llega a su lugar empieza a contar el baile. */
  update(delta: number, exit: Exit, beat: number | null): void {
    if (!this.isRunning) return;
    const { player } = this;
    const { body } = player;
    body.y = exit.y + exit.lift + exit.step;
    const gapX = exit.x - body.x;
    const gapZ = exit.depth - player.depth;
    const distance = Math.hypot(gapX, gapZ);
    if (distance > 0.02) {
      this.speed = damp(this.speed, Math.min(WALK_SPEED, distance * 4.5), 7, delta);
      const step = Math.min(1, (this.speed * delta) / distance);
      body.x += gapX * step;
      player.depth += gapZ * step;
    }
    // entra de espaldas y gira al llegar, como quien se sube a un ascensor de verdad.
    player.rideYaw = distance > 0.3 ? Math.atan2(gapX, gapZ) : DANCE_YAW;
    if (distance < 0.09) this.keepBeat(delta, beat);
  }

  /** el baile arranca justo en un golpe de la musica y despues corrige apenas su paso para no separarse; sin audio corre solo. */
  private keepBeat(delta: number, beat: number | null): void {
    const { player } = this;
    const position = Math.max(0, player.danceTime) / BEAT_SECONDS;
    const gap = beat === null ? 0 : beat - position;
    const drift = gap - Math.round(gap);
    if (player.danceTime < 0 && Math.abs(drift) > START_WINDOW) return;
    player.danceTime = Math.max(0, player.danceTime) + delta * (1 + clamp(drift, -MAX_NUDGE, MAX_NUDGE));
  }
}
