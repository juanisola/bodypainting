import * as THREE from 'three';
import { COLLIDERS, type BoneMap } from './skeletonSpec';

interface Capsule {
  readonly from: THREE.Object3D;
  readonly to: THREE.Object3D;
  readonly fromOffset: THREE.Vector3;
  readonly toOffset: THREE.Vector3;
  readonly radius: number;
  readonly hair: number;
  readonly start: THREE.Vector3;
  readonly span: THREE.Vector3;
  spanSquared: number;
}

/** puntos del eslabon que se prueban: solo con la punta, el medio de un mechon largo cruzaria el cuello. */
const SAMPLES = [0.5, 1] as const;
/** metros que se suman hacia el lado de la caida en los choques hondos: cerca del eje la salida seria azarosa. */
const LEAD = 0.04;

/** cuerpo simplificado en capsulas para que el pelo y la falda no lo atraviesen. */
export class BodyColliders {
  private readonly capsules: readonly Capsule[];
  private readonly point = new THREE.Vector3();
  private readonly away = new THREE.Vector3();

  constructor(bones: BoneMap, scale: number) {
    this.capsules = COLLIDERS.map(({ from, to = from, fromOffset, toOffset = fromOffset, radius, hair = radius }) => ({
      from: bones[from], to: bones[to], fromOffset: new THREE.Vector3(...fromOffset), toOffset: new THREE.Vector3(...toOffset),
      radius: radius * scale, hair: hair * scale, start: new THREE.Vector3(), span: new THREE.Vector3(), spanSquared: 0,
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
  clearances(head: THREE.Vector3, tail: THREE.Vector3, isHair: boolean): readonly number[] {
    return this.capsules.map((capsule) => Math.min(isHair ? capsule.hair : capsule.radius,
      ...SAMPLES.map((along) => this.escape(capsule, this.point.copy(head).lerp(tail, along)) * 0.98)));
  }

  /**
   * corre la punta hasta que ninguna parte del eslabon quede adentro; solo quita la velocidad que entra.
   * front y side dicen por donde cae la cadena: si el hombro ya la paso de largo, sale por su lado y no por el contrario.
   * give es la parte del choque que se resuelve en este paso; devuelve si hubo contacto.
   * es lo que mas se ejecuta del juego: opera con numeros sueltos y sin funciones internas para no generar basura.
   */
  expel(head: THREE.Vector3, tail: THREE.Vector3, velocity: THREE.Vector3, clearance: readonly number[], front: THREE.Vector3, side: number, give: number): boolean {
    let touched = false;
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
        touched = true;
        const distance = Math.sqrt(squared);
        // la salida se refleja en el plano del hombro: en el borde coincide con la directa y por eso no salta.
        const wrong = Math.min(0, (awayX * front.x + awayZ * front.z) * side) * side * 2;
        const lead = LEAD * (1 - distance / gap) * side - wrong;
        let outX = awayX + front.x * lead;
        let outY = awayY;
        let outZ = awayZ + front.z * lead;
        const size = Math.sqrt(outX * outX + outY * outY + outZ * outZ) || 1;
        outX /= size;
        outY /= size;
        outZ /= size;
        const push = give / along;
        tail.x += (outX * gap - awayX) * push;
        tail.y += (outY * gap - awayY) * push;
        tail.z += (outZ * gap - awayZ) * push;
        const inward = velocity.x * outX + velocity.y * outY + velocity.z * outZ;
        if (inward >= 0) continue;
        velocity.x -= outX * inward;
        velocity.y -= outY * inward;
        velocity.z -= outZ * inward;
      }
    }
    return touched;
  }

  /** distancia al eje de la capsula; deja en away el camino de salida. */
  private escape({ start, span, spanSquared: size }: Capsule, point: THREE.Vector3): number {
    this.away.copy(point).sub(start);
    const along = size > 0 ? THREE.MathUtils.clamp(this.away.dot(span) / size, 0, 1) : 0;
    return this.away.addScaledVector(span, -along).length();
  }
}
