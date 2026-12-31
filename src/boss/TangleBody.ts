import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config/palette';
import { createCableMaterial, createClotMaterial, type TangleUniforms } from './tangleShader';

/** altura del nudo sobre el piso, colgada y caida. */
export const KNOT = { high: 3.7, low: 1.35, z: -0.55 } as const;
const CABINET = { width: 2.5, height: 2.9, z: -1.75 } as const;
const FRAME_HEIGHT = 6.4;
/** el verde del subsuelo del videoclip. */
const STEEL = new THREE.MeshStandardMaterial({ color: 0x35493f, metalness: 0.45, roughness: 0.55, emissive: 0x1c3a2a, emissiveIntensity: 0.3 });
const INSIDE = new THREE.MeshStandardMaterial({ color: 0x0c100f, metalness: 0.4, roughness: 0.7 });

const box = (width: number, height: number, depth: number, x: number, y: number, z: number, turn = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(width, height, depth).rotateY(turn).translate(x, y, z);

const tube = (points: readonly (readonly [number, number, number])[], radius: number): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 26, radius, 7);

/** tablero abierto con La Marana encima: armazon, cables, masa de pintura y nucleo. */
export class TangleBody {
  readonly group = new THREE.Group();
  readonly uniforms: TangleUniforms = {
    uTime: { value: 0 }, uDrop: { value: 0 }, uFlash: { value: 0 }, uRage: { value: 0 }, uFade: { value: 1 },
  };
  private readonly knot = new THREE.Group();
  private readonly core = new THREE.MeshBasicMaterial();
  private readonly fuse = new THREE.MeshBasicMaterial();
  private readonly lamps = new THREE.MeshBasicMaterial();
  private readonly eye: THREE.Mesh;
  private readonly cables: THREE.Mesh;

  constructor(x: number, floor: number) {
    this.group.position.set(x, floor, 0);
    this.buildCabinet();
    this.cables = new THREE.Mesh(this.hangCables(), createCableMaterial(this.uniforms));
    const rings = [[0.62, 0.075, 2, 3], [0.7, 0.055, 3, 5], [0.5, 0.09, 3, 2]].map(([radius, thickness, p, q], index) =>
      new THREE.TorusKnotGeometry(radius, thickness, 120, 7, p, q).rotateX(index * 1.1).rotateY(index * 0.8));
    const clot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 12), createClotMaterial(this.uniforms));
    const loops = new THREE.Mesh(mergeGeometries(rings), clot.material);
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), this.core);
    this.eye.position.z = 0.55;
    this.knot.add(clot, loops, this.eye);
    this.group.add(this.cables, this.knot);
    this.group.traverse((child) => { child.castShadow = child instanceof THREE.Mesh; });
  }

  private buildCabinet(): void {
    const { width, height, z } = CABINET;
    const steel = [
      box(width, 0.12, 0.6, 0, height, z), box(width, 0.2, 0.6, 0, 0.1, z), box(width, height, 0.08, 0, height / 2, z - 0.28),
      box(0.1, height, 0.6, -width / 2, height / 2, z), box(0.1, height, 0.6, width / 2, height / 2, z),
      // las puertas quedaron abiertas de par en par.
      box(1.2, height, 0.06, -width / 2 - 0.5, height / 2, z + 0.62, 0.65), box(1.2, height, 0.06, width / 2 + 0.5, height / 2, z + 0.62, -0.65),
      box(0.2, FRAME_HEIGHT, 0.2, -2.7, FRAME_HEIGHT / 2, z - 0.3), box(0.2, FRAME_HEIGHT, 0.2, 2.7, FRAME_HEIGHT / 2, z - 0.3),
      box(5.8, 0.24, 0.3, 0, FRAME_HEIGHT, z - 0.3),
    ];
    const breakers: THREE.BufferGeometry[] = [];
    const lamps: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 7; column++) {
        // el centro queda libre para el fusible.
        if (row < 2 && Math.abs(column - 3) < 2) continue;
        const left = (column - 3) * 0.31;
        const top = 0.65 + row * 0.58;
        breakers.push(box(0.22, 0.4, 0.14, left, top, z - 0.15));
        lamps.push(box(0.07, 0.05, 0.03, left, top + 0.12, z - 0.07));
      }
    }
    const fuse = new THREE.CylinderGeometry(0.2, 0.2, 0.85, 18).translate(0, 1.35, z + 0.2);
    this.group.add(
      new THREE.Mesh(mergeGeometries(steel), STEEL), new THREE.Mesh(mergeGeometries(breakers), INSIDE),
      new THREE.Mesh(mergeGeometries(lamps), this.lamps), new THREE.Mesh(fuse, this.fuse),
    );
  }

  /** del armazon y del tablero al nudo; las coordenadas son del grupo, con el piso en cero. */
  private hangCables(): THREE.BufferGeometry {
    const { high, z } = KNOT;
    const anchors: readonly (readonly [number, number, number])[] = [
      [-2.6, 6.3, -1.9], [-1.5, 6.4, -1.9], [-0.5, 6.4, -2], [0.6, 6.4, -1.9], [1.7, 6.4, -2], [2.6, 6.3, -1.9],
      [-1.1, 2.7, -1.7], [1.1, 2.6, -1.7], [-2.7, 3.2, -1.9], [2.7, 3.4, -1.9],
    ];
    return mergeGeometries(anchors.map(([x, y, depth], index) => {
      const end = (index % 2 ? 1 : -1) * 0.3;
      return tube([[x, y, depth], [x * 0.75 + end, (y + high) / 2 - 0.55, depth * 0.7], [end, high, z]], 0.045 + (index % 3) * 0.018);
    }));
  }

  /** cuerpo a mostrar: height es la altura del nudo, core lo abierto del ojo y plugged si el fusible esta expuesto. */
  update(time: number, height: number, core: number, plugged: boolean): void {
    const { uTime, uDrop, uFade, uFlash, uRage } = this.uniforms;
    uTime.value = time;
    uDrop.value = KNOT.high - height;
    const isPresent = uFade.value > 0.02;
    this.knot.visible = this.cables.visible = isPresent;
    this.knot.position.set(Math.sin(time * 1.3) * 0.12, height + Math.sin(time * 2.1) * 0.06, KNOT.z);
    this.knot.rotation.set(Math.sin(time * 0.7) * 0.2, Math.sin(time * 0.5) * 0.4, time * 0.12);
    // el ojo mira siempre al frente aunque el nudo gire.
    this.eye.rotation.z = -this.knot.rotation.z;
    this.eye.scale.setScalar((0.35 + core * 0.95 + Math.sin(time * 9) * 0.06 * core) * uFade.value);
    this.core.color.setHex(core > 0.5 ? PALETTE.gold : PALETTE.magenta).multiplyScalar(0.5 + core * 2.2 + uFlash.value * 2);
    const beat = 0.5 + 0.5 * Math.sin(time * 11);
    this.fuse.color.setHex(plugged ? PALETTE.gold : 0x1c2622).multiplyScalar(plugged ? 1.2 + beat * 1.6 : 1);
    this.lamps.color.setHex(isPresent ? 0xff3b46 : 0x59ff9c).multiplyScalar(1.2 + uRage.value * beat);
  }
}
