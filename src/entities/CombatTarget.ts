/** todo lo que las ondas y el rayo del jugador pueden danar. */
export interface CombatTarget {
  readonly alive: boolean;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  touches(x: number, y: number, radius: number): boolean;
  takeDamage(amount: number): void;
}
