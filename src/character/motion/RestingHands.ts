import { randomRange } from '../../core/math';
import { Wander } from './curves';
import type { Side } from './PoseWriter';

const FINGER_COUNT = 5;
/** demora con que cada dedo sigue al que empezo, por cada lugar que los separa. */
const FOLLOW_DELAY = 0.075;
/** el lado que carga el peso cuelga mas recogido; el libre, mas abierto. */
const LOAD_CURL = 0.07;
const LOAD_SPREAD = 0.02;

/** variacion sobre el gesto relajado: cierre y abanico que se suman a cada dedo, del indice al menique. */
interface Settle {
  readonly curl: readonly [number, number, number, number];
  readonly spread: readonly [number, number, number, number];
}

const SETTLES: readonly Settle[] = [
  { curl: [0, 0, 0, 0], spread: [0, 0, 0, 0] },
  // mano que se recoge sola, casi dormida.
  { curl: [0.14, 0.15, 0.14, 0.12], spread: [-0.02, 0, 0, -0.02] },
  // indice suelto y el resto adentro.
  { curl: [-0.1, 0.06, 0.12, 0.13], spread: [0.02, 0, 0, 0] },
  // dedos largos, menique apenas separado.
  { curl: [-0.06, 0.02, -0.08, -0.17], spread: [0.02, 0, 0.01, 0.06] },
];
/** lugares donde descansa el pulgar: cierre y abanico. */
const THUMB_SPOTS = [[0, 0], [0.16, -0.06], [-0.1, 0.1], [0.08, 0.05]] as const;

interface RestingHand {
  readonly curls: readonly Wander[];
  readonly spreads: readonly Wander[];
  shape: number;
  nextThumb: number;
}

const wanders = (): Wander[] => Array.from({ length: FINGER_COUNT }, () => new Wander());
/** indice distinto del actual, para que cada acomodo se note. */
const another = (current: number, count: number): number => (current + 1 + Math.floor(Math.random() * (count - 1))) % count;

/**
 * mano suelta de quien espera: no oscila, se acomoda. cada tanto un dedo empieza, los vecinos lo siguen
 * porque comparten tendones, y despues la mano queda quieta. el pulgar es independiente y lleva su propio reloj.
 */
export class RestingHands {
  /** peso sobre las piernas: uno carga la izquierda y menos uno la derecha. */
  load = 0;
  private readonly hands: readonly RestingHand[] = [0, 1].map((side) => ({
    curls: wanders(), spreads: wanders(), shape: 0, nextThumb: 2 + side * 1.7,
  }));
  private next = 1.5;
  private turn: Side = 0;

  update(delta: number): void {
    this.next -= delta;
    if (this.next <= 0) {
      // una mano por vez: las dos juntas se leen como un tic.
      this.settle(this.hands[this.turn]);
      if (Math.random() < 0.75) this.turn = this.turn === 0 ? 1 : 0;
      this.next = randomRange(2.5, 5.5);
    }
    for (const hand of this.hands) {
      hand.nextThumb -= delta;
      if (hand.nextThumb <= 0) this.moveThumb(hand);
      for (const wander of hand.curls) wander.update(delta);
      for (const wander of hand.spreads) wander.update(delta);
    }
  }

  curl(side: Side, finger: number): number {
    return this.hands[side].curls[finger].value + this.loaded(side) * LOAD_CURL;
  }

  spread(side: Side, finger: number): number {
    return this.hands[side].spreads[finger].value - this.loaded(side) * LOAD_SPREAD;
  }

  private loaded(side: Side): number {
    return side === 0 ? this.load : -this.load;
  }

  private settle(hand: RestingHand): void {
    hand.shape = another(hand.shape, SETTLES.length);
    const { curl, spread } = SETTLES[hand.shape];
    const leader = 1 + Math.floor(Math.random() * curl.length);
    const duration = randomRange(0.65, 1.15);
    for (let finger = 1; finger < FINGER_COUNT; finger++) {
      const delay = Math.abs(finger - leader) * FOLLOW_DELAY;
      // ningun acomodo repite la medida exacta del anterior.
      hand.curls[finger].go(curl[finger - 1] + randomRange(-0.03, 0.03), duration, delay);
      hand.spreads[finger].go(spread[finger - 1], duration, delay);
    }
  }

  private moveThumb(hand: RestingHand): void {
    const [curl, spread] = THUMB_SPOTS[Math.floor(Math.random() * THUMB_SPOTS.length)];
    const duration = randomRange(0.5, 1);
    hand.curls[0].go(curl, duration);
    hand.spreads[0].go(spread, duration);
    hand.nextThumb = randomRange(3.5, 8);
  }
}
