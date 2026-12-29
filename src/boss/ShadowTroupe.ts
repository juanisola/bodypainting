import * as THREE from 'three';
import { CharacterModel } from '../character/CharacterModel';
import { cloneCharacter, type CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { damp } from '../core/math';
import type { EnemyShots } from '../entities/EnemyShots';
import type { ArenaSpec } from '../level/levelData';
import type { ShadowBoss } from './ShadowBoss';

const YAW = 0.98;
/** algo mas alta que la protagonista: impone y se distingue en pantallas chicas. */
const SCALE = 1.14;
const ECHO_LIFE = 2.5;
/** segundos que espera cada reflejo antes de atacar: nunca los dos a la vez. */
const ECHO_DELAYS = [0.85, 1.75] as const;

/** reflejo que aparece en un extremo, lanza una media luna y se deshace. */
interface Echo {
  readonly model: CharacterModel;
  readonly motion: ReturnType<typeof createMotion>;
  readonly x: number;
  readonly facing: 1 | -1;
  readonly delay: number;
  age: number;
  fired: boolean;
}

/** cuerpos visibles de la jefa y de sus dos reflejos, las tres siluetas del ventanal. */
export class ShadowTroupe {
  readonly group = new THREE.Group();
  private readonly body: CharacterModel;
  private readonly motion = createMotion();
  private readonly echoes: readonly Echo[];
  private yaw = -YAW;
  private seenCalls = 0;

  constructor(assets: CharacterAssets, private readonly boss: ShadowBoss, private readonly arena: ArenaSpec) {
    this.body = new CharacterModel(assets, 'shadow');
    this.echoes = ECHO_DELAYS.map((delay, index) => ({
      model: new CharacterModel(cloneCharacter(assets), 'shadow'),
      motion: createMotion(),
      x: index === 0 ? arena.left + 1 : arena.right - 1,
      facing: index === 0 ? 1 : -1,
      delay, age: Infinity, fired: true,
    }));
    this.group.add(this.body.group, ...this.echoes.map(({ model }) => model.group));
    for (const actor of this.group.children) actor.scale.setScalar(SCALE);
    this.reset();
  }

  reset(): void {
    this.seenCalls = this.boss.echoCalls;
    this.body.group.visible = false;
    for (const echo of this.echoes) {
      echo.age = Infinity;
      echo.model.group.visible = false;
    }
  }

  update(delta: number, time: number, shots: EnemyShots): void {
    this.updateBody(delta, time);
    if (this.boss.echoCalls !== this.seenCalls) {
      this.seenCalls = this.boss.echoCalls;
      for (const echo of this.echoes) Object.assign(echo, { age: 0, fired: false });
    }
    for (const echo of this.echoes) this.updateEcho(echo, delta, time, shots);
  }

  private updateBody(delta: number, time: number): void {
    const { boss, body, motion } = this;
    body.group.visible = boss.presence > 0;
    if (!body.group.visible) return;
    boss.describe(motion);
    this.yaw = damp(this.yaw, boss.facing * YAW, 12, delta);
    body.group.rotation.y = this.yaw;
    body.group.position.set(boss.x, boss.y, 0);
    body.fade = boss.presence;
    body.update(motion, false, delta, time, boss.hitFlash);
  }

  private updateEcho(echo: Echo, delta: number, time: number, shots: EnemyShots): void {
    const { model, motion } = echo;
    echo.age += delta;
    model.group.visible = echo.age < ECHO_LIFE && !this.boss.isDefeated;
    if (!model.group.visible) return;
    motion.charge = echo.fired ? 0 : Math.min(1, echo.age / echo.delay);
    motion.recoil = echo.fired ? Math.max(0, 1 - (echo.age - echo.delay) * 2.4) : 0;
    if (!echo.fired && echo.age >= echo.delay) {
      echo.fired = true;
      shots.fire('blade', echo.x + echo.facing * 0.6, this.arena.floor + 1.15, echo.facing);
    }
    model.group.position.set(echo.x, this.arena.floor, 0);
    model.group.rotation.y = echo.facing * YAW;
    model.fade = Math.min(1, echo.age * 2.5, (ECHO_LIFE - echo.age) * 2.5) * 0.85;
    model.update(motion, false, delta, time, 0);
  }
}
