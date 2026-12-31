/** caja alineada a los ejes en el plano de juego. */
export interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** superficie con la que chocan los cuerpos. */
export interface Solid extends Box {
  /** si es verdadero solo sostiene desde arriba. */
  readonly oneWay: boolean;
  /** suelo al que se puede volver despues de caer. */
  readonly firm: boolean;
  active: boolean;
  /** desplazamiento del ultimo paso, para arrastrar a quien este encima. */
  deltaX: number;
  deltaY: number;
}

/** cuerpo dinamico; x es el centro e y la altura de los pies. */
export interface Body {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  readonly halfWidth: number;
  readonly height: number;
  ground: Solid | null;
}

const SKIN = 0.001;

export const createSolid = (minX: number, top: number, width: number, height: number, oneWay: boolean, firm = !oneWay): Solid => ({
  minX, maxX: minX + width, minY: top - height, maxY: top, oneWay, firm, active: true, deltaX: 0, deltaY: 0,
});

/** indica si un cuerpo toca una caja. */
export const bodyTouchesBox = (body: Body, box: Box): boolean =>
  body.x + body.halfWidth > box.minX && body.x - body.halfWidth < box.maxX
  && body.y + body.height > box.minY && body.y < box.maxY;

/** indica si un circulo toca una caja. */
export function circleTouchesBox(x: number, y: number, radius: number, box: Box): boolean {
  const offsetX = x - Math.max(box.minX, Math.min(x, box.maxX));
  const offsetY = y - Math.max(box.minY, Math.min(y, box.maxY));
  return offsetX * offsetX + offsetY * offsetY < radius * radius;
}

/** indica si un circulo toca un cuerpo. */
export function circleTouchesBody(x: number, y: number, radius: number, body: Body): boolean {
  const offsetX = x - Math.max(body.x - body.halfWidth, Math.min(x, body.x + body.halfWidth));
  const offsetY = y - Math.max(body.y, Math.min(y, body.y + body.height));
  return offsetX * offsetX + offsetY * offsetY < radius * radius;
}

function moveHorizontally(body: Body, solids: readonly Solid[], distance: number): void {
  body.x += distance;
  for (const solid of solids) {
    if (!solid.active || solid.oneWay || !bodyTouchesBox(body, solid)) continue;
    const pushLeft = body.x < (solid.minX + solid.maxX) / 2;
    body.x = pushLeft ? solid.minX - body.halfWidth - SKIN : solid.maxX + body.halfWidth + SKIN;
    body.velocityX = 0;
  }
}

function moveVertically(body: Body, solids: readonly Solid[], distance: number): void {
  const previousFeet = body.y;
  body.y += distance;
  body.ground = null;
  for (const solid of solids) {
    if (!solid.active || !bodyTouchesBox(body, solid)) continue;
    // las pasarelas ignoran a quien sube: solo cuentan si los pies venian de arriba.
    // si la plataforma subio en este paso se compara con la altura que tenia antes.
    const cameFromAbove = previousFeet >= solid.maxY - Math.max(solid.deltaY, 0) - SKIN * 2;
    if (distance <= 0 && (cameFromAbove || !solid.oneWay)) {
      body.y = solid.maxY;
      body.velocityY = 0;
      body.ground = solid;
    } else if (distance > 0 && !solid.oneWay) {
      body.y = solid.minY - body.height - SKIN;
      body.velocityY = 0;
    }
  }
}

/** sigue a la plataforma movil que sostiene al cuerpo. */
export function followGround(body: Body): void {
  if (!body.ground) return;
  body.x += body.ground.deltaX;
  body.y += body.ground.deltaY;
}

/**
 * mueve el cuerpo resolviendo un eje por vez:
 * separar los ejes evita engancharse en las uniones entre cajas.
 */
export function moveBody(body: Body, solids: readonly Solid[], delta: number): void {
  moveHorizontally(body, solids, body.velocityX * delta);
  moveVertically(body, solids, body.velocityY * delta);
}
