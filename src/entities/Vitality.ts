import { PLAYER } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import { rules, type Difficulty } from '../level/difficulty';

/** vida del personaje: recibe golpes, perdona unos instantes y se recupera sola si pasa un rato a salvo. */
export class Vitality {
  health: number = PLAYER.maxHealth;
  /** segundos que faltan para que otro golpe cuente. */
  invincible = 0;
  /** cuanto hay que estar a salvo para recuperarse; lo pone cada nivel. */
  pace: Pick<Difficulty, 'regenDelay'> = { regenDelay: 5 };
  private safeTime = 0;

  constructor(private readonly events: EventBus) {}

  get isRecovering(): boolean {
    return this.safeTime >= this.pace.regenDelay && this.health > 0 && this.health < PLAYER.maxHealth;
  }

  reset(): void {
    this.health = PLAYER.maxHealth;
    this.invincible = this.safeTime = 0;
  }

  /** todo dano pasa por aca, por eso cualquiera reinicia la espera. */
  hurt(amount: number): void {
    this.health = Math.max(0, this.health - amount * rules.damage);
    this.invincible = rules.mercy;
    this.safeTime = 0;
  }

  heal(amount: number): void {
    if (this.health > 0) this.health = Math.min(PLAYER.maxHealth, this.health + amount);
  }

  update(delta: number, x: number, y: number): void {
    this.invincible -= delta;
    const before = this.isRecovering;
    this.safeTime += delta;
    if (!this.isRecovering) return;
    if (!before) this.events.emit('recover', x, y);
    this.heal(rules.regenRate * delta);
  }
}
