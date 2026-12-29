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
  spanSquared: number;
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
      radius: radius * scale, start: new THREE.Vector3(), span: new THREE.Vector3(), spanSquared: 0,
    }));
  }

  update(): void {
    for (const capsule of this.capsules) {
      const { from, to, fromOffset, toOffset, start, span } = capsule;
      start.copy(fromOffset).applyMatrix4(from.matrixWorld);
      span.copy(toOffset).applyMatrix4(to.matrixWorld).sub(start);
      capsule.spanSquared = span.lengthSq();
    }
  }

  /** separacion de cada capsula: si el peinado ya apoya mas cerca, esa es la distancia que vale. */
  clearances(head: THREE.Vector3, tail: THREE.Vector3): readonly number[] {
    return this.capsules.map((capsule) => Math.min(capsule.radius,
      ...SAMPLES.map((along) => this.escape(capsule, this.point.copy(head).lerp(tail, along)) * 0.98)));
  }

  /**
   * corre la punta hasta que ninguna parte del eslabon quede adentro; solo quita la velocidad que entra.
   * es lo que mas se ejecuta del juego: opera con numeros sueltos y sin funciones internas para no generar basura.
   */
  expel(head: THREE.Vector3, tail: THREE.Vector3, velocity: THREE.Vector3, clearance: readonly number[]): void {
    for (let i = 0; i < this.capsules.length; i++) {
      const { start, span, spanSquared } = this.capsules[i];
      const gap = clearance[i];
      for (let s = 0; s < SAMPLES.length; s++) {
        const along = SAMPLES[s];
        const x = head.x + (tail.x - head.x) * along - start.x;
        const y = head.y + (tail.y - head.y) * along - start.y;
        const z = head.z + (tail.z - head.z) * along - start.z;
        const reach = spanSquared > 0 ? Math.min(1, Math.max(0, (x * span.x + y * span.y + z * span.z) / spanSquared)) : 0;
        const awayX = x - span.x * reach;
        const awayY = y - span.y * reach;
        const awayZ = z - span.z * reach;
        const squared = awayX * awayX + awayY * awayY + awayZ * awayZ;
        // la raiz se calcula solo si hay contacto, que es el caso raro.
        if (squared >= gap * gap || squared === 0) continue;
        const distance = Math.sqrt(squared);
        const push = (gap - distance) / (along * distance);
        tail.x += awayX * push;
        tail.y += awayY * push;
        tail.z += awayZ * push;
        const inward = velocity.x * awayX + velocity.y * awayY + velocity.z * awayZ;
        if (inward >= 0) continue;
        velocity.x -= (awayX * inward) / squared;
        velocity.y -= (awayY * inward) / squared;
        velocity.z -= (awayZ * inward) / squared;
      }
    }
  }

  /** distancia al eje de la capsula; deja en away el camino de salida. */
  private escape({ start, span, spanSquared: size }: Capsule, point: THREE.Vector3): number {
    this.away.copy(point).sub(start);
    const along = size > 0 ? THREE.MathUtils.clamp(this.away.dot(span) / size, 0, 1) : 0;
    return this.away.addScaledVector(span, -along).length();
  }
}
