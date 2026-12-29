import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createGradePass } from './gradePass';
import type { Reflection } from './Reflection';

const TARGET_FRAME = 1 / 60;
const QUALITY_WINDOW = 45;
const MIN_QUALITY = 0.55;
const QUALITY_STEP = 0.12;
/** ventanas fluidas antes de probar una resolucion mayor; se duplica con cada intento fallido. */
const RECOVERY_WINDOWS = 6;
const MAX_RECOVERY_WINDOWS = 96;
/** por debajo de esta calidad se apaga el reflejo, que dibuja la escena dos veces. */
const REFLECTION_QUALITY = 0.8;

/** dibuja la escena con postproceso y ajusta la resolucion segun los fps. */
export class GameRenderer {
  readonly webgl: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly grade: ShaderPass;
  private readonly bloom: UnrealBloomPass;
  private readonly basePixelRatio: number;
  private quality = 1;
  private frameSum = 0;
  private frameCount = 0;
  private smoothWindows = 0;
  private recoveryWait = RECOVERY_WINDOWS;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly reflection: Reflection,
    isTouch: boolean,
  ) {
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
    this.reflection.resize(window.innerWidth, window.innerHeight);
    this.composer.setPixelRatio(this.basePixelRatio * this.quality);
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.webgl.setPixelRatio(this.basePixelRatio * this.quality);
    this.webgl.setSize(window.innerWidth, window.innerHeight, false);
  }

  /** define los acentos de pantalla por dano y por pintura. */
  setMood(time: number, hurt: number, paint: number): void {
    this.grade.uniforms.uTime.value = time;
    this.grade.uniforms.uHurt.value = hurt;
    this.grade.uniforms.uPaint.value = paint;
  }

  render(rawDelta: number): void {
    this.reflection.render(this.webgl, this.scene, this.camera);
    this.composer.render(rawDelta);
    this.adaptQuality(rawDelta);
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

  /**
   * baja la resolucion solo tras una ventana de cuadros lentos:
   * reaccionar a un cuadro aislado provocaria saltos visibles.
   */
  private adaptQuality(rawDelta: number): void {
    if (rawDelta > 0.25) return;
    this.frameSum += rawDelta;
    if (++this.frameCount < QUALITY_WINDOW) return;
    const average = this.frameSum / this.frameCount;
    this.frameSum = 0;
    this.frameCount = 0;
    if (average >= TARGET_FRAME * 1.25) this.lowerQuality();
    else if (average < TARGET_FRAME * 1.08) this.tryRecovery();
  }

  private lowerQuality(): void {
    if (this.quality <= MIN_QUALITY) return;
    // si acababa de subir, el equipo no da para mas: se espera el doble antes de insistir.
    if (this.smoothWindows < 0) this.recoveryWait = Math.min(MAX_RECOVERY_WINDOWS, this.recoveryWait * 2);
    this.setQuality(Math.max(MIN_QUALITY, this.quality - QUALITY_STEP), 0);
  }

  /** un tiron pasajero no debe dejar la partida borrosa para siempre. */
  private tryRecovery(): void {
    if (this.quality >= 1 || ++this.smoothWindows < this.recoveryWait) return;
    this.setQuality(Math.min(1, this.quality + QUALITY_STEP), -RECOVERY_WINDOWS);
  }

  private setQuality(quality: number, smoothWindows: number): void {
    this.quality = quality;
    this.smoothWindows = smoothWindows;
    this.reflection.enabled = quality >= REFLECTION_QUALITY;
    this.resize();
  }
}
