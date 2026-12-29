import * as THREE from 'three';
import { damp } from '../core/math';

/** apenas visible: apaga el departamento lo justo para que resalten las letras y emilia. */
const OPACITY = 0.3;
const CHARACTER_MARK = 1;
/** cuanto se oscurece la columna de opciones por encima del velo. */
const PANEL_OPACITY = 0.62;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uOpacity;
uniform float uPanel;
uniform vec4 uBox;
varying vec2 vUv;
void main() {
  // bordes que se deshacen: a los costados mucho, arriba y abajo apenas.
  vec2 at = (vUv - uBox.xy) / (uBox.zw - uBox.xy);
  vec2 side = smoothstep(vec2(0.0), vec2(0.22, 0.05), at) * smoothstep(vec2(0.0), vec2(0.22, 0.012), 1.0 - at);
  float panel = side.x * side.y * uPanel;
  gl_FragColor = vec4(0.004, 0.0, 0.010, 1.0 - (1.0 - uOpacity) * (1.0 - panel));
}`;

/** capa negra leve entre el fondo y el primer plano; el personaje se marca para quedar afuera. */
export class MenuVeil {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = { uOpacity: { value: 0 }, uPanel: { value: 0 }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) } };
  private hasPanel = false;

  constructor(character: THREE.Object3D) {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false,
      stencilWrite: true, stencilRef: CHARACTER_MARK, stencilFunc: THREE.NotEqualStencilFunc,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.mesh.frustumCulled = false;
    // antes que el titulo: las letras conservan su color.
    this.mesh.renderOrder = -2;
    this.mesh.visible = false;
    character.traverse((object) => {
      if (object instanceof THREE.Mesh) this.mark(object.material as THREE.Material);
    });
  }

  /** la columna se dibuja aca y no en css para quedar detras del titulo, que es parte de la escena. */
  setPanel(box: DOMRect | null, width: number, height: number): void {
    this.hasPanel = box !== null;
    if (box) this.uniforms.uBox.value.set(box.left / width, 1 - box.bottom / height, box.right / width, 1 - box.top / height);
  }

  update(delta: number): void {
    this.uniforms.uPanel.value = damp(this.uniforms.uPanel.value, this.hasPanel ? PANEL_OPACITY : 0, 4, delta);
    this.uniforms.uOpacity.value = damp(this.uniforms.uOpacity.value, OPACITY, 4, delta);
  }

  reset(visible: boolean): void {
    this.uniforms.uOpacity.value = 0;
    this.mesh.visible = visible;
  }

  private mark(material: THREE.Material): void {
    material.stencilWrite = true;
    material.stencilRef = CHARACTER_MARK;
    material.stencilZPass = THREE.ReplaceStencilOp;
  }
}
