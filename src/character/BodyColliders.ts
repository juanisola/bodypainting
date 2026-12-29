import * as THREE from 'three';
import { COLLIDERS, type BoneMap } from './skeletonSpec';

interface Capsule {
  readonly from: THREE.Object3D;
  readonly to: THREE.Object3D;
  readonly fromOffset: THREE.Vector3;
  readonly toOffset: THREE.Vector3;
  readonly radius: number;
  readonly start: THREE.Vector3;
  readonly span: THREE.Vector3;
}

/** puntos del eslabon que se prueban: solo con la punta, el medio de un mechon largo cruzaria el cuello. */
const SAMPLES = [0.5, 1] as const;

/** cuerpo simplificado en capsulas para que el pelo y la falda no lo atraviesen. */
export class BodyColliders {
  private readonly capsules: readonly Capsule[];
  private readonly point = new THREE.Vector3();
  private readonly away = new THREE.Vector3();

  constructor(bones: BoneMap, scale: number) {
    this.capsules = COLLIDERS.map(({ from, to = from, fromOffset, toOffset = fromOffset, radius }) => ({
      from: bones[from], to: bones[to], fromOffset: new THREE.Vector3(...fromOffset), toOffset: new THREE.Vector3(...toOffset),
      radius: radius * scale, start: new THREE.Vector3(), span: new THREE.Vector3(),
    }));
  }

  update(): void {
    for (const { from, to, fromOffset, toOffset, start, span } of this.capsules) {
      start.copy(fromOffset).applyMatrix4(from.matrixWorld);
      span.copy(toOffset).applyMatrix4(to.matrixWorld).sub(start);
    }
  }

  /** separacion de cada capsula: si el peinado ya apoya mas cerca, esa es la distancia que vale. */
  clearances(head: THREE.Vector3, tail: THREE.Vector3): readonly number[] {
    return this.capsules.map((capsule) => Math.min(capsule.radius,
      ...SAMPLES.map((along) => this.escape(capsule, this.point.copy(head).lerp(tail, along)) * 0.98)));
  }

  /** corre la punta hasta que ninguna parte del eslabon quede adentro; solo quita la velocidad que entra. */
  expel(head: THREE.Vector3, tail: THREE.Vector3, velocity: THREE.Vector3, clearance: readonly number[]): void {
    this.capsules.forEach((capsule, index) => {
      for (const along of SAMPLES) {
        const distance = this.escape(capsule, this.point.copy(head).lerp(tail, along));
        const depth = clearance[index] - distance;
        if (depth <= 0 || distance === 0) continue;
        this.away.divideScalar(distance);
        tail.addScaledVector(this.away, depth / along);
        velocity.addScaledVector(this.away, Math.max(0, -velocity.dot(this.away)));
      }
    });
  }

  /** distancia al eje de la capsula; deja en away el camino de salida. */
  private escape({ start, span }: Capsule, point: THREE.Vector3): number {
    this.away.copy(point).sub(start);
    const size = span.lengthSq();
    const along = size > 0 ? THREE.MathUtils.clamp(this.away.dot(span) / size, 0, 1) : 0;
    return this.away.addScaledVector(span, -along).length();
  }
}
