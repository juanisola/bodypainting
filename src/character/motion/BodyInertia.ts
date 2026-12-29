import { clamp, damp } from '../../core/math';
import type { MotionState } from '../motionState';
import type { PoseWriter } from './PoseWriter';
import { Spring } from './springs';

/** peso del cuerpo al arrancar, frenar y caer: el torso llega tarde y se pasa un poco antes de asentarse. */
export class BodyInertia {
  private readonly lean = new Spring(9.5, 0.55);
  private readonly crouch = new Spring(14, 0.62);
  /** esfuerzo de arranque: sube de golpe con el impulso y se apaga de a poco. */
  private drive = 0;
  /** intensidad de la frenada, con la misma forma. */
  private brake = 0;
  private wasGrounded = true;
  private lastFall = 0;

  get braking(): number {
    return this.brake;
  }

  update(state: MotionState, delta: number): void {
    const push = state.grounded ? Math.max(0, state.thrust) : 0;
    const stop = state.grounded ? Math.max(0, -state.thrust) : 0;
    this.drive = damp(this.drive, push, push > this.drive ? 20 : 3.6, delta);
    this.brake = damp(this.brake, stop, stop > this.brake ? 26 : 4.2, delta);
    if (state.grounded && !this.wasGrounded) this.crouch.kick(clamp(this.lastFall * 0.12, 0.45, 2.1));
    this.wasGrounded = state.grounded;
    this.lastFall = Math.max(0, -state.velocityY);
    // al arrancar cae hacia adelante para impulsarse; al frenar clava los talones y se echa atras.
    this.lean.update(this.drive * 0.3 + state.speed * 0.05 - stop * 0.32 + this.brake * 0.1, delta);
    this.crouch.update(this.brake * 0.045 + this.drive * 0.022, delta);
  }

  /** legs dice cuanto depende la pose de las piernas rotadas en vez de los pies apoyados. */
  write(pose: PoseWriter, legs: number): void {
    const lean = this.lean.value;
    const bend = this.crouch.value;
    pose.weight = 1;
    pose.hip.y -= Math.max(-0.02, bend);
    pose.hip.z += lean * 0.12 - bend * 0.35;
    pose.add('hips', lean * 0.25, 0, 0);
    pose.add('spine', lean * 0.55 + bend * 1.6, 0, 0);
    pose.add('chest', lean * 0.3 + bend * 1.1, 0, 0);
    pose.add('neck', -lean * 0.2 - bend * 0.7);
    pose.add('head', -lean * 0.45 - bend * 1.1);
    // al caer o frenar los hombros siguen de largo hacia abajo y los codos se abren.
    for (const side of [0, 1] as const) {
      const out = side === 0 ? 1 : -1;
      pose.shoulders[side].y -= bend * 0.12;
      pose.shoulders[side].z += lean * 0.03;
      pose.add(side === 0 ? 'upperArmL' : 'upperArmR', lean * 0.35 - bend * 1.4, 0, out * Math.max(0, bend) * 3.2);
      pose.add(side === 0 ? 'foreArmL' : 'foreArmR', -Math.max(0, bend) * 3.4 - this.brake * 0.18);
      const crouch = bend * legs;
      pose.add(side === 0 ? 'thighL' : 'thighR', -crouch * 4.6 - lean * 0.25 * legs);
      pose.add(side === 0 ? 'shinL' : 'shinR', crouch * 8);
      pose.add(side === 0 ? 'footL' : 'footR', -crouch * 3.4);
    }
  }
}
