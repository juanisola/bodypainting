import * as THREE from 'three';
import { damp } from '../core/math';
import type { Exit } from './Exit';

const CONE = { height: 9, radius: 1.5 } as const;
const VEIL = { width: 70, height: 40, opacity: 0.93 } as const;
/** la marca se ve desde el principio; el resto de la luz espera a que ella llegue. */
const IDLE = 0.22;

/** cierre del ensayo: se apaga todo menos un foco y ella baila debajo. */
export class SpotMark implements Exit {
  readonly group = new THREE.Group();
  readonly depth = 0;
  readonly step = 0;
  readonly mouth = null;
  readonly lift = 0;
  private level = 0;
  private isLeaving = false;
  private isOpen = false;
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** se dibuja solo la mitad de atras del cono: la de adelante lavaria a quien baila. */
  private readonly cone: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly disc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly power = { value: 0 };

  constructor(readonly x: number, readonly y: number) {
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(VEIL.width, VEIL.height), new THREE.MeshBasicMaterial({
      color: 0x020105, transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    this.veil.position.set(0, 4, -2.6);
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, CONE.radius, CONE.height, 48, 1, true), new THREE.ShaderMaterial({
      uniforms: { uPower: this.power }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
varying vec2 vMap;
varying float vRim;
void main() {
  vMap = uv;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vRim = abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
  gl_Position = projectionMatrix * view;
}`,
      fragmentShader: /* glsl */ `
uniform float uPower;
varying vec2 vMap;
varying float vRim;
void main() {
  gl_FragColor = vec4(vec3(1.0, 0.86, 0.96) * vRim * vRim * (0.03 + 0.2 * vMap.y * vMap.y) * uPower, 1.0);
}`,
    }));
    this.cone.position.y = CONE.height / 2;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(CONE.radius, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      color: 0xffd8f0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.disc.position.y = 0.03;
    this.group.position.set(x, y, 0);
    this.group.add(this.veil, this.cone, this.disc);
    this.reset();
  }

  get glow(): number {
    return IDLE + this.level * 5;
  }

  contains(x: number, y: number): boolean {
    return this.isOpen && Math.abs(x - this.x) < 0.5 && Math.abs(y - this.y) < 0.6;
  }

  /** mientras dura la pelea pisar la marca no termina nada. */
  unlock(): void {
    this.isOpen = true;
  }

  leave(): void {
    this.isLeaving = true;
  }

  reset(): void {
    this.isLeaving = this.isOpen = false;
    this.level = 0;
    this.present();
  }

  update(delta: number): void {
    this.level = damp(this.level, Number(this.isLeaving), 1.6, delta);
    this.present();
  }

  private present(): void {
    this.veil.visible = this.level > 0.01;
    this.veil.material.opacity = this.level * VEIL.opacity;
    this.power.value = IDLE + this.level * (1 - IDLE) * 2;
    this.disc.material.opacity = 0.1 + this.level * 0.05;
  }
}
