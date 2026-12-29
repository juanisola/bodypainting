import * as THREE from 'three';
import { damp } from '../core/math';
import { TITLE_FRAGMENT, TITLE_VERTEX } from './titleShader';

const FONT = 'Afiche';
const WEIGHT = 700;
const TEXTURE_WIDTH = 2048;
/** aire alrededor del texto para que los chorros no se corten contra el borde. */
const MARGIN = { x: 24, top: 24, bottom: 190 } as const;
const TITLE = 'BODY PAINTING';
/** las letras del videoclip miden la mitad del ancho del renglon: se estiran a lo alto al dibujarlas. */
const TITLE_STRETCH = 2.12;
const FOOTER_STRETCH = 1.25;
const LINE_GAP = 26;
const FOOTER = 'THE GAME';
/** en apaisado arranca bajo la segunda palabra y deja el margen para las opciones; en vertical lo taparia el personaje. */
const FOOTER_INDENT = { wide: 0.412, tall: 0 } as const;
/** cuanta pintura cubre las letras con cada forma del personaje. */
const COVER = { stage: 0.1, paint: 0.62 } as const;

/** alto real del dibujo, sin el aire que reserva la fuente. */
interface Line {
  readonly text: string;
  readonly size: number;
  readonly stretch: number;
  readonly height: number;
}

/**
 * titulo pintado en la pared, dentro de la escena: queda detras del personaje
 * y se refleja en el piso mojado como cualquier otro objeto del departamento.
 */
export class MenuTitle {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** alto dividido ancho del bloque de texto. */
  private proportion = 0.5;
  private indent: number = FOOTER_INDENT.wide;
  private isReady = false;
  private readonly uniforms = {
    uLetters: { value: null as THREE.Texture | null },
    uTime: { value: 0 }, uPaint: { value: 0 }, uOpacity: { value: 0 }, uAspect: { value: 2 }, uGlint: { value: new THREE.Vector2(0.2, 0.5) },
  };

  constructor() {
    const material = new THREE.ShaderMaterial({
      vertexShader: TITLE_VERTEX, fragmentShader: TITLE_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    this.mesh.renderOrder = -1;
    this.mesh.visible = false;
    void this.load();
  }

  /** la escena se arma sin esperar la fuente: el titulo aparece cuando esta lista. */
  private async load(): Promise<void> {
    await document.fonts.load(`${WEIGHT} 100px ${FONT}`, TITLE);
    this.isReady = true;
    this.redraw();
  }

  private redraw(): void {
    if (!this.isReady) return;
    this.uniforms.uLetters.value?.dispose();
    this.uniforms.uLetters.value = this.drawLetters();
  }

  private drawLetters(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    const width = TEXTURE_WIDTH - MARGIN.x * 2;
    const title = this.fitLine(context, TITLE, width, TITLE_STRETCH);
    const footer = this.fitLine(context, FOOTER, width * 0.2, FOOTER_STRETCH);
    canvas.width = TEXTURE_WIDTH;
    canvas.height = MARGIN.top + MARGIN.bottom + title.height + LINE_GAP + footer.height;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textBaseline = 'alphabetic';
    this.drawLine(context, title, MARGIN.x, MARGIN.top);
    this.drawLine(context, footer, MARGIN.x + width * this.indent, MARGIN.top + title.height + LINE_GAP);
    this.proportion = canvas.height / canvas.width;
    this.uniforms.uAspect.value = 1 / this.proportion;
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  }

  private fitLine(context: CanvasRenderingContext2D, text: string, width: number, stretch: number): Line {
    context.font = `${WEIGHT} 100px ${FONT}`;
    const size = (100 * width) / context.measureText(text).width;
    context.font = `${WEIGHT} ${size}px ${FONT}`;
    return { text, size, stretch, height: context.measureText(text).actualBoundingBoxAscent * stretch };
  }

  /** rojo guarda la forma y verde la altura dentro del renglon, para saber desde donde cae la pintura. */
  private drawLine(context: CanvasRenderingContext2D, { text, size, stretch, height }: Line, x: number, y: number): void {
    const ramp = context.createLinearGradient(0, y, 0, y + height);
    ramp.addColorStop(0, '#00ff00');
    ramp.addColorStop(1, '#000000');
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = ramp;
    context.fillRect(0, y, TEXTURE_WIDTH, height + 1);
    // el azul marca el renglon chico: ahi la pintura baja menos para que se siga leyendo.
    context.fillStyle = text === FOOTER ? '#ff00ff' : '#ff0000';
    context.font = `${WEIGHT} ${size}px ${FONT}`;
    context.save();
    context.translate(x, y + height);
    context.scale(1, stretch);
    context.fillText(text, 0, 0);
    context.restore();
  }

  /** ubica el bloque por su esquina superior izquierda, en metros. */
  place(left: number, top: number, z: number, width: number, isTall: boolean): void {
    const indent = isTall ? FOOTER_INDENT.tall : FOOTER_INDENT.wide;
    if (indent !== this.indent) {
      this.indent = indent;
      this.redraw();
    }
    const height = width * this.proportion;
    this.mesh.scale.set(width, height, 1);
    this.mesh.position.set(left + width / 2, top - height / 2, z);
  }

  update(delta: number, time: number, painted: boolean, shown: boolean): void {
    const { uTime, uPaint, uOpacity, uGlint, uLetters } = this.uniforms;
    uTime.value = time;
    uOpacity.value = damp(uOpacity.value, Number(shown), 5, delta);
    // la pintura cae despacio: es lo primero que se mueve al entrar al menu.
    uPaint.value = damp(uPaint.value, painted ? COVER.paint : COVER.stage, 1.1, delta);
    uGlint.value.set(Math.sin(time * 0.31) * 0.45, 0.45 + Math.sin(time * 0.23) * 0.2);
    this.mesh.visible = uLetters.value !== null && uOpacity.value > 0.01;
  }

  /** cada visita al menu empieza con las letras limpias. */
  reset(visible: boolean): void {
    this.uniforms.uPaint.value = 0;
    this.uniforms.uOpacity.value = 0;
    this.mesh.visible = visible && this.uniforms.uLetters.value !== null;
  }
}
