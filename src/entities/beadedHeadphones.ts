import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CUP_RADIUS = 0.2;
const BAND_RADIUS = 0.33;
/** los cascos miran un poco al frente: de perfil no se verian las vueltas de strass. */
const CUP_TURN = 0.7;
const STRANDS = 9;
const STEP = 0.042;

/** cuentas agrupadas por material: cientos de piezas que se dibujan en tres llamadas. */
class BeadTray {
  readonly black: THREE.BufferGeometry[] = [];
  readonly strass: THREE.BufferGeometry[] = [];
  readonly crystal: THREE.BufferGeometry[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();

  /** cada cuenta es un octaedro: sus caras planas dan el destello de la piedra tallada. */
  add(list: THREE.BufferGeometry[], x: number, y: number, z: number, width: number, height = width, spin = 0): void {
    const bead = new THREE.OctahedronGeometry(1, 0);
    this.turn.setFromEuler(this.euler.set(0, 0, spin));
    list.push(bead.applyMatrix4(this.matrix.compose(new THREE.Vector3(x, y, z), this.turn, new THREE.Vector3(width, height, width))));
  }

  /** flor de petalos negros con una piedra en el medio. */
  addFlower(x: number, y: number, z: number, size: number): void {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      this.add(this.black, x + Math.cos(angle) * size, y + Math.sin(angle) * size, z, size * 0.34, size * 0.75, angle - Math.PI / 2);
    }
    this.add(this.strass, x, y, z + size * 0.35, size * 0.36);
  }
}

/** disco con vueltas de strass, piedra central y flecos que cuelgan de la mitad de abajo. */
function fillCup(tray: BeadTray): void {
  for (const [radius, count, list, size] of [
    [CUP_RADIUS, 30, tray.black, 0.024], [0.165, 28, tray.strass, 0.015], [0.13, 20, tray.black, 0.022], [0.098, 17, tray.strass, 0.015],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      tray.add(list, Math.cos(angle) * radius, Math.sin(angle) * radius, 0.045, size);
    }
  }
  tray.addFlower(0, 0.045, 0.06, 0.05);
  tray.add(tray.crystal, 0, -0.025, 0.075, 0.032, 0.045);
  for (let strand = 0; strand < STRANDS; strand++) {
    const side = strand / (STRANDS - 1) * 2 - 1;
    const x = side * CUP_RADIUS * 0.96;
    const top = -Math.sqrt(CUP_RADIUS ** 2 - x ** 2);
    // los del medio son mas largos y no todos terminan igual: asi caen en la pieza original.
    const beads = 6 + Math.round((1 - Math.abs(side)) * 4) + (strand % 2);
    const list = strand % 4 === 2 ? tray.strass : tray.black;
    for (let i = 0; i < beads; i++) tray.add(list, x, top - i * STEP, 0.03, list === tray.strass ? 0.013 : 0.018, 0.024);
    const hasDrop = strand % 3 === 2;
    tray.add(hasDrop ? tray.crystal : tray.black, x, top - beads * STEP - 0.012, 0.03, hasDrop ? 0.024 : 0.021, 0.036);
  }
}

/** vincha cubierta de flores, con hojas de cuentas que sobresalen del borde. */
function fillBand(tray: BeadTray): void {
  for (let i = 0; i <= 8; i++) {
    const angle = Math.PI * (0.06 + (i / 8) * 0.88);
    const size = i % 2 ? 0.05 : 0.066;
    tray.addFlower(Math.cos(angle) * BAND_RADIUS, Math.sin(angle) * BAND_RADIUS, 0.035, size);
  }
  for (let i = 0; i < 44; i++) {
    const angle = Math.PI * (0.03 + (i / 43) * 0.94);
    const radius = BAND_RADIUS + (i % 2 ? 0.058 : -0.052);
    tray.add(i % 7 === 3 ? tray.strass : tray.black, Math.cos(angle) * radius, Math.sin(angle) * radius, 0.01, 0.014, 0.034, angle + (i % 2 ? 0.7 : -0.7));
  }
}

const createMaterial = (color: number, metalness: number, roughness: number, emissive: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, flatShading: true, envMapIntensity: 2.6 });

/** auriculares de encaje y cuentas del videoclip: vincha de flores, cascos con strass y flecos. */
export function createBeadedHeadphones(): THREE.Object3D[] {
  const black = createMaterial(0x15121c, 0.7, 0.16, 0x0d0916);
  const strass = createMaterial(0xb9b2c4, 0.85, 0.2, 0x5d5670);
  const crystal = createMaterial(0xf4eee6, 0.3, 0.05, 0x9a93a8);
  const dress = (tray: BeadTray): THREE.Object3D[] =>
    ([[tray.black, black], [tray.strass, strass], [tray.crystal, crystal]] as const)
      .filter(([beads]) => beads.length > 0)
      .map(([beads, material]) => new THREE.Mesh(mergeGeometries(beads), material));
  const [bandBeads, cupBeads] = [new BeadTray(), new BeadTray()];
  fillBand(bandBeads);
  fillCup(cupBeads);
  const band = new THREE.Group().add(new THREE.Mesh(new THREE.TorusGeometry(BAND_RADIUS, 0.036, 8, 36, Math.PI), black), ...dress(bandBeads));
  const cup = new THREE.Group().add(new THREE.Mesh(new THREE.CylinderGeometry(CUP_RADIUS, CUP_RADIUS * 0.85, 0.08, 28).rotateX(Math.PI / 2), black), ...dress(cupBeads));
  const parts = [band, cup, cup.clone()];
  [-1, 1].forEach((side, index) => {
    parts[index + 1].position.set(side * BAND_RADIUS, -0.1, 0);
    parts[index + 1].rotation.y = side * CUP_TURN;
  });
  for (const part of parts) part.position.y += 0.14;
  return parts;
}
