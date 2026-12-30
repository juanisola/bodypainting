import { clamp, lerp, smoothstep } from '../../core/math';
import type { FootSpot, Side } from './PoseWriter';
import type { MotionState } from '../motionState';

/** distancia a la que un pie mal ubicado decide dar un paso. */
const STEP_TRIGGER = 0.05;
/** mas lejos que esto no espera al otro pie. */
const STEP_URGENT = 0.42;
const STEP_TIME = { slow: 0.36, fast: 0.19 } as const;

/** apoyo real de un pie: clavado al piso o en medio de un paso. */
export interface PlantedFoot {
  x: number;
  z: number;
  yaw: number;
  lift: number;
  heel: number;
  stepping: boolean;
  progress: number;
  duration: number;
  height: number;
  fromX: number;
  fromZ: number;
  fromYaw: number;
  fromLift: number;
}

/** sube y baja partiendo del reposo: un seno solo despega el pie de golpe y la rodilla da un tiron. */
const hop = (progress: number): number => Math.sin(progress * Math.PI) ** 2;

const createFoot = (): PlantedFoot => ({
  x: 0, z: 0, yaw: 0, lift: 0, heel: 0, stepping: false, progress: 0, duration: 1, height: 0, fromX: 0, fromZ: 0, fromYaw: 0, fromLift: 0,
});

/**
 * los pies quedan donde pisaron aunque el cuerpo se mueva, y dan un paso cuando la pose los pide lejos.
 * de ahi salen la frenada, los cambios de peso y los pasos del baile sin animarlos a mano.
 */
export class FootPlanter {
  readonly feet: readonly PlantedFoot[] = [createFoot(), createFoot()];

  /** toma los pies tal como venian en la carrera o el salto; desde ahi buscan apoyo. */
  capture(side: Side, x: number, z: number, lift: number): void {
    const foot = this.feet[side];
    foot.x = x;
    foot.z = z;
    foot.yaw = 0;
    foot.lift = Math.max(0, lift);
    foot.stepping = false;
  }

  update(goals: readonly FootSpot[], state: MotionState, delta: number): void {
    const { driftX, driftZ, spin } = state;
    for (const foot of this.feet) this.dragWithGround(foot, driftX * delta, driftZ * delta, spin * delta);
    for (const side of [0, 1] as const) {
      const foot = this.feet[side];
      const goal = goals[side];
      const other = this.feet[1 - side];
      // al caminar el paso se adelanta al cuerpo, igual que una zancada.
      const goalX = goal.x + clamp(driftX * 0.24, -0.34, 0.34);
      const goalZ = goal.z + clamp(driftZ * 0.24, -0.34, 0.34);
      if (!foot.stepping) this.considerStep(foot, goalX, goalZ, goal.yaw, other.stepping);
      if (foot.stepping) this.advanceStep(foot, goalX, goalZ, goal.yaw, delta);
      foot.heel = foot.stepping ? goal.heel + hop(Math.min(1, foot.progress * 1.5)) * 0.42 : goal.heel;
    }
  }

  /** el piso se corre hacia atras cuando el cuerpo avanza. */
  private dragWithGround(foot: PlantedFoot, moveX: number, moveZ: number, turn: number): void {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const x = foot.x - moveX;
    const z = foot.z - moveZ;
    foot.x = x * cos - z * sin;
    foot.z = x * sin + z * cos;
    foot.yaw -= turn;
    const fromX = foot.fromX - moveX;
    const fromZ = foot.fromZ - moveZ;
    foot.fromX = fromX * cos - fromZ * sin;
    foot.fromZ = fromX * sin + fromZ * cos;
  }

  private considerStep(foot: PlantedFoot, x: number, z: number, yaw: number, otherInAir: boolean): void {
    const error = Math.hypot(x - foot.x, z - foot.z) + Math.abs(yaw - foot.yaw) * 0.1;
    if (foot.lift < 0.012 && (error < STEP_TRIGGER || (otherInAir && error < STEP_URGENT))) return;
    foot.stepping = true;
    foot.progress = 0;
    foot.duration = lerp(STEP_TIME.slow, STEP_TIME.fast, clamp(error * 2.4 + foot.lift * 3, 0, 1));
    foot.height = clamp(0.018 + error * 0.2, 0, 0.085);
    foot.fromX = foot.x;
    foot.fromZ = foot.z;
    foot.fromYaw = foot.yaw;
    foot.fromLift = foot.lift;
  }

  private advanceStep(foot: PlantedFoot, x: number, z: number, yaw: number, delta: number): void {
    foot.progress = Math.min(1, foot.progress + delta / foot.duration);
    const travel = smoothstep(0, 1, foot.progress);
    foot.x = lerp(foot.fromX, x, travel);
    foot.z = lerp(foot.fromZ, z, travel);
    foot.yaw = lerp(foot.fromYaw, yaw, travel);
    foot.lift = foot.fromLift * (1 - travel) + hop(foot.progress) * foot.height;
    if (foot.progress < 1) return;
    foot.stepping = false;
    foot.lift = 0;
  }
}
