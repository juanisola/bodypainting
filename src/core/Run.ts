import { applyMode, currentMode } from '../level/difficulty';
import type { LevelId, TreasureKind } from '../level/levelData';
import { findLevel, nextLevel } from '../level/levels';
import { MODE_IDS, type ModeId } from '../level/modes';
import type { EventBus } from './EventBus';
import { saveRecord } from './preferences';
import { addScore, ALL, countBits, NOTE, readScore, treasureBit, type Outcome } from './score';
import type { Entry } from './World';

/** partida en curso: que nivel es, desde donde se empezo, cuanto lleva y que se gano. */
export class Run {
  level: LevelId = 'azoteas';
  entry: Entry = 'start';
  time = 0;
  isRecord = false;
  /** el mas facil que se uso: para ese cuentan la marca y las notas. */
  mode: ModeId = 'medio';
  /** ir directo a la pelea final no recorre el nivel y no da notas. */
  isPractice = false;
  /** nulo hasta terminar, y tambien al terminar una practica. */
  outcome: Outcome | null = null;
  private hits = 0;
  /** coleccionables de esta partida y los que ya estaban guardados para este modo. */
  private found = 0;
  private saved = 0;

  constructor(events: EventBus) {
    // las caidas y la marea tambien pasan por aca.
    events.on('hurt', () => { this.hits++; });
  }

  /** a que nivel se sigue; el ultimo se repite. */
  get next(): LevelId {
    return nextLevel(this.level)?.id ?? this.level;
  }

  /** deja elegida la partida; el reloj corre recien al jugar. */
  choose(level: LevelId, entry: Entry, isPractice = false): void {
    this.level = level;
    this.entry = entry;
    this.isPractice = isPractice;
    this.time = this.hits = this.found = 0;
    this.isRecord = false;
    this.outcome = null;
    this.mode = currentMode();
    this.saved = readScore(level, this.mode).treasures;
  }

  /** cambia el modo sin cortar la partida. */
  useMode(mode: ModeId): void {
    applyMode(mode);
    if (MODE_IDS.indexOf(mode) >= MODE_IDS.indexOf(this.mode)) return;
    this.mode = mode;
    // lo juntado en esta partida vale tambien para el modo mas facil.
    this.saved = addScore(this.level, mode, 0, this.found).treasures;
  }

  hasFound(kind: TreasureKind): boolean {
    return (this.saved & treasureBit(kind)) !== 0;
  }

  /** se guarda en el momento: perder despues no lo quita. responde cuantos van. */
  find(kind: TreasureKind): number {
    this.found |= treasureBit(kind);
    this.saved = addScore(this.level, this.mode, 0, this.found).treasures;
    return countBits(this.saved);
  }

  /** una practica o un reintento no recorren todo el nivel y no cuentan para la marca. */
  finish(): void {
    const fromStart = this.entry === 'start';
    this.isRecord = fromStart && saveRecord(this.level, this.mode, this.time);
    if (this.isPractice) return;
    const { hitLimit } = findLevel(this.level);
    const isClean = fromStart && this.hits <= hitLimit;
    const earned = NOTE.arrive | (isClean ? NOTE.clean : 0) | (this.saved === ALL ? NOTE.explore : 0);
    const before = readScore(this.level, this.mode).notes;
    this.outcome = { ...addScore(this.level, this.mode, earned, 0), fresh: earned & ~before, hits: this.hits, hitLimit, fromStart };
  }
}
