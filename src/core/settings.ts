import { PROFILES, type GraphicsSettings, type ProfileName } from '../render/graphics';
import { OUTFITS, type OutfitId } from '../character/outfits';
import { MODES, type ModeId } from '../level/modes';
import { readText, saveText } from './preferences';

/** ajustes de camara: uno es lo recomendado y height se suma en metros. */
export interface CameraSettings {
  readonly distance: number;
  readonly height: number;
  /** cuanto se adelanta hacia donde mira el personaje. */
  readonly lead: number;
  /** rapidez con que la camara lo sigue. */
  readonly follow: number;
}

export type GraphicsMode = 'auto' | ProfileName | 'custom';

export interface GameSettings {
  readonly sound: boolean;
  readonly shake: boolean;
  /** la pantalla de controles sale sola la primera vez; despues queda a eleccion. */
  readonly showControls: boolean;
  readonly difficulty: ModeId;
  readonly outfit: OutfitId;
  readonly camera: CameraSettings;
  readonly graphics: GraphicsMode;
  readonly custom: GraphicsSettings;
}

export const CAMERA_DEFAULTS: CameraSettings = { distance: 1, height: 0, lead: 1, follow: 1 };
const DEFAULTS: GameSettings = {
  sound: true, shake: true, showControls: true, difficulty: 'medio', outfit: 'stage', camera: CAMERA_DEFAULTS, graphics: 'auto', custom: PROFILES.medium,
};
const STORAGE_KEY = 'emilia-ajustes';

/** copia solo lo que tenga el tipo esperado: lo guardado puede venir de otra version o estar editado. */
function restore<T extends object>(defaults: T, saved: unknown): T {
  if (typeof saved !== 'object' || saved === null) return defaults;
  const entries = Object.entries(defaults).map(([key, base]: [string, unknown]) => {
    const value = (saved as Record<string, unknown>)[key];
    if (typeof base === 'object' && base !== null) return [key, restore(base, value)];
    return [key, typeof value === typeof base && !Number.isNaN(value) ? value : base];
  });
  return Object.fromEntries(entries) as T;
}

function load(): GameSettings {
  try {
    const settings = restore(DEFAULTS, JSON.parse(readText(STORAGE_KEY) ?? 'null'));
    const isKnown = settings.graphics in PROFILES || settings.graphics === 'auto' || settings.graphics === 'custom';
    return {
      ...settings,
      graphics: isKnown ? settings.graphics : 'auto',
      difficulty: settings.difficulty in MODES ? settings.difficulty : 'medio',
      outfit: OUTFITS.includes(settings.outfit) ? settings.outfit : 'stage',
    };
  } catch {
    return DEFAULTS;
  }
}

/** ajustes de la persona: se guardan al cambiar y avisan a quien los aplica. */
export class SettingsStore {
  private current = load();

  constructor(private readonly onChange: (settings: GameSettings) => void) {}

  get value(): GameSettings {
    return this.current;
  }

  update(change: Partial<GameSettings>): void {
    this.current = { ...this.current, ...change };
    saveText(STORAGE_KEY, JSON.stringify(this.current));
    this.onChange(this.current);
  }
}
