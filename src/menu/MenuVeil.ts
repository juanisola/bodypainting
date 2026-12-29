import * as THREE from 'three';
import { damp } from '../core/math';

/** apenas visible: apaga el departamento lo justo para que resalten las letras y emilia. */
const OPACITY = 0.3;
const CHARACTER_MARK = 1;

const VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uOpacity;
void main() {
  gl_FragColor = vec4(0.004, 0.0, 0.010, uOpacity);
}`;

/** capa negra leve entre el fondo y el primer plano; el personaje se marca para quedar afuera. */
export class MenuVeil {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = { uOpacity: { value: 0 } };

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

  update(delta: number): void {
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
