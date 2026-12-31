import type { Action, Input } from '../core/Input';
import { clamp } from '../core/math';
import { requireElement } from './dom';

/** el centro sigue al dedo a esta distancia: para darse vuelta alcanza con volver un poco, sin cruzar todo el aro. */
const STICK_TRAVEL = 22;
/** la perilla se mueve menos que el dedo para no salirse del aro. */
const KNOB_TRAVEL = 30;
const DEAD_ZONE = 0.3;

/** joystick virtual y botones; aparecen solo si la pantalla es tactil. */
export class TouchControls {
  isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  private readonly root = requireElement('touch');
  private readonly stick = requireElement('stick');
  private readonly knob = requireElement('stick-knob');
  private readonly zone = requireElement('stick-zone');
  private readonly buttons = [...this.root.querySelectorAll<HTMLElement>('[data-touch]')];
  private stickPointer: number | null = null;
  private stickOriginX = 0;
  private visible = false;

  constructor(private readonly input: Input) {
    this.bindStick();
    for (const button of this.buttons) this.bindButton(button);
    // ios a veces no avisa que el dedo se levanto: la lista de toques activos dice la verdad.
    for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) {
      window.addEventListener(type, ({ touches }) => this.releaseMissing(touches), { capture: true, passive: true });
    }
    this.root.addEventListener('pointerdown', () => { input.isTouch = true; }, { capture: true });
    // cubre portatiles hibridos: el primer toque real activa los controles.
    window.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || this.isTouchDevice) return;
      this.isTouchDevice = true;
      this.setVisible(this.visible);
    });
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.hidden = !(visible && this.isTouchDevice);
    if (!visible) this.releaseMissing([]);
  }

  /** suelta los controles que ya no tienen un dedo encima. */
  private releaseMissing(touches: ArrayLike<Touch>): void {
    const targets = Array.from(touches, ({ target }) => target as Node);
    const isTouched = (control: HTMLElement): boolean => targets.some((target) => control.contains(target));
    if (!isTouched(this.zone)) this.releaseStick();
    for (const button of this.buttons) if (!isTouched(button)) this.releaseButton(button);
  }

  private bindStick(): void {
    const { zone } = this;
    zone.addEventListener('pointerdown', (event) => {
      // el ultimo dedo manda: si el anterior quedo colgado, el control vuelve a responder.
      this.stickPointer = event.pointerId;
      zone.setPointerCapture(event.pointerId);
      const bounds = this.stick.getBoundingClientRect();
      this.stickOriginX = bounds.left + bounds.width / 2;
      this.moveStick(event.clientX);
    });
    zone.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.stickPointer) this.moveStick(event.clientX);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      zone.addEventListener(type, (event) => {
        if (event.pointerId === this.stickPointer) this.releaseStick();
      });
    }
  }

  private moveStick(clientX: number): void {
    this.stickOriginX = clamp(this.stickOriginX, clientX - STICK_TRAVEL, clientX + STICK_TRAVEL);
    const offset = (clientX - this.stickOriginX) / STICK_TRAVEL;
    this.knob.style.transform = `translateX(${offset * KNOB_TRAVEL}px)`;
    // pasado el umbral se corre a fondo: en un plataformero la media marcha molesta.
    this.input.setStickAxis(Math.abs(offset) < DEAD_ZONE ? 0 : Math.sign(offset));
  }

  private releaseStick(): void {
    this.stickPointer = null;
    this.knob.style.transform = '';
    this.input.setStickAxis(0);
  }

  private bindButton(button: HTMLElement): void {
    const action = button.dataset.touch as Action;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-pressed');
      // si se perdio el aviso de que el dedo anterior se levanto, este toque igual cuenta como nuevo.
      this.input.release(action);
      this.input.press(action);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      button.addEventListener(type, () => this.releaseButton(button));
    }
  }

  private releaseButton(button: HTMLElement): void {
    button.classList.remove('is-pressed');
    this.input.release(button.dataset.touch as Action);
  }
}
