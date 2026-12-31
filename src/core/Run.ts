import type { LevelId } from '../level/levelData';
import { nextLevel } from '../level/levels';
import { saveRecord } from './preferences';
import type { Entry } from './World';

/** partida en curso: que nivel es, desde donde se empezo y cuanto lleva. */
export class Run {
  level: LevelId = 'azoteas';
  entry: Entry = 'start';
  time = 0;
  isRecord = false;

  /** a que nivel se sigue; el ultimo se repite. */
  get next(): LevelId {
    return nextLevel(this.level)?.id ?? this.level;
  }

  /** deja elegida la partida; el reloj corre recien al jugar. */
  choose(level: LevelId, entry: Entry): void {
    this.level = level;
    this.entry = entry;
    this.time = 0;
    this.isRecord = false;
  }

  /** una practica o un reintento no recorren todo el nivel y no cuentan para la marca. */
  finish(): void {
    this.isRecord = this.entry === 'start' && saveRecord(this.level, this.time);
  }
}
