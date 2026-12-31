import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** cartel de azotea; y es el centro y height su alto en metros. */
interface SignSpec {
  readonly text: string;
  readonly color: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly height: number;
  readonly wide?: boolean;
  /** remate chico y horizontal al pie, como la extension de un archivo. */
  readonly suffix?: string;
}

const PINK = '#ff4fb8';
const CYAN = '#3fe6ff';
const AMBER = '#ffa348';
const BLUE = '#4a7dff';
const VIOLET = '#a463ff';
const RED = '#ff4a4a';

const SIGNS: readonly SignSpec[] = [
  { text: 'RADIO', color: CYAN, x: 23.4, y: 3.6, z: -9, height: 5.4 },
  { text: 'EN VIVO', color: RED, x: 32.6, y: 4.9, z: -8, height: 1.5, wide: true },
  { text: '.MPEG', color: BLUE, x: 39.6, y: 5.6, z: -12, height: 6.4 },
  { text: 'PASARELLA', color: PINK, x: 45.6, y: 3.2, z: -8, height: 5 },
  { text: 'FACTS', suffix: '.MP3', color: AMBER, x: 51.6, y: 5.4, z: -11, height: 5.6 },
  { text: 'KILL BILL', color: CYAN, x: 56, y: 4.4, z: -9, height: 6 },
  { text: 'TEATRO', color: AMBER, x: 75.4, y: 4.4, z: -8, height: 5.6 },
  { text: 'ICONIC', color: PINK, x: 81.6, y: 7.6, z: -11, height: 6.6 },
  { text: 'ESTUDIO', color: VIOLET, x: 89.4, y: 9.4, z: -9, height: 6 },
  { text: 'CINE', color: RED, x: 97, y: 10.6, z: -12, height: 5 },
  { text: 'RADIO', color: BLUE, x: 104, y: 12.8, z: -9, height: 5.4 },
  { text: 'SONIDO', color: CYAN, x: 111.4, y: 13, z: -8, height: 1.5, wide: true },
  { text: 'TANGO', color: AMBER, x: 117.6, y: 12.6, z: -10, height: 5.4 },
  { text: 'HOTEL', color: VIOLET, x: 126.2, y: 13.4, z: -11, height: 5.8 },
  { text: 'DISCO', color: PINK, x: 133.4, y: 12.4, z: -8, height: 5.2 },
  { text: 'NOCHE', color: CYAN, x: 151, y: 13.6, z: -9, height: 5.4 },
];

const ATLAS = 2048;
const COLUMNS = 8;
const CELL_WIDTH = ATLAS / COLUMNS;
const CELL_HEIGHT = ATLAS / 2;
/** ancho del cartel respecto de su alto, igual al de la celda del atlas. */
const SIGN_RATIO = CELL_WIDTH / CELL_HEIGHT;
const GLOW_SCALE = 2.2;
/** alto que el remate le quita a las letras en columna. */
const SUFFIX_HEIGHT = 130;
const LETTER_SIZE = 112;
const SUFFIX_FONT = '76px sans-serif';

/** aclara el color sin llegar al blanco, para que el cartel conserve su tono con el bloom. */
const tubeCore = (color: string): string => `#${new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55).getHexString()}`;

function traceTube(context: CanvasRenderingContext2D, color: string, draw: () => void): void {
  context.shadowColor = color;
  context.strokeStyle = color;
  context.lineWidth = 11;
  context.shadowBlur = 34;
  draw();
  // el centro del tubo es casi blanco: asi se lee como gas encendido.
  context.strokeStyle = tubeCore(color);
  context.lineWidth = 3;
  context.shadowBlur = 6;
  draw();
}

function paintSign(context: CanvasRenderingContext2D, { text, color, wide, suffix }: SignSpec, index: number): void {
  const left = (index % COLUMNS) * CELL_WIDTH;
  const top = Math.floor(index / COLUMNS) * CELL_HEIGHT;
  // el espacio ocupa su lugar: separa las dos palabras de la columna.
  const letters = [...text];
  const reserved = suffix ? SUFFIX_HEIGHT : 0;
  const long = CELL_HEIGHT - 60 - reserved;
  context.save();
  context.beginPath();
  context.rect(left, top, CELL_WIDTH, CELL_HEIGHT);
  context.clip();
  context.translate(left + CELL_WIDTH / 2, top + CELL_HEIGHT / 2);
  traceTube(context, color, () => context.strokeRect(-CELL_WIDTH / 2 + 24, -CELL_HEIGHT / 2 + 24, CELL_WIDTH - 48, CELL_HEIGHT - 48));
  // los carteles apaisados se dibujan girados para compartir la misma celda.
  if (wide) context.rotate(Math.PI / 2);
  const step = long / letters.length;
  // las palabras largas achican la letra para no tocarse ni pisar el marco.
  context.font = `${Math.min(LETTER_SIZE, Math.round(step * 0.86))}px sans-serif`;
  letters.forEach((letter, order) => {
    const place = (order + 0.5) * step - long / 2 - reserved / 2;
    traceTube(context, color, () => context.strokeText(letter, wide ? place : 0, wide ? 0 : place));
  });
  if (suffix) {
    context.font = SUFFIX_FONT;
    traceTube(context, color, () => context.strokeText(suffix, 0, (long - reserved) / 2 + reserved / 2));
  }
  context.restore();
}

function createAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no hay contexto 2d para dibujar los carteles');
  context.fillStyle = '#04040a';
  context.fillRect(0, 0, ATLAS, ATLAS);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  SIGNS.forEach((sign, index) => paintSign(context, sign, index));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** kind elige que dibuja el sombreador: cero panel, uno halo, dos estructura. */
function tag(geometry: THREE.BufferGeometry, color: THREE.Color, kind: number, seed: number): THREE.BufferGeometry {
  const { count } = geometry.attributes.position;
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) data.set([color.r, color.g, color.b, kind + seed * 0.5], i * 4);
  geometry.setAttribute('tint', new THREE.BufferAttribute(data, 4));
  geometry.deleteAttribute('normal');
  return geometry;
}

function createPanel(sign: SignSpec, index: number): THREE.BufferGeometry {
  const panel = new THREE.PlaneGeometry(sign.height * (sign.wide ? 1 : SIGN_RATIO), sign.height);
  if (sign.wide) panel.scale(1 / SIGN_RATIO, 1, 1);
  const { uv } = panel.attributes;
  for (let i = 0; i < uv.count; i++) {
    const across = sign.wide ? uv.getY(i) : uv.getX(i);
    const along = sign.wide ? 1 - uv.getX(i) : uv.getY(i);
    uv.setXY(i, ((index % COLUMNS) + across) / COLUMNS, 1 - (Math.floor(index / COLUMNS) + 1 - along) / 2);
  }
  return panel.translate(sign.x, sign.y, sign.z);
}

function createSupport(sign: SignSpec): THREE.BufferGeometry {
  const width = sign.wide ? sign.height / SIGN_RATIO : sign.height * SIGN_RATIO;
  const back = new THREE.BoxGeometry(width + 0.12, sign.height + 0.12, 0.4).translate(sign.x, sign.y, sign.z - 0.24);
  const posts = [-0.3, 0.3].map((side) =>
    new THREE.BoxGeometry(0.16, 40, 0.16).translate(sign.x + side * width, sign.y - 20, sign.z - 0.4));
  return mergeGeometries([back, ...posts]);
}

const VERTEX = /* glsl */ `
attribute vec4 tint;
varying vec4 vTint;
varying vec2 vMap;
varying vec3 vWorld;
void main() {
  vTint = tint;
  vMap = uv;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

/** cada cartel titila poco y a su ritmo; uno defectuoso llama la atencion sin distraer del juego. */
const FLICKER = /* glsl */ `
float flicker(float seed, float time) {
  float hum = 0.94 + 0.06 * sin(time * 47.0 + seed * 90.0);
  float broken = step(0.8, seed) * step(0.72, fract(sin(floor(time * 13.0) + seed * 40.0) * 43758.5));
  return hum * (1.0 - broken * 0.7);
}`;

const PANEL_FRAGMENT = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uTime;
uniform float uPower;
varying vec4 vTint;
varying vec2 vMap;
varying vec3 vWorld;
${FLICKER}
void main() {
  vec3 color = vec3(0.012, 0.012, 0.026);
  if (vTint.a < 1.0) {
    vec3 tube = texture2D(uAtlas, vMap).rgb;
    color += tube * mix(0.05, 1.5, uPower) * flicker(vTint.a * 2.0, uTime);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

const GLOW_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying vec4 vTint;
varying vec2 vMap;
varying vec3 vWorld;
${FLICKER}
void main() {
  float reach = max(0.0, 1.0 - length(vMap - 0.5) * 2.0);
  gl_FragColor = vec4(vTint.rgb * reach * reach * 0.2 * uPower * flicker((vTint.a - 1.0) * 2.0, uTime), 1.0);
}`;

/** carteles luminosos detras de las azoteas: dan color al aire y al piso mojado. */
export class NeonSigns {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly power = { value: 1 };

  constructor() {
    const solids: THREE.BufferGeometry[] = [];
    const glows: THREE.BufferGeometry[] = [];
    SIGNS.forEach((sign, index) => {
      const color = new THREE.Color(sign.color);
      const seed = (index * 0.618) % 1;
      solids.push(tag(createPanel(sign, index), color, 0, seed), tag(createSupport(sign), color, 2, seed));
      const size = sign.height * GLOW_SCALE * (sign.wide ? 1.6 : 1);
      glows.push(tag(new THREE.PlaneGeometry(size, size).translate(sign.x, sign.y, sign.z + 0.3), color, 1, seed));
    });
    const uniforms = { uTime: this.time, uPower: this.power };
    const panels = new THREE.Mesh(mergeGeometries(solids), new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: PANEL_FRAGMENT, uniforms: { ...uniforms, uAtlas: { value: createAtlas() } },
    }));
    const halo = new THREE.Mesh(mergeGeometries(glows), new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: GLOW_FRAGMENT, uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.group.add(panels, halo);
  }

  update(time: number, power: number): void {
    this.power.value = power;
    this.time.value = time;
  }
}
