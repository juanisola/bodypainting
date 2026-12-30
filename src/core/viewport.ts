/**
 * safari de iphone ignora los limites de zoom de la pagina y avisa los pellizcos con un suceso propio:
 * dos pulgares sobre los controles agrandaban la pantalla y no habia forma comoda de volver.
 */
export function preventPageZoom(): void {
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}
