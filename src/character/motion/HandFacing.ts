import * as THREE from 'three';
import type { Side } from './PoseWriter';

/** parte del giro que hace el antebrazo: el radio rueda sobre el cubito y la muneca sola se retorceria. */
const FOREARM_SHARE = 0.6;

/** eje local de los dedos, eje de la palma y su perpendicular, como rotacion. */
const basisTurn = (fingers: THREE.Vector3, palm: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion => {
  AXES.y.copy(fingers).normalize();
  AXES.x.crossVectors(AXES.y, palm).normalize();
  AXES.z.crossVectors(AXES.x, AXES.y);
  return out.setFromRotationMatrix(MATRIX.makeBasis(AXES.x, AXES.y, AXES.z));
};
const AXES = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
const MATRIX = new THREE.Matrix4();

/**
 * orienta la palma hacia lo que toca. resolver solo la posicion de la muneca deja a los dedos
 * siguiendo la linea del antebrazo, que al tocar la cabeza los hace atravesar la cara.
 */
export class HandFacing {
  private readonly rest = new THREE.Quaternion();
  /** direccion del antebrazo en reposo, alrededor de la cual gira la mano. */
  private readonly forearm: THREE.Vector3;
  private readonly wanted = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();

  constructor(hand: THREE.Object3D, side: Side) {
    const suffix = side === 0 ? 'L' : 'R';
    const knuckle = (finger: string): THREE.Vector3 => hand.getObjectByName(`${finger}1${suffix}`)!.position;
    const fingers = knuckle('middle').clone().normalize();
    const palm = knuckle('index').clone().sub(knuckle('pinky')).cross(fingers);
    // cada mano es espejo de la otra: la palma en reposo mira siempre hacia el cuerpo.
    if (palm.x * (side === 0 ? -1 : 1) < 0) palm.negate();
    basisTurn(fingers, palm, this.rest).invert();
    this.forearm = hand.position.clone().normalize();
  }

  /** fingers y palm llegan en el espacio del cuerpo; fore y hand son los giros locales a corregir. */
  solve(fingers: THREE.Vector3, palm: THREE.Vector3, forearmTurn: THREE.Quaternion, fore: THREE.Quaternion, hand: THREE.Quaternion, weight: number): void {
    const { wanted, twist, forearm } = this;
    basisTurn(fingers, palm, wanted).multiply(this.rest).premultiply(twist.copy(forearmTurn).invert());
    if (wanted.w < 0) wanted.set(-wanted.x, -wanted.y, -wanted.z, -wanted.w);
    const along = wanted.x * forearm.x + wanted.y * forearm.y + wanted.z * forearm.z;
    twist.setFromAxisAngle(forearm, 2 * Math.atan2(along, wanted.w) * FOREARM_SHARE * weight);
    fore.multiply(twist);
    hand.slerp(wanted.premultiply(twist.invert()), weight);
  }
}
