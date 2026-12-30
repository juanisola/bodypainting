import { requireElement } from './dom';

/** aviso que chrome, edge y samsung entregan para instalar desde la propia pagina; no figura en los tipos del dom. */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'desktop';

const isInstalled = (): boolean =>
  window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

function detectPlatform(): Platform {
  // los ipad nuevos se presentan como mac: los delata la pantalla tactil.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(navigator.userAgent) ? 'android' : 'desktop';
}

/** ofrece instalar el juego: con un toque donde el navegador lo permite y con los pasos a mano donde no. */
export class InstallOffer {
  private readonly buttons = document.querySelectorAll<HTMLButtonElement>('[data-drawer="install"]');
  private readonly direct = requireElement<HTMLButtonElement>('install-now');
  private readonly platform = detectPlatform();
  private pending: InstallPrompt | null = null;
  private isDone = false;

  constructor() {
    for (const steps of document.querySelectorAll<HTMLElement>('[data-platform]')) steps.hidden = steps.dataset.platform !== this.platform;
    window.addEventListener('beforeinstallprompt', (event) => {
      // sin esto el navegador muestra su propio cartel encima del menu.
      event.preventDefault();
      this.pending = event as InstallPrompt;
      this.refresh();
    });
    window.addEventListener('appinstalled', () => {
      this.isDone = true;
      this.refresh();
    });
    this.direct.addEventListener('click', () => void this.install());
    this.refresh();
  }

  private async install(): Promise<void> {
    const { pending } = this;
    if (!pending) return;
    // cada aviso sirve una sola vez.
    this.pending = null;
    await pending.prompt();
    this.isDone = (await pending.userChoice).outcome === 'accepted';
    this.refresh();
  }

  private refresh(): void {
    const isWeb = location.protocol.startsWith('http');
    const isOffered = isWeb && !this.isDone && !isInstalled();
    for (const button of this.buttons) button.hidden = !isOffered;
    this.direct.hidden = !this.pending;
    requireElement('install-done').hidden = !this.isDone;
  }
}
