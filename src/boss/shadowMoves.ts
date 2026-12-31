import { SHADOW } from '../config/gameConfig';
import { clamp } from '../core/math';

/** lo que un ataque puede pedirle a la sombra, sin conocer como lo hace. */
export interface ShadowActor {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  facing: 1 | -1;
  /** de cero en la primera fase a dos en la ultima. */
  readonly phase: number;
  readonly targetX: number;
  readonly left: number;
  readonly right: number;
  readonly floor: number;
  /** media luna a la altura del pecho. */
  slash(): void;
  /** dos crestas que corren por el piso hacia ambos lados. */
  quake(): void;
  /** cae un rayo con aviso; index elige una de las bobinas del escenario. */
  callLightning(index: number, delay: number): void;
  /** reflejos que atacan desde los extremos. */
  summonEchoes(): void;
}

/** gesto con el que se anuncia y se ejecuta cada ataque. */
export type ShadowGesture = 'gather' | 'open' | 'lean' | 'none';

/** ataque en tres tiempos: el anuncio avisa, la accion dana y la pausa deja responder. */
export interface ShadowMove {
  readonly windup: number;
  readonly recover: number;
  readonly gesture: ShadowGesture;
  /** la lleva hasta donde esta el jugador. */
  readonly closesIn?: true;
  start(actor: ShadowActor): void;
  /** devuelve verdadero al terminar; time cuenta desde start. */
  tick(actor: ShadowActor, delta: number, time: number): boolean;
}

/** segundos entre medias lunas de una misma rafaga: alcanza para caer y volver a saltar. */
const SLASH_GAP = 0.95;
const LEAP_TIME = 0.8;

const slashes: ShadowMove = {
  windup: 0.6,
  recover: 0.55,
  gesture: 'gather',
  start: (actor) => actor.slash(),
  tick: (actor, delta, time) => {
    const before = Math.floor((time - delta) / SLASH_GAP);
    const now = Math.floor(time / SLASH_GAP);
    if (now > before && now <= actor.phase) actor.slash();
    return time > actor.phase * SLASH_GAP + 0.25;
  },
};

const dash: ShadowMove = {
  windup: 0.55,
  recover: 0.7,
  gesture: 'lean',
  closesIn: true,
  start: (actor) => {
    actor.velocityX = actor.facing * SHADOW.dashSpeed;
  },
  tick: (actor) => {
    const arrived = actor.facing > 0 ? actor.x >= actor.right : actor.x <= actor.left;
    if (arrived) actor.velocityX = 0;
    return arrived;
  },
};

const slam: ShadowMove = {
  windup: 0.35,
  recover: 0.85,
  gesture: 'gather',
  closesIn: true,
  start: (actor) => {
    const landing = clamp(actor.targetX, actor.left, actor.right);
    actor.velocityX = (landing - actor.x) / LEAP_TIME;
    actor.velocityY = (SHADOW.gravity * LEAP_TIME) / 2;
  },
  tick: (actor, delta) => {
    actor.velocityY -= SHADOW.gravity * delta;
    if (actor.y > actor.floor || actor.velocityY > 0) return false;
    actor.velocityX = actor.velocityY = 0;
    actor.y = actor.floor;
    actor.quake();
    return true;
  },
};

const storm: ShadowMove = {
  windup: 0.6,
  recover: 0.4,
  gesture: 'open',
  start: (actor) => {
    // cae de afuera hacia adentro y deja siempre un hueco libre.
    const skipped = Math.floor(Math.random() * 4);
    [0, 3, 1, 2].filter((index) => index !== skipped).forEach((index, order) => actor.callLightning(index, order * 0.38));
  },
  tick: (_actor, _delta, time) => time > 1.9,
};

const echoes: ShadowMove = {
  windup: 0.7,
  recover: 0.6,
  gesture: 'open',
  start: (actor) => actor.summonEchoes(),
  tick: (_actor, _delta, time) => time > 2.6,
};

/** repertorio de cada fase; el ataque nuevo abre la fase para presentarse. */
export const PHASE_MOVES: readonly (readonly ShadowMove[])[] = [
  [slashes, dash, slam],
  [storm, slashes, dash, slam],
  [echoes, dash, storm, slam, slashes],
];
