import * as THREE from 'three';

/** zona de la malla que se dobla mucho. */
export interface Bend {
  readonly center: THREE.Vector3;
  readonly radius: number;
}

export type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** dos vueltas dejan cuatro tramos donde habia uno. */
const ROUNDS = 2;
/** los bordes mas cortos ya alcanzan para una curva: la malla del menu no se toca. */
const MIN_EDGE = 0.011;
/** parte del camino hacia los planos tangentes: la mitad cae justo sobre un arco; con mas, la piel tapaba los cristales del guante. */
const ROUNDNESS = 0.5;

/**
 * agrega vertices solo alrededor de las articulaciones: la malla del juego tiene tres anillos en la rodilla y, doblada,
 * terminaba en punta por bien repartidos que estuvieran sus pesos.
 */
export function refineJoints(geometry: THREE.BufferGeometry, bends: readonly Bend[]): void {
  for (let round = 0; round < ROUNDS; round++) splitEdges(geometry, bends);
}

function splitEdges(geometry: THREE.BufferGeometry, bends: readonly Bend[]): void {
  const { attributes } = geometry;
  const { position, normal } = attributes;
  const corners = geometry.index!.array;
  const count = position.count;
  const added: (readonly [number, number])[] = [];
  const middles = new Map<number, number>();
  const [a, b, middle] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // la decision depende solo de las posiciones: los dos lados de una costura se parten igual y no se abren.
  const split = (from: number, to: number): number => {
    const key = Math.min(from, to) * count + Math.max(from, to);
    const known = middles.get(key);
    if (known !== undefined) return known;
    a.fromBufferAttribute(position, from);
    b.fromBufferAttribute(position, to);
    middle.addVectors(a, b).multiplyScalar(0.5);
    const isBent = a.distanceTo(b) > MIN_EDGE && bends.some(({ center, radius }) => center.distanceTo(middle) < radius);
    const result = isBent ? count + added.push([from, to]) - 1 : -1;
    middles.set(key, result);
    return result;
  };
  const faces: number[] = [];
  for (let i = 0; i < corners.length; i += 3) {
    const face = [corners[i], corners[i + 1], corners[i + 2]];
    const cuts = face.map((corner, side) => split(corner, face[(side + 1) % 3]));
    faces.push(...divide(face, cuts));
  }
  if (added.length === 0) return;
  const places = added.map(([from, to]) => bulge(position, normal, from, to));
  for (const [name, attribute] of Object.entries(attributes)) {
    if (name !== 'skinIndex' && name !== 'skinWeight') geometry.setAttribute(name, extend(attribute, added));
  }
  places.forEach(({ x, y, z }, i) => geometry.attributes.position.setXYZ(count + i, x, y, z));
  blendInfluences(geometry, added);
  const Index = count + added.length <= 0xffff ? Uint16Array : Uint32Array;
  geometry.setIndex(new THREE.BufferAttribute(new Index(faces), 1));
}

/** triangulos que reemplazan a uno segun cuales de sus lados se partieron; menos uno es un lado entero. */
function divide(face: readonly number[], cuts: readonly number[]): readonly number[] {
  const total = cuts.filter((cut) => cut >= 0).length;
  if (total === 0) return face;
  // se gira el triangulo hasta una posicion conocida: el primer lado partido y, si son dos, el ultimo entero.
  const turn = total === 2 ? (cuts.indexOf(-1) + 1) % 3 : cuts.findIndex((cut) => cut >= 0);
  const [a, b, c] = [0, 1, 2].map((i) => face[(i + turn) % 3]);
  const [ab, bc, ca] = [0, 1, 2].map((i) => cuts[(i + turn) % 3]);
  if (total === 1) return [a, ab, c, ab, b, c];
  if (total === 2) return [ab, b, bc, a, ab, bc, a, bc, c];
  return [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca];
}

/** punto medio llevado hacia los planos tangentes de sus dos extremos. */
function bulge(position: Attribute, normal: Attribute, from: number, to: number): THREE.Vector3 {
  const middle = new THREE.Vector3().fromBufferAttribute(position, from).add(new THREE.Vector3().fromBufferAttribute(position, to)).multiplyScalar(0.5);
  const lift = new THREE.Vector3();
  for (const end of [from, to]) {
    const facing = new THREE.Vector3().fromBufferAttribute(normal, end).normalize();
    const gap = new THREE.Vector3().fromBufferAttribute(position, end).sub(middle).dot(facing);
    lift.addScaledVector(facing, gap * 0.5);
  }
  return middle.addScaledVector(lift, ROUNDNESS);
}

function grow(source: Attribute, extra: number): THREE.BufferAttribute {
  const { count, itemSize, normalized, array } = source;
  const Values = array.constructor as new (length: number) => THREE.TypedArray;
  const result = new THREE.BufferAttribute(new Values((count + extra) * itemSize), itemSize, normalized);
  for (let i = 0; i < count; i++) for (let c = 0; c < itemSize; c++) result.setComponent(i, c, source.getComponent(i, c));
  return result;
}

function extend(source: Attribute, added: readonly (readonly [number, number])[]): THREE.BufferAttribute {
  const result = grow(source, added.length);
  added.forEach(([from, to], i) => {
    for (let c = 0; c < source.itemSize; c++) {
      result.setComponent(source.count + i, c, (source.getComponent(from, c) + source.getComponent(to, c)) / 2);
    }
  });
  return result;
}

/** los huesos de un punto medio son los de sus extremos juntos, quedandose con los cuatro que mas pesan. */
function blendInfluences(geometry: THREE.BufferGeometry, added: readonly (readonly [number, number])[]): void {
  const { skinIndex, skinWeight } = geometry.attributes;
  const indices = grow(skinIndex, added.length);
  const weights = grow(skinWeight, added.length);
  added.forEach((ends, i) => {
    const held = new Map<number, number>();
    for (const end of ends) {
      for (let slot = 0; slot < 4; slot++) {
        const bone = skinIndex.getComponent(end, slot);
        held.set(bone, (held.get(bone) ?? 0) + skinWeight.getComponent(end, slot));
      }
    }
    writeInfluences(indices, weights, skinIndex.count + i, [...held]);
  });
  geometry.setAttribute('skinIndex', indices);
  geometry.setAttribute('skinWeight', weights);
}

/** guarda los cuatro huesos que mas pesan de un vertice; los pesos van en un byte. */
export function writeInfluences(indices: Attribute, weights: Attribute, vertex: number, influences: readonly (readonly [bone: number, weight: number])[]): void {
  const strongest = [...influences].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = strongest.reduce((sum, [, weight]) => sum + weight, 0);
  let left = 255;
  // el mas pesado va al final y completa la suma: un redondeo de mas daria la vuelta al byte y dejaria el vertice sin peso.
  for (let slot = 3; slot >= 0; slot--) {
    const [bone, weight] = strongest[slot] ?? [0, 0];
    const share = slot === 0 ? left : Math.round((weight / total) * 255);
    indices.setComponent(vertex, slot, bone);
    weights.setComponent(vertex, slot, share / 255);
    left -= share;
  }
}
