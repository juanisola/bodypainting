import * as THREE from 'three';

/** extremidad de dos tramos: dado donde va la punta, calcula hombro y codo o cadera y rodilla. */
export class LimbSolver {
  readonly upper = new THREE.Quaternion();
  readonly lower = new THREE.Quaternion();
  private readonly upperLength: number;
  private readonly lowerLength: number;
  private readonly upperAxis: THREE.Vector3;
  private readonly lowerAxis: THREE.Vector3;
  private readonly reach = new THREE.Vector3();
  private readonly bend = new THREE.Vector3();
  private readonly joint = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly swing = new THREE.Quaternion();

  /** los tramos llegan como desplazamientos en reposo, donde todos los huesos miran igual. */
  constructor(upperOffset: THREE.Vector3, lowerOffset: THREE.Vector3) {
    this.upperLength = upperOffset.length();
    this.lowerLength = lowerOffset.length();
    this.upperAxis = upperOffset.clone().normalize();
    this.lowerAxis = lowerOffset.clone().normalize();
  }

  get length(): number {
    return this.upperLength + this.lowerLength;
  }

  /** root y target en el mismo espacio que parent; pole es hacia donde se dobla la articulacion. */
  solve(root: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3, parent: THREE.Quaternion): void {
    const { reach, bend, joint, axis, swing, upperLength: a, lowerLength: b } = this;
    reach.subVectors(target, root);
    // nunca se estira del todo: una articulacion trabada es lo primero que delata a un muneco.
    const distance = Math.min(Math.max(reach.length(), Math.abs(a - b) + 0.02), (a + b) * 0.997);
    reach.normalize();
    bend.copy(pole).addScaledVector(reach, -pole.dot(reach)).normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    joint.copy(reach).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
    axis.copy(this.upperAxis).applyQuaternion(parent);
    this.upper.copy(swing.setFromUnitVectors(axis, bend.copy(joint).normalize())).multiply(parent);
    axis.copy(this.lowerAxis).applyQuaternion(this.upper);
    bend.copy(reach).multiplyScalar(distance).sub(joint).normalize();
    this.lower.copy(swing.setFromUnitVectors(axis, bend)).multiply(this.upper);
  }
}
