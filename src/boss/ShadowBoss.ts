import type { MotionState } from '../character/motionState';
import { DAMAGE, SHADOW } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import { approach, clamp } from '../core/math';
import type { CombatTarget } from '../entities/CombatTarget';
import type { EnemyShots } from '../entities/EnemyShots';
import type { Player } from '../entities/Player';
import type { LightningHazard } from '../hazards/LightningHazard';
import type { ArenaSpec } from '../level/levelData';
import { PHASE_MOVES, type ShadowActor, type ShadowGesture, type ShadowMove } from './shadowMoves';

type Stage = 'hidden' | 'intro' | 'rest' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dying' | 'gone';

const DEATH_TIME = 2.4;
const CHEST = 1.15;

/** reglas de la jefa final: que hace, cuanto dana y cuando es vulnerable. */
export class ShadowBoss implements CombatTarget, ShadowActor {
  x = 0;
  y = 0;
  velocityX = 0;
  velocityY = 0;
  facing: 1 | -1 = -1;
  phase = 0;
  targetX = 0;
  readonly radius = 0.62;
  readonly left: number;
  readonly right: number;
  readonly floor: number;
  /** cuantas veces pidio reflejos; quien los dibuja observa el cambio. */
  echoCalls = 0;
  health: number = SHADOW.maxHealth;
  private stage: Stage = 'hidden';
  private clock = 0;
  private hitTimer = 0;
  private flash = 0;
  private move: ShadowMove = PHASE_MOVES[0][0];
  private lastMove: ShadowMove | null = null;

  constructor(
    arena: ArenaSpec,
    private readonly storm: readonly LightningHazard[],
    private readonly shots: EnemyShots,
    private readonly events: EventBus,
  ) {
    this.left = arena.left + 1.4;
    this.right = arena.right - 1.4;
    this.floor = arena.floor;
    this.reset();
  }

  get alive(): boolean {
    return this.stage !== 'hidden' && this.stage !== 'intro' && this.stage !== 'dying' && this.stage !== 'gone';
  }

  get isFighting(): boolean {
    return this.stage !== 'hidden' && this.stage !== 'gone';
  }

  get isDefeated(): boolean {
    return this.stage === 'dying' || this.stage === 'gone';
  }

  /** presencia visible entre cero y uno: aparece y se deshace como humo. */
  get presence(): number {
    switch (this.stage) {
      case 'hidden': case 'gone': return 0;
      case 'intro': return clamp(this.clock / (SHADOW.introTime * 0.7), 0, 1);
      case 'dying': return clamp(1 - this.clock / DEATH_TIME, 0, 1);
      case 'stagger': return 0.72 + 0.2 * Math.sin(this.clock * 34);
      default: return 1;
    }
  }

  get hitFlash(): number {
    return this.flash;
  }

  reset(): void {
    this.stage = 'hidden';
    this.health = SHADOW.maxHealth;
    this.phase = this.clock = this.velocityX = this.velocityY = this.flash = 0;
    this.x = this.right - 3;
    this.y = this.floor;
    this.facing = -1;
    this.lastMove = null;
  }

  awaken(): void {
    this.enter('intro');
    this.events.emit('shadowIntro', this.x, this.y + 1);
  }

  touches(x: number, y: number, radius: number): boolean {
    const offsetY = y - clamp(y, this.y + 0.2, this.y + SHADOW.height);
    return Math.hypot(Math.max(0, Math.abs(x - this.x) - SHADOW.halfWidth), offsetY) < radius;
  }

  takeDamage(amount: number): void {
    if (!this.alive || this.stage === 'stagger' || this.hitTimer > 0) return;
    this.hitTimer = SHADOW.hitInterval;
    this.flash = 1;
    // los ataques fuertes rinden mas, pero no borran una fase entera de un golpe.
    this.health = Math.max(0, this.health - Math.min(amount, SHADOW.maxHealth) ** 0.72);
    if (this.health <= 0) this.collapse();
    else if (this.health / SHADOW.maxHealth <= SHADOW.phases[this.phase].until) this.advancePhase();
  }

  update(delta: number, player: Player): void {
    if (!this.isFighting) return;
    this.clock += delta;
    this.hitTimer -= delta;
    this.flash = Math.max(0, this.flash - delta * 7);
    this.targetX = player.body.x;
    this.step(delta);
    this.x = clamp(this.x + this.velocityX * delta, this.left, this.right);
    this.y = Math.max(this.floor, this.y + this.velocityY * delta);
    if (this.alive && this.stage !== 'stagger' && this.overlaps(player)) player.takeDamage(DAMAGE.shadow, this.x);
  }

  /** traduce el estado a la pose del modelo compartido. */
  describe(motion: MotionState): void {
    const gesture: ShadowGesture = this.stage === 'windup' || this.stage === 'attack' ? this.move.gesture : 'none';
    motion.grounded = this.y <= this.floor + 0.02;
    motion.speed = clamp(Math.abs(this.velocityX) / 7.2, 0, 1);
    motion.thrust = gesture === 'lean' ? 1 : 0;
    motion.velocityY = this.velocityY;
    motion.charge = this.stage === 'windup' && gesture === 'gather' ? clamp(this.clock / this.move.windup, 0, 1) : 0;
    motion.recoil = this.stage === 'attack' && gesture === 'gather' && motion.grounded ? 0.8 : 0;
    motion.hurt = this.stage === 'stagger' || this.stage === 'dying';
    motion.transforming = gesture === 'open' || this.stage === 'intro';
  }

  slash(): void {
    this.shots.fire('blade', this.x + this.facing * 0.6, this.y + CHEST, this.facing);
  }

  quake(): void {
    this.events.emit('shadowSlam', this.x, this.y);
    for (const side of [-1, 1]) this.shots.fire('shock', this.x + side * 0.6, this.floor + 0.72, side);
  }

  callLightning(index: number, delay: number): void {
    this.storm[index].trigger(delay);
  }

  summonEchoes(): void {
    this.echoCalls++;
  }

  private overlaps({ body }: Player): boolean {
    return Math.abs(body.x - this.x) < body.halfWidth + SHADOW.halfWidth * 0.8
      && body.y < this.y + SHADOW.height * 0.92 && body.y + body.height > this.y;
  }

  private enter(stage: Stage): void {
    this.stage = stage;
    this.clock = 0;
  }

  private step(delta: number): void {
    const { move, clock } = this;
    switch (this.stage) {
      case 'intro':
        if (clock > SHADOW.introTime) this.enter('rest');
        break;
      case 'rest': this.stalk(delta); break;
      case 'windup':
        this.velocityX = approach(this.velocityX, 0, 40 * delta);
        if (clock < move.windup) break;
        this.enter('attack');
        if (move.gesture === 'lean') this.events.emit('shadowDash', this.x, this.y + 0.5);
        move.start(this);
        break;
      case 'attack':
        if (move.tick(this, delta, clock)) this.enter('recover');
        break;
      case 'recover':
        if (clock > move.recover) this.enter('rest');
        break;
      case 'stagger':
        this.settle(delta);
        if (clock > SHADOW.staggerTime) this.begin(PHASE_MOVES[this.phase][0]);
        break;
      case 'dying':
        this.settle(delta);
        if (clock > DEATH_TIME) this.enter('gone');
        break;
    }
  }

  /** camina buscando media distancia y elige un ataque distinto al anterior. */
  private stalk(delta: number): void {
    const gap = this.targetX - this.x;
    this.facing = gap < 0 ? -1 : 1;
    const wanted = Math.abs(gap) > 6 ? this.facing : Math.abs(gap) < 3.5 ? -this.facing : 0;
    const isFar = Math.abs(gap) > SHADOW.reach;
    this.velocityX = approach(this.velocityX, wanted * (isFar ? SHADOW.runSpeed : SHADOW.walkSpeed), 20 * delta);
    if (this.clock < SHADOW.phases[this.phase].rest) return;
    const options = PHASE_MOVES[this.phase].filter((move) => move !== this.lastMove && (!isFar || move.closesIn));
    this.begin(options[Math.floor(Math.random() * options.length)]);
  }

  private begin(move: ShadowMove): void {
    this.move = this.lastMove = move;
    this.facing = this.targetX < this.x ? -1 : 1;
    this.enter('windup');
    this.events.emit('shadowWindup', this.x, this.y + CHEST);
  }

  private settle(delta: number): void {
    this.velocityX = approach(this.velocityX, 0, 40 * delta);
    if (this.y > this.floor) this.velocityY -= SHADOW.gravity * delta;
    else this.velocityY = 0;
  }

  private advancePhase(): void {
    this.phase++;
    this.enter('stagger');
    this.events.emit('shadowPhase', this.x, this.y + 1);
  }

  private collapse(): void {
    this.enter('dying');
    this.shots.reset();
    this.events.emit('shadowDefeated', this.x, this.y + 1);
  }
}
