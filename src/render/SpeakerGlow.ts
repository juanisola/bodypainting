import * as THREE from 'three';
import { damp } from '../core/math';

const SIZE = 0.62;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uCharge;
uniform float uFlash;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float radius = length(vUv);
  float fade = 1.0 - smoothstep(0.35, 1.0, radius);
  // mientras carga, los anillos viajan hacia el cono: la energia se junta y todavia no sale.
  float inward = pow(0.5 + 0.5 * sin(radius * 26.0 + uTime * 22.0), 6.0) * uCharge;
  float ready = step(1.0, uCharge) * (0.6 + 0.4 * sin(uTime * 38.0));
  float angle = atan(vUv.y, vUv.x);
  float rays = pow(0.5 + 0.5 * sin(angle * 7.0 + uTime * 5.0), 5.0) * (uFlash + ready * 0.5);
  float core = exp(-radius * radius * mix(210.0, 90.0, max(uCharge * 0.75, uFlash)));
  vec3 color = uColor * (inward * 0.5 + rays * 0.3) * fade;
  color += mix(uColor, vec3(1.0), 0.6) * core * (uCharge * 0.5 + uFlash * 0.75 + ready * 0.3);
  gl_FragColor = vec4(color, 1.0);
}
`;

/** luz visible en cada cono: anuncia la carga y marca de donde sale cada disparo. */
export class SpeakerGlow {
  readonly group = new THREE.Group();
  private readonly uniforms = {
    uTime: { value: 0 }, uCharge: { value: 0 }, uFlash: { value: 0 }, uColor: { value: new THREE.Color() },
  };
  private readonly normalColor = new THREE.Color(0xb04dff).multiplyScalar(1.7);
  private readonly paintColor = new THREE.Color(0xff2fa8).multiplyScalar(1.8);
  private readonly quads: THREE.Mesh[];

  constructor() {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const plane = new THREE.PlaneGeometry(SIZE, SIZE);
    this.quads = [0, 1].map(() => new THREE.Mesh(plane, material));
    this.group.add(...this.quads);
  }

  update(delta: number, time: number, speakers: readonly THREE.Vector3[], charge: number, flash: number, painted: boolean): void {
    const { uTime, uCharge, uFlash, uColor } = this.uniforms;
    uTime.value = time;
    uCharge.value = damp(uCharge.value, charge, charge > uCharge.value ? 30 : 14, delta);
    if (charge >= 1) uCharge.value = 1;
    uFlash.value = flash;
    uColor.value.copy(painted ? this.paintColor : this.normalColor);
    this.group.visible = uCharge.value > 0.01 || flash > 0.01;
    this.quads.forEach((quad, index) => {
      quad.position.copy(speakers[index]);
      // apenas adelante del cono, para que el propio cuerpo no lo corte.
      quad.position.z += 0.05;
    });
  }
}
