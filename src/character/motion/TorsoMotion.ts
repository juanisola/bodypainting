import type * as THREE from 'three';
import { clamp } from '../../core/math';
import { boneIndex } from '../skeletonSpec';
import type { MotionState } from '../motionState';
import type { PoseWriter } from './PoseWriter';
import { Spring } from './springs';

const HIPS = boneIndex('hips');
/** giro del cuerpo, en radianes por segundo, que ya dobla el torso al maximo. */
const FULL_SPIN = 9;
/** cuanto devuelve la espalda de lo que gira y se inclina la pelvis en cada zancada. */
const COUNTER = { twist: 0.95, tilt: 0.7 } as const;

/** angulo alrededor de un eje de un giro chico. */
const angleOf = (part: number, { w }: THREE.Quaternion): number => 2 * Math.atan2(part, w);

/**
 * columna flexible: los hombros se oponen a la pelvis al correr y llegan tarde en los giros.
 * la captura de la carrera traia la espalda casi rigida, con dos grados de torsion en el pecho.
 */
export class TorsoMotion {
  /** torsion pendiente del giro: la cabeza se adelanta y el pecho se atrasa. */
  private readonly twist = new Spring(11, 0.6);
  private readonly bank = new Spring(8, 0.7);

  /** stride es cuanto manda la carrera sobre la pose. */
  write(pose: PoseWriter, state: MotionState, stride: number, delta: number): void {
    const spin = clamp(state.spin / FULL_SPIN, -1, 1);
    const twist = this.twist.update(spin, Math.min(delta, 1 / 60));
    const bank = this.bank.update(spin * (0.35 + state.speed), Math.min(delta, 1 / 60));
    const hips = pose.turns[HIPS];
    const yaw = clamp(angleOf(hips.y, hips), -0.4, 0.4) * stride * COUNTER.twist;
    const tilt = clamp(angleOf(hips.z, hips), -0.3, 0.3) * stride * COUNTER.tilt;
    pose.weight = 1;
    // la torsion crece hacia arriba, repartida entre las dos articulaciones para que no se quiebre en una.
    pose.add('spine', 0, -yaw * 0.4 - twist * 0.12, -tilt * 0.6 - bank * 0.06);
    pose.add('chest', 0, -yaw * 0.6 - twist * 0.16, -tilt * 0.4 - bank * 0.05);
    // la mirada queda firme hacia adelante: deshace la torsion de la carrera y encabeza el giro.
    pose.add('neck', 0, yaw * 0.5 + twist * 0.2, tilt * 0.4);
    pose.add('head', 0, yaw * 0.5 + twist * 0.3, tilt * 0.4 + bank * 0.05);
  }
}
