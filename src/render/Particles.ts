import * as THREE from 'three';
import { randomRange } from '../core/math';

const VERTEX = /* glsl */ `
attribute float size;
attribute vec4 tint;
varying vec4 vTint;
uniform float uScale;
void main() {
  vTint = tint;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = size * uScale / -view.z;
}`;

const FRAGMENT = /* glsl */ `
varying vec4 vTint;
void main() {
  vec2 point = gl_PointCoord * 2.0 - 1.0;
  float distance = dot(point, point);
  if (distance > 1.0 || vTint.a < 0.01) discard;
  float shine = smoothstep(0.25, 0.0, length(point - vec2(-0.3, -0.35)));
  gl_FragColor = vec4(vTint.rgb + shine * SHINE, vTint.a * SOFT(distance));
}`;

/** parametros de una rafaga de particulas. */
export interface BurstOptions {
  readonly count: number;
  readonly color: THREE.Color;
  readonly speed: number;
  readonly size: number;
  readonly life: number;
  readonly gravity: number;
  readonly lift?: number;
}

/** reserva fija de particulas; nunca crea objetos durante la partida. */
export class Particles {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly tints: Float32Array;
  private readonly sizes: Float32Array;
  private readonly lives: Float32Array;
  private readonly spans: Float32Array;
  private readonly gravities: Float32Array;
  private readonly scale = { value: 1 };
  private cursor = 0;
  /** parte de cada rafaga que se emite; nunca baja de una para que el golpe se siga leyendo. */
  density = 1;

  constructor(private readonly capacity: number, glowing: boolean) {
    this.positions = new Float32Array(capacity * 3);
    this.velocities = new Float32Array(capacity * 3);
    this.tints = new Float32Array(capacity * 4);
    this.sizes = new Float32Array(capacity);
    this.lives = new Float32Array(capacity);
    this.spans = new Float32Array(capacity).fill(1);
    this.gravities = new Float32Array(capacity);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(this.tints, 4));
    geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    const defines = { SHINE: glowing ? '0.0' : '0.55', 'SOFT(d)': glowing ? '(1.0 - d)' : '1.0' };
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, uniforms: { uScale: this.scale },
      transparent: true, depthWrite: false,
      blending: glowing ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.points.frustumCulled = false;
  }

  /** el tamano en pixeles depende de la altura real del lienzo. */
  setViewport(pixelHeight: number, fov: number): void {
    this.scale.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
  }

  burst(x: number, y: number, z: number, options: BurstOptions): void {
    const count = Math.max(1, Math.round(options.count * this.density));
    for (let i = 0; i < count; i++) this.spawn(x, y, z, options);
  }

  /** sin particulas vivas no se suben los datos a la placa ni se pide el dibujo. */
  update(delta: number): void {
    let isAlive = false;
    for (let i = 0; i < this.capacity; i++) {
      if (this.lives[i] <= 0) continue;
      isAlive = true;
      this.lives[i] = Math.max(0, this.lives[i] - delta);
      this.velocities[i * 3 + 1] -= this.gravities[i] * delta;
      this.positions[i * 3] += this.velocities[i * 3] * delta;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * delta;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * delta;
      this.tints[i * 4 + 3] = Math.min(1, this.lives[i] / this.spans[i] * 1.6);
    }
    this.points.visible = isAlive;
    if (!isAlive) return;
    const { position, tint, size } = this.points.geometry.attributes;
    position.needsUpdate = tint.needsUpdate = size.needsUpdate = true;
  }

  /** reutiliza siempre la particula mas antigua. */
  private spawn(x: number, y: number, z: number, options: BurstOptions): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    const angle = Math.random() * Math.PI * 2;
    const speed = options.speed * randomRange(0.25, 1);
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.velocities[i * 3] = Math.cos(angle) * speed;
    this.velocities[i * 3 + 1] = Math.sin(angle) * speed + (options.lift ?? 0);
    this.velocities[i * 3 + 2] = randomRange(-0.4, 0.4) * speed;
    this.tints[i * 4] = options.color.r;
    this.tints[i * 4 + 1] = options.color.g;
    this.tints[i * 4 + 2] = options.color.b;
    this.tints[i * 4 + 3] = 1;
    this.sizes[i] = options.size * randomRange(0.5, 1);
    this.lives[i] = this.spans[i] = options.life * randomRange(0.5, 1);
    this.gravities[i] = options.gravity;
  }
}
