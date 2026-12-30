import * as THREE from 'three';
import { createRandom } from '../core/math';

const DROP_COUNT = 700;

/** la caida se calcula en la gpu; el modulo repite las gotas alrededor de la camara. */
const VERTEX = /* glsl */ `
uniform float uTime;
uniform vec2 uCenter;
attribute vec4 drop;
varying float vFade;
const vec2 AREA = vec2(34.0, 20.0);
void main() {
  float speed = 17.0 + drop.w * 9.0;
  vec2 place = vec2(drop.x * AREA.x - uTime * 2.6, drop.y * AREA.y - uTime * speed);
  place = mod(place - uCenter, AREA) - AREA * 0.5 + uCenter;
  // el interior del departamento queda seco.
  float outside = step(16.6, place.x);
  vec3 point = vec3(place + position.xy * vec2(1.0, 0.6 + drop.w * 0.7), drop.z);
  point.x += position.y * 0.09;
  vFade = (0.5 + position.y) * outside;
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
}`;

const FRAGMENT = /* glsl */ `
varying float vFade;
void main() {
  gl_FragColor = vec4(vec3(0.5, 0.62, 1.0) * vFade * 0.24, 1.0);
}`;

/** lluvia fina en todo el exterior. */
export class Rain {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private readonly uniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() } };

  constructor() {
    const random = createRandom(5);
    const drops = Float32Array.from({ length: DROP_COUNT * 4 }, (_, index) =>
      index % 4 === 2 ? -9 + random() * 13 : random());
    const plane = new THREE.PlaneGeometry(0.014, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position);
    geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(drops, 4));
    geometry.instanceCount = DROP_COUNT;
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.mesh.frustumCulled = false;
  }

  setDensity(density: number): void {
    this.mesh.geometry.instanceCount = Math.round(DROP_COUNT * density);
  }

  update(time: number, cameraX: number, cameraY: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uCenter.value.set(cameraX, cameraY);
  }
}
