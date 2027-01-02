import { CharacterModel } from '../character/CharacterModel';
import type { CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { CAMERA, MENU_FRAME } from '../config/gameConfig';
import { clamp, damp } from '../core/math';
import { menuShape } from '../core/viewport';
import { requireElement } from '../ui/dom';
import { MenuTitle } from './MenuTitle';
import { MenuVeil } from './MenuVeil';

const FRONT_YAW = -0.1;
/** distancia del titulo detras del personaje: lo tapa un poco sin atravesarlo. */
const TITLE_DEPTH = 0.62;
const TURN_PER_PIXEL = 0.009;
const TRANSFORM_POSE_TIME = 1.1;

/** personaje de primer plano del menu: se puede girar con el dedo o el mouse y cambia de forma. */
export class MenuStage {
  readonly model: CharacterModel;
  readonly title = new MenuTitle();
  readonly veil: MenuVeil;
  isPainted = false;
  private readonly motion = createMotion();
  private readonly slot = requireElement('menu-title-slot');
  private readonly column = this.slot.closest<HTMLElement>('.menu-column')!;
  private originX = 0;
  private originY = 0;
  private yaw = FRONT_YAW;
  private targetYaw = FRONT_YAW;
  private poseTimer = 0;
  private dragX: number | null = null;

  constructor(assets: CharacterAssets, private readonly surface: HTMLElement) {
    this.model = new CharacterModel(assets);
    this.veil = new MenuVeil(this.model.group);
    this.motion.presenting = true;
    // la columna recien tiene medidas cuando la pantalla del menu se muestra.
    const watcher = new ResizeObserver(() => this.layout());
    watcher.observe(this.column);
    watcher.observe(this.slot);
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

  /** el titulo vive en la escena pero su lugar lo reserva la hoja de estilos: se pasa de pixeles a metros. */
  layout(): void {
    const { clientWidth, clientHeight } = this.surface;
    const slot = this.slot.getBoundingClientRect();
    // sin columna a la vista tampoco va su sombra.
    if (slot.width === 0) return this.veil.setPanel(null, clientWidth, clientHeight);
    const shape = menuShape(clientWidth, clientHeight);
    const { distance, height, shift } = MENU_FRAME[shape];
    const metersPerPixel = (2 * (distance + TITLE_DEPTH) * Math.tan((CAMERA.fov * Math.PI) / 360)) / clientHeight;
    const left = this.originX + shift + (slot.left - clientWidth / 2) * metersPerPixel;
    const top = this.originY + height + (clientHeight / 2 - slot.top) * metersPerPixel;
    this.title.place(left, top, -TITLE_DEPTH, slot.width * metersPerPixel);
    this.veil.setPanel(shape === 'wide' ? this.column.getBoundingClientRect() : null, clientWidth, clientHeight);
  }

  setPainted(painted: boolean): void {
    if (painted === this.isPainted) return;
    this.isPainted = painted;
    this.pose();
  }

  /** gesto corto con el que muestra lo que acaba de ponerse. */
  pose(): void {
    this.poseTimer = TRANSFORM_POSE_TIME;
  }

  update(delta: number, time: number, isTitled: boolean): void {
    this.veil.update(delta);
    this.title.update(delta, time, this.isPainted, isTitled);
    this.poseTimer = Math.max(0, this.poseTimer - delta);
    this.motion.transforming = this.poseTimer > 0;
    this.yaw = damp(this.yaw, this.targetYaw, 9, delta);
    this.model.group.rotation.y = this.yaw;
    this.model.update(this.motion, this.isPainted, clamp(delta, 0, 0.05), time);
  }
}
