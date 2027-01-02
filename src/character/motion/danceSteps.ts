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
  /** direccion de los dedos y de la palma, para las manos que se apoyan en el cuerpo. */
  readonly fingers?: Triple;
  readonly palm?: Triple;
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
export const BEAT_SECONDS = 60 / 120;
/**
 * pulsos que dura la captura: ocho compases y tres pulsos para volver de frente. el video original va a 120, igual que el juego;
 * los cortes de camara y la parte del piso se reemplazaron por pasos de union de un pulso y medio.
 */
export const DANCE_BEATS = 35;
/** costado y frente, en metros, donde arranca: el baile avanza hacia el publico y asi queda centrado en la cabina. */
export const DANCE_START = [0, -0.54] as const;

/** pulsos en que cada mano, izquierda y derecha, va cerrada; la captura no trae los dedos. */
export const FISTS: readonly (readonly (readonly [number, number])[])[] = [
  [[16.8, 21.1], [23.9, 25.7], [27.7, 29.8]],
  [[25, 25.7], [27.7, 29.8]],
];

const flip = ([x, y, z]: Triple): Triple => [-x, y, z];
export const mirrored = ({ anchor, at, elbow, wrist, fingers, palm }: HandKey): HandKey => ({
  anchor, at: flip(at), elbow: flip(elbow), wrist, fingers: fingers && flip(fingers), palm: palm && flip(palm),
});

// posiciones de la mano izquierda; la derecha usa el espejo.
const swingFront: HandKey = { anchor: 'chest', at: [0.13, -0.1, 0.27], elbow: [0.9, -0.8, -0.3], wrist: [-0.25, 0, 0.2] };
const swingBack: HandKey = { anchor: 'hips', at: [0.3, 0.12, -0.06], elbow: [0.6, 0.1, -1], wrist: [0.15, 0, 0] };
/** la palma mira al cuerpo y los dedos siguen el borde de la cadera hacia adelante y abajo. */
export const onHip: HandKey = { anchor: 'hips', at: [0.225, 0.1, 0], elbow: [1, -0.15, -0.55], fingers: [-0.05, -0.45, 0.85], palm: [-0.9, -0.2, -0.3] };
const reachOut: HandKey = { anchor: 'chest', at: [0.5, 0.16, 0.16], elbow: [0.3, -1, -0.3], wrist: [-0.45, 0, 0.3] };
/** los dedos apuntan arriba y atras, al costado del pelo: siguiendo el antebrazo cruzarian la cara. */
export const atHair: HandKey = { anchor: 'head', at: [0.166, -0.019, 0.02], elbow: [1, -0.7, 0.35], fingers: [0, 0.9, -0.4], palm: [-1, 0, -0.2] };

/** mano a la altura del pecho, dorso al frente y dedos hacia arriba: se mira las unas. */
export const atNails: HandKey = { anchor: 'chest', at: [0.17, -0.005, 0.28], elbow: [0.75, -1, -0.1], fingers: [-0.3, 0.9, 0.15], palm: [-0.35, -0.1, -0.9] };

/** balanceo que sigue a la captura: vuelve a empezar y puede durar lo que haga falta. */
export const DANCE_KEYS: readonly DanceKey[] = [
  // pose de cierre: peso en una pierna, rodilla libre y el ritmo todavia en los hombros.
  { beat: 0, hip: [0.095, -0.016, 0.01], feet: [[0.1, -0.04, 0.05], [-0.14, 0.13, -0.5]], left: onHip, right: mirrored(swingBack),
    turns: { hips: [0.02, -0.26, 0.17], spine: [-0.02, 0.08, -0.14], chest: [-0.08, 0.1, -0.07], neck: [-0.01, 0.08, 0.02], head: [-0.05, 0.08, 0.1] } },
  { beat: 2, hip: [0.04, -0.045, 0.015], right: mirrored(swingFront),
    turns: { hips: [0.03, -0.16, 0.04], spine: [0, 0.05, -0.04], chest: [-0.05, 0.02, -0.02], neck: [0.01, 0.06, 0], head: [0, 0.04, 0.02] } },
  { beat: 4, hip: [0.098, -0.018, 0.008], right: mirrored(atHair),
    turns: { hips: [0.02, -0.28, 0.17], spine: [-0.01, 0.08, -0.14], chest: [-0.09, 0.1, -0.07], neck: [0, 0.08, 0.02], head: [-0.03, 0.02, 0.13] } },
  { beat: 6, hip: [0.045, -0.04, 0.014], right: mirrored(reachOut),
    turns: { hips: [0.03, -0.16, 0.05], spine: [0, 0.05, -0.05], chest: [-0.06, 0, -0.02], neck: [0, 0.05, 0], head: [-0.02, -0.06, 0.03] } },
  { beat: 8, hip: [0.095, -0.016, 0.01], feet: [[0.1, -0.04, 0.05], [-0.14, 0.13, -0.5]], left: onHip, right: mirrored(swingBack),
    turns: { hips: [0.02, -0.26, 0.17], spine: [-0.02, 0.08, -0.14], chest: [-0.08, 0.1, -0.07], neck: [-0.01, 0.08, 0.02], head: [-0.05, 0.08, 0.1] } },
];
