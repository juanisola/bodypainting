import { CAMERA_DEFAULTS, type CameraSettings, type GameSettings, type GraphicsMode, type SettingsStore } from '../core/settings';
import { PROFILES, type GraphicsDevice, type GraphicsSettings, type ProfileName } from '../render/graphics';
import { requireElement } from './dom';

/** como esta dibujando el juego en este momento. */
export interface DrawingStatus {
  readonly profile: ProfileName | null;
  readonly width: number;
  readonly height: number;
}

const PROFILE_LABELS: Readonly<Record<ProfileName, string>> = { low: 'Bajo', medium: 'Medio', high: 'Alto' };
const FLAGS = ['sound', 'shake', 'hints'] as const;
const STATUS_PERIOD = 500;

const percent = (value: number): string => `${Math.round(value * 100)} %`;
const CAMERA_FORMAT: Readonly<Record<keyof CameraSettings, (value: number) => string>> = {
  distance: percent, lead: percent, follow: percent,
  height: (value) => `${value > 0 ? '+' : ''}${value.toFixed(1)} m`,
};

/** panel de ajustes: traduce los controles de la pagina a los ajustes guardados y viceversa. */
export class SettingsPanel {
  private readonly root = requireElement('drawer-settings');
  private readonly status = requireElement('graphics-status');
  private readonly custom = requireElement('graphics-custom');
  private readonly cameras = [...this.root.querySelectorAll<HTMLInputElement>('[data-camera]')];
  private readonly effects = [...this.root.querySelectorAll<HTMLSelectElement>('[data-effect]')];
  private readonly modes = [...this.root.querySelectorAll<HTMLInputElement>('[name="graphics"]')];

  constructor(private readonly store: SettingsStore, private readonly device: GraphicsDevice, readStatus: () => DrawingStatus, onRepeatHints: () => void) {
    this.bindTabs();
    this.bindCamera();
    this.bindGraphics();
    for (const flag of FLAGS) {
      const box = this.flag(flag);
      box.addEventListener('change', () => store.update({ [flag]: box.checked }));
    }
    const repeat = requireElement<HTMLButtonElement>('repeat-hints');
    repeat.addEventListener('click', () => {
      onRepeatHints();
      store.update({ hints: true });
      this.show(store.value);
      repeat.textContent = 'Van a aparecer de nuevo';
    });
    this.bindFullscreen();
    // la resolucion automatica cambia sola: el dato se refresca mientras el panel esta a la vista.
    window.setInterval(() => { if (!this.root.hidden) this.showStatus(readStatus()); }, STATUS_PERIOD);
    this.show(store.value);
  }

  /** pone los controles en el valor guardado. */
  show(settings: GameSettings): void {
    for (const flag of FLAGS) this.flag(flag).checked = settings[flag];
    for (const input of this.cameras) {
      input.value = String(settings.camera[this.cameraKey(input)]);
      this.describe(input);
    }
    for (const mode of this.modes) mode.checked = mode.value === settings.graphics;
    for (const select of this.effects) this.selectNearest(select, settings.custom[select.dataset.effect as keyof GraphicsSettings]);
    this.custom.hidden = settings.graphics !== 'custom';
  }

  private flag(name: string): HTMLInputElement {
    return requireElement<HTMLInputElement>(`option-${name}`);
  }

  private bindTabs(): void {
    const tabs = [...this.root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        for (const other of tabs) other.setAttribute('aria-pressed', String(other === tab));
        for (const page of this.root.querySelectorAll<HTMLElement>('[data-page]')) page.hidden = page.dataset.page !== tab.dataset.tab;
      });
    }
  }

  private cameraKey(input: HTMLInputElement): keyof CameraSettings {
    return input.dataset.camera as keyof CameraSettings;
  }

  private describe(input: HTMLInputElement): void {
    input.parentElement!.querySelector('output')!.textContent = CAMERA_FORMAT[this.cameraKey(input)](Number(input.value));
  }

  private bindCamera(): void {
    for (const input of this.cameras) {
      input.addEventListener('input', () => {
        this.store.update({ camera: { ...this.store.value.camera, [this.cameraKey(input)]: Number(input.value) } });
        this.describe(input);
      });
    }
    requireElement('camera-reset').addEventListener('click', () => {
      this.store.update({ camera: CAMERA_DEFAULTS });
      this.show(this.store.value);
    });
  }

  private bindGraphics(): void {
    for (const mode of this.modes) {
      mode.addEventListener('change', () => {
        const graphics = mode.value as GraphicsMode;
        // personalizado arranca de lo que se estaba viendo: empezar de otro lado confundiria.
        const previous = this.store.value.graphics;
        const base = previous === 'auto' ? this.device.recommended : previous;
        this.store.update({ graphics, ...(graphics === 'custom' && base !== 'custom' && { custom: PROFILES[base] }) });
        this.show(this.store.value);
      });
    }
    for (const select of this.effects) {
      select.addEventListener('change', () => {
        this.store.update({ custom: { ...this.store.value.custom, [select.dataset.effect!]: Number(select.value) } });
      });
    }
  }

  /** los perfiles usan valores intermedios que la lista no ofrece: se marca el mas parecido. */
  private selectNearest(select: HTMLSelectElement, value: number): void {
    const distance = ({ value: option }: HTMLOptionElement): number => Math.abs(Number(option) - value);
    [...select.options].reduce((best, option) => (distance(option) < distance(best) ? option : best)).selected = true;
  }

  private showStatus({ profile, width, height }: DrawingStatus): void {
    const inUse = profile ? `Perfil en uso: ${PROFILE_LABELS[profile]}. ` : '';
    this.status.textContent = `Recomendado para este equipo: ${PROFILE_LABELS[this.device.recommended]}. ${inUse}`
      + `Resolución real: ${width} x ${height}. Placa: ${this.device.name || 'el navegador no la informa'}.`;
  }

  private bindFullscreen(): void {
    const full = requireElement<HTMLInputElement>('option-full');
    // en iphone no existe la pantalla completa para paginas: se oculta en lugar de fallar.
    full.closest('label')!.hidden = !document.fullscreenEnabled;
    full.addEventListener('change', () => {
      void (full.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { full.checked = false; });
    });
    document.addEventListener('fullscreenchange', () => { full.checked = document.fullscreenElement !== null; });
  }
}
