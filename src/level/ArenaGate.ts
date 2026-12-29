import * as THREE from 'three';
import { BoltRibbon } from '../hazards/BoltRibbon';
import { createSolid, type Solid } from '../physics/collision';

const HEIGHT = 7;
const RESHAPE_INTERVAL = 0.06;

/** cortina de rayos que encierra la pelea final; aparece detras del jugador. */
export class ArenaGate {
  readonly group = new THREE.Group();
  readonly solid: Solid;
  private readonly bolts = [new BoltRibbon(HEIGHT, 0.45, 0xb04dff), new BoltRibbon(HEIGHT, 0.45, 0xff3fb4)];
  private timer = 0;

  constructor(x: number, floor: number) {
    this.solid = createSolid(x - 0.2, floor + 20, 0.4, 20, false);
    this.group.position.set(x, floor, 0);
    this.group.add(...this.bolts.map(({ mesh }) => mesh));
    this.setClosed(false);
  }

  setClosed(closed: boolean): void {
    this.solid.active = closed;
    this.group.visible = closed;
  }

  update(delta: number): void {
    if (!this.solid.active) return;
    this.timer -= delta;
    if (this.timer > 0) return;
    this.timer = RESHAPE_INTERVAL;
    for (const bolt of this.bolts) {
      bolt.reshape();
      bolt.setPower(0.5 + Math.random() * 0.5);
    }
  }
}
