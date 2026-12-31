import * as THREE from 'three';
import { BEAM, DAMAGE } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import { clamp, damp } from '../core/math';
import type { Player } from '../entities/Player';
import type { Fuse } from '../hazards/Fuse';
import { rules } from '../level/difficulty';
import type { ArenaSpec } from '../level/levelData';
import type { Box } from '../physics/collision';
import type { Boss, BossStage } from './Boss';
import { CableLash } from './CableLash';
import { KNOT, TangleBody } from './TangleBody';

type Stage = 'hidden' | 'intro' | 'lash' | 'flood' | 'plug' | 'struck' | 'open' | 'dying' | 'gone';

const MAX_HEALTH = 30;
/** cada vez que cae aguanta esta parte y se vuelve a colgar: la pelea dura al menos tres vueltas. */
const ROUND_HEALTH = 10;
const ROUNDS = [{ lashes: 2, gap: 1.15 }, { lashes: 3, gap: 1 }, { lashes: 4, gap: 0.85 }] as const;
const TIME = { intro: 2, flood: 2.6, floodMove: 4.6, plug: 8, plugLash: 2.4, strike: 0.75, open: 5, death: 2.2 } as const;
/** menos que esto entre dos cables no alcanza para caer y volver a saltar. */
const MIN_GAP = 0.85;
const FUSE_HEALTH = 4;
const HIT_INTERVAL = 0.1;
const RADIUS = 0.95;
const TIPS: Partial<Record<Stage, string>> = {
  lash: 'Salta los cables que corren por el piso', flood: 'Enciende un cartel y súbete antes de que suba la pintura',
  plug: 'Se enchufó: rompe el fusible del tablero', open: 'El núcleo está a la vista: pégale',
};

/** La Marana: nudo de cables y pintura que se colgo del tablero y dejo a la ciudad sin luz. */
export class CableTangle implements Boss, Fuse {
  readonly title = 'La Maraña';
  readonly defeat = { title: 'Te atrapó La Maraña', advice: 'Solo se la lastima caída: rompe el fusible cuando se enchufe y pégale al núcleo.' };
  readonly radius = RADIUS;
  readonly x: number;
  readonly fuses = [this];
  readonly fuseBox: Box;
  readonly group = new THREE.Group();
  private readonly body: TangleBody;
  private readonly lashes: readonly CableLash[];
  private readonly floor: number;
  private stage: Stage = 'hidden';
  private life = MAX_HEALTH;
  private clock = 0;
  private height: number = KNOT.high;
  private lashCount = 0;
  private strikeDelay: number = TIME.strike;
  private roundLife = 0;
  private fuseLife = 0;
  private rest = 0;
  private beamRest = 0;
  private flash = 0;
  /** los consejos se dicen solo en la primera vuelta. */
  private isLearning = true;

  constructor(arena: ArenaSpec, private readonly stageSet: BossStage, private readonly events: EventBus) {
    this.x = (arena.left + arena.right) / 2;
    this.floor = arena.floor;
    this.fuseBox = { minX: this.x - 0.4, maxX: this.x + 0.4, minY: this.floor + 0.8, maxY: this.floor + 1.9 };
    this.body = new TangleBody(this.x, this.floor);
    // dos alcanzan: el primero termina antes de que haga falta un tercero.
    this.lashes = [0, 1].map(() => new CableLash(this.x, this.floor, (arena.right - arena.left) / 2));
    this.group.add(this.body.group, ...this.lashes.map(({ group }) => group));
    this.reset();
  }

  get y(): number {
    return this.floor + this.height;
  }

  get health(): number {
    return (this.life / MAX_HEALTH) * 100;
  }

  /** colgada no se la puede lastimar: los disparos pasan de largo. */
  get alive(): boolean {
    return this.stage === 'open';
  }

  get isFighting(): boolean {
    return this.stage !== 'hidden' && this.stage !== 'gone';
  }

  get isDefeated(): boolean {
    return this.stage === 'dying' || this.stage === 'gone';
  }

  get tip(): string {
    return this.isLearning ? TIPS[this.stage] ?? '' : '';
  }

  /** el fusible esta expuesto solo mientras ella chupa corriente. */
  get active(): boolean {
    return this.stage === 'plug';
  }

  private get round(): (typeof ROUNDS)[number] {
    return ROUNDS[clamp(Math.floor((MAX_HEALTH - this.life) / ROUND_HEALTH), 0, ROUNDS.length - 1)];
  }

  reset(): void {
    this.stage = 'hidden';
    this.life = MAX_HEALTH;
    this.height = KNOT.high;
    this.clock = this.lashCount = this.flash = this.rest = this.beamRest = 0;
    this.isLearning = true;
    for (const lash of this.lashes) lash.reset();
  }

  awaken(): void {
    this.enter('intro');
    this.events.emit('shadowIntro', this.x, this.y);
  }

  touches(x: number, y: number, radius: number): boolean {
    return Math.hypot(x - this.x, y - this.y) < radius + RADIUS;
  }

  takeDamage(amount: number): void {
    if (!this.alive) return;
    const isBeam = amount >= BEAM.damage;
    if (isBeam ? this.beamRest > 0 : this.rest > 0) return;
    // un rayo sostenido late varias veces y vale por cinco ondas en total.
    if (isBeam) this.beamRest = BEAM.duration + 0.1;
    this.rest = HIT_INTERVAL;
    const hit = Math.min((isBeam ? 5 : Math.min(amount, 2)) * rules.bossDamage, this.roundLife);
    this.life -= hit;
    this.roundLife -= hit;
    // las fracciones de un modo no pueden dejar una ronda a medio cerrar.
    if (this.roundLife <= 0) this.life = Math.round(this.life);
    this.flash = 1;
    if (this.life <= 0) this.collapse();
    else if (this.roundLife <= 0) this.climb();
  }

  hitFuse(damage: number): void {
    this.fuseLife -= damage;
    if (this.fuseLife > 0) return;
    this.events.emit('fuseBroken', this.x, this.floor + 1.35);
    // la descarga que ella estaba juntando le cae encima.
    this.strikeDelay = this.stageSet.storm[0]?.strikeIn(TIME.strike) ?? TIME.strike;
    this.enter('struck');
  }

  update(delta: number, player: Player): void {
    if (!this.isFighting) return;
    this.clock += delta;
    this.rest -= delta;
    this.beamRest -= delta;
    this.step();
    for (const lash of this.lashes) {
      if (lash.update(delta)) this.events.emit('lash', this.x, this.floor);
      if (!this.isDefeated && lash.touches(player.body)) player.takeDamage(DAMAGE.lash, this.x);
    }
    const isDown = this.stage === 'open' || this.stage === 'dying';
    this.height = damp(this.height, isDown ? KNOT.low : this.stage === 'plug' ? KNOT.high - 0.6 : KNOT.high, isDown ? 9 : 4, delta);
  }

  animate(delta: number, time: number): void {
    const { uFade, uFlash, uRage } = this.body.uniforms;
    this.flash = Math.max(0, this.flash - delta * 6);
    uFlash.value = this.flash;
    uRage.value = damp(uRage.value, Number(this.isFighting && this.stage !== 'open'), 3, delta);
    uFade.value = this.stage === 'gone' ? 0 : this.stage === 'dying' ? clamp(1 - this.clock / TIME.death, 0, 1) : 1;
    this.body.update(time, this.height, this.alive ? 1 : 0, this.active);
  }

  private enter(stage: Stage): void {
    this.stage = stage;
    this.clock = 0;
    this.lashCount = 0;
  }

  private step(): void {
    const { clock } = this;
    switch (this.stage) {
      case 'intro': if (clock > TIME.intro) this.enter('lash'); break;
      case 'lash': {
        const { lashes } = this.round;
        const gap = Math.max(MIN_GAP, this.round.gap * rules.bossRest);
        if (this.lashCount < lashes && clock > 0.5 + this.lashCount * gap) this.whip();
        if (clock > 0.9 + lashes * gap) this.rain();
        break;
      }
      case 'flood': if (clock > TIME.floodMove) this.plugIn(); break;
      case 'plug':
        if (clock > (this.lashCount + 1) * TIME.plugLash) this.whip();
        if (clock > TIME.plug) this.enter('lash');
        break;
      case 'struck': if (clock > this.strikeDelay) this.fall(); break;
      case 'open': if (clock > TIME.open) this.climb(); break;
      case 'dying': if (clock > TIME.death) this.enter('gone'); break;
    }
  }

  private whip(): void {
    this.lashCount++;
    this.lashes.find(({ isBusy }) => !isBusy)?.strike();
    this.events.emit('shadowWindup', this.x, this.floor + 0.5);
  }

  private rain(): void {
    this.enter('flood');
    this.stageSet.setPanels(true);
    this.stageSet.flood(TIME.flood);
  }

  private plugIn(): void {
    this.enter('plug');
    this.stageSet.setPanels(false);
    this.fuseLife = FUSE_HEALTH;
    this.events.emit('charge', this.x, this.floor + 1.35);
  }

  private fall(): void {
    this.enter('open');
    this.roundLife = Math.min(ROUND_HEALTH, this.life);
    this.events.emit('shadowSlam', this.x, this.floor);
  }

  private climb(): void {
    this.isLearning = false;
    this.enter('lash');
    this.events.emit('shadowPhase', this.x, this.y);
  }

  private collapse(): void {
    this.enter('dying');
    this.events.emit('shadowDefeated', this.x, this.y);
  }
}
