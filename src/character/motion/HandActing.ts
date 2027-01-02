import { clamp } from '../../core/math';
import type { MotionState } from '../motionState';
import type { AttackMotion } from './AttackMotion';
import type { CombatMotion } from './CombatMotion';
import { pulse } from './curves';
import type { DanceMotion } from './DanceMotion';
import type { FingerMotion } from './FingerMotion';
import type { PoseWriter } from './PoseWriter';
import type { StanceMotion } from './StanceMotion';

/** velocidad vertical con la que la mano ya se lee subiendo o cayendo del todo. */
const FULL_AIR_SPEED = 8;
/** impulso de los dedos al tocar el piso, por metro por segundo de caida. */
const LANDING_JOLT = 0.35;
const MAX_JOLT = 4.5;
/** la sorpresa abre la mano un instante y recien despues la encoge. */
const FLINCH_TIME = 0.3;

/** cuanto manda cada capa del cuerpo en este cuadro. */
export interface HandLayers {
  readonly captured: number;
  readonly running: number;
  readonly air: number;
  readonly dance: number;
  readonly transform: number;
  readonly hurt: number;
}

/** decide que gesto hace cada mano segun lo que esta haciendo el cuerpo; moverla es tarea de los dedos. */
export class HandActing {
  private fallSpeed = 0;
  private flinch = FLINCH_TIME;
  private wasHurt = false;

  constructor(
    private readonly fingers: FingerMotion, private readonly pose: PoseWriter, private readonly stance: StanceMotion,
    private readonly attack: AttackMotion, private readonly combat: CombatMotion, private readonly dance: DanceMotion,
  ) {
    fingers.captures = dance.hands;
  }

  update(state: MotionState, layers: HandLayers, delta: number, time: number): void {
    const { fingers, pose, stance, attack, combat, dance } = this;
    const { captured, running, hurt } = layers;
    this.feelGround(state);
    this.flinch = state.hurt && !this.wasHurt ? 0 : this.flinch + delta;
    this.wasHurt = state.hurt;
    const startle = hurt * pulse(this.flinch, -0.04, 0.05, FLINCH_TIME);
    const falling = clamp(0.5 - state.velocityY / (2 * FULL_AIR_SPEED), 0, 1);
    for (const side of [0, 1] as const) {
      const grips = fingers.grips[side];
      const contact = pose.contact(side);
      const combing = pose.combing(side);
      grips.run = Math.max(running, combat.brace[side]);
      grips.rise = layers.air;
      // se mezcla encima de la subida: en lo alto del salto la mano pasa de una forma a la otra.
      grips.fall = layers.air * falling;
      grips.show = Math.max(layers.transform, stance.show[side] * pose.hands[side].weight);
      grips.dance = layers.dance;
      grips.fist = captured * dance.fist(side);
      grips.rest = contact * (1 - combing);
      grips.comb = contact * combing;
      dance.hands[side].weight = captured;
      grips.tense = attack.fingers.tense;
      grips.burst = Math.max(attack.fingers.burst, combat.open[side]);
      grips.hurt = hurt * (1 - startle);
      if (startle > grips.burst) grips.burst = startle;
      fingers.squeeze[side] = stance.squeeze[side] * pose.hands[side].weight;
    }
    fingers.resting.load = stance.load;
    fingers.beat = dance.beat * Math.PI;
    fingers.accent = dance.accent;
    fingers.update(Math.max(running * 0.5, attack.weight, hurt), delta, time);
  }

  /** al aterrizar los dedos reciben el golpe un instante despues que los brazos. */
  private feelGround({ grounded, velocityY }: MotionState): void {
    if (grounded && this.fallSpeed > 1) this.fingers.jolt(Math.min(MAX_JOLT, this.fallSpeed * LANDING_JOLT));
    this.fallSpeed = grounded ? 0 : Math.max(0, -velocityY);
  }
}
