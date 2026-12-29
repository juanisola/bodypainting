import type { BoneName } from '../skeletonSpec';
import type { Anchor } from './PoseWriter';

type Triple = readonly [number, number, number];

/** destino de una mano: ancla, posicion y hacia donde apunta el codo. */
export interface HandKey {
  readonly anchor: Anchor;
  readonly at: Triple;
  readonly elbow: Triple;
  /** flexion hacia la palma, desvio y giro de la muneca, en radianes. */
  readonly wrist?: Triple;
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
export const LOOP_START = 24;

const mirrored = ({ anchor, at: [x, y, z], elbow: [ex, ey, ez], wrist }: HandKey): HandKey => ({ anchor, at: [-x, y, z], elbow: [-ex, ey, ez], wrist });
const both = (key: HandKey): Pick<DanceKey, 'left' | 'right'> => ({ left: key, right: mirrored(key) });

// posiciones de la mano izquierda; la derecha usa el espejo.
const swingFront: HandKey = { anchor: 'chest', at: [0.13, -0.1, 0.27], elbow: [0.9, -0.8, -0.3], wrist: [-0.25, 0, 0.2] };
const swingBack: HandKey = { anchor: 'hips', at: [0.3, 0.12, -0.06], elbow: [0.6, 0.1, -1], wrist: [0.15, 0, 0] };
const onHip: HandKey = { anchor: 'hips', at: [0.158, 0.075, 0.03], elbow: [1, -0.15, -0.5] };
const reachOut: HandKey = { anchor: 'chest', at: [0.5, 0.16, 0.16], elbow: [0.3, -1, -0.3], wrist: [-0.45, 0, 0.3] };
const overhead: HandKey = { anchor: 'head', at: [0.2, 0.36, 0.05], elbow: [1, 0.1, -0.1], wrist: [-0.35, 0.1, 0.2] };
const overheadOut: HandKey = { anchor: 'head', at: [0.34, 0.27, 0.05], elbow: [1, -0.1, -0.1], wrist: [0.3, 0.1, 0.1] };
const atHair: HandKey = { anchor: 'head', at: [0.14, 0.07, 0.02], elbow: [1, 0.35, 0.25] };
const crossed: HandKey = { anchor: 'chest', at: [-0.05, 0.02, 0.21], elbow: [0.9, -0.8, 0.1], wrist: [0.2, 0, 0] };
const atLips: HandKey = { anchor: 'head', at: [0.035, -0.17, 0.15], elbow: [0.8, -1, 0.1], wrist: [0.15, 0, 0.5] };
const blown: HandKey = { anchor: 'chest', at: [0.24, 0.17, 0.47], elbow: [0.5, -1, 0], wrist: [-0.55, 0, 0.5] };

/**
 * secuencia propia con el vocabulario de un cierre de show: pasos al costado, ola de brazos,
 * latigazo de pelo, manos arriba y beso a la camara.
 * cada gesto se prepara un pulso antes en sentido contrario y el peso siempre viaja con los pies.
 */
export const DANCE_KEYS: readonly DanceKey[] = [
  // entra al ritmo: dos pasos al costado con los brazos sueltos y cruzados respecto de las piernas.
  { beat: 0, hip: [0, -0.02, 0], feet: [[0.1, 0.02, 0.2], [-0.1, -0.02, -0.2]], left: swingBack, right: mirrored(swingBack),
    turns: { hips: [0.02, 0, 0], spine: [0.03, 0, 0], chest: [0, 0, 0], neck: [0.06, 0, 0], head: [0.1, 0, 0] } },
  { beat: 1, hip: [0.1, -0.045, 0], feet: [[0.22, 0.02, 0.35], [-0.1, -0.02, -0.15]], left: swingBack, right: mirrored(swingFront),
    turns: { hips: [0.04, 0.2, 0.13], spine: [0.02, -0.06, -0.1], chest: [-0.04, -0.2, -0.1], neck: [0, 0.03, 0.02], head: [-0.02, 0.02, 0.08] } },
  { beat: 2, hip: [0.12, -0.02, 0.01], feet: [[0.2, 0.02, 0.3], [0.02, 0.05, -0.2]] },
  { beat: 3, hip: [-0.1, -0.05, 0], feet: [[0.1, -0.02, 0.15], [-0.22, 0.02, -0.35]], left: swingFront, right: mirrored(swingBack),
    turns: { hips: [0.04, -0.2, -0.13], spine: [0.02, 0.06, 0.1], chest: [-0.04, 0.2, 0.1], neck: [0, -0.03, -0.02], head: [-0.02, -0.02, -0.08] } },
  // junta los brazos adelante: es la preparacion de la ola.
  { beat: 4, hip: [-0.03, -0.075, -0.02], feet: [[0.17, 0.04, 0.35], [-0.17, 0, -0.3]], left: crossed, right: mirrored(crossed),
    turns: { hips: [0.05, 0.06, -0.03], spine: [0.13, 0, 0.03], chest: [0.1, 0.04, 0.03], neck: [0.08, 0, 0], head: [0.16, -0.1, -0.05] } },
  // la ola sale por el brazo derecho, vuelve por el pecho y termina en el izquierdo.
  { beat: 5.5, hip: [-0.095, -0.02, 0.02], right: mirrored(reachOut),
    turns: { hips: [0.03, -0.14, -0.16], spine: [-0.04, -0.05, 0.13], chest: [-0.1, -0.16, 0.12], neck: [0, -0.12, -0.02], head: [-0.05, -0.28, -0.1] } },
  { beat: 7, hip: [0.095, -0.02, 0.02], left: reachOut, right: mirrored(crossed),
    turns: { hips: [0.03, 0.14, 0.16], spine: [-0.04, 0.05, -0.13], chest: [-0.1, 0.16, -0.12], neck: [0, 0.12, 0.02], head: [-0.05, 0.28, 0.1] } },
  // baja con todo el torso y tira el pelo hacia atras al subir.
  { beat: 8.5, hip: [0.02, -0.13, -0.09], feet: [[0.2, 0.02, 0.45], [-0.2, 0.02, -0.45]], left: onHip, right: mirrored(onHip),
    turns: { hips: [0.22, 0.1, 0.02], spine: [0.24, 0.04, 0], chest: [0.2, 0.05, 0.02], neck: [0.16, 0.05, 0.05], head: [0.3, 0.12, 0.12] } },
  { beat: 9.5, hip: [-0.02, -0.01, 0.05],
    turns: { hips: [-0.02, -0.05, -0.04], spine: [-0.1, 0, 0.03], chest: [-0.16, -0.04, 0.03], neck: [-0.1, -0.06, -0.02], head: [-0.22, -0.14, -0.1] } },
  { beat: 10.5, hip: [-0.09, -0.03, 0.02], ...both(atHair),
    turns: { hips: [0.03, 0.12, -0.15], spine: [-0.03, -0.04, 0.12], chest: [-0.13, -0.05, 0.08], neck: [0, -0.03, -0.02], head: [-0.05, -0.05, -0.12] } },
  // manos arriba de lado a lado, como quien lleva a todo el publico.
  { beat: 12, hip: [0.1, -0.035, 0.01], feet: [[0.21, 0.01, 0.35], [-0.16, 0, -0.25]], left: overheadOut, right: mirrored(overhead),
    turns: { hips: [0.03, 0.05, 0.16], spine: [-0.02, 0.02, -0.13], chest: [-0.08, 0.04, -0.13], neck: [0, 0.02, 0.03], head: [-0.05, 0.06, 0.13] } },
  { beat: 14, hip: [-0.1, -0.035, 0.01], feet: [[0.16, 0, 0.25], [-0.21, 0.01, -0.35]], left: overhead, right: mirrored(overheadOut),
    turns: { hips: [0.03, -0.05, -0.16], spine: [-0.02, -0.02, 0.13], chest: [-0.08, -0.04, 0.13], neck: [0, -0.02, -0.03], head: [-0.05, -0.06, -0.13] } },
  { beat: 16, hip: [0.1, -0.035, 0.01], left: overheadOut, right: mirrored(overhead),
    turns: { hips: [0.03, 0.05, 0.16], spine: [-0.02, 0.02, -0.13], chest: [-0.08, 0.04, -0.13], neck: [0, 0.02, 0.03], head: [-0.05, 0.06, 0.13] } },
  // los brazos caen con su peso y una mano encuentra la cadera.
  { beat: 17.5, hip: [0.03, -0.07, 0], feet: [[0.14, -0.03, 0.1], [-0.15, 0.09, -0.5]], left: onHip, right: mirrored(swingBack),
    turns: { hips: [0.04, -0.2, 0.05], spine: [0.07, 0.05, -0.04], chest: [0.04, 0.08, -0.02], neck: [0.06, 0.06, 0], head: [0.08, 0.06, 0.04] } },
  // beso a la camara: la mano sube, espera un pulso y sale con todo el cuerpo detras.
  { beat: 19, hip: [0.085, -0.025, -0.01], right: mirrored(atLips),
    turns: { hips: [0.02, -0.26, 0.15], spine: [0.02, 0.08, -0.12], chest: [-0.02, 0.1, -0.06], neck: [0.02, 0.08, 0.02], head: [0.03, 0.08, 0.1] } },
  { beat: 20, hip: [0.09, -0.03, -0.015], right: mirrored(atLips) },
  { beat: 21.5, hip: [0.05, -0.02, 0.06], right: mirrored(blown),
    turns: { hips: [0.05, -0.12, 0.1], spine: [0.03, 0, -0.07], chest: [-0.05, -0.05, -0.04], neck: [-0.04, 0.05, 0], head: [-0.06, 0.06, 0.06] } },
  { beat: 22.5, hip: [0.055, -0.03, 0.05], right: mirrored(blown) },
  // pose de cierre: peso en una pierna, rodilla libre y el ritmo todavia en los hombros.
  { beat: 24, hip: [0.095, -0.016, 0.01], feet: [[0.1, -0.04, 0.05], [-0.14, 0.13, -0.5]], left: onHip, right: mirrored(swingBack),
    turns: { hips: [0.02, -0.26, 0.17], spine: [-0.02, 0.08, -0.14], chest: [-0.08, 0.1, -0.07], neck: [-0.01, 0.08, 0.02], head: [-0.05, 0.08, 0.1] } },
  { beat: 26, hip: [0.04, -0.045, 0.015], right: mirrored(swingFront),
    turns: { hips: [0.03, -0.16, 0.04], spine: [0, 0.05, -0.04], chest: [-0.05, 0.02, -0.02], neck: [0.01, 0.06, 0], head: [0, 0.04, 0.02] } },
  { beat: 28, hip: [0.098, -0.018, 0.008], right: mirrored(atHair),
    turns: { hips: [0.02, -0.28, 0.17], spine: [-0.01, 0.08, -0.14], chest: [-0.09, 0.1, -0.07], neck: [0, 0.08, 0.02], head: [-0.03, 0.02, 0.13] } },
  { beat: 30, hip: [0.045, -0.04, 0.014], right: mirrored(reachOut),
    turns: { hips: [0.03, -0.16, 0.05], spine: [0, 0.05, -0.05], chest: [-0.06, 0, -0.02], neck: [0, 0.05, 0], head: [-0.02, -0.06, 0.03] } },
  { beat: 32, hip: [0.095, -0.016, 0.01], left: onHip, right: mirrored(swingBack),
    turns: { hips: [0.02, -0.26, 0.17], spine: [-0.02, 0.08, -0.14], chest: [-0.08, 0.1, -0.07], neck: [-0.01, 0.08, 0.02], head: [-0.05, 0.08, 0.1] } },
];
