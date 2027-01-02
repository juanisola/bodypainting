import { clamp, damp } from '../../core/math';
import type { MotionState } from '../motionState';
import { pulse } from './curves';
import type { PoseWriter } from './PoseWriter';
import { Ease } from './springs';

/** momento de maxima extension del golpe, como fraccion de su duracion. */
const CONTACT = 0.24;

/** golpe cercano y escudo: los dos se apoyan en el torso, que gira antes que el brazo. */
export class CombatMotion {
  private guard = 0;
  /** cuanto manda el golpe sobre la pose. */
  strikeWeight = 0;
  private readonly presence = new Ease();
  private lastStrike = 0;
  /** alterna el brazo para que dos golpes seguidos no se vean repetidos. */
  private arm: 1 | -1 = -1;
  /** apertura de los dedos de cada mano: la que golpea y la que sostiene el escudo. */
  readonly open: [number, number] = [0, 0];
  /** la mano que no golpea se cierra floja para acompanar el giro. */
  readonly brace: [number, number] = [0, 0];

  update(state: MotionState, delta: number): void {
    if (state.strike > this.lastStrike) this.arm = this.arm === 1 ? -1 : 1;
    this.lastStrike = state.strike;
    this.guard = damp(this.guard, Number(state.shielding), state.shielding ? 10 : 7, delta);
    const swinging = state.strike > 0.12;
    this.strikeWeight = clamp(this.presence.update(Number(swinging), swinging ? 66 : 16, delta), 0, 1);
    const striking = this.arm === 1 ? 0 : 1;
    for (const side of [0, 1] as const) {
      this.open[side] = Math.max(side === striking ? this.strikeWeight * 0.8 : 0, side === 0 ? this.guard * 0.6 : 0);
      this.brace[side] = side === striking ? 0 : this.strikeWeight * 0.8;
    }
  }

  write(pose: PoseWriter, state: MotionState, time: number): void {
    if (this.guard > 0.004) this.writeGuard(pose, time);
    if (this.strikeWeight > 0.004) this.writeStrike(pose, 1 - state.strike);
  }

  /** la mano libre sostiene la burbuja; el resto del cuerpo sigue corriendo o saltando. */
  private writeGuard(pose: PoseWriter, time: number): void {
    const hum = Math.sin(time * 12.8) * 0.02;
    pose.weight = this.guard * 0.85;
    pose.hands[0].weight *= 1 - this.guard;
    pose.turn('upperArmL', -0.95 + hum, 0, -0.32);
    pose.turn('foreArmL', -0.75 - hum, 0.1, 0.1);
    pose.turn('handL', -0.75, 0, 0.1);
    pose.weight = this.guard;
    pose.add('chest', -0.05, -0.06, 0);
  }

  private writeStrike(pose: PoseWriter, progress: number): void {
    const { arm } = this;
    const reach = pulse(progress, -0.1, CONTACT, 1);
    // despues del contacto el brazo sigue de largo cruzando el cuerpo: frenarlo en seco le quitaria peso.
    const through = pulse(progress, CONTACT * 0.6, 0.55, 1.1);
    pose.weight = this.strikeWeight;
    pose.hands[arm === 1 ? 0 : 1].weight = 0;
    pose.shiftHip(0, -0.03 - 0.03 * reach, 0.12 * reach);
    pose.foot(0, 0.105, arm === 1 ? -0.14 : 0.18, 0.06);
    pose.foot(1, -0.115, arm === 1 ? 0.18 : -0.14, -0.3, 0.12 * reach);
    pose.add('hips', 0.08 * reach, -arm * (0.22 * reach + 0.08 * through), 0);
    pose.add('spine', 0.12 * reach, -arm * (0.2 * reach + 0.12 * through), 0);
    pose.add('chest', 0.06 * reach, -arm * (0.24 * reach + 0.16 * through), 0);
    pose.add('neck', -0.08 * reach, arm * (0.28 * reach + 0.14 * through), 0);
    pose.add('head', -0.1 * reach, arm * (0.3 * reach + 0.18 * through), 0);
    const isLeft = arm === 1;
    pose.shoulder(isLeft ? 0 : 1, 0, 0.008 * reach, 0.045 * reach);
    pose.turn(isLeft ? 'upperArmL' : 'upperArmR', 0.35 - 1.85 * reach + 0.15 * through, 0, -arm * (0.55 - 0.45 * reach - 0.3 * through));
    pose.turn(isLeft ? 'foreArmL' : 'foreArmR', -1.35 + 1.15 * reach - 0.35 * through, 0, 0);
    pose.turn(isLeft ? 'handL' : 'handR', -0.55 * reach + 0.3 * through, 0, 0);
    // el otro brazo va atras y equilibra el giro.
    pose.turn(isLeft ? 'upperArmR' : 'upperArmL', 0.5 * reach, 0, arm * 0.42);
    pose.turn(isLeft ? 'foreArmR' : 'foreArmL', -0.8, 0, 0);
  }
}
