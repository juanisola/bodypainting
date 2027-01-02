import * as THREE from 'three';
import { lerp } from '../../core/math';
import { boneIndex } from '../skeletonSpec';
import type { PoseWriter } from './PoseWriter';
import type { Skeleton } from './Skeleton';

/** nudillos y yemas, en metros desde la muneca: son los que se clavan aunque la muneca quede afuera. */
const HAND_POINTS = [0, 0.085, 0.16] as const;
/** elipsoide de la cabeza sin pelo, con lugar para el grosor de un dedo; medido sobre la malla en reposo. */
const HEAD = { offset: new THREE.Vector3(0, 0.057, 0.02), radii: new THREE.Vector3(0.094, 0.145, 0.12) } as const;
/** medio ancho y media profundidad del torso, desde el muslo hasta la axila; height cuenta desde la cadera. */
const TORSO = [
  { height: -0.24, wide: 0.2, deep: 0.112 }, { height: -0.04, wide: 0.209, deep: 0.133 },
  { height: 0.18, wide: 0.142, deep: 0.1 }, { height: 0.45, wide: 0.17, deep: 0.135 },
] as const;

/** rapidez con que aparece la correccion; mas lenta dejaria ver la mano adentro del cuerpo. */
const EASE_RATE = 26;

const ARMS = (['L', 'R'] as const).map((side) => ({
  side, upper: boneIndex(`upperArm${side}`), fore: boneIndex(`foreArm${side}`), hand: boneIndex(`hand${side}`),
}));

/**
 * ultimo control de los brazos: si una mano termina dentro de la cabeza o del torso, vuelve a resolver
 * hombro y codo para apoyarla en la superficie. hace falta porque las capturas vienen de otro cuerpo.
 */
export class ArmGuard {
  private readonly shoulder = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly radii = new THREE.Vector3();
  private readonly push = new THREE.Vector3();
  /** correccion aplicada a cada brazo: llega y se va de a poco, porque al salir de la cabeza la mano pegaba un salto. */
  private readonly eased: readonly THREE.Vector3[] = ARMS.map(() => new THREE.Vector3());
  private readonly upper = new THREE.Quaternion();
  private readonly fore = new THREE.Quaternion();
  private readonly hand = new THREE.Quaternion();
  private readonly inverse = new THREE.Quaternion();
  private readonly fingers: readonly THREE.Vector3[];

  constructor(private readonly skeleton: Skeleton) {
    // en reposo todos los huesos miran igual y la mano sigue la linea del antebrazo.
    this.fingers = ARMS.map(({ side }) => skeleton.offsets[`hand${side}`].clone().normalize());
  }

  write(pose: PoseWriter, delta: number): void {
    const { chest, offsets, arms } = this.skeleton;
    const { shoulder, wrist, elbow, upper, fore, hand, push } = this;
    ARMS.forEach((bones, index) => {
      const { turns } = pose;
      shoulder.copy(offsets[`upperArm${bones.side}`]).add(pose.shoulders[index]).applyQuaternion(chest.turn).add(chest.position);
      upper.copy(chest.turn).multiply(turns[bones.upper]);
      fore.copy(upper).multiply(turns[bones.fore]);
      hand.copy(fore).multiply(turns[bones.hand]);
      elbow.copy(offsets[`foreArm${bones.side}`]).applyQuaternion(upper).add(shoulder);
      wrist.copy(offsets[`hand${bones.side}`]).applyQuaternion(fore).add(elbow);
      this.measure(this.fingers[index]);
      const eased = this.eased[index].lerp(push, 1 - Math.exp(-EASE_RATE * delta));
      if (eased.lengthSq() < 1e-7) return;
      wrist.add(eased);
      const arm = arms[index];
      arm.solve(shoulder, wrist, elbow.sub(shoulder), upper);
      // lower conserva el giro propio del antebrazo porque parte de la pose que ya tenia.
      turns[bones.upper].copy(chest.turn).invert().multiply(arm.upper);
      turns[bones.fore].copy(arm.upper).invert().multiply(arm.lower);
      turns[bones.hand].copy(arm.lower).invert().multiply(hand);
    });
  }

  /** suma en push lo que falta correr la mano para que ninguno de sus puntos quede adentro. */
  private measure(fingers: THREE.Vector3): void {
    const { head } = this.skeleton;
    this.push.set(0, 0, 0);
    for (const reach of HAND_POINTS) {
      this.center.copy(HEAD.offset).applyQuaternion(head.turn).add(head.position);
      this.leave(this.locate(fingers, reach).sub(this.center), HEAD.radii, head.turn);
      this.leaveTorso(this.locate(fingers, reach));
    }
  }

  private locate(fingers: THREE.Vector3, reach: number): THREE.Vector3 {
    return this.point.copy(fingers).multiplyScalar(reach).applyQuaternion(this.hand).add(this.wrist).add(this.push);
  }

  /** el torso se corta en rodajas elipticas: ancho en la cadera y fino en la cintura. */
  private leaveTorso(point: THREE.Vector3): void {
    const { chest, hips } = this.skeleton;
    const height = point.y - hips.position.y;
    const next = TORSO.findIndex((slice) => slice.height > height);
    if (next < 1) return;
    const below = TORSO[next - 1];
    const above = TORSO[next];
    const mix = (height - below.height) / (above.height - below.height);
    const share = THREE.MathUtils.clamp(height / (chest.position.y - hips.position.y), 0, 1);
    point.sub(this.center.lerpVectors(hips.position, chest.position, share)).setY(0);
    this.leave(point, this.radii.set(lerp(below.wide, above.wide, mix), 1, lerp(below.deep, above.deep, mix)), hips.turn);
  }

  /** gap es la distancia al centro: si cae dentro del volumen, que gira con turn, empuja hasta el borde. */
  private leave(gap: THREE.Vector3, { x, y, z }: THREE.Vector3, turn: THREE.Quaternion): void {
    gap.applyQuaternion(this.inverse.copy(turn).invert());
    // el cubo en lugar del cuadrado da un corte mas lleno que la elipse, como el de una cadera.
    const depth = Math.cbrt(Math.abs(gap.x / x) ** 3 + Math.abs(gap.y / y) ** 3 + Math.abs(gap.z / z) ** 3);
    if (depth < 1 && depth > 1e-3) this.push.addScaledVector(gap.applyQuaternion(turn), 1 / depth - 1);
  }
}
