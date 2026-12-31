import * as THREE from 'three';
import type { LevelSpec, PlatformSpec } from './levelData';

export type PropKind = 'air' | 'tank' | 'antenna' | 'duct' | 'speakers' | 'frame' | 'patio0' | 'patio1' | 'tower0' | 'tower1';

/** anchos de azotea que existen como pieza; una azotea larga se arma sumandolos. */
const ROOF_WIDTHS = [6, 5, 4] as const;
/** tamano de las zonas que se descartan juntas cuando la camara no las ve. */
const ZONE = 14;

interface Placement {
  readonly module: string;
  readonly x: number;
  readonly y: number;
  readonly zone: string;
}

/** parte un ancho entero en piezas de cuatro, cinco y seis metros; nulo si no se puede. */
function tileRoof(width: number): number[] | null {
  if (width === 0) return [];
  for (const size of ROOF_WIDTHS) {
    const rest = width >= size ? tileRoof(width - size) : null;
    if (rest) return [size, ...rest];
  }
  return null;
}

/** el guion separa la zona del material: un numero negativo lo confundiria. */
const zoneAt = (x: number, y: number): string => `zone${Math.floor(x / ZONE)}_${Math.floor(y / ZONE)}`.replaceAll('-', 'm');

/** piezas de escenario ya iluminadas: los niveles extra las repiten en lugar de traer su propia malla. */
export class ModuleKit {
  private readonly modules = new Map<string, Map<string, THREE.BufferGeometry>>();

  constructor(scene: THREE.Object3D) {
    for (const mesh of scene.children) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      const [name, material] = (mesh.userData.name as string ?? mesh.name).split('-');
      const parts = this.modules.get(name) ?? new Map<string, THREE.BufferGeometry>();
      this.modules.set(name, parts.set(material, mesh.geometry));
    }
  }

  /** arma el escenario de un nivel con los mismos nombres de malla que el modelado entero. */
  assemble(spec: LevelSpec): THREE.Group {
    const placements: Placement[] = [];
    let movers = 0;
    for (const platform of spec.platforms) {
      if (platform.motion) placements.push({ module: `mover${platform.width}`, x: 0, y: 0, zone: `mover${movers++}` });
      else this.placePlatform(platform, placements);
    }
    for (const { kind, x, y } of spec.props ?? []) placements.push({ module: kind, x, y, zone: zoneAt(x, y) });
    return this.merge(placements);
  }

  private placePlatform({ kind, x, top, width }: PlatformSpec, placements: Placement[]): void {
    if (kind === 'wall') return;
    if (kind !== 'roof') {
      placements.push({ module: `${kind}${width}`, x, y: top, zone: zoneAt(x, top) });
      return;
    }
    let left = x;
    const tiles = tileRoof(width);
    if (!tiles) throw new Error(`no hay piezas para una azotea de ${width} metros`);
    tiles.forEach((size, index) => {
      placements.push({ module: `roof${size}${index % 2 ? 'b' : 'a'}`, x: left, y: top, zone: zoneAt(left, top) });
      left += size;
    });
  }

  /** una malla por zona y material: el mismo costo de dibujo que el nivel principal. */
  private merge(placements: readonly Placement[]): THREE.Group {
    const groups = new Map<string, { geometry: THREE.BufferGeometry; x: number; y: number }[]>();
    for (const { module, x, y, zone } of placements) {
      const parts = this.modules.get(module);
      if (!parts) throw new Error(`falta la pieza ${module}`);
      for (const [material, geometry] of parts) {
        const key = `${zone}-${material}`;
        const list = groups.get(key);
        if (list) list.push({ geometry, x, y });
        else groups.set(key, [{ geometry, x, y }]);
      }
    }
    const group = new THREE.Group();
    for (const [name, pieces] of groups) {
      const mesh = new THREE.Mesh(joinPieces(pieces));
      mesh.name = name;
      group.add(mesh);
    }
    return group;
  }
}

/** copia los vertices corridos a su lugar; conserva los formatos compactos del archivo. */
function joinPieces(pieces: readonly { geometry: THREE.BufferGeometry; x: number; y: number }[]): THREE.BufferGeometry {
  const joined = new THREE.BufferGeometry();
  const total = pieces.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  for (const [name, sample] of Object.entries(pieces[0].geometry.attributes)) {
    const { array, itemSize, normalized } = sample as THREE.BufferAttribute;
    const Store = array.constructor as new (length: number) => THREE.TypedArray;
    const target = new THREE.BufferAttribute(new Store(total * itemSize), itemSize, normalized);
    let start = 0;
    for (const { geometry, x, y } of pieces) {
      const source = geometry.attributes[name] as THREE.BufferAttribute;
      target.array.set(source.array, start * itemSize);
      if (name === 'position') {
        for (let i = start; i < start + source.count; i++) target.setXY(i, target.getX(i) + x, target.getY(i) + y);
      }
      start += source.count;
    }
    joined.setAttribute(name, target);
  }
  // con pocos vertices alcanzan dos bytes por indice: es lo que mas pesa de un nivel armado.
  const Index = total <= 0xffff ? Uint16Array : Uint32Array;
  const indices = new Index(pieces.reduce((sum, { geometry }) => sum + geometry.index!.count, 0));
  let cursor = 0;
  let base = 0;
  for (const { geometry } of pieces) {
    const index = geometry.index!;
    for (let i = 0; i < index.count; i++) indices[cursor++] = index.getX(i) + base;
    base += geometry.attributes.position.count;
  }
  return joined.setIndex(new THREE.BufferAttribute(indices, 1));
}
