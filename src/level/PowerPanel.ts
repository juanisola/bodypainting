import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import type { EventBus } from '../core/EventBus';
import type { Fuse } from '../hazards/Fuse';
import type { Box } from '../physics/collision';
import { rules } from './difficulty';
import type { PanelSpec } from './levelData';
import type { PowerSign } from './PowerSign';

/** un rayo sostenido golpea varias veces: la pausa evita que se repita el chispazo. */
const REST = 0.6;
/** mas lejos no responde: un disparo perdido no puede cambiar carteles que no se ven. */
const REACH = 6;
const METAL = new THREE.MeshStandardMaterial({ color: 0x343a55, metalness: 0.85, roughness: 0.4 });

/** tablero electrico: el fusible de las barreras, pero al reves, porque dispararle da corriente. */
export class PowerPanel implements Fuse {
  readonly group = new THREE.Group();
  readonly fuseBox: Box;
  private rest = 0;
  private isNear = false;
  isLive: boolean;
  private readonly glow = new THREE.MeshBasicMaterial();

  constructor(private readonly spec: PanelSpec, private readonly signs: readonly PowerSign[], private readonly cuts: readonly PowerSign[], private readonly events: EventBus) {
    const { x, groundY } = spec;
    this.isLive = !spec.dormant;
    this.fuseBox = { minX: x - 0.45, maxX: x + 0.45, minY: groundY + 0.7, maxY: groundY + 2 };
    this.group.position.set(x, groundY, -0.75);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.2, 0.4), METAL);
    box.position.y = 1.35;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6, 0.16), METAL);
    post.position.set(0, -2.2, -0.5);
    this.group.add(box, post);
    const bolt = new THREE.Shape([[0.06, 0.36], [-0.2, -0.05], [-0.02, -0.05], [-0.08, -0.36], [0.2, 0.08], [0.02, 0.08]].map(([px, py]) => new THREE.Vector2(px, py)));
    const icon = new THREE.Mesh(new THREE.ShapeGeometry(bolt), this.glow);
    icon.position.set(0, 1.35, 0.21);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.025, 6, 4).rotateZ(Math.PI / 4), this.glow);
    frame.position.set(0, 1.35, 0.21);
    this.group.add(icon, frame);
  }

  get isDormant(): boolean {
    return this.spec.dormant === true;
  }

  get active(): boolean {
    return this.isNear && this.isWaiting;
  }

  /** solo pide un disparo si todavia tiene algo para encender: repetirlo nunca deshace lo hecho. */
  private get isWaiting(): boolean {
    return this.isLive && this.rest <= 0 && this.signs.some(({ isOn, spec }) => !isOn || spec.hold !== undefined);
  }

  reset(): void {
    this.rest = 0;
    this.isLive = !this.spec.dormant;
  }

  hitFuse(): void {
    this.rest = REST;
    for (const sign of this.signs) sign.powerOn((sign.spec.hold ?? Infinity) * rules.signHold);
    for (const sign of this.cuts) sign.cut();
    this.events.emit('powerOn', this.spec.x, this.spec.groundY + 1.35);
  }

  update(delta: number, time: number, focusX: number): void {
    this.rest -= delta;
    this.isNear = Math.abs(this.spec.x - focusX) < REACH;
    const isCalling = this.isWaiting;
    // late mientras espera el disparo y queda fijo cuando ya no hace falta.
    this.glow.color.setHex(isCalling ? PALETTE.gold : PALETTE.electric).multiplyScalar(isCalling ? 1.2 + Math.sin(time * 5) * 0.7 : 0.7);
  }
}
