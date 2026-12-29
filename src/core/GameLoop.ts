import { LOOP } from '../config/gameConfig';

/** bucle sincronizado con la pantalla, con delta limitado. */
export class GameLoop {
  private lastTime = 0;
  private readonly tick: (time: number) => void;

  constructor(onFrame: (delta: number, rawDelta: number) => void) {
    this.tick = (time) => {
      requestAnimationFrame(this.tick);
      const rawDelta = (time - this.lastTime) / 1000;
      this.lastTime = time;
      // tras una pestana inactiva el delta seria enorme y el personaje atravesaria el suelo.
      onFrame(Math.min(Math.max(rawDelta, 0), LOOP.maxDelta), rawDelta);
    };
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }
}
