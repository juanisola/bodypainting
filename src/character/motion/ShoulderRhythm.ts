import * as THREE from 'three';
import { smoothstep } from '../../core/math';
import { boneIndex } from '../skeletonSpec';
import type { PoseWriter, Side } from './PoseWriter';

const UPPER = [boneIndex('upperArmL'), boneIndex('upperArmR')] as const;
/** direccion del brazo del modelo en reposo. */
const ARM_OUT = 0.55;
const ARM_DOWN = -0.835;
/** metros que sube, se cierra hacia el cuello y acompana al frente el hombro de un brazo bien levantado o estirado. */
const LIFT = 0.03;
const CLOSE = 0.004;
const REACH = 0.012;
/** circulo que marca el pulso con el brazo bajo, en metros. */
const ROLL = 0.013;

/**
 * hombros del baile. el esqueleto no tiene claviculas y la captura solo gira los brazos: sin esto el brazo sube
 * desde un hombro quieto, como el de una muneca.
 */
export class ShoulderRhythm {
  private readonly arm = new THREE.Vector3();

  /** captured es cuanto manda la captura; en el balanceo los brazos todavia no estan resueltos y solo queda el pulso. */
  write(pose: PoseWriter, beat: number, captured: number): void {
    for (const side of [0, 1] as const) this.writeSide(pose, side, beat, captured);
  }

  private writeSide(pose: PoseWriter, side: Side, beat: number, captured: number): void {
    // adonde apunta el brazo visto desde el pecho; sin girar, el modelo lo trae abierto en diagonal.
    const arm = this.arm.set(side === 0 ? ARM_OUT : -ARM_OUT, ARM_DOWN, 0).applyQuaternion(pose.turns[UPPER[side]]);
    // los primeros grados los hace el brazo solo; despues el hombro lo acompana.
    const raised = smoothstep(-0.85, 0.75, arm.y) * captured;
    const turn = beat * Math.PI + side * Math.PI;
    // con el brazo arriba el hombro ya esta en su tope y no le queda lugar para el circulo.
    const roll = ROLL * (1 - 0.7 * raised);
    pose.shoulder(
      side,
      -CLOSE * raised,
      LIFT * raised + roll * Math.sin(turn),
      REACH * arm.z * captured + roll * Math.cos(turn),
    );
  }
}
