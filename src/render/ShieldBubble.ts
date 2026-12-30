import * as THREE from 'three';
import { MELEE, PAINT, PLAYER } from '../config/gameConfig';
import { PALETTE } from '../config/palette';
import type { EventBus } from '../core/EventBus';
import { damp } from '../core/math';
import type { Player } from '../entities/Player';
import { ARC_FRAGMENT, ARC_VERTEX, BUBBLE_FRAGMENT, BUBBLE_VERTEX } from './shieldShader';

/** medio ancho y medio alto de la burbuja: envuelve pelo y zapatos sin tapar el piso. */
const SIZE = new THREE.Vector3(0.86, 1.12, 0.86);
const CENTER = 0.95;
/** el golpe con escudo llega mas lejos pero no mas alto. */
const ARC_HEIGHT = 1.05;

const boosted = (color: number, amount: number): THREE.Color => new THREE.Color(color).multiplyScalar(amount);
const additive = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

/** burbuja del escudo y arco del golpe cercano; solo dibuja, las reglas estan en las entidades. */
export class ShieldBubble {
  readonly group = new THREE.Group();
  private readonly shield = {
    uTime: { value: 0 }, uPower: { value: 0 }, uCharge: { value: 1 }, uHit: { value: 0 }, uFacing: { value: 1 }, uStretch: { value: 0 },
    uHitSide: { value: new THREE.Vector3(1, 0, 0) }, uColor: { value: boosted(PALETTE.violet, 1.5) }, uAccent: { value: boosted(PALETTE.magenta, 1.5) },
  };
  private readonly swing = { uLife: { value: 0 }, uColor: { value: new THREE.Color() } };
  private readonly plain = boosted(PALETTE.violet, 2);
  private readonly amplified = boosted(PALETTE.magenta, 1.5);
  private readonly bubble: THREE.Mesh;
  private readonly arc: THREE.Mesh;

  constructor(events: EventBus) {
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), additive(BUBBLE_VERTEX, BUBBLE_FRAGMENT, this.shield));
    this.bubble.scale.copy(SIZE);
    const arcMaterial = additive(ARC_VERTEX, ARC_FRAGMENT, this.swing);
    arcMaterial.side = THREE.DoubleSide;
    this.arc = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.05, 48, 1, -1.2, 2.4), arcMaterial);
    this.bubble.visible = this.arc.visible = false;
    this.group.add(this.bubble, this.arc);
    events.on('shieldOn', () => { this.shield.uHit.value = 0.6; });
    events.on('shieldHit', (x) => {
      this.shield.uHit.value = 1;
      this.shield.uHitSide.value.set(Math.sign(x - this.bubble.position.x) || 1, 0.1, 0.3).normalize();
    });
  }

  update(delta: number, time: number, player: Player): void {
    const { body, shield: { active }, facing, strike, energy, meleeReach } = player;
    const { uTime, uPower, uCharge, uHit, uFacing, uStretch } = this.shield;
    uTime.value = time;
    uPower.value = damp(uPower.value, Number(active), active ? 14 : 9, delta);
    uCharge.value = energy / PAINT.maxEnergy;
    uHit.value = damp(uHit.value, 0, 5, delta);
    uFacing.value = facing;
    // el tramo que se estira es justo lo que el escudo le suma al golpe.
    uStretch.value = active ? Math.sin(strike * Math.PI) * (MELEE.shieldReach / SIZE.x - 1) : 0;
    this.bubble.visible = uPower.value > 0.01;
    this.bubble.position.set(body.x, body.y + CENTER, player.depth);
    // nace desde los parlantes y al apagarse se abre: se distingue encender de cortar.
    this.bubble.scale.copy(SIZE).multiplyScalar(active ? 0.7 + 0.3 * uPower.value : 1.25 - 0.25 * uPower.value);
    this.arc.visible = strike > 0;
    if (!this.arc.visible) return;
    this.swing.uLife.value = strike;
    this.swing.uColor.value.copy(active || player.isPainted ? this.amplified : this.plain);
    this.arc.position.set(body.x, body.y + PLAYER.muzzleHeight, 0.35);
    this.arc.scale.set(facing * meleeReach, ARC_HEIGHT, 1);
  }
}
