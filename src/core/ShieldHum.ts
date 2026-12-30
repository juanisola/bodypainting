const VOLUME = 0.055;

/** zumbido grave que suena mientras el escudo esta encendido. */
export class ShieldHum {
  private readonly gain: GainNode;
  private active = false;
  private playing = true;

  constructor(private readonly context: AudioContext, output: AudioNode) {
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(output);
    // dos notas casi iguales baten entre si: el latido se oye sin tener que programarlo.
    for (const frequency of [98, 100.1, 196.4]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      oscillator.connect(this.gain);
      oscillator.start();
    }
  }

  setActive(active: boolean): void {
    this.active = active;
    this.sync();
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    this.sync();
  }

  private sync(): void {
    // un cambio de volumen instantaneo se oye como un chasquido.
    this.gain.gain.setTargetAtTime(this.active && this.playing ? VOLUME : 0, this.context.currentTime, 0.06);
  }
}
