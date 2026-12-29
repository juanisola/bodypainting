const RECORD_KEY = 'emilia-record';

/** el almacenamiento puede estar bloqueado en ventanas privadas; el juego sigue sin recordar. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** mejor tiempo en segundos, o nulo si nunca se completo el nivel. */
export function readRecord(): number | null {
  const value = Number(read(RECORD_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** guarda el tiempo solo si mejora; devuelve verdadero cuando es un record nuevo. */
export function saveRecord(seconds: number): boolean {
  const best = readRecord();
  if (best !== null && best <= seconds) return false;
  try {
    localStorage.setItem(RECORD_KEY, seconds.toFixed(2));
  } catch {
    return false;
  }
  return true;
}

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
