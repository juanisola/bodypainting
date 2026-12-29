import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldMaterialName, WorldMaterials } from './worldMaterials';

const TEXTURE_SCALE = 0.25;

/** opciones de una caja del escenario; x, y, z indican el centro. */
export interface BoxOptions {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly rotationZ?: number;
  /** oscurece la base para simular oclusion ambiental sin costo por cuadro. */
  readonly baseShade?: number;
}

/** asigna uv en metros para que la textura no se estire segun el tamano. */
function applyWorldUv(geometry: THREE.BufferGeometry): void {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const facesSide = Math.abs(normal.getX(i)) > 0.5;
    const facesUp = Math.abs(normal.getY(i)) > 0.5;
    const u = facesSide ? position.getZ(i) : position.getX(i);
    const v = facesUp ? position.getZ(i) : position.getY(i);
    uv.setXY(i, u * TEXTURE_SCALE, v * TEXTURE_SCALE);
  }
}

function applyShade(geometry: THREE.BufferGeometry, baseShade: number): void {
  const { position } = geometry.attributes;
  const bounds = new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute);
  const span = Math.max(bounds.max.y - bounds.min.y, 0.001);
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const level = (position.getY(i) - bounds.min.y) / span;
    colors.fill(THREE.MathUtils.lerp(baseShade, 1, level), i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** junta piezas fijas por material y las entrega como pocas mallas. */
export class GeometryBatch {
  private readonly parts = new Map<WorldMaterialName, THREE.BufferGeometry[]>();

  /** agrega una geometria ya ubicada en el mundo. */
  add(material: WorldMaterialName, geometry: THREE.BufferGeometry, baseShade = 1): void {
    applyShade(geometry, baseShade);
    // mezclar geometrias con y sin indices no esta permitido.
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    const list = this.parts.get(material);
    if (list) list.push(part);
    else this.parts.set(material, [part]);
  }

  box(material: WorldMaterialName, options: BoxOptions): void {
    const geometry = new THREE.BoxGeometry(options.width, options.height, options.depth);
    if (options.rotationZ) geometry.rotateZ(options.rotationZ);
    geometry.translate(options.x, options.y, options.z);
    applyWorldUv(geometry);
    this.add(material, geometry, options.baseShade ?? 0.55);
  }

  /** cilindro vertical u horizontal segun el eje pedido. */
  cylinder(material: WorldMaterialName, x: number, y: number, z: number, radius: number, length: number, axis: 'x' | 'y' | 'z'): void {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 12);
    if (axis === 'x') geometry.rotateZ(Math.PI / 2);
    if (axis === 'z') geometry.rotateX(Math.PI / 2);
    geometry.translate(x, y, z);
    this.add(material, geometry, 0.7);
  }

  /** crea las mallas finales dentro de un grupo. */
  build(materials: WorldMaterials): THREE.Group {
    const group = new THREE.Group();
    for (const [name, geometries] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), materials[name]);
      const isLit = materials[name] instanceof THREE.MeshStandardMaterial;
      mesh.receiveShadow = isLit;
      mesh.castShadow = isLit;
      group.add(mesh);
    }
    return group;
  }
}
