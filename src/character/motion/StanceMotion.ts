import { randomRange } from '../../core/math';
import { breathe, drift, minimumJerk, pulse, Wander } from './curves';
import { atHair, atNails, mirrored, onHip, type HandKey } from './danceSteps';
import type { PoseWriter, Side } from './PoseWriter';

const BREATH_PERIOD = 3.9;
const HIP = [onHip, mirrored(onHip)] as const;
const HAIR = [atHair, mirrored(atHair)] as const;
const NAILS = [atNails, mirrored(atNails)] as const;
type Gesture = 'none' | 'handOnHip' | 'touchHair' | 'rollShoulders' | 'seeNails';
const GESTURE_TIME: Readonly<Record<Gesture, number>> = { none: 0, handOnHip: 5.2, touchHair: 2.7, rollShoulders: 2.4, seeNails: 4.4 };
const GESTURES: readonly Gesture[] = ['handOnHip', 'rollShoulders', 'touchHair', 'handOnHip'];
/** en el menu se la ve de cerca y no hay apuro: suma mirarse las unas. */
const MENU_GESTURES: readonly Gesture[] = ['handOnHip', 'seeNails', 'touchHair', 'rollShoulders'];

/**
 * persona esperando: descansa sobre una pierna, cada tanto pasa el peso a la otra,
 * mira alrededor y acomoda los brazos. los tiempos son al azar para que no se lea un ciclo.
 */
export class StanceMotion {
  /** uno es todo el peso en la pierna izquierda y menos uno en la derecha. */
  private readonly side = new Wander();
  private readonly gazeYaw = new Wander();
  private readonly gazePitch = new Wander();
  private nextShift = 0;
  private nextGaze = 1.2;
  private nextGesture = 6;
  private gesture: Gesture = 'none';
  private gestureClock = 0;
  private gestureCount = 0;
  /** mano del gesto en curso: se decide al empezar, porque el peso puede cambiar de pierna a mitad de camino. */
  private gestureSide: Side = 0;
  private leaning: 1 | -1 = 1;
  /** cierre extra de los dedos de cada mano durante un gesto. */
  readonly squeeze: [number, number] = [0, 0];
  /** cuanto muestra la mano cada lado: los dedos se ordenan como para una foto. */
  readonly show: [number, number] = [0, 0];

  /** peso sobre cada pierna, entre menos uno y uno. */
  get load(): number {
    return this.side.value;
  }

  /** al quedarse quieta vuelve a apoyarse sobre la pierna que freno el cuerpo. */
  settle(side: 1 | -1): void {
    this.leaning = side;
    this.side.go(side * 0.8, 1.15);
    this.nextShift = randomRange(4, 7);
    this.nextGesture = Math.max(this.nextGesture, 3.5);
    this.gesture = 'none';
  }

  /** presenting indica que posa en el menu. */
  write(pose: PoseWriter, presenting: boolean, time: number, delta: number): void {
    this.schedule(presenting ? MENU_GESTURES : GESTURES, delta);
    const w = this.side.update(delta);
    const breath = breathe(time, BREATH_PERIOD);
    const load = Math.abs(w);
    // mientras el peso cruza de una pierna a la otra, las rodillas ceden un poco.
    pose.shiftHip(0.052 * w + drift(time, 3) * 0.004, 0.012 - 0.014 * (1 - load) + breath * 0.0015, -0.006 + drift(time, 8) * 0.004);
    // la cadera sube del lado que carga y el torso se quiebra al reves para no caerse.
    pose.turn('hips', 0.035, -0.07 * w, 0.105 * w);
    pose.turn('spine', 0.002 - breath * 0.012, 0.03 * w, -0.09 * w);
    pose.turn('chest', -0.062 - breath * 0.026, 0.05 * w, -0.042 * w);
    this.writeFeet(pose, w);
    this.writeArms(pose, time, w, breath);
    this.writeHead(pose, time, delta, w, breath);
    this.writeGesture(pose);
  }

  private schedule(gestures: readonly Gesture[], delta: number): void {
    this.nextShift -= delta;
    this.nextGaze -= delta;
    this.nextGesture -= delta;
    this.gestureClock += delta;
    // con una mano apoyada no se cambia de pierna: la cadera se correria debajo de la palma.
    if (this.nextShift <= 0 && this.gesture === 'none') {
      this.leaning = this.leaning === 1 ? -1 : 1;
      this.side.go(this.leaning * randomRange(0.65, 1), randomRange(1.3, 1.9));
      this.nextShift = randomRange(5, 10);
    }
    if (this.nextGaze <= 0) {
      const wide = Math.random() < 0.3;
      const time = randomRange(0.55, 0.95);
      this.gazeYaw.go(randomRange(-1, 1) * (wide ? 0.42 : 0.16), time);
      this.gazePitch.go(randomRange(-0.05, 0.08), time);
      this.nextGaze = randomRange(1.8, 4.6);
    }
    if (this.gesture !== 'none' && this.gestureClock > GESTURE_TIME[this.gesture]) this.gesture = 'none';
    if (this.nextGesture <= 0 && this.side.settled) {
      this.gesture = gestures[this.gestureCount++ % gestures.length];
      this.gestureClock = 0;
      // la mano libre es la del lado que no carga peso.
      this.gestureSide = this.leaning === 1 ? 1 : 0;
      this.nextGesture = GESTURE_TIME[this.gesture] + randomRange(5, 11);
    }
  }

  /** la pierna libre se adelanta y se abre: nunca quedan los dos pies en linea. */
  private writeFeet(pose: PoseWriter, w: number): void {
    const freeRight = Math.max(0, w);
    const freeLeft = Math.max(0, -w);
    pose.foot(0, 0.09 + 0.035 * freeLeft, 0.095 * freeLeft - 0.03 * freeRight, 0.14 + 0.22 * freeLeft, 0.05 * freeLeft);
    pose.foot(1, -0.09 - 0.035 * freeRight, 0.095 * freeRight - 0.03 * freeLeft, -0.14 - 0.22 * freeRight, 0.05 * freeRight);
  }

  /** brazos sueltos: el del lado cargado cuelga pegado y el otro queda apenas abierto. */
  private writeArms(pose: PoseWriter, time: number, w: number, breath: number): void {
    const loose = drift(time, 7) * 0.022;
    pose.turn('upperArmL', 0.05 + loose, 0, -0.38 + 0.05 * w + breath * 0.012);
    pose.turn('foreArmL', -0.26 + loose, 0.1, -0.08);
    pose.turn('handL', -0.07, 0, 0.05 + loose);
    pose.turn('upperArmR', 0.0 - loose, 0, 0.36 + 0.05 * w - breath * 0.012);
    pose.turn('foreArmR', -0.18 - loose, -0.1, 0.08);
    pose.turn('handR', -0.05, 0, -0.07 - loose);
    pose.shoulder(0, 0, -0.004 + breath * 0.006 - 0.003 * w, -0.004);
    pose.shoulder(1, 0, -0.004 + breath * 0.006 + 0.003 * w, -0.004);
  }

  private writeHead(pose: PoseWriter, time: number, delta: number, w: number, breath: number): void {
    const yaw = this.gazeYaw.update(delta) + drift(time, 5) * 0.015;
    const pitch = this.gazePitch.update(delta);
    // cuello y cabeza siguen la misma linea que el pecho: si cada uno se inclina para su lado, se ve torcido.
    // la mirada reparte el giro entre cuello, cabeza y una parte minima del pecho.
    pose.add('chest', 0, yaw * 0.12);
    pose.turn('neck', 0.03 + breath * 0.012 + pitch * 0.3, yaw * 0.45, 0.008 * w);
    pose.turn('head', 0.005 - breath * 0.008 + pitch * 0.7, yaw * 0.46, 0.012 * w + drift(time, 2) * 0.008);
  }

  private writeGesture(pose: PoseWriter): void {
    this.squeeze.fill(0);
    this.show.fill(0);
    if (this.gesture === 'none') return;
    const total = GESTURE_TIME[this.gesture];
    const amount = minimumJerk(this.gestureClock / 0.75) * (1 - minimumJerk((this.gestureClock - total + 0.85) / 0.85));
    const side = this.gestureSide;
    const out = side === 0 ? 1 : -1;
    if (this.gesture === 'handOnHip') {
      this.rest(pose, side, HIP[side], amount);
    } else if (this.gesture === 'touchHair') {
      const slide = minimumJerk((this.gestureClock - 0.7) / 1.2);
      this.rest(pose, side, HAIR[side], amount);
      const goal = pose.hands[side].position;
      goal.set(goal.x + out * 0.035 * slide, goal.y - 0.05 * slide, goal.z + 0.02 * slide);
      // los dedos entran abiertos y se cierran sobre el mechon mientras bajan.
      this.squeeze[side] = amount * (slide * 0.3 - 0.06);
      pose.add('head', 0.03 * amount, 0, -out * 0.09 * amount);
    } else if (this.gesture === 'seeNails') {
      this.rest(pose, side, NAILS[side], amount);
      this.show[side] = amount;
      // a mitad de camino recoge los dedos y los vuelve a abrir: asi se miran las unas.
      this.squeeze[side] = amount * pulse(this.gestureClock, 1.1, 1.9, 3) * 0.42;
      pose.add('neck', 0.1 * amount, out * 0.06 * amount);
      pose.add('head', 0.17 * amount, out * 0.1 * amount, -out * 0.05 * amount);
    } else {
      const roll = this.gestureClock * 2.6;
      for (const each of [0, 1] as const) pose.shoulder(each, 0, Math.sin(roll) * 0.017 * amount, -Math.cos(roll) * 0.017 * amount);
      pose.add('neck', 0.05 * amount, 0, Math.sin(roll * 0.5) * 0.13 * amount);
    }
  }

  private rest(pose: PoseWriter, side: Side, { anchor, at, elbow, fingers, palm }: HandKey, amount: number): void {
    pose.reach(side, anchor, at, elbow, amount);
    if (fingers && palm) pose.face(side, anchor, fingers, palm);
  }
}
