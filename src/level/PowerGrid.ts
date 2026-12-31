import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { LightningHazard } from '../hazards/LightningHazard';
import type { Solid } from '../physics/collision';
import { rules } from './difficulty';
import type { LevelSpec } from './levelData';
import { PowerPanel } from './PowerPanel';
import { PowerSign } from './PowerSign';

/** segundos de corriente que deja un rayo, contados desde que termina la descarga. alcanza justo para cruzarlo: ningun modo lo acorta. */
const ROD_CHARGE = 2.3;

/** red electrica del nivel: reparte la corriente de los tableros y de los rayos entre los carteles. */
export class PowerGrid {
  readonly group = new THREE.Group();
  readonly panels: readonly PowerPanel[];
  readonly solids: readonly Solid[];
  private readonly signs: readonly PowerSign[];

  constructor({ signs = [], panels = [] }: LevelSpec, private readonly lightning: readonly LightningHazard[], private readonly events: EventBus) {
    this.signs = signs.map((spec) => new PowerSign(spec));
    this.panels = panels.map((spec) => new PowerPanel(spec, this.pick(spec.signs), this.pick(spec.cuts), events));
    this.solids = this.signs.map(({ solid }) => solid);
    for (const part of [...this.signs, ...this.panels]) this.group.add(part.group);
  }

  private pick(ids: readonly string[] = []): PowerSign[] {
    return ids.map((id) => this.find(id));
  }

  private find(id: string): PowerSign {
    const sign = this.signs.find(({ spec }) => spec.id === id);
    if (!sign) throw new Error(`no existe el cartel ${id}`);
    return sign;
  }

  /** enciende un cartel para siempre. */
  open(id: string): void {
    const sign = this.find(id);
    sign.powerOn(Infinity);
    this.events.emit('powerOn', sign.spec.x + sign.spec.width / 2, sign.spec.top);
  }

  /** despierta o duerme los tableros que son parte de una pelea. */
  setLive(live: boolean): void {
    for (const panel of this.panels) if (panel.isDormant) panel.isLive = live;
  }

  reset(): void {
    for (const sign of this.signs) sign.reset();
    for (const panel of this.panels) panel.reset();
  }

  update(delta: number, time: number, focusX: number): void {
    for (const sign of this.signs) {
      const { rod, x } = sign.spec;
      if (rod !== undefined && this.lightning[rod].phase === 'strike') sign.powerOn(ROD_CHARGE * Math.max(1, rules.signHold));
      const wasFading = sign.isFading;
      sign.update(delta, time);
      if (!wasFading && sign.isFading && Math.abs(x - focusX) < 8) this.events.emit('powerFade', x, sign.spec.top);
    }
    for (const panel of this.panels) panel.update(delta, time, focusX);
  }
}
