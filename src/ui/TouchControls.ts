import type { Action, Input } from '../core/Input';
import { clamp } from '../core/math';
import { requireElement } from './dom';

const STICK_TRAVEL = 44;
const DEAD_ZONE = 0.22;

/** joystick virtual y botones; aparecen solo si la pantalla es tactil. */
export class TouchControls {
  isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  private readonly root = requireElement('touch');
  private readonly stick = requireElement('stick');
  private readonly knob = requireElement('stick-knob');
  private stickPointer: number | null = null;
  private stickOriginX = 0;
  private visible = false;

  constructor(private readonly input: Input) {
    this.bindStick();
    for (const button of this.root.querySelectorAll<HTMLElement>('[data-touch]')) this.bindButton(button);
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
    if (!visible) this.releaseStick();
  }

  private bindStick(): void {
    const zone = requireElement('stick-zone');
    zone.addEventListener('pointerdown', (event) => {
      if (this.stickPointer !== null) return;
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
    const offset = clamp((clientX - this.stickOriginX) / STICK_TRAVEL, -1, 1);
    this.knob.style.transform = `translateX(${offset * STICK_TRAVEL}px)`;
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
      this.input.press(action);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      button.addEventListener(type, () => {
        button.classList.remove('is-pressed');
        this.input.release(action);
      });
    }
  }
}
