import * as THREE from 'three';
import { minimumJerk } from './curves';
import { BEAT_SECONDS, DANCE_KEYS, LOOP_START, type DanceKey, type HandKey } from './danceSteps';
import type { PoseWriter, Side } from './PoseWriter';

/** cuanto tarda el movimiento en subir desde la pelvis, en pulsos. */
const TRAIL = { hips: 0, spine: 0.12, chest: 0.24, neck: 0.34, head: 0.46 } as const;
type DanceBone = keyof typeof TRAIL;
const BONES = Object.keys(TRAIL) as DanceBone[];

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

/** coreografia corta del ascensor: una frase con principio y cierre que despues queda en balanceo. */
export class DanceMotion {
  private readonly hip = buildChannel((key) => key.hip);
  private readonly turns = BONES.map((bone) => buildChannel((key) => key.turns?.[bone]));
  private readonly feet = [0, 1].map((side) => buildChannel((key) => key.feet?.[side]));
  private readonly hands = [
    DANCE_KEYS.filter((key) => key.left).map((key) => ({ beat: key.beat, hand: key.left! })),
    DANCE_KEYS.filter((key) => key.right).map((key) => ({ beat: key.beat, hand: key.right! })),
  ];
  private readonly scratch = new THREE.Vector3();

  write(pose: PoseWriter, seconds: number): void {
    const beat = this.wrap(seconds / BEAT_SECONDS);
    const hip = sample(this.hip, beat, this.scratch);
    // las rodillas marcan cada pulso con una flexion chica.
    const bounce = Math.sin(beat * Math.PI) ** 2;
    pose.shiftHip(hip.x, hip.y - 0.011 * bounce, hip.z);
    BONES.forEach((bone, index) => {
      const turn = sample(this.turns[index], Math.max(0, beat - TRAIL[bone]), this.scratch);
      pose.turn(bone, turn.x, turn.y, turn.z);
    });
    for (const side of [0, 1] as const) {
      const spot = sample(this.feet[side], beat, this.scratch);
      pose.foot(side, spot.x, spot.y, spot.z, 0.05);
      this.writeHand(pose, side, beat - 0.2);
    }
  }

  private wrap(beat: number): number {
    const end = DANCE_KEYS[DANCE_KEYS.length - 1].beat;
    return beat < end ? beat : LOOP_START + ((beat - LOOP_START) % (end - LOOP_START));
  }

  private writeHand(pose: PoseWriter, side: Side, beat: number): void {
    const keys = this.hands[side];
    let i = 0;
    while (i < keys.length - 2 && beat >= keys[i + 1].beat) i++;
    const from = keys[i];
    const to = keys[i + 1];
    const travel = minimumJerk((beat - from.beat) / (to.beat - from.beat));
    this.grip(pose, side, from.hand, to.hand, travel);
  }

  private grip(pose: PoseWriter, side: Side, from: HandKey, to: HandKey, travel: number): void {
    pose.reach(side, from.anchor, from.at, from.elbow, 1);
    const goal = pose.hands[side];
    goal.nextAnchor = to.anchor;
    goal.next.fromArray(to.at);
    goal.nextElbow.fromArray(to.elbow);
    goal.travel = travel;
  }
}
