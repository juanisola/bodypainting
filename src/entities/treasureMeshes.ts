import * as THREE from 'three';
import type { TreasureKind } from '../level/levelData';
import { createBeadedHeadphones } from './beadedHeadphones';
import { createGlitterLollipop } from './glitterLollipop';

const solid = (color: number, roughness: number, metalness = 0, glow = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow, envMapIntensity: 1.6 });

function place(mesh: THREE.Mesh, x: number, y: number, z = 0): THREE.Mesh {
  mesh.position.set(x, y, z);
  return mesh;
}

/** rectangulo de esquinas redondas con espesor, centrado en su origen. */
function createSlab(width: number, height: number, depth: number, radius: number): THREE.BufferGeometry {
  const [x, y] = [width / 2, height / 2];
  const shape = new THREE.Shape();
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2);
  shape.absarc(radius - x, y - radius, radius, Math.PI / 2, Math.PI);
  shape.absarc(radius - x, radius - y, radius, Math.PI, Math.PI * 1.5);
  shape.absarc(x - radius, radius - y, radius, Math.PI * 1.5, Math.PI * 2);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -depth / 2);
}

/** reproductor de bolsillo con ficha usb. el marco claro lo separa de la noche: su violeta es casi negro. */
function createPlayer(): THREE.Object3D[] {
  const light = solid(0xd9b8ff, 0.3, 0.2, 0.9);
  const screen = solid(0xb9f3ff, 0.3, 0, 0.8);
  const ink = solid(0x1c0a3a, 0.4);
  const parts: THREE.Object3D[] = [
    new THREE.Mesh(createSlab(0.47, 0.7, 0.07, 0.09), light),
    new THREE.Mesh(createSlab(0.42, 0.65, 0.12, 0.07), solid(0x5e1064, 0.16, 0.2, 0.25)),
    place(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.05), solid(0xcfd0e0, 0.25, 0.9, 0.1)), 0, -0.41),
  ];
  // la cara se repite atras: gira y tiene que leerse siempre.
  for (const side of [1, -1]) {
    const face = new THREE.Group();
    const wheel = place(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 32), light), 0, -0.15);
    face.add(place(new THREE.Mesh(createSlab(0.31, 0.22, 0.01, 0.025), screen), 0, 0.15), wheel, place(new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), light), 0, -0.15));
    [0.06, 0.12, 0.08, 0.14, 0.05].forEach((height, index) => {
      face.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.028, height, 0.01), ink), (index - 2) * 0.05, 0.075 + height / 2, 0.02));
    });
    face.position.z = side * 0.078;
    face.rotation.y = side > 0 ? 0 : Math.PI;
    parts.push(face);
  }
  return parts;
}

const BUILDERS: Readonly<Record<TreasureKind, () => THREE.Object3D[]>> = {
  lollipop: createGlitterLollipop, headphones: createBeadedHeadphones, player: createPlayer,
};

export function createTreasure(kind: TreasureKind): THREE.Group {
  return new THREE.Group().add(...BUILDERS[kind]());
}

/** destello blando con rayos: las recargas llevan un aro, asi que de lejos no se confunden. */
export function createShine(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
varying vec2 vPlace;
void main() {
  vPlace = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
varying vec2 vPlace;
void main() {
  float distance = length(vPlace);
  float edge = max(0.0, 1.0 - distance);
  float rays = 0.5 + 0.5 * sin(atan(vPlace.y, vPlace.x) * 8.0 + uTime * 0.8);
  float power = edge * edge * (0.45 + 0.5 * rays * smoothstep(0.1, 0.5, distance));
  gl_FragColor = vec4(vec3(0.72, 0.5, 1.0) * power, 1.0);
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}
