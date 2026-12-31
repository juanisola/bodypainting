import * as THREE from 'three';
import type { Boss } from '../boss/Boss';
import type { CharacterModel } from '../character/CharacterModel';
import { DAMAGE, PAINT, PLAYER } from '../config/gameConfig';
import type { Sight } from '../entities/Drone';
import { EnemyShots } from '../entities/EnemyShots';
import { MeleeStrike } from '../entities/MeleeStrike';
import { Player } from '../entities/Player';
import { Projectiles } from '../entities/Projectiles';
import { SonicBeam } from '../entities/SonicBeam';
import type { Level, LevelLook } from '../level/Level';
import { DIFFICULTY } from '../level/difficulty';
import type { LevelId, LevelSpec, Place } from '../level/levelData';
import { findLevel, MAIN_LEVEL } from '../level/levels';
import { ModuleKit } from '../level/ModuleKit';
import { bodyTouchesBox, circleTouchesBody } from '../physics/collision';
import type { MirrorUniforms } from '../render/Reflection';
import { releaseGroup } from '../render/release';
import { ShieldBubble } from '../render/ShieldBubble';
import { SpeakerGlow } from '../render/SpeakerGlow';
import { createLevelMaterials, createWorldMaterials } from '../render/worldMaterials';
import type { GameAssets } from './assets';
import { Encounter } from './Encounter';
import type { EventBus } from './EventBus';
import { Finale } from './Finale';
import type { Input } from './Input';
import type { Run } from './Run';
import { TREASURE_NAMES } from './score';
import { LevelCast } from './LevelCast';

const HEAL_AMOUNT = 35;
/** segundos que se lee el aviso de un coleccionable. */
const NOTICE_TIME = 3;

/** desde donde se empieza: el principio, el ultimo descanso o la puerta de la pelea final. */
export type Entry = 'start' | 'checkpoint' | 'arena';

/** reglas de la partida: relaciona al jugador con peligros, objetos y meta. */
export class World {
  readonly group = new THREE.Group();
  readonly player: Player;
  private readonly projectiles: Projectiles;
  private readonly beam: SonicBeam;
  private readonly glow = new SpeakerGlow();
  private readonly bubble: ShieldBubble;
  private readonly encounter: Encounter;
  private readonly enemyShots: EnemyShots;
  private readonly melee: MeleeStrike;
  private readonly finale: Finale;
  /** el principal queda siempre armado: es el fondo del menu y su malla no se puede volver a armar. */
  private readonly main: LevelCast;
  private readonly look: Omit<LevelLook, 'scene'>;
  private readonly kit: ModuleKit;
  private cast: LevelCast;
  private checkpoint: Place | null = null;
  private notice = '';
  private noticeTime = 0;

  constructor(assets: GameAssets, mirror: MirrorUniforms, private readonly events: EventBus, private readonly sight: Sight, private readonly run: Run) {
    this.look = { level: createLevelMaterials(assets.world, assets.cast.player.cards, mirror), parts: createWorldMaterials(assets.world) };
    this.kit = new ModuleKit(assets.world.modules);
    this.cast = this.main = this.build(MAIN_LEVEL, assets.world.scene);
    this.projectiles = new Projectiles(events);
    this.beam = new SonicBeam(events);
    this.enemyShots = new EnemyShots(events);
    this.encounter = new Encounter(this.cast, assets.cast.shadow, this.enemyShots, events, sight);
    this.melee = new MeleeStrike(events, this.cast);
    this.player = new Player(assets.cast.player, events, { projectiles: this.projectiles, beam: this.beam, melee: this.melee });
    this.finale = new Finale(this.player);
    this.bubble = new ShieldBubble(events);
    this.group.add(this.cast.group, this.projectiles.mesh, this.enemyShots.mesh, this.encounter.group, this.beam.mesh, this.glow.group, this.bubble.group, this.player.model.group);
    events.on('droneDestroyed', () => this.player.gainEnergy(PAINT.droneGain));
    events.on('paintStart', (x, y) => this.burstDrones(x, y));
    this.reset();
  }

  get level(): Level {
    return this.cast.level;
  }

  get spec(): LevelSpec {
    return this.cast.spec;
  }

  get boss(): Boss | null {
    return this.encounter.boss;
  }

  /** ayuda de la pelea o de la zona donde esta parada; vacia si no hay ninguna. */
  get tip(): string {
    if (this.boss?.isFighting) return this.boss.tip;
    if (this.noticeTime > 0) return this.notice;
    const { x, y } = this.player.body;
    for (const tip of this.spec.tips ?? []) {
      if (x > tip.minX && x < tip.maxX && y > tip.minY && y < tip.maxY) return tip.text;
    }
    return '';
  }

  /** en el puente del ensayo la base se corta. */
  get hasDrums(): boolean {
    const pause = this.spec.musicBreak;
    return !pause || this.player.body.x < pause[0] || this.player.body.x > pause[1];
  }

  /** desde donde conviene reintentar despues de perder. */
  get retryEntry(): Entry {
    if (this.boss?.isFighting) return 'arena';
    return this.checkpoint ? 'checkpoint' : 'start';
  }

  /** los niveles extra se arman al elegirlos y se sueltan al salir: guardarlos todos llenaba la memoria del telefono. */
  load(id: LevelId): void {
    if (id === this.spec.id) return;
    const previous = this.cast;
    // fuera de la escena, no solo oculto: three recorre tambien lo que no se ve.
    this.group.remove(previous.group);
    const spec = findLevel(id);
    this.cast = id === MAIN_LEVEL.id ? this.main : this.build(spec, this.kit.assemble(spec));
    this.group.add(this.cast.group);
    this.melee.field = this.cast;
    this.encounter.enter(this.cast);
    if (previous !== this.main) {
      this.encounter.forget(previous.spec.id);
      releaseGroup(previous.group);
    }
    this.checkpoint = null;
    this.reset();
  }

  private build(spec: LevelSpec, scene: THREE.Group): LevelCast {
    return new LevelCast(spec, { ...this.look, scene }, this.events);
  }

  reset(entry: Entry = 'start'): void {
    this.finale.reset();
    this.noticeTime = 0;
    this.cast.reset();
    this.projectiles.reset();
    this.beam.reset();
    this.enemyShots.reset();
    this.encounter.reset();
    this.player.vitality.pace = DIFFICULTY[this.spec.id];
    if (entry === 'start') this.checkpoint = null;
    const { arena, startX, startY } = this.spec;
    if (entry === 'arena' && arena) this.player.spawn(arena.left - 4.6, arena.floor);
    else this.player.spawn(this.checkpoint?.x ?? startX, this.checkpoint?.y ?? startY);
    this.level.tide?.rewind(this.player.body.y);
  }

  /** mueve el escenario sin partida activa, para la portada y los finales. */
  updateAmbient(delta: number, time: number, beat: number | null): void {
    this.level.update(delta, time, Infinity, beat);
    this.finale.update(delta, this.level.exit, beat);
    this.updateEntities(delta, time);
  }

  /** avanza un cuadro de partida. */
  update(delta: number, time: number, input: Input, beat: number | null): void {
    const { player, level, cast } = this;
    level.update(delta, time, player.body.x, beat);
    player.update(delta, input, level.solids);
    this.updateEntities(delta, time);
    this.projectiles.update(delta, cast.solids, cast.targets, cast.fuses);
    this.beam.update(delta, player.body.x, player.body.y + PLAYER.muzzleHeight, player.facing, cast.solids, cast.targets, cast.fuses);
    this.updateEnemies(delta, time);
    this.applyHazards();
    this.updateTide(delta, time);
    this.reachCheckpoints();
    this.collectPickups();
    this.collectTreasures(delta);
    this.checkEnding();
  }

  /** ata los efectos a los parlantes una vez que la pose del cuadro es definitiva. */
  presentAttack(delta: number, time: number, { model, isPainted }: { model: CharacterModel; isPainted: boolean }): void {
    const { weapon, recoil } = this.player;
    this.beam.present(delta, time, model.speakers[0], model.speakers[1]);
    this.glow.update(delta, time, model.speakers, weapon.charge, recoil, isPainted);
    this.bubble.update(delta, time, this.player);
  }

  /** solo atacan con la partida en marcha: en la portada patrullan sin disparar. */
  private updateEnemies(delta: number, time: number): void {
    const { player, level } = this;
    for (const drone of this.cast.drones) drone.attack(delta, player.body, this.enemyShots, this.sight, level.clock);
    this.encounter.update(delta, player);
    this.enemyShots.update(delta, time, level.solids, player);
  }

  private updateEntities(delta: number, time: number): void {
    this.encounter.animate(delta, time);
    for (const drone of this.cast.drones) drone.update(delta, time, this.player.body.x);
    for (const pickup of this.cast.pickups) pickup.update(time);
    for (const treasure of this.cast.treasures) treasure.update(time);
  }

  private applyHazards(): void {
    const { player, level } = this;
    for (const hazard of level.lightning) {
      if (hazard.phase === 'strike' && bodyTouchesBox(player.body, hazard.damageBox)) {
        player.takeDamage(DAMAGE.lightning, hazard.x);
      }
    }
    for (const barrier of level.barriers) {
      if (barrier.active && bodyTouchesBox(player.body, barrier.damageBox)) {
        player.takeDamage(DAMAGE.barrier, barrier.x);
      }
    }
    for (const drone of this.cast.drones) {
      if (!drone.alive || drone.bounces || !circleTouchesBody(drone.x, drone.y, drone.radius * 0.85, player.body)) continue;
      // cubierta de pintura, embestir tambien destruye.
      if (player.isPainted) drone.takeDamage(Infinity);
      else player.takeDamage(DAMAGE.drone, drone.x);
    }
    if (level.pool?.touches(player.body)) player.takeDamage(DAMAGE.paint, player.body.x + player.facing);
    if (player.body.y < level.fallLimit(player.body.x)) player.fall(DAMAGE.fall);
  }

  /** ahogarse cuesta como una caida y devuelve al ultimo descanso, con la marea otra vez abajo. */
  private updateTide(delta: number, time: number): void {
    const { tide } = this.level;
    if (!tide) return;
    const { player } = this;
    tide.update(delta, time, player.body.x, player.body.y);
    if (tide.gap(player.body.y) > 0) return;
    this.events.emit('tideCatch', player.body.x, tide.y);
    player.safePoint.x = this.checkpoint?.x ?? this.spec.startX;
    player.safePoint.y = this.checkpoint?.y ?? this.spec.startY;
    player.fall(DAMAGE.fall);
    tide.rewind(player.body.y);
  }

  /** cuenta recien al apoyarse: pasar volando por al lado no guarda un lugar al que no se llego. */
  private reachCheckpoints(): void {
    const { body } = this.player;
    if (!body.ground) return;
    for (const place of this.spec.checkpoints ?? []) {
      if (Math.abs(body.x - place.x) < 3 && Math.abs(body.y - place.y) < 0.5) this.checkpoint = place;
    }
  }

  private collectPickups(): void {
    const { player } = this;
    for (const pickup of this.cast.pickups) {
      if (!pickup.available || !circleTouchesBody(pickup.spec.x, pickup.spec.y, pickup.radius, player.body)) continue;
      // no se gasta un objeto que no aportaria nada.
      if (pickup.kind === 'health' && player.health >= PLAYER.maxHealth) continue;
      pickup.collect();
      if (pickup.kind === 'paint') player.gainEnergy(PAINT.pickupGain);
      else player.vitality.heal(HEAL_AMOUNT);
      this.events.emit('pickup', pickup.spec.x, pickup.spec.y);
    }
  }

  /** se consulta en cada cuadro porque el modo, y con el lo ya juntado, puede cambiar en plena partida. */
  private collectTreasures(delta: number): void {
    this.noticeTime -= delta;
    for (const treasure of this.cast.treasures) {
      const { kind, x, y } = treasure.spec;
      treasure.setFound(this.run.hasFound(kind));
      if (!treasure.available || !circleTouchesBody(x, y, treasure.radius, this.player.body)) continue;
      this.notice = `Encontraste ${TREASURE_NAMES[kind]}: ${this.run.find(kind)} de 3`;
      this.noticeTime = NOTICE_TIME;
      this.events.emit('treasure', x, y);
    }
  }

  /** la explosion inicial de pintura limpia los drones cercanos. */
  private burstDrones(x: number, y: number): void {
    for (const drone of this.cast.drones) {
      if (drone.alive && drone.touches(x, y, PAINT.burstRadius)) drone.takeDamage(Infinity);
    }
  }

  private checkEnding(): void {
    const { player, level: { exit } } = this;
    if (player.health <= 0) {
      this.projectiles.reset();
      this.events.emit('gameOver', player.body.x, player.body.y);
    } else if (player.body.ground && exit.contains(player.body.x, player.body.y)) {
      this.projectiles.reset();
      this.finale.start(exit);
      this.events.emit('elevator', exit.x, exit.y);
    }
  }
}
