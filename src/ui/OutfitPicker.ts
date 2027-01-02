import { OUTFITS, type OutfitId } from '../character/outfits';
import { requireElement } from './dom';

interface OutfitLabel {
  readonly name: string;
  readonly hint: string;
  readonly icon: string;
}

const LABELS: Readonly<Record<OutfitId, OutfitLabel>> = {
  stage: { name: 'Masterpiece', hint: 'Ondas y rayo desde los parlantes', icon: '#icon-shoot' },
  gala: { name: 'El tiempo', hint: 'Piedras, plumas y una nota de glitter', icon: '#icon-gem' },
};

const STEP_KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** un solo lugar de la lista para todos los vestuarios: muestra uno y se pasa al siguiente sin salir de ahi. */
export class OutfitPicker {
  readonly button = requireElement<HTMLButtonElement>('menu-outfit');
  private readonly name = this.button.querySelector('span')!;
  private readonly icon = this.button.querySelector('use')!;

  constructor(private outfit: OutfitId, private readonly onPick: (outfit: OutfitId) => void) {
    this.show(outfit);
    this.button.addEventListener('click', (event) => {
      const arrow = (event.target as Element).closest<HTMLElement>('[data-step]');
      // con la pintura puesta, el primer toque vuelve al vestuario que se lee en vez de saltearlo.
      if (arrow) this.step(Number(arrow.dataset.step));
      else this.step(this.button.getAttribute('aria-pressed') === 'true' ? 1 : 0);
    });
    this.button.addEventListener('keydown', (event) => {
      const step = STEP_KEYS[event.code];
      if (step) this.step(step);
    });
  }

  private step(step: number): void {
    const index = OUTFITS.indexOf(this.outfit) + step;
    this.outfit = OUTFITS[(index + OUTFITS.length) % OUTFITS.length];
    this.show(this.outfit);
    this.onPick(this.outfit);
  }

  private show(outfit: OutfitId): void {
    const { name, hint, icon } = LABELS[outfit];
    this.name.textContent = name;
    this.icon.setAttribute('href', icon);
    this.button.dataset.hint = hint;
    this.button.setAttribute('aria-label', `Vestuario: ${name}`);
  }
}
