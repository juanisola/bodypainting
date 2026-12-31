/** alto desde el que una pantalla apaisada se trata como telefono; es el mismo corte que usan los estilos. */
const LOW_HEIGHT = 520;

/** forma de la portada: wide es una computadora, low un telefono acostado y tall uno parado. */
export function menuShape(width: number, height: number): 'wide' | 'low' | 'tall' {
  if (height >= width) return 'tall';
  return height <= LOW_HEIGHT ? 'low' : 'wide';
}

/**
 * avisa cuando cambia el lugar que ocupa el lienzo.
 * al girar un iphone el aviso de la ventana llega antes que las medidas nuevas: por eso manda el propio lienzo.
 */
export function watchSize(canvas: HTMLElement, onChange: () => void): void {
  new ResizeObserver(onChange).observe(canvas);
  // pasar la ventana a otro monitor cambia la densidad de pixeles sin cambiar el lienzo.
  window.addEventListener('resize', onChange);
}

/**
 * safari de iphone ignora los limites de zoom de la pagina y avisa los pellizcos con un suceso propio:
 * dos pulgares sobre los controles agrandaban la pantalla y no habia forma comoda de volver.
 */
export function preventPageZoom(): void {
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}

/** lo unico que puede desplazarse: las listas mas altas que la pantalla, y los deslizadores. */
function canScroll(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, select')) return true;
  const list = target.closest('.drawer-body, .screen');
  return list !== null && list.scrollHeight > list.clientHeight + 1;
}

/**
 * instalado en iphone, un dedo que se deslizaba podia arrastrar la pagina entera y dejar la pantalla negra.
 * touch-action no alcanza ahi: safari a veces decide el arrastre antes de leerlo, y solo cancelar el toque lo evita.
 */
export function preventPageDrag(): void {
  const cancel = (event: TouchEvent): void => {
    if (event.cancelable && !canScroll(event.target)) event.preventDefault();
  };
  document.addEventListener('touchmove', cancel, { passive: false });
  // en la partida se corta desde el primer contacto; en los menus eso anularia los toques.
  document.addEventListener('touchstart', (event) => {
    if (event.target instanceof Element && event.target.closest('#touch, #game')) cancel(event);
  }, { passive: false });
  // si algo la corrio igual, vuelve sola a su lugar.
  const restore = (): void => {
    if (window.scrollX !== 0 || window.scrollY !== 0 || (window.visualViewport?.offsetTop ?? 0) > 0) window.scrollTo(0, 0);
  };
  window.addEventListener('scroll', restore, { passive: true });
  window.visualViewport?.addEventListener('scroll', restore);
  for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, restore, { passive: true });
}
