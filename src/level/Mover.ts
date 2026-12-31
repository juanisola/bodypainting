import * as THREE from 'three';
import type { BeatClock } from '../core/BeatClock';
import { smoothstep } from '../core/math';
import type { Solid } from '../physics/collision';
import type { MotionSpec, PlatformSpec } from './levelData';

/** pulsos que tarda cada paso a tempo; el resto del tiempo la plataforma espera quieta. */
const STEP_BEATS = 0.55;

/** va en un ciclo y vuelve en el siguiente, saltando justo con el golpe. */
function beatProgress(every: number, offset: number, beat: number): number {
  const position = ((beat - offset) / every % 2 + 2) % 2;
  const moved = smoothstep(0, STEP_BEATS / every, position % 1);
  return position < 1 ? moved : 1 - moved;
}

function progressAt({ period, beats }: MotionSpec, seconds: number, beat: number): number {
  return beats ? beatProgress(beats.every, beats.offset, beat) : (1 - Math.cos((seconds / period) * Math.PI * 2)) / 2;
}

/** plataforma que lleva encima a quien la pisa. */
export class Mover {
  constructor(private readonly spec: PlatformSpec & { readonly motion: MotionSpec }, private readonly solid: Solid, private readonly mesh: THREE.Object3D) {}

  update(seconds: number, clock: BeatClock): void {
    const { spec, solid } = this;
    const progress = progressAt(spec.motion, seconds, clock.beat);
    const left = spec.x + spec.motion.x * progress;
    const top = spec.top + spec.motion.y * progress;
    solid.deltaX = left - solid.minX;
    solid.deltaY = top - solid.maxY;
    solid.minX = left;
    solid.maxX = left + spec.width;
    solid.maxY = top;
    solid.minY = top - spec.height;
    this.mesh.position.set(left, top, 0);
  }
}
