import { CharacterModel } from '../character/CharacterModel';
import { cloneCharacter, type CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { clamp } from '../core/math';
import type { Sight } from '../entities/Drone';
import type { EnemyShots } from '../entities/EnemyShots';
import type { EventBus } from '../core/EventBus';
import { rules } from '../level/difficulty';
import type { ChaseSpec } from '../level/levelData';
import type { Body } from '../physics/collision';

const YAW = 0.98;
const SCALE = 1.14;
const TIME = { charge: 0.95, linger: 0.7 } as const;
/** ultimo tramo de la carga en el que ya no corrige la altura: ahi se la esquiva. */
const LOCK_TIME = 0.4;
/** si la pared no entra en la pantalla aparece a esta distancia, para que siempre se la vea cargar. */
const NEAR = 2.5;
/** lo que tiene que sobrar de pantalla para que se la vea entera. */
const MARGIN = 0.8;
const CHEST = 1.15;
/** por delante de los balcones: si la tapa uno, el ataque sale de la nada. */
const FRONT = 1.1;

/** la sombra que persigue en la subida: no tiene vida, se la esquiva o se la frena con el escudo. */
export class ShadowStalker {
  readonly model: CharacterModel;
  private readonly motion = createMotion();
  private chase: ChaseSpec | null = null;
  private clock = 0;
  private x = 0;
  private y = 0;
  private side: 1 | -1 = 1;
  private hasFired = true;

  constructor(assets: CharacterAssets, private readonly shots: EnemyShots, private readonly events: EventBus, private readonly sight: Sight) {
    this.model = new CharacterModel(cloneCharacter(assets), 'shadow');
    this.model.group.scale.setScalar(SCALE);
    this.reset(null);
  }

  reset(chase: ChaseSpec | null): void {
    this.chase = chase;
    this.clock = TIME.charge + TIME.linger;
    this.hasFired = true;
    this.model.group.visible = false;
  }

  /** decide y ataca; solo corre con la partida en marcha. */
  update(delta: number, body: Body): void {
    const { chase } = this;
    if (!chase) return;
    this.clock += delta;
    if (this.hasFired) {
      if (this.clock > chase.every * rules.bossRest && body.y > chase.from && body.y < chase.until) this.appear(body, chase);
      return;
    }
    if (this.clock < TIME.charge - LOCK_TIME) this.y = body.y;
    if (this.clock < TIME.charge) return;
    this.hasFired = true;
    this.motion.recoil = 1;
    this.shots.fire('blade', this.x - this.side * 0.6, this.y + CHEST, -this.side);
  }

  /** alterna los costados, salvo que de ese lado no se la vea. */
  private appear(body: Body, chase: ChaseSpec): void {
    this.side = this.side > 0 ? -1 : 1;
    this.x = this.spot(body, chase);
    if (!this.sight.sees(this.x, body.y + CHEST, MARGIN)) {
      this.side = this.side > 0 ? -1 : 1;
      this.x = this.spot(body, chase);
    }
    this.y = body.y;
    this.clock = 0;
    this.hasFired = false;
    this.events.emit('shadowWindup', this.x, this.y + CHEST);
  }

  private spot(body: Body, { left, right }: ChaseSpec): number {
    const wall = this.side > 0 ? right - 0.8 : left + 0.8;
    return this.sight.sees(wall, body.y + CHEST, MARGIN) ? wall : clamp(body.x + this.side * NEAR, left + 0.8, right - 0.8);
  }

  animate(delta: number, time: number): void {
    const { model, motion } = this;
    const left = TIME.charge + TIME.linger - this.clock;
    model.group.visible = left > 0;
    if (!model.group.visible) return;
    motion.grounded = false;
    motion.charge = this.hasFired ? 0 : clamp(this.clock / TIME.charge, 0, 1);
    motion.recoil = Math.max(0, motion.recoil - delta * 2.4);
    model.group.position.set(this.x, this.y, FRONT);
    model.group.rotation.y = -this.side * YAW;
    model.fade = Math.min(1, this.clock * 4, left * 2.4) * 0.92;
    model.update(motion, false, delta, time, 0);
  }
}
