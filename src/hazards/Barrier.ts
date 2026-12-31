import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import type { EventBus } from '../core/EventBus';
import type { BarrierSpec } from '../level/levelData';
import { createSolid, type Box, type Solid } from '../physics/collision';
import { BoltRibbon } from './BoltRibbon';
import type { Fuse } from './Fuse';

const BARRIER_HEIGHT = 6;
const FUSE_HEALTH = 4;
/** a la altura del pecho de quien esta parada en el mismo piso. */
const FUSE_HEIGHT = 1.35;
const METAL = new THREE.MeshStandardMaterial({ color: 0x343a55, metalness: 0.85, roughness: 0.4 });

/** muro electrico permanente; da sentido a los disparos porque solo cede al romper el fusible. */
export class Barrier implements Fuse {
  readonly group = new THREE.Group();
  /** impide atravesar el muro durante la invencibilidad. */
  readonly solid: Solid;
  readonly damageBox: Box;
  readonly fuseBox: Box;
  active = true;
  private health = FUSE_HEALTH;
  private readonly height: number;
  private readonly bolts: readonly BoltRibbon[];
  private readonly glow = new THREE.MeshBasicMaterial();
  private timer = 0;

  constructor(private readonly spec: BarrierSpec, private readonly events: EventBus) {
    this.height = spec.height ?? BARRIER_HEIGHT;
    this.bolts = [0xb04dff, 0x4a8dff].map((color) => new BoltRibbon(this.height, 0.4, color));
    this.solid = createSolid(spec.x - 0.1, spec.groundY + this.height, 0.2, this.height, false);
    this.damageBox = {
      minX: spec.x - 0.4, maxX: spec.x + 0.4, minY: spec.groundY, maxY: spec.groundY + this.height,
    };
    this.fuseBox = {
      minX: spec.fuseX - 0.4, maxX: spec.fuseX + 0.4, minY: this.fuseY - 0.55, maxY: this.fuseY + 0.55,
    };
    this.buildMeshes();
    this.reset();
  }

  get x(): number {
    return this.spec.x;
  }

  private get fuseY(): number {
    return this.spec.groundY + (this.spec.fuseHeight ?? FUSE_HEIGHT);
  }

  get groundY(): number {
    return this.spec.groundY;
  }

  reset(): void {
    this.active = true;
    this.health = FUSE_HEALTH;
    this.solid.active = true;
    for (const bolt of this.bolts) bolt.mesh.visible = true;
    this.glow.color.setHex(PALETTE.magenta).multiplyScalar(2);
  }

  /** aplica dano al fusible y apaga la barrera cuando se agota. */
  hitFuse(damage: number): void {
    this.health -= damage;
    if (this.health > 0) return;
    this.active = false;
    this.solid.active = false;
    for (const bolt of this.bolts) bolt.mesh.visible = false;
    this.glow.color.setHex(0x1a1024);
    this.events.emit('fuseBroken', this.spec.fuseX, this.fuseY);
  }

  update(delta: number): void {
    if (!this.active) return;
    this.timer -= delta;
    if (this.timer > 0) return;
    this.timer = 0.06;
    for (const bolt of this.bolts) {
      bolt.reshape();
      bolt.setPower(0.35 + Math.random() * 0.35);
    }
  }

  private buildMeshes(): void {
    this.group.position.set(this.spec.x, this.spec.groundY, 0);
    const fuseX = this.spec.fuseX - this.spec.x;
    const fuseHeight = this.spec.fuseHeight ?? FUSE_HEIGHT;
    this.addPart(new THREE.BoxGeometry(1.1, 0.35, 1.6), METAL, 0, 0.1, 0);
    this.addPart(new THREE.BoxGeometry(1.1, 0.5, 1.6), METAL, 0, this.height + 0.2, 0);
    this.addPart(new THREE.BoxGeometry(0.4, this.height, 0.4), METAL, 0, this.height / 2, -1.6);
    // el fusible va algo atras para no parecer un obstaculo fisico.
    this.addPart(new THREE.BoxGeometry(0.8, 1.1, 0.4), METAL, fuseX, fuseHeight, -0.75);
    this.addPart(new THREE.CylinderGeometry(0.17, 0.17, 0.75, 16), this.glow, fuseX, fuseHeight, -0.5);
    this.addPart(new THREE.BoxGeometry(0.18, fuseHeight - 0.45, 0.18), METAL, fuseX, (fuseHeight - 0.45) / 2 - 0.05, -0.75);
    this.addPart(new THREE.BoxGeometry(Math.abs(fuseX), 0.04, 0.04), this.glow, fuseX / 2, 0.42, -0.9);
    for (const bolt of this.bolts) this.group.add(bolt.mesh);
  }

  private addPart(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): void {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
  }
}
