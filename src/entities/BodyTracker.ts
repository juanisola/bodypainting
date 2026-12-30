import type * as THREE from 'three';
import type { MotionState } from '../character/motionState';
import { damp } from '../core/math';

/** mas rapido que esto no es movimiento sino una reaparicion. */
const MAX_DRIFT = 14;

/** ubica y gira el modelo, y mide ese movimiento visto desde el cuerpo para que los pies lo acompanen. */
export class BodyTracker {
  constructor(private readonly group: THREE.Object3D, private readonly motion: MotionState, private yaw: number) {}

  turn(target: number, rate: number, delta: number): void {
    const before = this.yaw;
    this.yaw = damp(before, target, rate, delta);
    this.motion.spin = (this.yaw - before) / Math.max(delta, 1e-3);
    this.group.rotation.y = this.yaw;
  }

  move(x: number, y: number, z: number, delta: number): void {
    const { position } = this.group;
    const inverse = 1 / Math.max(delta, 1e-3);
    const speedX = (x - position.x) * inverse;
    const speedZ = (z - position.z) * inverse;
    const jumped = Math.hypot(speedX, speedZ) > MAX_DRIFT;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    this.motion.driftX = jumped ? 0 : speedX * cos - speedZ * sin;
    this.motion.driftZ = jumped ? 0 : speedX * sin + speedZ * cos;
    position.set(x, y, z);
  }
}
