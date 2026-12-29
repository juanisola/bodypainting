import * as THREE from 'three';
import { clamp, damp, randomRange } from '../../core/math';
import type { MotionState } from '../motionState';

type Gesture = 'blink' | 'smile' | 'brow';
const GESTURES: readonly Gesture[] = ['blink', 'smile', 'brow'];

const BLINK_CLOSE = 0.075;
const BLINK_OPEN = 0.15;
/** giro comodo del ojo; mas alla de eso gira la cabeza. */
const MAX_YAW = 0.36;
const MAX_PITCH = 0.2;

/**
 * vida del rostro: parpados, mirada y gesto.
 * los ojos llegan antes que la cabeza, y mientras ella gira se quedan en lo que miraban.
 */
export class FaceMotion {
  /** direccion de los ojos dentro de la cabeza, en radianes: costado y alto. */
  readonly gaze = new THREE.Vector2();
  private readonly target = new THREE.Vector2();
  private readonly wander = new THREE.Vector2();
  private readonly look = new THREE.Vector3();
  private readonly headTurn = new THREE.Quaternion();
  private readonly values: Record<Gesture, number> = { blink: 0, smile: 0, brow: 0 };
  private readonly slots: readonly { influences: number[]; index: number; gesture: Gesture }[];
  private blinkClock = 1;
  private nextBlink = 1.5;
  private nextGlance = 0.8;

  constructor(root: THREE.Object3D, private readonly head: THREE.Object3D) {
    const slots: { influences: number[]; index: number; gesture: Gesture }[] = [];
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.morphTargetDictionary || !object.morphTargetInfluences) return;
      for (const gesture of GESTURES) {
        const index = object.morphTargetDictionary[gesture];
        if (index !== undefined) slots.push({ influences: object.morphTargetInfluences, index, gesture });
      }
    });
    this.slots = slots;
  }

  update(state: MotionState, delta: number): void {
    if (this.slots.length === 0) return;
    this.glance(state, delta);
    const { values } = this;
    const dancing = state.danceTime >= 0;
    const effort = Math.max(state.recoil, state.charge * 0.6);
    values.blink = Math.max(this.blink(delta), state.hurt ? 0.85 : effort * 0.22);
    // la sonrisa del baile va y viene: un gesto fijo se lee como mascara.
    const mood = dancing ? 0.36 + 0.16 * Math.sin(state.danceTime * 1.3) : state.presenting ? 0.2 : 0;
    values.smile = damp(values.smile, state.hurt ? 0 : mood, 3.2, delta);
    values.brow = damp(values.brow, dancing ? 0.25 + 0.3 * Math.max(0, Math.sin(state.danceTime * 2.1)) : effort * -0.35, 6, delta);
    for (const { influences, index, gesture } of this.slots) influences[index] = values[gesture];
  }

  /** cierra rapido y abre mas lento, con un parpadeo doble de vez en cuando. */
  private blink(delta: number): number {
    this.nextBlink -= delta;
    this.blinkClock += delta;
    if (this.nextBlink <= 0) {
      this.blinkClock = 0;
      this.nextBlink = Math.random() < 0.18 ? 0.32 : randomRange(2.2, 5.4);
    }
    if (this.blinkClock < BLINK_CLOSE) return this.blinkClock / BLINK_CLOSE;
    const open = clamp((this.blinkClock - BLINK_CLOSE) / BLINK_OPEN, 0, 1);
    return (1 - open) ** 2;
  }

  private glance(state: MotionState, delta: number): void {
    this.nextGlance -= delta;
    if (this.nextGlance <= 0) {
      this.nextGlance = randomRange(0.7, 2.6);
      this.wander.set(randomRange(-1, 1) * 0.09, randomRange(-1, 1) * 0.04);
      // un cambio grande de mirada casi siempre viene con un parpadeo.
      if (Math.abs(this.wander.x) > 0.07 && this.nextBlink < 1.4) this.nextBlink = 0;
    }
    this.target.copy(this.wander);
    if (state.presenting || state.danceTime >= 0) this.faceCamera();
    const { x, y } = this.target;
    // el salto del ojo dura centesimas; una transicion lenta lo hace ver dormido.
    this.gaze.x = damp(this.gaze.x, clamp(x, -MAX_YAW, MAX_YAW), 32, delta);
    this.gaze.y = damp(this.gaze.y, clamp(y, -MAX_PITCH, MAX_PITCH), 32, delta);
  }

  /** la camara siempre esta del lado del publico, hacia +z del mundo. */
  private faceCamera(): void {
    this.look.set(0, 0, 1).applyQuaternion(this.head.getWorldQuaternion(this.headTurn).invert());
    if (this.look.z < 0.25) return;
    this.target.multiplyScalar(0.35);
    this.target.x += Math.atan2(this.look.x, this.look.z);
    this.target.y += Math.asin(clamp(this.look.y, -1, 1));
  }
}
