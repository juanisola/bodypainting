import { clamp, damp } from '../../core/math';
import type { MotionState } from '../motionState';
import { pulse } from './curves';
import type { PoseWriter } from './PoseWriter';
import { Ease } from './springs';

/** segundos despues del disparo en los que el cuerpo termina de absorber el retroceso. */
const RECOVERY = 0.55;

/**
 * el ataque sale del pecho y lo empuja todo el cuerpo:
 * preparar lleva hombros y peso atras, soltar los lanza adelante y el retroceso los devuelve.
 */
export class AttackMotion {
  /** cuanto manda el ataque sobre la pose de base. */
  weight = 0;
  private readonly presence = new Ease();
  private clock = RECOVERY;
  private lastRecoil = 0;
  private open = 0;
  private impact = 0;
  private kick = 0;
  /** dedos: tension mientras prepara y estallido al soltar. */
  readonly fingers = { tense: 0, burst: 0 };

  update(state: MotionState, delta: number): void {
    const struck = state.recoil > this.lastRecoil + 0.25;
    this.lastRecoil = state.recoil;
    this.clock = struck ? 0 : this.clock + delta;
    const holding = Math.max(state.windup, state.charge > 0 ? 0.4 + state.charge * 0.6 : 0);
    // la apertura se suelta de golpe: la diferencia de velocidad es lo que da sensacion de fuerza.
    this.open = damp(this.open, state.beaming ? 0 : holding, this.clock < 0.1 ? 42 : 30, delta);
    this.impact = Math.max(pulse(this.clock, -0.03, 0.04, 0.18), state.beaming ? 0.35 : 0);
    this.kick = Math.max(pulse(this.clock, 0.03, 0.13, RECOVERY), state.beaming ? pulse(this.clock, 0.03, 0.2, 9) * 0.85 : 0);
    const active = holding > 0 || state.beaming || this.clock < RECOVERY * 0.6;
    this.weight = clamp(this.presence.update(Number(active), active ? 72 : 11, delta), 0, 1);
    this.fingers.tense = this.weight * Math.max(this.open, state.beaming ? 0.75 : 0, this.kick * 0.5);
    this.fingers.burst = this.weight * (state.beaming ? 0.25 : this.impact);
  }

  write(pose: PoseWriter, state: MotionState, time: number): void {
    const { open, impact, kick } = this;
    const shake = (state.beaming ? 0.01 : state.charge * 0.006) * Math.sin(time * 58);
    pose.weight = this.weight;
    pose.releaseHands();
    pose.shiftHip(0, -0.016 - 0.03 * open - 0.035 * impact - 0.012 * kick, -0.085 * open + 0.13 * impact - 0.07 * kick);
    // un pie adelante y otro atras: sin esa base el empuje no tendria de donde salir.
    pose.foot(0, 0.105, 0.17, 0.06);
    pose.foot(1, -0.115, -0.15, -0.42, 0.24 * impact);
    pose.turn('hips', 0.02 - 0.04 * open + 0.1 * impact, 0.2 * open - 0.14 * impact + 0.05 * kick, 0);
    pose.turn('spine', -0.02 - 0.15 * open + 0.27 * impact - 0.15 * kick + shake * 0.5, 0.17 * open - 0.16 * impact + 0.07 * kick, 0.03 * open);
    pose.turn('chest', -0.07 - 0.32 * open + 0.1 * impact - 0.26 * kick + shake, 0.18 * open - 0.18 * impact + 0.08 * kick, -0.04 * open);
    pose.turn('neck', 0.04 + 0.14 * open - 0.16 * impact + 0.15 * kick, -0.19 * open + 0.15 * impact, 0);
    pose.turn('head', 0.02 + 0.22 * open - 0.18 * impact + 0.18 * kick - shake, -0.24 * open + 0.2 * impact - 0.07 * kick, 0);
    for (const side of [0, 1] as const) pose.shoulder(side, 0.006 * open, 0.01 * open - 0.006 * impact, -0.034 * open + 0.028 * impact - 0.022 * kick);
    // el brazo de atras prepara mas que el de adelante: la torsion rompe la simetria.
    pose.turn('upperArmL', 0.12 + 0.62 * open - 0.1 * impact + 0.5 * kick, 0, -0.26 - 0.16 * open - 0.1 * impact - 0.12 * kick);
    pose.turn('foreArmL', -0.5 - 0.5 * open + 0.35 * impact - 0.25 * kick, 0, 0.05);
    pose.turn('handL', 0.2 * open - 0.3 * impact + 0.25 * kick, 0, 0.08);
    pose.turn('upperArmR', 0.2 + 0.85 * open - 0.18 * impact + 0.42 * kick, 0, 0.24 + 0.14 * open + 0.1 * impact + 0.1 * kick);
    pose.turn('foreArmR', -0.6 - 0.65 * open + 0.45 * impact - 0.2 * kick, 0, -0.05);
    pose.turn('handR', 0.24 * open - 0.3 * impact + 0.25 * kick, 0, -0.08);
  }
}
