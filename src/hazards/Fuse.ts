import type { Box } from '../physics/collision';

/** pieza electrica que reacciona a los ataques: el fusible de una barrera, un tablero o un foco. */
export interface Fuse {
  readonly active: boolean;
  readonly fuseBox: Box;
  hitFuse(damage: number): void;
}
