import type { BeatClock } from '../core/BeatClock';
import type { LevelCast } from '../core/LevelCast';
import type { BossStage } from './Boss';
import type { ShadowTroupe } from './ShadowTroupe';

/** traduce lo que pide una pelea a las piezas del nivel en el que ocurre. */
export class ArenaStage implements BossStage {
  constructor(private readonly cast: LevelCast, private readonly troupe: ShadowTroupe) {}

  get storm(): BossStage['storm'] {
    return this.cast.level.storm;
  }

  get clock(): BeatClock {
    return this.cast.level.clock;
  }

  flood(seconds: number): void {
    this.cast.level.pool?.flood(seconds);
  }

  setPanels(live: boolean): void {
    this.cast.level.grid.setLive(live);
  }

  /** sin drones no hay donde rebotar: al irse se llevan la pintura. */
  setBuoys(present: boolean): void {
    for (const drone of this.cast.drones) if (drone.isDormant) drone.setPresent(present);
    if (!present) this.cast.level.pool?.drain();
  }

  setDark(dark: boolean): void {
    this.cast.level.setCity(!dark);
  }

  summonEchoes(): void {
    this.troupe.summonEchoes();
  }

  /** deja el escenario en paz cuando la pelea termina. */
  calm(): void {
    this.setPanels(false);
    this.setBuoys(false);
    this.setDark(false);
  }
}
