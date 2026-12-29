import * as THREE from 'three';
import { BONE_NAMES } from './skeletonSpec';

/** ciclo de captura de movimiento que se consulta por fase, para atarlo a la distancia recorrida. */
export class MotionClip {
  readonly duration: number;
  private readonly rotations: readonly ArrayLike<number>[];
  private readonly heights: ArrayLike<number>;
  private readonly next = new THREE.Quaternion();

  constructor(clip: THREE.AnimationClip) {
    this.duration = clip.duration;
    const values = (track: string): ArrayLike<number> => {
      const found = clip.tracks.find(({ name }) => name === track);
      if (!found) throw new Error(`falta la pista ${track} en ${clip.name}`);
      return found.values;
    };
    this.rotations = BONE_NAMES.map((name) => values(`${name}.quaternion`));
    this.heights = values('hips.position');
  }

  /** recorrido de la cadera en esa fase. */
  place(phase: number, out: THREE.Vector3): THREE.Vector3 {
    const cursor = phase * (this.heights.length / 3 - 1);
    const from = Math.floor(cursor) * 3;
    const mix = cursor % 1;
    const { heights } = this;
    const axis = (k: number): number => THREE.MathUtils.lerp(heights[from + k], heights[from + 3 + k], mix);
    return out.set(axis(0), axis(1), axis(2));
  }

  /** mezcla la fase pedida sobre la pose recibida y devuelve la altura de cadera. */
  blendInto(pose: readonly THREE.Quaternion[], phase: number, weight: number, scratch: THREE.Quaternion): number {
    const last = this.heights.length / 3 - 1;
    const cursor = (phase - Math.floor(phase)) * last;
    const frame = Math.min(Math.floor(cursor), last - 1);
    const mix = cursor - frame;
    pose.forEach((rotation, index) => {
      const values = this.rotations[index];
      scratch.fromArray(values, frame * 4).slerp(this.next.fromArray(values, frame * 4 + 4), mix);
      rotation.slerp(scratch, weight);
    });
    return THREE.MathUtils.lerp(this.heights[frame * 3 + 1], this.heights[frame * 3 + 4], mix);
  }
}
