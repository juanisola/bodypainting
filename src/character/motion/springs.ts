import * as THREE from 'three';

/** resorte amortiguado de un valor: damping menor a uno pasa de largo y vuelve, como un cuerpo con masa. */
export class Spring {
  value = 0;
  private speed = 0;

  constructor(private readonly frequency: number, private readonly damping: number) {}

  update(target: number, delta: number): number {
    const w = this.frequency;
    this.speed += ((target - this.value) * w * w - this.speed * 2 * this.damping * w) * delta;
    this.value += this.speed * delta;
    return this.value;
  }

  /** golpe seco, por ejemplo al caer o al disparar. */
  kick(speed: number): void {
    this.speed += speed;
  }
}

const MAX_STEP = 1 / 70;

/**
 * rotacion con masa: persigue la pose y llega tarde.
 * con distinta frecuencia por hueso, el movimiento nace en la pelvis y se propaga hasta las manos.
 */
export class TurnSpring {
  readonly value = new THREE.Quaternion();
  private readonly speed = new THREE.Vector3();
  private readonly error = new THREE.Quaternion();
  private readonly push = new THREE.Vector3();
  private started = false;

  update(target: THREE.Quaternion, frequency: number, damping: number, delta: number): void {
    if (!this.started) {
      this.value.copy(target);
      this.started = true;
    }
    const steps = Math.max(1, Math.ceil(delta / MAX_STEP));
    for (let i = 0; i < steps; i++) this.step(target, frequency, damping, delta / steps);
  }

  private step(target: THREE.Quaternion, frequency: number, damping: number, delta: number): void {
    const { value, speed, error, push } = this;
    error.copy(value).invert().premultiply(target);
    // el camino corto evita que un brazo de la vuelta larga.
    const sign = error.w < 0 ? -1 : 1;
    const sine = Math.hypot(error.x, error.y, error.z);
    const angle = 2 * Math.atan2(sine, error.w * sign);
    const scale = sine < 1e-6 ? 0 : (sign * angle) / sine;
    push.set(error.x, error.y, error.z).multiplyScalar(scale * frequency * frequency);
    speed.addScaledVector(push, delta).multiplyScalar(1 / (1 + 2 * damping * frequency * delta));
    const turn = speed.length() * delta;
    if (turn < 1e-7) return;
    const half = Math.sin(turn / 2) / (turn / delta);
    error.set(speed.x * half, speed.y * half, speed.z * half, Math.cos(turn / 2));
    value.premultiply(error).normalize();
  }
}
