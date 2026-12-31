import * as THREE from 'three';
import { PALETTE } from '../config/palette';

type BasicMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

const createGlowMaterial = (color: number, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, forceSinglePass: true,
  });

/** haz tenue que marca la zona exacta de la proxima descarga. */
export function createWarningColumn(height: number, halfWidth: number): BasicMesh {
  const geometry = new THREE.PlaneGeometry(halfWidth * 2, height);
  geometry.translate(0, height / 2, 0);
  return new THREE.Mesh(geometry, createGlowMaterial(PALETTE.warning, 0.2));
}

/** anillo de advertencia sobre el piso. */
export function createWarningDisc(halfWidth: number): BasicMesh {
  const geometry = new THREE.RingGeometry(halfWidth * 0.72, halfWidth * 1.15, 32);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0.03, 0);
  const color = new THREE.Color(PALETTE.warning).multiplyScalar(1.8);
  const mesh: BasicMesh = new THREE.Mesh(geometry, createGlowMaterial(0xffffff, 1));
  mesh.material.color.copy(color);
  return mesh;
}

const COIL_METAL = new THREE.MeshStandardMaterial({ color: 0x3a3c4e, metalness: 0.9, roughness: 0.35 });

/** bobina que emite el rayo; su brillo adelanta la descarga. */
export function createCoil(hasMast = true): { group: THREE.Group; glow: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: PALETTE.warning });
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.55, 16), COIL_METAL);
  housing.position.y = 0.42;
  group.add(housing);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 4), COIL_METAL);
  arm.position.set(0, 0.75, -2);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.3, 12, 0.3), COIL_METAL);
  mast.position.set(0, -5.1, -4);
  if (hasMast) group.add(arm, mast);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4 - i * 0.09, 0.035, 8, 24), i === 0 ? COIL_METAL : glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.12 - i * 0.11;
    group.add(ring);
  }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), glow);
  tip.position.y = -0.2;
  group.add(tip);
  return { group, glow };
}
