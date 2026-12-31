import type { Boss } from '../boss/Boss';
import type { Outcome } from '../core/score';
import { formatTime } from '../core/preferences';
import type { LevelSpec } from '../level/levelData';
import { nextLevel } from '../level/levels';
import { MODES, type ModeId } from '../level/modes';
import { requireElement } from './dom';
import { fillOutcome } from './ScoreBadge';

export type ScreenName = 'title' | 'controls' | 'pause' | 'victory' | 'gameOver';
export type ScreenAction = 'start' | 'begin' | 'resume' | 'practice' | 'retry' | 'next' | 'menu';

/** datos que las pantallas de cierre cuentan sobre la partida. */
export interface ScreenReport {
  readonly playTime: number;
  readonly isRecord: boolean;
  /** nulo si no era una partida con notas. */
  readonly outcome: Outcome | null;
  readonly mode: ModeId;
  /** con quien se estaba peleando al perder. */
  readonly lostTo: Boss | null;
  readonly level: LevelSpec;
}

/** medio es lo normal y no hace falta aclararlo. */
export const inMode = (mode: ModeId): string => (mode === 'medio' ? '' : ` en ${MODES[mode].name}`);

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
  private readonly notes = requireElement('victory-notes');
  private readonly nextButton = requireElement('next-level');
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
    else if (event.target === document.body) document.querySelector<HTMLElement>('main:not([inert]) .screen:not([hidden]) :is(.is-current, .button:not([hidden]))')?.click();
  }

  /** muestra teclas o botones segun con que se juega. */
  setTouch(isTouch: boolean): void {
    this.screens.controls.classList.toggle('is-touch', isTouch);
  }

  show(name: ScreenName | null, report: ScreenReport): void {
    for (const [key, element] of Object.entries(this.screens)) element.hidden = key !== name;
    if (name === 'victory') this.describeVictory(report);
    if (name === 'gameOver') this.describeDefeat(report);
    if (name) this.screens[name].querySelector<HTMLButtonElement>('[data-focus], .button:not([hidden])')?.focus({ preventScroll: true });
  }

  private describeVictory({ playTime, isRecord, outcome, mode, level }: ScreenReport): void {
    this.victoryText.textContent = `${level.victory} en ${formatTime(playTime)}.${isRecord ? ` Es tu mejor marca${inMode(mode)}.` : ''}`;
    fillOutcome(this.notes, outcome);
    const next = nextLevel(level.id);
    this.nextButton.hidden = !next;
    if (next) this.nextButton.textContent = `Seguir: ${next.name}`;
  }

  private describeDefeat({ lostTo, level }: ScreenReport): void {
    this.defeatTitle.textContent = lostTo?.defeat.title ?? (level.tide ? 'Te alcanzó la marea' : 'Te alcanzó la tormenta');
    this.defeatText.textContent = lostTo?.defeat.advice ?? level.defeat;
  }
}
