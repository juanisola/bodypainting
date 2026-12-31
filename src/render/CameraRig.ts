import * as THREE from 'three';
import { CAMERA, CLOSE_FRAME, MENU_FRAME } from '../config/gameConfig';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { menuShape } from '../core/viewport';
import { CAMERA_DEFAULTS, type CameraSettings } from '../core/settings';

/** lo que ocupa el personaje, del piso al rodete y hasta la punta de la mano, con algo de aire. */
const SUBJECT = { below: 0.3, above: 2.2, side: 0.95 } as const;

/** camara lateral con anticipacion, sacudida y acercamiento para los menus. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 220);
  private readonly focus = new THREE.Vector2();
  private distance = 16;
  private look = 0;
  private shake = 0;
  private closeness = 1;
  private bust = 0;
  /** en verdadero acerca el menu a la cara. */
  closeUp = false;
  /** en la portada el personaje va a un costado para dejarle la pared al titulo. */
  offCenter = false;
  private side = 1;
  private menuFrame: (typeof MENU_FRAME)[keyof typeof MENU_FRAME] = MENU_FRAME.wide;
  /** donde esta la jefa durante la pelea; con el telefono parado se aleja y las encuadra a las dos. */
  rivalX: number | null = null;
  private duel = 0;
  /** preferencias de la persona sobre el encuadre recomendado. */
  settings: CameraSettings = CAMERA_DEFAULTS;
  /** hay personas a las que las sacudidas les molestan: se pueden apagar. */
  shakeEnabled = true;

  /** centro y medio tamano de lo que se ve, a la altura del personaje. */
  private readonly view = { x: 0, y: 0, halfWidth: 1, halfHeight: 1 };

  constructor(private readonly isTouch: boolean) {}

  /** ajusta la distancia para ver lo mismo en pantallas anchas y verticales. */
  resize(width: number, height: number): void {
    const aspect = width / height;
    const tangent = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2);
    this.distance = Math.max(CAMERA.viewHeight[this.isTouch ? 'touch' : 'desktop'], CAMERA.minViewWidth / aspect) / (2 * tangent);
    this.menuFrame = MENU_FRAME[menuShape(width, height)];
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snapTo(x: number, y: number): void {
    this.focus.set(x, y);
    this.look = 0;
  }

  addShake(amount: number): void {
    if (this.shakeEnabled) this.shake = Math.min(0.5, this.shake + amount);
  }

  get x(): number {
    return this.focus.x;
  }

  get y(): number {
    return this.focus.y;
  }

  /** indica si un punto se ve en pantalla, a mas de margin metros del borde. */
  sees(x: number, y: number, margin: number): boolean {
    const { view } = this;
    return Math.abs(x - view.x) < view.halfWidth - margin && Math.abs(y - view.y) < view.halfHeight - margin;
  }

  /** close en uno encuadra al personaje de cerca, como en la portada. */
  update(x: number, y: number, facing: number, close: number, delta: number, time: number): void {
    const shape = this.camera.aspect < 1 ? 'tall' : 'wide';
    this.focus.x = damp(this.focus.x, x, 9 * this.settings.follow, delta);
    this.focus.y = damp(this.focus.y, y, 5 * this.settings.follow, delta);
    this.closeness = damp(this.closeness, close, 3.2, delta);
    this.bust = damp(this.bust, Number(this.closeUp && close > 0), 3.4, delta);
    this.side = damp(this.side, Number(this.offCenter), 3.2, delta);
    this.shake = damp(this.shake, 0, 7, delta);
    this.duel = damp(this.duel, Number(this.rivalX !== null && shape === 'tall'), 1.8, delta);
    const distance = this.distance * this.settings.distance * lerp(1, CAMERA.duelZoom, this.duel);
    const amount = smoothstep(0, 1, this.closeness);
    const isPortrait = shape === 'tall';
    const frame = CLOSE_FRAME[shape];
    const frameHeight = lerp(frame.height, this.menuFrame.height, this.side);
    const frameDistance = lerp(frame.distance, this.menuFrame.distance, this.side);
    // en la portada se corre el encuadre para dejar lugar al texto.
    const closeX = lerp(this.menuFrame.shift, isPortrait ? 0 : -0.2, this.bust) * this.side;
    const closeY = lerp(frameHeight, isPortrait ? 1.2 : 1.58, this.bust);
    // el borde izquierdo del departamento es una pared: mostrar mas alla romperia la escena.
    const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2);
    const halfWidth = halfHeight * this.camera.aspect;
    const leftmost = CAMERA.minX + halfWidth;
    // con cualquier ajuste y en cualquier caida el personaje queda entero dentro de la pantalla.
    const slack = Math.max(0, halfWidth - SUBJECT.side);
    // adelantarse hacia donde mira escondia a la jefa cuando quedaba de espaldas.
    const ahead = lerp(facing * CAMERA.lookAhead[shape] * this.settings.lead, clamp(((this.rivalX ?? x) - x) / 2, -slack, slack), this.duel);
    this.look = damp(this.look, ahead, lerp(2.6, 4, this.duel), delta);
    const followX = clamp(this.focus.x + this.look, x - slack, x + slack);
    const followY = clamp(this.focus.y + CAMERA.heightOffset[shape] + this.settings.height, y + SUBJECT.above - halfHeight, y + halfHeight - SUBJECT.below);
    const target = Math.max(lerp(followX, this.focus.x + closeX, amount), lerp(leftmost, this.focus.x + closeX, amount));
    const centerX = target + Math.sin(time * 61) * this.shake * 0.35;
    const centerY = lerp(followY, this.focus.y + closeY, amount) + Math.cos(time * 73) * this.shake * 0.35;
    const closeDistance = lerp(frameDistance, isPortrait ? 3 : 1.2, this.bust);
    const tilt = lerp(CAMERA.tilt, lerp(0.12, 0.02, this.bust), amount);
    this.camera.position.set(centerX, centerY + tilt, lerp(distance, closeDistance, amount));
    this.camera.lookAt(centerX, centerY, 0);
    this.view.x = centerX;
    this.view.y = centerY;
    this.view.halfHeight = this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2);
    this.view.halfWidth = this.view.halfHeight * this.camera.aspect;
  }
}
