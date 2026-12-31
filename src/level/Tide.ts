import * as THREE from 'three';
import { damp } from '../core/math';
import type { EventBus } from '../core/EventBus';
import { rules } from './difficulty';
import type { TideSpec } from './levelData';
import { createTideMaterial } from './tideShader';

/** nunca queda mas lejos que esto por debajo: subir muy rapido no puede dejarla fuera de juego. */
const MAX_GAP = 6.5;
const CATCH_UP = 3.2;
/** a esta distancia aparece al despertar. */
const WAKE_GAP = 9;
/** los pies pueden mojarse apenas antes de que cuente. */
const MERCY = 0.35;
const DEPTH = { back: -3.1, front: 1.75 } as const;
const BODY = 46;

/** pintura negra que sube por tramos; tocarla devuelve al ultimo descanso. */
export class Tide {
  readonly group = new THREE.Group();
  y = 0;
  /** cuanto apura el paso; la sombra lo sube cuando se asoma. */
  rush = 1;
  private leg = 0;
  private isAwake = false;
  private readonly uniforms = { uTime: { value: 0 }, uSwell: { value: 0 } };

  constructor(private readonly spec: TideSpec, private readonly events: EventBus) {
    const { left, width } = spec;
    const surface = new THREE.PlaneGeometry(width, DEPTH.front - DEPTH.back, 72, 16).rotateX(-Math.PI / 2).translate(0, 0, (DEPTH.front + DEPTH.back) / 2);
    const front = new THREE.PlaneGeometry(width, BODY, 72, 40).translate(0, -BODY / 2, DEPTH.front);
    for (const geometry of [surface, front]) {
      const mesh = new THREE.Mesh(geometry, createTideMaterial(this.uniforms));
      // las olas se calculan en la gpu y la caja no las contempla.
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.position.x = left + width / 2;
    this.rewind(-Infinity);
  }

  /** vuelve al principio del tramo que corresponde a la altura del personaje. */
  rewind(playerY: number): void {
    const { legs } = this.spec;
    this.leg = 0;
    while (this.leg < legs.length - 1 && playerY > legs[this.leg].until) this.leg++;
    this.isAwake = false;
    this.rush = 1;
    this.y = legs[this.leg].from;
    this.place();
  }

  /** distancia desde los pies; negativa si ya la alcanzo. */
  gap(playerY: number): number {
    return playerY - this.y + MERCY;
  }

  update(delta: number, time: number, playerX: number, playerY: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uSwell.value = damp(this.uniforms.uSwell.value, Number(this.isAwake), 1.5, delta);
    const { legs } = this.spec;
    const { trigger, until, speed } = legs[this.leg];
    if (!this.isAwake) {
      if (playerY < trigger || this.y >= until) return;
      this.isAwake = true;
      // despierta justo fuera de la vista, no al fondo del hueco.
      this.y = Math.max(this.y, playerY - WAKE_GAP);
      this.events.emit('tideWake', playerX, this.y);
    }
    const isBehind = playerY - this.y > MAX_GAP;
    this.y = Math.min(until, this.y + (isBehind ? CATCH_UP : speed * this.rush * rules.tideSpeed) * delta);
    if (this.y >= until) {
      this.isAwake = false;
      if (this.leg < legs.length - 1) this.leg++;
    }
    this.place();
  }

  private place(): void {
    this.group.position.y = this.y;
  }
}
