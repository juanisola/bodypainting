import type { EventBus } from '../core/EventBus';
import { readText, saveText } from '../core/preferences';
import type { World } from '../core/World';
import { COACH_TIPS, type CoachTip } from './coachTips';
import { requireElement } from './dom';

const SEEN_KEY = 'emilia-indicaciones';
/** tiempo minimo a la vista: quien actua rapido igual tiene que poder leerla. */
const MIN_TIME = 2.6;
/** respiro entre dos indicaciones. */
const PAUSE = 1.4;

/** guia de la primera partida: una linea por vez, en el momento en que hace falta y sin frenar el juego. */
export class Coach {
  enabled = true;
  private readonly root = requireElement('coach');
  private readonly text = requireElement('coach-text');
  private readonly seen = new Set((readText(SEEN_KEY) ?? '').split(','));
  private tip: CoachTip | null = null;
  private clock = 0;
  private isLearned = false;

  constructor(events: EventBus, onSkip: () => void) {
    requireElement('coach-skip').addEventListener('click', onSkip);
    for (const event of new Set(COACH_TIPS.flatMap(({ until }) => until))) {
      events.on(event, () => { if (this.tip?.until.includes(event)) this.isLearned = true; });
    }
  }

  /** olvida lo ya mostrado para poder verlo otra vez. */
  repeat(): void {
    this.seen.clear();
    saveText(SEEN_KEY, '');
  }

  hide(): void {
    this.tip = null;
    this.clock = 0;
    this.root.hidden = true;
  }

  update(delta: number, world: World, isTouch: boolean): void {
    this.clock += delta;
    if (this.tip) {
      const isPast = this.tip.passed !== undefined && world.player.body.x > this.tip.passed;
      if (this.clock > this.tip.seconds || ((this.isLearned || isPast) && this.clock > MIN_TIME)) this.finish(this.tip);
      return;
    }
    if (!this.enabled || this.clock < PAUSE) return;
    for (const tip of COACH_TIPS) {
      if (this.seen.has(tip.id) || !tip.when(world)) continue;
      this.show(tip, isTouch);
      return;
    }
  }

  private show(tip: CoachTip, isTouch: boolean): void {
    this.tip = tip;
    this.clock = 0;
    this.isLearned = false;
    this.text.textContent = isTouch ? tip.touch : tip.keys;
    this.root.hidden = false;
  }

  private finish({ id }: CoachTip): void {
    this.seen.add(id);
    saveText(SEEN_KEY, [...this.seen].join(','));
    this.hide();
  }
}
