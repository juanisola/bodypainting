import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { Barrier } from '../hazards/Barrier';
import { LightningHazard } from '../hazards/LightningHazard';
import { createSolid, type Solid } from '../physics/collision';
import type { LevelMaterials, WorldMaterials } from '../render/worldMaterials';
import { Elevator } from './Elevator';
import { ArenaGate } from './ArenaGate';
import type { LevelSpec, PlatformSpec } from './levelData';
import { StageWall } from './StageWall';
import { dressWorld } from './worldMeshes';

/** deja lugar para la demora mas larga con la que se encadenan los rayos pedidos. */
const STORM_CYCLE = 4;

interface Mover {
  readonly spec: PlatformSpec;
  readonly solid: Solid;
  readonly mesh: THREE.Object3D;
}

/** lo que necesita el nivel para mostrarse. */
export interface LevelLook {
  readonly scene: THREE.Group;
  readonly level: LevelMaterials;
  readonly parts: WorldMaterials;
}

/** contiene superficies, peligros y meta; no conoce al jugador. */
export class Level {
  readonly group = new THREE.Group();
  readonly solids: Solid[] = [];
  readonly lightning: LightningHazard[];
  /** rayos que solo caen cuando la jefa los pide; tambien figuran en lightning. */
  readonly storm: LightningHazard[];
  private readonly gates: readonly ArenaGate[];
  readonly barriers: Barrier[];
  readonly elevator: Elevator;
  private readonly movers: Mover[] = [];
  private readonly stages = [new StageWall(65, 0.1, 15, 6.2), new StageWall(143.5, 8.9, 15, 6)];
  private clock = 0;

  constructor(readonly spec: LevelSpec, look: LevelLook, events: EventBus) {
    this.buildSolids(dressWorld(look.scene, look.level));
    this.group.add(look.scene);
    const { storm, floor, left, right } = spec.arena;
    this.storm = storm.map((x) => new LightningHazard({ x, groundY: floor, period: STORM_CYCLE, delay: 0 }, events, true));
    this.lightning = [...spec.lightning.map((item) => new LightningHazard(item, events)), ...this.storm];
    this.barriers = spec.barriers.map((item) => new Barrier(item, events));
    this.elevator = new Elevator(spec.elevatorX, spec.elevatorY, look.parts);
    for (const hazard of this.lightning) this.group.add(hazard.group);
    for (const barrier of this.barriers) {
      this.group.add(barrier.group);
      this.solids.push(barrier.solid);
    }
    // una de cada lado: sin la derecha se podia dejar atras a la jefa y quedar contra el borde de la azotea.
    this.gates = [left - 0.4, right + 0.6].map((x) => new ArenaGate(x, floor));
    this.solids.push(...this.gates.map(({ solid }) => solid));
    this.group.add(this.elevator.group, ...this.gates.map(({ group }) => group), ...this.stages.map(({ mesh }) => mesh));
  }

  /** altura del piso reflectante mas cercano: el departamento o una azotea. */
  roofHeightNear(x: number): number {
    let best = Infinity;
    let height = 0;
    for (const { kind, x: left, width, top } of this.spec.platforms) {
      if (kind !== 'roof' && kind !== 'interior') continue;
      const distance = Math.max(left - x, x - left - width, 0);
      if (distance >= best) continue;
      best = distance;
      height = top;
    }
    return height;
  }

  reset(): void {
    this.clock = 0;
    this.elevator.reset();
    this.closeArena(false);
    for (const hazard of this.storm) hazard.reset();
    for (const barrier of this.barriers) barrier.reset();
  }

  /** sube o baja las dos cortinas que encierran la pelea final. */
  closeArena(closed: boolean): void {
    for (const gate of this.gates) gate.setClosed(closed);
  }

  update(delta: number, time: number, focusX: number): void {
    this.clock += delta;
    this.updateMovers();
    for (const stage of this.stages) stage.update(time);
    this.stages[1].setBlaze(Number(this.gates[0].solid.active), delta);
    for (const gate of this.gates) gate.update(delta);
    this.elevator.update(delta, time);
    for (const barrier of this.barriers) barrier.update(delta);
    for (const hazard of this.lightning) hazard.update(delta, Math.abs(hazard.x - focusX) < 10);
  }

  private updateMovers(): void {
    for (const { spec, solid, mesh } of this.movers) {
      if (!spec.motion) continue;
      const progress = (1 - Math.cos((this.clock / spec.motion.period) * Math.PI * 2)) / 2;
      const left = spec.x + spec.motion.x * progress;
      const top = spec.top + spec.motion.y * progress;
      solid.deltaX = left - solid.minX;
      solid.deltaY = top - solid.maxY;
      solid.minX = left;
      solid.maxX = left + spec.width;
      solid.maxY = top;
      solid.minY = top - spec.height;
      mesh.position.set(left, top, 0);
    }
  }

  private buildSolids(meshes: readonly THREE.Group[]): void {
    for (const platform of this.spec.platforms) {
      const oneWay = platform.kind === 'gantry' || platform.kind === 'mover';
      const solid = createSolid(platform.x, platform.top, platform.width, platform.height, oneWay);
      this.solids.push(solid);
      if (!platform.motion) continue;
      const mesh = meshes[this.movers.length];
      this.group.add(mesh);
      this.movers.push({ spec: platform, solid, mesh });
    }
    // paredes invisibles en los extremos del recorrido.
    const first = this.spec.platforms[0];
    const last = this.spec.platforms[this.spec.platforms.length - 1];
    this.solids.push(createSolid(first.x - 1, 40, 1, 60, false));
    this.solids.push(createSolid(last.x + last.width - 1, 60, 1, 80, false));
  }
}
