import type * as THREE from 'three';
import type { BeatClock } from '../core/BeatClock';
import type { CombatTarget } from '../entities/CombatTarget';
import type { Player } from '../entities/Player';
import type { Fuse } from '../hazards/Fuse';
import type { LightningHazard } from '../hazards/LightningHazard';

/** quien cierra un nivel. la barra de vida, la camara y los reintentos la tratan igual, sea quien sea. */
export interface Boss extends CombatTarget {
  readonly title: string;
  /** titulo y consejo de la pantalla de derrota. */
  readonly defeat: { readonly title: string; readonly advice: string };
  /** porcentaje de vida que falta sacar. */
  readonly health: number;
  readonly isFighting: boolean;
  readonly isDefeated: boolean;
  /** lo que conviene hacer en este momento; vacio si no hace falta decirlo. */
  readonly tip: string;
  /** cuerpo propio; la sombra usa el de su elenco. */
  readonly group?: THREE.Group;
  readonly fuses?: readonly Fuse[];
  reset(): void;
  awaken(): void;
  update(delta: number, player: Player): void;
  /** mueve lo visible; tambien corre fuera de la partida. */
  animate?(delta: number, time: number): void;
}

/** lo que una pelea puede pedirle al escenario, sin saber como esta armado. */
export interface BossStage {
  /** bobinas que descargan solo a pedido. */
  readonly storm: readonly LightningHazard[];
  readonly clock: BeatClock;
  /** la pintura cubre el piso, con aviso. */
  flood(seconds: number): void;
  /** los tableros de la arena responden solo cuando hacen falta. */
  setPanels(live: boolean): void;
  setBuoys(present: boolean): void;
  setDark(dark: boolean): void;
  /** reflejos que atacan desde los extremos. */
  summonEchoes(): void;
}
