/** cuadros que se promedian antes de decidir: un tiron aislado no debe cambiar la imagen. */
const WINDOW = 45;
/** con muy pocos cuadros por segundo, juntar una ventana entera tardaria medio minuto. */
const WINDOW_TIME = 1.6;
const STEP = 0.12;
const FULL_RATE = 1 / 60;
/** un cuadro mas largo que esto es una carga o una pestana que vuelve, salvo que se repita. */
const STALL = 0.25;
/** por debajo de este ritmo ya no alcanza con aceptar lo que da el equipo. */
const PLAYABLE = 1 / 26;
/** mejora minima de tiempo que justifica haber perdido nitidez. */
const WORTHWHILE = 0.93;
/** ventanas fluidas antes de probar mas resolucion; se duplica con cada intento fallido. */
const RECOVERY = 6;
const MAX_RECOVERY = 96;

/** que hacer despues de medir: nada, cambiar la resolucion o pasar a un perfil mas liviano. */
export type Verdict = 'keep' | 'resize' | 'lighten';

/**
 * decide la escala de resolucion segun los tiempos de cuadro.
 * con ahorro de bateria, ios limita la pantalla a 30 cuadros: bajar la resolucion no lo mejora,
 * asi que si el recorte no acelera nada se devuelve la nitidez y ese ritmo pasa a ser la meta.
 */
export class AdaptiveQuality {
  scale = 1;
  private minimum = 1;
  private target = FULL_RATE;
  private sum = 0;
  private count = 0;
  private smooth = 0;
  private wait = RECOVERY;
  private isOnTrial = false;
  private wasStalled = false;
  /** tiempo de cuadro anterior al ultimo recorte; cero si no hay ninguno a prueba. */
  private before = 0;

  /** empieza de nuevo con otro perfil; un minimo de uno deja la resolucion fija. */
  restart(minimum: number): void {
    this.minimum = minimum;
    this.scale = 1;
    this.target = FULL_RATE;
    this.sum = this.count = this.smooth = this.before = 0;
    this.wait = RECOVERY;
    this.isOnTrial = false;
    // el primer cuadro con el perfil nuevo reserva memoria y no representa al resto.
    this.wasStalled = false;
  }

  /** suma un cuadro y responde si hay algo que cambiar. */
  sample(delta: number): Verdict {
    if (delta <= 0 || this.isIsolatedStall(delta)) return 'keep';
    this.sum += delta;
    this.count++;
    if (this.count < WINDOW && (this.sum < WINDOW_TIME || this.count < 2)) return 'keep';
    const average = this.sum / this.count;
    this.sum = this.count = 0;
    if (average < FULL_RATE * 1.08) this.target = FULL_RATE;
    return average > this.target * 1.25 ? this.lower(average) : this.hold(average);
  }

  /** un equipo que dibuja a un cuadro por segundo tambien da tiempos enormes: ahi si hay que contarlos. */
  private isIsolatedStall(delta: number): boolean {
    const isStall = delta > STALL;
    const isIsolated = isStall && !this.wasStalled;
    this.wasStalled = isStall;
    return isIsolated;
  }

  private lower(average: number): Verdict {
    this.smooth = 0;
    if (this.isOnTrial) this.wait = Math.min(MAX_RECOVERY, this.wait * 2);
    this.isOnTrial = false;
    const isUseless = this.before > 0 && average > this.before * WORTHWHILE;
    const isExhausted = isUseless || this.scale <= this.minimum;
    if (isExhausted && average > PLAYABLE) return 'lighten';
    if (isUseless) {
      this.target = average;
      this.before = 0;
      return this.change(1);
    }
    this.before = average;
    // el costo sigue a la cantidad de pixeles: si falta mucho no tiene sentido bajar de a poco.
    const needed = this.scale * Math.sqrt(this.target / average);
    return this.change(Math.max(this.minimum, Math.min(this.scale - STEP, needed)));
  }

  private hold(average: number): Verdict {
    this.before = 0;
    if (this.scale >= 1 || average > this.target * 1.08 || ++this.smooth < this.wait) return 'keep';
    this.smooth = 0;
    this.isOnTrial = true;
    return this.change(Math.min(1, this.scale + STEP));
  }

  private change(scale: number): Verdict {
    const isDifferent = scale !== this.scale;
    this.scale = scale;
    return isDifferent ? 'resize' : 'keep';
  }
}
