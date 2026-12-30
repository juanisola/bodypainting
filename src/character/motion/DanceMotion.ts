import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math';
import { minimumJerk } from './curves';
import type { MotionClip } from '../MotionClip';
import { BEAT_SECONDS, DANCE_BEATS, DANCE_KEYS, FISTS, type DanceKey, type HandKey } from './danceSteps';
import type { PoseWriter, Side } from './PoseWriter';

/** cuanto tarda el movimiento en subir desde la pelvis, en pulsos. */
const TRAIL = { hips: 0, spine: 0.1, chest: 0.2, neck: 0.3, head: 0.42 } as const;
type DanceBone = keyof typeof TRAIL;
const BONES = Object.keys(TRAIL) as DanceBone[];
/** parte del recorrido en que la mano ya llego: el resto lo sostiene y se lee el acento. */
const ARRIVAL = 0.74;
/** pulsos que tarda la ultima pose de la captura en ceder al balanceo. */
const FADE_BEATS = 1.5;
const LOOP_BEATS = DANCE_KEYS[DANCE_KEYS.length - 1].beat;
const NO_WRIST = [0, 0, 0] as const;

/** canal numerico de tres valores con todos los momentos ya completos. */
interface Channel {
  readonly beats: readonly number[];
  readonly values: readonly (readonly number[])[];
}

function buildChannel(pick: (key: DanceKey) => readonly number[] | undefined): Channel {
  const keys = DANCE_KEYS.filter((key) => pick(key));
  return { beats: keys.map(({ beat }) => beat), values: keys.map((key) => pick(key)!) };
}

/** curva que pasa por cada momento sin detenerse: la pelvis nunca frena entre pulsos. */
function sample({ beats, values }: Channel, beat: number, out: THREE.Vector3): THREE.Vector3 {
  const last = beats.length - 1;
  let i = 0;
  while (i < last - 1 && beat >= beats[i + 1]) i++;
  const span = beats[i + 1] - beats[i];
  const t = Math.min(1, Math.max(0, (beat - beats[i]) / span));
  const before = Math.max(0, i - 1);
  const after = Math.min(last, i + 2);
  const t2 = t * t;
  const t3 = t2 * t;
  const axis = (k: number): number => {
    const a = values[i][k];
    const b = values[i + 1][k];
    const enter = ((b - values[before][k]) / (beats[i + 1] - beats[before])) * span * 0.8;
    const leave = ((values[after][k] - a) / (beats[after] - beats[i])) * span * 0.8;
    return a * (2 * t3 - 3 * t2 + 1) + b * (3 * t2 - 2 * t3) + enter * (t3 - 2 * t2 + t) + leave * (t3 - t2);
  };
  return out.set(axis(0), axis(1), axis(2));
}

/** baile del ascensor: movimiento capturado de un video de emilia y, al terminar, un balanceo sin fin. */
export class DanceMotion {
  /** pulso actual, para que dedos y rostro sigan la misma musica. */
  beat = 0;
  /** uno mientras manda la captura, que trae sus propios pies. */
  captured = 0;
  private readonly hip = buildChannel((key) => key.hip);
  private readonly turns = BONES.map((bone) => buildChannel((key) => key.turns?.[bone]));
  private readonly feet = [0, 1].map((side) => buildChannel((key) => key.feet?.[side]));
  private readonly hands = [
    DANCE_KEYS.filter((key) => key.left).map((key) => ({ beat: key.beat, hand: key.left! })),
    DANCE_KEYS.filter((key) => key.right).map((key) => ({ beat: key.beat, hand: key.right! })),
  ];
  private readonly scratch = new THREE.Vector3();
  private readonly turnScratch = new THREE.Quaternion();

  constructor(private readonly clip: MotionClip) {}

  /** uno mientras esa mano marca el paso con el puno; la suavidad la ponen los dedos. */
  fist(side: Side): number {
    return Number(FISTS[side].some(([from, to]) => this.beat >= from && this.beat < to));
  }

  write(pose: PoseWriter, seconds: number): void {
    this.beat = seconds / BEAT_SECONDS;
    this.captured = 1 - smoothstep(DANCE_BEATS, DANCE_BEATS + FADE_BEATS, this.beat);
    if (this.captured < 1) this.sway(pose, Math.max(0, this.beat - DANCE_BEATS) % LOOP_BEATS);
    if (this.captured > 0) this.writeClip(pose, seconds);
  }

  private writeClip(pose: PoseWriter, seconds: number): void {
    const phase = Math.min(0.9999, seconds / this.clip.duration);
    const weight = pose.weight;
    pose.weight *= this.captured;
    this.clip.blendInto(pose.turns, phase, pose.weight, this.turnScratch);
    this.clip.place(phase, this.scratch);
    pose.shiftHip(this.scratch.x, 0, this.scratch.z);
    pose.releaseHands();
    pose.weight = weight;
  }

  private sway(pose: PoseWriter, beat: number): void {
    // el golpe cae rapido y sube lento: una flexion pareja se ve como un resorte y no como baile.
    const hit = (1 - (beat % 1)) ** 2 * Math.min(1, (beat % 1) * 9);
    const hip = sample(this.hip, beat, this.scratch);
    pose.shiftHip(hip.x, hip.y - 0.024 * hit, hip.z);
    BONES.forEach((bone, index) => {
      const turn = sample(this.turns[index], Math.max(0, beat - TRAIL[bone]), this.scratch);
      pose.turn(bone, turn.x, turn.y, turn.z);
    });
    this.groove(pose, beat, hit);
    for (const side of [0, 1] as const) {
      const spot = sample(this.feet[side], beat, this.scratch);
      pose.foot(side, spot.x, spot.y, spot.z, 0.05 + 0.1 * hit);
      this.writeHand(pose, side, beat - 0.12);
    }
  }

  /** capa ritmica: pecho, hombros y cabeza marcan la musica debajo de cualquier gesto. */
  private groove(pose: PoseWriter, beat: number, hit: number): void {
    const sway = Math.sin(beat * Math.PI);
    pose.add('spine', 0.03 * hit, 0, 0.02 * sway);
    pose.add('chest', -0.075 * hit, 0.055 * sway, -0.025 * sway);
    pose.add('neck', 0.04 * hit, -0.03 * sway);
    pose.add('head', 0.05 * hit, -0.02 * sway, 0.03 * sway);
    for (const side of [0, 1] as const) {
      const turn = beat * Math.PI + side * Math.PI;
      pose.shoulder(side, 0, 0.013 * Math.sin(turn), 0.015 * Math.cos(turn));
    }
  }

  private writeHand(pose: PoseWriter, side: Side, beat: number): void {
    const keys = this.hands[side];
    let i = 0;
    while (i < keys.length - 2 && beat >= keys[i + 1].beat) i++;
    const from = keys[i];
    const to = keys[i + 1];
    const progress = (beat - from.beat) / (to.beat - from.beat);
    const travel = minimumJerk(progress / ARRIVAL);
    this.grip(pose, side, from.hand, to.hand, travel);
    this.bendWrist(pose, side, from.hand.wrist ?? NO_WRIST, to.hand.wrist ?? NO_WRIST, minimumJerk((progress - 0.12) / ARRIVAL), travel);
  }

  /** la muneca conduce: en el camino la mano cuelga y recien al llegar se despliega. */
  private bendWrist(pose: PoseWriter, side: Side, from: readonly number[], to: readonly number[], late: number, travel: number): void {
    const mirror = side === 0 ? -1 : 1;
    const flex = lerp(from[0], to[0], late) + 0.3 * Math.sin(travel * Math.PI);
    pose.turn(side === 0 ? 'handL' : 'handR', lerp(from[1], to[1], late), -mirror * lerp(from[2], to[2], late), mirror * flex);
  }

  private grip(pose: PoseWriter, side: Side, from: HandKey, to: HandKey, travel: number): void {
    pose.reach(side, from.anchor, from.at, from.elbow, 1);
    const goal = pose.hands[side];
    goal.nextAnchor = to.anchor;
    goal.next.fromArray(to.at);
    goal.nextElbow.fromArray(to.elbow);
    goal.travel = travel;
    // cada extremo orienta la palma en su mitad del viaje: en el medio la mano va suelta.
    const resting = travel < 0.5 ? from : to;
    if (resting.fingers && resting.palm) pose.face(side, resting.anchor, resting.fingers, resting.palm, from === to || (from.fingers && to.fingers) ? 1 : Math.abs(travel * 2 - 1));
  }
}
