import * as THREE from 'three';
import type { ShadowBoss } from '../boss/ShadowBoss';
import type { CombatTarget } from '../entities/CombatTarget';
import { Drone } from '../entities/Drone';
import type { Battlefield } from '../entities/MeleeStrike';
import { Pickup } from '../entities/Pickup';
import { Level, type LevelLook } from '../level/Level';
import type { LevelSpec } from '../level/levelData';
import type { EventBus } from './EventBus';

/** un nivel con sus enemigos y objetos: lo que se cambia entero al elegir otro. */
export class LevelCast implements Battlefield {
  readonly group = new THREE.Group();
  readonly level: Level;
  readonly drones: readonly Drone[];
  readonly pickups: readonly Pickup[];
  targets: readonly CombatTarget[];

  constructor(readonly spec: LevelSpec, look: LevelLook, events: EventBus) {
    this.level = new Level(spec, look, events);
    this.drones = spec.drones.map((item) => new Drone(item, events));
    this.pickups = spec.pickups.map((item) => new Pickup(item));
    this.targets = this.drones;
    this.group.add(this.level.group, ...[...this.drones, ...this.pickups].map(({ group }) => group));
  }

  get solids(): Level['solids'] {
    return this.level.solids;
  }

  get fuses(): Level['fuses'] {
    return this.level.fuses;
  }

  /** la jefa solo pelea en el nivel que tiene arena. */
  addBoss(boss: ShadowBoss): void {
    this.targets = [...this.drones, boss];
  }

  reset(): void {
    this.level.reset();
    for (const entity of [...this.drones, ...this.pickups]) entity.reset();
  }
}
