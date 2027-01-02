/** vestuarios que se pueden llevar durante toda la partida; la pintura negra es una forma pasajera de cualquiera. */
export const OUTFITS = ['stage', 'gala'] as const;
export type OutfitId = (typeof OUTFITS)[number];
