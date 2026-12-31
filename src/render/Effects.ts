import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { damp } from '../core/math';
import type { EventBus } from '../core/EventBus';
import type { CameraRig } from './CameraRig';
import type { LightRig } from './LightRig';
import { Particles } from './Particles';

const boosted = (color: number, amount: number): THREE.Color => new THREE.Color(color).multiplyScalar(amount);

const COLORS = {
  spark: boosted(PALETTE.electric, 2),
  violet: boosted(PALETTE.violet, 2.4),
  magenta: boosted(PALETTE.magenta, 2.2),
  health: boosted(PALETTE.health, 1.6),
  dust: new THREE.Color(0x3b3866),
  paint: new THREE.Color(0x07050a),
} as const;

/** traduce los sucesos del juego a particulas, sacudidas y destellos. */
export class Effects {
  readonly group = new THREE.Group();
  hurt = 0;
  private readonly sparks = new Particles(420, true);
  private readonly drops = new Particles(240, false);
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private ringAge = 1;
  private skyFlash = 0;
  private nextFlash = 3;

  constructor(events: EventBus, private readonly camera: CameraRig, private readonly lights: LightRig) {
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({
      color: COLORS.magenta, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.ring.visible = false;
    this.group.add(this.sparks.points, this.drops.points, this.ring);
    this.bindEvents(events);
  }

  setViewport(pixelHeight: number, fov: number): void {
    this.sparks.setViewport(pixelHeight, fov);
    this.drops.setViewport(pixelHeight, fov);
  }

  setDensity(density: number): void {
    this.sparks.density = this.drops.density = density;
  }

  /** intensidad actual del relampago lejano. */
  get distantFlash(): number {
    return this.skyFlash;
  }

  /** gotas que siguen cayendo mientras dura la pintura. */
  drip(x: number, y: number): void {
    this.drops.burst(x + (Math.random() - 0.5) * 0.4, y + 0.4 + Math.random(), 0.15, {
      count: 1, color: COLORS.paint, speed: 0.4, size: 0.075, life: 0.7, gravity: 13,
    });
  }

  update(delta: number): void {
    this.sparks.update(delta);
    this.drops.update(delta);
    this.hurt = damp(this.hurt, 0, 4, delta);
    this.updateRing(delta);
    this.updateSkyFlash(delta);
  }

  private updateRing(delta: number): void {
    this.ringAge += delta * 1.7;
    this.ring.visible = this.ringAge < 1;
    this.ring.scale.setScalar(0.4 + this.ringAge * 5);
    this.ring.material.opacity = Math.max(0, 1 - this.ringAge);
  }

  private updateSkyFlash(delta: number): void {
    this.nextFlash -= delta;
    this.skyFlash = damp(this.skyFlash, 0, 5, delta);
    if (this.nextFlash > 0) return;
    this.skyFlash = 0.5 + Math.random() * 0.5;
    // un segundo destello cercano imita el doble pulso de los relampagos reales.
    this.nextFlash = Math.random() < 0.4 ? 0.14 : 3 + Math.random() * 6;
  }

  private startRing(x: number, y: number): void {
    this.ring.position.set(x, y, 0.3);
    this.ringAge = 0;
  }

  private bindEvents(events: EventBus): void {
    events.on('land', (x, y) => this.sparks.burst(x, y + 0.05, 0.3, {
      count: 7, color: COLORS.dust, speed: 1.8, size: 0.14, life: 0.35, gravity: 1,
    }));
    events.on('shot', () => this.camera.addShake(0.018));
    events.on('beam', (x, y) => {
      this.camera.addShake(0.2);
      this.sparks.burst(x, y, 0.15, { count: 14, color: COLORS.magenta, speed: 5, size: 0.06, life: 0.45, gravity: 1 });
      this.sparks.burst(x, y, 0.15, { count: 10, color: COLORS.spark, speed: 7, size: 0.05, life: 0.35, gravity: 0 });
    });
    events.on('paintShot', (x, y) => {
      this.camera.addShake(0.035);
      this.drops.burst(x, y, 0.2, { count: 3, color: COLORS.paint, speed: 3, size: 0.09, life: 0.5, gravity: 14 });
    });
    events.on('shotHit', (x, y) => this.sparks.burst(x, y, 0.2, {
      count: 9, color: COLORS.violet, speed: 5, size: 0.13, life: 0.3, gravity: 4,
    }));
    events.on('strike', (x, y) => {
      this.camera.addShake(0.13);
      this.sparks.burst(x, y + 0.1, 0.2, { count: 26, color: COLORS.spark, speed: 7, size: 0.12, life: 0.55, gravity: 18, lift: 3 });
    });
    events.on('hurt', (x, y) => {
      this.hurt = 1;
      this.camera.addShake(0.35);
      this.sparks.burst(x, y, 0.3, { count: 18, color: COLORS.spark, speed: 6, size: 0.14, life: 0.4, gravity: 6 });
    });
    events.on('paintBlock', (x, y) => {
      this.startRing(x, y);
      this.sparks.burst(x, y, 0.3, { count: 14, color: COLORS.magenta, speed: 5, size: 0.13, life: 0.4, gravity: 4 });
    });
    events.on('shieldOn', (x, y) => this.sparks.burst(x, y, 0.3, { count: 18, color: COLORS.violet, speed: 4, size: 0.1, life: 0.45, gravity: 0 }));
    events.on('shieldHit', (x, y) => {
      this.camera.addShake(0.1);
      this.sparks.burst(x, y, 0.3, { count: 14, color: COLORS.magenta, speed: 5, size: 0.11, life: 0.35, gravity: 3 });
    });
    events.on('shieldEmpty', (x, y) => {
      this.startRing(x, y);
      this.camera.addShake(0.12);
      this.sparks.burst(x, y, 0.7, { count: 30, color: COLORS.violet, speed: 3.5, size: 0.1, life: 0.6, gravity: 7 });
    });
    events.on('recover', (x, y) => this.sparks.burst(x, y - 0.4, 0.3, { count: 12, color: COLORS.health, speed: 1.4, size: 0.09, life: 0.7, gravity: -2 }));
    events.on('melee', () => this.camera.addShake(0.07));
    events.on('meleeHit', (x, y) => this.sparks.burst(x, y, 0.25, { count: 16, color: COLORS.magenta, speed: 6.5, size: 0.13, life: 0.32, gravity: 5 }));
    events.on('paintStart', (x, y) => {
      this.startRing(x, y);
      this.lights.pulse();
      this.camera.addShake(0.3);
      this.drops.burst(x, y + 0.3, 0.2, { count: 70, color: COLORS.paint, speed: 6, size: 0.17, life: 0.95, gravity: 15, lift: 2.5 });
      this.sparks.burst(x, y, 0.2, { count: 28, color: COLORS.magenta, speed: 7, size: 0.13, life: 0.5, gravity: 2 });
    });
    events.on('paintEnd', (x, y) => this.drops.burst(x, y, 0.2, {
      count: 34, color: COLORS.paint, speed: 2.4, size: 0.13, life: 0.8, gravity: 15,
    }));
    events.on('droneDestroyed', (x, y) => this.explode(x, y));
    events.on('enemyShotHit', (x, y) => this.sparks.burst(x, y, 0.25, {
      count: 12, color: COLORS.magenta, speed: 5, size: 0.1, life: 0.35, gravity: 5,
    }));
    events.on('shadowIntro', (x, y) => this.shadowBurst(x, y, 40));
    events.on('shadowPhase', (x, y) => {
      this.startRing(x, y);
      this.shadowBurst(x, y, 60);
    });
    events.on('shadowSlam', (x, y) => {
      this.camera.addShake(0.3);
      this.sparks.burst(x, y + 0.1, 0.3, { count: 26, color: COLORS.violet, speed: 6, size: 0.13, life: 0.5, gravity: 14, lift: 3 });
    });
    events.on('shadowDash', (x, y) => this.shadowBurst(x, y, 16));
    events.on('shadowFlee', (x, y) => {
      this.startRing(x, y);
      this.shadowBurst(x, y, 90);
    });
    events.on('lash', (x, y) => {
      this.camera.addShake(0.12);
      this.sparks.burst(x, y + 0.2, 0.4, { count: 14, color: COLORS.magenta, speed: 6, size: 0.1, life: 0.35, gravity: 10 });
    });
    events.on('shadowDefeated', (x, y) => {
      this.startRing(x, y);
      this.shadowBurst(x, y, 110);
      this.explode(x, y);
    });
    events.on('fuseBroken', (x, y) => this.explode(x, y));
    events.on('treasure', (x, y) => this.sparks.burst(x, y, 0.4, { count: 34, color: COLORS.violet, speed: 5, size: 0.15, life: 0.8, gravity: -1 }));
    events.on('pickup', (x, y) => this.sparks.burst(x, y, 0.3, {
      count: 16, color: COLORS.health, speed: 3.4, size: 0.12, life: 0.5, gravity: -2,
    }));
  }

  /** humo negro con chispas violetas. */
  private shadowBurst(x: number, y: number, count: number): void {
    this.camera.addShake(count * 0.004);
    this.drops.burst(x, y, 0.2, { count, color: COLORS.paint, speed: 4.5, size: 0.2, life: 1, gravity: -1.5, lift: 1 });
    this.sparks.burst(x, y, 0.2, { count: Math.ceil(count / 3), color: COLORS.violet, speed: 5, size: 0.1, life: 0.6, gravity: 2 });
  }

  private explode(x: number, y: number): void {
    this.camera.addShake(0.16);
    this.sparks.burst(x, y, 0.2, { count: 30, color: COLORS.magenta, speed: 7, size: 0.18, life: 0.6, gravity: 9 });
    this.sparks.burst(x, y, 0.2, { count: 14, color: COLORS.spark, speed: 4, size: 0.24, life: 0.3, gravity: 0 });
  }
}
