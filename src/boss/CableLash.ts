import * as THREE from 'three';
import type { Body } from '../physics/collision';

const WARN_TIME = 0.6;
const SPEED = 9.5;
const HUMP = { height: 0.85, halfWidth: 0.42 } as const;

const VERTEX = /* glsl */ `
uniform float uHead;
uniform float uRise;
varying float vNear;
varying float vAhead;
varying vec3 vNormalView;
void main() {
  vec3 p = position;
  float gap = p.x - uHead;
  float hump = exp(-gap * gap * 7.0) * uRise;
  p.y += hump * ${HUMP.height.toFixed(2)};
  p.z += sin(p.x * 3.1 + uHead * 2.0) * 0.08 * (1.0 - hump);
  vNear = hump;
  vAhead = gap;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uWarn;
varying float vNear;
varying float vAhead;
varying vec3 vNormalView;
void main() {
  // durante el aviso se ve el recorrido entero; despues solo lo que el latigo ya alcanzo.
  if (uWarn <= 0.0 && vAhead > 0.5) discard;
  float rim = pow(1.0 - abs(vNormalView.z), 2.0);
  vec3 color = vec3(0.012, 0.01, 0.02) + vec3(0.42, 0.18, 0.95) * rim * 0.6;
  color += vec3(1.0, 0.36, 0.72) * vNear * 1.9;
  color += vec3(1.0, 0.5, 0.12) * uWarn * 1.5;
  gl_FragColor = vec4(color, 1.0);
}`;

/** latigazo que sale del centro y corre por el piso hacia los dos lados: se salta. */
export class CableLash {
  readonly group = new THREE.Group();
  private clock = Infinity;
  private readonly uniforms = { uHead: { value: 0 }, uRise: { value: 0 }, uWarn: { value: 0 } };

  constructor(private readonly x: number, private readonly floor: number, private readonly length: number) {
    const cable = new THREE.CylinderGeometry(0.075, 0.075, length, 8, 110, true).rotateZ(-Math.PI / 2).translate(length / 2, 0.09, 0);
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(cable, material);
      mesh.scale.x = side;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.position.set(x, floor, 0.05);
    this.reset();
  }

  get isBusy(): boolean {
    return this.clock < WARN_TIME + this.length / SPEED;
  }

  reset(): void {
    this.clock = Infinity;
    this.group.visible = false;
  }

  strike(): void {
    this.clock = 0;
  }

  touches({ x, y, halfWidth }: Body): boolean {
    if (this.clock < WARN_TIME || !this.isBusy) return false;
    return Math.abs(Math.abs(x - this.x) - this.uniforms.uHead.value) < HUMP.halfWidth + halfWidth * 0.5 && y < this.floor + HUMP.height * 0.85;
  }

  /** devuelve verdadero en el cuadro en que el aviso termina y el latigo sale. */
  update(delta: number): boolean {
    const wasWarning = this.clock < WARN_TIME;
    this.clock += delta;
    this.group.visible = this.isBusy;
    const isWarning = this.clock < WARN_TIME;
    this.uniforms.uHead.value = Math.max(0, this.clock - WARN_TIME) * SPEED;
    this.uniforms.uRise.value = Number(!isWarning);
    this.uniforms.uWarn.value = isWarning ? 0.35 + 0.65 * Math.abs(Math.sin(this.clock * 13)) : 0;
    return wasWarning && !isWarning;
  }
}
