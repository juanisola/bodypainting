import * as THREE from 'three';
import posterFont from '../assets/fonts/afiche.woff2?url';
import { damp } from '../core/math';
import { TITLE_FRAGMENT, TITLE_VERTEX } from './titleShader';

/** nombre propio: el de la hoja de estilos puede existir sin estar descargado todavia. */
const FONT = 'AfichePintado';
/** si la fuente no llega se dibuja con lo mas parecido, nunca con la letra con remates del sistema. */
const FALLBACK = "'Arial Narrow', Impact, sans-serif";
const RETRY = { times: 20, wait: 250 } as const;
const WEIGHT = 700;
const TEXTURE_WIDTH = 2048;
/** aire alrededor del texto para que los chorros no se corten contra el borde. */
const MARGIN = { x: 24, top: 24, bottom: 150 } as const;
const TITLE = 'BODY PAINTING';
/** las letras del videoclip miden la mitad del ancho del renglon: se estiran a lo alto al dibujarlas. */
const TITLE_STRETCH = 2.12;
/** cuanta pintura cubre las letras con cada forma del personaje. */
const COVER = { stage: 0.03, paint: 0.4 } as const;

/** la fuente esta en uso si el texto deja de medir lo mismo que con dos letras muy distintas. */
function isFontReady(): boolean {
  const context = document.createElement('canvas').getContext('2d')!;
  return ['serif', 'monospace'].every((other) => {
    const [mine, plain] = [`${FONT}, ${other}`, other].map((family) => {
      context.font = `${WEIGHT} 100px ${family}`;
      return context.measureText(TITLE).width;
    });
    return Math.abs(mine - plain) > 1;
  });
}

/**
 * titulo pintado en la pared, dentro de la escena: queda detras del personaje
 * y se refleja en el piso mojado como cualquier otro objeto del departamento.
 */
export class MenuTitle {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** alto dividido ancho del bloque de texto. */
  private proportion = 0.5;
  private width = 1;
  private readonly corner = new THREE.Vector3();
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
    // safari de iphone a veces avisa que la fuente esta y el lienzo todavia no la usa: manda lo que mide el texto.
    let isLoaded = false;
    for (let attempt = 0; attempt < RETRY.times && !isFontReady(); attempt++) {
      if (attempt > 0) await new Promise((resolve) => { window.setTimeout(resolve, RETRY.wait); });
      if (isLoaded) continue;
      try {
        document.fonts.add(await new FontFace(FONT, `url(${posterFont})`, { weight: String(WEIGHT) }).load());
        isLoaded = true;
      } catch {
        // sin red en este intento: se vuelve a pedir en el proximo.
      }
    }
    this.uniforms.uLetters.value = this.drawLetters();
  }

  /** rojo guarda la forma y verde la altura dentro del renglon, para saber desde donde cae la pintura. */
  private drawLetters(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    context.font = `${WEIGHT} 100px ${FONT}, ${FALLBACK}`;
    const font = `${WEIGHT} ${(100 * (TEXTURE_WIDTH - MARGIN.x * 2)) / context.measureText(TITLE).width}px ${FONT}, ${FALLBACK}`;
    context.font = font;
    const height = context.measureText(TITLE).actualBoundingBoxAscent * TITLE_STRETCH;
    canvas.width = TEXTURE_WIDTH;
    canvas.height = MARGIN.top + height + MARGIN.bottom;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const ramp = context.createLinearGradient(0, MARGIN.top, 0, MARGIN.top + height);
    ramp.addColorStop(0, '#00ff00');
    ramp.addColorStop(1, '#000000');
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = ramp;
    context.fillRect(0, MARGIN.top, TEXTURE_WIDTH, height + 1);
    context.fillStyle = '#ff0000';
    context.font = font;
    context.translate(MARGIN.x, MARGIN.top + height);
    context.scale(1, TITLE_STRETCH);
    context.fillText(TITLE, 0, 0);
    this.proportion = canvas.height / canvas.width;
    this.uniforms.uAspect.value = 1 / this.proportion;
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  }

  /** ubica el bloque por su esquina superior izquierda, en metros; el alto sale de la fuente ya cargada. */
  place(left: number, top: number, z: number, width: number): void {
    this.corner.set(left, top, z);
    this.width = width;
  }

  update(delta: number, time: number, painted: boolean, shown: boolean): void {
    const { uTime, uPaint, uOpacity, uGlint, uLetters } = this.uniforms;
    uTime.value = time;
    uOpacity.value = damp(uOpacity.value, Number(shown), 5, delta);
    // la pintura cae despacio: es lo primero que se mueve al entrar al menu.
    uPaint.value = damp(uPaint.value, painted ? COVER.paint : COVER.stage, 1.1, delta);
    uGlint.value.set(Math.sin(time * 0.31) * 0.45, 0.45 + Math.sin(time * 0.23) * 0.2);
    this.mesh.visible = uLetters.value !== null && uOpacity.value > 0.01;
    const height = this.width * this.proportion;
    this.mesh.scale.set(this.width, height, 1);
    this.mesh.position.set(this.corner.x + this.width / 2, this.corner.y - height / 2, this.corner.z);
  }

  /** cada visita al menu empieza con las letras limpias. */
  reset(visible: boolean): void {
    this.uniforms.uPaint.value = 0;
    this.uniforms.uOpacity.value = 0;
    this.mesh.visible = visible && this.uniforms.uLetters.value !== null;
  }
}
