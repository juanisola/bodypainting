import { formatTime, readRecord } from '../core/preferences';
import { requireElement } from './dom';

export interface MenuActions {
  readonly selectForm: (painted: boolean) => void;
  readonly setCloseUp: (close: boolean) => void;
  readonly setSound: (enabled: boolean) => void;
  readonly setShake: (enabled: boolean) => void;
}

type PanelName = 'main' | 'look' | 'controls' | 'options';

const NEXT_KEYS: ReadonlySet<string> = new Set(['ArrowDown', 'KeyS']);
const PREVIOUS_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'KeyW']);

/** lista del menu principal y sus paneles; se maneja igual con teclado, mouse y dedo. */
export class MainMenu {
  private readonly root = requireElement('screen-title');
  private readonly record = requireElement('menu-record');
  private readonly hint = requireElement('menu-hint');
  private readonly view = requireElement<HTMLButtonElement>('menu-view');
  private readonly sound = requireElement<HTMLInputElement>('option-sound');
  private readonly items = [...this.root.querySelectorAll<HTMLButtonElement>('.menu-item')];
  private readonly panels = [...this.root.querySelectorAll<HTMLElement>('[data-panel]')];
  private panel: PanelName = 'main';

  constructor(private readonly actions: MenuActions) {
    this.bindSelection();
    this.bindPanels();
    this.bindForms();
    this.bindOptions();
    this.view.addEventListener('click', () => this.setCloseUp(this.view.getAttribute('aria-pressed') !== 'true'));
  }

  /** vuelve al estado inicial cada vez que se entra al menu. */
  refresh(): void {
    const best = readRecord();
    this.record.textContent = best === null ? 'Sin marca todavía' : formatTime(best);
    this.openPanel('main');
  }

  /** la tecla de silencio tambien debe verse reflejada aca. */
  showSound(enabled: boolean): void {
    this.sound.checked = enabled;
  }

  /** una sola opcion marcada por vez: la enfocada con el teclado o la que esta bajo el mouse. */
  private bindSelection(): void {
    for (const item of this.items) {
      item.addEventListener('focus', () => this.mark(item));
      item.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') item.focus({ preventScroll: true });
      });
    }
    window.addEventListener('keydown', (event) => {
      if (this.root.hidden) return;
      if (NEXT_KEYS.has(event.code)) this.move(1);
      else if (PREVIOUS_KEYS.has(event.code)) this.move(-1);
      else if (event.code === 'Escape' && this.panel !== 'main') this.goBack();
    });
  }

  private mark(current: HTMLElement): void {
    for (const item of this.items) item.classList.toggle('is-current', item === current);
    this.hint.textContent = current.dataset.hint ?? '';
  }

  private move(step: 1 | -1): void {
    const stops = [...this.currentPanel.querySelectorAll<HTMLElement>('.menu-item, label:not([hidden]) input')];
    const index = stops.indexOf(document.activeElement as HTMLElement);
    // sin nada enfocado se empieza por la primera opcion.
    stops[index < 0 ? 0 : (index + step + stops.length) % stops.length].focus({ preventScroll: true });
  }

  private get currentPanel(): HTMLElement {
    return this.panels.find((panel) => panel.dataset.panel === this.panel)!;
  }

  private bindPanels(): void {
    for (const opener of this.root.querySelectorAll<HTMLButtonElement>('[data-open]')) {
      opener.addEventListener('click', () => {
        const name = opener.dataset.open as PanelName;
        if (name === 'main') this.goBack();
        else this.openPanel(name);
      });
    }
  }

  /** al volver queda marcada la opcion por la que se habia entrado. */
  private goBack(): void {
    const origin = this.root.querySelector<HTMLElement>(`[data-open='${this.panel}']`);
    this.openPanel('main', origin);
  }

  private openPanel(name: PanelName, focus: HTMLElement | null = null): void {
    this.panel = name;
    for (const panel of this.panels) panel.hidden = panel.dataset.panel !== name;
    this.setCloseUp(false);
    const target = focus ?? this.currentPanel.querySelector<HTMLElement>('.menu-item')!;
    this.mark(target);
    target.focus({ preventScroll: true });
  }

  private bindForms(): void {
    const forms = [...this.root.querySelectorAll<HTMLButtonElement>('[data-form]')];
    for (const form of forms) {
      form.addEventListener('click', () => {
        for (const other of forms) other.setAttribute('aria-pressed', String(other === form));
        this.actions.selectForm(form.dataset.form === 'paint');
      });
    }
  }

  private bindOptions(): void {
    this.sound.addEventListener('change', () => this.actions.setSound(this.sound.checked));
    const shake = requireElement<HTMLInputElement>('option-shake');
    shake.addEventListener('change', () => this.actions.setShake(shake.checked));
    const full = requireElement<HTMLInputElement>('option-full');
    // en iphone no existe la pantalla completa para paginas: se oculta en lugar de fallar.
    full.closest('label')!.hidden = !document.fullscreenEnabled;
    full.addEventListener('change', () => {
      void (full.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { full.checked = false; });
    });
    document.addEventListener('fullscreenchange', () => { full.checked = document.fullscreenElement !== null; });
  }

  private setCloseUp(close: boolean): void {
    this.view.setAttribute('aria-pressed', String(close));
    this.view.firstElementChild!.textContent = close ? 'De lejos' : 'De cerca';
    this.root.classList.toggle('is-close', close);
    this.actions.setCloseUp(close);
  }
}
