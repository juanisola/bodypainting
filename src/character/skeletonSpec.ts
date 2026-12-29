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
  /** cuanto puede levantarse sobre la horizontal y adelantarse al cuerpo, como fraccion de su largo. */
  readonly rise?: number;
  readonly front?: number;
}

const links = (prefix: string, count: number): string[] => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
const skirtPanel = (name: string): ChainSpec => ({ bones: [name], stiffness: 62, drag: 5.5, gravity: 5, tip: [0, -0.16, 0] });

/** los mechones de adelante se mueven menos: si no, al caer taparian la cara. */
const FACE_LOCK = { rise: -0.5, front: 0.12 } as const;

/** la melena de atras choca con el cuello: no puede cruzarlo al frenar. */
const NAPE = { front: 0.06 } as const;

/** pelo, falda y cadenas: todo lo que cuelga y reacciona al cuerpo. */
export const CHAINS: readonly ChainSpec[] = [
  { bones: links('hairB', 5), stiffness: 30, drag: 4.2, gravity: 7, tip: [0, -0.14, 0], ...NAPE },
  { bones: links('hairL', 4), stiffness: 34, drag: 4.6, gravity: 7, tip: [0.01, -0.16, 0.01], ...FACE_LOCK },
  { bones: links('hairR', 4), stiffness: 34, drag: 4.6, gravity: 7, tip: [-0.01, -0.16, 0.01], ...FACE_LOCK },
  ...['skirtF', 'skirtB', 'skirtL', 'skirtR'].map(skirtPanel),
  { bones: ['drape'], stiffness: 26, drag: 3, gravity: 6, tip: [0, -0.12, 0] },
];

/** esfera del cuerpo que las cadenas no pueden atravesar. */
export interface ColliderSpec {
  readonly bone: BoneName;
  readonly offset: readonly [number, number, number];
  readonly radius: number;
}

export const COLLIDERS: readonly ColliderSpec[] = [
  { bone: 'head', offset: [0, 0.05, 0.01], radius: 0.092 },
  { bone: 'chest', offset: [0, 0.1, 0.01], radius: 0.094 },
  { bone: 'chest', offset: [0, 0, 0.018], radius: 0.098 },
  { bone: 'spine', offset: [0, 0.02, 0], radius: 0.088 },
  { bone: 'hips', offset: [0, -0.02, 0], radius: 0.1 },
  { bone: 'thighL', offset: [0, -0.1, 0], radius: 0.088 },
  { bone: 'thighR', offset: [0, -0.1, 0], radius: 0.088 },
];

/** ubica un hueso por nombre dentro del modelo cargado. */
export function findBone(root: THREE.Object3D, name: string): THREE.Object3D {
  const bone = root.getObjectByName(name);
  if (!bone) throw new Error(`falta el hueso ${name}`);
  return bone;
}

export const collectBones = (root: THREE.Object3D): BoneMap =>
  Object.fromEntries(BONE_NAMES.map((name) => [name, findBone(root, name)])) as Record<BoneName, THREE.Object3D>;
