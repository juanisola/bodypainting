import { formatTime } from '../core/preferences';
import { requireElement } from './dom';

export type ScreenName = 'title' | 'controls' | 'pause' | 'victory' | 'gameOver';
export type ScreenAction = 'start' | 'begin' | 'resume' | 'practice' | 'retry' | 'menu';

/** datos que las pantallas de cierre cuentan sobre la partida. */
export interface ScreenReport {
  readonly playTime: number;
  readonly isRecord: boolean;
  readonly lostToShadow: boolean;
}

/** muestra una pantalla por vez y conecta sus botones. */
export class Screens {
  private readonly screens: Readonly<Record<ScreenName, HTMLElement>> = {
    title: requireElement('screen-title'),
    controls: requireElement('screen-controls'),
    pause: requireElement('screen-pause'),
    victory: requireElement('screen-victory'),
    gameOver: requireElement('screen-game-over'),
  };
  private readonly victoryText = requireElement('victory-text');
  private readonly defeatTitle = requireElement('defeat-title');
  private readonly defeatText = requireElement('defeat-text');

  constructor(actions: Readonly<Record<ScreenAction, () => void>>) {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
      button.addEventListener('click', () => {
        // sin quitar el foco, la barra espaciadora volveria a presionar el boton.
        button.blur();
        actions[button.dataset.action as ScreenAction]();
      });
    }
    window.addEventListener('keydown', (event) => this.onEnter(event));
  }

  /** enter sirve aunque un clic afuera haya quitado el foco del boton. */
  private onEnter(event: KeyboardEvent): void {
    if (event.code !== 'Enter') return;
    // sostener la tecla pasaria de largo por la pantalla siguiente.
    if (event.repeat) event.preventDefault();
    else if (event.target === document.body) document.querySelector<HTMLElement>('main:not([inert]) .screen:not([hidden]) :is(.is-current, .button)')?.click();
  }

  /** muestra teclas o botones segun con que se juega. */
  setTouch(isTouch: boolean): void {
    this.screens.controls.classList.toggle('is-touch', isTouch);
  }

  show(name: ScreenName | null, report: ScreenReport): void {
    for (const [key, element] of Object.entries(this.screens)) element.hidden = key !== name;
    if (name === 'victory') this.describeVictory(report);
    if (name === 'gameOver') this.describeDefeat(report);
    if (name) this.screens[name].querySelector<HTMLButtonElement>('[data-focus], .button')?.focus({ preventScroll: true });
  }

  private describeVictory({ playTime, isRecord }: ScreenReport): void {
    this.victoryText.textContent = `Venciste a la sombra y llegaste al ascensor en ${formatTime(playTime)}.${isRecord ? ' Es tu mejor marca.' : ''}`;
  }

  private describeDefeat({ lostToShadow }: ScreenReport): void {
    this.defeatTitle.textContent = lostToShadow ? 'Te venció la sombra' : 'Te alcanzó la tormenta';
    this.defeatText.textContent = lostToShadow
      ? 'Cada ataque se anuncia antes: salta las medias lunas y pégale mientras se recupera.'
      : 'Espera el aviso naranja antes de cruzar cada rayo.';
  }
}
