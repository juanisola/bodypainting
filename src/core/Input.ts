/** acciones logicas, independientes del dispositivo. */
export type Action = 'left' | 'right' | 'jump' | 'shoot' | 'transform' | 'shield' | 'pause' | 'mute';

const KEY_BINDINGS: Readonly<Record<string, Action>> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump',
  KeyQ: 'shoot', KeyE: 'shoot',
  KeyK: 'transform', KeyC: 'transform', ShiftLeft: 'transform',
  KeyF: 'shield', KeyL: 'shield',
  Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute',
};

/** reune teclado y controles tactiles en un unico estado consultable. */
export class Input {
  private readonly held = new Set<Action>();
  private readonly pressed = new Set<Action>();
  private stickAxis = 0;
  /** con que se jugo por ultima vez: los dedos reciben un poco mas de margen que las teclas. */
  isTouch = false;

  constructor() {
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.onKeyUp(event));
    // al perder el foco no llega keyup y la tecla quedaria trabada.
    window.addEventListener('blur', () => this.reset());
  }

  /** direccion horizontal entre -1 y 1. */
  get axis(): number {
    const keys = Number(this.held.has('right')) - Number(this.held.has('left'));
    return keys !== 0 ? keys : this.stickAxis;
  }

  isHeld(action: Action): boolean {
    return this.held.has(action);
  }

  /** devuelve la pulsacion una sola vez. */
  consumePress(action: Action): boolean {
    return this.pressed.delete(action);
  }

  /** usado por el joystick virtual. */
  setStickAxis(value: number): void {
    this.stickAxis = value;
  }

  press(action: Action): void {
    if (!this.held.has(action)) this.pressed.add(action);
    this.held.add(action);
  }

  release(action: Action): void {
    this.held.delete(action);
  }

  /** olvida todo lo pulsado; se usa al cambiar de pantalla. */
  reset(): void {
    this.held.clear();
    this.pressed.clear();
    this.stickAxis = 0;
  }

  private onKeyDown(event: KeyboardEvent): void {
    const action = KEY_BINDINGS[event.code];
    // en un panel las flechas mueven los deslizadores y las letras eligen de las listas.
    if (event.target instanceof Element && event.target.closest('.drawer')) return;
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    // con un boton enfocado, espacio debe activar ese boton y no el salto.
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    this.isTouch = false;
    if (!event.repeat) this.press(action);
  }

  private onKeyUp(event: KeyboardEvent): void {
    const action = KEY_BINDINGS[event.code];
    if (action) this.release(action);
  }
}
