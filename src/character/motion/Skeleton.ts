import * as THREE from 'three';
import type { BoneMap } from '../skeletonSpec';
import { boneIndex } from '../skeletonSpec';
import type { Anchor, PoseWriter, Side } from './PoseWriter';
import { HandFacing } from './HandFacing';
import { LimbSolver } from './LimbSolver';

const SUFFIX = ['L', 'R'] as const;
const INDEX = {
  hips: boneIndex('hips'), spine: boneIndex('spine'), chest: boneIndex('chest'), neck: boneIndex('neck'), head: boneIndex('head'),
};
const limb = (name: 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot'): readonly number[] => SUFFIX.map((side) => boneIndex(`${name}${side}`));
const UPPER = limb('upperArm');
const FORE = limb('foreArm');
const HAND = limb('hand');
const THIGH = limb('thigh');
const SHIN = limb('shin');
const FOOT = limb('foot');

interface Joint {
  readonly position: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}
const createJoint = (): Joint => ({ position: new THREE.Vector3(), turn: new THREE.Quaternion() });

/** cinematica del cuerpo en su propio espacio, sin pasar por las matrices de la escena. */
export class Skeleton {
  readonly hips = createJoint();
  readonly ankles: readonly Joint[] = [createJoint(), createJoint()];
  readonly restHip: THREE.Vector3;
  readonly restAnkle: number;
  readonly legLength: number;
  readonly chest = createJoint();
  readonly head = createJoint();
  readonly offsets: Readonly<Record<string, THREE.Vector3>>;
  readonly arms: readonly LimbSolver[];
  private readonly legs: readonly LimbSolver[];
  private readonly facings: readonly HandFacing[];
  private readonly root = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly other = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly inverse = new THREE.Quaternion();

  constructor(bones: BoneMap) {
    this.offsets = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, bone.position.clone()]));
    const { offsets } = this;
    this.arms = SUFFIX.map((side) => new LimbSolver(offsets[`foreArm${side}`], offsets[`hand${side}`]));
    this.legs = SUFFIX.map((side) => new LimbSolver(offsets[`shin${side}`], offsets[`foot${side}`]));
    this.facings = [new HandFacing(bones.handL, 0), new HandFacing(bones.handR, 1)];
    this.restHip = offsets.hips;
    this.legLength = this.legs[0].length;
    this.restAnkle = offsets.hips.y + offsets.thighL.y + offsets.shinL.y + offsets.footL.y;
  }

  /** posiciones de pecho y cabeza a partir de la cadera ya ubicada. */
  solveTorso({ turns }: PoseWriter): void {
    const { hips, chest, head, offsets, turn, target } = this;
    hips.turn.copy(turns[INDEX.hips]);
    turn.copy(hips.turn);
    chest.position.copy(hips.position).add(target.copy(offsets.spine).applyQuaternion(turn));
    turn.multiply(turns[INDEX.spine]);
    chest.position.add(target.copy(offsets.chest).applyQuaternion(turn));
    chest.turn.copy(turn).multiply(turns[INDEX.chest]);
    turn.copy(chest.turn);
    head.position.copy(chest.position).add(target.copy(offsets.neck).applyQuaternion(turn));
    turn.multiply(turns[INDEX.neck]);
    head.position.add(target.copy(offsets.head).applyQuaternion(turn));
    head.turn.copy(turn).multiply(turns[INDEX.head]);
  }

  /** donde quedarian los tobillos con las piernas rotadas tal como estan. */
  locateAnkles({ turns }: PoseWriter): void {
    const { hips, offsets, target } = this;
    for (const side of [0, 1] as const) {
      const ankle = this.ankles[side];
      const name = SUFFIX[side];
      ankle.position.copy(hips.position).add(target.copy(offsets[`thigh${name}`]).applyQuaternion(turns[INDEX.hips]));
      ankle.turn.copy(turns[INDEX.hips]).multiply(turns[THIGH[side]]);
      ankle.position.add(target.copy(offsets[`shin${name}`]).applyQuaternion(ankle.turn));
      ankle.turn.multiply(turns[SHIN[side]]);
      ankle.position.add(target.copy(offsets[`foot${name}`]).applyQuaternion(ankle.turn));
      ankle.turn.multiply(turns[FOOT[side]]);
    }
  }

  /** altura maxima de cadera con la que esa pierna llega al tobillo sin trabarse. */
  hipCeiling(side: Side, ankleX: number, ankleY: number, ankleZ: number, { turns }: PoseWriter): number {
    const offset = this.target.copy(this.offsets[`thigh${SUFFIX[side]}`]).applyQuaternion(turns[INDEX.hips]);
    const flat = Math.hypot(this.hips.position.x + offset.x - ankleX, this.hips.position.z + offset.z - ankleZ);
    // con la rodilla casi recta, un milimetro de paso la dobla diez grados de golpe: se guarda ese margen.
    const reach = this.legLength * 0.994;
    return ankleY + Math.sqrt(Math.max(0.05, reach * reach - flat * flat)) - offset.y;
  }

  /** dobla la pierna para que el tobillo llegue a su apoyo. */
  placeFoot(side: Side, ankle: THREE.Vector3, footTurn: THREE.Quaternion, yaw: number, weight: number, { turns }: PoseWriter): void {
    const { hips, root, pole, turn, inverse } = this;
    const leg = this.legs[side];
    root.copy(this.offsets[`thigh${SUFFIX[side]}`]).applyQuaternion(hips.turn).add(hips.position);
    pole.set(Math.sin(yaw * 0.7), 0, 1);
    leg.solve(root, ankle, pole, hips.turn);
    turns[THIGH[side]].slerp(turn.copy(inverse.copy(hips.turn).invert()).multiply(leg.upper), weight);
    turns[SHIN[side]].slerp(turn.copy(inverse.copy(leg.upper).invert()).multiply(leg.lower), weight);
    turns[FOOT[side]].slerp(turn.copy(inverse.copy(leg.lower).invert()).multiply(footTurn), weight);
  }

  /** lleva las manos a su destino sobre el cuerpo ya resuelto. */
  placeHands(pose: PoseWriter): void {
    for (const side of [0, 1] as const) {
      const goal = pose.hands[side];
      if (goal.weight < 0.004) continue;
      const { chest, root, target, other, pole, turn, inverse } = this;
      const arm = this.arms[side];
      root.copy(this.offsets[`upperArm${SUFFIX[side]}`]).add(pose.shoulders[side]).applyQuaternion(chest.turn).add(chest.position);
      this.locate(goal.anchor, goal.position, target);
      this.locate(goal.nextAnchor, goal.next, other);
      if (goal.travel > 0) {
        target.lerp(other, goal.travel);
        // el recorrido hace un arco hacia afuera: en linea recta la mano cruzaria el cuerpo.
        const arc = Math.sin(goal.travel * Math.PI) * Math.min(0.09, target.distanceTo(other) * 0.25);
        target.x += (side === 0 ? 1 : -1) * arc;
        target.z += arc * 0.8;
      }
      pole.copy(goal.elbow).lerp(goal.nextElbow, goal.travel).applyQuaternion(chest.turn);
      arm.solve(root, target, pole, chest.turn);
      pose.turns[UPPER[side]].slerp(turn.copy(inverse.copy(chest.turn).invert()).multiply(arm.upper), goal.weight);
      pose.turns[FORE[side]].slerp(turn.copy(inverse.copy(arm.upper).invert()).multiply(arm.lower), goal.weight);
      if (goal.facing > 0) {
        const anchor = this[goal.facingAnchor].turn;
        target.copy(goal.fingers).applyQuaternion(anchor);
        other.copy(goal.palm).applyQuaternion(anchor);
        this.facings[side].solve(target, other, arm.lower, pose.turns[FORE[side]], pose.turns[HAND[side]], goal.weight * goal.facing);
      }
    }
  }

  private locate(anchor: Anchor, offset: THREE.Vector3, out: THREE.Vector3): void {
    const joint = this[anchor];
    out.copy(offset).applyQuaternion(joint.turn).add(joint.position);
  }
}
