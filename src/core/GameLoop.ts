import { LOOP } from '../config/gameConfig';

/** bucle sincronizado con la pantalla, con delta limitado. */
export class GameLoop {
  private lastTime = 0;
  private readonly tick: (time: number) => void;

  constructor(update: (delta: number) => void, draw: (rawDelta: number) => void) {
    this.tick = (time) => {
      requestAnimationFrame(this.tick);
      const rawDelta = (time - this.lastTime) / 1000;
      this.lastTime = time;
      // tras una pestana inactiva el delta seria enorme y el personaje atravesaria el suelo.
      const elapsed = Math.min(Math.max(rawDelta, 0), LOOP.maxElapsed);
      // con pocos cuadros se avanza en varios pasos: con uno solo el juego se veia en camara lenta.
      const steps = Math.max(1, Math.ceil(elapsed / LOOP.maxDelta - 0.05));
      for (let i = 0; i < steps; i++) update(elapsed / steps);
      draw(rawDelta);
    };
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }
}
