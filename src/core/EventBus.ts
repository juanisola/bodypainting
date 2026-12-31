/** sucesos del juego que interesan al audio, los efectos y la interfaz. */
export type GameEvent =
  | 'jump' | 'land' | 'shot' | 'charge' | 'chargeReady' | 'beam' | 'paintShot' | 'shotHit' | 'hurt' | 'recover'
  | 'paintBlock' | 'shieldOn' | 'shieldOff' | 'shieldEmpty' | 'shieldDenied' | 'shieldHit' | 'melee' | 'meleeHit'
  | 'warn' | 'strike' | 'paintStart' | 'paintEnd' | 'droneDestroyed'
  | 'droneAim' | 'droneShot' | 'enemyShotHit'
  | 'shadowIntro' | 'shadowWindup' | 'shadowShot' | 'shadowDash' | 'shadowSlam' | 'shadowPhase' | 'shadowDefeated' | 'shadowFlee' | 'lash'
  | 'bounce' | 'powerOn' | 'powerFade' | 'cityLights' | 'tideWake' | 'tideCatch' | 'note' | 'noteWrong'
  | 'pickup' | 'treasure' | 'fuseBroken' | 'elevator' | 'gameOver' | 'victory';

type Listener = (x: number, y: number) => void;

/** canal de sucesos: evita que las entidades conozcan el audio o las particulas. */
export class EventBus {
  private readonly listeners = new Map<GameEvent, Listener[]>();

  /** registra una reaccion a un suceso. */
  on(event: GameEvent, listener: Listener): void {
    const current = this.listeners.get(event);
    if (current) current.push(listener);
    else this.listeners.set(event, [listener]);
  }

  /** avisa a los interesados; recibe numeros sueltos para no crear objetos por cuadro. */
  emit(event: GameEvent, x = 0, y = 0): void {
    const current = this.listeners.get(event);
    if (!current) return;
    for (const listener of current) listener(x, y);
  }
}
