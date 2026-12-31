import * as THREE from 'three';
import type { Boss } from '../boss/Boss';
import type { CombatTarget } from '../entities/CombatTarget';
import { Drone } from '../entities/Drone';
import type { Battlefield } from '../entities/MeleeStrike';
import { Treasure } from '../entities/Treasure';
import { Pickup } from '../entities/Pickup';
import { Level, type LevelLook } from '../level/Level';
import { DIFFICULTY } from '../level/difficulty';
import type { LevelSpec } from '../level/levelData';
import type { EventBus } from './EventBus';

/** un nivel con sus enemigos y objetos: lo que se cambia entero al elegir otro. */
export class LevelCast implements Battlefield {
  readonly group = new THREE.Group();
  readonly level: Level;
  readonly drones: readonly Drone[];
  readonly pickups: readonly Pickup[];
  readonly treasures: readonly Treasure[];
  targets: readonly CombatTarget[];
  fuses: Level['fuses'];

  constructor(readonly spec: LevelSpec, look: LevelLook, events: EventBus) {
    this.level = new Level(spec, look, events);
    this.drones = spec.drones.map((item) => new Drone(item, DIFFICULTY[spec.id].drone, events));
    this.pickups = spec.pickups.map((item) => new Pickup(item));
    this.treasures = spec.treasures.map((item) => new Treasure(item));
    this.targets = this.drones;
    this.fuses = this.level.fuses;
    this.group.add(this.level.group, ...[...this.drones, ...this.pickups, ...this.treasures].map(({ group }) => group));
  }

  get solids(): Level['solids'] {
    return this.level.solids;
  }

  /** quien cierra el nivel se puede golpear, y a veces tambien algo de lo que usa. */
  addBoss(boss: Boss): void {
    this.targets = [...this.drones, boss];
    this.fuses = [...this.level.fuses, ...boss.fuses ?? []];
    if (boss.group) this.group.add(boss.group);
  }

  reset(): void {
    this.level.reset();
    for (const entity of [...this.drones, ...this.pickups]) entity.reset();
  }
}
