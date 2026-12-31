import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { Body } from '../physics/collision';
import type { ArenaSpec } from './levelData';
import { createTideMaterial } from './tideShader';

/** el piso se moja sin lastimar durante este tiempo: alcanza para buscar donde subirse. */
const WARN_TIME = 1.5;
const DRAIN_TIME = 0.6;
const LEVEL = { hidden: -0.45, film: 0.07, deep: 0.5 } as const;
const DEPTH = { back: -3.1, front: 1.75 } as const;
const BODY = 1.3;

/** pintura que brota del piso de una pelea, avisa, lo cubre un rato y se va. */
export class PaintPool {
  readonly group = new THREE.Group();
  private level: number = LEVEL.hidden;
  private clock = Infinity;
  private deepTime = 0;
  private readonly uniforms = { uTime: { value: 0 }, uSwell: { value: 0 } };

  constructor(private readonly arena: ArenaSpec) {
    const width = arena.right - arena.left + 0.8;
    const surface = new THREE.PlaneGeometry(width, DEPTH.front - DEPTH.back, 72, 12).rotateX(-Math.PI / 2).translate(0, 0, (DEPTH.front + DEPTH.back) / 2);
    const front = new THREE.PlaneGeometry(width, BODY, 72, 4).translate(0, -BODY / 2, DEPTH.front);
    for (const geometry of [surface, front]) {
      const mesh = new THREE.Mesh(geometry, createTideMaterial(this.uniforms));
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.position.x = (arena.left + arena.right) / 2;
    this.reset();
  }

  get isFlowing(): boolean {
    return this.clock < WARN_TIME + this.deepTime + DRAIN_TIME;
  }

  reset(): void {
    this.clock = Infinity;
    this.level = LEVEL.hidden;
    this.group.visible = false;
  }

  /** seconds es lo que dura honda, sin contar el aviso. */
  flood(seconds: number): void {
    this.clock = 0;
    this.deepTime = seconds;
  }

  /** corta antes de tiempo: la pelea cambio y ya no hay donde subirse. */
  drain(): void {
    if (!this.isFlowing) return;
    this.deepTime = 0;
    this.clock = Math.max(this.clock, WARN_TIME);
  }

  touches({ x, y }: Body): boolean {
    return this.clock > WARN_TIME && this.clock < WARN_TIME + this.deepTime
      && x > this.arena.left && x < this.arena.right && y < this.arena.floor + this.level - 0.1;
  }

  update(delta: number, time: number): void {
    this.group.visible = this.isFlowing;
    if (!this.isFlowing) return;
    this.clock += delta;
    const isDeep = this.clock > WARN_TIME && this.clock < WARN_TIME + this.deepTime;
    const target = isDeep ? LEVEL.deep : this.clock < WARN_TIME ? LEVEL.film : LEVEL.hidden;
    this.level = damp(this.level, target, isDeep ? 9 : 5, delta);
    this.uniforms.uTime.value = time;
    this.uniforms.uSwell.value = clamp(this.clock / WARN_TIME, 0, 1);
    this.group.position.y = this.arena.floor + this.level;
  }
}
