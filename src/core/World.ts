import * as THREE from 'three';
import { DAMAGE, PAINT, PLAYER } from '../config/gameConfig';
import { Drone, type Sight } from '../entities/Drone';
import { Pickup } from '../entities/Pickup';
import { MeleeStrike } from '../entities/MeleeStrike';
import { Player } from '../entities/Player';
import { Projectiles } from '../entities/Projectiles';
import { SonicBeam } from '../entities/SonicBeam';
import { ShieldBubble } from '../render/ShieldBubble';
import { Level } from '../level/Level';
import { LEVEL } from '../level/levelData';
import type { CharacterModel } from '../character/CharacterModel';
import { BEAT_SECONDS } from '../character/motion/danceSteps';
import type { CombatTarget } from '../entities/CombatTarget';
import { EnemyShots } from '../entities/EnemyShots';
import { ShadowBoss } from '../boss/ShadowBoss';
import { ShadowTroupe } from '../boss/ShadowTroupe';
import { clamp, damp } from './math';
import { bodyTouchesBox, circleTouchesBody } from '../physics/collision';
import type { MirrorUniforms } from '../render/Reflection';
import { SpeakerGlow } from '../render/SpeakerGlow';
import { createLevelMaterials, createWorldMaterials } from '../render/worldMaterials';
import type { GameAssets } from './assets';
import type { EventBus } from './EventBus';
import type { Input } from './Input';

const HEAL_AMOUNT = 35;
/** paso tranquilo con el que entra al ascensor, en metros por segundo. */
const WALK_SPEED = 1.4;
/** de frente a camara, apenas de tres cuartos. */
const DANCE_YAW = 0.15;
/** pulsos de tolerancia para arrancar con el golpe, y cuanto puede apurar o demorar el paso sin que se note. */
const START_WINDOW = 0.08;
const MAX_NUDGE = 0.05;

/** reglas de la partida: relaciona al jugador con peligros, objetos y meta. */
export class World {
  readonly group = new THREE.Group();
  readonly level: Level;
  readonly player: Player;
  private readonly projectiles: Projectiles;
  private readonly beam: SonicBeam;
  private readonly glow = new SpeakerGlow();
  private readonly bubble: ShieldBubble;
  readonly boss: ShadowBoss;
  private readonly troupe: ShadowTroupe;
  private readonly enemyShots: EnemyShots;
  private readonly targets: readonly CombatTarget[];
  private readonly drones: readonly Drone[];
  private readonly pickups: Pickup[];
  private finished = false;
  private boardingSpeed = 0;

  constructor(assets: GameAssets, mirror: MirrorUniforms, private readonly events: EventBus, private readonly sight: Sight) {
    this.level = new Level(LEVEL, {
      scene: assets.world.scene,
      level: createLevelMaterials(assets.world, assets.cast.player.cards, mirror),
      parts: createWorldMaterials(assets.world),
    }, events);
    this.projectiles = new Projectiles(events);
    this.beam = new SonicBeam(events);
    this.drones = LEVEL.drones.map((spec) => new Drone(spec, events));
    this.enemyShots = new EnemyShots(events);
    this.boss = new ShadowBoss(LEVEL.arena, this.level.storm, this.enemyShots, events);
    this.troupe = new ShadowTroupe(assets.cast.shadow, this.boss, LEVEL.arena);
    this.targets = [...this.drones, this.boss];
    const melee = new MeleeStrike(events, this.level.solids, this.targets, this.level.barriers);
    this.player = new Player(assets.cast.player, events, { projectiles: this.projectiles, beam: this.beam, melee });
    this.bubble = new ShieldBubble(events);
    this.pickups = LEVEL.pickups.map((spec) => new Pickup(spec));
    this.group.add(this.level.group, this.projectiles.mesh, this.enemyShots.mesh, this.troupe.group, this.beam.mesh, this.glow.group, this.bubble.group, this.player.model.group);
    for (const entity of [...this.drones, ...this.pickups]) this.group.add(entity.group);
    events.on('droneDestroyed', () => this.player.gainEnergy(PAINT.droneGain));
    events.on('shadowDefeated', () => this.openExit());
    events.on('paintStart', (x, y) => this.burstDrones(x, y));
    this.reset();
  }

  /** con el indicador activo empieza en la puerta de la pelea final, para reintentar o practicar. */
  reset(atArena = false): void {
    this.finished = false;
    this.level.reset();
    this.projectiles.reset();
    this.beam.reset();
    this.enemyShots.reset();
    this.boss.reset();
    this.troupe.reset();
    for (const entity of [...this.drones, ...this.pickups]) entity.reset();
    const { arena } = LEVEL;
    if (atArena) this.player.spawn(arena.left - 4.6, arena.floor);
    else this.player.spawn(LEVEL.startX, LEVEL.startY);
  }

  /** mueve el escenario sin partida activa, para la portada y los finales. */
  updateAmbient(delta: number, time: number, beat: number | null): void {
    this.level.update(delta, time, Infinity);
    if (this.finished) {
      this.boardElevator(delta, beat);
    }
    this.updateEntities(delta, time);
  }

  /** entra caminando; recien cuando llega al fondo empieza a contar el baile. */
  private boardElevator(delta: number, beat: number | null): void {
    const { player, level: { elevator } } = this;
    const { body } = player;
    body.y = elevator.y + elevator.lift + 0.06;
    const gapX = elevator.x - body.x;
    const gapZ = elevator.depth - player.depth;
    const distance = Math.hypot(gapX, gapZ);
    if (distance > 0.02) {
      this.boardingSpeed = damp(this.boardingSpeed, Math.min(WALK_SPEED, distance * 4.5), 7, delta);
      const step = Math.min(1, (this.boardingSpeed * delta) / distance);
      body.x += gapX * step;
      player.depth += gapZ * step;
    }
    // entra de espaldas y gira al llegar, como quien se sube a un ascensor de verdad.
    player.rideYaw = distance > 0.3 ? Math.atan2(gapX, gapZ) : DANCE_YAW;
    if (distance < 0.09) this.keepBeat(delta, beat);
  }

  /** el baile arranca justo en un golpe de la musica y despues corrige apenas su paso para no separarse; sin audio corre solo. */
  private keepBeat(delta: number, beat: number | null): void {
    const { player } = this;
    const position = Math.max(0, player.danceTime) / BEAT_SECONDS;
    const gap = beat === null ? 0 : beat - position;
    const drift = gap - Math.round(gap);
    if (player.danceTime < 0 && Math.abs(drift) > START_WINDOW) return;
    player.danceTime = Math.max(0, player.danceTime) + delta * (1 + clamp(drift, -MAX_NUDGE, MAX_NUDGE));
  }

  /** avanza un cuadro de partida. */
  update(delta: number, time: number, input: Input): void {
    const { player, level } = this;
    level.update(delta, time, player.body.x);
    player.update(delta, input, level.solids);
    this.updateEntities(delta, time);
    this.projectiles.update(delta, level.solids, this.targets, level.barriers);
    this.beam.update(delta, player.body.x, player.body.y + PLAYER.muzzleHeight, player.facing, level.solids, this.targets, level.barriers);
    this.updateEnemies(delta, time);
    this.applyHazards();
    this.collectPickups();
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
    const { player, level, boss } = this;
    for (const drone of this.drones) drone.attack(delta, player.body, this.enemyShots, this.sight);
    if (!boss.isFighting && !boss.isDefeated && player.body.x > LEVEL.arena.trigger) {
      level.gate.setClosed(true);
      boss.awaken();
    }
    boss.update(delta, player);
    this.enemyShots.update(delta, time, level.solids, player);
  }

  /** la sombra vencida libera la azotea y el ascensor. */
  private openExit(): void {
    this.level.gate.setClosed(false);
    this.level.elevator.unlock();
    this.enemyShots.reset();
  }

  private updateEntities(delta: number, time: number): void {
    this.troupe.update(delta, time, this.enemyShots);
    for (const drone of this.drones) drone.update(delta, time, this.player.body.x);
    for (const pickup of this.pickups) pickup.update(time);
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
    for (const drone of this.drones) {
      if (!drone.alive || !circleTouchesBody(drone.x, drone.y, drone.radius * 0.85, player.body)) continue;
      // cubierta de pintura, embestir tambien destruye.
      if (player.isPainted) drone.takeDamage(Infinity);
      else player.takeDamage(DAMAGE.drone, drone.x);
    }
    if (player.body.y < this.fallLimit()) player.fall(DAMAGE.fall);
  }

  /** la segunda mitad esta mas alta, por eso el limite de caida sube con ella. */
  private fallLimit(): number {
    return this.player.body.x > 100 ? LEVEL.killY + 8 : LEVEL.killY;
  }

  private collectPickups(): void {
    const { player } = this;
    for (const pickup of this.pickups) {
      if (!pickup.available || !circleTouchesBody(pickup.spec.x, pickup.spec.y, pickup.radius, player.body)) continue;
      // no se gasta un objeto que no aportaria nada.
      if (pickup.kind === 'health' && player.health >= PLAYER.maxHealth) continue;
      pickup.collect();
      if (pickup.kind === 'paint') player.gainEnergy(PAINT.pickupGain);
      else player.vitality.heal(HEAL_AMOUNT);
      this.events.emit('pickup', pickup.spec.x, pickup.spec.y);
    }
  }

  /** la explosion inicial de pintura limpia los drones cercanos. */
  private burstDrones(x: number, y: number): void {
    for (const drone of this.drones) {
      if (drone.alive && drone.touches(x, y, PAINT.burstRadius)) drone.takeDamage(Infinity);
    }
  }

  private checkEnding(): void {
    const { player, level } = this;
    if (player.health <= 0) {
      this.projectiles.reset();
      this.events.emit('gameOver', player.body.x, player.body.y);
    } else if (player.body.ground && level.elevator.contains(player.body.x, player.body.y)) {
      this.finished = true;
      this.boardingSpeed = Math.abs(player.body.velocityX) * 0.4;
      this.projectiles.reset();
      player.celebrate();
      level.elevator.leave();
      this.events.emit('elevator', level.elevator.x, level.elevator.y);
    }
  }
}
