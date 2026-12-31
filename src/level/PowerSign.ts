import * as THREE from 'three';
import { damp } from '../core/math';
import { createSolid, type Solid } from '../physics/collision';
import type { SignSpec } from './levelData';

/** avisa que se queda sin corriente antes de dejar de sostener. */
const FADE_TIME = 0.8;
/** si lo corta un tablero el aviso dura mas: hay que verlo, decidir y saltar. */
const CUT_TIME = 1.4;
const FACE = { height: 1.05, z: -1.35 } as const;
const DECK = { thickness: 0.16, depth: 2.7, front: 1.35 } as const;
const HOUSING = new THREE.MeshStandardMaterial({ color: 0x23253a, metalness: 0.8, roughness: 0.42 });

const createGlow = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial();

/** letras de tubo sobre fondo negro; el color de verdad lo pone el material segun la corriente. */
function paintText(text: string, width: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.height = 128;
  canvas.width = Math.round(128 * width / FACE.height);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#05050c';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#fff';
  context.lineJoin = 'round';
  context.lineWidth = 4;
  context.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  context.font = '66px Michroma, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 5;
  context.strokeText(text, canvas.width / 2, canvas.height / 2 + 4, canvas.width - 54);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** cartel de neon que despliega un piso de luz mientras tiene corriente. apagado queda solo la caja, al fondo. */
export class PowerSign {
  readonly group = new THREE.Group();
  readonly solid: Solid;
  isOn = false;
  /** segundos de corriente que quedan; infinito si nadie la corta. */
  private charge = 0;
  private notice = FADE_TIME;
  private spread = 0;
  private readonly tint: THREE.Color;
  private readonly face = createGlow();
  private readonly rim = createGlow();
  private readonly deck = new THREE.Group();
  private readonly ghost: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;

  constructor(readonly spec: SignSpec) {
    const { x, top, width, text, color } = spec;
    this.solid = createSolid(x, top, width, 0.4, true);
    this.tint = new THREE.Color(color);
    this.face.map = paintText(text, width);
    this.group.position.set(x + width / 2, top, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, FACE.height + 0.14, 0.3), HOUSING);
    housing.position.set(0, -FACE.height / 2 - 0.2, FACE.z - 0.17);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(width, FACE.height), this.face);
    front.position.set(0, -FACE.height / 2 - 0.2, FACE.z);
    this.group.add(housing, front, this.deck);
    for (const side of [-0.32, 0.32]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 30, 0.14), HOUSING);
      post.position.set(side * width, -15.6, FACE.z - 0.4);
      this.group.add(post);
    }
    this.buildDeck(width);
    // el contorno apagado muestra donde va a aparecer el piso.
    const outline = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, DECK.thickness, DECK.depth));
    this.ghost = new THREE.LineSegments(outline, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 }));
    this.ghost.position.set(0, -DECK.thickness / 2, DECK.front - DECK.depth / 2);
    this.group.add(this.ghost);
    this.reset();
  }

  /** la tapa se abre desde la caja hacia el frente: por eso el grupo nace en el fondo y se estira en profundidad. */
  private buildDeck(width: number): void {
    this.deck.position.z = DECK.front - DECK.depth;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, DECK.thickness, DECK.depth), new THREE.MeshStandardMaterial({
      color: 0x15121f, metalness: 0.6, roughness: 0.25, emissive: this.tint, emissiveIntensity: 0.09,
    }));
    plank.position.set(0, -DECK.thickness / 2, DECK.depth / 2);
    plank.receiveShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, 0.05), this.rim);
    strip.position.set(0, -0.05, DECK.depth);
    this.deck.add(plank, strip);
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, DECK.depth), this.rim);
      edge.position.set(side * width / 2, -0.03, DECK.depth / 2);
      this.deck.add(edge);
    }
  }

  reset(): void {
    this.isOn = false;
    this.charge = this.spread = 0;
    if (this.spec.startsOn) this.powerOn(Infinity);
    this.spread = Number(this.isOn);
    this.solid.active = this.isOn;
    this.present(0);
  }

  powerOn(seconds: number): void {
    this.isOn = true;
    this.charge = seconds;
    this.notice = FADE_TIME;
    this.solid.active = true;
  }

  /** la corriente se corta con aviso: hay tiempo de saltar. */
  cut(): void {
    if (!this.isOn) return;
    this.notice = CUT_TIME;
    this.charge = Math.min(this.charge, CUT_TIME);
  }

  /** en verdadero esta por apagarse. */
  get isFading(): boolean {
    return this.isOn && this.charge <= this.notice;
  }

  update(delta: number, time: number): void {
    if (this.isOn) this.charge -= delta;
    if (this.isOn && this.charge <= 0) this.isOn = this.solid.active = false;
    this.spread = damp(this.spread, Number(this.isOn), this.isOn ? 26 : 12, delta);
    this.present(time);
  }

  private present(time: number): void {
    const blink = this.isFading && Math.sin(time * 44) < 0 ? 0.25 : 1;
    this.face.color.copy(this.tint).multiplyScalar((0.09 + 1.5 * this.spread) * blink);
    this.rim.color.copy(this.tint).multiplyScalar(2.1 * blink);
    this.deck.visible = this.spread > 0.02;
    this.deck.scale.z = Math.max(0.02, this.spread);
    this.ghost.visible = this.spread < 0.5;
  }
}
