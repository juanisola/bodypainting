import * as THREE from 'three';

/** huesos que mueve la animacion; el personaje mira hacia +z y su izquierda es +x. */
export const BONE_NAMES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
] as const;

export type BoneName = (typeof BONE_NAMES)[number];
export type BoneMap = Readonly<Record<BoneName, THREE.Object3D>>;

const BONE_INDEX = new Map<string, number>(BONE_NAMES.map((name, index) => [name, index]));
export const boneIndex = (name: BoneName): number => BONE_INDEX.get(name)!;

/** como cuelga cada cadena: rigidez alta vuelve antes al reposo y arrastre alto frena el vaiven. */
export interface ChainSpec {
  readonly bones: readonly string[];
  readonly stiffness: number;
  readonly drag: number;
  readonly gravity: number;
  /** desplazamiento de la punta del ultimo hueso, que no tiene hijo que la marque. */
  readonly tip: readonly [number, number, number];
  /** apertura maxima de cada eslabon respecto del peinado, en radianes: chica en la raiz para no descubrir el craneo. */
  readonly limits: readonly number[];
  /** cuanto puede adelantarse al cuerpo, como fraccion de su largo. */
  readonly front?: number;
  /** lado del cuerpo por el que cae: uno adelante, menos uno atras. si un hombro lo alcanza, lo empuja hacia ahi. */
  readonly side?: 1 | -1;
}

const links = (prefix: string, count: number): string[] => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
const skirtPanel = (name: string): ChainSpec => ({ bones: [name], stiffness: 62, drag: 5.5, gravity: 5, tip: [0, -0.16, 0], limits: [0.95], front: 0.34 });

/** la espalda de la melena: la raiz casi no se separa y la libertad crece hacia la punta. */
const backLock = (prefix: string, stiffness: number): ChainSpec => ({
  bones: links(prefix, 5), stiffness, drag: 4.6, gravity: 5, tip: [0, -0.15, 0], limits: [0.16, 0.34, 0.56, 0.8, 1], front: 0.06, side: -1,
});

/** los mechones de adelante se mueven menos: si no, al caer taparian la cara. */
const faceLock = (prefix: string): ChainSpec => ({
  bones: links(prefix, 6), stiffness: 38, drag: 4.8, gravity: 5, tip: [0, -0.11, 0], limits: [0.14, 0.3, 0.5, 0.6, 0.7, 0.8], front: 0.24, side: 1,
});

/** pelo, falda y cadenas: todo lo que cuelga y reacciona al cuerpo. */
export const CHAINS: readonly ChainSpec[] = [
  // rigideces distintas: si las tres se movieran igual, la espalda se veria como una sola tabla.
  backLock('hairB', 30), backLock('hairP', 34), backLock('hairQ', 27),
  faceLock('hairL'), faceLock('hairR'),
  ...['skirtF', 'skirtB', 'skirtL', 'skirtR'].map(skirtPanel),
  { bones: ['drape'], stiffness: 26, drag: 3, gravity: 6, tip: [0, -0.12, 0], limits: [0.9] },
];

type Offset = readonly [number, number, number];

/** capsula del cuerpo que las cadenas no pueden atravesar; sin segundo extremo es una esfera. */
export interface ColliderSpec {
  readonly from: BoneName;
  readonly fromOffset: Offset;
  readonly to?: BoneName;
  readonly toOffset?: Offset;
  readonly radius: number;
  /** radio para el pelo, que tiene espesor y necesita mas aire que la falda; sin este dato vale el otro. */
  readonly hair?: number;
}

export const COLLIDERS: readonly ColliderSpec[] = [
  { from: 'head', fromOffset: [0, 0.047, 0.01], radius: 0.094 },
  { from: 'neck', fromOffset: [0, 0, 0], to: 'head', toOffset: [0, 0, 0], radius: 0.062, hair: 0.075 },
  { from: 'spine', fromOffset: [0, 0.02, 0], to: 'chest', toOffset: [0, 0.1, 0.01], radius: 0.1, hair: 0.125 },
  { from: 'chest', fromOffset: [0, 0.12, 0], to: 'upperArmL', toOffset: [0, 0, 0], radius: 0.06, hair: 0.075 },
  { from: 'chest', fromOffset: [0, 0.12, 0], to: 'upperArmR', toOffset: [0, 0, 0], radius: 0.06, hair: 0.075 },
  { from: 'hips', fromOffset: [0, -0.02, 0], radius: 0.106, hair: 0.135 },
  // con radio cero la falda los ignora: cintura, busto y brazos solo frenan al pelo, que llega hasta ahi.
  { from: 'hips', fromOffset: [0.065, 0.055, 0.012], toOffset: [-0.065, 0.055, 0.012], radius: 0, hair: 0.14 },
  { from: 'chest', fromOffset: [0.075, 0.055, 0.075], toOffset: [-0.075, 0.055, 0.075], radius: 0, hair: 0.1 },
  { from: 'upperArmL', fromOffset: [0, 0, 0], to: 'foreArmL', radius: 0, hair: 0.066 },
  { from: 'upperArmR', fromOffset: [0, 0, 0], to: 'foreArmR', radius: 0, hair: 0.066 },
  { from: 'foreArmL', fromOffset: [0, 0, 0], to: 'handL', radius: 0, hair: 0.055 },
  { from: 'foreArmR', fromOffset: [0, 0, 0], to: 'handR', radius: 0, hair: 0.055 },
  { from: 'thighL', fromOffset: [0, -0.1, 0], radius: 0.099 },
  { from: 'thighR', fromOffset: [0, -0.1, 0], radius: 0.099 },
];

/** ubica un hueso por nombre dentro del modelo cargado. */
export function findBone(root: THREE.Object3D, name: string): THREE.Object3D {
  const bone = root.getObjectByName(name);
  if (!bone) throw new Error(`falta el hueso ${name}`);
  return bone;
}

export const collectBones = (root: THREE.Object3D): BoneMap =>
  Object.fromEntries(BONE_NAMES.map((name) => [name, findBone(root, name)])) as Record<BoneName, THREE.Object3D>;
