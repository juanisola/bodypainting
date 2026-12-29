/** limita un valor al rango indicado. */
export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** interpola linealmente entre dos valores. */
export const lerp = (from: number, to: number, amount: number): number => from + (to - from) * amount;

/** transicion suave entre cero y uno. */
export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * acerca un valor a su objetivo sin depender de los fps:
 * la exponencial da el mismo resultado con uno o varios pasos.
 */
export const damp = (current: number, target: number, rate: number, delta: number): number =>
  lerp(current, target, 1 - Math.exp(-rate * delta));

/** avanza hacia el objetivo con un cambio maximo por llamada. */
export const approach = (current: number, target: number, maxStep: number): number =>
  current < target ? Math.min(current + maxStep, target) : Math.max(current - maxStep, target);

/** numero aleatorio dentro de un rango. */
export const randomRange = (min: number, max: number): number => min + Math.random() * (max - min);

/** generador con semilla: el decorado sale igual en cada partida. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
