import * as THREE from 'three';
import { BeatClock } from '../core/BeatClock';
import type { EventBus } from '../core/EventBus';
import { damp } from '../core/math';
import { Barrier } from '../hazards/Barrier';
import type { Fuse } from '../hazards/Fuse';
import { LightningHazard } from '../hazards/LightningHazard';
import { createSolid, type Solid } from '../physics/collision';
import type { LevelMaterials, WorldMaterials } from '../render/worldMaterials';
import { ArenaGate } from './ArenaGate';
import { Billboard } from './Billboard';
import { Elevator } from './Elevator';
import type { Exit } from './Exit';
import { GiantSpeaker } from './GiantSpeaker';
import { DIFFICULTY } from './difficulty';
import type { LevelSpec, PlatformKind } from './levelData';
import { Mover } from './Mover';
import { PaintPool } from './PaintPool';
import { PowerGrid } from './PowerGrid';
import { SoloLamps } from './SoloLamps';
import { SpotMark } from './SpotMark';
import { StageWall } from './StageWall';
import { Tide } from './Tide';
import { dressWorld } from './worldMeshes';

/** deja lugar para la demora mas larga con la que se encadenan los rayos pedidos. */
const STORM_CYCLE = 4;
const ONE_WAY: ReadonlySet<PlatformKind> = new Set(['gantry', 'mover', 'balcony']);
/** pisos de cemento mojado, los unicos que reflejan. */
const MIRRORS: ReadonlySet<PlatformKind> = new Set(['roof', 'interior', 'balcony']);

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
  readonly barriers: Barrier[];
  /** todo lo que reacciona a un disparo sin ser un enemigo. */
  readonly fuses: readonly Fuse[];
  readonly exit: Exit;
  readonly tide: Tide | null;
  /** pintura que cubre el piso de una pelea. */
  readonly pool: PaintPool | null;
  readonly clock: BeatClock;
  private readonly gates: readonly ArenaGate[];
  readonly grid: PowerGrid;
  private readonly solo: SoloLamps | null;
  private readonly movers: Mover[] = [];
  private readonly screens: readonly StageWall[];
  private readonly speakers: readonly GiantSpeaker[];
  private readonly billboards: readonly Billboard[];
  private seconds = 0;
  /** luz de la ciudad, de cero a uno. */
  cityPower = 1;
  private isCityLit = true;

  constructor(readonly spec: LevelSpec, look: LevelLook, private readonly events: EventBus) {
    this.clock = new BeatClock(spec.bpm);
    this.buildSolids(dressWorld(look.scene, look.level));
    const { arena } = spec;
    const { lightning } = DIFFICULTY[spec.id];
    this.storm = (arena?.storm ?? []).map((x) => new LightningHazard({ x, groundY: arena!.floor, period: STORM_CYCLE, delay: 0 }, { pace: 1, get warn() { return lightning.warn; } }, events, true));
    this.lightning = [...spec.lightning.map((item) => new LightningHazard(item, lightning, events)), ...this.storm];
    this.barriers = spec.barriers.map((item) => new Barrier(item, events));
    this.exit = spec.spotlight ? new SpotMark(spec.elevatorX, spec.elevatorY) : new Elevator(spec.elevatorX, spec.elevatorY, look.parts);
    // una de cada lado: sin la derecha se podia dejar atras a la jefa y quedar contra el borde de la azotea.
    this.gates = arena ? [arena.left - 0.4, arena.right + 0.6].map((x) => new ArenaGate(x, arena.floor)) : [];
    this.grid = new PowerGrid(spec, this.lightning, events);
    this.solo = spec.solo ? new SoloLamps(spec.solo, events, (sign) => this.grid.open(sign)) : null;
    this.tide = spec.tide ? new Tide(spec.tide, events) : null;
    this.pool = arena && arena.boss !== 'sombraDebil' ? new PaintPool(arena) : null;
    this.screens = spec.screens.map(({ x, y, width, height }) => new StageWall(x, y, width, height));
    this.speakers = (spec.speakers ?? []).map((place) => new GiantSpeaker(place, look.parts));
    this.billboards = (spec.billboards ?? []).map((item) => new Billboard(item));
    this.fuses = [...this.barriers, ...this.grid.panels, ...(this.solo?.lamps ?? [])];
    this.solids.push(...[...this.barriers, ...this.gates].map(({ solid }) => solid), ...this.grid.solids);
    this.group.add(look.scene, this.exit.group, this.grid.group, ...this.screens.map(({ mesh }) => mesh), ...this.billboards.map(({ group }) => group));
    for (const part of [...this.lightning, ...this.barriers, ...this.gates, ...this.speakers, this.solo, this.tide, this.pool]) if (part) this.group.add(part.group);
  }

  /** altura del piso reflectante mas cercano. */
  roofHeightNear(x: number, y: number): number {
    let best = Infinity;
    let height = 0;
    for (const { kind, x: left, width, top } of this.spec.platforms) {
      if (!MIRRORS.has(kind)) continue;
      const aside = Math.max(left - x, x - left - width, 0);
      // la distancia vertical solo desempata: en un hueco hay un piso encima del otro.
      const distance = aside + Math.abs(top - y) * 0.3;
      if (distance >= best) continue;
      best = distance;
      height = top;
    }
    return height;
  }

  /** debajo de esta altura se considera caida. */
  fallLimit(x: number): number {
    let limit = -Infinity;
    for (const fall of this.spec.falls) if (x >= fall.x) limit = fall.y;
    return limit;
  }

  reset(): void {
    this.seconds = 0;
    this.clock.reset();
    this.isCityLit = !this.spec.blackout;
    this.cityPower = Number(this.isCityLit);
    this.exit.reset();
    if (!this.spec.arena) this.exit.unlock();
    this.closeArena(false);
    this.grid.reset();
    this.solo?.reset();
    this.tide?.rewind(-Infinity);
    this.pool?.reset();
    for (const hazard of this.storm) hazard.reset();
    for (const barrier of this.barriers) barrier.reset();
  }

  /** sube o baja las dos cortinas que encierran la pelea final. */
  closeArena(closed: boolean): void {
    for (const gate of this.gates) gate.setClosed(closed);
  }

  /** music es el pulso que esta sonando, o nulo sin sonido. */
  update(delta: number, time: number, focusX: number, music: number | null): void {
    this.seconds += delta;
    this.clock.update(delta, music);
    const { pulse } = this.clock;
    for (const mover of this.movers) mover.update(this.seconds, this.clock);
    for (const screen of this.screens) screen.update(time);
    if (this.gates.length > 0) this.screens.at(-1)?.setBlaze(Number(this.gates[0].solid.active), delta);
    for (const speaker of this.speakers) speaker.update(pulse);
    for (const gate of this.gates) gate.update(delta);
    this.exit.update(delta, time);
    for (const barrier of this.barriers) barrier.update(delta);
    for (const hazard of this.lightning) hazard.update(delta, Math.abs(hazard.x - focusX) < 10, this.clock);
    this.grid.update(delta, time, focusX);
    this.solo?.update(delta, pulse);
    this.pool?.update(delta, time);
    this.cityPower = damp(this.cityPower, Number(this.isCityLit), 1.1, delta);
    for (const billboard of this.billboards) billboard.setPower(this.cityPower);
  }

  /** corta o devuelve la luz de la ciudad. */
  setCity(lit: boolean): void {
    if (lit && !this.isCityLit) this.events.emit('cityLights', this.exit.x, this.exit.y);
    this.isCityLit = lit;
  }

  private buildSolids(meshes: readonly THREE.Group[]): void {
    for (const platform of this.spec.platforms) {
      const { kind, motion } = platform;
      const solid = createSolid(platform.x, platform.top, platform.width, platform.height, ONE_WAY.has(kind), !ONE_WAY.has(kind) || kind === 'balcony');
      this.solids.push(solid);
      if (!motion) continue;
      const mesh = meshes[this.movers.length];
      this.group.add(mesh);
      this.movers.push(new Mover({ ...platform, motion }, solid, mesh));
    }
    // paredes invisibles en los extremos del recorrido.
    const first = this.spec.platforms[0];
    const last = this.spec.platforms[this.spec.platforms.length - 1];
    this.solids.push(createSolid(first.x - 1, 40, 1, 60, false));
    this.solids.push(createSolid(last.x + last.width - 1, 60, 1, 80, false));
  }
}
