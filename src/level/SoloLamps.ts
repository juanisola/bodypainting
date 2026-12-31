import * as THREE from 'three';
import { BEAM } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { Fuse } from '../hazards/Fuse';
import type { Box } from '../physics/collision';
import type { SoloSpec } from './levelData';

const RADIUS = 0.42;
const HOUSING = new THREE.MeshStandardMaterial({ color: 0x1b1a28, metalness: 0.8, roughness: 0.35 });
const TINTS = { idle: 0x5a3a90, next: 0xffb04a, played: 0xff4fb8, wrong: 0xff2d3a } as const;

/** foco del escenario; se toca con el rayo cargado. */
class Lamp implements Fuse {
  readonly group = new THREE.Group();
  readonly fuseBox: Box;
  isPlayed = false;
  private flash = 0;
  private readonly glass = new THREE.MeshBasicMaterial();
  private readonly halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  constructor(x: number, y: number, private readonly onBeam: () => void) {
    this.fuseBox = { minX: x - RADIUS, maxX: x + RADIUS, minY: y - RADIUS, maxY: y + RADIUS };
    this.group.position.set(x, y, -0.6);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS + 0.05, RADIUS * 0.7, 0.7, 24).rotateX(Math.PI / 2), HOUSING);
    can.position.z = -0.35;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 32), this.glass);
    glass.position.z = 0.01;
    const halo = new THREE.Mesh(new THREE.RingGeometry(RADIUS + 0.12, RADIUS + 0.2, 40), this.halo);
    halo.position.z = 0.02;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.6), HOUSING);
    arm.position.z = -1.7;
    this.group.add(can, glass, halo, arm);
  }

  get active(): boolean {
    return !this.isPlayed;
  }

  /** los disparos comunes apenas lo hacen titilar: hace falta el rayo. */
  hitFuse(damage: number): void {
    this.flash = 1;
    if (damage >= BEAM.damage) this.onBeam();
  }

  update(delta: number, isNext: boolean, pulse: number, wrong: number): void {
    this.flash = Math.max(0, this.flash - delta * 4);
    const tint = wrong > 0 ? TINTS.wrong : this.isPlayed ? TINTS.played : isNext ? TINTS.next : TINTS.idle;
    this.glass.color.setHex(tint).multiplyScalar(0.5 + this.flash + (this.isPlayed ? 1.3 : isNext ? 0.5 + pulse * 1.8 : 0));
    this.halo.color.setHex(tint);
    this.halo.opacity = isNext ? pulse : 0;
  }
}

/** el solo: los focos se tocan en orden, el que sigue late, y al completarlos se enciende un cartel escondido. */
export class SoloLamps {
  readonly group = new THREE.Group();
  readonly lamps: readonly Lamp[];
  private next = 0;
  private wrong = 0;

  constructor(private readonly spec: SoloSpec, private readonly events: EventBus, private readonly open: (sign: string) => void) {
    this.lamps = spec.lamps.map(({ x, y }, index) => new Lamp(x, y, () => this.play(index)));
    this.group.add(...this.lamps.map(({ group }) => group));
  }

  reset(): void {
    this.next = this.wrong = 0;
    for (const lamp of this.lamps) lamp.isPlayed = false;
  }

  private play(index: number): void {
    // el mismo rayo toca varias veces: despues de un error se espera a que termine.
    if (this.wrong > 0) return;
    if (index !== this.next) {
      this.reset();
      this.wrong = 0.9;
      this.events.emit('noteWrong');
      return;
    }
    this.lamps[index].isPlayed = true;
    this.next++;
    this.events.emit('note', index);
    if (this.next === this.lamps.length) this.open(this.spec.opens);
  }

  update(delta: number, pulse: number): void {
    this.wrong -= delta;
    this.lamps.forEach((lamp, index) => lamp.update(delta, index === this.next, pulse, this.wrong));
  }
}
