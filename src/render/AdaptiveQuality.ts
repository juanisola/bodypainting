/** cuadros que se promedian antes de decidir: un tiron aislado no debe cambiar la imagen. */
const WINDOW = 45;
const STEP = 0.12;
const FULL_RATE = 1 / 60;
/** mejora minima de tiempo que justifica haber perdido nitidez. */
const WORTHWHILE = 0.93;
/** ventanas fluidas antes de probar mas resolucion; se duplica con cada intento fallido. */
const RECOVERY = 6;
const MAX_RECOVERY = 96;

/**
 * decide la escala de resolucion segun los tiempos de cuadro.
 * con ahorro de bateria, ios limita la pantalla a 30 cuadros: bajar la resolucion no lo mejora,
 * asi que si el recorte no acelera nada se devuelve la nitidez y ese ritmo pasa a ser la meta.
 */
export class AdaptiveQuality {
  scale = 1;
  private target = FULL_RATE;
  private sum = 0;
  private count = 0;
  private smooth = 0;
  private wait = RECOVERY;
  private isOnTrial = false;
  /** tiempo de cuadro anterior al ultimo recorte; cero si no hay ninguno a prueba. */
  private before = 0;

  constructor(private readonly minimum: number) {}

  /** suma un cuadro y avisa si hay que redimensionar. */
  sample(delta: number): boolean {
    // los cuadros de una pestana que vuelve o de una carga no dicen nada del equipo.
    if (delta <= 0 || delta > 0.25) return false;
    this.sum += delta;
    if (++this.count < WINDOW) return false;
    const average = this.sum / this.count;
    this.sum = this.count = 0;
    if (average < FULL_RATE * 1.08) this.target = FULL_RATE;
    return average > this.target * 1.25 ? this.lower(average) : this.hold(average);
  }

  private lower(average: number): boolean {
    this.smooth = 0;
    if (this.isOnTrial) this.wait = Math.min(MAX_RECOVERY, this.wait * 2);
    this.isOnTrial = false;
    const isUseless = this.before > 0 && average > this.before * WORTHWHILE;
    if (isUseless) {
      this.target = average;
      this.before = 0;
      return this.change(1);
    }
    this.before = average;
    return this.change(Math.max(this.minimum, this.scale - STEP));
  }

  private hold(average: number): boolean {
    this.before = 0;
    if (this.scale >= 1 || average > this.target * 1.08 || ++this.smooth < this.wait) return false;
    this.smooth = 0;
    this.isOnTrial = true;
    return this.change(Math.min(1, this.scale + STEP));
  }

  private change(scale: number): boolean {
    const isDifferent = scale !== this.scale;
    this.scale = scale;
    return isDifferent;
  }
}
