import type * as THREE from 'three';

/** ajustes que cambian de verdad el costo de un cuadro; cero apaga el efecto. */
export interface GraphicsSettings {
  /** tope de pixeles del lienzo por cada pixel logico de la pantalla. */
  readonly resolution: number;
  /** lado del mapa de sombras. */
  readonly shadows: number;
  /** muestras del suavizado de bordes. */
  readonly samples: number;
  /** tamano del reflejo del piso respecto de la pantalla. */
  readonly reflection: number;
  /** tamano del resplandor de neones y ataques. */
  readonly glow: number;
  /** parte de las particulas que se emiten. */
  readonly particles: number;
}

export type ProfileName = 'low' | 'medium' | 'high';

/** las sombras nunca se apagan en un perfil: la del personaje ayuda a calcular donde cae. */
export const PROFILES: Readonly<Record<ProfileName, GraphicsSettings>> = {
  low: { resolution: 1, shadows: 512, samples: 0, reflection: 0, glow: 0, particles: 0.5 },
  medium: { resolution: 1.5, shadows: 1024, samples: 2, reflection: 0.35, glow: 0.5, particles: 0.8 },
  high: { resolution: 1.75, shadows: 2048, samples: 4, reflection: 0.55, glow: 1, particles: 1 },
};

/** hasta donde puede recortar la resolucion el ajuste automatico: en bajo importa mas la fluidez que la nitidez. */
export const MIN_SCALE: Readonly<Record<ProfileName, number>> = { low: 0.4, medium: 0.76, high: 0.55 };

const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;
/** placas integradas viejas: mueven el juego, pero no el perfil alto. */
const MODEST = /intel.*(hd|uhd)|mali-[4t]|adreno.*\b[3-5]\d\d\b|powervr/i;

/** lo que se sabe del equipo antes de dibujar el primer cuadro. */
export interface GraphicsDevice {
  readonly name: string;
  /** el navegador dibuja con el procesador porque no puede usar la placa de video. */
  readonly isSoftware: boolean;
  readonly recommended: ProfileName;
}

export function inspectDevice(webgl: THREE.WebGLRenderer, isTouch: boolean): GraphicsDevice {
  const context = webgl.getContext();
  // firefox entrega el nombre real en RENDERER y avisa que la extension va a desaparecer.
  const extension = context.getExtension('WEBGL_debug_renderer_info');
  const name = String(context.getParameter(extension?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER) ?? '');
  const isSoftware = SOFTWARE.test(name);
  const recommended = isSoftware ? 'low' : isTouch || MODEST.test(name) ? 'medium' : 'high';
  return { name, isSoftware, recommended };
}

/** perfil siguiente hacia abajo, o nulo si ya es el mas liviano. */
export function lighterProfile(name: ProfileName): ProfileName | null {
  return name === 'high' ? 'medium' : name === 'medium' ? 'low' : null;
}
