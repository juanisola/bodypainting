import type { OutfitId } from '../character/outfits';
import { formatTime, readRecord } from '../core/preferences';
import { readScore } from '../core/score';
import { currentMode } from '../level/difficulty';
import type { LevelId } from '../level/levelData';
import { requireElement } from './dom';
import { OutfitPicker } from './OutfitPicker';
import { createBadge, fillBadge } from './ScoreBadge';
import { inMode } from './Screens';

/** lo que se puede ver puesto en el menu: un vestuario o la pintura que lo cubre. */
export type MenuForm = OutfitId | 'paint';

export interface MenuActions {
  readonly play: (level: LevelId) => void;
  readonly selectForm: (form: MenuForm) => void;
  readonly setCloseUp: (close: boolean) => void;
}

type PanelName = 'main' | 'look' | 'levels';

const NEXT_KEYS: ReadonlySet<string> = new Set(['ArrowDown', 'KeyS']);
const PREVIOUS_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'KeyW']);

/** lista del menu principal y sus paneles; se maneja igual con teclado, mouse y dedo. */
export class MainMenu {
  private readonly root = requireElement('screen-title');
  private readonly record = requireElement('menu-record');
  private readonly hint = requireElement('menu-hint');
  private readonly view = requireElement<HTMLButtonElement>('menu-view');
  private readonly items = [...this.root.querySelectorAll<HTMLButtonElement>('.menu-item')];
  private readonly panels = [...this.root.querySelectorAll<HTMLElement>('[data-panel]')];
  private readonly badges = new Map<LevelId, HTMLElement>();
  private panel: PanelName = 'main';
  private level: LevelId = 'azoteas';

  constructor(private readonly actions: MenuActions, outfit: OutfitId) {
    this.bindSelection();
    this.bindPanels();
    this.bindForms(outfit);
    this.bindLevels();
    this.view.addEventListener('click', () => this.setCloseUp(this.view.getAttribute('aria-pressed') !== 'true'));
  }

  /** vuelve al estado inicial cada vez que se entra al menu. */
  refresh(): void {
    this.openPanel('main');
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
      // con un panel lateral abierto las flechas son de ese panel.
      if (this.root.hidden || this.root.closest('[inert]')) return;
      if (NEXT_KEYS.has(event.code)) this.move(1);
      else if (PREVIOUS_KEYS.has(event.code)) this.move(-1);
      else if (event.code === 'Escape' && this.panel !== 'main') this.goBack();
    });
  }

  private mark(current: HTMLElement): void {
    for (const item of this.items) item.classList.toggle('is-current', item === current);
    this.hint.textContent = current.dataset.hint ?? '';
    this.level = (current.dataset.level ?? 'azoteas') as LevelId;
    this.updateRecord();
  }

  /** la marca es la del nivel senalado, o la del principal fuera de esa lista; las notas son las del modo elegido. */
  updateRecord(): void {
    const mode = currentMode();
    const best = readRecord(this.level, mode);
    this.record.textContent = best === null ? `Sin marca${inMode(mode) || ' todavía'}` : formatTime(best) + inMode(mode);
    for (const [level, badge] of this.badges) fillBadge(badge, readScore(level, mode));
  }

  private bindLevels(): void {
    for (const item of this.root.querySelectorAll<HTMLButtonElement>('[data-level]')) {
      const level = item.dataset.level as LevelId;
      item.addEventListener('click', () => this.actions.play(level));
      const badge = createBadge();
      this.badges.set(level, badge);
      item.append(badge);
    }
  }

  private move(step: 1 | -1): void {
    const stops = [...this.currentPanel.querySelectorAll<HTMLElement>('.menu-item:not([hidden])')];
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

  /** el vestuario y la pintura se excluyen: queda marcado lo que lleva puesto. */
  private bindForms(outfit: OutfitId): void {
    const paint = requireElement('menu-paint');
    const select = (form: MenuForm): void => {
      paint.setAttribute('aria-pressed', String(form === 'paint'));
      picker.button.setAttribute('aria-pressed', String(form !== 'paint'));
      this.hint.textContent = (form === 'paint' ? paint : picker.button).dataset.hint ?? '';
      this.actions.selectForm(form);
    };
    const picker = new OutfitPicker(outfit, select);
    paint.addEventListener('click', () => select('paint'));
  }

  private setCloseUp(close: boolean): void {
    this.view.setAttribute('aria-pressed', String(close));
    this.view.querySelector('span')!.textContent = close ? 'De lejos' : 'De cerca';
    this.root.classList.toggle('is-close', close);
    this.actions.setCloseUp(close);
  }
}
