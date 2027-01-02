import * as THREE from 'three';
import type { CharacterAssets } from './characterAssets';
import { createPieceMaterial, cutout, type CharacterUniforms } from './characterMaterials';
import type { GalaAssets, GalaDetail } from './galaAssets';
import { lightenExtraPasses } from './passDetail';

/** centro de la piedra violeta de cada copa respecto del hueso del pecho. */
export const GEM_OFFSET = { x: 0.08, y: 0.084, z: 0.14 } as const;
/** piezas demasiado chicas para que su sombra se note: la de la ropa que las sostiene alcanza. */
const SHADOWLESS: ReadonlySet<string> = new Set(['galaGems', 'galaGlow']);
const GLOW_REST = 0.07;
/** la piel y la ropa van antes que el pelo, como en el otro vestuario: dibujadas despues quedaba rayada por la melena de atras. */
const BEFORE_HAIR = -1;

interface Swap {
  readonly mesh: THREE.Mesh;
  readonly original: THREE.Material | THREE.Material[];
  readonly gala: THREE.Material;
}

/** vestuario de pedreria: agrega sus prendas al esqueleto y cambia la piel por la de este maquillaje. */
export class GalaOutfit {
  isWorn = false;
  private readonly garments: THREE.SkinnedMesh[];
  private readonly swaps: readonly Swap[];
  private readonly glow: THREE.MeshStandardMaterial;

  constructor(
    pieces: ReadonlyMap<string, THREE.Object3D>, uniforms: CharacterUniforms, skin: CharacterAssets, assets: GalaAssets, detail: GalaDetail,
  ) {
    const body = { ...skin.body, stage: assets.body, finish: assets.bodyFinish };
    const bare = createPieceMaterial(uniforms, { skin: body, features: ['SKIN', 'BARE'], rim: 0.4 });
    const stones = { flatShading: true, envMapIntensity: 1.7 } as const;
    this.glow = createPieceMaterial(uniforms, { ...stones, features: ['STAGE_ONLY'], rim: 0.2 });
    const materials: Readonly<Record<string, THREE.Material>> = {
      galaFeet: createPieceMaterial(uniforms, { skin: body, features: ['SKIN', 'BARE', 'STAGE_ONLY'], rim: 0.4 }),
      galaWear: createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['STAGE_ONLY'], rim: 0.28, envMapIntensity: 1.7 }),
      galaPlume: createPieceMaterial(uniforms, { ...cutout(assets.plumes, 0.3), features: ['STAGE_ONLY', 'FLUTTER', 'MATTE'], rim: 0.05, envMapIntensity: 0.25 }),
      galaGems: createPieceMaterial(uniforms, { ...stones, features: ['STAGE_ONLY'], rim: 0.28 }),
      galaGlow: this.glow,
    };
    const wear = pieces.get('wear') as THREE.SkinnedMesh;
    this.garments = [...detail.pieces].map(([name, geometry]) => {
      const garment = new THREE.SkinnedMesh(geometry, materials[name]);
      garment.name = name;
      garment.castShadow = !SHADOWLESS.has(name);
      garment.receiveShadow = true;
      garment.frustumCulled = false;
      garment.visible = false;
      garment.renderOrder = BEFORE_HAIR;
      lightenExtraPasses(garment);
      wear.parent!.add(garment);
      garment.bind(wear.skeleton, wear.bindMatrix);
      return garment;
    });
    const swap = (name: string, gala: THREE.Material): Swap => {
      const mesh = pieces.get(name) as THREE.Mesh;
      return { mesh, original: mesh.material, gala };
    };
    this.swaps = [
      swap('skinBody', bare),
      swap('skinHead', createPieceMaterial(uniforms, { skin: { ...skin.head, stage: detail.head }, features: ['SKIN', 'BARE_NECK'], rim: 0.16 })),
      // parlantes y botines del otro vestuario: aca solo existen del lado pintado.
      swap('wear', createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['PAINT_ONLY', 'BEADS'] })),
    ];
  }

  wear(worn: boolean): void {
    this.isWorn = worn;
    for (const { mesh, original, gala } of this.swaps) {
      mesh.material = worn ? gala : original;
      mesh.renderOrder = worn ? BEFORE_HAIR : 0;
    }
  }

  /** las prendas desaparecen cuando el frente de pintura ya las cubrio por completo. */
  show(paint: number): void {
    for (const garment of this.garments) garment.visible = this.isWorn && paint < 1;
  }

  /** la piedra se enciende con la carga y con cada disparo. */
  light(color: THREE.Color, power: number): void {
    this.glow.emissive.copy(color);
    this.glow.emissiveIntensity = GLOW_REST + power;
  }
}
