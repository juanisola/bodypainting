import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import './styles/fonts.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/controls.css';
import './styles/menu.css';
import './styles/menu-small.css';
import './styles/screens.css';
import './styles/score.css';
import './styles/drawer.css';
import './styles/touch.css';
import { loadGameAssets } from './core/assets';
import { Game } from './core/Game';
import { registerServiceWorker } from './core/pwa';
import { preventPageDrag, preventPageZoom } from './core/viewport';
import { requireElement } from './ui/dom';
import { InstallOffer } from './ui/InstallOffer';

/** descarga los recursos y crea el juego con la pantalla de carga a la vista. */
async function boot(): Promise<void> {
  const loading = requireElement('loading');
  try {
    const game = new Game(requireElement<HTMLCanvasElement>('game'), await loadGameAssets());
    if (import.meta.env.DEV) Object.assign(window, { game });
    await game.launch();
    loading.hidden = true;
  } catch (error) {
    console.error(error);
    loading.textContent = 'No se pudo iniciar el juego. Verifica que el navegador tenga WebGL activado.';
  }
}

preventPageZoom();
preventPageDrag();
// el navegador avisa que se puede instalar una sola vez, a veces antes de terminar la carga.
new InstallOffer();
// despues de cargar: descargar todo para jugar sin conexion competia con los mismos archivos.
void boot().then(registerServiceWorker);
