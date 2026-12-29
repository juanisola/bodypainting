import * as THREE from 'three';
import { damp } from '../core/math';

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uBlaze;
varying vec2 vPlane;
void main() {
  vec2 grid = vPlane * vec2(88.0, 34.0);
  vec2 cell = floor(grid);
  vec2 local = fract(grid) - 0.5;
  float dot2 = smoothstep(0.3, 0.12, length(local));
  float ripple = length((cell - vec2(44.0, 13.0)) * vec2(1.0, 1.05));
  float wave = 0.5 + 0.5 * sin(ripple * 0.42 - uTime * 6.4);
  float bars = step(cell.y / 34.0, 0.25 + 0.4 * abs(sin(cell.x * 0.7 + uTime * 2.2) * sin(cell.x * 0.23 - uTime)));
  float level = 0.05 + wave * wave * 0.2 + bars * 0.07;
  vec3 color = mix(vec3(0.34, 0.12, 1.0), vec3(0.95, 0.5, 1.0), wave * wave);
  // durante la pelea la pantalla se enciende para que la sombra se recorte en negro.
  float glow = uBlaze * (0.5 + 0.5 * wave);
  color = mix(color, vec3(1.0, 0.28, 0.78), uBlaze * 0.6);
  gl_FragColor = vec4(vec3(0.008, 0.006, 0.02) + color * (dot2 * level * (1.0 + 1.6 * uBlaze) + glow * 0.10), 1.0);
}`;

/** pared de puntos led del cuadro de baile, con ondas sonoras animadas. */
export class StageWall {
  readonly mesh: THREE.Mesh;
  private readonly time = { value: 0 };
  private readonly blaze = { value: 0 };

  constructor(x: number, y: number, width: number, height: number) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vPlane; void main() { vPlane = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: FRAGMENT,
        uniforms: { uTime: this.time, uBlaze: this.blaze },
      }),
    );
    this.mesh.position.set(x, y + height / 2, -3.7);
  }

  /** sube o baja de a poco el brillo de fondo. */
  setBlaze(target: number, delta: number): void {
    this.blaze.value = damp(this.blaze.value, target, 1.8, delta);
  }

  update(time: number): void {
    this.time.value = time;
  }
}
