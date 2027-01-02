import * as THREE from 'three';
import { damp } from '../core/math';

/** datos del espejo que leen todos los pisos mojados. */
export interface MirrorUniforms {
  readonly uMirror: { value: THREE.Texture };
  readonly uMirrorMatrix: { value: THREE.Matrix4 };
  readonly uMirrorHeight: { value: number };
  readonly uMirrorPower: { value: number };
  readonly uTime: { value: number };
}

const UP = new THREE.Vector3(0, 1, 0);
const CLIP_BIAS = 0.02;

function createBlackTexture(): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

/**
 * dibuja el mundo visto desde abajo del piso para reflejarlo en el agua.
 * hay un solo espejo por cuadro: se apaga antes de pasar a una azotea de otra altura.
 */
export class Reflection {
  readonly uniforms: MirrorUniforms;
  enabled = true;
  private isSkipped = false;
  private readonly black = createBlackTexture();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  private readonly plane = new THREE.Plane();
  private readonly clip = new THREE.Vector4();
  private readonly corner = new THREE.Vector4();
  private readonly aim = new THREE.Vector3();

  private scale = 0.5;

  /** hidden se omite del reflejo porque depende de la pantalla y no del espacio. */
  constructor(private readonly hidden: readonly THREE.Object3D[]) {
    this.camera.userData.isMirror = true;
    this.uniforms = {
      uMirror: { value: this.black },
      uMirrorMatrix: { value: new THREE.Matrix4() },
      uMirrorHeight: { value: 0 },
      uMirrorPower: { value: 0 },
      uTime: { value: 0 },
    };
  }

  /** tamano respecto de la pantalla; vale desde el proximo redimensionado. */
  setScale(scale: number): void {
    this.scale = scale;
  }

  resize(width: number, height: number): void {
    this.target.setSize(Math.max(1, Math.round(width * this.scale)), Math.max(1, Math.round(height * this.scale)));
  }

  /** cambia de piso solo cuando el reflejo anterior ya se desvanecio. */
  follow(height: number, delta: number, time: number): void {
    const { uMirrorHeight, uMirrorPower, uTime } = this.uniforms;
    uTime.value = time;
    const isSettled = uMirrorHeight.value === height;
    const goal = this.enabled && isSettled ? 1 : 0;
    uMirrorPower.value = damp(uMirrorPower.value, goal, 9, delta);
    if (!isSettled && uMirrorPower.value < 0.02) uMirrorHeight.value = height;
  }

  render(webgl: THREE.WebGLRenderer, scene: THREE.Scene, viewer: THREE.PerspectiveCamera): void {
    if (this.uniforms.uMirrorPower.value < 0.02) return;
    // cuadro por medio: la matriz guardada mantiene firme la imagen y las ondas del agua tapan el atraso.
    this.isSkipped = !this.isSkipped;
    if (this.isSkipped) return;
    this.placeCamera(viewer);
    const { shadowMap } = webgl;
    // la textura no puede leerse mientras se escribe, por eso se cambia por una negra.
    this.uniforms.uMirror.value = this.black;
    // las sombras del cuadro anterior alcanzan: recalcularlas duplicaria su costo.
    shadowMap.autoUpdate = false;
    for (const object of this.hidden) object.visible = false;
    webgl.setRenderTarget(this.target);
    webgl.clear();
    webgl.render(scene, this.camera);
    webgl.setRenderTarget(null);
    for (const object of this.hidden) object.visible = true;
    shadowMap.autoUpdate = true;
    this.uniforms.uMirror.value = this.target.texture;
  }

  private placeCamera(viewer: THREE.PerspectiveCamera): void {
    const height = this.uniforms.uMirrorHeight.value;
    const { camera, aim } = this;
    viewer.updateMatrixWorld();
    viewer.getWorldDirection(aim).add(viewer.position);
    aim.y = 2 * height - aim.y;
    camera.position.copy(viewer.position);
    camera.position.y = 2 * height - viewer.position.y;
    camera.up.set(0, -1, 0);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(viewer.projectionMatrix);
    this.uniforms.uMirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    this.clipBelow(height);
  }

  /** inclina el plano cercano hasta el piso para que lo que hay debajo no tape el reflejo. */
  private clipBelow(height: number): void {
    const { camera, plane, clip, corner } = this;
    plane.set(UP, -height).applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const { elements } = camera.projectionMatrix;
    corner.set(
      (Math.sign(clip.x) + elements[8]) / elements[0],
      (Math.sign(clip.y) + elements[9]) / elements[5],
      -1,
      (1 + elements[10]) / elements[14],
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    elements[2] = clip.x;
    elements[6] = clip.y;
    elements[10] = clip.z + 1 - CLIP_BIAS;
    elements[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
}
