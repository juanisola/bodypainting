import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AdaptiveQuality } from './AdaptiveQuality';
import { inspectDevice, lighterProfile, MIN_SCALE, PROFILES, type GraphicsDevice, type GraphicsSettings, type ProfileName } from './graphics';
import { createGradePass } from './gradePass';
import type { GraphicsMode } from '../core/settings';
import type { DrawingStatus } from '../ui/SettingsPanel';
import type { Reflection } from './Reflection';
import { guardMaterialLight } from './safeLight';

/** por debajo de esta calidad se apaga el reflejo, que dibuja la escena dos veces. */
const REFLECTION_QUALITY = 0.8;
/** en un monitor 4k el detalle extra casi no se ve y cuesta el doble: los perfiles se detienen en 1440p. */
const PROFILE_PIXELS = 2560 * 1440;

/** dibuja la escena con postproceso y ajusta la resolucion segun los fps. */
export class GameRenderer {
  readonly webgl: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly grade: ShaderPass;
  private readonly bloom: UnrealBloomPass;
  readonly device: GraphicsDevice;
  private readonly quality = new AdaptiveQuality();
  private settings: GraphicsSettings;
  /** perfil que el juego puede alivianar por su cuenta; nulo si lo eligio la persona. */
  private automatic: ProfileName | null = null;
  private pixelLimit = PROFILE_PIXELS;
  private chosen = '';

  constructor(
    canvas: HTMLCanvasElement,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly reflection: Reflection,
    isTouch: boolean,
    /** sombras y particulas viven fuera del dibujo y se ajustan aparte. */
    private readonly onSettings: (settings: GraphicsSettings) => void,
  ) {
    guardMaterialLight();
    // la escena recorre sus matrices una vez por cuadro y no una por cada dibujo.
    scene.matrixWorldAutoUpdate = false;
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.2;
    this.device = inspectDevice(this.webgl, isTouch);
    this.settings = PROFILES[this.device.recommended];
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.settings.samples, stencilBuffer: true });
    this.composer = new EffectComposer(this.webgl, target);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.92);
    this.grade = createGradePass();
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grade);
  }

  /**
   * pasa al modo elegido y responde si hubo cambio.
   * cada cambio vuelve a reservar memoria de video: mover la camara no tiene que pagarlo.
   */
  useMode(mode: GraphicsMode, custom: GraphicsSettings): boolean {
    const chosen = mode === 'custom' ? JSON.stringify(custom) : mode;
    if (chosen === this.chosen) return false;
    this.chosen = chosen;
    if (mode === 'auto') this.useAutomatic();
    else if (mode === 'custom') this.useSettings(custom);
    else this.useProfile(mode);
    return true;
  }

  /** el juego elige el perfil y lo aliviana si el equipo no llega. */
  private useAutomatic(): void {
    this.automatic = this.device.recommended;
    this.apply(PROFILES[this.automatic], MIN_SCALE[this.automatic]);
  }

  /** perfil elegido a mano: conserva los efectos y solo ajusta la resolucion para mantener la fluidez. */
  private useProfile(name: ProfileName): void {
    this.automatic = null;
    this.apply(PROFILES[name], MIN_SCALE[name]);
  }

  /** ajustes propios: no se toca nada de lo elegido. */
  private useSettings(settings: GraphicsSettings): void {
    this.automatic = null;
    this.apply(settings, 1, Infinity);
  }

  /** lo que se esta dibujando ahora, para mostrarlo en los ajustes. */
  get status(): DrawingStatus {
    const { width, height } = this.webgl.domElement;
    return { profile: this.automatic, width, height };
  }

  private apply(settings: GraphicsSettings, minScale: number, pixelLimit = PROFILE_PIXELS): void {
    this.pixelLimit = pixelLimit;
    this.settings = settings;
    this.quality.restart(minScale);
    this.bloom.enabled = settings.glow > 0;
    this.reflection.setScale(settings.reflection);
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (target.samples === settings.samples) continue;
      target.samples = settings.samples;
      // la cantidad de muestras se fija al reservar memoria: hay que soltarla para que se vuelva a crear.
      target.dispose();
    }
    this.onSettings(settings);
    this.resize();
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.webgl.domElement;
    const ratio = Math.min(window.devicePixelRatio, this.settings.resolution, Math.sqrt(this.pixelLimit / Math.max(1, width * height))) * this.quality.scale;
    this.reflection.enabled = this.settings.reflection > 0 && (this.automatic === null || this.quality.scale >= REFLECTION_QUALITY);
    this.reflection.resize(width, height);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    // el resplandor es borroso por definicion: puede calcularse con menos pixeles.
    const share = this.settings.glow || 1;
    this.bloom.setSize(width * ratio * share, height * ratio * share);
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
    // cambiar el tamano borra el lienzo: despues de dibujar se veria un destello negro.
    const verdict = this.quality.sample(rawDelta);
    if (verdict === 'resize') this.resize();
    if (verdict === 'lighten') this.lighten();
    this.scene.updateMatrixWorld();
    this.reflection.render(this.webgl, this.scene, this.camera);
    this.composer.render(rawDelta);
  }

  /** la resolucion ya no alcanza: se resignan efectos antes que fluidez. */
  private lighten(): void {
    const next = this.automatic && lighterProfile(this.automatic);
    if (!next) return;
    this.automatic = next;
    this.apply(PROFILES[next], MIN_SCALE[next]);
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
