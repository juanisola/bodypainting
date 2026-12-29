import * as THREE from 'three';
import { CAMERA, MENU_FRAME } from '../config/gameConfig';
import { damp, lerp, smoothstep } from '../core/math';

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
  /** en la pelea final con el telefono parado se aleja: la jefa ataca desde mas lejos de lo que se veria. */
  isDuel = false;
  private duel = 0;
  /** hay personas a las que las sacudidas les molestan: se pueden apagar. */
  shakeEnabled = true;

  constructor(private readonly isTouch: boolean) {}

  /** ajusta la distancia para ver lo mismo en pantallas anchas y verticales. */
  resize(width: number, height: number): void {
    const aspect = width / height;
    const tangent = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2);
    this.distance = Math.max(CAMERA.viewHeight[this.isTouch ? 'touch' : 'desktop'], CAMERA.minViewWidth / aspect) / (2 * tangent);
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

  /** close en uno encuadra al personaje de cerca, como en la portada. */
  update(x: number, y: number, facing: number, close: number, delta: number, time: number): void {
    const shape = this.camera.aspect < 1 ? 'tall' : 'wide';
    this.look = damp(this.look, facing * CAMERA.lookAhead[shape], 2.6, delta);
    this.focus.x = damp(this.focus.x, x, 9, delta);
    this.focus.y = damp(this.focus.y, y, 5, delta);
    this.closeness = damp(this.closeness, close, 3.2, delta);
    this.bust = damp(this.bust, Number(this.closeUp && close > 0), 3.4, delta);
    this.shake = damp(this.shake, 0, 7, delta);
    this.duel = damp(this.duel, Number(this.isDuel && shape === 'tall'), 1.8, delta);
    const distance = this.distance * lerp(1, CAMERA.duelZoom, this.duel);
    const amount = smoothstep(0, 1, this.closeness);
    const isPortrait = shape === 'tall';
    const frame = MENU_FRAME[shape];
    // en la portada se corre el encuadre para dejar lugar al texto.
    const closeX = this.offCenter ? lerp(frame.shift, isPortrait ? 0 : -0.2, this.bust) : 0;
    const closeY = lerp(frame.height, isPortrait ? 1.2 : 1.58, this.bust);
    // el borde izquierdo del departamento es una pared: mostrar mas alla romperia la escena.
    const leftmost = CAMERA.minX + distance * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2) * this.camera.aspect;
    const target = Math.max(this.focus.x + lerp(this.look, closeX, amount), lerp(leftmost, this.focus.x + closeX, amount));
    const centerX = target + Math.sin(time * 61) * this.shake * 0.35;
    const centerY = this.focus.y + lerp(CAMERA.heightOffset[shape], closeY, amount) + Math.cos(time * 73) * this.shake * 0.35;
    const closeDistance = lerp(frame.distance, isPortrait ? 3 : 1.2, this.bust);
    const tilt = lerp(CAMERA.tilt, lerp(0.12, 0.02, this.bust), amount);
    this.camera.position.set(centerX, centerY + tilt, lerp(distance, closeDistance, amount));
    this.camera.lookAt(centerX, centerY, 0);
  }
}
