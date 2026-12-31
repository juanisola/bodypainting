/** medidas y ajustes del personaje, en metros y segundos. */
export const PLAYER = {
  halfWidth: 0.34,
  height: 1.7,
  runSpeed: 7.2,
  groundAcceleration: 40,
  groundBrake: 46,
  groundTurn: 62,
  airAcceleration: 38,
  jumpSpeed: 15.2,
  gravityRising: 38,
  gravityFalling: 52,
  maxFallSpeed: 22,
  jumpCutFactor: 0.45,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  maxHealth: 100,
  invincibleTime: 1.4,
  hurtLockTime: 0.28,
  knockbackX: 7,
  knockbackY: 8,
  muzzleHeight: 1.3,
  muzzleReach: 0.35,
} as const;

/** ayudas al jugar con los dedos: sin relieve que guie, el pulgar llega unas centesimas tarde. */
export const TOUCH = { jumpBufferTime: 0.18, coyoteTime: 0.15, grip: 1.4, shotWindup: 0.04 } as const;

/** reglas de la transformacion a pintura negra. */
export const PAINT = {
  maxEnergy: 100,
  duration: 10,
  passiveGain: 2.5,
  droneGain: 25,
  pickupGain: 34,
  burstRadius: 5,
} as const;

/** vida que vuelve sola, por segundo; la espera depende de cada nivel y esta en difficulty.ts. */
export const REGEN = { rate: 6 } as const;

/** escudo sonoro: gasta la misma energia que la pintura, asi hay que elegir entre los dos. */
export const SHIELD = {
  /** energia minima para encenderlo; evita que parpadee con el medidor casi vacio. */
  minEnergy: 15,
  drain: 8,
  /** energia que cuesta cada punto de dano absorbido. */
  costPerDamage: 0.9,
  /** pausa entre golpes absorbidos: tocar una barrera no lo vacia en un instante. */
  hitInterval: 0.45,
} as const;

/** golpe cercano: reemplaza a la onda cuando hay algo al alcance; el escudo casi duplica la distancia. */
export const MELEE = { reach: 1.3, shieldReach: 2.4, damage: 3, paintDamage: 8, cooldown: 0.34, time: 0.36 } as const;

/** rebote en los drones boya: se alcanza de cualquier lado, porque en pleno salto no hay tiempo de darse vuelta. */
export const BOUNCE = { speed: 17, reach: 1.75, rest: 0.35 } as const;

/** comportamiento de un tipo de disparo. */
export interface ShotStats {
  readonly cooldown: number;
  readonly speed: number;
  readonly damage: number;
  readonly radius: number;
  readonly life: number;
  readonly piercing: boolean;
}

export const NORMAL_SHOT: ShotStats = {
  cooldown: 0.18, speed: 18, damage: 1, radius: 0.42, life: 0.75, piercing: false,
};

export const PAINT_SHOT: ShotStats = {
  cooldown: 0.13, speed: 24, damage: 3, radius: 0.72, life: 0.85, piercing: true,
};

/** segundos entre el toque y la onda: lo justo para que el cuerpo prepare el golpe. */
export const SHOT_WINDUP = 0.08;

/** mantener el boton carga el rayo; la demora distingue un toque de una carga. */
export const CHARGE = { delay: 0.2, time: 0.7, paintTime: 0.4, tapMemory: 0.16 } as const;

/** rayo cargado que sale de los dos parlantes. */
export const BEAM = {
  duration: 0.62,
  /** separacion entre golpes del mismo rayo. */
  pulseTime: 0.15,
  length: 11,
  /** velocidad con la que avanza la punta. */
  speed: 70,
  halfWidth: 0.34,
  paintHalfWidth: 0.52,
  damage: 5,
  paintDamage: 9,
  /** el retroceso frena la corrida y sostiene la caida mientras dura. */
  moveFactor: 0.3,
  gravityFactor: 0.3,
} as const;

/** dano de cada peligro. */
export const DAMAGE = { lightning: 25, barrier: 15, drone: 15, fall: 20, paint: 14, lash: 14 } as const;

export type EnemyShotKind = 'orb' | 'blade' | 'shock';

/** ataques a distancia: la esfera es de los drones; la media luna y la cresta, de la sombra. */
export const ENEMY_SHOTS: Readonly<Record<EnemyShotKind, {
  readonly speed: number; readonly life: number; readonly radius: number; readonly damage: number;
  /** medio ancho y medio alto del dibujo. */
  readonly width: number; readonly height: number;
}>> = {
  orb: { speed: 8.6, life: 2.2, radius: 0.18, damage: 10, width: 0.5, height: 0.5 },
  blade: { speed: 10, life: 2.1, radius: 0.42, damage: 14, width: 0.62, height: 0.78 },
  shock: { speed: 8.6, life: 1.9, radius: 0.34, damage: 14, width: 0.75, height: 0.8 },
};

/**
 * disparo de los drones: apuntan con un destello antes de tirar.
 * margin es lo que tienen que asomar en pantalla, en metros, y noticeTime lo que tardan en apuntar desde que se los ve.
 * cuanto apuntan y cuanto descansan depende del nivel.
 */
export const DRONE_ATTACK = { margin: 0.6, noticeTime: 0.1, range: 9, blindSpot: 1.1,
  /** no ataca desde mas alto que esto: es lo que se alcanza a golpear saltando. */
  height: 4.3,
} as const;

/** la sombra: medidas y movimiento. las fases de cada encuentro estan en shadowPlans.ts. */
export const SHADOW = {
  maxHealth: 100,
  halfWidth: 0.4,
  height: 1.9,
  walkSpeed: 3.4,
  /** mas lejos que esto no entra en un telefono parado: corre y ataca con lo que la trae de vuelta. */
  reach: 6.5,
  runSpeed: 6.4,
  dashSpeed: 17,
  gravity: 38,
  introTime: 1.9,
  staggerTime: 1.1,
  /** separacion minima entre golpes recibidos, para que la rafaga no la derrita. */
  hitInterval: 0.13,
} as const;

/** medidas del rayo; el aviso siempre precede a la descarga y su duracion depende del nivel. */
export const LIGHTNING = { strikeTime: 0.42, halfWidth: 0.55, height: 8 } as const;

/** limites del bucle principal. */
export const LOOP = { maxDelta: 1 / 30, maxElapsed: 1 / 4, physicsStep: 1 / 90 } as const;

/** encuadre de la camara lateral. */
export const CAMERA = {
  fov: 32,
  /** metros de alto que se ven en computadora y en un telefono acostado. */
  viewHeight: { desktop: 7.2, touch: 6 },
  /** metros de ancho garantizados con el telefono parado; con mas, el personaje queda diminuto. */
  minViewWidth: 5.4,
  /** parado se ve menos hacia los costados: la camara se adelanta menos para no perder al personaje. */
  lookAhead: { wide: 1.9, tall: 0.95 },
  /** parado los botones tapan la parte de abajo y sobra cielo: el encuadre se apoya mas cerca del piso. */
  heightOffset: { wide: 1.5, tall: 0.75 },
  duelZoom: 1.45,
  tilt: 1.15,
  minX: -4,
} as const;

/** encuadre de cerca fuera de la portada: controles, ascensor y cierre. */
export const CLOSE_FRAME = {
  wide: { distance: 4.1, height: 0.93, shift: 0 },
  tall: { distance: 7.2, height: 0.45, shift: 0 },
} as const;

/** encuadre de la portada; low es el telefono acostado, con la barra de opciones tapando los pies. */
export const MENU_FRAME = {
  wide: { distance: 4.1, height: 0.93, shift: -0.72 },
  low: { distance: 3.7, height: 1.12, shift: -0.35 },
  tall: { distance: 4.5, height: 1.06, shift: 0 },
} as const;
