import * as THREE from 'three';
import { damp } from '../core/math';
import type { CharacterAssets } from './characterAssets';
import { CharacterAnimator } from './CharacterAnimator';
import { createCharacterUniforms, createPieceMaterial, cutout } from './characterMaterials';
import type { MotionState } from './motionState';
import { PlumeDrag } from './motion/PlumeDrag';
import { findBone } from './skeletonSpec';

/** la malla mide un metro ochenta y cuatro; el nivel esta pensado para algo menos. */
const MODEL_SCALE = 0.935;
/** centro de cada cono respecto del hueso del pecho, medido sobre la malla. */
const SPEAKER_OFFSET = { x: 0.073, y: 0.059, z: 0.152 } as const;
const SPEAKER_IDLE = new THREE.Color(0x9a3dff);
const SPEAKER_PAINTED = new THREE.Color(0xff2fa8);
/** corrimiento del dibujo del iris por unidad de seno del angulo. */
const IRIS_TRAVEL = 0.42;
const STAGE_PIECES = ['stage', 'plume', 'hairlong'] as const;
/** piezas demasiado chicas para que su sombra se note. */
const SHADOWLESS: ReadonlySet<string> = new Set(['lash', 'glow', 'eyes']);

/** la sombra es el mismo cuerpo sin color: solo silueta, contorno violeta y ojos encendidos. */
export type CharacterLook = 'emilia' | 'shadow';

/** modelo esculpido sobre malla anatomica, con dos vestuarios sobre un mismo esqueleto. */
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

  constructor(assets: CharacterAssets, look: CharacterLook = 'emilia') {
    const { scene } = assets;
    scene.scale.setScalar(MODEL_SCALE);
    this.group.add(scene);
    this.dress(scene, look === 'emilia' ? this.createWardrobe(assets) : this.createShadow(assets));
    this.animator = new CharacterAnimator(scene, assets.clips);
    this.mounts = [1, -1].map((side) => {
      const mount = new THREE.Object3D();
      mount.position.set(SPEAKER_OFFSET.x * side, SPEAKER_OFFSET.y, SPEAKER_OFFSET.z);
      findBone(scene, 'chest').add(mount);
      return mount;
    });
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
      .multiplyScalar(1.1 + Math.sin(time * 5) * 0.15 + state.recoil * 1.6 + state.charge * (1.4 + Math.sin(time * 30) * 0.5));
    this.showPieces();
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
    for (const name of STAGE_PIECES) this.pieces.get(name)!.visible = this.paint < 1;
    const painted = this.pieces.get('hairup');
    if (painted) painted.visible = this.paint > 0;
  }

  private createWardrobe({ head, body, cards, iris, longHair, longHairRelief }: CharacterAssets): Readonly<Record<string, THREE.Material>> {
    const { uniforms } = this;
    // melena y rodete son el mismo pelo peinado distinto: comparten dibujo y relieve.
    const locks = { ...cutout(longHair, 0.4), normalMap: longHairRelief, rim: 0.3, envMapIntensity: 0.3 } as const;
    return {
      skinHead: createPieceMaterial(uniforms, { skin: head, features: ['SKIN'], rim: 0.16 }),
      skinBody: createPieceMaterial(uniforms, { skin: body, features: ['SKIN'], rim: 0.55 }),
      eyes: createPieceMaterial(uniforms, { map: iris, features: ['EYES'], rim: 0, envMapIntensity: 0.8 }),
      wear: createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['BEADS'] }),
      stage: createPieceMaterial(uniforms, { side: THREE.DoubleSide, features: ['STAGE_ONLY', 'BEADS'] }),
      plume: createPieceMaterial(uniforms, { ...cutout(cards, 0.3), features: ['STAGE_ONLY', 'FLUTTER'], color: 0x8a7a90, rim: 0.06, envMapIntensity: 0.35 }),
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
      const { geometry } = object;
      // el color del vertice guarda la oclusion en alfa, que three confundiria con transparencia.
      // las copias comparten geometria y llegan ya preparadas.
      if (!geometry.hasAttribute('tint')) {
        geometry.setAttribute('tint', geometry.getAttribute('color'));
        geometry.setAttribute('finish', geometry.getAttribute('_finish'));
        geometry.deleteAttribute('color').deleteAttribute('_finish');
      }
      object.material = materials[object.name];
      object.castShadow = !SHADOWLESS.has(object.name);
      object.receiveShadow = true;
      // las poses superan la caja original y el recorte ocultaria partes visibles.
      object.frustumCulled = false;
      this.pieces.set(object.name, object);
    });
  }
}
