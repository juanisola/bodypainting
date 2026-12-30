import { PAINT } from '../config/gameConfig';
import { clamp } from '../core/math';

/** deposito unico de energia: lo comparten la transformacion y el escudo. */
export class PaintEnergy {
  private amount = 0;

  get value(): number {
    return this.amount;
  }

  set value(next: number) {
    this.amount = clamp(next, 0, PAINT.maxEnergy);
  }

  /** gasta lo que haya hasta cubrir lo pedido y devuelve lo que pudo pagar. */
  spend(wanted: number): number {
    const paid = Math.min(wanted, this.amount);
    this.amount -= paid;
    return paid;
  }
}
