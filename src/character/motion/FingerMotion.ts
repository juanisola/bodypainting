import * as THREE from 'three';
import { clamp, lerp } from '../../core/math';
import type { BoneMap } from '../skeletonSpec';
import { findBone } from '../skeletonSpec';
import { drift } from './curves';
import { CLOSE_RATE, CUP, FINGERS, GRIPS, OPEN_RATE, PHALANX_DAMPING, PHALANX_FREQUENCY, PHALANX_LIMITS, PHALANX_SHARE, THUMB_SHARE, type GripName } from './gripShapes';
import { createCapture, fanAngle, linkAngle, trust, type HandCapture } from './handCapture';
import type { Side } from './PoseWriter';
import { RestingHands } from './RestingHands';
import { Ease, Spring } from './springs';

const SUFFIX = ['L', 'R'] as const;
/** la muneca extendida tira de los tendones y cierra los dedos; flexionada los abre. */
const TENODESIS = 0.22;
/** segundos que los dedos se atrasan respecto de la mano que gira, y tope de ese arrastre en radianes. */
const WHIP = 0.034;
const MAX_WHIP = 0.34;
/** cuanto apura la tension del ataque la llegada al gesto. */
const HASTE = 0.9;
const MAX_STEP = 1 / 90;
/** demora entre un dedo y el siguiente en la ola del baile. */
const WAVE_STEP = 0.62;
/** vida minima entre un acomodo y otro: una mano del todo quieta parece de maniqui. */
const ALIVE = 0.014;

interface Phalanx {
  readonly bone: THREE.Object3D;
  readonly spring: Spring;
}

interface Finger {
  readonly phalanges: readonly Phalanx[];
  /** bisagra comun de las tres falanges, perpendicular al hueso y a la palma. */
  readonly hinge: THREE.Vector3;
  /** eje del abanico, solo para el nudillo. */
  readonly fan: THREE.Vector3;
  readonly spread: Spring;
  /** base del dedo: al cerrar la mano avanza hacia la palma, que se ahueca. */
  readonly knuckle: THREE.Vector3;
  readonly curl: Ease;
  open: number;
  hook: number;
}

interface Hand {
  readonly wrist: THREE.Object3D;
  /** bisagra media de la mano, para leer cuanto esta doblada la muneca. */
  readonly hinge: THREE.Vector3;
  readonly fingers: readonly Finger[];
  readonly palm: THREE.Vector3;
  /** eje y resorte con que el pulgar baja hacia la linea de los otros dedos. */
  readonly tuckAxis: THREE.Vector3;
  readonly tuck: Spring;
  bend: number;
}

/** peso de cada gesto sobre una mano; el gesto relajado es la base y siempre esta. */
export type GripWeights = Record<Exclude<GripName, 'relaxed'>, number>;
const createGrips = (): GripWeights => ({ run: 0, rise: 0, fall: 0, show: 0, dance: 0, fist: 0, rest: 0, comb: 0, tense: 0, burst: 0, hurt: 0 });
const ORDER = Object.keys(createGrips()) as (keyof GripWeights)[];

function buildHand(root: THREE.Object3D, bones: BoneMap, side: Side): Hand {
  const suffix = SUFFIX[side];
  const chains = FINGERS.map((name) => [1, 2, 3].map((link) => findBone(root, `${name}${link}${suffix}`)));
  // el esqueleto no guarda ejes propios: se deducen de los nudillos, asi sirven igual para las dos manos.
  const across = chains[1][0].position.clone().sub(chains[4][0].position).normalize();
  const palm = across.clone().cross(chains[2][1].position).normalize();
  if (palm.x * (side === 0 ? -1 : 1) < 0) palm.negate();
  const buildFinger = (chain: readonly THREE.Object3D[], index: number): Finger => {
    const isThumb = index === 0;
    const along = chain[1].position.clone().normalize();
    // el pulgar no cierra hacia la palma sino cruzandola, hacia la base del anular.
    const toward = isThumb ? palm.clone().addScaledVector(across, -0.75) : palm.clone();
    const outward = across.clone().multiplyScalar(index <= 1 ? 1 : -1);
    const shareFrequency = isThumb ? 0.85 : 1 - index * 0.035;
    return {
      hinge: along.clone().cross(toward).normalize(), fan: along.clone().cross(outward).normalize(),
      knuckle: chain[0].position.clone(), spread: new Spring(14, 0.8), curl: new Ease(), open: 0, hook: 1,
      phalanges: chain.map((bone, link) => ({ bone, spring: new Spring(PHALANX_FREQUENCY[link] * shareFrequency, PHALANX_DAMPING[link]) })),
    };
  };
  const fingers = chains.map(buildFinger);
  const tuckAxis = chains[0][1].position.clone().cross(chains[2][1].position).normalize();
  return { wrist: bones[`hand${suffix}`], hinge: fingers[2].hinge, fingers, palm, tuckAxis, tuck: new Spring(12, 0.85), bend: 0 };
}

/**
 * da vida a las falanges: elige el gesto, lo reparte en cascada del nudillo a la punta
 * y deja que cada hueso llegue a su tiempo.
 */
export class FingerMotion {
  readonly grips: readonly GripWeights[] = [createGrips(), createGrips()];
  /** dedos leidos del video, que mandan sobre los gestos donde hay lectura. */
  captures: readonly HandCapture[] = [createCapture(), createCapture()];
  private readonly hands: readonly Hand[];
  /** acomodos de la mano suelta, debajo de cualquier gesto. */
  readonly resting = new RestingHands();
  /** cierre extra de cada mano, para que un gesto apriete o suelte mientras dura. */
  readonly squeeze: [number, number] = [0, 0];
  /** fase de la musica, en radianes, para la ola de dedos del baile. */
  beat = 0;
  /** golpe del pulso, entre cero y uno: los dedos se despliegan en cada acento del baile. */
  accent = 0;
  private readonly turn = new THREE.Quaternion();

  /** sweeps es la velocidad de giro de cada mano en sus propios ejes. */
  constructor(root: THREE.Object3D, bones: BoneMap, private readonly sweeps: readonly THREE.Vector3[]) {
    this.hands = [buildHand(root, bones, 0), buildHand(root, bones, 1)];
  }

  /** se llama con las munecas ya ubicadas; tension acelera los dedos en el ataque. */
  update(tension: number, delta: number, time: number): void {
    if (delta <= 0) return;
    this.resting.update(delta);
    for (let side = 0; side < this.hands.length; side++) {
      const hand = this.hands[side];
      this.readWrist(hand);
      this.blend(hand, side as Side, tension, delta);
      for (let index = 0; index < hand.fingers.length; index++) {
        this.move(hand, hand.fingers[index], index, this.sweeps[side], time + side * 31, tension, delta);
        this.pose(hand, hand.fingers[index], index, this.captures[side]);
      }
    }
  }

  /** golpe del piso al caer: los dedos siguen de largo y vuelven. */
  jolt(speed: number): void {
    for (const { fingers } of this.hands) fingers.forEach(({ phalanges }, index) => phalanges[0].spring.kick(speed * (0.7 + index * 0.12)));
  }

  /** angulo de la muneca sobre su bisagra. */
  private readWrist(hand: Hand): void {
    const { x, y, z, w } = hand.wrist.quaternion;
    const bend = 2 * Math.atan2(hand.hinge.x * x + hand.hinge.y * y + hand.hinge.z * z, w);
    hand.bend = Math.atan2(Math.sin(bend), Math.cos(bend));
  }

  private blend(hand: Hand, side: Side, tension: number, delta: number): void {
    const { fingers } = hand;
    const grips = this.grips[side];
    const tuck = ORDER.reduce<number>((value, name) => lerp(value, GRIPS[name].tuck, grips[name]), GRIPS.relaxed.tuck);
    hand.tuck.update(tuck, delta);
    for (let index = 0; index < fingers.length; index++) {
      const finger = fingers[index];
      let curl: number = GRIPS.relaxed.curl[index] + this.resting.curl(side, index);
      finger.open = GRIPS.relaxed.spread[index] + this.resting.spread(side, index);
      finger.hook = GRIPS.relaxed.hook;
      for (const name of ORDER) {
        if (grips[name] < 0.004) continue;
        curl = lerp(curl, GRIPS[name].curl[index], grips[name]);
        finger.open = lerp(finger.open, GRIPS[name].spread[index], grips[name]);
        finger.hook = lerp(finger.hook, GRIPS[name].hook, grips[name]);
      }
      const wave = Math.sin(this.beat - index * WAVE_STEP) * 0.2 - this.accent * (0.1 + index * 0.03);
      curl += wave * grips.dance * (1 - grips.rest) * (1 - grips.fist) + this.squeeze[side] * (0.7 + index * 0.1);
      // al cerrar empieza el menique y al abrir el indice: la mano se enrolla y se despliega como un abanico.
      const rate = curl > finger.curl.value ? CLOSE_RATE[index] : OPEN_RATE[index];
      finger.curl.update(curl, rate * (1 + tension * HASTE), delta);
    }
  }

  private move(hand: Hand, finger: Finger, index: number, sweep: THREE.Vector3, time: number, tension: number, delta: number): void {
    const { phalanges } = finger;
    const share = index === 0 ? THUMB_SHARE : PHALANX_SHARE;
    const quiet = 1 - clamp(tension, 0, 1);
    // cada dedo se acomoda con su propio tiempo: moverlos juntos es lo que los hace ver de goma.
    const alive = drift(time * 0.55, index * 2.3) * ALIVE * quiet;
    // cada dedo mide el giro sobre su propia bisagra: el pulgar y el menique no se atrasan igual.
    const whip = MAX_WHIP * Math.tanh((finger.hinge.dot(sweep) * WHIP) / MAX_WHIP) * (0.6 + index * 0.12);
    const curl = finger.curl.value + alive - hand.bend * TENODESIS - whip;
    const steps = Math.max(1, Math.ceil(delta / MAX_STEP));
    // un puno cerrado no puede separar los dedos: el abanico se pliega al doblar. el pulgar es libre.
    const open = index === 0 ? finger.open : finger.open * (1 - clamp(curl, 0, 1) * 0.8);
    // el enganche solo agranda la flexion: un dedo que se estira lo hace parejo.
    const hook = index === 0 || curl < 0 ? 1 : finger.hook;
    for (let i = 0; i < steps; i++) {
      finger.spread.update(open, delta / steps);
      for (let link = 0; link < phalanges.length; link++) {
        // la punta sigue a la falange anterior ya demorada, no al gesto: asi nace la ola.
        const lead = link === 0 ? curl : lerp(curl, phalanges[link - 1].spring.value / share[link - 1], 0.6);
        const range = PHALANX_LIMITS[link];
        phalanges[link].spring.update(clamp(lead * share[link] * (link === 1 ? hook : 1), range[0], range[1]), (delta / steps) * (1 + tension * 0.7));
      }
    }
  }

  /** lleva los angulos a los huesos. la captura no pasa por los resortes: ya trae el tiempo de cada dedo. */
  private pose(hand: Hand, { phalanges, hinge, fan, knuckle, spread }: Finger, index: number, capture: HandCapture): void {
    const weight = trust(capture);
    const angle = (link: number): number => {
      const [low, high] = PHALANX_LIMITS[link];
      return clamp(lerp(phalanges[link].spring.value, linkAngle(capture, index, link), weight), low, high);
    };
    phalanges.forEach(({ bone }, link) => bone.quaternion.setFromAxisAngle(hinge, angle(link)));
    const base = phalanges[0].bone;
    base.position.copy(knuckle).addScaledVector(hand.palm, CUP[index] * clamp(angle(0), 0, 1));
    base.quaternion.premultiply(this.turn.setFromAxisAngle(fan, lerp(spread.value, fanAngle(capture, index), weight)));
    // el calco del video ya trae la posicion del pulgar.
    if (index === 0) base.quaternion.premultiply(this.turn.setFromAxisAngle(hand.tuckAxis, hand.tuck.value * (1 - weight)));
  }
}
