import * as THREE from 'three';
import { damp } from '../core/math';
import type { CharacterAssets } from './characterAssets';
import { CharacterAnimator } from './CharacterAnimator';
import { createCharacterUniforms, createPieceMaterial, cutout, prepareTint } from './characterMaterials';
import { HelperBones } from './HelperBones';
import type { MotionState } from './motionState';
import { Outfit, SPEAKER_OFFSET } from './Outfit';
import type { OutfitAssets, OutfitDetail } from './outfitAssets';
import { PlumeDrag } from './motion/PlumeDrag';
import { lightenExtraPasses } from './passDetail';
import type { OutfitId } from './outfits';
import { findBone } from './skeletonSpec';

/** la malla mide un metro ochenta y cuatro; el nivel esta pensado para algo menos. */
const MODEL_SCALE = 0.935;
const SPEAKER_IDLE = new THREE.Color(0x9a3dff);
const SPEAKER_PAINTED = new THREE.Color(0xff2fa8);
/** el aro del parlante duerme casi apagado y se enciende al cargar, al disparar y con la pintura. */
const SPEAKER_REST = 0.3;
/** corrimiento del dibujo del iris por unidad de seno del angulo. */
const IRIS_TRAVEL = 0.42;
/** avance del frente de pintura con el que llega a la altura de los parlantes. */
const SPEAKERS_PAINTED = 0.3;
/** piezas demasiado chicas para que su sombra se note. */
const SHADOWLESS: ReadonlySet<string> = new Set(['lash', 'glow', 'eyes']);

/** la sombra es el mismo cuerpo sin color: solo silueta, contorno violeta y ojos encendidos. */
export type CharacterLook = 'emilia' | 'shadow';

/** modelo esculpido sobre malla anatomica, con varios vestuarios sobre un mismo esqueleto. */
export class CharacterModel {
  readonly group = new THREE.Group();
  private readonly uniforms = createCharacterUniforms();
  private readonly animator: CharacterAnimator;
  private readonly plumes = new PlumeDrag();
  private readonly speakerLight = new THREE.MeshBasicMaterial({ color: SPEAKER_IDLE });
  private readonly pieces = new Map<string, THREE.Object3D>();
  /** posicion en el mundo de cada parlante, para que los ataques nazcan ahi. */
  readonly speakers: readonly THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly mounts: readonly THREE.Object3D[];
  private paint = 0;
  private readonly outfits = new Map<OutfitId, Outfit>();
  private worn: Outfit | null = null;

  constructor(private readonly assets: CharacterAssets, look: CharacterLook = 'emilia') {
    const { scene } = assets;
    scene.scale.setScalar(MODEL_SCALE);
    this.group.add(scene);
    // antes que nada: cambia la malla y el esqueleto que usan los materiales y los vestuarios.
    const helpers = new HelperBones(scene);
    this.dress(scene, look === 'emilia' ? this.createMaterials(assets) : this.createShadow(assets));
    if (look === 'emilia') {
      this.addOutfit('stage', assets.outfit.assets, assets.outfit.detail);
      this.wear('stage');
    }
    this.animator = new CharacterAnimator(scene, assets.clips, helpers);
    this.mounts = [0, 1].map(() => {
      const mount = new THREE.Object3D();
      findBone(scene, 'chest').add(mount);
      return mount;
    });
    this.showPieces();
  }

  /** suma las prendas de un vestuario sin ponerselas todavia. */
  addOutfit(id: OutfitId, assets: OutfitAssets, detail: OutfitDetail): void {
    if (!this.outfits.has(id)) this.outfits.set(id, new Outfit(id, this.pieces, this.uniforms, this.assets.skin, assets, detail));
  }

  wear(id: OutfitId): void {
    const next = this.outfits.get(id);
    if (!next || next === this.worn) return;
    this.worn?.takeOff();
    this.worn = next;
    next.putOn();
    this.showPieces();
  }

  /** actualiza pose y materiales; painted indica la forma activa. */
  update(state: MotionState, painted: boolean, delta: number, time: number, flash = Number(state.hurt)): void {
    this.paint = damp(this.paint, painted ? 1 : 0, painted ? 4.2 : 6, delta);
    if (Math.abs(this.paint - Number(painted)) < 0.004) this.paint = Number(painted);
    const { uPaint, uTime, uHit, uSway, uDrag, uGaze } = this.uniforms;
    uPaint.value = this.paint;
    uTime.value = time;
    uHit.value = damp(uHit.value, flash, 14, delta);
    uSway.value = damp(uSway.value, state.speed + Math.min(1, Math.abs(state.velocityY) * 0.08), 6, delta);
    this.plumes.update(state, delta, uDrag.value);
    this.speakerLight.color.lerpColors(SPEAKER_IDLE, SPEAKER_PAINTED, this.paint)
      .multiplyScalar(SPEAKER_REST + (1 - SPEAKER_REST) * this.paint + Math.sin(time * 5) * 0.06 + state.recoil * 1.6 + state.charge * (1.4 + Math.sin(time * 30) * 0.5));
    this.worn?.light(this.speakerLight.color, state.charge * 2.5 + state.recoil * 1.5);
    this.showPieces();
    this.placeMounts();
    this.animator.update(state, delta, time, 0);
    // el iris es un dibujo sobre el globo: mirar a un lado es correr el dibujo.
    const { x, y } = this.animator.gaze;
    uGaze.value.set(-Math.sin(x), Math.sin(y)).multiplyScalar(IRIS_TRAVEL);
    this.mounts.forEach((mount, index) => mount.getWorldPosition(this.speakers[index]));
  }

  /** presencia entre cero y uno; solo la sombra se deshace. */
  set fade(value: number) {
    this.uniforms.uFade.value = value;
  }

  /** vuelve al vestuario inicial sin transicion. */
  reset(): void {
    this.paint = 0;
  }

  /** oculta lo que el frente de pintura ya descarto por completo. */
  private showPieces(): void {
    const showsSpeakers = this.worn?.traits.showsSpeakers ?? true;
    this.pieces.get('hairlong')!.visible = this.paint < 1;
    this.pieces.get('wear')!.visible = showsSpeakers || this.paint > 0;
    this.pieces.get('glow')!.visible = showsSpeakers || this.paint > SPEAKERS_PAINTED;
    this.worn?.show(this.paint);
    const painted = this.pieces.get('hairup');
    if (painted) painted.visible = this.paint > 0;
  }

  /** el ataque nace donde lo pide el vestuario o, al pintarse, en los parlantes. */
  private placeMounts(): void {
    const { x, y, z } = this.worn && this.paint < SPEAKERS_PAINTED ? this.worn.traits.mount : SPEAKER_OFFSET;
    this.mounts.forEach((mount, index) => mount.position.set(index === 0 ? x : -x, y, z));
  }

  /** la piel, los parlantes y los zapatos reciben su material del vestuario puesto. */
  private createMaterials({ iris, longHair, longHairRelief }: CharacterAssets): Readonly<Record<string, THREE.Material>> {
    const { uniforms } = this;
    // melena y rodete son el mismo pelo peinado distinto: comparten dibujo y relieve.
    const locks = { ...cutout(longHair, 0.4), normalMap: longHairRelief, rim: 0.3, envMapIntensity: 0.3 } as const;
    return {
      eyes: createPieceMaterial(uniforms, { map: iris, features: ['EYES'], rim: 0, envMapIntensity: 0.8 }),
      hairlong: createPieceMaterial(uniforms, { ...locks, features: ['STAGE_ONLY', 'HAIR'] }),
      hairup: createPieceMaterial(uniforms, { ...locks, features: ['PAINT_ONLY', 'HAIR'] }),
      lash: createPieceMaterial(uniforms, { side: THREE.DoubleSide, rim: 0 }),
      glow: this.speakerLight,
    };
  }

  private createShadow({ cards, longHair }: CharacterAssets): Readonly<Record<string, THREE.Material>> {
    const { uniforms } = this;
    const solid = createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['SHADOW'], envMapIntensity: 0.15 });
    return {
      skinHead: solid, skinBody: solid, wear: solid, stage: solid,
      plume: createPieceMaterial(uniforms, { ...cutout(cards, 0.3), features: ['SHADOW', 'FLUTTER'], envMapIntensity: 0.1 }),
      hairlong: createPieceMaterial(uniforms, { ...cutout(longHair, 0.4), features: ['SHADOW'], envMapIntensity: 0.15 }),
      eyes: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd9a8ff).multiplyScalar(3.4) }),
      glow: this.speakerLight,
    };
  }

  private dress(scene: THREE.Group, materials: Readonly<Record<string, THREE.Material>>): void {
    scene.traverse((object) => {
      if (!(object instanceof THREE.SkinnedMesh)) return;
      prepareTint(object.geometry);
      if (object.name in materials) object.material = materials[object.name];
      object.castShadow = !SHADOWLESS.has(object.name);
      object.receiveShadow = true;
      lightenExtraPasses(object);
      // las poses superan la caja original y el recorte ocultaria partes visibles.
      object.frustumCulled = false;
      this.pieces.set(object.name, object);
    });
  }
}
