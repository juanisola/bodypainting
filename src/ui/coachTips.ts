import type { World } from '../core/World';
import type { GameEvent } from '../core/EventBus';
import { SHIELD } from '../config/gameConfig';

/** indicacion que aparece cuando hace falta y se va cuando la persona ya la puso en practica. */
export interface CoachTip {
  readonly id: string;
  readonly keys: string;
  readonly touch: string;
  /** momento en que tiene sentido mostrarla. */
  readonly when: (world: World) => boolean;
  /** sucesos que prueban que se entendio. */
  readonly until: readonly GameEvent[];
  /** o la distancia del nivel en que ya no sirve. */
  readonly passed?: number;
  readonly seconds: number;
}

const between = ({ player }: World, from: number, to: number): boolean => player.body.x > from && player.body.x < to;
const nearDrone = ({ player: { body }, drones }: World): boolean =>
  drones.some((drone) => drone.alive && Math.abs(drone.x - body.x) < 7 && Math.abs(drone.y - body.y) < 5);

/** en orden de importancia: si coinciden dos, gana la primera. */
export const COACH_TIPS: readonly CoachTip[] = [
  {
    id: 'boss', seconds: 9, until: ['shadowPhase'], when: ({ boss }) => boss.isFighting,
    keys: 'La sombra avisa cada ataque: salta las medias lunas y pégale mientras se recupera.',
    touch: 'La sombra avisa cada ataque: salta las medias lunas y pégale mientras se recupera.',
  },
  {
    id: 'move', seconds: 12, until: [], passed: 8, when: (world) => between(world, -4, 8),
    keys: 'Cruza las azoteas hasta el ascensor. Muévete con A y D o con las flechas.',
    touch: 'Cruza las azoteas hasta el ascensor. Muévete con el control izquierdo.',
  },
  {
    id: 'jump', seconds: 12, until: ['jump'], passed: 19, when: (world) => between(world, 10, 19),
    keys: 'Salta con Espacio. Si lo mantienes, saltas más alto.',
    touch: 'Toca Saltar. Si lo mantienes, saltas más alto.',
  },
  {
    id: 'heal', seconds: 8, until: [], when: ({ player }) => player.health < 100 && player.health > 0,
    keys: 'Si pasas cinco segundos sin recibir golpes, la vida vuelve sola.',
    touch: 'Si pasas cinco segundos sin recibir golpes, la vida vuelve sola.',
  },
  {
    id: 'storm', seconds: 9, until: [], passed: 23.5, when: (world) => between(world, 18.6, 23),
    keys: 'El círculo naranja marca dónde cae el rayo. Espera la descarga y pasa.',
    touch: 'El círculo naranja marca dónde cae el rayo. Espera la descarga y pasa.',
  },
  {
    id: 'attack', seconds: 12, until: ['shot', 'melee', 'droneDestroyed'], when: nearDrone,
    keys: 'Ataca con Q o E: de lejos sale una onda y de cerca, un golpe más fuerte.',
    touch: 'Toca Atacar: de lejos sale una onda y de cerca, un golpe más fuerte.',
  },
  {
    id: 'paint', seconds: 10, until: ['paintStart'], when: ({ player }) => player.canTransform,
    keys: 'La pintura está llena. K te cubre diez segundos: no recibes daño y pegas más fuerte.',
    touch: 'La pintura está llena. Toca Pintura: diez segundos sin daño y con golpes más fuertes.',
  },
  {
    id: 'shield', seconds: 12, until: ['shieldOn', 'paintStart'], when: (world) => world.player.energy > SHIELD.minEnergy + 5 && world.player.body.x > 26,
    keys: 'F enciende el escudo: gasta pintura, frena golpes y alarga tu ataque de cerca. F lo apaga.',
    touch: 'Escudo gasta pintura, frena golpes y alarga tu ataque de cerca. Tócalo otra vez para apagarlo.',
  },
  {
    id: 'beam', seconds: 14, until: ['fuseBroken', 'beam'], passed: 77, when: (world) => between(world, 66, 77),
    keys: 'La barrera se apaga rompiendo su fusible. Mantén Q para cargar el rayo y suéltalo.',
    touch: 'La barrera se apaga rompiendo su fusible. Mantén Atacar para cargar el rayo y suéltalo.',
  },
];
