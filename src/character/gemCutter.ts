import * as THREE from 'three';

/** medida que equivale a uno en los canales de tamano, en metros. */
const SIZE_UNIT = 0.0128;
/** por debajo de este radio la piedra es una cuenta: le alcanza con una piramide. */
const BEAD_RADIUS = 0.0019;
/** de lejos se talla una cuenta de cada dos y se agranda para que no queden huecos. */
const SPARSE_GROWTH = 1.35;

/** anillo de la talla: radio relativo y altura relativa. */
type Ring = readonly [radius: number, height: number];
interface Cut {
  readonly sides: number;
  readonly rings: readonly Ring[];
}

const PYRAMID: readonly Ring[] = [[1, -0.1]];
const CUTS = {
  detailed: { bead: { sides: 5, rings: PYRAMID }, stone: { sides: 7, rings: [[1, 0], [0.62, 0.9]] } },
  light: { bead: { sides: 4, rings: PYRAMID }, stone: { sides: 6, rings: PYRAMID } },
} as const satisfies Record<string, Record<'bead' | 'stone', Cut>>;

/** contorno visto de frente, con uno como medio ancho y medio alto. */
function outline(shape: number, sides: number): [number, number][] {
  if (shape === 2) return [[-1, -0.7], [-0.7, -1], [0.7, -1], [1, -0.7], [1, 0.7], [0.7, 1], [-0.7, 1], [-1, 0.7]];
  return Array.from({ length: sides }, (_, index) => {
    const angle = ((index + 0.5) / sides) * Math.PI * 2;
    // la gota se afina hacia arriba y se estira.
    const rise = shape === 1 ? Math.max(0, Math.sin(angle)) : 0;
    return [Math.cos(angle) * (1 - 0.62 * rise ** 1.3), Math.sin(angle) * (1 + 0.35 * rise)];
  });
}

/** malla unica con todas las piedras, hecha a partir de una lista con posicion, direccion, medida y color. */
export function cutGems(list: THREE.BufferGeometry, detailed: boolean): THREE.BufferGeometry {
  const { bead, stone }: Record<'bead' | 'stone', Cut> = detailed ? CUTS.detailed : CUTS.light;
  const source = list.attributes;
  const total = source.position.count;
  const sizes = source._size;
  const stones = Array.from({ length: total }, (_, index) => index).filter((index) => sizes.getX(index) * SIZE_UNIT >= BEAD_RADIUS);
  const beads = Array.from({ length: total }, (_, index) => index).filter((index) => sizes.getX(index) * SIZE_UNIT < BEAD_RADIUS);
  // la lista viene mezclada: la primera mitad de las cuentas queda repartida por toda la ropa.
  const chosen = [...stones, ...(detailed ? beads : beads.slice(0, Math.ceil(beads.length / 2)))];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const owners: number[] = [];
  const center = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const up = new THREE.Vector3();
  const across = new THREE.Vector3();
  const corner = new THREE.Vector3();

  const addCorner = (owner: number, x: number, y: number, z: number): void => {
    corner.copy(center).addScaledVector(across, x).addScaledVector(up, y).addScaledVector(facing, z);
    positions.push(corner.x, corner.y, corner.z);
    normals.push(facing.x, facing.y, facing.z);
    owners.push(owner);
  };

  for (const owner of chosen) {
    const isBead = sizes.getX(owner) * SIZE_UNIT < BEAD_RADIUS;
    const { sides, rings } = isBead ? bead : stone;
    const scale = SIZE_UNIT * (isBead && !detailed ? SPARSE_GROWTH : 1);
    center.fromBufferAttribute(source.position, owner);
    facing.fromBufferAttribute(source.normal, owner).normalize();
    up.fromBufferAttribute(source._up, owner).normalize();
    across.crossVectors(up, facing);
    const shape = outline(Math.round(sizes.getW(owner) * 2), sides);
    const [width, length, depth] = [sizes.getX(owner) * scale, sizes.getY(owner) * scale, sizes.getZ(owner) * scale];
    const first = owners.length;
    for (const [radius, height] of rings) for (const [x, y] of shape) addCorner(owner, x * width * radius, y * length * radius, height * depth);
    addCorner(owner, 0, 0, depth);
    const count = shape.length;
    for (let ring = 0; ring < rings.length; ring++) {
      const start = first + ring * count;
      for (let side = 0; side < count; side++) {
        const next = (side + 1) % count;
        if (ring === rings.length - 1) indices.push(start + side, start + next, first + rings.length * count);
        else indices.push(start + side, start + next, start + count + side, start + count + side, start + next, start + count + next);
      }
    }
  }

  const gems = new THREE.BufferGeometry();
  gems.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  gems.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  gems.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(owners.length * 2), 2));
  gems.setIndex(indices);
  // color, acabado y huesos son los mismos en todos los vertices de una piedra.
  for (const name of ['color', '_finish', 'skinIndex', 'skinWeight']) gems.setAttribute(name, repeat(source[name], owners));
  return gems;
}

/** copia el valor de cada piedra en todos sus vertices, sin cambiar el formato. */
function repeat(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, owners: readonly number[]): THREE.BufferAttribute {
  const { itemSize, normalized } = attribute;
  const isWide = attribute.array instanceof Uint16Array;
  const values = new (isWide ? Uint16Array : Uint8Array)(owners.length * itemSize);
  const scale = normalized ? (isWide ? 65535 : 255) : 1;
  owners.forEach((owner, index) => {
    for (let part = 0; part < itemSize; part++) values[index * itemSize + part] = Math.round(attribute.getComponent(owner, part) * scale);
  });
  return new THREE.BufferAttribute(values, itemSize, normalized);
}
