import * as THREE from 'three';
import type { TreasureSpec } from '../level/levelData';
import { createShine, createTreasure } from './treasureMeshes';

/** coleccionable escondido: se junta una sola vez por nivel y modo. */
export class Treasure {
  readonly group = new THREE.Group();
  readonly radius = 0.5;
  private readonly item: THREE.Group;
  private readonly shine = createShine();

  constructor(readonly spec: TreasureSpec) {
    this.item = createTreasure(spec.kind);
    this.shine.position.z = -0.4;
    this.group.position.set(spec.x, spec.y, 0);
    this.group.add(this.shine, this.item);
  }

  get available(): boolean {
    return this.group.visible;
  }

  /** los ya juntados no vuelven a aparecer. */
  setFound(found: boolean): void {
    this.group.visible = !found;
  }

  update(time: number): void {
    if (!this.available) return;
    this.group.position.y = this.spec.y + Math.sin(time * 1.8 + this.spec.x) * 0.08;
    // se hamaca en lugar de girar entero: de canto no se reconoceria.
    this.item.rotation.y = Math.sin(time * 1.3) * 0.75;
    this.shine.material.uniforms.uTime.value = time;
  }
}
