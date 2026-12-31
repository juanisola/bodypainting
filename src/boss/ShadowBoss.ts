import type { MotionState } from '../character/motionState';
import { PLAYER, SHADOW } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import { approach, clamp } from '../core/math';
import type { EnemyShots } from '../entities/EnemyShots';
import type { Player } from '../entities/Player';
import { rules } from '../level/difficulty';
import type { ArenaSpec } from '../level/levelData';
import type { Boss, BossStage } from './Boss';
import type { ShadowActor, ShadowGesture, ShadowMove } from './shadowMoves';
import type { ShadowPlan } from './shadowPlans';

type Stage = 'hidden' | 'intro' | 'rest' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dying' | 'gone';

const DEATH_TIME = 2.4;
const CHEST = 1.15;
/** segundos entre golpes de una serie cuando no hay musica que la marque. */
const FREE_STRIDE = 0.95;
/** lo que un anuncio puede acortarse para caer justo en el pulso. */
const BEAT_SLACK = 0.12;
const TIP_TIME = 5;

/** reglas de la sombra: que hace, cuanto dana y cuando es vulnerable. */
export class ShadowBoss implements Boss, ShadowActor {
  readonly title = 'La sombra';
  readonly defeat = { title: 'Te venció la sombra', advice: 'Cada ataque se anuncia antes: salta las medias lunas y pégale mientras se recupera.' };
  x = 0;
  y = 0;
  velocityX = 0;
  velocityY = 0;
  facing: 1 | -1 = -1;
  private phase = 0;
  targetX = 0;
  readonly radius = 0.62;
  readonly left: number;
  readonly right: number;
  readonly floor: number;
  health: number = SHADOW.maxHealth;
  private stage: Stage = 'hidden';
  private clock = 0;
  private hitTimer = 0;
  private flash = 0;
  private pulse = 0;
  private isOnPulse = false;
  private phaseTime = 0;
  private move: ShadowMove;
  private lastMove: ShadowMove | null = null;

  constructor(
    private readonly plan: ShadowPlan,
    arena: ArenaSpec,
    private readonly stageSet: BossStage,
    private readonly shots: EnemyShots,
    private readonly events: EventBus,
  ) {
    this.left = arena.left + 1.4;
    this.right = arena.right - 1.4;
    this.floor = arena.floor;
    this.move = plan.phases[0].moves[0];
    this.reset();
  }

  get beat(): number {
    return this.stageSet.clock.beatSeconds;
  }

  get stride(): number {
    return this.plan.isOnBeat ? this.beat * 2 : FREE_STRIDE;
  }

  get combo(): number {
    return this.plan.phases[this.phase].combo;
  }

  /** presenta lo nuevo de cada fase y despues se calla. */
  get tip(): string {
    return this.alive && this.phaseTime < TIP_TIME ? this.plan.phases[this.phase].tip ?? '' : '';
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
    this.phase = this.phaseTime = this.clock = this.velocityX = this.velocityY = this.flash = 0;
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
    this.health = Math.max(0, this.health - Math.min(amount, SHADOW.maxHealth) ** 0.72 * rules.bossDamage);
    if (this.health / SHADOW.maxHealth > this.plan.phases[this.phase].until) return;
    if (this.phase < this.plan.phases.length - 1) this.advancePhase();
    else this.collapse();
  }

  update(delta: number, player: Player): void {
    if (!this.isFighting) return;
    this.clock += delta;
    this.phaseTime += delta;
    this.followPulse();
    this.hitTimer -= delta;
    this.flash = Math.max(0, this.flash - delta * 7);
    this.targetX = player.body.x;
    this.step(delta);
    this.x = clamp(this.x + this.velocityX * delta, this.left, this.right);
    this.y = Math.max(this.floor, this.y + this.velocityY * delta);
    if (this.alive && this.stage !== 'stagger' && this.overlaps(player)) player.takeDamage(this.plan.touchDamage, this.x);
  }

  /** traduce el estado a la pose del modelo compartido. */
  describe(motion: MotionState): void {
    const gesture: ShadowGesture = this.stage === 'windup' || this.stage === 'attack' ? this.move.gesture : 'none';
    motion.grounded = this.y <= this.floor + 0.02;
    motion.speed = clamp(Math.abs(this.velocityX) / PLAYER.runSpeed, 0, 1);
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

  callLightning(index: number, seconds: number): void {
    this.stageSet.storm[index]?.strikeIn(seconds);
  }

  flood(seconds: number): void {
    this.stageSet.flood(seconds);
  }

  summonEchoes(): void {
    this.stageSet.summonEchoes();
    this.stageSet.setPanels(true);
  }

  endEchoes(): void {
    this.stageSet.setPanels(false);
  }

  /** pausa entre ataques segun el modo; a tempo se redondea al medio pulso. */
  private get rest(): number {
    const seconds = this.plan.phases[this.phase].rest * rules.bossRest;
    const half = this.beat / 2;
    return this.plan.isOnBeat ? Math.max(1, Math.round(seconds / half)) * half : seconds;
  }

  /** detecta el cuadro en que cae el pulso; con pausas mas finas tambien vale el medio pulso. */
  private followPulse(): void {
    const now = Math.floor(this.stageSet.clock.beat * (this.stage === 'rest' && this.rest % this.beat > 0.01 ? 2 : 1));
    this.isOnPulse = now !== this.pulse;
    this.pulse = now;
  }

  /** a tempo espera al pulso mas cercano; suelta, alcanza con que pase el tiempo. */
  private isDue(seconds: number): boolean {
    return this.plan.isOnBeat ? this.isOnPulse && this.clock >= seconds - BEAT_SLACK : this.clock >= seconds;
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
        if (!this.isDue(move.windup)) break;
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
        if (clock > SHADOW.staggerTime) this.begin(this.plan.phases[this.phase].moves[0]);
        break;
      case 'dying':
        if (this.plan.escapes) this.velocityY = clock * 3.4;
        else this.settle(delta);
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
    if (!this.isDue(this.rest)) return;
    const { moves } = this.plan.phases[this.phase];
    const options = moves.filter((move) => move !== this.lastMove && (!isFar || move.closesIn));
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
    this.phaseTime = 0;
    const { hasBuoys, isDark } = this.plan.phases[this.phase];
    this.stageSet.setPanels(false);
    this.stageSet.setBuoys(hasBuoys === true);
    this.stageSet.setDark(isDark === true);
    this.enter('stagger');
    this.events.emit('shadowPhase', this.x, this.y + 1);
  }

  private collapse(): void {
    this.enter('dying');
    this.shots.reset();
    this.velocityX = 0;
    this.events.emit(this.plan.escapes ? 'shadowFlee' : 'shadowDefeated', this.x, this.y + 1);
  }
}
