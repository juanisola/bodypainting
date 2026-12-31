import * as THREE from 'three';
import { GeometryBatch } from '../render/GeometryBatch';
import type { WorldMaterials } from '../render/worldMaterials';

/** medidas interiores en metros; front es la profundidad de la boca respecto del plano de juego. */
export const CABIN = { width: 3.5, height: 3.05, depth: 2.3, front: -0.55 } as const;

const HALF = CABIN.width / 2;
const BACK = CABIN.front - CABIN.depth;
const MIDDLE = CABIN.front - CABIN.depth / 2;
const FRAME = 0.26;

/** perfil de un parlante: aro, suspension, cono hundido y tapa central. */
export function createCone(radius: number): THREE.LatheGeometry {
  const profile = [[1.12, 0], [1.12, 0.1], [1, 0.12], [0.93, 0.05], [0.84, 0.09], [0.36, -0.22], [0.3, -0.12], [0.16, -0.06], [0, -0.04]];
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * radius, y * radius)), 32);
}

/** las paredes laterales llevan un tablero violeta con tres conos, como los del videoclip. */
function addSpeakerWall(batch: GeometryBatch, side: number): void {
  const wall = side * HALF;
  batch.box('linen', { x: wall + side * 0.04, y: CABIN.height / 2, z: MIDDLE, width: 0.08, height: CABIN.height, depth: CABIN.depth });
  const face = wall - side * 0.1;
  batch.box('panelViolet', { x: face, y: 1.5, z: MIDDLE + 0.1, width: 0.12, height: 2.5, depth: 1.15, baseShade: 0.8 });
  for (const y of [0.25, 2.75]) batch.box('steel', { x: face - side * 0.02, y, z: MIDDLE + 0.1, width: 0.12, height: 0.05, depth: 1.2, baseShade: 1 });
  const front = face - side * 0.07;
  for (const [y, radius] of [[0.78, 0.36], [1.58, 0.3], [2.28, 0.2]]) {
    const cone = createCone(radius).rotateZ(side * Math.PI / 2).translate(front, y, MIDDLE + 0.1);
    batch.add('cone', cone, 1);
    const ring = new THREE.TorusGeometry(radius * 1.1, 0.018, 8, 40).rotateY(Math.PI / 2).translate(front - side * 0.02, y, MIDDLE + 0.1);
    batch.add('steel', ring, 1);
  }
}

/** puerta de acero de dos hojas con marco pulido y las dos varillas cromadas de arriba. */
function addBackWall(batch: GeometryBatch): void {
  const z = BACK + 0.06;
  batch.box('linen', { x: 0, y: CABIN.height / 2, z: BACK, width: CABIN.width, height: CABIN.height, depth: 0.08 });
  for (const x of [-0.8, 0.8]) batch.box('steel', { x, y: 1.14, z: z + 0.03, width: 0.14, height: 2.28, depth: 0.12, baseShade: 0.85 });
  batch.box('steel', { x: 0, y: 2.33, z: z + 0.03, width: 1.74, height: 0.14, depth: 0.12, baseShade: 1 });
  for (const x of [-0.367, 0.367]) batch.box('steelBrushed', { x, y: 1.13, z, width: 0.725, height: 2.26, depth: 0.06, baseShade: 0.75 });
  for (const x of [-0.12, 0.12]) batch.box('steel', { x, y: 2.72, z: z + 0.02, width: 0.05, height: 0.56, depth: 0.05, baseShade: 1 });
  addButtonPanel(batch, 1.18, 1.32, z);
}

/** botonera: placa atornillada, visor negro y cinco pulsadores metalicos. */
function addButtonPanel(batch: GeometryBatch, x: number, y: number, z: number): void {
  batch.box('steelBrushed', { x, y, z, width: 0.27, height: 0.78, depth: 0.05, baseShade: 0.9 });
  batch.box('cone', { x, y: y + 0.23, z: z + 0.028, width: 0.2, height: 0.17, depth: 0.02, baseShade: 1 });
  for (const [dx, dy] of [[0, 0.06], [0, -0.05], [-0.05, -0.15], [0.05, -0.15], [0, -0.26]]) {
    batch.cylinder('steel', x + dx, y + dy, z + 0.04, 0.033, 0.03, 'z');
    batch.add('tube', new THREE.TorusGeometry(0.037, 0.005, 6, 24).translate(x + dx, y + dy, z + 0.03), 1);
  }
  for (const dy of [-0.36, 0.36]) batch.cylinder('cone', x, y + dy, z + 0.026, 0.01, 0.01, 'z');
}

/** techo de tubos magenta dentro de un casetonado claro: da la luz de toda la escena. */
function addCeiling(batch: GeometryBatch): void {
  batch.box('ceiling', { x: 0, y: CABIN.height + 0.05, z: MIDDLE, width: CABIN.width, height: 0.1, depth: CABIN.depth, baseShade: 1 });
  for (let i = 0; i < 7; i++) {
    const x = -HALF + 0.34 + i * ((CABIN.width - 0.68) / 6);
    batch.box('tube', { x, y: CABIN.height - 0.03, z: MIDDLE, width: 0.16, height: 0.04, depth: CABIN.depth - 0.3, baseShade: 1 });
    batch.box('ceiling', { x: x + 0.235, y: CABIN.height - 0.05, z: MIDDLE, width: 0.05, height: 0.1, depth: CABIN.depth, baseShade: 1 });
  }
}

/** boca de acero al frente, con zocalo y dintel. */
function addFrontFrame(batch: GeometryBatch): void {
  const z = CABIN.front;
  const outer = HALF + FRAME / 2;
  for (const x of [-outer, outer]) {
    batch.box('steelBrushed', { x, y: CABIN.height / 2 + 0.1, z, width: FRAME, height: CABIN.height + 0.2, depth: 0.34, baseShade: 0.7 });
    batch.box('tube', { x: x - Math.sign(x) * FRAME * 0.36, y: CABIN.height / 2, z: z + 0.175, width: 0.025, height: CABIN.height - 0.1, depth: 0.012, baseShade: 1 });
  }
  batch.box('steelBrushed', { x: 0, y: CABIN.height + 0.28, z, width: CABIN.width + FRAME * 2, height: 0.42, depth: 0.38, baseShade: 0.85 });
  batch.box('steel', { x: 0, y: 0.03, z, width: CABIN.width, height: 0.06, depth: 0.36, baseShade: 1 });
  batch.box('cone', { x: 0, y: CABIN.height + 0.29, z: z + 0.18, width: 0.78, height: 0.28, depth: 0.03, baseShade: 1 });
}

export function buildCabin(materials: WorldMaterials): THREE.Group {
  const batch = new GeometryBatch();
  batch.box('carpet', { x: 0, y: 0.03, z: MIDDLE, width: CABIN.width, height: 0.06, depth: CABIN.depth, baseShade: 1 });
  addSpeakerWall(batch, -1);
  addSpeakerWall(batch, 1);
  addBackWall(batch);
  addCeiling(batch);
  addFrontFrame(batch);
  batch.box('metalDark', { x: 0, y: CABIN.height / 2 + 0.1, z: BACK - 0.1, width: CABIN.width + 0.3, height: CABIN.height + 0.5, depth: 0.1 });
  return batch.build(materials);
}

/** guias por las que sube la cabina, visibles desde lejos. */
export function buildShaft(materials: WorldMaterials): THREE.Group {
  const batch = new GeometryBatch();
  const x = HALF + FRAME + 0.16;
  for (const side of [-x, x]) {
    batch.box('metal', { x: side, y: 9, z: MIDDLE, width: 0.26, height: 18, depth: 0.4 });
    batch.box('neonViolet', { x: side, y: 9, z: MIDDLE + 0.21, width: 0.05, height: 18, depth: 0.02, baseShade: 1 });
  }
  for (let y = 5.2; y < 18; y += 2.6) batch.box('metalDark', { x: 0, y, z: BACK - 0.05, width: x * 2, height: 0.14, depth: 0.14 });
  return batch.build(materials);
}

/** visor de puntos violeta con la flecha y el piso, como el de la botonera del videoclip. */
export function createFloorDisplay(): THREE.CanvasTexture {
  const rows = ['00100000100', '01110001100', '11111000100', '00100000100', '00100000100', '00100000100', '00100001110'];
  const cell = 16;
  const canvas = document.createElement('canvas');
  canvas.width = (rows[0].length + 2) * cell;
  canvas.height = (rows.length + 2) * cell;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#050308';
  context.fillRect(0, 0, canvas.width, canvas.height);
  rows.forEach((row, y) => [...row].forEach((dot, x) => {
    context.fillStyle = dot === '1' ? '#c79bff' : '#1a1026';
    context.beginPath();
    context.arc((x + 1.5) * cell, (y + 1.5) * cell, cell * 0.38, 0, Math.PI * 2);
    context.fill();
  }));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
