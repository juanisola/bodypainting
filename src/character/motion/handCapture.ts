/** tres valores por dedo (nudillo, falange del medio y abanico, en radianes) y cuanto confiar en la lectura. */
export const HAND_SIZE = 16;
const TRUST = HAND_SIZE - 1;
/** la punta acompana a la falange del medio: comparten tendon y en el video no se llega a distinguir. el pulgar dobla parejo. */
const TIP_SHARE = 0.62;

/** dedos leidos del video para una mano; weight cero la deja con los gestos propios. */
export interface HandCapture {
  readonly values: Float32Array;
  weight: number;
}

export const createCapture = (): HandCapture => ({ values: new Float32Array(HAND_SIZE), weight: 0 });

/** peso real: donde ella se tapa la mano o sale movida no hay lectura y mandan los gestos. */
export const trust = ({ values, weight }: HandCapture): number => weight * values[TRUST];

/** angulo de una falange, contado desde la pose de modelado. */
export const linkAngle = ({ values }: HandCapture, finger: number, link: number): number =>
  link === 2 ? values[finger * 3 + 1] * (finger === 0 ? 1 : TIP_SHARE) : values[finger * 3 + link];

export const fanAngle = ({ values }: HandCapture, finger: number): number => values[finger * 3 + 2];
