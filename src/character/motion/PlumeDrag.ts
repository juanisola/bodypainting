import type * as THREE from 'three';
import { clamp } from '../../core/math';
import type { MotionState } from '../motionState';
import { Spring } from './springs';

/** metros que se corre la punta de una pluma por cada metro por segundo del cuerpo. */
const REACH = 0.0058;
const MAX_REACH = 0.042;
/** parte del giro que se siente en los costados, donde estan los manguitos. */
const SPIN_SHARE = 0.22;

/** inercia de plumas y flecos: quedan atras al arrancar y al frenar siguen de largo y rebotan hasta calmarse. */
export class PlumeDrag {
  private readonly side = new Spring(15, 0.34);
  private readonly up = new Spring(13, 0.3);
  private readonly front = new Spring(15, 0.34);

  update({ driftX, driftZ, velocityY, spin }: MotionState, delta: number, out: THREE.Vector3): void {
    const pull = (speed: number): number => clamp(-speed * REACH, -MAX_REACH, MAX_REACH);
    out.set(this.side.update(pull(driftX), delta), this.up.update(pull(velocityY), delta), this.front.update(pull(driftZ + Math.abs(spin) * SPIN_SHARE), delta));
  }
}
