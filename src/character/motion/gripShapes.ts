/** dedos en orden: pulgar, indice, mayor, anular y menique. */
export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;

/** cinco valores, uno por dedo. */
type PerFinger = readonly [number, number, number, number, number];

/** gesto de la mano: cuanto cierra cada dedo, en radianes del nudillo, y cuanto se separa del mayor. */
export interface GripShape {
  readonly curl: PerFinger;
  readonly spread: PerFinger;
}

/**
 * ningun gesto usa el mismo valor en dos dedos: el menique siempre cierra mas que el indice,
 * porque comparte tendon con el anular y descansa mas adentro de la palma.
 * el orden importa: cada gesto se mezcla encima de los anteriores.
 */
export const GRIPS = {
  relaxed: { curl: [0.12, 0.16, 0.24, 0.32, 0.38], spread: [0.04, 0.05, 0, 0.02, 0.07] },
  /** puno flojo de quien corre: el pulgar apoya sobre el indice sin apretar. */
  run: { curl: [0.42, 0.72, 0.84, 0.92, 0.96], spread: [-0.05, 0.02, 0, 0, 0.02] },
  /** en el aire la mano busca equilibrio. */
  air: { curl: [0.02, 0.1, 0.18, 0.26, 0.28], spread: [0.18, 0.15, 0.01, 0.09, 0.2] },
  /** linea de baile: indice largo y el resto escalonado. */
  dance: { curl: [0.14, 0.06, 0.22, 0.3, 0.2], spread: [0.1, 0.08, 0, 0.03, 0.15] },
  /** puno cerrado, para los acentos que ella marca asi en el video. */
  fist: { curl: [0.62, 1.22, 1.3, 1.36, 1.4], spread: [-0.08, 0, 0, 0, 0] },
  /** apoyada sobre el cuerpo: los dedos se adaptan a la curva y no la atraviesan. */
  rest: { curl: [0.02, 0.1, 0.15, 0.21, 0.28], spread: [0.22, 0.07, 0, 0.04, 0.1] },
  /** tendones tensos: nudillos abiertos y puntas en garra. */
  tense: { curl: [0.2, 0.34, 0.42, 0.5, 0.56], spread: [0.2, 0.2, 0.02, 0.12, 0.26] },
  /** el golpe estira los dedos hacia afuera antes de que vuelvan solos. */
  burst: { curl: [-0.14, -0.1, -0.06, -0.02, 0.02], spread: [0.28, 0.24, 0.02, 0.14, 0.3] },
  hurt: { curl: [0.3, 0.5, 0.62, 0.7, 0.78], spread: [0.1, 0.12, 0, 0.06, 0.12] },
} as const satisfies Record<string, GripShape>;

export type GripName = keyof typeof GRIPS;

/** metros que avanza cada nudillo hacia la palma con el dedo cerrado: el metacarpo del menique es el mas movil. */
export const CUP = [0.003, 0, 0.001, 0.004, 0.0075] as const;
/**
 * rapidez con que cada dedo toma el gesto, segun cierre o abra. la diferencia separa los picos de velocidad
 * unos quince milesimos entre vecinos: con valores parecidos los cinco se mueven en bloque.
 */
export const CLOSE_RATE = [12, 15, 19, 25, 33] as const;
export const OPEN_RATE = [23, 33, 24, 18, 13] as const;

/** cuanto acompana cada falange al nudillo: la del medio dobla mas y la punta la sigue a medias. */
export const PHALANX_SHARE = [1, 1.18, 0.72] as const;
export const THUMB_SHARE = [0.55, 0.8, 1.05] as const;

/** topes de una mano real, contados desde la pose de modelado. */
export const PHALANX_LIMITS = [[-0.24, 1.35], [-0.04, 1.6], [-0.06, 1.05]] as const;

/** cada falange pesa menos que la anterior pero cuelga de ella: por eso llega despues. */
export const PHALANX_FREQUENCY = [17, 13.5, 11] as const;
export const PHALANX_DAMPING = [0.86, 0.74, 0.66] as const;
