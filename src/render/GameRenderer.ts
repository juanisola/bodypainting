import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AdaptiveQuality } from './AdaptiveQuality';
import { createGradePass } from './gradePass';
import type { Reflection } from './Reflection';
import { guardMaterialLight } from './safeLight';

/** en pantallas chicas el personaje ocupa pocos pixeles: bajar mas lo volvia un mosaico. */
const MIN_SCALE = { touch: 0.76, desktop: 0.55 } as const;
/** por debajo de esta calidad se apaga el reflejo, que dibuja la escena dos veces. */
const REFLECTION_QUALITY = 0.8;

/** dibuja la escena con postproceso y ajusta la resolucion segun los fps. */
export class GameRenderer {
  readonly webgl: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly grade: ShaderPass;
  private readonly bloom: UnrealBloomPass;
  private readonly basePixelRatio: number;
  private readonly quality: AdaptiveQuality;
  /** el resplandor es borroso por definicion: en el telefono se calcula con la cuarta parte de los pixeles. */
  private readonly bloomShare: number;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly reflection: Reflection,
    isTouch: boolean,
  ) {
    guardMaterialLight();
    // la escena recorre sus matrices una vez por cuadro y no una por cada dibujo.
    scene.matrixWorldAutoUpdate = false;
    this.quality = new AdaptiveQuality(isTouch ? MIN_SCALE.touch : MIN_SCALE.desktop);
    this.bloomShare = isTouch ? 0.5 : 1;
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.2;
    this.basePixelRatio = Math.min(window.devicePixelRatio, isTouch ? 1.5 : 1.75);
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: isTouch ? 2 : 4, stencilBuffer: true });
    this.composer = new EffectComposer(this.webgl, target);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.92);
    this.grade = createGradePass();
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grade);
    this.resize();
  }

  resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const ratio = this.basePixelRatio * this.quality.scale;
    this.reflection.resize(width, height);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    this.bloom.setSize(width * ratio * this.bloomShare, height * ratio * this.bloomShare);
    this.webgl.setPixelRatio(ratio);
    this.webgl.setSize(width, height, false);
  }

  /** define los acentos de pantalla por dano y por pintura. */
  setMood(time: number, hurt: number, paint: number): void {
    this.grade.uniforms.uTime.value = time;
    this.grade.uniforms.uHurt.value = hurt;
    this.grade.uniforms.uPaint.value = paint;
  }

  render(rawDelta: number): void {
    this.scene.updateMatrixWorld();
    this.reflection.render(this.webgl, this.scene, this.camera);
    this.composer.render(rawDelta);
    if (!this.quality.sample(rawDelta)) return;
    this.reflection.enabled = this.quality.scale >= REFLECTION_QUALITY;
    this.resize();
  }

  /**
   * compila los sombreadores y sube las texturas con la pantalla de carga a la vista:
   * hacerlo la primera vez que algo aparece provocaba tirones en plena partida.
   */
  async warmUp(): Promise<void> {
    const { webgl, scene, camera } = this;
    // el destino cambia el programa: tiene que ser el mismo que se usa al jugar.
    webgl.setRenderTarget(this.composer.readBuffer);
    const isCompiled = webgl.compileAsync(scene, camera);
    webgl.setRenderTarget(null);
    await isCompiled;
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const value of Object.values(object.material as THREE.Material)) {
        if (value instanceof THREE.Texture && !value.isRenderTargetTexture) webgl.initTexture(value);
      }
    });
  }
}
