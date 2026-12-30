import { requireElement } from './dom';

export type DrawerName = 'settings' | 'guide' | 'install';

/** paneles laterales que se abren igual desde la portada y desde la pausa; hay uno abierto por vez. */
export class Drawers {
  private readonly background = document.querySelector('main')!;
  private readonly panels: ReadonlyMap<string, HTMLElement>;
  private current: HTMLElement | null = null;
  private opener: HTMLElement | null = null;

  constructor() {
    const names: readonly DrawerName[] = ['settings', 'guide', 'install'];
    this.panels = new Map(names.map((name) => [name, requireElement(`drawer-${name}`)]));
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-drawer]')) {
      button.addEventListener('click', () => this.open(button.dataset.drawer as DrawerName, button));
    }
    for (const panel of this.panels.values()) {
      panel.querySelector('[data-close]')!.addEventListener('click', () => this.close());
    }
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape' || !this.current) return;
      // la misma tecla quita la pausa: el panel la usa primero.
      event.stopImmediatePropagation();
      this.close();
    }, { capture: true });
  }

  isOpen(name: DrawerName): boolean {
    return this.current === this.panels.get(name);
  }

  close(): void {
    if (!this.current) return;
    this.current.hidden = true;
    this.current = null;
    this.background.inert = false;
    this.opener?.focus({ preventScroll: true });
  }

  private open(name: DrawerName, opener: HTMLElement): void {
    this.close();
    this.opener = opener;
    this.current = this.panels.get(name)!;
    this.current.hidden = false;
    // lo de atras sigue a la vista, pero ni el teclado ni un lector de pantalla deben entrar ahi.
    this.background.inert = true;
    this.current.querySelector<HTMLElement>('[data-close]')!.focus({ preventScroll: true });
  }
}
