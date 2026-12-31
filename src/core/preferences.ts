import type { LevelId } from '../level/levelData';

/** el nivel principal conserva la clave de siempre para no perder marcas viejas. */
const recordKey = (level: LevelId): string => (level === 'azoteas' ? 'emilia-record' : `emilia-record-${level}`);

/** el almacenamiento puede estar bloqueado en ventanas privadas; el juego sigue sin recordar. */
export function readText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** devuelve falso si el navegador no deja guardar. */
export function saveText(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** mejor tiempo en segundos, o nulo si nunca se completo el nivel. */
export function readRecord(level: LevelId): number | null {
  const value = Number(readText(recordKey(level)));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** guarda el tiempo solo si mejora; devuelve verdadero cuando es un record nuevo. */
export function saveRecord(level: LevelId, seconds: number): boolean {
  const best = readRecord(level);
  if (best !== null && best <= seconds) return false;
  return saveText(recordKey(level), seconds.toFixed(2));
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
