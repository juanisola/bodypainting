import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** triangulos que quedan en la version liviana respecto de la completa. */
const SHARE = 0.3;
/** cuanto puede apartarse de la original, respecto del tamano de la pieza: unos milimetros, menos que el margen de las sombras. */
const MAX_ERROR = 0.005;

/** cantidad de indices de la version completa y de la liviana, guardadas una detras de otra. */
interface Ranges {
  readonly full: number;
  readonly light: number;
}

const ranges = new WeakMap<THREE.BufferGeometry, Ranges>();

/** hay que esperarlo antes de armar el primer personaje. */
export const passDetailReady: Promise<void> = MeshoptSimplifier.ready;

/**
 * agrega al final de los indices una malla con menos triangulos que usa los mismos vertices,
 * asi la version liviana no ocupa otra copia del cuerpo. se hace una sola vez por geometria.
 */
function addLightIndices(geometry: THREE.BufferGeometry): Ranges {
  const known = ranges.get(geometry);
  if (known) return known;
  const { position } = geometry.attributes;
  const points = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) points.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  const full = Uint32Array.from(geometry.index!.array);
  const target = Math.floor((full.length * SHARE) / 3) * 3;
  const [light] = MeshoptSimplifier.simplify(full, points, 3, target, MAX_ERROR);
  const Index = position.count <= 0xffff ? Uint16Array : Uint32Array;
  const indices = new Index(full.length + light.length);
  indices.set(full);
  indices.set(light, full.length);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setDrawRange(0, full.length);
  const result = { full: full.length, light: light.length };
  ranges.set(geometry, result);
  return result;
}

/**
 * las sombras y el reflejo del piso vuelven a dibujar el personaje entero, y ahi el detalle fino no se distingue:
 * usan la version liviana y la vista principal no cambia.
 */
export function lightenExtraPasses(mesh: THREE.Mesh): void {
  const { geometry } = mesh;
  const { full, light } = addLightIndices(geometry);
  const useLight = (): void => { geometry.setDrawRange(full, light); };
  const useFull = (): void => { geometry.setDrawRange(0, full); };
  mesh.onBeforeShadow = useLight;
  mesh.onAfterShadow = useFull;
  mesh.onBeforeRender = (_renderer, _scene, camera) => { if (camera.userData.isMirror) useLight(); };
  mesh.onAfterRender = useFull;
}
