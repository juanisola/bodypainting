import * as THREE from 'three';
import { damp } from '../../core/math';
import { boneIndex } from '../skeletonSpec';
import type { PoseWriter } from './PoseWriter';

const TORSO = [boneIndex('hips'), boneIndex('spine'), boneIndex('chest')];
const ARMS = (['L', 'R'] as const).map((side) => ({
  upper: boneIndex(`upperArm${side}`), fore: boneIndex(`foreArm${side}`), hand: boneIndex(`hand${side}`),
}));
/** segundos que la mano se atrasa respecto del antebrazo. */
const LAG = 0.05;
const MAX_LAG = 0.6;
/** rapidez con que se lee la velocidad de la mano: sin filtrarla, un cuadro irregular haria temblar los dedos. */
const SWEEP_RATE = 24;

/** arrastre de la muneca: el antebrazo la lleva y la mano llega despues, como una pluma en el agua. */
export class WristMotion {
  private readonly states = ARMS.map(() => ({ last: new THREE.Quaternion(), drag: new THREE.Vector3(), sweep: new THREE.Vector3(), lastHand: new THREE.Quaternion(), ready: false }));
  /** velocidad de giro de cada mano en sus propios ejes, para que los dedos se atrasen con ella. */
  readonly sweeps: readonly THREE.Vector3[] = this.states.map(({ sweep }) => sweep);
  private readonly turn = new THREE.Quaternion();
  private readonly change = new THREE.Quaternion();
  private readonly target = new THREE.Vector3();

  /** amount baja cuando la mano ya viene resuelta por una captura. */
  write({ turns }: PoseWriter, delta: number, amount: number): void {
    if (delta <= 0) return;
    const { turn, change, target } = this;
    for (let side = 0; side < ARMS.length; side++) {
      const { upper, fore, hand } = ARMS[side];
      const state = this.states[side];
      turn.identity();
      for (const index of TORSO) turn.multiply(turns[index]);
      turn.multiply(turns[upper]).multiply(turns[fore]);
      const isFirst = !state.ready;
      if (isFirst) state.last.copy(turn);
      state.ready = true;
      change.copy(state.last).invert().multiply(turn);
      const { x, y, z, w } = change;
      // giro de este cuadro en los ejes del antebrazo; el doble del vector alcanza para angulos chicos.
      target.set(x, y * 0.35, z).multiplyScalar(((w < 0 ? 2 : -2) * LAG) / delta).clampLength(0, MAX_LAG);
      state.last.copy(turn);
      state.drag.set(damp(state.drag.x, target.x, 13, delta), damp(state.drag.y, target.y, 13, delta), damp(state.drag.z, target.z, 13, delta));
      const half = state.drag.length() / 2;
      const scale = half < 1e-5 ? 0 : (Math.sin(half * amount) / (half * 2));
      turns[hand].premultiply(change.set(state.drag.x * scale, state.drag.y * scale, state.drag.z * scale, Math.cos(half * amount)));
      turn.multiply(turns[hand]);
      if (isFirst) state.lastHand.copy(turn);
      change.copy(state.lastHand).invert().multiply(turn);
      target.set(change.x, change.y, change.z).multiplyScalar((change.w < 0 ? -2 : 2) / delta);
      state.sweep.lerp(target, 1 - Math.exp(-SWEEP_RATE * delta));
      state.lastHand.copy(turn);
    }
  }
}
