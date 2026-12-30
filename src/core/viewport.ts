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
