const STEPS_PER_BEAT = 4;
const LOOKAHEAD_SECONDS = 0.18;
const BASS_NOTES: readonly number[] = [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 73.4, 0, 0];

/** base ritmica original generada en tiempo real, sin melodia de terceros. */
export class MusicLoop {
  /** en falso calla el bombo y el platillo: queda solo el bajo. */
  hasDrums = true;
  private stepSeconds = 60 / 120 / STEPS_PER_BEAT;
  private step = 0;
  private nextTime = 0;
  private timer = 0;
  private readonly output: GainNode;

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    private readonly noise: AudioBuffer,
  ) {
    this.output = context.createGain();
    this.output.gain.value = 0.42;
    this.output.connect(destination);
  }

  /** pulso que esta sonando ahora, con fraccion; nulo si el audio esta detenido. descuenta lo que tarda en salir al parlante. */
  get beat(): number | null {
    if (!this.timer || this.context.state !== 'running') return null;
    const heard = this.context.currentTime - (this.context.outputLatency || this.context.baseLatency || 0);
    return (this.step - (this.nextTime - heard) / this.stepSeconds) / STEPS_PER_BEAT;
  }

  /** cambia el tempo y vuelve al principio del compas. */
  setTempo(bpm: number): void {
    const stepSeconds = 60 / bpm / STEPS_PER_BEAT;
    if (stepSeconds === this.stepSeconds) return;
    this.stepSeconds = stepSeconds;
    this.step = 0;
    this.nextTime = this.context.currentTime + 0.1;
  }

  start(): void {
    if (this.timer) return;
    this.nextTime = this.context.currentTime + 0.1;
    // se programa por adelantado porque los temporizadores no son precisos.
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  private schedule(): void {
    if (this.context.state !== 'running') return;
    this.nextTime = Math.max(this.nextTime, this.context.currentTime);
    while (this.nextTime < this.context.currentTime + LOOKAHEAD_SECONDS) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % BASS_NOTES.length;
      this.nextTime += this.stepSeconds;
    }
  }

  private playStep(step: number, time: number): void {
    if (this.hasDrums && step % STEPS_PER_BEAT === 0) this.voice('sine', 130, 40, time, 0.2, 0.7);
    if (this.hasDrums && step % STEPS_PER_BEAT === 2) this.hat(time);
    const note = BASS_NOTES[step];
    if (note > 0) this.voice('sawtooth', note, note, time, 0.17, 0.2);
  }

  private voice(type: OscillatorType, from: number, to: number, time: number, length: number, volume: number): void {
    const oscillator = this.context.createOscillator();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, time);
    oscillator.frequency.exponentialRampToValueAtTime(to, time + length);
    filter.frequency.value = 420;
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + length);
    oscillator.connect(filter).connect(gain).connect(this.output);
    oscillator.start(time);
    oscillator.stop(time + length);
  }

  private hat(time: number): void {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(time, 0, 0.06);
  }
}
