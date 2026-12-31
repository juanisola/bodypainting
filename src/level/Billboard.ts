import * as THREE from 'three';
import crossingUrl from '../assets/posters/cruce.webp?url';
import dateUrl from '../assets/posters/fecha.webp?url';
import boltUrl from '../assets/posters/rayo.webp?url';

export type PosterName = 'cruce' | 'rayo' | 'fecha';

/** cartel publicitario; x es el centro e y el piso sobre el que se levanta. */
export interface BillboardSpec {
  readonly poster: PosterName;
  readonly x: number;
  readonly y: number;
  /** profundidad; en el hueco de marea negra va pegado a la pared del fondo. */
  readonly z?: number;
  readonly height?: number;
}

const URLS: Record<PosterName, string> = { cruce: crossingUrl, rayo: boltUrl, fecha: dateUrl };
/** ancho respecto del alto, el de los posters originales. */
const RATIO = 736 / 909;
const DEFAULTS = { z: -5.5, height: 4.4 } as const;
/** separacion entre el piso y el borde de abajo del afiche. */
const CLEARANCE = 0.45;
const BORDER = 0.14;
/** apenas por debajo de uno para que el brillo no lave la imagen. */
const PRINT_LIGHT = 0.86;
/** lo que se distingue del afiche cuando el barrio no tiene luz. */
const UNLIT = 0.42;
const HOUSING = new THREE.MeshStandardMaterial({ color: 0x23253a, metalness: 0.8, roughness: 0.42 });
const NEON = new THREE.Color(0xa463ff);

const loader = new THREE.TextureLoader();
const cache = new Map<PosterName, THREE.Texture>();

function posterTexture(name: PosterName): THREE.Texture {
  const known = cache.get(name);
  if (known) return known;
  const texture = loader.load(URLS[name]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  cache.set(name, texture);
  return texture;
}

/** afiche iluminado sobre dos postes, detras del plano de juego. */
export class Billboard {
  readonly group = new THREE.Group();
  private readonly face: THREE.MeshBasicMaterial;
  private readonly rim = new THREE.MeshBasicMaterial();

  constructor({ poster, x, y, z = DEFAULTS.z, height = DEFAULTS.height }: BillboardSpec) {
    const width = height * RATIO;
    this.face = new THREE.MeshBasicMaterial({ map: posterTexture(poster) });
    this.group.position.set(x, y + CLEARANCE + height / 2, z);
    const print = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.face);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + BORDER * 2, height + BORDER * 2, 0.24), HOUSING);
    frame.position.z = -0.13;
    this.group.add(frame, print);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 30, 0.16), HOUSING);
      post.position.set(side * width * 0.32, -15 - height / 2, -0.3);
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.05, height + BORDER, 0.05), this.rim);
      upright.position.set(side * (width + BORDER) / 2, 0, 0.02);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(width + BORDER, 0.05, 0.05), this.rim);
      rail.position.set(0, side * (height + BORDER) / 2, 0.02);
      this.group.add(post, upright, rail);
    }
    this.setPower(1);
  }

  /** power es la luz de la ciudad, de cero a uno. */
  setPower(power: number): void {
    this.face.color.setScalar(THREE.MathUtils.lerp(UNLIT, PRINT_LIGHT, power));
    this.rim.color.copy(NEON).multiplyScalar(0.1 + 1.6 * power);
  }
}
