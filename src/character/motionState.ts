/** datos del cuerpo que determinan la pose; quien lo mueve los completa en cada cuadro. */
export interface MotionState {
  grounded: boolean;
  /** velocidad horizontal relativa al maximo, entre cero y uno. */
  speed: number;
  /** cambio de velocidad relativo: positivo al arrancar, negativo al frenar. */
  thrust: number;
  velocityY: number;
  /** velocidad real en metros por segundo vista desde el cuerpo: costado y frente. */
  driftX: number;
  driftZ: number;
  /** giro del cuerpo en radianes por segundo. */
  spin: number;
  /** anticipo del disparo, entre cero y uno: los hombros van atras antes de soltar. */
  windup: number;
  /** intensidad del ultimo disparo, entre cero y uno. */
  recoil: number;
  /** carga acumulada en los parlantes, entre cero y uno. */
  charge: number;
  beaming: boolean;
  /** golpe cercano en curso: uno al soltarlo y cero cuando el brazo ya volvio. */
  strike: number;
  /** escudo encendido: la mano libre lo sostiene. */
  shielding: boolean;
  hurt: boolean;
  transforming: boolean;
  /** posa para quien mira, como en la portada: busca la camara con los ojos. */
  presenting: boolean;
  /** baile del ascensor: negativo mientras no empieza, despues cuenta segundos. */
  danceTime: number;
}

export const createMotion = (): MotionState => ({
  grounded: true, speed: 0, thrust: 0, velocityY: 0, driftX: 0, driftZ: 0, spin: 0,
  windup: 0, recoil: 0, charge: 0, beaming: false, strike: 0, shielding: false, hurt: false, transforming: false, presenting: false, danceTime: -1,
});
