import * as THREE from 'three';

/** paneles de luz que se ven reflejados en el metal, la lluvia y la pintura. */
const PANELS = [
  { color: 0x9ab4ff, intensity: 5, size: [5, 1.2], position: [0, 7, 3] },
  { color: 0x8a3dff, intensity: 7, size: [1.4, 6], position: [-7, 1, 1] },
  { color: 0xff3fb4, intensity: 4, size: [1, 5], position: [7, 0.5, -2] },
  { color: 0x5f9dff, intensity: 4, size: [0.8, 5], position: [4, 1, 7] },
  { color: 0xffffff, intensity: 6, size: [0.5, 4], position: [-3.5, 2, 7] },
] as const;

/**
 * genera el entorno hdr por codigo: la pintura negra casi no tiene color propio
 * y solo se lee como liquido gracias a lo que refleja.
 */
export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060f);
  for (const panel of PANELS) {
    const color = new THREE.Color(panel.color).multiplyScalar(panel.intensity);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(panel.size[0], panel.size[1]),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(panel.position[0], panel.position[1], panel.position[2]);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0.03).texture;
  generator.dispose();
  return texture;
}
