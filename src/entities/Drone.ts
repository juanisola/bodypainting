import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config/palette';
import { DRONE_ATTACK } from '../config/gameConfig';
import type { BeatClock } from '../core/BeatClock';
import { damp } from '../core/math';
import type { EventBus } from '../core/EventBus';
import type { DroneTiming } from '../level/difficulty';
import type { DroneSpec } from '../level/levelData';
import type { Body } from '../physics/collision';
import type { CombatTarget } from './CombatTarget';
import type { EnemyShots } from './EnemyShots';

const MAX_HEALTH = 3;
const RADIUS = 0.42;
const SHELL = new THREE.MeshStandardMaterial({ color: 0x2b2e42, metalness: 0.85, roughness: 0.28 });
/** los que impulsan son claros y celestes: no se parecen a los que atacan. */
const BUOY = new THREE.MeshStandardMaterial({ color: 0xb8d8e8, metalness: 0.6, roughness: 0.3 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x0a0a12, metalness: 0.5, roughness: 0.2 });

const glowing = (color: number, amount: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(amount) });

const SHELL_BAND = glowing(PALETTE.magenta, 1.6);
const BUOY_BAND = glowing(0x3fe6ff, 1.6);
const PAD = glowing(0x3fe6ff, 1.5);
/** aro protector de cada helice, a un lado y al otro. */
const GUARD = { x: 0.68, y: 0.18 } as const;

interface DroneParts {
  readonly shell: THREE.BufferGeometry;
  readonly barrel: THREE.BufferGeometry;
  readonly band: THREE.BufferGeometry;
  readonly rotor: THREE.BufferGeometry;
  readonly pad: THREE.BufferGeometry;
}

let sharedParts: DroneParts | null = null;

/** las piezas quietas de un mismo material van en una sola malla: cada malla suelta era un pedido mas a la placa. */
function droneParts(): DroneParts {
  if (sharedParts) return sharedParts;
  const sides = [-1, 1].flatMap((side) => [
    new THREE.BoxGeometry(0.4, 0.05, 0.09).translate(side * 0.45, 0.12, 0),
    new THREE.TorusGeometry(0.25, 0.022, 8, 28).rotateX(Math.PI / 2).translate(side * GUARD.x, GUARD.y, 0),
  ]);
  const rings = [[0.52, -0.3], [0.36, -0.42]].map(([radius, y]) =>
    new THREE.TorusGeometry(radius, 0.02, 8, 36).rotateX(Math.PI / 2).translate(0, y, 0));
  sharedParts = {
    shell: mergeGeometries([new THREE.SphereGeometry(0.33, 24, 18).scale(1.05, 0.82, 1), ...sides]),
    barrel: new THREE.CylinderGeometry(0.19, 0.23, 0.24, 20).rotateX(Math.PI / 2).translate(0, 0, 0.34),
    band: new THREE.TorusGeometry(0.345, 0.018, 8, 32).rotateX(Math.PI / 2),
    rotor: new THREE.BoxGeometry(0.46, 0.012, 0.05),
    pad: mergeGeometries(rings),
  };
  return sharedParts;
}

/** lo que alcanza a ver la persona que juega; los drones comparten ese limite. */
export interface Sight {
  sees(x: number, y: number, margin: number): boolean;
}

/** dron camara que patrulla un tramo y dispara; al romperse entrega energia de pintura. */
export class Drone implements CombatTarget {
  readonly group = new THREE.Group();
  readonly radius = RADIUS;
  alive = true;
  x = 0;
  y = 0;
  private health = MAX_HEALTH;
  private hitFlash = 0;
  private cooldown = 0;
  private aim = 0;
  private seenTime = 0;
  private readonly body = new THREE.Group();
  private readonly rotors: THREE.Mesh[] = [];
  private readonly lens = new THREE.MeshBasicMaterial();
  private readonly eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), this.lens);
  private readonly lensColor: THREE.Color;
  /** cuanto se hunde al recibir el golpe que impulsa. */
  private dip = 0;
  readonly bounces: boolean;

  constructor(private readonly spec: DroneSpec, private readonly timing: DroneTiming, private readonly events: EventBus) {
    this.bounces = spec.bounces ?? false;
    this.lensColor = new THREE.Color(this.bounces ? 0x3fe6ff : 0xff2d55).multiplyScalar(2.6);
    this.buildMesh();
    this.reset();
  }

  reset(): void {
    this.setPresent(!this.spec.dormant);
    this.health = MAX_HEALTH;
    this.hitFlash = this.aim = this.seenTime = this.dip = 0;
    // arrancar desfasados evita que dos drones vecinos disparen a la vez.
    this.cooldown = 0.4 + (this.spec.x % 7) * 0.1;
  }

  get isDormant(): boolean {
    return this.spec.dormant === true;
  }

  /** los que duermen entran a escena solo cuando la pelea los necesita. */
  setPresent(present: boolean): void {
    this.alive = this.group.visible = present;
  }

  touches(x: number, y: number, radius: number): boolean {
    return Math.hypot(x - this.x, y - this.y) < radius + RADIUS;
  }

  takeDamage(amount: number): void {
    this.hitFlash = 1;
    if (this.bounces) {
      if (amount === 0) this.dip = 1;
      return;
    }
    this.health -= amount;
    if (this.health > 0) return;
    this.alive = false;
    this.group.visible = false;
    this.events.emit('droneDestroyed', this.x, this.y);
  }

  /**
   * apunta con un destello y tira hacia el pecho; quien se mueve a tiempo lo esquiva.
   * espera a que se lo vea por primera vez; despues sigue atacando aunque quede fuera de la pantalla.
   */
  attack(delta: number, target: Body, shots: EnemyShots, sight: Sight, clock: BeatClock): void {
    if (!this.alive || this.bounces) return;
    this.cooldown -= delta;
    const isSpotted = this.seenTime >= DRONE_ATTACK.noticeTime;
    if (!isSpotted) {
      // asomarse apenas un instante no cuenta: hay que llegar a verlo.
      this.seenTime = sight.sees(this.x, this.y, DRONE_ATTACK.margin) ? this.seenTime + delta : 0;
      return;
    }
    const distance = Math.abs(target.x - this.x);
    if (this.aim <= 0) {
      if (this.isWaiting(clock) || distance > DRONE_ATTACK.range || distance < DRONE_ATTACK.blindSpot || this.y - target.y > DRONE_ATTACK.height) return;
      this.aim = this.timing.aim;
      this.events.emit('droneAim', this.x, this.y);
      return;
    }
    this.aim -= delta;
    if (this.aim > 0) return;
    this.cooldown = this.timing.rest;
    this.hitFlash = 0.6;
    const offsetX = target.x - this.x;
    const offsetY = target.y + 0.95 - this.y;
    const length = Math.hypot(offsetX, offsetY) || 1;
    shots.fire('orb', this.x + (offsetX / length) * 0.5, this.y + (offsetY / length) * 0.5, offsetX / length, offsetY / length);
  }

  /** a tempo no hay pausa propia: apunta justo antes de su pulso para que el tiro caiga con el. */
  private isWaiting(clock: BeatClock): boolean {
    const { beats } = this.spec;
    if (!beats) return this.cooldown > 0;
    const left = clock.secondsUntil(beats.every, beats.offset);
    return left > this.timing.aim || left < this.timing.aim - 0.1;
  }

  update(delta: number, time: number, targetX: number): void {
    if (!this.alive) return;
    const phase = time * 1.1 + this.spec.x;
    this.x = this.spec.x + Math.sin(phase) * this.spec.range;
    this.y = this.spec.y + Math.sin(phase * 2.3) * (this.bounces ? 0.08 : 0.25) - this.dip * 0.5;
    this.group.position.set(this.x, this.y, 0);
    const facing = targetX < this.x ? -Math.PI / 2 : Math.PI / 2;
    this.body.rotation.y = damp(this.body.rotation.y, facing * 0.8, 5, delta);
    this.group.rotation.z = -Math.cos(phase) * 0.16;
    this.dip = damp(this.dip, 0, 7, delta);
    this.hitFlash = damp(this.hitFlash, 0, 9, delta);
    const charge = this.aim > 0 ? 1 - this.aim / this.timing.aim : 0;
    this.lens.color.copy(this.lensColor).multiplyScalar(1 + this.hitFlash * 5 + charge * (3 + 2 * Math.sin(time * 45)));
    this.eye.scale.setScalar(1 + charge * 0.9);
    for (const rotor of this.rotors) rotor.rotation.y += delta * 38;
  }

  private buildMesh(): void {
    const skin = this.bounces ? BUOY : SHELL;
    const parts = droneParts();
    const shell = new THREE.Mesh(parts.shell, skin);
    const barrel = new THREE.Mesh(parts.barrel, DARK);
    // lo demas es demasiado fino o queda dentro de la silueta: su sombra no se ve.
    shell.castShadow = barrel.castShadow = true;
    this.eye.position.z = 0.42;
    this.body.add(shell, barrel, this.eye, new THREE.Mesh(parts.band, this.bounces ? BUOY_BAND : SHELL_BAND));
    for (const side of [-1, 1]) {
      const rotor = new THREE.Mesh(parts.rotor, DARK);
      rotor.position.set(side * GUARD.x, GUARD.y, 0);
      this.rotors.push(rotor);
      this.body.add(rotor);
    }
    // aro de luz debajo: anticipa que se puede usar de apoyo.
    if (this.bounces) this.group.add(new THREE.Mesh(parts.pad, PAD));
    this.group.add(this.body);
  }
}
