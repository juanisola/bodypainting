import * as THREE from 'three';
import { CharacterModel } from '../character/CharacterModel';
import { cloneCharacter, type CharacterAssets } from '../character/characterAssets';
import { PLAYER } from '../config/gameConfig';
import { createMotion } from '../character/motionState';
import { damp } from '../core/math';
import type { EnemyShots } from '../entities/EnemyShots';
import type { ArenaSpec } from '../level/levelData';
import type { ShadowBoss } from './ShadowBoss';

const YAW = 0.98;
/** algo mas alta que la protagonista: impone y se distingue en pantallas chicas. */
const SCALE = 1.14;
/** segundos en los que cada reflejo ataca: tiran los dos a la vez y dejan un golpe para acomodarse. */
const ECHO_VOLLEYS = [1.5, 2.5, 3.5] as const;
const ECHO_LIFE = 4.3;
/** antes de tirar brilla: es el unico aviso. */
const ECHO_CHARGE = 0.8;
/** la aparicion queda detras del plano de juego: asusta, pero no choca. */
const HAUNT = { life: 3.4, z: -2.1 } as const;

/** reflejo que aparece en un extremo, lanza varias medias lunas y se deshace. */
interface Echo {
  readonly model: CharacterModel;
  readonly motion: ReturnType<typeof createMotion>;
  readonly facing: 1 | -1;
  age: number;
  volley: number;
}

/** cuerpos visibles de la jefa y de sus dos reflejos, las tres siluetas del ventanal. */
export class ShadowTroupe {
  readonly group = new THREE.Group();
  private readonly body: CharacterModel;
  private readonly motion = createMotion();
  private readonly echoes: readonly Echo[];
  private yaw = -YAW;
  private boss: ShadowBoss | null = null;
  private arena: ArenaSpec | null = null;
  /** aparicion fuera de la pelea: solo se asoma y mira. */
  private hauntAge = Infinity;
  private hauntDrift = 0;

  constructor(assets: CharacterAssets) {
    this.body = new CharacterModel(assets, 'shadow');
    this.echoes = ([1, -1] as const).map((facing) => ({
      model: new CharacterModel(cloneCharacter(assets), 'shadow'), motion: createMotion(), facing, age: Infinity, volley: 0,
    }));
    this.group.add(this.body.group, ...this.echoes.map(({ model }) => model.group));
    for (const actor of this.group.children) actor.scale.setScalar(SCALE);
    this.reset();
  }

  /** hay un solo elenco para todos los encuentros: los modelos pesan. */
  follow(boss: ShadowBoss | null, arena: ArenaSpec | null): void {
    this.boss = boss;
    this.arena = arena;
    this.reset();
  }

  reset(): void {
    this.hauntAge = Infinity;
    this.body.group.visible = false;
    for (const echo of this.echoes) {
      echo.age = Infinity;
      echo.model.group.visible = false;
    }
  }

  /** se asoma detras del escenario y se deshace; con drift se va caminando. */
  haunt(x: number, y: number, drift = 0): void {
    this.hauntAge = 0;
    this.hauntDrift = drift;
    this.body.group.position.set(x, y, HAUNT.z);
  }

  summonEchoes(): void {
    for (const echo of this.echoes) echo.age = echo.volley = 0;
  }

  update(delta: number, time: number, shots: EnemyShots): void {
    if (this.hauntAge < HAUNT.life) this.updateHaunt(delta, time);
    else this.updateBody(delta, time);
    for (const echo of this.echoes) this.updateEcho(echo, delta, time, shots);
  }

  private updateHaunt(delta: number, time: number): void {
    const { body, motion } = this;
    this.hauntAge += delta;
    body.group.visible = true;
    body.group.position.x += this.hauntDrift * delta;
    motion.speed = Math.abs(this.hauntDrift) / PLAYER.runSpeed;
    body.group.rotation.y = damp(body.group.rotation.y, this.hauntDrift ? Math.sign(this.hauntDrift) * YAW : 0.2, 3, delta);
    body.fade = Math.min(1, this.hauntAge * 2, (HAUNT.life - this.hauntAge) * 1.6);
    body.update(motion, false, delta, time, 0);
  }

  private updateBody(delta: number, time: number): void {
    const { boss, body, motion } = this;
    body.group.visible = boss !== null && boss.presence > 0;
    if (!boss || !body.group.visible) return;
    boss.describe(motion);
    this.yaw = damp(this.yaw, boss.facing * YAW, 12, delta);
    body.group.rotation.y = this.yaw;
    body.group.position.set(boss.x, boss.y, 0);
    body.fade = boss.presence;
    body.update(motion, false, delta, time, boss.hitFlash);
  }

  private updateEcho(echo: Echo, delta: number, time: number, shots: EnemyShots): void {
    const { model, motion, facing } = echo;
    echo.age += delta;
    model.group.visible = this.arena !== null && echo.age < ECHO_LIFE && !this.boss?.isDefeated;
    if (!model.group.visible || !this.arena) return;
    const { left, right, floor } = this.arena;
    const x = facing > 0 ? left + 1 : right - 1;
    const wait = (ECHO_VOLLEYS[echo.volley] ?? Infinity) - echo.age;
    motion.charge = Math.max(0, 1 - wait / ECHO_CHARGE);
    motion.recoil = Math.max(0, motion.recoil - delta * 2.4);
    if (wait <= 0) {
      echo.volley++;
      motion.recoil = 1;
      shots.fire('blade', x + facing * 0.6, floor + 1.15, facing);
    }
    model.group.position.set(x, floor, 0);
    model.group.rotation.y = facing * YAW;
    model.fade = Math.min(1, echo.age * 2.5, (ECHO_LIFE - echo.age) * 2.5) * 0.85;
    model.update(motion, false, delta, time, 0);
  }
}
