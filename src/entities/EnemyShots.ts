import * as THREE from 'three';
import { ENEMY_SHOTS, type EnemyShotKind } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import { rules } from '../level/difficulty';
import { circleTouchesBody, circleTouchesBox, type Solid } from '../physics/collision';
import { SHOT_FRAGMENT, SHOT_VERTEX } from './enemyShotShader';
import type { Player } from './Player';

const CAPACITY = 32;
const STYLES: readonly EnemyShotKind[] = ['orb', 'blade', 'shock'];

interface EnemyShot {
  kind: EnemyShotKind;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  /** segundos restantes; cero la deja libre. */
  life: number;
}

/** reserva de ataques enemigos: todos avanzan en linea recta para que se puedan leer y esquivar. */
export class EnemyShots {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly shots: readonly EnemyShot[] = Array.from({ length: CAPACITY }, () => ({
    kind: 'orb' as EnemyShotKind, x: 0, y: 0, velocityX: 0, velocityY: 0, life: 0,
  }));
  private readonly styles = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2);
  private readonly time = { value: 0 };
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  constructor(private readonly events: EventBus) {
    const geometry = new THREE.PlaneGeometry(2, 2);
    geometry.setAttribute('style', this.styles);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      vertexShader: SHOT_VERTEX, fragmentShader: SHOT_FRAGMENT, uniforms: { uTime: this.time },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }), CAPACITY);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.reset();
  }

  reset(): void {
    for (const shot of this.shots) shot.life = 0;
    this.sync(0);
  }

  /** direction es un vector unitario; la velocidad depende del tipo. */
  fire(kind: EnemyShotKind, x: number, y: number, directionX: number, directionY = 0): void {
    const shot = this.shots.find(({ life }) => life <= 0);
    if (!shot) return;
    const { speed: base, life } = ENEMY_SHOTS[kind];
    const speed = base * rules.shotSpeed;
    Object.assign(shot, { kind, x, y, velocityX: directionX * speed, velocityY: directionY * speed, life });
    this.events.emit(kind === 'orb' ? 'droneShot' : 'shadowShot', x, y);
  }

  update(delta: number, time: number, solids: readonly Solid[], player: Player): void {
    for (const shot of this.shots) {
      if (shot.life <= 0) continue;
      shot.life -= delta;
      shot.x += shot.velocityX * delta;
      shot.y += shot.velocityY * delta;
      this.resolveHits(shot, solids, player);
    }
    this.sync(time);
  }

  private resolveHits(shot: EnemyShot, solids: readonly Solid[], player: Player): void {
    const { radius, damage } = ENEMY_SHOTS[shot.kind];
    if (circleTouchesBody(shot.x, shot.y, radius, player.body)) {
      player.takeDamage(damage, shot.x - shot.velocityX);
      this.burst(shot);
      return;
    }
    // la cresta corre pegada al piso y chocaria con el en todos los cuadros.
    if (shot.kind === 'shock') return;
    for (const solid of solids) {
      if (solid.active && !solid.oneWay && circleTouchesBox(shot.x, shot.y, 0.08, solid)) this.burst(shot);
    }
  }

  private burst(shot: EnemyShot): void {
    shot.life = 0;
    this.events.emit('enemyShotHit', shot.x, shot.y);
  }

  private sync(time: number): void {
    this.time.value = time;
    let used = 0;
    this.shots.forEach((shot, index) => {
      if (shot.life <= 0) return;
      const { width, height, life } = ENEMY_SHOTS[shot.kind];
      // nace y muere con un cambio de escala breve en lugar de aparecer de golpe.
      const grow = Math.min(1, (life - shot.life) * 9 + 0.25, shot.life * 6);
      this.place.set(shot.x, shot.y, 0.15);
      this.size.set(width * grow * (shot.velocityX < 0 ? -1 : 1), height * grow, 1);
      this.mesh.setMatrixAt(used, this.matrix.compose(this.place, this.turn, this.size));
      this.styles.setXY(used++, STYLES.indexOf(shot.kind), index * 1.7);
    });
    this.mesh.count = used;
    if (used === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.styles.needsUpdate = true;
  }
}
