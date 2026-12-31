# Versión 9.1.0

Rodete nuevo para "Pintura negra", hecho según las fotos de referencia.

- Rodete alto y despeinado: mechones finos que se enroscan, puntas sueltas y una base que sale de la cabeza.
- Raya al medio, flequillo largo que enmarca la cara, volumen a los costados y pelitos en sienes y nuca.
- Usa la misma textura, relieve y brillo que la melena; se elimina `hair.webp`, que ya no hace falta.
- La melena suelta, la cara, el cuerpo y los niveles no cambian.

# Versión 9.0.0

Progresión de dificultad y un encuentro por nivel. El orden de los niveles y el menú no cambian: "Jugar" sigue abriendo Azoteas.

## Qué se quita o se reemplaza

- Azoteas pierde tres drones (los de x 73,8, 88 y 109,5) y las bobinas de la pelea.
- La pelea completa contra la sombra pasa de Azoteas a Ensayo general. En Azoteas queda una versión débil que escapa.
- "Jefa final", en Niveles, abre ahora la pelea de Ensayo general.

## Dificultad por nivel (`src/level/difficulty.ts`)

| | Azoteas | Marea negra | Apagón | Ensayo general |
|---|---|---|---|---|
| Rayos: ritmo y aviso | 0,75 y 0,70 s | 0,72 y 0,70 s | 0,68 y 0,65 s | al pulso y 0,60 s |
| Drones: apuntan y descansan | 0,42 y 1,3 s | 0,40 y 1,2 s | 0,38 y 1,1 s | 0,35 s y al pulso |
| La vida empieza a volver | 4 s | 5 s | 5 s | 7 s |

El documento proponía drones más lentos en Azoteas. Se conservan los de la 8.2.3, que se habían pedido más rápidos, y desde ahí solo suben.

## Azoteas

La sombra débil tiene tres ataques, saca 14 puntos por golpe y al 66 % de la vida se deshace en humo.

## Marea negra

- Un dron que dispara en el zigzag y un dron celeste que se mueve.
- Cinco rayos en lugar de tres, último tramo más rápido y balcones finales más angostos.
- La sombra persigue desde los drones celestes finales hasta la azotea (`ShadowStalker.ts`). Siempre aparece de un lado que se ve.

## Apagón

- Cinco drones en lugar de uno, cada uno cerca de un tablero.
- Carteles con tiempo: 5,5, 6,5 y 7,5 segundos.
- Una barrera con el fusible en alto: se alcanza saltando desde el cartel LUNA.
- La Maraña (`CableTangle.ts`, `TangleBody.ts`, `CableLash.ts`): 30 ondas en tres rondas; el rayo cargado vale cinco. Al caer vuelve la luz y la sombra se va hacia el escenario.

## Ensayo general

- Los drones disparan en los pulsos dos y cuatro, las plataformas finales saltan en cada pulso y hay una segunda fila de rayos.
- La sombra completa en la última azotea: básicos, rayos en fila, pintura con drones celestes y, a oscuras, reflejos con carteles de refugio.

## Reglas nuevas

- Un dron no ataca desde más alto de lo que se alcanza a golpear saltando.
- La pintura de las peleas (`PaintPool.ts`) moja el piso 1,5 segundos antes de lastimar.

## Archivos agregados

`src/level/difficulty.ts`, `src/level/PaintPool.ts`, `src/core/Encounter.ts` y, en `src/boss/`: `Boss.ts`, `ArenaStage.ts`, `shadowPlans.ts`, `ShadowStalker.ts`, `CableTangle.ts`, `CableLash.ts`, `TangleBody.ts` y `tangleShader.ts`. Ninguno borrado ni renombrado.
