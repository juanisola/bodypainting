import * as THREE from 'three';
import type { BaseSkin } from './characterAssets';
import { createPieceMaterial, cutout, type CharacterUniforms, type Feature } from './characterMaterials';
import type { OutfitAssets, OutfitDetail } from './outfitAssets';
import type { OutfitId } from './outfits';
import { shareWeights } from './HelperBones';
import { lightenExtraPasses } from './passDetail';

/** desplazamiento respecto del hueso del pecho; el del otro lado es su espejo. */
export interface MountOffset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** centro de cada parlante, medido sobre la malla: es tambien el de la forma pintada. */
export const SPEAKER_OFFSET: MountOffset = { x: 0.079, y: 0.061, z: 0.15 };

/** lo que distingue a un vestuario de otro, ademas de sus archivos. */
interface Traits {
  /** usa a la vista el corpino de parlantes, los zapatos y las unas; si no, solo aparecen al pintarse. */
  readonly showsSpeakers: boolean;
  /** de donde nace el ataque. */
  readonly mount: MountOffset;
}

const TRAITS: Readonly<Record<OutfitId, Traits>> = {
  stage: { showsSpeakers: true, mount: SPEAKER_OFFSET },
  // la piedra violeta de cada copa.
  gala: { showsSpeakers: false, mount: { x: 0.08, y: 0.084, z: 0.14 } },
};
/** piezas demasiado chicas para que su sombra se note: la de la ropa que las sostiene alcanza. */
const SHADOWLESS: ReadonlySet<string> = new Set(['gems', 'glowGems']);
const GLOW_REST = 0.07;
/** la piel y la ropa van antes que el pelo: dibujadas despues quedaban rayadas por la melena de atras. */
const BEFORE_HAIR = -1;

/** un vestuario: agrega sus prendas al esqueleto y pone la piel con su maquillaje, sus medias y sus guantes. */
export class Outfit {
  readonly traits: Traits;
  private isWorn = false;
  private readonly garments: readonly THREE.SkinnedMesh[];
  private readonly shared: readonly (readonly [mesh: THREE.Mesh, material: THREE.Material])[];
  private readonly glow: THREE.MeshStandardMaterial;

  constructor(
    id: OutfitId, pieces: ReadonlyMap<string, THREE.Object3D>, uniforms: CharacterUniforms, skin: BaseSkin, assets: OutfitAssets, detail: OutfitDetail,
  ) {
    this.traits = TRAITS[id];
    const stones = { flatShading: true, envMapIntensity: 1.7, features: ['STAGE_ONLY'] } as const;
    this.glow = createPieceMaterial(uniforms, { ...stones, rim: 0.2 });
    const materials: Readonly<Record<string, THREE.Material>> = {
      garment: createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['STAGE_ONLY', 'BEADS'], rim: 0.28, envMapIntensity: 1.7 }),
      plume: createPieceMaterial(uniforms, { ...cutout(assets.plumes, 0.36), features: ['STAGE_ONLY', 'FLUTTER', 'MATTE'], rim: 0.05, envMapIntensity: 0.25 }),
      gems: createPieceMaterial(uniforms, { ...stones, rim: 0.28 }),
      glowGems: this.glow,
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
      shareWeights(geometry, wear.skeleton);
      garment.bind(wear.skeleton, wear.bindMatrix);
      return garment;
    });
    const wearFeatures: Feature[] = this.traits.showsSpeakers ? ['BEADS'] : ['BEADS', 'PAINT_ONLY'];
    const body = { paint: skin.bodyPaint, stage: assets.body, finish: assets.bodyFinish };
    const head = { paint: skin.headPaint, stage: detail.head, finish: skin.headFinish };
    this.shared = [
      [pieces.get('skinBody') as THREE.Mesh, createPieceMaterial(uniforms, { skin: body, features: ['SKIN', 'BARE'], rim: 0.4 })],
      [pieces.get('skinHead') as THREE.Mesh, createPieceMaterial(uniforms, { skin: head, features: ['SKIN', 'BARE_NECK'], rim: 0.16 })],
      [wear, createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: wearFeatures, rim: 0.3, envMapIntensity: 1.7 })],
    ];
  }

  /** pone la piel de este vestuario; las prendas aparecen al llamar a show. */
  putOn(): void {
    this.isWorn = true;
    for (const [mesh, material] of this.shared) {
      mesh.material = material;
      mesh.renderOrder = BEFORE_HAIR;
    }
  }

  takeOff(): void {
    this.isWorn = false;
    this.show(0);
  }

  /** las prendas desaparecen cuando el frente de pintura ya las cubrio por completo. */
  show(paint: number): void {
    for (const garment of this.garments) garment.visible = this.isWorn && paint < 1;
  }

  /** las piedras con luz propia se encienden con la carga y con cada disparo. */
  light(color: THREE.Color, power: number): void {
    this.glow.emissive.copy(color);
    this.glow.emissiveIntensity = GLOW_REST + power;
  }
}
