import type { PoseWriter } from './PoseWriter';

/** salto: rodilla delantera arriba al subir, y al caer las piernas buscan el piso. */
export function airPose(pose: PoseWriter, velocityY: number, time: number): void {
  const rise = Math.max(-1, Math.min(1, velocityY / 10)) * 0.5 + 0.5;
  const fall = 1 - rise;
  const paddle = Math.sin(time * 7) * 0.05;
  pose.releaseHands();
  pose.turn('hips', 0.1 - fall * 0.12, 0.16 * rise, 0.03);
  pose.turn('spine', 0.02 + rise * 0.1, -0.1 * rise);
  pose.turn('chest', -0.12 + fall * 0.12, -0.2 * rise);
  pose.turn('neck', -0.06);
  pose.turn('head', -0.1 + fall * 0.32, 0.12);
  pose.turn('thighL', -0.5 - rise * 0.95 + paddle, 0, 0.04);
  pose.turn('shinL', 0.55 + rise * 0.95);
  pose.turn('footL', 0.3 + rise * 0.2);
  pose.turn('thighR', 0.42 * rise - 0.18 * fall - paddle, 0, -0.05);
  pose.turn('shinR', 0.5 + rise * 0.45);
  pose.turn('footR', 0.45);
  pose.turn('upperArmL', 0.55 * rise - 0.15, 0, 0.12 + fall * 0.85);
  pose.turn('foreArmL', -0.75 + fall * 0.25, 0, fall * 0.2);
  pose.turn('handL', 0.2, 0, -0.15);
  pose.turn('upperArmR', -0.75 * rise - 0.12 * fall, 0, -0.1 - fall * 0.68);
  pose.turn('foreArmR', -0.85 + fall * 0.2, 0, -fall * 0.2);
  pose.turn('handR', 0.2, 0, 0.15);
  // en el aire los hombros suben con la caida.
  for (const side of [0, 1] as const) pose.shoulder(side, 0, fall * 0.014, 0);
}

export function hurtPose(pose: PoseWriter): void {
  pose.releaseHands();
  pose.turn('spine', -0.25, 0.14, 0.05);
  pose.turn('chest', -0.28, 0.18, 0.06);
  pose.turn('neck', -0.1);
  pose.turn('head', -0.25, -0.18, -0.08);
  pose.turn('upperArmL', -0.9, 0, 0.5);
  pose.turn('foreArmL', -0.6);
  pose.turn('upperArmR', -0.6, 0, -0.62);
  pose.turn('foreArmR', -0.42);
  pose.turn('thighL', -0.6);
  pose.turn('shinL', 0.7);
  pose.turn('thighR', 0.12);
  pose.turn('shinR', 0.32);
}

/** pecho abierto y cabeza atras mientras cae la pintura; las manos la acompanan sin ser espejo. */
export function transformPose(pose: PoseWriter, time: number): void {
  const wave = Math.sin(time * 4.4);
  pose.releaseHands();
  pose.shiftHip(0.018 * wave, -0.012, 0.03);
  pose.foot(0, 0.13, 0.05, 0.25);
  pose.foot(1, -0.12, -0.06, -0.3, 0.08);
  pose.turn('hips', -0.04, 0.06 * wave, 0.05 * wave);
  pose.turn('spine', -0.1, 0, -0.05 * wave);
  pose.turn('chest', -0.2, -0.05 * wave, -0.03 * wave);
  pose.turn('neck', -0.1);
  pose.turn('head', -0.24, 0.08, 0.08 * wave);
  pose.turn('upperArmL', 0.1, 0, 0.3 + wave * 0.06);
  pose.turn('foreArmL', -0.42, 0, 0.18);
  pose.turn('handL', 0.1, 0, 0.3);
  pose.turn('upperArmR', 0.22, 0, -0.12 + wave * 0.05);
  pose.turn('foreArmR', -0.6, 0, -0.12);
  pose.turn('handR', 0.1, 0, -0.24);
  for (const side of [0, 1] as const) pose.shoulder(side, 0, 0.008, -0.026);
}
