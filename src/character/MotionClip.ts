import * as THREE from 'three';
import { lerp } from '../core/math';
import { BONE_NAMES } from './skeletonSpec';

const nearest = (turn: THREE.Quaternion, reference: THREE.Quaternion): void => {
  if (turn.dot(reference) < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
};

/** peso de cuatro cuadros seguidos en la curva que pasa por los dos del medio. */
const curveWeights = (mix: number): readonly [number, number, number, number] => {
  const m2 = mix * mix;
  const m3 = m2 * mix;
  return [(-m3 + 2 * m2 - mix) / 2, (3 * m3 - 5 * m2 + 2) / 2, (-3 * m3 + 4 * m2 + mix) / 2, (m3 - m2) / 2];
};

/** ciclo de captura de movimiento que se consulta por fase, para atarlo a la distancia recorrida. */
export class MotionClip {
  readonly duration: number;
  private readonly rotations: readonly ArrayLike<number>[];
  private readonly heights: ArrayLike<number>;
  private readonly hands: ArrayLike<number> | null;
  private readonly keys = [0, 1, 2, 3].map(() => new THREE.Quaternion());

  /** loops indica que el ultimo cuadro es el mismo que el primero. */
  constructor(clip: THREE.AnimationClip, private readonly loops = true) {
    this.duration = clip.duration;
    const values = (track: string): ArrayLike<number> => {
      const found = clip.tracks.find(({ name }) => name === track);
      if (!found) throw new Error(`falta la pista ${track} en ${clip.name}`);
      return found.values;
    };
    this.rotations = BONE_NAMES.map((name) => values(`${name}.quaternion`));
    this.heights = values('hips.position');
    this.hands = clip.tracks.find(({ name }) => name === 'hands')?.values ?? null;
  }

  /** recorrido de la cadera en esa fase, por la misma curva que los giros: si no, el pie de apoyo vibraria contra el piso. */
  place(phase: number, out: THREE.Vector3): THREE.Vector3 {
    const last = this.heights.length / 3 - 1;
    const cursor = phase * last;
    const frame = Math.min(Math.floor(cursor), last - 1);
    const mix = cursor - frame;
    return out.set(this.along(frame, mix, 0), this.along(frame, mix, 1), this.along(frame, mix, 2));
  }

  /** dedos de una mano en esa fase; alcanza una recta porque la lectura ya viene suavizada. */
  readHand(phase: number, side: number, out: Float32Array): void {
    const { hands } = this;
    if (!hands) return;
    const last = this.heights.length / 3 - 1;
    const cursor = phase * last;
    const frame = Math.min(Math.floor(cursor), last - 1);
    const size = out.length;
    const from = (frame * 2 + side) * size;
    for (let i = 0; i < size; i++) out[i] = lerp(hands[from + i], hands[from + size * 2 + i], cursor - frame);
  }

  /** un eje de la cadera entre dos cuadros. */
  private along(frame: number, mix: number, axis: number): number {
    const { heights } = this;
    const [before, after] = this.around(frame, heights.length / 3 - 1);
    const [wa, wb, wc, wd] = curveWeights(mix);
    return heights[before * 3 + axis] * wa + heights[frame * 3 + axis] * wb + heights[frame * 3 + 3 + axis] * wc + heights[after * 3 + axis] * wd;
  }

  /** cuadros vecinos de un tramo; en un ciclo el primero sigue al ultimo. */
  private around(frame: number, last: number): readonly [number, number] {
    return [frame > 0 ? frame - 1 : this.loops ? last - 1 : 0, frame + 2 <= last ? frame + 2 : this.loops ? 1 : last];
  }

  /** mezcla la fase pedida sobre la pose recibida y devuelve la altura de cadera. */
  blendInto(pose: readonly THREE.Quaternion[], phase: number, weight: number, scratch: THREE.Quaternion): number {
    const last = this.heights.length / 3 - 1;
    const cursor = (phase - Math.floor(phase)) * last;
    const frame = Math.min(Math.floor(cursor), last - 1);
    const mix = cursor - frame;
    const [before, after] = this.around(frame, last);
    for (let index = 0; index < pose.length; index++) {
      this.between(this.rotations[index], before, frame, after, mix, scratch);
      pose[index].slerp(scratch, weight);
    }
    return this.along(frame, mix, 1);
  }

  /** curva por cuatro cuadros: unir de a dos en linea recta cambia la velocidad de golpe treinta veces por segundo. */
  private between(values: ArrayLike<number>, before: number, frame: number, after: number, mix: number, out: THREE.Quaternion): void {
    const [a, b, c, d] = this.keys;
    b.fromArray(values, frame * 4);
    // un giro y su opuesto son la misma rotacion: sin alinearlos la curva daria la vuelta larga.
    nearest(a.fromArray(values, before * 4), b);
    nearest(c.fromArray(values, frame * 4 + 4), b);
    nearest(d.fromArray(values, after * 4), c);
    const [wa, wb, wc, wd] = curveWeights(mix);
    out.set(
      a.x * wa + b.x * wb + c.x * wc + d.x * wd, a.y * wa + b.y * wb + c.y * wc + d.y * wd,
      a.z * wa + b.z * wb + c.z * wc + d.z * wd, a.w * wa + b.w * wb + c.w * wc + d.w * wd,
    ).normalize();
  }
}
