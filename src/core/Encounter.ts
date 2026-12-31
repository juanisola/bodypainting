import * as THREE from 'three';
import { ArenaStage } from '../boss/ArenaStage';
import type { Boss } from '../boss/Boss';
import { CableTangle } from '../boss/CableTangle';
import { ShadowBoss } from '../boss/ShadowBoss';
import { FULL_SHADOW, WEAK_SHADOW } from '../boss/shadowPlans';
import { ShadowStalker } from '../boss/ShadowStalker';
import { ShadowTroupe } from '../boss/ShadowTroupe';
import type { CharacterAssets } from '../character/characterAssets';
import type { Sight } from '../entities/Drone';
import type { EnemyShots } from '../entities/EnemyShots';
import type { Player } from '../entities/Player';
import type { LevelId } from '../level/levelData';
import type { EventBus } from './EventBus';
import type { LevelCast } from './LevelCast';

/** cuanto se apura la marea cuando la sombra se asoma. */
const HAUNT_RUSH = 1.1;
/** paso con el que la sombra se va del apagon hacia el escenario. */
const LEAVE_SPEED = 2.4;

/** todo lo que la sombra y sus criaturas hacen en un nivel: pelea, apariciones y persecucion. */
export class Encounter {
  readonly group = new THREE.Group();
  /** quien pelea en este nivel; nulo si no hay nadie. */
  boss: Boss | null = null;
  private readonly troupe: ShadowTroupe;
  private readonly stalker: ShadowStalker;
  private readonly fights = new Map<LevelId, { boss: Boss; stage: ArenaStage }>();
  private stage: ArenaStage | null = null;
  private isHaunted = false;

  constructor(private cast: LevelCast, shadow: CharacterAssets, private readonly shots: EnemyShots, private readonly events: EventBus, sight: Sight) {
    this.troupe = new ShadowTroupe(shadow);
    this.stalker = new ShadowStalker(shadow, shots, events, sight);
    this.group.add(this.troupe.group, this.stalker.model.group);
    events.on('shadowDefeated', () => this.finish());
    events.on('shadowFlee', () => this.finish());
    this.enter(cast);
  }

  /** cambia de nivel; cada pelea se arma cuando hace falta. */
  enter(cast: LevelCast): void {
    this.cast = cast;
    const { arena, id } = cast.spec;
    if (arena && !this.fights.has(id)) this.fights.set(id, this.build(cast));
    const fight = this.fights.get(id);
    this.boss = fight?.boss ?? null;
    this.stage = fight?.stage ?? null;
    this.troupe.follow(this.boss instanceof ShadowBoss ? this.boss : null, arena ?? null);
  }

  /** suelta la pelea de un nivel que se desarma: si no, lo mantendria vivo en memoria. */
  forget(id: LevelId): void {
    this.fights.delete(id);
  }

  private build(cast: LevelCast): { boss: Boss; stage: ArenaStage } {
    const arena = cast.spec.arena!;
    const stage = new ArenaStage(cast, this.troupe);
    const boss = arena.boss === 'marana'
      ? new CableTangle(arena, stage, this.events)
      : new ShadowBoss(arena.boss === 'sombra' ? FULL_SHADOW : WEAK_SHADOW, arena, stage, this.shots, this.events);
    cast.addBoss(boss);
    return { boss, stage };
  }

  reset(): void {
    this.boss?.reset();
    this.troupe.reset();
    this.stalker.reset(this.cast.spec.chase ?? null);
    this.isHaunted = false;
  }

  /** con la partida en marcha. */
  update(delta: number, player: Player): void {
    const { boss, cast: { spec, level } } = this;
    const { arena, haunt } = spec;
    if (boss && arena && !boss.isFighting && !boss.isDefeated && player.body.x > arena.trigger && player.body.y > arena.floor - 1) {
      level.closeArena(true);
      boss.awaken();
    }
    boss?.update(delta, player);
    this.stalker.update(delta, player.body);
    if (!haunt || this.isHaunted || player.body.y < haunt.y - 1) return;
    this.isHaunted = true;
    this.troupe.haunt(haunt.x, haunt.y);
    if (level.tide) level.tide.rush = HAUNT_RUSH;
    this.events.emit('shadowPhase', haunt.x, haunt.y + 1);
  }

  /** mueve los cuerpos; tambien corre en la portada y en los finales. */
  animate(delta: number, time: number): void {
    this.troupe.update(delta, time, this.shots);
    this.stalker.animate(delta, time);
    this.boss?.animate?.(delta, time);
  }

  /** la pelea termino: se abre la salida y vuelve la luz. */
  private finish(): void {
    const { level, spec: { arena } } = this.cast;
    this.shots.reset();
    this.stage?.calm();
    level.closeArena(false);
    level.exit.unlock();
    if (arena?.boss === 'marana') this.troupe.haunt((arena.left + arena.right) / 2 + 2, arena.floor, LEAVE_SPEED);
  }
}
