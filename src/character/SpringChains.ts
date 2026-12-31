import * as THREE from 'three';
import { damp, lerp } from '../core/math';
import { BodyColliders } from './BodyColliders';
import { CHAINS, findBone, type BoneMap, type ChainSpec } from './skeletonSpec';

const STEP = 1 / 60;
const MAX_DELTA = STEP * 3;
/** un salto mayor en un cuadro es una reaparicion y no debe sacudir el pelo. */
const TELEPORT_DISTANCE = 1.2;
const AIR_DRAG = 0.13;
const MAX_WIND = 1.5;
const MAX_SWING = 2.2;
/** lo mas rapido que un tope o un choque puede correr una punta, en metros por segundo. */
const MAX_SHOVE = 1.2;
/** el pelo sale mas rapido: los brazos lo cruzan de golpe y con el otro valor quedaria adentro. */
const HAIR_SHOVE = 1.6;
/** rapidez con que el mechon dibujado alcanza al calculado: borra el tiron de un choque y atrasa el pelo dos cuadros. */
const HAIR_EASE = 28;
/** parte del traslado y del giro del cuerpo que lo colgado acompana sin retraso; el resto es su inercia. */
const FOLLOW_MOVE = 0.94;
const FOLLOW_TURN = 0.7;
/** cuanto manda la forma peinada frente al eslabon anterior: sin ella la curva de uno se suma a la del otro. */
const STYLE = 0.6;
/** rapidez con que el cuerpo saca a un mechon que lo toca: de golpe, el mechon daria un latigazo. */
const PUSH_RATE = 34;
/** el choque y el largo se corrigen entre si; con dos vueltas ya coinciden. */
const PASSES = 2;
/** apertura que gana un eslabon mientras el cuerpo lo empuja, en radianes, y cuanto mas puede adelantarse. */
const EXTRA_SWING = .5;
const EXTRA_FRONT = 0.6;
const CONTACT_RATE = { touch: 18, release: 3 } as const;
const UP = new THREE.Vector3(0, 1, 0);

interface Link {
  readonly bone: THREE.Object3D;
  readonly axis: THREE.Vector3;
  readonly length: number;
  /** coseno de la apertura maxima, suelta y apoyada en el cuerpo. */
  readonly limitCos: number;
  readonly restingCos: number;
  /** cuanto se apoya en el cuerpo: sube al tocarlo y baja de a poco, para que tope y choque no se turnen cuadro a cuadro. */
  contact: number;
  /** distancia minima a cada parte del cuerpo, nunca mayor que la que ya tiene peinado. */
  readonly clearance: readonly number[];
  readonly tail: THREE.Vector3;
  readonly velocity: THREE.Vector3;
}

interface Chain {
  readonly spec: ChainSpec;
  readonly anchor: THREE.Object3D;
  readonly links: readonly Link[];
  readonly place: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}

/**
 * huesos con resorte: cada punta se retrasa respecto del cuerpo y el hueso gira para seguirla,
 * por eso el pelo reacciona solo a giros, saltos y frenadas sin animarlo a mano.
 */
export class SpringChains {
  private readonly chains: readonly Chain[];
  private readonly colliders: BodyColliders;
  private readonly head = new THREE.Vector3();
  private readonly guide = new THREE.Vector3();
  private readonly rest = new THREE.Vector3();
  private readonly push = new THREE.Vector3();
  private readonly place = new THREE.Vector3();
  private readonly shift = new THREE.Vector3();
  private readonly wind = new THREE.Vector3();
  private readonly front = new THREE.Vector3();
  private readonly anchorTurn = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly swing = new THREE.Quaternion();
  private readonly before = new THREE.Vector3();
  private readonly unused = new THREE.Vector3();

  constructor(private readonly root: THREE.Object3D, bones: BoneMap) {
    const { scale } = root;
    this.root.updateWorldMatrix(true, true);
    this.colliders = new BodyColliders(bones, scale.y);
    this.colliders.update();
    this.chains = CHAINS.map((spec) => ({
      spec, anchor: findBone(root, spec.bones[0]).parent!, place: new THREE.Vector3(Infinity, 0, 0), turn: new THREE.Quaternion(),
      links: spec.bones.map((name, index) => {
        const next = spec.bones[index + 1];
        const bone = findBone(root, name);
        const offset = next ? findBone(root, next).position.clone() : new THREE.Vector3(...spec.tip);
        const tail = offset.clone().applyMatrix4(bone.matrixWorld);
        return {
          bone, axis: offset.clone().normalize(), length: offset.length() * scale.y, limitCos: Math.cos(spec.limits[index]), restingCos: Math.cos(spec.limits[index] + EXTRA_SWING), contact: 0,
          clearance: this.colliders.clearances(bone.getWorldPosition(new THREE.Vector3()), tail, spec.side !== undefined), tail, velocity: new THREE.Vector3(),
        };
      }),
    }));
  }

  /** gust empuja en el mundo; sirve para la tormenta y para la onda de los parlantes. */
  update(delta: number, time: number, gust: number): void {
    this.root.updateWorldMatrix(true, true);
    this.colliders.update();
    // el cuadro se reparte en pasos iguales y se usa entero: guardar el resto dejaba cuadros sin avanzar y el pelo temblaba.
    const span = Math.min(delta, MAX_DELTA);
    const steps = Math.max(1, Math.ceil(span / STEP - 0.01));
    for (const chain of this.chains) {
      this.drag(chain, delta, time, gust);
      for (const link of chain.links) this.follow(chain.spec, link, steps, span / steps, time);
    }
  }

  /** lleva las puntas con el cuerpo casi por completo: un giro brusco las retrasa, no las deja en el aire. */
  private drag({ anchor, links, place, turn }: Chain, delta: number, time: number, gust: number): void {
    anchor.matrixWorld.decompose(this.place, this.anchorTurn, this.unused);
    if (this.place.distanceTo(place) > TELEPORT_DISTANCE) {
      place.copy(this.place);
      turn.copy(this.anchorTurn);
      this.settle(links);
    }
    this.shift.copy(this.place).sub(place);
    // el aire frena lo que cuelga: al correr, el pelo vuela hacia atras.
    this.wind.copy(this.shift).multiplyScalar(-AIR_DRAG / Math.max(delta, 1e-3)).clampLength(0, MAX_WIND);
    this.wind.x += gust;
    this.wind.addScalar(Math.sin(time * 1.7) * 0.35 + Math.sin(time * 4.1) * 0.2);
    this.swing.copy(turn).invert().premultiply(this.anchorTurn);
    if (this.swing.w < 0) this.swing.set(-this.swing.x, -this.swing.y, -this.swing.z, -this.swing.w);
    this.parentTurn.identity().slerp(this.swing, FOLLOW_TURN);
    for (const { tail, velocity } of links) {
      tail.sub(place).applyQuaternion(this.parentTurn).add(place).addScaledVector(this.shift, FOLLOW_MOVE);
      velocity.applyQuaternion(this.parentTurn);
    }
    place.copy(this.place);
    turn.copy(this.anchorTurn);
    this.front.set(0, 0, 1).applyQuaternion(this.anchorTurn).setY(0).normalize();
  }

  /** coloca las puntas en reposo, sin velocidad. */
  private settle(links: readonly Link[]): void {
    for (const { bone, tail, velocity, axis, length } of links) {
      bone.quaternion.identity();
      bone.updateWorldMatrix(false, false);
      tail.copy(axis).multiplyScalar(length / this.root.scale.y).applyMatrix4(bone.matrixWorld);
      velocity.set(0, 0, 0);
    }
  }

  private follow(spec: ChainSpec, link: Link, steps: number, step: number, time: number): void {
    const { bone, tail, velocity, length, axis } = link;
    const parent = bone.parent!;
    parent.matrixWorld.decompose(this.unused, this.parentTurn, this.push);
    this.head.copy(bone.position).applyMatrix4(parent.matrixWorld);
    this.guide.copy(axis).applyQuaternion(this.anchorTurn);
    this.rest.copy(axis).applyQuaternion(this.parentTurn).lerp(this.guide, STYLE).setLength(length).add(this.head);
    const calm = Math.exp(-spec.drag * step);
    const give = 1 - Math.exp(-PUSH_RATE * step);
    const isHair = spec.side !== undefined;
    const shove = (isHair ? HAIR_SHOVE : MAX_SHOVE) * step;
    const flutter = 1 + Math.sin(time * 6 + this.head.y * 9) * 0.5;
    for (let i = 0; i < steps; i++) {
      this.push.copy(this.rest).sub(tail).multiplyScalar(spec.stiffness);
      this.push.addScaledVector(UP, -spec.gravity * length).addScaledVector(this.wind, flutter * length * 4);
      velocity.addScaledVector(this.push, step).multiplyScalar(calm).clampLength(0, MAX_SWING);
      tail.addScaledVector(velocity, step);
      this.before.copy(tail);
      this.constrain(link, spec, step, give);
      tail.sub(this.before).clampLength(0, shove).add(this.before);
    }
    this.push.copy(tail).sub(this.head).applyQuaternion(this.parentTurn.invert()).normalize();
    this.swing.setFromUnitVectors(axis, this.push);
    bone.quaternion.slerp(this.swing, isHair ? 1 - Math.exp(-HAIR_EASE * step * steps) : 1);
    bone.updateWorldMatrix(false, false);
  }

  /**
   * conserva el largo, no deja que el eslabon se abra mas de lo que cubre el craneo y recien despues lo saca del cuerpo:
   * el choque manda, porque un mechon abierto de mas no se nota y uno metido en el hombro si.
   */
  private constrain(link: Link, { front, side }: ChainSpec, step: number, give: number): void {
    const { tail, velocity, length, clearance, contact } = link;
    this.push.copy(tail).sub(this.head);
    if (front !== undefined) {
      const ahead = this.push.dot(this.front) - length * (front + EXTRA_FRONT * contact);
      if (ahead > 0) {
        this.push.addScaledVector(this.front, -ahead);
        velocity.addScaledVector(this.front, -Math.max(0, velocity.dot(this.front)) * 0.5);
      }
    }
    this.push.normalize();
    const along = this.push.dot(this.guide);
    const limit = lerp(link.limitCos, link.restingCos, contact);
    if (along < limit) {
      this.push.addScaledVector(this.guide, -along).setLength(Math.sqrt(1 - limit * limit)).addScaledVector(this.guide, limit);
      velocity.multiplyScalar(0.6);
    }
    tail.copy(this.head).addScaledVector(this.push, length);
    let touching = false;
    for (let pass = 0; pass < PASSES; pass++) {
      if (!this.colliders.expel(this.head, tail, velocity, clearance, this.front, side ?? 0, give)) break;
      touching = true;
      tail.sub(this.head).setLength(length).add(this.head);
    }
    link.contact = damp(contact, Number(touching), touching ? CONTACT_RATE.touch : CONTACT_RATE.release, step);
  }
}
