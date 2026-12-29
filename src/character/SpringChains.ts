import * as THREE from 'three';
import { CHAINS, COLLIDERS, findBone, type BoneMap, type ChainSpec } from './skeletonSpec';

const STEP = 1 / 60;
const MAX_STEPS = 3;
/** un salto mayor en un cuadro es una reaparicion y no debe sacudir el pelo. */
const TELEPORT_DISTANCE = 1.2;
const AIR_DRAG = 0.13;
/** parte de la velocidad del cuerpo que acompana a lo que cuelga. */
const CARRY = 0.92;
const MAX_WIND = 1.5;
/** velocidad maxima respecto del cuerpo: al frenar, lo que cuelga acompana sin salir despedido. */
const MAX_SWING = 1.7;
/** cuanto puede adelantarse a la cara o a las piernas, como fraccion de su largo. */
const MAX_FRONT = 0.34;
/** cuanto puede levantarse sobre la horizontal al caer: mas arriba el resorte ya no sabria volver. */
const MAX_RISE = 0.18;
const UP = new THREE.Vector3(0, 1, 0);

interface Link {
  readonly bone: THREE.Object3D;
  readonly spec: ChainSpec;
  readonly axis: THREE.Vector3;
  readonly length: number;
  readonly tail: THREE.Vector3;
  readonly velocity: THREE.Vector3;
}

interface Collider {
  readonly bone: THREE.Object3D;
  readonly offset: THREE.Vector3;
  readonly radius: number;
  readonly center: THREE.Vector3;
}

/**
 * huesos con resorte: cada punta conserva su inercia en el mundo y el hueso gira para seguirla,
 * por eso el pelo reacciona solo a giros, saltos y frenadas sin animarlo a mano.
 */
export class SpringChains {
  private readonly links: Link[];
  private readonly colliders: Collider[];
  private readonly head = new THREE.Vector3();
  private readonly rest = new THREE.Vector3();
  private readonly push = new THREE.Vector3();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly anchor = new THREE.Vector3();
  private readonly lastAnchor = new THREE.Vector3(Infinity, 0, 0);
  private readonly wind = new THREE.Vector3();
  private readonly carry = new THREE.Vector3();
  private readonly front = new THREE.Vector3();
  private pending = 0;

  constructor(private readonly root: THREE.Object3D, bones: BoneMap) {
    const { scale } = root;
    this.links = CHAINS.flatMap((spec) => spec.bones.map((name, index) => {
      const next = spec.bones[index + 1];
      const offset = next ? findBone(root, next).position.clone() : new THREE.Vector3(...spec.tip);
      return {
        bone: findBone(root, name), spec, axis: offset.clone().normalize(), length: offset.length() * scale.y,
        tail: new THREE.Vector3(), velocity: new THREE.Vector3(),
      };
    }));
    this.colliders = COLLIDERS.map(({ bone, offset, radius }) => ({
      bone: bones[bone], offset: new THREE.Vector3(...offset), radius: radius * scale.y, center: new THREE.Vector3(),
    }));
  }

  /** gust empuja en el mundo; sirve para la tormenta y para la onda de los parlantes. */
  update(delta: number, time: number, gust: number): void {
    this.root.updateWorldMatrix(true, true);
    this.anchor.setFromMatrixPosition(this.colliders[0].bone.matrixWorld);
    if (this.anchor.distanceTo(this.lastAnchor) > TELEPORT_DISTANCE) {
      this.settle();
      this.lastAnchor.copy(this.anchor);
    }
    for (const collider of this.colliders) collider.center.copy(collider.offset).applyMatrix4(collider.bone.matrixWorld);
    // el aire frena lo que cuelga: al correr, el pelo vuela hacia atras.
    this.carry.copy(this.anchor).sub(this.lastAnchor).multiplyScalar(CARRY / Math.max(delta, 1e-3));
    this.wind.copy(this.lastAnchor).sub(this.anchor).multiplyScalar(AIR_DRAG / Math.max(delta, 1e-3)).clampLength(0, MAX_WIND);
    this.lastAnchor.copy(this.anchor);
    this.front.setFromMatrixColumn(this.colliders[0].bone.matrixWorld, 2).setY(0).normalize();
    this.wind.x += gust;
    this.wind.addScalar(Math.sin(time * 1.7) * 0.35 + Math.sin(time * 4.1) * 0.2);
    // el paso fijo evita que la rigidez dependa de los cuadros por segundo.
    this.pending = Math.min(this.pending + delta, STEP * MAX_STEPS);
    const steps = Math.floor(this.pending / STEP);
    this.pending -= steps * STEP;
    for (const link of this.links) this.follow(link, steps, time);
  }

  /** coloca las puntas en reposo, sin velocidad. */
  private settle(): void {
    for (const link of this.links) {
      link.bone.quaternion.identity();
      link.bone.updateWorldMatrix(false, false);
      link.tail.copy(link.axis).multiplyScalar(link.length / this.root.scale.y).applyMatrix4(link.bone.matrixWorld);
      link.velocity.set(0, 0, 0);
    }
  }

  private follow(link: Link, steps: number, time: number): void {
    const { bone, spec, tail, velocity, length } = link;
    const parent = bone.parent!;
    parent.matrixWorld.decompose(this.push, this.parentTurn, this.rest);
    this.head.copy(bone.position).applyMatrix4(parent.matrixWorld);
    this.rest.copy(link.axis).applyQuaternion(this.parentTurn).multiplyScalar(length).add(this.head);
    const flutter = 1 + Math.sin(time * 6 + this.head.y * 9) * 0.5;
    for (let i = 0; i < steps; i++) {
      this.push.copy(this.rest).sub(tail).multiplyScalar(spec.stiffness);
      this.push.addScaledVector(UP, -spec.gravity * length).addScaledVector(this.wind, flutter * length * 4);
      velocity.addScaledVector(this.push, STEP);
      // el freno es casi todo respecto del cuerpo: si fuera del mundo, correr estiraria el pelo.
      velocity.sub(this.carry).multiplyScalar(Math.exp(-spec.drag * STEP)).clampLength(0, MAX_SWING).add(this.carry);
      tail.addScaledVector(velocity, STEP);
      this.constrain(link);
    }
    if (steps === 0) this.constrain(link);
    this.push.copy(tail).sub(this.head).applyQuaternion(this.parentTurn.invert()).normalize();
    bone.quaternion.copy(this.turn.setFromUnitVectors(link.axis, this.push));
    bone.updateWorldMatrix(false, false);
  }

  /** mantiene el largo del eslabon y lo saca del cuerpo. */
  private constrain({ tail, velocity, length, spec: { rise = MAX_RISE, front = MAX_FRONT } }: Link): void {
    for (const { center, radius } of this.colliders) {
      this.push.copy(tail).sub(center);
      const distance = this.push.length();
      if (distance >= radius || distance === 0) continue;
      this.push.divideScalar(distance);
      tail.addScaledVector(this.push, radius - distance);
      velocity.addScaledVector(this.push, Math.max(0, -velocity.dot(this.push)));
    }
    this.push.copy(tail).sub(this.head);
    const ahead = this.push.dot(this.front) - length * front;
    if (ahead > 0) {
      this.push.addScaledVector(this.front, -ahead);
      velocity.addScaledVector(this.front, -Math.max(0, velocity.dot(this.front)) * 0.5);
    }
    if (this.push.y > length * rise) {
      this.push.y = length * rise;
      velocity.y = Math.min(velocity.y, this.carry.y);
    }
    this.push.setLength(length);
    tail.copy(this.head).add(this.push);
  }
}
