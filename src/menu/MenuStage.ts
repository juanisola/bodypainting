import { CharacterModel } from '../character/CharacterModel';
import type { CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { CAMERA, MENU_FRAME } from '../config/gameConfig';
import { clamp, damp } from '../core/math';
import { MenuTitle } from './MenuTitle';
import { MenuVeil } from './MenuVeil';

const FRONT_YAW = -0.1;
/** distancia del titulo detras del personaje: lo tapa un poco sin atravesarlo. */
const TITLE_DEPTH = 0.62;
/** pixeles de alto de un telefono acostado. */
const SHORT_SCREEN = 520;
const TURN_PER_PIXEL = 0.009;
const TRANSFORM_POSE_TIME = 1.1;

/** personaje de primer plano del menu: se puede girar con el dedo o el mouse y cambia de forma. */
export class MenuStage {
  readonly model: CharacterModel;
  readonly title = new MenuTitle();
  readonly veil: MenuVeil;
  isPainted = false;
  private readonly motion = createMotion();
  private aspect = 1;
  private titleScale = 1;
  private originX = 0;
  private originY = 0;
  private yaw = FRONT_YAW;
  private targetYaw = FRONT_YAW;
  private poseTimer = 0;
  private dragX: number | null = null;

  constructor(assets: CharacterAssets, surface: HTMLElement) {
    this.model = new CharacterModel(assets);
    this.veil = new MenuVeil(this.model.group);
    surface.addEventListener('pointerdown', (event) => { this.dragX = event.clientX; });
    window.addEventListener('pointerup', () => { this.dragX = null; });
    window.addEventListener('pointercancel', () => { this.dragX = null; });
    window.addEventListener('pointermove', (event) => {
      if (this.dragX === null) return;
      this.targetYaw += (event.clientX - this.dragX) * TURN_PER_PIXEL;
      this.dragX = event.clientX;
    });
  }

  /** al salir del menu deja de dibujarse: durante la partida no cuesta nada. */
  setVisible(visible: boolean, x: number, y: number): void {
    this.model.group.visible = visible;
    this.model.group.position.set(x, y, 0);
    this.targetYaw = FRONT_YAW;
    this.title.reset(visible);
    this.veil.reset(visible);
    this.originX = x;
    this.originY = y;
    this.layout();
  }

  /** en pantallas bajas el titulo cede lugar a la lista. */
  resize(width: number, height: number): void {
    this.aspect = width / height;
    this.titleScale = height < SHORT_SCREEN ? 0.8 : 1;
    this.layout();
  }

  /** calcula cuanta pared se ve a esa profundidad y apoya el titulo contra el margen. */
  private layout(): void {
    const isTall = this.aspect < 1;
    const { distance, height, shift } = isTall ? MENU_FRAME.tall : MENU_FRAME.wide;
    const viewHeight = 2 * (distance + TITLE_DEPTH) * Math.tan((CAMERA.fov * Math.PI) / 360);
    const viewWidth = viewHeight * this.aspect;
    const width = isTall ? viewWidth * 0.92 : Math.min(viewWidth * 0.635, viewHeight * 1.14);
    const left = this.originX + shift - viewWidth * (isTall ? 0.46 : 0.455);
    this.title.place(left, this.originY + height + viewHeight * (isTall ? 0.42 : 0.455), -TITLE_DEPTH, width * this.titleScale, isTall);
  }

  setPainted(painted: boolean): void {
    if (painted === this.isPainted) return;
    this.isPainted = painted;
    this.poseTimer = TRANSFORM_POSE_TIME;
  }

  /** de cerca el titulo se borra: a esa distancia solo se verian trozos de letras. */
  update(delta: number, time: number, closeUp: boolean): void {
    this.veil.update(delta);
    this.title.update(delta, time, this.isPainted, !closeUp);
    this.poseTimer = Math.max(0, this.poseTimer - delta);
    this.motion.transforming = this.poseTimer > 0;
    this.yaw = damp(this.yaw, this.targetYaw, 9, delta);
    this.model.group.rotation.y = this.yaw;
    this.model.update(this.motion, this.isPainted, clamp(delta, 0, 0.05), time);
  }
}
