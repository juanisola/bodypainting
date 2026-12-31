import { clamp } from './math';

/** pulsos de un compas. */
export const BAR = 4;
/** cuanto puede apurar o demorar el reloj para alcanzar a la musica sin que se note un salto. */
const MAX_NUDGE = 0.12;
/** con mas diferencia que esta, en pulsos, conviene saltar: la musica recien empieza o cambio. */
const RESYNC_GAP = 1;

/**
 * reloj de los peligros que van a tempo.
 * avanza solo y se deja llevar por la musica: sin audio el nivel se juega igual.
 * para usar otra cancion alcanza con que music informe el pulso que esta sonando.
 */
export class BeatClock {
  /** pulsos desde que empezo el nivel; el primer golpe de cada compas es multiplo de cuatro. */
  beat = 0;

  constructor(readonly bpm: number) {}

  get beatSeconds(): number {
    return 60 / this.bpm;
  }

  /** golpe visible: vale uno en el pulso y se apaga antes del siguiente. */
  get pulse(): number {
    return (1 - (this.beat % 1)) ** 3;
  }

  reset(): void {
    this.beat = 0;
  }

  /** music es el pulso que suena, contado desde cualquier compas; nulo si no hay sonido. */
  update(delta: number, music: number | null): void {
    const step = delta / this.beatSeconds;
    if (music === null) {
      this.beat += step;
      return;
    }
    const gap = music - this.beat - step;
    const drift = gap - Math.round(gap / BAR) * BAR;
    if (Math.abs(drift) > RESYNC_GAP) this.beat += step + (drift + BAR) % BAR;
    else this.beat += step + clamp(drift, -MAX_NUDGE * step, MAX_NUDGE * step);
  }

  /** segundos que faltan para el proximo pulso offset de un ciclo de every pulsos. */
  secondsUntil(every: number, offset: number): number {
    return ((((offset - this.beat) % every) + every) % every) * this.beatSeconds;
  }
}
