import * as THREE from 'three';

const RADIUS = 0.29;
/** altura de la costura sobre el centro: corrida, como en el videoclip, para que no parezca un planeta. */
const SEAM = 0.09;

const VERTEX = /* glsl */ `
varying vec3 vPlace;
varying vec3 vNormalView;
varying vec3 vView;
void main() {
  vPlace = position;
  vNormalView = normalize(normalMatrix * normal);
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = -view.xyz;
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vPlace;
varying vec3 vNormalView;
varying vec3 vView;

vec3 hash(vec3 cell) {
  cell = fract(cell * vec3(0.1031, 0.1030, 0.0973));
  cell += dot(cell, cell.yxz + 33.33);
  return fract((cell.xxy + cell.yxx) * cell.zyx);
}

// cada celda es una escama con su propia inclinacion: brilla solo cuando apunta a la luz.
vec3 flakes(float scale, float keep, vec3 normal, vec3 halfway) {
  vec3 grid = vPlace * scale;
  vec3 seed = hash(floor(grid) + 57.0);
  vec3 facet = normalize(normal + (seed - 0.5) * 1.7);
  float spark = (pow(max(dot(facet, halfway), 0.0), 14.0) + 0.06 * seed.y) * step(seed.z, keep);
  vec3 tint = mix(vec3(0.3, 0.07, 1.0), vec3(1.0, 0.1, 0.62), seed.x);
  tint = mix(tint, vec3(1.0, 0.8, 1.0), step(0.93, seed.y));
  // de lejos la escama mide menos que un pixel: se apaga para que no titile.
  float width = length(fwidth(grid));
  return tint * spark * (1.0 - smoothstep(0.7, 1.8, width));
}

void main() {
  vec3 normal = normalize(vNormalView);
  vec3 view = normalize(vView);
  vec3 halfway = normalize(normalize(vec3(-0.25, 0.5, 0.85)) + view);
  float facing = max(dot(normal, view), 0.0);
  float sheen = pow(max(dot(normal, halfway), 0.0), 7.0);
  vec3 color = mix(vec3(0.02, 0.001, 0.045), vec3(0.085, 0.003, 0.125), facing);
  color += vec3(0.2, 0.022, 0.19) * sheen;
  color += flakes(125.0, 0.95, normal, halfway) * 0.75;
  color += flakes(52.0, 0.35, normal, halfway) * 1.1;
  color += vec3(0.13, 0.025, 0.28) * pow(1.0 - facing, 3.0);
  float seam = abs(vPlace.y - ${SEAM.toFixed(3)});
  color *= mix(0.12, 1.0, smoothstep(0.004, 0.014, seam));
  gl_FragColor = vec4(color, 1.0);
}`;

/** perfil de la bola: las dos mitades del molde dejan un surco con labio y un cuello donde entra el palito. */
function createProfile(): THREE.Vector2[] {
  const seamAngle = Math.asin(SEAM / RADIUS);
  const angles = Array.from({ length: 41 }, (_, index) => -Math.PI / 2 + (index / 40) * Math.PI);
  for (const offset of [-0.08, -0.045, -0.02, 0, 0.02, 0.045, 0.08]) angles.push(seamAngle + offset);
  const ball = angles.sort((a, b) => a - b).filter((angle) => Math.cos(angle) * RADIUS > 0.05 || angle > 0).map((angle) => {
    const distance = Math.abs(angle - seamAngle);
    const relief = distance < 0.03 ? -0.012 * (1 - distance / 0.03) : 0.005 * Math.max(0, 1 - Math.abs(distance - 0.045) / 0.035);
    return new THREE.Vector2(Math.max(0, Math.cos(angle)) * (RADIUS + relief), Math.sin(angle) * (RADIUS + relief));
  });
  return [new THREE.Vector2(0, -0.315), new THREE.Vector2(0.034, -0.315), new THREE.Vector2(0.043, -0.302), ...ball];
}

/** bola de brillantina violeta del videoclip, inclinada para que se vean la costura y el palito. */
export function createGlitterLollipop(): THREE.Object3D[] {
  const candy = new THREE.Mesh(
    new THREE.LatheGeometry(createProfile(), 40),
    new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT }),
  );
  const paper = new THREE.MeshStandardMaterial({ color: 0xf1ecfa, roughness: 0.55, emissive: 0xd8cdf0, emissiveIntensity: 0.35 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 14), paper);
  stick.position.y = -0.53;
  const lollipop = new THREE.Group().add(candy, stick);
  lollipop.rotation.set(-0.45, 0, 0.5);
  lollipop.position.set(-0.1, 0.16, 0);
  return [lollipop];
}
