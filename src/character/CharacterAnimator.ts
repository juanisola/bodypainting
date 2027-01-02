import { PLAYER } from '../config/gameConfig';
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { HelperBones } from './HelperBones';
import { MotionClip } from './MotionClip';
import { airPose, hurtPose, transformPose } from './motion/actionPoses';
import { ArmGuard } from './motion/ArmGuard';
import { AttackMotion } from './motion/AttackMotion';
import { BodyInertia } from './motion/BodyInertia';
import { CombatMotion } from './motion/CombatMotion';
import { DanceMotion } from './motion/DanceMotion';
import { FaceMotion } from './motion/FaceMotion';
import { FingerMotion } from './motion/FingerMotion';
import { FootPlanter } from './motion/FootPlanter';
import { PoseWriter } from './motion/PoseWriter';
import { Skeleton } from './motion/Skeleton';
import { Ease, TurnSpring } from './motion/springs';
import { TorsoMotion } from './motion/TorsoMotion';
import { WristMotion } from './motion/WristMotion';
import { StanceMotion } from './motion/StanceMotion';
import type { MotionState } from './motionState';
import { SpringChains } from './SpringChains';
import { BONE_NAMES, boneIndex, collectBones, type BoneMap, type BoneName } from './skeletonSpec';

/** metros que avanza un ciclo completo de cada marcha. */
const STRIDE = { walk: 1.7, run: 3.18 } as const;
/** punta y talon respecto del tobillo, para apoyar el zapato y no el hueso. */
const TOE = 0.1;
const HEEL = -0.06;
const SPEED_STANDING = 0.16;

/** masa de cada parte: cuanto mas lejos de la pelvis, mas tarde llega y mas se pasa. */
const FOLLOW: Partial<Record<BoneName, readonly [frequency: number, damping: number]>> = {
  chest: [19, 0.85], neck: [15, 0.85], head: [12, 0.8],
  upperArmL: [12.5, 0.72], foreArmL: [11, 0.66], handL: [10, 0.6],
  upperArmR: [11.5, 0.72], foreArmR: [10.2, 0.66], handR: [9.4, 0.6],
};
const TORSO = ['chest', 'neck', 'head'] as const;
const ARMS = ['upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR'] as const;

/** capa de cuerpo completo que entra y sale con su propia rapidez. */
interface Layer {
  readonly ease: Ease;
  weight: number;
  readonly enter: number;
  readonly leave: number;
}

const createLayer = (enter: number, leave: number): Layer => ({ ease: new Ease(), weight: 0, enter, leave });

/**
 * arma la pose en orden fisico: intencion, peso, apoyo de los pies, brazos y recien despues lo que cuelga.
 * la carrera y el paso son captura de movimiento; el resto parte de donde estan los pies.
 */
export class CharacterAnimator {
  private readonly pose = new PoseWriter();
  private readonly bones: BoneMap;
  private readonly skeleton: Skeleton;
  private readonly chains: SpringChains;
  private readonly clips: Readonly<Record<'idle' | 'walk' | 'run', MotionClip>>;
  private readonly planter = new FootPlanter();
  private readonly stance = new StanceMotion();
  private readonly attack = new AttackMotion();
  private readonly combat = new CombatMotion();
  private readonly dance: DanceMotion;
  private readonly fingers: FingerMotion;
  private readonly wrists = new WristMotion();
  private readonly face: FaceMotion;
  private readonly guard: ArmGuard;
  private readonly torso = new TorsoMotion();
  private readonly inertia = new BodyInertia();
  private readonly follow = BONE_NAMES.map(() => new TurnSpring());
  private readonly layers = {
    air: createLayer(28, 17), dance: createLayer(11, 9), transform: createLayer(14, 7), hurt: createLayer(44, 13),
  };
  private readonly shoulders: readonly { bone: THREE.Object3D; rest: THREE.Vector3 }[];
  private readonly ankle = new THREE.Vector3();
  private readonly footTurn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly scratch = new THREE.Quaternion();
  private stride = 0;
  private gait = 0;
  /** uno con los pies clavados al piso, cero con las piernas de la captura o del salto. */
  private planted = 1;
  private readonly plant = new Ease();
  private standHeight = 0;

  constructor(root: THREE.Object3D, clips: readonly THREE.AnimationClip[], private readonly helpers: HelperBones) {
    const clip = (name: string, loops = true): MotionClip => {
      const found = clips.find((candidate) => candidate.name === name);
      if (!found) throw new Error(`falta la animacion ${name}`);
      return new MotionClip(found, loops);
    };
    this.clips = { idle: clip('idle'), walk: clip('walk'), run: clip('run') };
    this.dance = new DanceMotion(clip('dance', false));
    this.bones = collectBones(root);
    this.skeleton = new Skeleton(this.bones);
    this.guard = new ArmGuard(this.skeleton);
    this.standHeight = this.skeleton.restHip.y;
    this.shoulders = [this.bones.upperArmL, this.bones.upperArmR].map((bone) => ({ bone, rest: bone.position.clone() }));
    this.fingers = new FingerMotion(root, this.bones, this.wrists.sweeps);
    this.fingers.captures = this.dance.hands;
    this.plant.value = 1;
    this.face = new FaceMotion(root, this.bones.head);
    this.chains = new SpringChains(root, this.bones);
  }

  /** hacia donde miran los ojos, para el material del iris. */
  get gaze(): THREE.Vector2 {
    return this.face.gaze;
  }

  /** peso de la captura del baile, que trae sus pies y no admite que otro los clave. */
  private get captured(): number {
    return this.layers.dance.weight * this.dance.captured;
  }

  /** gust es el viento lateral que mueve pelo y falda. */
  update(state: MotionState, delta: number, time: number, gust: number): void {
    const { pose, skeleton } = this;
    pose.begin();
    const gaitHeight = this.writeGait(state, delta, time);
    this.writeLayers(state, delta, time);
    this.torso.write(pose, state, this.gait * (1 - this.captured) * Number(state.grounded), delta);
    this.inertia.update(state, delta);
    this.inertia.write(pose, 1 - this.planted);
    this.followThrough(TORSO, state, delta);
    this.placeBody(state, gaitHeight, delta);
    skeleton.solveTorso(pose);
    this.placeFeet();
    skeleton.placeHands(pose);
    this.followThrough(ARMS, state, delta);
    this.wrists.write(pose, delta, 1 - this.captured * 0.85);
    this.guard.write(pose, delta);
    this.apply();
    this.writeFingers(state, delta, time);
    this.chains.update(delta, time, gust);
    this.face.update(state, this.dance.accent, delta);
  }

  /** paso y carrera comparten fase, que avanza con la distancia: los pies no patinan al acelerar. */
  private writeGait(state: MotionState, delta: number, time: number): number {
    const { pose, clips, scratch } = this;
    const { speed } = state;
    const running = smoothstep(0.3, 0.72, speed);
    this.stride += (speed * PLAYER.runSpeed * delta) / lerp(STRIDE.walk, STRIDE.run, running);
    const moving = smoothstep(0.03, 0.19, speed);
    // al frenar la marcha se apaga mas lento que la velocidad: las piernas todavia tienen que ceder.
    this.gait = damp(this.gait, moving, moving > this.gait ? 13 : 8, delta);
    pose.weight = 1;
    const still = clips.idle.blendInto(pose.turns, time / clips.idle.duration, 1, scratch);
    if (this.gait < 0.98) this.stance.write(pose, time, delta);
    const walk = clips.walk.blendInto(pose.turns, this.stride, this.gait, scratch);
    const run = clips.run.blendInto(pose.turns, this.stride, this.gait * running, scratch);
    pose.hip.multiplyScalar(1 - this.gait);
    return lerp(still, lerp(walk, run, running), this.gait);
  }

  private writeLayers(state: MotionState, delta: number, time: number): void {
    const { pose, layers, attack } = this;
    const { grounded, hurt, transforming, danceTime } = state;
    if (this.enter(layers.dance, danceTime >= 0, delta)) this.dance.write(pose, danceTime, delta);
    if (this.enter(layers.air, !grounded, delta)) airPose(pose, state.velocityY, time);
    if (this.enter(layers.transform, transforming, delta)) transformPose(pose, time);
    attack.update(state, delta);
    if (attack.weight > 0.004) attack.write(pose, state, time);
    this.combat.update(state, delta);
    this.combat.write(pose, state, time);
    if (this.enter(layers.hurt, hurt, delta)) hurtPose(pose);
  }

  private enter(layer: Layer, active: boolean, delta: number): boolean {
    layer.weight = clamp(layer.ease.update(Number(active), active ? layer.enter : layer.leave, delta), 0, 1);
    this.pose.weight = layer.weight;
    return layer.weight > 0.004;
  }

  /** en carrera o ataque el cuerpo esta tenso y responde antes; en reposo pesa. */
  private followThrough(names: readonly BoneName[], state: MotionState, delta: number): void {
    const tension = 1 + 2.6 * Math.max(this.gait * state.speed, this.attack.weight * 0.9, this.combat.strikeWeight, this.layers.hurt.weight);
    for (const name of names) {
      const index = boneIndex(name);
      const [frequency, damping] = FOLLOW[name]!;
      const spring = this.follow[index];
      spring.update(this.pose.turns[index], frequency * tension, damping, delta);
      // la captura ya trae su propio peso: demorarla la sacaria de ritmo.
      this.pose.turns[index].slerp(spring.value, 1 - this.captured);
    }
  }

  /** ubica la cadera: con los pies en el piso manda el largo de las piernas y en marcha la captura. */
  private placeBody(state: MotionState, gaitHeight: number, delta: number): void {
    const { pose, skeleton, planter } = this;
    const { hips, restHip } = skeleton;
    const standing = state.grounded && state.speed < SPEED_STANDING && !state.hurt && this.captured < 0.5;
    const before = this.planted;
    this.planted = clamp(this.plant.update(Number(standing), standing ? 20 : 32, delta), 0, 1);
    hips.position.copy(restHip).add(pose.hip);
    hips.position.y = state.grounded ? gaitHeight + Math.min(0, pose.hip.y) : damp(this.bones.hips.position.y, restHip.y, 12, delta);
    skeleton.locateAnkles(pose);
    if (state.grounded) hips.position.y = lerp(hips.position.y - this.soleGap(state), this.dance.height, this.captured);
    if (standing && before < 0.02) this.stance.settle(skeleton.ankles[0].position.z > skeleton.ankles[1].position.z ? 1 : -1);
    if (before < 0.05) this.captureFeet(hips.position.y);
    else this.moveFeet(state, delta);
    let ceiling = restHip.y + pose.hip.y;
    planter.feet.forEach((foot, side) => {
      // el pie que sube deja de sostener la cadera de a poco: soltarla de golpe estiraba la otra rodilla.
      const free = foot.stepping ? smoothstep(0, 0.045, foot.lift) * 0.12 : 0;
      ceiling = Math.min(ceiling, free + skeleton.hipCeiling(side as 0 | 1, foot.x, skeleton.restAnkle + foot.lift, foot.z, pose));
    });
    this.standHeight = damp(this.standHeight, ceiling, 20, delta);
    if (this.planted < 0.05) this.standHeight = hips.position.y;
    hips.position.y = lerp(hips.position.y, this.standHeight, this.planted);
  }

  /** diferencia entre el piso y la suela mas baja; al correr se respeta el vuelo entre zancadas. */
  private soleGap(state: MotionState): number {
    const { ankles, restAnkle } = this.skeleton;
    let lowest = Infinity;
    for (const { position, turn } of ankles) {
      for (const z of [TOE, HEEL]) lowest = Math.min(lowest, position.y + this.ankle.set(0, -restAnkle, z).applyQuaternion(turn).y);
    }
    return lowest < 0 ? lowest : lowest * (1 - smoothstep(0.3, 0.72, state.speed));
  }

  private captureFeet(hipHeight: number): void {
    const { ankles, hips, restAnkle } = this.skeleton;
    const settle = hipHeight - hips.position.y;
    for (const side of [0, 1] as const) {
      const { x, y, z } = ankles[side].position;
      this.planter.capture(side, x, z, y + settle - restAnkle);
    }
  }

  /** al frenar un pie se clava adelante y el otro queda atras hasta absorber la inercia. */
  private moveFeet(state: MotionState, delta: number): void {
    const { feet } = this.pose;
    const brace = this.inertia.braking * (1 - this.layers.dance.weight);
    if (brace > 0.02) {
      const lead = this.planter.feet[0].z >= this.planter.feet[1].z ? 0 : 1;
      feet[lead].z += brace * 0.2;
      feet[1 - lead].z -= brace * 0.16;
      feet[1 - lead].heel += brace * 0.3;
    }
    this.planter.update(feet, state, delta);
  }

  private placeFeet(): void {
    if (this.planted < 0.004) return;
    const { skeleton, planter, ankle, footTurn, euler, pose } = this;
    for (const side of [0, 1] as const) {
      const { x, z, yaw, lift, heel } = planter.feet[side];
      // el talon sube girando sobre la punta, que es lo que queda en contacto.
      const rise = skeleton.restAnkle * (Math.cos(heel) - 1) + TOE * Math.sin(heel);
      const advance = skeleton.restAnkle * Math.sin(heel) + TOE * (1 - Math.cos(heel));
      ankle.set(x + Math.sin(yaw) * advance, skeleton.restAnkle + lift + rise, z + Math.cos(yaw) * advance);
      footTurn.setFromEuler(euler.set(heel, yaw, 0));
      skeleton.placeFoot(side, ankle, footTurn, yaw, clamp(this.planted, 0, 1), pose);
    }
  }

  /** los dedos van al final: necesitan saber donde quedo la muneca y que esta haciendo la mano. */
  private writeFingers(state: MotionState, delta: number, time: number): void {
    const { layers, attack, fingers, pose } = this;
    const running = this.gait * smoothstep(0.12, 0.7, state.speed);
    fingers.grips.forEach((grips, side) => {
      grips.run = running;
      grips.air = layers.air.weight * 0.9;
      grips.dance = layers.dance.weight;
      grips.fist = this.captured * this.dance.fist(side as 0 | 1);
      grips.rest = pose.contact(side as 0 | 1);
      this.dance.hands[side].weight = this.captured;
      grips.tense = attack.fingers.tense;
      grips.burst = Math.max(attack.fingers.burst, this.combat.open);
      grips.hurt = layers.hurt.weight;
    });
    fingers.beat = this.dance.beat * Math.PI;
    fingers.accent = this.dance.accent;
    fingers.update(Math.max(running * 0.5, attack.weight, layers.hurt.weight), delta, time);
  }

  private apply(): void {
    const { pose, bones, skeleton } = this;
    BONE_NAMES.forEach((name, index) => bones[name].quaternion.copy(pose.turns[index]));
    bones.hips.position.copy(skeleton.hips.position);
    this.shoulders.forEach(({ bone, rest }, side) => bone.position.copy(rest).add(pose.shoulders[side]));
    this.helpers.update();
  }
}
