import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import type { EventBus } from '../core/EventBus';
import type { Fuse } from '../hazards/Fuse';
import type { Box } from '../physics/collision';
import type { PanelSpec } from './levelData';
import type { PowerSign } from './PowerSign';

/** un rayo sostenido golpea varias veces: la pausa evita que invierta los carteles ida y vuelta. */
const REST = 0.6;
const METAL = new THREE.MeshStandardMaterial({ color: 0x343a55, metalness: 0.85, roughness: 0.4 });

/** tablero electrico: el fusible de las barreras, pero al reves, porque dispararle da corriente. */
export class PowerPanel implements Fuse {
  readonly group = new THREE.Group();
  readonly fuseBox: Box;
  private rest = 0;
  private readonly glow = new THREE.MeshBasicMaterial();

  constructor(private readonly spec: PanelSpec, private readonly signs: readonly PowerSign[], private readonly events: EventBus) {
    const { x, groundY } = spec;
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

  /** solo recibe disparos si todavia tiene algo para encender. */
  get active(): boolean {
    return this.rest <= 0 && (this.spec.swaps === true || this.signs.some(({ isOn, spec }) => !isOn || spec.hold !== undefined));
  }

  reset(): void {
    this.rest = 0;
  }

  hitFuse(): void {
    this.rest = REST;
    for (const sign of this.signs) {
      if (this.spec.swaps && sign.isOn && !sign.isFading) sign.cut();
      else sign.powerOn(sign.spec.hold ?? Infinity);
    }
    this.events.emit('powerOn', this.spec.x, this.spec.groundY + 1.35);
  }

  update(delta: number, time: number): void {
    this.rest -= delta;
    const isCalling = this.active;
    // late mientras espera el disparo y queda fijo cuando ya no hace falta.
    this.glow.color.setHex(isCalling ? PALETTE.gold : PALETTE.electric).multiplyScalar(isCalling ? 1.2 + Math.sin(time * 5) * 0.7 : 0.7);
  }
}
