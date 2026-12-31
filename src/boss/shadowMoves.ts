import { SHADOW } from '../config/gameConfig';
import { clamp } from '../core/math';

/** lo que un ataque puede pedirle a la sombra, sin conocer como lo hace. */
export interface ShadowActor {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  facing: 1 | -1;
  /** cuantas medias lunas agrega a la primera. */
  readonly combo: number;
  /** segundos entre golpes de una serie, y los que tarda un salto; a tempo son dos pulsos. */
  readonly stride: number;
  /** segundos de un pulso. */
  readonly beat: number;
  readonly targetX: number;
  readonly left: number;
  readonly right: number;
  readonly floor: number;
  /** media luna a la altura del pecho. */
  slash(): void;
  /** dos crestas que corren por el piso hacia ambos lados. */
  quake(): void;
  /** pide que caiga un rayo dentro de esos segundos; index elige una de las bobinas del escenario. */
  callLightning(index: number, seconds: number): void;
  /** la pintura cubre el piso. */
  flood(seconds: number): void;
  /** reflejos que atacan desde los extremos; durante el ataque los tableros responden. */
  summonEchoes(): void;
  endEchoes(): void;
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

/** segundos que la pintura queda honda. */
const FLOOD_TIME = 2.5;

const slashes: ShadowMove = {
  windup: 0.6,
  recover: 0.55,
  gesture: 'gather',
  start: (actor) => actor.slash(),
  tick: (actor, delta, time) => {
    const before = Math.floor((time - delta) / actor.stride);
    const now = Math.floor(time / actor.stride);
    if (now > before && now <= actor.combo) actor.slash();
    return time > actor.combo * actor.stride + 0.25;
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
    actor.velocityX = (landing - actor.x) / actor.stride;
    actor.velocityY = (SHADOW.gravity * actor.stride) / 2;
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

const march: ShadowMove = {
  windup: 0.6,
  recover: 0.4,
  gesture: 'open',
  start: (actor) => {
    // una bobina por pulso, de un extremo al otro: se cruza contando, como en la azotea de los rayos.
    const isReversed = actor.targetX > (actor.left + actor.right) / 2;
    for (let order = 0; order < 4; order++) actor.callLightning(isReversed ? 3 - order : order, (order + 2) * actor.beat);
  },
  tick: (actor, _delta, time) => time > actor.beat * 6,
};

/** el piso deja de servir: hay que rebotar en los drones hasta que la pintura baje. */
const flood: ShadowMove = {
  windup: 0.6,
  recover: 0.5,
  gesture: 'open',
  start: (actor) => actor.flood(FLOOD_TIME),
  tick: (_actor, _delta, time) => time > FLOOD_TIME + 1.6,
};

/** los reflejos tiran a la vez desde los dos lados: el lugar seguro es arriba de un cartel. */
const siege: ShadowMove = {
  windup: 0.6,
  recover: 0.5,
  gesture: 'open',
  start: (actor) => actor.summonEchoes(),
  tick: (actor, _delta, time) => {
    if (time < 4.4) return false;
    actor.endEchoes();
    return true;
  },
};

export const MOVES = { slashes, dash, slam, march, flood, siege } as const;
