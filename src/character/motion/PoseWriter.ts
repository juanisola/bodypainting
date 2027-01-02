import * as THREE from 'three';
import { lerp } from '../../core/math';
import { BONE_NAMES, boneIndex, type BoneName } from '../skeletonSpec';

/** referencia del cuerpo desde la que se mide donde va una mano. */
export type Anchor = 'hips' | 'chest' | 'head';
export type Side = 0 | 1;

/** apoyo deseado de un pie sobre el piso, visto desde el cuerpo. */
export interface FootSpot {
  x: number;
  z: number;
  yaw: number;
  /** talon despegado, en radianes. */
  heel: number;
}

/** destino de una mano; weight cero deja el brazo en su rotacion. */
export interface HandGoal {
  readonly position: THREE.Vector3;
  readonly elbow: THREE.Vector3;
  anchor: Anchor;
  /** segundo destino, para viajar entre dos partes del cuerpo que tambien se mueven. */
  readonly next: THREE.Vector3;
  readonly nextElbow: THREE.Vector3;
  nextAnchor: Anchor;
  travel: number;
  weight: number;
  /** hacia donde apuntan los dedos y mira la palma, vistos desde el ancla; facing cero no orienta la mano. */
  readonly fingers: THREE.Vector3;
  readonly palm: THREE.Vector3;
  facingAnchor: Anchor;
  facing: number;
}

const REST_FEET: readonly Readonly<FootSpot>[] = [
  { x: 0.085, z: 0.02, yaw: 0.16, heel: 0 },
  { x: -0.085, z: -0.02, yaw: -0.16, heel: 0 },
];

/** la mano apoya si su destino cae sobre el cuerpo y no colgando al costado. */
const touches = (anchor: Anchor, { x, y }: THREE.Vector3): number => Number(anchor === 'head' || (Math.abs(x) < 0.18 && y > 0.01));

/** pose en construccion: cada capa escribe encima de la anterior con su propio peso. */
export class PoseWriter {
  readonly turns = BONE_NAMES.map(() => new THREE.Quaternion());
  /** corrimiento de la cadera respecto del centro del cuerpo. */
  readonly hip = new THREE.Vector3();
  /** el esqueleto no tiene claviculas: los hombros se mueven corriendo la raiz del brazo. */
  readonly shoulders: readonly THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3()];
  readonly feet: readonly FootSpot[] = [{ ...REST_FEET[0] }, { ...REST_FEET[1] }];
  readonly hands: readonly HandGoal[] = [0, 1].map(() => ({
    position: new THREE.Vector3(), elbow: new THREE.Vector3(), anchor: 'hips' as Anchor,
    next: new THREE.Vector3(), nextElbow: new THREE.Vector3(), nextAnchor: 'hips' as Anchor, travel: 0, weight: 0,
    fingers: new THREE.Vector3(), palm: new THREE.Vector3(), facingAnchor: 'hips' as Anchor, facing: 0,
  }));
  weight = 1;
  private readonly euler = new THREE.Euler();
  private readonly turnScratch = new THREE.Quaternion();

  begin(): void {
    this.hip.set(0, 0, 0);
    for (const side of [0, 1] as const) {
      this.shoulders[side].set(0, 0, 0);
      Object.assign(this.feet[side], REST_FEET[side]);
      this.hands[side].weight = 0;
    }
  }

  /** gira un hueso hacia la rotacion pedida. */
  turn(bone: BoneName, x: number, y = 0, z = 0): void {
    this.turns[boneIndex(bone)].slerp(this.turnScratch.setFromEuler(this.euler.set(x, y, z)), this.weight);
  }

  /** suma un giro a lo que ya haya, sin pisar la pose de abajo. */
  add(bone: BoneName, x: number, y = 0, z = 0): void {
    const w = this.weight;
    this.turns[boneIndex(bone)].multiply(this.turnScratch.setFromEuler(this.euler.set(x * w, y * w, z * w)));
  }

  shiftHip(x: number, y: number, z: number): void {
    const w = this.weight;
    this.hip.set(lerp(this.hip.x, x, w), lerp(this.hip.y, y, w), lerp(this.hip.z, z, w));
  }

  /** out abre el hombro, up lo sube y front lo adelanta; son metros. */
  shoulder(side: Side, out: number, up: number, front: number): void {
    const target = this.shoulders[side];
    const w = this.weight;
    target.set(lerp(target.x, side === 0 ? out : -out, w), lerp(target.y, up, w), lerp(target.z, front, w));
  }

  foot(side: Side, x: number, z: number, yaw: number, heel = 0): void {
    const target = this.feet[side];
    const w = this.weight;
    target.x = lerp(target.x, x, w);
    target.z = lerp(target.z, z, w);
    target.yaw = lerp(target.yaw, yaw, w);
    target.heel = lerp(target.heel, heel, w);
  }

  /** lleva la mano a un punto medido desde el ancla; el codo apunta hacia la direccion dada. */
  reach(side: Side, anchor: Anchor, position: readonly number[], elbow: readonly number[], amount: number): void {
    const goal = this.hands[side];
    goal.anchor = anchor;
    goal.position.fromArray(position);
    goal.elbow.fromArray(elbow);
    goal.travel = 0;
    goal.weight = amount * this.weight;
    goal.facing = 0;
  }

  /** orienta la mano que ya tiene destino, para que apoye la palma y no clave los dedos. */
  face(side: Side, anchor: Anchor, fingers: readonly number[], palm: readonly number[], amount = 1): void {
    const goal = this.hands[side];
    goal.facingAnchor = anchor;
    goal.fingers.fromArray(fingers);
    goal.palm.fromArray(palm);
    goal.facing = amount;
  }

  /** cuanto toca al cuerpo una mano, entre cero y uno, para que los dedos se apoyen. */
  contact(side: Side): number {
    const { anchor, position, nextAnchor, next, travel, weight } = this.hands[side];
    return weight * lerp(touches(anchor, position), touches(nextAnchor, next), travel);
  }

  /** parte de ese contacto que es sobre la cabeza: entre el pelo los dedos peinan en vez de apoyarse. */
  combing(side: Side): number {
    const { anchor, nextAnchor, travel } = this.hands[side];
    return lerp(Number(anchor === 'head'), Number(nextAnchor === 'head'), travel);
  }

  /** una capa sin manos propias suelta los agarres de las capas de abajo. */
  releaseHands(): void {
    for (const goal of this.hands) goal.weight *= 1 - this.weight;
  }
}
