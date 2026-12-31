import { EventBus } from './EventBus';
import { MusicLoop } from './MusicLoop';
import { ShieldHum } from './ShieldHum';

interface ToneOptions {
  readonly type: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly volume: number;
  readonly delay?: number;
}

/** efectos sintetizados: no hacen falta archivos de sonido ni licencias. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private music: MusicLoop | null = null;
  private hum: ShieldHum | null = null;
  private muted = false;
  private bpm = 122;

  constructor(events: EventBus) {
    this.bindEvents(events);
  }

  /** los navegadores solo permiten audio despues de un gesto de la persona. */
  unlock(): void {
    if (!this.context) this.createGraph();
    void this.context?.resume();
    this.music?.start();
  }

  /** pulso de la musica, para que el baile caiga con ella. */
  get beat(): number | null {
    return this.music?.beat ?? null;
  }

  /** tempo del nivel y si suena la base ritmica. */
  score(bpm: number, hasDrums: boolean): void {
    this.bpm = bpm;
    if (!this.music) return;
    this.music.setTempo(bpm);
    this.music.hasDrums = hasDrums;
  }

  suspend(): void {
    void this.context?.suspend();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
  }

  /** en pausa o en un menu los sonidos sostenidos callan; la musica sigue. */
  setPlaying(playing: boolean): void {
    this.hum?.setPlaying(playing);
  }

  private createGraph(): void {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.muted ? 0 : 0.5;
    const limiter = context.createDynamicsCompressor();
    master.connect(limiter).connect(context.destination);
    this.context = context;
    this.master = master;
    this.noise = this.createNoise(context);
    this.music = new MusicLoop(context, master, this.noise);
    this.music.setTempo(this.bpm);
    this.hum = new ShieldHum(context, master);
  }

  private createNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private tone(options: ToneOptions): void {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime + (options.delay ?? 0);
    const end = start + options.duration;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = options.type;
    oscillator.frequency.setValueAtTime(options.from, start);
    oscillator.frequency.exponentialRampToValueAtTime(options.to, end);
    gain.gain.setValueAtTime(options.volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(end);
  }

  private burst(frequency: number, duration: number, volume: number): void {
    if (!this.context || !this.master || !this.noise) return;
    const start = this.context.currentTime;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(frequency, start);
    filter.frequency.exponentialRampToValueAtTime(frequency * 0.25, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start, Math.random() * 0.4, duration);
  }

  private chord(frequencies: readonly number[], spacing: number, duration: number): void {
    frequencies.forEach((frequency, index) => this.tone({
      type: 'triangle', from: frequency, to: frequency, duration, volume: 0.22, delay: index * spacing,
    }));
  }

  private bindShield(events: EventBus): void {
    events.on('shieldOn', () => {
      this.hum?.setActive(true);
      this.tone({ type: 'triangle', from: 180, to: 720, duration: 0.24, volume: 0.17 });
    });
    events.on('shieldOff', () => {
      this.hum?.setActive(false);
      this.tone({ type: 'triangle', from: 560, to: 150, duration: 0.22, volume: 0.13 });
    });
    events.on('shieldEmpty', () => {
      this.hum?.setActive(false);
      this.tone({ type: 'sawtooth', from: 480, to: 48, duration: 0.5, volume: 0.17 });
      this.burst(1700, 0.3, 0.2);
    });
    events.on('shieldDenied', () => this.tone({ type: 'square', from: 150, to: 110, duration: 0.12, volume: 0.07 }));
    events.on('shieldHit', () => {
      this.tone({ type: 'sine', from: 760, to: 210, duration: 0.24, volume: 0.22 });
      this.burst(1200, 0.12, 0.16);
    });
    events.on('recover', () => this.chord([523, 784], 0.09, 0.22));
    events.on('melee', () => {
      this.tone({ type: 'square', from: 210, to: 55, duration: 0.15, volume: 0.16 });
      this.burst(2100, 0.12, 0.26);
    });
  }

  private bindEvents(events: EventBus): void {
    events.on('jump', () => this.tone({ type: 'triangle', from: 210, to: 430, duration: 0.14, volume: 0.16 }));
    events.on('land', () => this.burst(320, 0.07, 0.16));
    events.on('shot', () => this.tone({ type: 'sawtooth', from: 620, to: 110, duration: 0.16, volume: 0.14 }));
    events.on('paintShot', () => {
      this.tone({ type: 'square', from: 240, to: 48, duration: 0.18, volume: 0.15 });
      this.burst(1500, 0.08, 0.12);
    });
    events.on('charge', () => this.tone({ type: 'sawtooth', from: 90, to: 640, duration: 0.7, volume: 0.07 }));
    events.on('chargeReady', () => this.chord([1320, 1980], 0.04, 0.18));
    events.on('beam', () => {
      this.tone({ type: 'sawtooth', from: 190, to: 52, duration: 0.75, volume: 0.24 });
      this.tone({ type: 'sine', from: 2600, to: 700, duration: 0.65, volume: 0.07 });
      this.burst(3200, 0.6, 0.22);
    });
    events.on('shotHit', () => this.burst(2400, 0.06, 0.2));
    events.on('warn', () => this.tone({ type: 'sine', from: 380, to: 1300, duration: 0.8, volume: 0.05 }));
    events.on('strike', () => {
      this.burst(2800, 0.42, 0.55);
      this.tone({ type: 'sine', from: 110, to: 34, duration: 0.4, volume: 0.35 });
    });
    events.on('hurt', () => this.tone({ type: 'sawtooth', from: 330, to: 70, duration: 0.3, volume: 0.24 }));
    events.on('paintBlock', () => this.tone({ type: 'sine', from: 900, to: 380, duration: 0.2, volume: 0.2 }));
    this.bindShield(events);
    events.on('paintStart', () => {
      this.tone({ type: 'sawtooth', from: 45, to: 210, duration: 0.7, volume: 0.3 });
      this.burst(700, 0.8, 0.4);
    });
    events.on('paintEnd', () => this.tone({ type: 'sine', from: 420, to: 90, duration: 0.5, volume: 0.18 }));
    events.on('droneDestroyed', () => this.burst(900, 0.35, 0.5));
    events.on('droneAim', () => this.tone({ type: 'sine', from: 1250, to: 1900, duration: 0.35, volume: 0.04 }));
    events.on('droneShot', () => this.tone({ type: 'square', from: 980, to: 240, duration: 0.16, volume: 0.07 }));
    events.on('enemyShotHit', () => this.burst(1300, 0.1, 0.18));
    events.on('shadowIntro', () => {
      this.tone({ type: 'sawtooth', from: 42, to: 96, duration: 1.7, volume: 0.3 });
      this.burst(420, 1.6, 0.35);
    });
    events.on('shadowWindup', () => this.tone({ type: 'triangle', from: 130, to: 420, duration: 0.5, volume: 0.13 }));
    events.on('shadowShot', () => this.tone({ type: 'sawtooth', from: 420, to: 70, duration: 0.28, volume: 0.17 }));
    events.on('shadowDash', () => this.burst(1900, 0.4, 0.4));
    events.on('shadowSlam', () => {
      this.burst(260, 0.4, 0.6);
      this.tone({ type: 'sine', from: 95, to: 30, duration: 0.45, volume: 0.4 });
    });
    events.on('shadowPhase', () => {
      this.tone({ type: 'sawtooth', from: 300, to: 46, duration: 0.9, volume: 0.28 });
      this.burst(800, 0.7, 0.4);
    });
    events.on('shadowFlee', () => {
      this.tone({ type: 'sawtooth', from: 120, to: 620, duration: 1.2, volume: 0.22 });
      this.burst(600, 1.3, 0.35);
    });
    events.on('lash', () => {
      this.burst(2600, 0.16, 0.4);
      this.tone({ type: 'square', from: 320, to: 60, duration: 0.3, volume: 0.12 });
    });
    events.on('shadowDefeated', () => {
      this.tone({ type: 'sawtooth', from: 520, to: 28, duration: 1.9, volume: 0.3 });
      this.chord([262, 330, 392, 523], 0.16, 1.2);
    });
    events.on('bounce', () => {
      this.tone({ type: 'triangle', from: 240, to: 960, duration: 0.26, volume: 0.24 });
      this.burst(1800, 0.1, 0.2);
    });
    events.on('powerOn', () => this.chord([392, 587], 0.05, 0.2));
    events.on('powerFade', () => this.tone({ type: 'square', from: 220, to: 120, duration: 0.3, volume: 0.05 }));
    events.on('cityLights', () => this.chord([262, 392, 523, 659, 784], 0.14, 1.4));
    events.on('tideWake', () => {
      this.tone({ type: 'sawtooth', from: 38, to: 74, duration: 1.8, volume: 0.32 });
      this.burst(240, 1.6, 0.4);
    });
    events.on('tideCatch', () => this.burst(300, 0.7, 0.6));
    // el numero de foco llega como x: cada uno es una nota mas de la escala.
    events.on('note', (order) => this.chord([392 * 2 ** (order * 3 / 12), 784 * 2 ** (order * 3 / 12)], 0.03, 0.7));
    events.on('noteWrong', () => this.tone({ type: 'sawtooth', from: 170, to: 90, duration: 0.35, volume: 0.14 }));
    events.on('fuseBroken', () => this.burst(500, 0.6, 0.6));
    events.on('pickup', () => this.chord([660, 990], 0.06, 0.16));
    events.on('treasure', () => this.chord([784, 988, 1175, 1568], 0.08, 0.5));
    events.on('elevator', () => this.chord([523, 659], 0.16, 0.7));
    events.on('gameOver', () => this.chord([311, 247, 185], 0.18, 0.6));
    events.on('victory', () => this.chord([392, 523, 659, 784], 0.12, 0.9));
  }
}
