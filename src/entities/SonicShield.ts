import { SHIELD } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { PaintEnergy } from './PaintEnergy';

/** reglas del escudo sonoro; el dibujo vive aparte. */
export class SonicShield {
  active = false;

  constructor(private readonly events: EventBus, private readonly energy: PaintEnergy) {}

  toggle(x: number, y: number): void {
    if (this.active) {
      this.turnOff(x, y);
      return;
    }
    this.active = this.energy.value >= SHIELD.minEnergy;
    this.events.emit(this.active ? 'shieldOn' : 'shieldDenied', x, y);
  }

  turnOff(x = 0, y = 0): void {
    if (!this.active) return;
    this.active = false;
    this.events.emit('shieldOff', x, y);
  }

  /** gasto por mantenerlo encendido. */
  update(delta: number, x: number, y: number): void {
    if (!this.active) return;
    this.energy.spend(SHIELD.drain * delta);
    this.checkEmpty(x, y);
  }

  /** paga el golpe con energia y devuelve el dano que no alcanzo a cubrir. */
  absorb(damage: number, x: number, y: number): number {
    if (!this.active) return damage;
    const covered = this.energy.spend(damage * SHIELD.costPerDamage) / SHIELD.costPerDamage;
    this.events.emit('shieldHit', x, y);
    this.checkEmpty(x, y);
    // el redondeo de la division dejaria pasar un golpe casi nulo con todo su empujon.
    return damage - covered < 0.01 ? 0 : damage - covered;
  }

  private checkEmpty(x: number, y: number): void {
    if (this.energy.value > 0) return;
    this.active = false;
    this.events.emit('shieldEmpty', x, y);
  }
}
