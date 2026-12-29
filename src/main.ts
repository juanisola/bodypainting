import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import './styles/fonts.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/controls-hint.css';
import './styles/menu.css';
import './styles/menu-small.css';
import './styles/screens.css';
import './styles/touch.css';
import { loadGameAssets } from './core/assets';
import { Game } from './core/Game';
import { registerServiceWorker } from './core/pwa';
import { requireElement } from './ui/dom';

/** descarga los recursos y crea el juego con la pantalla de carga a la vista. */
async function boot(): Promise<void> {
  const loading = requireElement('loading');
  try {
    const game = new Game(requireElement<HTMLCanvasElement>('game'), await loadGameAssets());
    if (import.meta.env.DEV) Object.assign(window, { game });
    await game.run();
    loading.hidden = true;
  } catch (error) {
    console.error(error);
    loading.textContent = 'No se pudo iniciar el juego. Verifica que el navegador tenga WebGL activado.';
  }
}

registerServiceWorker();
void boot();
