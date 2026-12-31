import { BEAM, CHARGE, NORMAL_SHOT, SHOT_WINDUP, TOUCH } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';

/** lo que el arma necesita de quien la lleva puesta. */
export interface WeaponCarrier {
  readonly isPainted: boolean;
  /** lanza la onda corta o el golpe cercano y devuelve la espera hasta el siguiente. */
  attack(): number;
  /** abre el rayo sostenido. */
  fireBeam(): void;
}

/** gatillo de los parlantes: tocar dispara una onda y mantener apretado carga el rayo. */
export class SpeakerWeapon {
  /** carga entre cero y uno. */
  charge = 0;
  private cooldown = 0;
  private buffer = 0;
  private heldTime = 0;
  private beamTime = 0;
  /** tiempo que falta para que salga la onda ya pedida. */
  private pending = 0;

  constructor(private readonly events: EventBus, private readonly carrier: WeaponCarrier) {}

  get isBeaming(): boolean {
    return this.beamTime > 0;
  }

  /** preparacion del cuerpo antes de soltar la onda, entre cero y uno. */
  get windup(): number {
    return this.pending > 0 ? 1 - (this.pending / SHOT_WINDUP) * 0.25 : 0;
  }

  get isReady(): boolean {
    return this.charge >= 1;
  }

  /** corta la carga al recibir un golpe o al empezar de nuevo. */
  cancel(): void {
    this.charge = this.heldTime = this.buffer = this.pending = 0;
  }

  reset(): void {
    this.cancel();
    this.cooldown = this.beamTime = 0;
  }

  tick(delta: number): void {
    this.cooldown -= delta;
    this.buffer -= delta;
    this.beamTime = Math.max(0, this.beamTime - delta);
  }

  /** lee el gatillo; x e y ubican los sonidos y destellos. */
  handle(delta: number, input: Input, x: number, y: number): void {
    // la memoria del boton evita perder toques rapidos durante la espera entre disparos.
    if (input.consumePress('shoot')) this.buffer = CHARGE.tapMemory;
    if (this.isBeaming) return;
    if (this.pending > 0) this.countDown(delta);
    else if (this.buffer > 0 && this.cooldown <= 0) this.prepare(input.isTouch);
    if (input.isHeld('shoot')) this.accumulate(delta, x, y);
    else this.release(x, y);
  }

  private prepare(isTouch: boolean): void {
    this.buffer = 0;
    this.pending = isTouch ? TOUCH.shotWindup : SHOT_WINDUP;
  }

  private countDown(delta: number): void {
    this.pending -= delta;
    if (this.pending <= 0) this.cooldown = this.carrier.attack();
  }

  private accumulate(delta: number, x: number, y: number): void {
    this.heldTime += delta;
    if (this.heldTime < CHARGE.delay || this.isReady) return;
    if (this.charge === 0) this.events.emit('charge', x, y);
    this.charge = Math.min(1, this.charge + delta / (this.carrier.isPainted ? CHARGE.paintTime : CHARGE.time));
    if (this.isReady) this.events.emit('chargeReady', x, y);
  }

  private release(x: number, y: number): void {
    if (this.isReady) {
      this.beamTime = BEAM.duration;
      this.cooldown = NORMAL_SHOT.cooldown;
      this.carrier.fireBeam();
      this.events.emit('beam', x, y);
    }
    this.charge = this.heldTime = 0;
  }
}
