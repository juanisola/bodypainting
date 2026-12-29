import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import type { PickupSpec } from '../level/levelData';

const RADIUS = 0.45;

/** gota de pintura: esfera estirada hacia arriba como un liquido suspendido. */
function createDropGeometry(): THREE.BufferGeometry {
  const profile = Array.from({ length: 18 }, (_, index) => {
    const t = index / 17;
    const radius = Math.sin(t * Math.PI) ** 0.9 * (1 - t * 0.55) * 0.27;
    return new THREE.Vector2(Math.max(radius, 0.0001), t * 0.72 - 0.3);
  });
  return new THREE.LatheGeometry(profile, 24);
}

/** cruz corta que se reconoce como recuperacion de vida. */
function createCrossGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const long = 0.25;
  const short = 0.09;
  const outline = [
    [-short, -long], [short, -long], [short, -short], [long, -short], [long, short], [short, short],
    [short, long], [-short, long], [-short, short], [-long, short], [-long, -short], [-short, -short],
  ] as const;
  shape.setFromPoints(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelSize: 0.02, bevelThickness: 0.02 }).translate(0, 0, -0.06);
}

/** objeto flotante que carga pintura o recupera vida. */
export class Pickup {
  readonly group = new THREE.Group();
  readonly kind: PickupSpec['kind'];
  readonly radius = RADIUS;
  available = true;
  private readonly core: THREE.Mesh;
  private readonly halo: THREE.Mesh;

  constructor(readonly spec: PickupSpec) {
    this.kind = spec.kind;
    const isPaint = spec.kind === 'paint';
    const color = isPaint ? PALETTE.violet : PALETTE.health;
    const material = isPaint
      ? new THREE.MeshStandardMaterial({ color: 0x050308, roughness: 0.05, metalness: 0.35, envMapIntensity: 2.4 })
      : new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.3, roughness: 0.3 });
    this.core = new THREE.Mesh(isPaint ? createDropGeometry() : createCrossGeometry(), material);
    this.halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.016, 8, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2) }),
    );
    this.group.position.set(spec.x, spec.y, 0);
    this.group.add(this.core, this.halo);
  }

  reset(): void {
    this.available = true;
    this.group.visible = true;
  }

  collect(): void {
    this.available = false;
    this.group.visible = false;
  }

  update(time: number): void {
    if (!this.available) return;
    this.group.position.y = this.spec.y + Math.sin(time * 2.2 + this.spec.x) * 0.1;
    this.core.rotation.y = time * 1.4;
    this.halo.rotation.set(Math.sin(time * 1.3) * 0.5, time * 1.1, 0);
  }
}
