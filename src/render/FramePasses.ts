import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createOutputMaterial } from './gradePass';

/** fuerza, apertura y desde que brillo empieza el resplandor. */
const GLOW = { strength: 0.5, radius: 0.55, threshold: 0.92 } as const;

/** sentidos de las dos mitades del desenfoque. */
const ACROSS = new THREE.Vector2(1, 0);
const DOWN = new THREE.Vector2(0, 1);

const createBlack = (): THREE.DataTexture => {
  const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

/**
 * el resplandor de three termina sumandose sobre la imagen con suavizado, y eso obliga a resolverla otra vez.
 * aca se queda en su propia textura y la suma la pasada final.
 */
class Glow extends UnrealBloomPass {
  private readonly quad = new FullScreenQuad();

  constructor() {
    super(new THREE.Vector2(1, 1), GLOW.strength, GLOW.radius, GLOW.threshold);
  }

  draw(webgl: THREE.WebGLRenderer, source: THREE.Texture): THREE.Texture {
    const bright = this.highPassUniforms as Record<'tDiffuse' | 'luminosityThreshold', THREE.IUniform>;
    bright.tDiffuse.value = source;
    bright.luminosityThreshold.value = this.threshold;
    this.pass(webgl, this.materialHighPassFilter, this.renderTargetBright);
    let input = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i];
      const across = this.renderTargetsHorizontal[i];
      const down = this.renderTargetsVertical[i];
      blur.uniforms.colorTexture.value = input.texture;
      blur.uniforms.direction.value = ACROSS;
      this.pass(webgl, blur, across);
      blur.uniforms.colorTexture.value = across.texture;
      blur.uniforms.direction.value = DOWN;
      this.pass(webgl, blur, down);
      input = down;
    }
    const { uniforms } = this.compositeMaterial;
    uniforms.bloomStrength.value = this.strength;
    uniforms.bloomRadius.value = this.radius;
    const result = this.renderTargetsHorizontal[0];
    this.pass(webgl, this.compositeMaterial, result);
    return result.texture;
  }

  private pass(webgl: THREE.WebGLRenderer, material: THREE.Material, target: THREE.WebGLRenderTarget): void {
    this.quad.material = material;
    webgl.setRenderTarget(target);
    this.quad.render(webgl);
  }
}

/**
 * el dibujo de un cuadro en tres pasos: la escena, el resplandor y una sola pasada final a la pantalla.
 * antes eran dos pasadas a pantalla completa mas, cada una con su copia de la imagen en memoria de video.
 */
export class FramePasses {
  /** con medio flotante los neones superan el blanco; la profundidad no se vuelve a leer y no se copia. */
  readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false,
  });
  private readonly glow = new Glow();
  private readonly black = createBlack();
  private readonly output = createOutputMaterial();
  private readonly screen = new FullScreenQuad(this.output);
  private glowShare = 0;

  /** samples es el suavizado de bordes y glow el tamano del resplandor; cero apaga cada uno. */
  configure(samples: number, glow: number): void {
    this.glowShare = glow;
    if (this.target.samples === samples) return;
    this.target.samples = samples;
    // la cantidad de muestras se fija al reservar memoria: hay que soltarla para que se vuelva a crear.
    this.target.dispose();
  }

  setSize(width: number, height: number): void {
    this.target.setSize(Math.floor(width), Math.floor(height));
    // el resplandor es borroso por definicion: puede calcularse con menos pixeles.
    const share = this.glowShare || 1;
    this.glow.setSize(width * share, height * share);
  }

  /** define los acentos de pantalla por dano y por pintura. */
  setMood(time: number, hurt: number, paint: number): void {
    this.output.uniforms.uTime.value = time;
    this.output.uniforms.uHurt.value = hurt;
    this.output.uniforms.uPaint.value = paint;
  }

  render(webgl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    webgl.setRenderTarget(this.target);
    webgl.render(scene, camera);
    this.output.uniforms.tScene.value = this.target.texture;
    this.output.uniforms.tGlow.value = this.glowShare > 0 ? this.glow.draw(webgl, this.target.texture) : this.black;
    webgl.setRenderTarget(null);
    this.screen.render(webgl);
  }
}
