/** registra el service worker; en desarrollo se omite para no servir codigo viejo. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      // el juego funciona igual sin modo sin conexion, por eso no se interrumpe.
      console.warn('no se pudo registrar el service worker', error);
    });
  });
}
