import * as THREE from 'three';
import { LIGHTNING } from '../config/gameConfig';
import { PALETTE } from '../config/palette';
import type { BeatClock } from '../core/BeatClock';
import type { EventBus } from '../core/EventBus';
import type { LightningTiming } from '../level/difficulty';
import type { LightningSpec } from '../level/levelData';
import type { Box } from '../physics/collision';
import { BoltRibbon } from './BoltRibbon';
import { createCoil, createWarningColumn, createWarningDisc } from './hazardMeshes';

type Phase = 'idle' | 'warn' | 'strike';

const RESHAPE_INTERVAL = 0.045;

/** rayo periodico con tres fases: reposo, aviso y descarga. */
export class LightningHazard {
  readonly group = new THREE.Group();
  readonly damageBox: Box;
  phase: Phase = 'idle';
  private readonly bolt: BoltRibbon;
  private readonly column: ReturnType<typeof createWarningColumn>;
  private readonly disc = createWarningDisc(LIGHTNING.halfWidth);
  private readonly coil: ReturnType<typeof createCoil>;
  private clock: number;
  private running: boolean;
  private reshapeTimer = 0;

  /** en modo a pedido espera a que alguien lo llame en lugar de repetirse. */
  constructor(private readonly spec: LightningSpec, private readonly timing: LightningTiming, private readonly events: EventBus, private readonly onDemand = false) {
    const height = spec.height ?? LIGHTNING.height;
    this.bolt = new BoltRibbon(height, 0.62, 0x4a8dff);
    this.column = createWarningColumn(height, LIGHTNING.halfWidth);
    // con poco alto la bobina cuelga del balcon de arriba y no lleva mastil.
    this.coil = createCoil(spec.height === undefined);
    this.running = !onDemand;
    this.clock = this.period - this.delay;
    this.damageBox = {
      minX: spec.x - LIGHTNING.halfWidth, maxX: spec.x + LIGHTNING.halfWidth,
      minY: spec.groundY, maxY: spec.groundY + height,
    };
    this.group.position.set(spec.x, spec.groundY, 0);
    this.coil.group.position.y = height;
    this.group.add(this.bolt.mesh, this.column, this.disc, this.coil.group);
    this.applyPhase(0);
  }

  private get period(): number {
    return this.spec.period * this.timing.pace;
  }

  private get delay(): number {
    return this.spec.delay * this.timing.pace;
  }

  get x(): number {
    return this.spec.x;
  }

  get groundY(): number {
    return this.spec.groundY;
  }

  /** intensidad de luz que emite en este momento. */
  get lightPower(): number {
    if (this.phase === 'strike') return 1;
    return this.phase === 'warn' ? 0.12 : 0;
  }

  /** pide una sola descarga dentro de esos segundos; el aviso va incluido y nunca se recorta. devuelve los segundos que va a tardar. */
  strikeIn(seconds: number): number {
    this.running = true;
    const wait = Math.max(seconds, this.timing.warn);
    this.clock = this.period - LIGHTNING.strikeTime - wait;
    return wait;
  }

  reset(): void {
    this.running = !this.onDemand;
    this.clock = this.onDemand ? 0 : this.period - this.delay;
    this.phase = 'idle';
    this.applyPhase(0);
  }

  /** avanza el ciclo; audible evita sonar cuando esta fuera de pantalla. los rayos a tempo siguen al reloj de la musica. */
  update(delta: number, audible: boolean, clock: BeatClock): void {
    if (!this.running) return;
    if (this.onDemand && this.clock + delta >= this.period) {
      this.reset();
      return;
    }
    const { beats } = this.spec;
    const period = beats ? beats.every * clock.beatSeconds : this.period;
    const strikeStart = period - LIGHTNING.strikeTime;
    // a tempo, la descarga empieza justo en su pulso.
    if (beats) this.clock = (strikeStart - clock.secondsUntil(beats.every, beats.offset) + period) % period;
    else this.clock = (this.clock + delta) % period;
    const warnStart = strikeStart - this.timing.warn;
    const next: Phase = this.clock >= strikeStart ? 'strike' : this.clock >= warnStart ? 'warn' : 'idle';
    if (next !== this.phase) this.enterPhase(next, audible);
    this.applyPhase((this.clock - warnStart) / this.timing.warn);
    if (this.phase === 'strike') this.animateBolt(delta);
  }

  private enterPhase(next: Phase, audible: boolean): void {
    this.phase = next;
    if (!audible) return;
    if (next === 'warn') this.events.emit('warn', this.spec.x, this.spec.groundY);
    if (next === 'strike') this.events.emit('strike', this.spec.x, this.spec.groundY);
  }

  private applyPhase(warnProgress: number): void {
    const isWarning = this.phase === 'warn';
    this.bolt.mesh.visible = this.phase === 'strike';
    this.column.visible = isWarning;
    this.disc.visible = this.phase !== 'idle';
    this.coil.glow.color.setHex(this.phase === 'strike' ? PALETTE.electric : PALETTE.warning);
    if (!isWarning) {
      this.coil.glow.color.multiplyScalar(this.phase === 'strike' ? 3 : 0.35);
      this.disc.material.opacity = 0.9;
      return;
    }
    // el parpadeo se acelera para que se pueda anticipar el momento exacto.
    const blink = 0.55 + 0.45 * Math.sin(warnProgress * warnProgress * 42);
    this.column.material.opacity = (0.12 + warnProgress * 0.3) * blink;
    this.column.scale.x = 1 - warnProgress * 0.55;
    this.disc.material.opacity = 0.45 + blink * 0.55;
    this.coil.glow.color.multiplyScalar(0.8 + warnProgress * 2.4 * blink);
  }

  private animateBolt(delta: number): void {
    this.reshapeTimer -= delta;
    if (this.reshapeTimer > 0) return;
    this.reshapeTimer = RESHAPE_INTERVAL;
    this.bolt.reshape();
    this.bolt.setPower(0.75 + Math.random() * 0.6);
  }
}
