import * as THREE from 'three';
import { smoothstep } from '../core/math';
import { refineJoints, writeInfluences, type Attribute } from './refineJoints';
import { findBone } from './skeletonSpec';

/** articulacion con un hueso intermedio entre el que gira y su hueso de arriba. */
interface Joint {
  readonly name: string;
  readonly parent: string;
  readonly child: string;
  /** metros a cada lado del pivote en los que la piel pasa de un hueso al otro; sin este dato vale el reparto del modelo. */
  readonly span?: number;
  /** parte del grosor que se conserva; sin este dato, todo. */
  readonly hold?: number;
}

/** el reparto esculpido de codos y rodillas es angosto: conservando el grosor terminaria en punta. */
const ELBOW = 0.05;
const KNEE = 0.07;
/** una rodilla doblada se aplana contra la rotula: con todo el grosor parecia hinchada. */
const KNEE_HOLD = 0.7;
const JOINTS: readonly Joint[] = ['L', 'R'].flatMap((side) => [
  { name: `elbow${side}`, parent: `upperArm${side}`, child: `foreArm${side}`, span: ELBOW },
  { name: `knee${side}`, parent: `thigh${side}`, child: `shin${side}`, span: KNEE, hold: KNEE_HOLD },
  { name: `shoulder${side}`, parent: 'chest', child: `upperArm${side}` },
]);

/** la ropa que dobla en codos y rodillas esta pintada sobre la piel: es la unica malla que pide mas puntos. */
const SKIN = 'skinBody';

interface Helper {
  readonly bone: THREE.Bone;
  readonly source: THREE.Object3D;
}

/** las mallas se comparten entre cuerpos: sus pesos se reparten una sola vez. */
const shared = new WeakSet<THREE.BufferGeometry>();

/**
 * huesos que acompanan a una articulacion con la mitad de su giro. mezclar directo dos huesos muy girados acerca
 * la piel al eje y el codo se afina como una manguera doblada; con un paso intermedio conserva su grosor.
 * se agregan al cargar, asi sirven para cualquier vestuario sin regenerar sus archivos.
 */
export class HelperBones {
  private readonly helpers: readonly Helper[];

  constructor(root: THREE.Object3D) {
    this.helpers = JOINTS.map(({ name, child }) => {
      const source = findBone(root, child);
      // una copia de un cuerpo ya preparado trae los suyos.
      const bone = (root.getObjectByName(name) as THREE.Bone | undefined) ?? new THREE.Bone();
      bone.name = name;
      bone.position.copy(source.position);
      source.parent!.add(bone);
      return { bone, source };
    });
    root.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) this.extend(object);
    });
  }

  /** va despues de todas las capas de la pose: copia el resultado, no la intencion. */
  update(): void {
    for (const { bone, source } of this.helpers) {
      bone.position.copy(source.position);
      bone.quaternion.identity().slerp(source.quaternion, 0.5);
    }
  }

  private extend(mesh: THREE.SkinnedMesh): void {
    const { bones, boneInverses } = mesh.skeleton;
    if (!bones.includes(this.helpers[0].bone)) {
      // comparten pivote y orientacion de reposo con el hueso que siguen, asi que tambien su matriz inversa.
      const inverses = this.helpers.map(({ source }) => boneInverses[bones.indexOf(source as THREE.Bone)].clone());
      mesh.bind(new THREE.Skeleton([...bones, ...this.helpers.map(({ bone }) => bone)], [...boneInverses, ...inverses]), mesh.bindMatrix);
    }
    if (mesh.name === SKIN && !shared.has(mesh.geometry)) {
      refineJoints(mesh.geometry, JOINTS.flatMap(({ child, span }) => {
        const index = mesh.skeleton.bones.findIndex(({ name }) => name === child);
        return span === undefined ? [] : [{ center: restPlace(mesh.skeleton, index), radius: span * 1.5 }];
      }));
    }
    shareWeights(mesh.geometry, mesh.skeleton);
  }
}

/**
 * pasa al hueso intermedio lo que se repartian los dos de la articulacion: cada vertice termina entre el intermedio
 * y uno solo de los otros, con el mismo giro promedio.
 */
export function shareWeights(geometry: THREE.BufferGeometry, skeleton: THREE.Skeleton): void {
  if (shared.has(geometry)) return;
  shared.add(geometry);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const index = (name: string): number => skeleton.bones.findIndex((bone) => bone.name === name);
  const point = new THREE.Vector3();
  for (const { name, parent, child, span, hold = 1 } of JOINTS) {
    const [helper, above, below] = [index(name), index(parent), index(child)];
    const pivot = restPlace(skeleton, below);
    const along = pivot.clone().sub(restPlace(skeleton, above)).normalize();
    // hacia afuera y arriba del brazo: de ese lado esta el hombro redondo y del otro la axila.
    const outward = new THREE.Vector3(-along.y * Math.sign(pivot.x), Math.abs(along.x), 0);
    for (let vertex = 0; vertex < skinIndex.count; vertex++) {
      const upper = slotOf(skinIndex, skinWeight, vertex, above);
      const lower = slotOf(skinIndex, skinWeight, vertex, below);
      const held = (upper < 0 ? 0 : skinWeight.getComponent(vertex, upper)) + (lower < 0 ? 0 : skinWeight.getComponent(vertex, lower));
      if (held === 0 || (span === undefined && (upper < 0 || lower < 0))) continue;
      point.fromBufferAttribute(position, vertex).sub(pivot);
      const turned = span === undefined ? skinWeight.getComponent(vertex, lower) / held : smoothstep(-span, span, point.dot(along));
      const amount = span === undefined ? smoothstep(-0.005, 0.03, point.dot(outward)) : hold;
      // parabola y no dos rectas: el quiebre en el medio se veia como una punta en la rodilla.
      const middle = amount * (1 - (2 * turned - 1) ** 2);
      const solo = amount * (2 * turned - 1) ** 2;
      const kept = 1 - amount;
      writeShares(skinIndex, skinWeight, vertex, [upper, lower], held, [
        [above, kept * (1 - turned) + (turned < 0.5 ? solo : 0)],
        [below, kept * turned + (turned < 0.5 ? 0 : solo)],
        [helper, middle],
      ]);
    }
  }
  skinIndex.needsUpdate = true;
  skinWeight.needsUpdate = true;
}

/** en reposo ningun hueso esta girado: la inversa es solo su posicion con el signo cambiado. */
const restPlace = ({ boneInverses }: THREE.Skeleton, bone: number): THREE.Vector3 =>
  new THREE.Vector3().setFromMatrixPosition(boneInverses[bone]).negate();

/** lugar que ocupa un hueso entre las cuatro influencias de un vertice, o menos uno si no lo mueve. */
function slotOf(indices: Attribute, weights: Attribute, vertex: number, bone: number): number {
  for (let slot = 0; slot < 4; slot++) {
    if (indices.getComponent(vertex, slot) === bone && weights.getComponent(vertex, slot) > 0) return slot;
  }
  return -1;
}

/** reparte lo que tenian los huesos de la articulacion entre los nuevos; si no hay lugar, se pierde el que menos pesa. */
function writeShares(
  indices: Attribute, weights: Attribute, vertex: number, freed: readonly number[], held: number, shares: readonly (readonly [bone: number, share: number])[],
): void {
  const influences = shares.map(([bone, share]) => [bone, share * held] as const).filter(([, weight]) => weight > 0);
  for (let slot = 0; slot < 4; slot++) {
    const weight = weights.getComponent(vertex, slot);
    if (!freed.includes(slot) && weight > 0) influences.push([indices.getComponent(vertex, slot), weight]);
  }
  writeInfluences(indices, weights, vertex, influences);
}
