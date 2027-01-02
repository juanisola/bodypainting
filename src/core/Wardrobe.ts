import type { CharacterModel } from '../character/CharacterModel';
import { loadGala, type GalaAssets } from '../character/galaAssets';
import type { OutfitId } from '../character/outfits';

/** viste a la protagonista del menu y a la de la partida con el vestuario elegido. */
export class Wardrobe {
  /** termina cuando lo ultimo que se eligio ya esta puesto. */
  ready: Promise<void> = Promise.resolve();
  private chosen: OutfitId = 'stage';
  private gala: Promise<GalaAssets> | null = null;

  constructor(
    private readonly player: CharacterModel, private readonly portrait: CharacterModel,
    private readonly detailed: boolean, private readonly onDressed: () => void,
  ) {}

  choose(outfit: OutfitId): void {
    if (outfit === this.chosen) return;
    this.chosen = outfit;
    this.ready = this.dress(outfit).catch((error: unknown) => {
      // sin conexion el vestuario puede no estar: se sigue con el que tenia puesto y se puede volver a intentar.
      console.error(error);
      this.gala = null;
      this.chosen = 'stage';
    });
  }

  private async dress(outfit: OutfitId): Promise<void> {
    if (outfit === 'gala') {
      this.gala ??= loadGala(this.detailed);
      const assets = await this.gala;
      this.player.addGala(assets, assets.player);
      this.portrait.addGala(assets, assets.portrait);
    }
    // durante la descarga pudo elegir otra cosa: gana lo ultimo.
    if (outfit !== this.chosen) return;
    this.player.wear(outfit);
    this.portrait.wear(outfit);
    this.onDressed();
  }
}
