import { BOUNCE } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { Fuse } from '../hazards/Fuse';
import { circleTouchesBox, type Solid } from '../physics/collision';
import type { CombatTarget } from './CombatTarget';

/** alto medio de la zona de golpe, contado desde el pecho. */
const HALF_HEIGHT = 0.85;

/** todo lo que un ataque puede tocar en el nivel que se esta jugando. */
export interface Battlefield {
  readonly solids: readonly Solid[];
  readonly targets: readonly CombatTarget[];
  readonly fuses: readonly Fuse[];
}

/** golpe cercano: resuelve de una sola vez a todo lo que este adelante y al alcance, sin repetir impactos. */
export class MeleeStrike {
  /** field cambia con cada nivel. */
  constructor(private readonly events: EventBus, public field: Battlefield) {}

  /** devuelve falso si no habia nada al alcance: en ese caso corresponde la onda. */
  tryStrike(x: number, y: number, direction: number, reach: number, damage: number): boolean {
    let landed = false;
    for (const target of this.field.targets) {
      if (!target.alive || target.bounces || !this.isReachable(target, x, y, direction, reach)) continue;
      landed = true;
      this.events.emit('meleeHit', target.x, target.y);
      target.takeDamage(damage);
    }
    for (const fuse of this.field.fuses) {
      const { fuseBox } = fuse;
      const fuseX = (fuseBox.minX + fuseBox.maxX) / 2;
      const isAhead = (fuseX - x) * direction > 0;
      if (!fuse.active || !isAhead || !circleTouchesBox(x, y, reach, fuseBox) || this.isBlocked(x, fuseX, y)) continue;
      landed = true;
      this.events.emit('meleeHit', fuseX, y);
      fuse.hitFuse(damage);
    }
    if (landed) this.events.emit('melee', x + direction * reach * 0.6, y);
    return landed;
  }

  /** busca un dron boya cerca, sin importar hacia donde se mira. */
  tryBounce(x: number, y: number): boolean {
    for (const target of this.field.targets) {
      if (!target.alive || !target.bounces || !target.touches(x, y, BOUNCE.reach)) continue;
      target.takeDamage(0);
      this.events.emit('meleeHit', target.x, target.y);
      this.events.emit('bounce', target.x, target.y);
      return true;
    }
    return false;
  }

  /** prueba el punto de la zona mas cercano al blanco, asi vale igual para un dron y para la jefa. */
  private isReachable(target: CombatTarget, x: number, y: number, direction: number, reach: number): boolean {
    const ahead = (target.x - x) * direction;
    if (ahead < -target.radius * 0.5) return false;
    const pointX = x + direction * Math.min(Math.max(ahead, 0), reach);
    const pointY = Math.max(y - HALF_HEIGHT, Math.min(target.y, y + HALF_HEIGHT));
    return target.touches(pointX, pointY, 0.1) && !this.isBlocked(x, target.x, y);
  }

  /** una pared en el medio corta el golpe, igual que a la onda. */
  private isBlocked(fromX: number, toX: number, y: number): boolean {
    const left = Math.min(fromX, toX);
    const right = Math.max(fromX, toX);
    return this.field.solids.some((solid) => solid.active && !solid.oneWay && solid.minX < right && solid.maxX > left && solid.minY < y && solid.maxY > y);
  }
}
