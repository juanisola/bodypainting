import { clamp } from '../../core/math';

/** arranca y llega con aceleracion cero, como un movimiento voluntario humano. */
export const minimumJerk = (value: number): number => {
  const t = clamp(value, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** sube entre start y peak y baja hasta end; cero fuera de ese rango. */
export const pulse = (time: number, start: number, peak: number, end: number): number =>
  time < peak ? minimumJerk((time - start) / (peak - start)) : 1 - minimumJerk((time - peak) / (end - peak));

/** golpe de cada pulso: cae rapido, sube lento y un instante antes toma impulso hacia el lado contrario. */
export const beatHit = (beat: number): number => {
  const phase = beat - Math.floor(beat);
  return pulse(phase, -0.06, 0.13, 0.8) + pulse(phase - 1, -0.06, 0.13, 0.8) - pulse(phase, 0.62, 0.82, 0.96) * 0.22;
};

/** suma de ondas de periodos sin relacion: se mueve siempre y nunca repite. */
export const drift = (time: number, seed: number): number =>
  (Math.sin(time * 0.83 + seed) + Math.sin(time * 1.37 + seed * 2.1) * 0.6 + Math.sin(time * 2.31 + seed * 3.7) * 0.25) / 1.85;

/** respiracion: inspira mas rapido de lo que suelta y descansa un instante vacia. */
export const breathe = (time: number, period: number): number => {
  const phase = (time / period) % 1;
  return phase < 0.4 ? minimumJerk(phase / 0.4) : 1 - minimumJerk((phase - 0.4) / 0.48);
};

/** valor que viaja de a ratos hacia un destino nuevo y despues se queda quieto. */
export class Wander {
  value = 0;
  private from = 0;
  private to = 0;
  private clock = 1;
  private duration = 1;

  get settled(): boolean {
    return this.clock >= this.duration;
  }

  /** delay lo deja quieto un instante antes de salir. */
  go(target: number, duration: number, delay = 0): void {
    this.from = this.value;
    this.to = target;
    this.duration = duration;
    this.clock = -delay;
  }

  update(delta: number): number {
    this.clock += delta;
    this.value = this.from + (this.to - this.from) * minimumJerk(this.clock / this.duration);
    return this.value;
  }
}
