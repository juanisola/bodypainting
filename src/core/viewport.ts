/** alto desde el que una pantalla apaisada se trata como telefono; es el mismo corte que usan los estilos. */
const LOW_HEIGHT = 520;

/** forma de la portada: wide es una computadora, low un telefono acostado y tall uno parado. */
export function menuShape(width: number, height: number): 'wide' | 'low' | 'tall' {
  if (height >= width) return 'tall';
  return height <= LOW_HEIGHT ? 'low' : 'wide';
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
