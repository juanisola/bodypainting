import type * as THREE from 'three';

/** meta de un nivel: el ascensor, o un foco en medio del escenario. */
export interface Exit {
  readonly group: THREE.Group;
  readonly x: number;
  readonly y: number;
  /** profundidad a la que baila el personaje y altura del piso sobre y. */
  readonly depth: number;
  readonly step: number;
  /** altura recorrida durante el cierre. */
  readonly lift: number;
  /** luz propia, de cero a uno. */
  readonly glow: number;
  contains(x: number, y: number): boolean;
  unlock(): void;
  leave(): void;
  reset(): void;
  update(delta: number, time: number): void;
}
