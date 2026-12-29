import * as THREE from 'three';
import { BEAM } from '../config/gameConfig';
import { damp } from '../core/math';
import type { EventBus } from '../core/EventBus';
import type { Barrier } from '../hazards/Barrier';
import type { Solid } from '../physics/collision';
import { BEAM_FRAGMENT, BEAM_VERTEX } from './beamShader';
import type { CombatTarget } from './CombatTarget';

const SEGMENTS = 72;
const STRANDS = 3;
/** el dibujo sigue un instante despues del dano para que el corte no sea brusco. */
const FADE_TIME = 0.22;

/** tres tiras superpuestas; z guarda a que tira pertenece cada vertice. */
function createStrips(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let strand = 0; strand < STRANDS; strand++) {
    const first = positions.length / 3;
    for (let i = 0; i <= SEGMENTS; i++) positions.push(i / SEGMENTS, -1, strand, i / SEGMENTS, 1, strand);
    for (let i = 0; i < SEGMENTS; i++) {
      const corner = first + i * 2;
      indices.push(corner, corner + 1, corner + 2, corner + 1, corner + 3, corner + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** rayo cargado: sale de los dos parlantes, atraviesa drones y se detiene en las paredes. */
export class SonicBeam {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = {
    uLeft: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uEnd: { value: new THREE.Vector3() },
    uWidth: { value: BEAM.halfWidth as number }, uTime: { value: 0 }, uLife: { value: 0 }, uPaint: { value: 0 }, uSpan: { value: 1 },
  };
  private readonly struck = new Set<CombatTarget | Barrier>();
  private age = Infinity;
  private reach = 0;
  private sparkClock = 0;
  private pulseClock = 0;
  private damage: number = BEAM.damage;

  constructor(private readonly events: EventBus) {
    const material = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, uniforms: this.uniforms,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(createStrips(), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  reset(): void {
    this.age = Infinity;
    this.mesh.visible = false;
  }

  fire(painted: boolean): void {
    this.age = this.reach = this.sparkClock = this.pulseClock = 0;
    this.damage = painted ? BEAM.paintDamage : BEAM.damage;
    this.uniforms.uPaint.value = Number(painted);
    this.uniforms.uWidth.value = painted ? BEAM.paintHalfWidth : BEAM.halfWidth;
    this.struck.clear();
  }

  /** x e y ubican el pecho; direction es hacia donde mira el personaje. */
  update(delta: number, x: number, y: number, direction: number, solids: readonly Solid[], targets: readonly CombatTarget[], barriers: readonly Barrier[]): void {
    this.age += delta;
    if (this.age > BEAM.duration + FADE_TIME) return;
    const limit = this.findWall(x, y, direction, solids);
    this.reach = Math.min(limit, this.reach + BEAM.speed * delta);
    this.uniforms.uEnd.value.set(x + direction * this.reach, y, 0.12);
    if (this.age > BEAM.duration) return;
    this.pulse(delta);
    this.strike(x, y, direction, targets, barriers);
    this.sparkClock -= delta;
    if (this.reach < limit || limit >= BEAM.length || this.sparkClock > 0) return;
    this.sparkClock = 0.06;
    this.events.emit('shotHit', this.uniforms.uEnd.value.x, y);
  }

  /** ancla el dibujo a la posicion final de los parlantes en este cuadro. */
  present(delta: number, time: number, left: THREE.Vector3, right: THREE.Vector3): void {
    const { uLeft, uRight, uEnd, uTime, uLife, uSpan } = this.uniforms;
    this.mesh.visible = this.age < BEAM.duration + FADE_TIME && this.reach > 0;
    if (!this.mesh.visible) return;
    uLeft.value.copy(left);
    uRight.value.copy(right);
    uTime.value = time;
    uSpan.value = Math.abs(uEnd.value.x - left.x);
    uLife.value = this.age < BEAM.duration ? damp(uLife.value, 1, 40, delta) : 1 - (this.age - BEAM.duration) / FADE_TIME;
  }

  /** el rayo es sostenido: cada pulso vuelve a danar a quien siga adentro. */
  private pulse(delta: number): void {
    this.pulseClock += delta;
    if (this.pulseClock < BEAM.pulseTime) return;
    this.pulseClock = 0;
    this.struck.clear();
  }

  private findWall(x: number, y: number, direction: number, solids: readonly Solid[]): number {
    let nearest: number = BEAM.length;
    for (const solid of solids) {
      if (!solid.active || solid.oneWay || y < solid.minY || y > solid.maxY) continue;
      const gap = direction > 0 ? solid.minX - x : x - solid.maxX;
      if (gap > -0.3) nearest = Math.min(nearest, Math.max(0.4, gap));
    }
    return nearest;
  }

  private strike(x: number, y: number, direction: number, targets: readonly CombatTarget[], barriers: readonly Barrier[]): void {
    const halfWidth = this.uniforms.uWidth.value;
    for (const target of targets) {
      const ahead = (target.x - x) * direction;
      if (!target.alive || this.struck.has(target) || ahead < 0 || ahead > this.reach) continue;
      // cada blanco conoce su silueta: la jefa mide de los pies a la cabeza y su centro no alcanza.
      if (!target.touches(target.x, y, halfWidth)) continue;
      this.struck.add(target);
      this.events.emit('shotHit', target.x, y);
      target.takeDamage(this.damage);
    }
    for (const barrier of barriers) {
      const { fuseBox } = barrier;
      const ahead = ((fuseBox.minX + fuseBox.maxX) / 2 - x) * direction;
      if (!barrier.active || this.struck.has(barrier) || ahead < 0 || ahead > this.reach) continue;
      if (y + halfWidth < fuseBox.minY || y - halfWidth > fuseBox.maxY) continue;
      this.struck.add(barrier);
      barrier.hitFuse(this.damage);
    }
  }
}
