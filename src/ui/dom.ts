/** busca un elemento obligatorio y falla con un mensaje claro si no existe. */
export function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`falta el elemento #${id} en index.html`);
  return element as T;
}
