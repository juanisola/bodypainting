import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { damp, smoothstep } from '../core/math';
import type { WorldMaterials } from '../render/worldMaterials';
import type { Exit } from './Exit';
import { buildCabin, buildShaft, CABIN, createFloorDisplay } from './elevatorCabin';

const RISE_DELAY = 1.5;
const RISE_HEIGHT = 7;
const RISE_TIME = 5;
/** hoja recogida dentro del marco; no llega a cero para que su normal siga siendo valida. */
const FOLDED = 0.03;

/** meta del nivel: cabina del videoclip, cerrada hasta vencer a la jefa. */
export class Elevator implements Exit {
  readonly group = new THREE.Group();
  /** profundidad a la que queda parado el personaje. */
  readonly depth = CABIN.front - CABIN.depth * 0.42;
  /** la alfombra queda apenas mas alta que la azotea. */
  readonly step = 0.06;
  /** el marco sobresale de la boca, y hay que pasar con los brazos sin rozarlo. */
  readonly mouth = { edge: CABIN.front + 0.17, room: CABIN.width / 2 - 0.55 } as const;
  /** altura recorrida, para mover tambien al personaje. */
  lift = 0;
  private readonly cabin: THREE.Group;
  private readonly doors: THREE.Object3D[];
  private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private unlocked = false;
  private leaving = false;
  private opening = 0;
  private timer = 0;

  constructor(readonly x: number, readonly y: number, materials: WorldMaterials) {
    this.cabin = buildCabin(materials);
    this.doors = [-1, 1].map((side) => this.createDoor(side, materials));
    this.addDisplays();
    this.beam = this.createBeam();
    this.group.position.set(x, y, 0);
    this.group.add(buildShaft(materials), this.cabin, this.beam);
    this.reset();
  }

  /** luz del interior: apagada mientras las puertas la tapan. */
  get glow(): number {
    return this.opening;
  }

  /** la entrada se detecta cerca del centro para que el personaje quede dentro. */
  contains(x: number, y: number): boolean {
    return this.opening > 0.7 && Math.abs(x - this.x) < 0.45 && Math.abs(y - this.y) < 0.6;
  }

  unlock(): void {
    this.unlocked = true;
  }

  /** arranca el viaje con el personaje adentro. */
  leave(): void {
    this.leaving = true;
  }

  reset(): void {
    this.unlocked = this.leaving = false;
    this.timer = this.lift = this.opening = 0;
    this.cabin.position.y = 0;
    this.placeDoors();
  }

  update(delta: number, time: number): void {
    this.opening = damp(this.opening, Number(this.unlocked), 3.2, delta);
    this.placeDoors();
    this.beam.material.opacity = (0.05 + Math.sin(time * 2.4) * 0.02) * this.opening;
    if (!this.leaving) return;
    this.timer += delta;
    if (this.timer < RISE_DELAY) return;
    // arranca y frena de a poco; se detiene con la ciudad de fondo para el cierre.
    this.lift = RISE_HEIGHT * smoothstep(0, RISE_TIME, this.timer - RISE_DELAY);
    this.cabin.position.y = this.lift;
  }

  private placeDoors(): void {
    for (const door of this.doors) door.scale.x = Math.max(FOLDED, 1 - this.opening);
  }

  /** cada hoja se pliega contra su lado del marco. */
  private createDoor(side: number, materials: WorldMaterials): THREE.Object3D {
    const hinge = new THREE.Group();
    const width = CABIN.width / 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.01, CABIN.height, 0.07), materials.steelBrushed);
    leaf.position.set(-side * width / 2, CABIN.height / 2, 0);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, CABIN.height - 0.3, 0.02), materials.tube);
    edge.position.set(-side * (width - 0.06), CABIN.height / 2, 0.036);
    hinge.position.set(side * width, 0, CABIN.front + 0.06);
    hinge.add(leaf, edge);
    this.cabin.add(hinge);
    return hinge;
  }

  private addDisplays(): void {
    const material = new THREE.MeshBasicMaterial({ map: createFloorDisplay(), color: new THREE.Color(1.7, 1.7, 1.7) });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.27), material);
    front.position.set(0, CABIN.height + 0.29, CABIN.front + 0.2);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.13), material);
    inner.position.set(1.18, 1.55, CABIN.front - CABIN.depth + 0.1);
    this.cabin.add(front, inner);
  }

  /** columna luminosa que senala la meta una vez abierta. */
  private createBeam(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
    const material = new THREE.MeshBasicMaterial({
      color: PALETTE.magenta, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(CABIN.width, 22), material);
    beam.position.set(0, 14.4, -3);
    return beam;
  }
}
