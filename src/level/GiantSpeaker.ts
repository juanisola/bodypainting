import * as THREE from 'three';
import { GeometryBatch } from '../render/GeometryBatch';
import type { WorldMaterials } from '../render/worldMaterials';
import { createCone } from './elevatorCabin';
import type { Place } from './levelData';

const CABINET = { width: 3.4, height: 5.6, depth: 1.3, z: -2.65 } as const;
const CONES = [{ y: 1.75, radius: 1.12 }, { y: 4.25, radius: 0.78 }] as const;

/** torre de parlantes de casi seis metros: sus conos marcan el pulso antes de que nada lastime. */
export class GiantSpeaker {
  readonly group = new THREE.Group();
  private readonly cones: THREE.Group[] = [];
  private readonly halo = new THREE.MeshBasicMaterial();
  private readonly tint = new THREE.Color(0xb46cff);

  constructor({ x, y }: Place, materials: WorldMaterials) {
    const { width, height, depth, z } = CABINET;
    const batch = new GeometryBatch();
    batch.box('panelViolet', { x: 0, y: height / 2, z, width, height, depth, baseShade: 0.6 });
    for (const side of [-1, 1]) {
      batch.box('steel', { x: side * (width / 2 - 0.06), y: height / 2, z: z + depth / 2, width: 0.12, height, depth: 0.12, baseShade: 0.8 });
      batch.box('steel', { x: 0, y: side > 0 ? height - 0.06 : 0.06, z: z + depth / 2, width, height: 0.12, depth: 0.12, baseShade: 1 });
    }
    this.group.add(batch.build(materials));
    for (const { y: height, radius } of CONES) {
      const cone = new THREE.Group();
      // el cono es hondo: adelantado, su fondo no queda tapado por el frente del mueble.
      cone.position.set(0, height, z + depth / 2 + radius * 0.24);
      const bowl = new THREE.Mesh(createCone(radius).rotateX(Math.PI / 2), materials.cone);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.1, 0.045, 10, 56), this.halo);
      ring.position.z = 0.08;
      cone.add(bowl, ring);
      this.cones.push(cone);
      this.group.add(cone);
    }
    this.group.position.set(x, y, 0);
  }

  /** pulse vale uno en el golpe. */
  update(pulse: number): void {
    // crece mas hacia adelante que hacia los costados, como un cono empujado por el bombo.
    for (const cone of this.cones) cone.scale.set(1 + pulse * 0.05, 1 + pulse * 0.05, 1 + pulse * 0.9);
    this.halo.color.copy(this.tint).multiplyScalar(0.5 + pulse * 2.4);
  }
}
