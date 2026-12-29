import { readFlag, saveFlag } from '../core/preferences';
import { requireElement } from './dom';

const SEEN_KEY = 'emilia-controles-vistos';

/** cartel con los controles la primera vez que se juega; se va solo y no frena la partida. */
export class ControlsHint {
  private readonly root = requireElement('controls-hint');

  constructor() {
    // la duracion vive en la hoja de estilos: al terminar la animacion se retira.
    this.root.addEventListener('animationend', () => this.hide());
    this.root.addEventListener('pointerdown', () => this.hide());
  }

  /** muestra teclas o gestos segun el equipo, una sola vez por dispositivo. */
  showOnce(isTouch: boolean): void {
    if (readFlag(SEEN_KEY)) return;
    saveFlag(SEEN_KEY);
    for (const list of this.root.querySelectorAll<HTMLElement>('[data-device]')) {
      list.hidden = (list.dataset.device === 'touch') !== isTouch;
    }
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }
}
