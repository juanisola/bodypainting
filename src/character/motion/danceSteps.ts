import type { BoneName } from '../skeletonSpec';
import type { Anchor } from './PoseWriter';

type Triple = readonly [number, number, number];

/** destino de una mano: ancla, posicion y hacia donde apunta el codo. */
export interface HandKey {
  readonly anchor: Anchor;
  readonly at: Triple;
  readonly elbow: Triple;
}

/** momento de la coreografia; lo que no se nombra conserva el valor anterior. */
export interface DanceKey {
  readonly beat: number;
  readonly hip?: Triple;
  readonly turns?: Partial<Record<BoneName, Triple>>;
  /** costado y frente de cada pie, y giro hacia afuera. */
  readonly feet?: readonly [Triple, Triple];
  readonly left?: HandKey;
  readonly right?: HandKey;
}

/** el pulso es el de la musica del juego. */
export const BEAT_SECONDS = 60 / 122;
/** desde aca la coreografia se queda en un balanceo que puede durar lo que haga falta. */
export const LOOP_START = 20;

const OUT_R: Triple = [-1, -0.25, -0.35];
const UP_L: Triple = [1, 0.35, 0.25];
const UP_R: Triple = [-1, 0.35, 0.25];

const hang = (side: 1 | -1, out = 0.255, front = 0.03): HandKey => ({
  anchor: 'hips', at: [side * out, 0.0, front], elbow: [side * 0.6, 0, -1],
});
const handOnHip: HandKey = { anchor: 'hips', at: [0.158, 0.075, 0.03], elbow: [1, -0.15, -0.5] };
const handOnHipR: HandKey = { anchor: 'hips', at: [-0.158, 0.075, 0.03], elbow: [-1, -0.15, -0.5] };

const collarbone: HandKey = { anchor: 'chest', at: [-0.035, 0.165, 0.125], elbow: [-0.7, -1, 0.1] };

/**
 * secuencia propia armada con el vocabulario del dance break de emilia en el mp3 tour:
 * base ancha, manos al pelo, apertura lenta de brazos y pose con mano en la cadera.
 * la pelvis lleva el pulso, cambia de frente y de altura, y cada gesto prepara al siguiente.
 */
export const DANCE_KEYS: readonly DanceKey[] = [
  // llega, baja la mirada y carga el peso atras.
  { beat: 0, hip: [-0.05, -0.01, -0.01], feet: [[0.12, 0.05, 0.25], [-0.11, -0.03, -0.2]], left: hang(1), right: hang(-1),
    turns: { hips: [0.02, 0.08, -0.1], spine: [0.03, 0, 0.08], chest: [0, -0.04, 0.04], neck: [0.1, 0, 0], head: [0.18, -0.08, -0.05] } },
  // gira tres cuartos y saca la cadera; la mirada queda en camara.
  { beat: 2, hip: [0.1, -0.03, 0.01], feet: [[0.17, -0.05, -0.05], [-0.15, 0.1, -0.7]], left: handOnHip,
    turns: { hips: [0.04, -0.42, 0.18], spine: [0.03, 0.1, -0.15], chest: [-0.07, 0.12, -0.08], neck: [0, 0.12, 0.03], head: [-0.03, 0.16, 0.1] } },
  { beat: 3, hip: [0.03, -0.055, 0.02],
    turns: { hips: [0.05, -0.34, 0.02], spine: [0.03, 0.08, -0.02], chest: [-0.03, 0.08, -0.01], neck: [0.03, 0.1, 0], head: [0.03, 0.12, 0.02] } },
  { beat: 4, hip: [0.105, -0.028, 0.01], right: { anchor: 'hips', at: [-0.2, 0.06, 0.1], elbow: OUT_R },
    turns: { hips: [0.03, -0.42, 0.19], spine: [0.02, 0.1, -0.16], chest: [-0.09, 0.14, -0.08], neck: [0, 0.12, 0.03], head: [-0.05, 0.18, 0.12] } },
  // cruza el frente con un paso y contrae: el cuerpo se junta antes de abrirse.
  { beat: 6, hip: [-0.06, -0.105, -0.03], feet: [[0.19, 0.06, 0.4], [-0.18, -0.02, -0.3]],
    left: { anchor: 'hips', at: [0.1, 0.13, 0.15], elbow: [1, -0.1, -0.1] }, right: { anchor: 'hips', at: [-0.09, 0.11, 0.155], elbow: [-1, -0.1, -0.1] },
    turns: { hips: [0.02, 0.22, -0.1], spine: [0.2, -0.05, 0.08], chest: [0.12, -0.06, 0.05], neck: [0.08, 0, 0], head: [0.12, -0.1, -0.06] } },
  // la onda sube desde la pelvis y termina con las manos en el pelo.
  { beat: 8, hip: [0.085, -0.02, 0.05],
    left: { anchor: 'head', at: [0.135, 0.075, 0], elbow: UP_L }, right: { anchor: 'head', at: [-0.128, 0.105, 0.015], elbow: UP_R },
    turns: { hips: [0.08, -0.12, 0.19], spine: [-0.1, 0.05, -0.16], chest: [-0.2, 0.06, -0.09], neck: [-0.08, -0.04, 0.05], head: [-0.17, -0.1, 0.15] } },
  { beat: 9, hip: [0.005, -0.07, 0.03],
    turns: { hips: [0.05, 0.08, 0.01], spine: [-0.03, 0, -0.01], chest: [-0.12, 0, 0], neck: [0, 0, 0], head: [-0.04, 0.02, 0.02] } },
  { beat: 10, hip: [-0.105, -0.03, 0.03], feet: [[0.15, 0.1, 0.65], [-0.17, -0.04, 0]],
    left: { anchor: 'head', at: [0.13, 0.115, 0.005], elbow: UP_L }, right: { anchor: 'head', at: [-0.135, 0.06, -0.01], elbow: UP_R },
    turns: { hips: [0.06, 0.36, -0.19], spine: [-0.06, -0.08, 0.16], chest: [-0.17, -0.1, 0.09], neck: [-0.04, -0.1, -0.05], head: [-0.09, -0.12, -0.14] } },
  // los brazos se abren y caen con su propio peso.
  { beat: 12, hip: [0.03, -0.005, 0.04], feet: [[0.2, 0.03, 0.4], [-0.19, -0.01, -0.35]],
    left: { anchor: 'chest', at: [0.5, 0.18, 0.12], elbow: [0.3, -1, -0.3] }, right: { anchor: 'chest', at: [-0.51, 0.04, 0.15], elbow: [-0.3, -1, -0.3] },
    turns: { hips: [0.05, 0.02, 0.05], spine: [-0.09, 0, -0.03], chest: [-0.24, 0.05, 0], neck: [-0.03, 0, 0], head: [-0.09, -0.05, 0.05] } },
  { beat: 14, hip: [-0.095, -0.06, -0.02],
    left: hang(1, 0.29, 0.05), right: handOnHipR,
    turns: { hips: [0.02, 0.2, -0.17], spine: [0.08, -0.05, 0.14], chest: [0.02, -0.1, 0.08], neck: [0.06, 0, 0], head: [0.1, -0.06, -0.08] } },
  // una mano sube al cuello mientras la otra encuentra la cadera.
  { beat: 16, hip: [0.1, -0.03, 0.015], feet: [[0.15, -0.04, 0], [-0.15, 0.11, -0.65]],
    left: handOnHip, right: collarbone,
    turns: { hips: [0.04, -0.36, 0.18], spine: [0, 0.08, -0.15], chest: [-0.1, 0.1, -0.08], neck: [0, 0.12, 0.02], head: [-0.03, 0.14, 0.12] } },
  { beat: 17, hip: [0.03, -0.06, 0.02],
    turns: { hips: [0.05, -0.28, 0.03], spine: [0.03, 0.06, -0.03], chest: [-0.04, 0.06, -0.02], neck: [0.03, 0.08, 0], head: [0.04, 0.08, 0.03] } },
  { beat: 18, hip: [0.105, -0.028, 0.015], right: { anchor: 'chest', at: [-0.09, 0.02, 0.16], elbow: [-1, -0.7, 0] },
    turns: { hips: [0.03, -0.38, 0.19], spine: [0, 0.08, -0.16], chest: [-0.1, 0.12, -0.08], neck: [0, 0.12, 0.03], head: [-0.02, 0.14, 0.1] } },
  // pose de escenario: peso en una pierna, rodilla libre adelante y menton arriba.
  { beat: 20, hip: [0.095, -0.014, 0.01], feet: [[0.1, -0.04, 0.05], [-0.13, 0.13, -0.5]], right: hang(-1, 0.27, 0.05),
    turns: { hips: [0.02, -0.28, 0.18], spine: [-0.02, 0.08, -0.15], chest: [-0.11, 0.1, -0.08], neck: [-0.01, 0.08, 0.02], head: [-0.07, 0.08, 0.1] } },
  { beat: 22, hip: [0.045, -0.034, 0.016], right: hang(-1, 0.25, 0.07),
    turns: { hips: [0.03, -0.2, 0.07], spine: [0, 0.05, -0.06], chest: [-0.07, 0.06, -0.03], head: [-0.01, 0.06, 0.04] } },
  { beat: 24, hip: [0.098, -0.016, 0.006], right: hang(-1, 0.28, 0.04),
    turns: { hips: [0.02, -0.3, 0.18], spine: [-0.01, 0.08, -0.15], chest: [-0.11, 0.1, -0.08], head: [-0.05, -0.04, 0.09] } },
  // acomoda el pelo sin perder el pulso y vuelve a la pose.
  { beat: 26, hip: [0.04, -0.036, 0.016], right: { anchor: 'head', at: [-0.13, 0, 0.085], elbow: [-1, -0.6, 0.35] },
    turns: { hips: [0.03, -0.2, 0.06], spine: [0, 0.05, -0.06], chest: [-0.08, 0.05, -0.03], head: [0.02, 0, 0.13] } },
  { beat: 28, hip: [0.096, -0.018, 0.008], right: { anchor: 'head', at: [-0.16, -0.15, 0.04], elbow: [-1, -0.7, 0.1] },
    turns: { hips: [0.02, -0.28, 0.17], spine: [-0.01, 0.07, -0.14], chest: [-0.1, 0.1, -0.07], head: [-0.05, 0.1, 0.05] } },
  { beat: 30, hip: [0.045, -0.032, 0.014], right: hang(-1, 0.26, 0.06),
    turns: { hips: [0.03, -0.2, 0.07], spine: [0, 0.05, -0.07], chest: [-0.07, 0.06, -0.03], head: [-0.02, 0.12, 0.05] } },
  { beat: 32, hip: [0.095, -0.014, 0.01], right: hang(-1, 0.27, 0.05),
    turns: { hips: [0.02, -0.28, 0.18], spine: [-0.02, 0.08, -0.15], chest: [-0.11, 0.1, -0.08], head: [-0.07, 0.08, 0.1] } },
];
