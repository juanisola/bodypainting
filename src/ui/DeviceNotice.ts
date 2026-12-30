import { requireElement } from './dom';

/** avisa que el navegador no usa la placa de video: el juego puede alivianarse, pero la causa se arregla afuera. */
export function showDeviceNotice(): void {
  const notice = requireElement('device-notice');
  notice.hidden = false;
  notice.querySelector('button')!.addEventListener('click', () => { notice.hidden = true; }, { once: true });
}
