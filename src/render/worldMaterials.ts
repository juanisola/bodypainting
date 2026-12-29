import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { createBakedMaterial } from './bakedMaterial';
import type { MirrorUniforms } from './Reflection';
import type { WorldAssets } from './worldAssets';

/** piezas armadas por codigo, sin luz horneada: el ascensor y su hueco. */
export type WorldMaterialName = 'metal' | 'metalDark' | 'steel' | 'steelBrushed' | 'linen' | 'carpet' | 'ceiling' | 'panelViolet' | 'cone' | 'tube' | 'neonViolet';
export type WorldMaterials = Readonly<Record<WorldMaterialName, THREE.Material>>;
export type LevelMaterials = Readonly<Record<string, THREE.Material>>;

/** un color por encima de uno supera el umbral del bloom y se percibe como luz. */
const createGlow = (color: number, intensity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });

const createGlass = (color: number, opacity: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, opacity, transparent: true, depthWrite: false, roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6 });

export function createWorldMaterials({ surfaces }: WorldAssets): WorldMaterials {
  const { metal: surface, fabric } = surfaces;
  const indoor = { baked: false, envMapIntensity: 0.9 } as const;
  return {
    metal: createBakedMaterial({ surface, color: PALETTE.metal, density: 1.6, metalness: 0.8, roughness: 1, baked: false }),
    metalDark: createBakedMaterial({ surface, color: PALETTE.metalDark, density: 1.6, metalness: 0.7, roughness: 1, baked: false }),
    steel: createBakedMaterial({ ...indoor, color: 0xc9c6d6, metalness: 0.95, roughness: 0.2 }),
    steelBrushed: createBakedMaterial({ ...indoor, surface, color: 0xa7a4b8, density: 0.7, metalness: 0.85, roughness: 0.6, normalScale: new THREE.Vector2(0.15, 0.15) }),
    linen: createBakedMaterial({ ...indoor, surface: fabric, color: 0x9c93ad, density: 5, roughness: 0.9 }),
    carpet: createBakedMaterial({ ...indoor, surface: fabric, color: 0x7a2fb0, density: 2.4, roughness: 1 }),
    ceiling: createBakedMaterial({ ...indoor, color: 0xb9aec6, roughness: 0.8 }),
    panelViolet: createBakedMaterial({ ...indoor, surface: fabric, color: 0x7a3be0, density: 3, roughness: 0.7, emissive: 0x1c0740 }),
    cone: createBakedMaterial({ ...indoor, color: 0x141219, roughness: 0.42, metalness: 0.25 }),
    tube: createGlow(0xff6ad0, 1.5),
    neonViolet: createGlow(PALETTE.violet, 1.7),
  };
}

/** un material por nombre de malla del nivel modelado en blender. */
export function createLevelMaterials({ surfaces }: WorldAssets, fur: THREE.Texture, mirror: MirrorUniforms): LevelMaterials {
  const { concrete, metal, fabric, plaster } = surfaces;
  const alloy = (color: number, metalness: number, roughness: number): THREE.Material =>
    createBakedMaterial({ surface: metal, color, metalness, roughness, envMapIntensity: 1.15 });
  const cloth = (color: number, density: number, roughness = 1, directShare?: number): THREE.Material =>
    createBakedMaterial({ surface: fabric, color, density, roughness, indoor: true, directShare });
  const wall = (color: number, metalness: number, roughness: number): THREE.Material =>
    createBakedMaterial({ surface: plaster, color, density: 0.5, metalness, roughness, indoor: true });
  return {
    concrete: createBakedMaterial({ surface: concrete, color: 0x676a80, density: 0.3, roughness: 1, mirror, envMapIntensity: 1.3 }),
    concreteDark: createBakedMaterial({ surface: concrete, color: 0x2e3044, density: 0.25, roughness: 1 }),
    metal: alloy(0x6c7290, 0.85, 0.95),
    metalDark: alloy(0x2c2f42, 0.75, 1),
    panel: alloy(0x5d6f92, 0.4, 1),
    hazard: alloy(0xd09a2c, 0.3, 1),
    chrome: alloy(0xc4c8d8, 1, 0.45),
    copper: alloy(0xa8603c, 0.9, 0.85),
    brass: alloy(0xc48c40, 0.95, 0.6),
    rubber: alloy(0x17171f, 0.1, 1.1),
    cable: createBakedMaterial({ color: 0x0e0e16, roughness: 0.4 }),
    wood: createBakedMaterial({ surface: metal, color: 0x57403a, density: 0.6, roughness: 1.4 }),
    frame: createBakedMaterial({ color: 0x1c1a24, roughness: 0.45, metalness: 0.4 }),
    trim: createBakedMaterial({ color: 0xe9e2d6, roughness: 0.5, indoor: true }),
    carpet: cloth(0x9a2a66, 0.45, 1, 0.5),
    velvet: cloth(0xb02460, 1.1, 0.7),
    velvetDark: cloth(0x2a0716, 1),
    cushion: cloth(0x7a2a92, 1.4, 0.8),
    steel: createBakedMaterial({ color: 0x8a8ca4, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2, indoor: true }),
    wallBlue: wall(0x7c82a4, 0.15, 0.8),
    wallCurved: wall(0x9498b4, 0.5, 0.55),
    wallWarm: wall(0xb09078, 0.1, 0.8),
    floorPolished: createBakedMaterial({ surface: concrete, color: 0x55536c, density: 0.3, roughness: 0.7, mirror, polished: true, indoor: true, directShare: 0.5 }),
    panelViolet: createBakedMaterial({ color: 0x6a2fc0, roughness: 0.5, indoor: true }),
    fur: createBakedMaterial({ map: fur, color: 0xe0c8ee, roughness: 0.9, emissive: 0x3c2c4a, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, indoor: true }),
    furDark: createBakedMaterial({ color: 0x4a3858, roughness: 1, indoor: true }),
    leaf: createBakedMaterial({ color: 0x2c5a42, roughness: 0.5, side: THREE.DoubleSide, indoor: true }),
    redDrink: createBakedMaterial({ color: 0xc02030, roughness: 0.1, emissive: 0x30040a }),
    logo: createBakedMaterial({ color: 0x8a40d8, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.8 }),
    tableGlass: createGlass(0xc4d2f4, 0.32),
    glass: createGlass(0x6a86c8, 0.07),
    silhouette: new THREE.MeshBasicMaterial({ color: 0x03030a }),
    windowDark: createBakedMaterial({ color: 0x0a0d1a, roughness: 0.12, metalness: 0.6 }),
    windowCool: createGlow(0x7fb4f0, 0.42),
    windowWarm: createGlow(0xf0b070, 0.45),
    glassBlock: createBakedMaterial({ surface: plaster, color: 0xd8b486, density: 1.6, roughness: 0.25, emissive: 0xffa85c, emissiveIntensity: 0.62 }),
    glassBright: createGlow(0xffb566, 1.05),
    signGlass: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc026a0).multiplyScalar(0.8), transparent: true, opacity: 0.72, depthWrite: false }),
    screen: createGlow(0xa050ff, 0.9),
    coveBlue: createGlow(0x3f7cff, 1.5),
    spotBlue: createGlow(0x5a8cff, 1.4),
    spotViolet: createGlow(0xa060ff, 1.4),
    lamp: createGlow(0xffd9a0, 1.7),
    neonViolet: createGlow(PALETTE.violet, 1.7),
    neonMagenta: createGlow(PALETTE.magenta, 1.4),
    neonBlue: createGlow(0x3f7cff, 0.55),
    neonGold: createGlow(PALETTE.gold, 1.9),
  };
}
