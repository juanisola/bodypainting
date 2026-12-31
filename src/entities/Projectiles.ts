import * as THREE from 'three';
import { NORMAL_SHOT, PAINT_SHOT, type ShotStats } from '../config/gameConfig';
import { PALETTE } from '../config/palette';
import type { EventBus } from '../core/EventBus';
import type { Fuse } from '../hazards/Fuse';
import { circleTouchesBox, type Solid } from '../physics/collision';
import type { CombatTarget } from './CombatTarget';

const CAPACITY = 28;
const EMITTERS = 2;
const RINGS_PER_EMITTER = 3;
const RINGS_PER_SHOT = EMITTERS * RINGS_PER_EMITTER;
/** tamano del cono: el anillo nace con esa medida exacta. */
const CONE_RADIUS = 0.05;

interface Shot {
  active: boolean;
  x: number;
  y: number;
  direction: number;
  age: number;
  stats: ShotStats;
  /** en disparos perforantes evita danar al mismo dron en cada cuadro. */
  lastTarget: CombatTarget | null;
  /** posicion de cada parlante respecto del centro del disparo, al salir. */
  readonly offsets: readonly THREE.Vector3[];
}

/** anillo con borde difuso: el color por vertice se apaga hacia adentro y hacia afuera. */
function createRingGeometry(): THREE.BufferGeometry {
  const ring = new THREE.RingGeometry(0.7, 1, 40, 3);
  const { position } = ring.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const radius = Math.hypot(position.getX(i), position.getY(i));
    colors.fill(radius < 0.75 || radius > 0.95 ? 0 : (radius - 0.7) * 4.4, i * 3, i * 3 + 3);
  }
  ring.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return ring;
}

/** reserva de ondas sonicas que salen de los parlantes. */
export class Projectiles {
  readonly mesh: THREE.InstancedMesh;
  private readonly shots: Shot[];
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly tilts = [-1, 1].map((side) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.92, 0)));
  private readonly color = new THREE.Color();
  private readonly normalColor = new THREE.Color(PALETTE.violet).multiplyScalar(2.6);
  private readonly paintColor = new THREE.Color(PALETTE.magenta).multiplyScalar(2.8);

  constructor(private readonly events: EventBus) {
    this.shots = Array.from({ length: CAPACITY }, () => ({
      active: false, x: 0, y: 0, direction: 1, age: 0, stats: NORMAL_SHOT, lastTarget: null,
      offsets: Array.from({ length: EMITTERS }, () => new THREE.Vector3()),
    }));
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      // sin esto three dibuja cada cara por separado y rearma el material en todos los cuadros.
      forceSinglePass: true,
    });
    this.mesh = new THREE.InstancedMesh(createRingGeometry(), material, CAPACITY * RINGS_PER_SHOT);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // el color por anillo cambia el sombreador: si nace con el primer disparo, compila en plena partida.
    this.mesh.setColorAt(0, this.color);
    this.reset();
  }

  reset(): void {
    for (const shot of this.shots) shot.active = false;
    this.syncMesh();
  }

  /** speakers son las posiciones reales de los conos, de donde se ve nacer la onda. */
  fire(x: number, y: number, direction: number, stats: ShotStats, speakers: readonly THREE.Vector3[]): void {
    const shot = this.shots.find((candidate) => !candidate.active);
    if (!shot) return;
    shot.active = true;
    shot.x = x;
    shot.y = y;
    shot.direction = direction;
    shot.age = 0;
    shot.stats = stats;
    shot.lastTarget = null;
    shot.offsets.forEach((offset, index) => offset.copy(speakers[index]).sub(this.place.set(x, y, 0)));
  }

  update(delta: number, solids: readonly Solid[], targets: readonly CombatTarget[], fuses: readonly Fuse[]): void {
    for (const shot of this.shots) {
      if (!shot.active) continue;
      shot.age += delta;
      shot.x += shot.direction * shot.stats.speed * delta;
      if (shot.age > shot.stats.life) shot.active = false;
      else this.resolveHits(shot, solids, targets, fuses);
    }
    this.syncMesh();
  }

  private resolveHits(shot: Shot, solids: readonly Solid[], targets: readonly CombatTarget[], fuses: readonly Fuse[]): void {
    for (const target of targets) {
      if (!target.alive || target === shot.lastTarget || !target.touches(shot.x, shot.y, shot.stats.radius)) continue;
      target.takeDamage(shot.stats.damage);
      shot.lastTarget = target;
      this.finishHit(shot);
      if (!shot.active) return;
    }
    for (const fuse of fuses) {
      if (!fuse.active || !circleTouchesBox(shot.x, shot.y, shot.stats.radius, fuse.fuseBox)) continue;
      fuse.hitFuse(shot.stats.damage);
      this.events.emit('shotHit', shot.x, shot.y);
      shot.active = false;
      return;
    }
    for (const solid of solids) {
      if (!solid.active || solid.oneWay || !circleTouchesBox(shot.x, shot.y, 0.08, solid)) continue;
      this.events.emit('shotHit', shot.x, shot.y);
      shot.active = false;
      return;
    }
  }

  private finishHit(shot: Shot): void {
    this.events.emit('shotHit', shot.x, shot.y);
    if (!shot.stats.piercing) shot.active = false;
  }

  /** junta los anillos en vuelo al principio: los libres no llegan a la placa de video. */
  private syncMesh(): void {
    let used = 0;
    for (const shot of this.shots) {
      if (!shot.active) continue;
      for (let i = 0; i < RINGS_PER_SHOT; i++) if (this.placeRing(shot, i, used)) used++;
    }
    this.mesh.count = used;
    if (used === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** cada anillo sale de su cono con el tamano del cono y se une al otro en el camino; responde si ya salio. */
  private placeRing(shot: Shot, index: number, instance: number): boolean {
    const order = index % RINGS_PER_EMITTER;
    const age = shot.age - order * 0.035;
    if (age < 0) return false;
    const merge = Math.min(1, age * 4.5);
    const offset = shot.offsets[Math.floor(index / RINGS_PER_EMITTER)];
    this.place.copy(offset).multiplyScalar(1 - merge);
    this.place.x += shot.x - shot.direction * order * 0.035 * shot.stats.speed;
    this.place.y += shot.y;
    this.place.z += 0.12 * merge;
    const radius = CONE_RADIUS + (shot.stats.radius * 1.15 - CONE_RADIUS) * (1 - (1 - merge) ** 2) * (1 - order * 0.2);
    this.matrix.compose(this.place, this.tilts[shot.direction > 0 ? 1 : 0], this.size.setScalar(radius));
    this.mesh.setMatrixAt(instance, this.matrix);
    const fade = (1 - (shot.age / shot.stats.life) ** 2) * (1 - order * 0.25) * (1.7 - merge);
    const base = shot.stats === PAINT_SHOT ? this.paintColor : this.normalColor;
    this.mesh.setColorAt(instance, this.color.copy(base).multiplyScalar(fade));
    return true;
  }
}
