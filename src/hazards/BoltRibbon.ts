import * as THREE from 'three';

const SEGMENTS = 22;
const BRANCHES = 3;
const BRANCH_SEGMENTS = 6;
const TOTAL_SEGMENTS = SEGMENTS + BRANCHES * BRANCH_SEGMENTS;
const TOTAL_POINTS = SEGMENTS + 1 + BRANCHES * (BRANCH_SEGMENTS + 1);

const VERTEX = /* glsl */ `
attribute float side;
varying float vSide;
void main() {
  vSide = side;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uPower;
varying float vSide;
void main() {
  float distance = abs(vSide);
  float core = smoothstep(0.1, 0.03, distance);
  float glow = pow(max(0.0, 1.0 - distance), 3.0) * 0.8;
  gl_FragColor = vec4((uColor * glow + vec3(0.75, 0.9, 1.0) * core * 1.7) * uPower, 1.0);
}`;

/** rayo con ramas; reescribe siempre los mismos vertices en lugar de crear mallas. */
export class BoltRibbon {
  readonly mesh: THREE.Mesh;
  private readonly positions = new Float32Array(TOTAL_POINTS * 2 * 3);
  private readonly pathX = new Float32Array(SEGMENTS + 1);
  private readonly power = { value: 1 };
  private readonly attribute: THREE.BufferAttribute;
  private cursor = 0;

  constructor(private readonly length: number, private readonly width: number, color: number) {
    const geometry = new THREE.BufferGeometry();
    this.attribute = new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.attribute);
    const sides = Float32Array.from({ length: TOTAL_POINTS * 2 }, (_, index) => (index % 2 === 0 ? -1 : 1));
    geometry.setAttribute('side', new THREE.BufferAttribute(sides, 1));
    geometry.setIndex(this.createIndices());
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uColor: { value: new THREE.Color(color) }, uPower: this.power },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    this.mesh.frustumCulled = false;
    this.reshape();
  }

  setPower(value: number): void {
    this.power.value = value;
  }

  /** sortea un nuevo recorrido entre el emisor y el suelo. */
  reshape(): void {
    this.cursor = 0;
    let drift = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const progress = i / SEGMENTS;
      // los extremos quedan fijos para que el impacto coincida con la zona de dano.
      const envelope = Math.sin(progress * Math.PI) ** 0.6;
      drift = drift * 0.72 + (Math.random() - 0.5) * 0.62;
      this.pathX[i] = drift * envelope;
      this.pushPoint(this.pathX[i], this.length * (1 - progress), this.width);
    }
    for (let i = 0; i < BRANCHES; i++) this.pushBranch();
    this.attribute.needsUpdate = true;
  }

  private pushBranch(): void {
    const start = 2 + Math.floor(Math.random() * (SEGMENTS - 9));
    const direction = Math.random() < 0.5 ? -1 : 1;
    const step = this.length / SEGMENTS;
    let x = this.pathX[start];
    let y = this.length * (1 - start / SEGMENTS);
    for (let i = 0; i <= BRANCH_SEGMENTS; i++) {
      this.pushPoint(x, y, this.width * 0.5 * (1 - i / BRANCH_SEGMENTS));
      x += direction * Math.random() * step * 0.85;
      y -= Math.random() * step;
    }
  }

  private pushPoint(x: number, y: number, width: number): void {
    const offset = this.cursor * 6;
    this.positions[offset] = x - width;
    this.positions[offset + 1] = y;
    this.positions[offset + 3] = x + width;
    this.positions[offset + 4] = y;
    this.cursor++;
  }

  private createIndices(): number[] {
    const indices: number[] = [];
    const strips = [SEGMENTS, ...Array<number>(BRANCHES).fill(BRANCH_SEGMENTS)];
    let point = 0;
    for (const strip of strips) {
      for (let i = 0; i < strip; i++, point++) {
        const a = point * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      point++;
    }
    if (indices.length !== TOTAL_SEGMENTS * 6) throw new Error('indices de rayo inconsistentes');
    return indices;
  }
}
