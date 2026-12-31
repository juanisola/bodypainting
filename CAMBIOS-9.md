# Versión 9.3.2

El menú Niveles pasa a ser una lista de canciones.

- Cada nivel ocupa una fila: nombre a la izquierda, sus tres notas y sus tres coleccionables en columnas. Vale para la computadora y para el teléfono parado, donde la lista reemplaza a las bocinas de esa pantalla.
- Con el teléfono acostado no hay alto para filas: se conservan las bocinas, con los íconos algo más grandes.
- Las notas salen de la tarjeta del mejor tiempo, porque ya se ven en cada fila.
- Corrige un error de la 9.3.0: en el teléfono, un toque justo sobre los íconos de un nivel no lo abría.
- Archivos: `score.css`, `menu-small.css`, `MainMenu.ts`.

# Versión 9.3.1

Chupetín nuevo, según una imagen del videoclip.

- `src/entities/glitterLollipop.ts`: bola de brillantina violeta con costura entre las dos mitades, cuello y palito blanco. Reemplaza al caramelo plano con espiral, que se quita de `treasureMeshes.ts`.
- Cada escama brilla según su inclinación, sin texturas nuevas. De lejos las más finas se apagan para que no titilen.
- Su ícono (`ScoreBadge.ts`) tiene la misma forma. Posiciones, alcance y reglas no cambian.

# Versión 9.3.0

Tres notas musicales y tres coleccionables por nivel.

**Notas** (`src/core/score.ts`, `Run.ts`)

| Nota | Se gana |
|---|---|
| Llegar | Al terminar el nivel |
| Jugar bien | Al terminarlo desde el inicio con pocos golpes o caídas: Azoteas 3, Marea negra 4, Apagón 4, Ensayo general 6 (`hitLimit`) |
| Explorar | Al terminarlo con los tres coleccionables encontrados |

- Se suman entre partidas y no se pierden. Se guardan por nivel y por modo; si el modo baja en plena partida, cuenta el más fácil.
- Un reintento desde un descanso da la primera y la tercera. La práctica de "Jefa final" no da notas.

**Coleccionables** (`Treasure.ts`, `treasureMeshes.ts`, `beadedHeadphones.ts`)

- Un chupetín violeta, los auriculares de cuentas del videoclip y un reproductor mp3 violeta oscuro en cada nivel, siempre fuera del camino corto. Las posiciones están en `treasures`, en los datos de cada nivel.
- Llevan un destello claro con rayos; las recargas conservan su aro. Se guardan al tocarlos, aunque después se pierda, y no vuelven a aparecer en ese modo.
- El reproductor es un diseño propio.

**Pantallas** (`ScoreBadge.ts`, `score.css`)

- Al ganar se ven las tres notas y qué faltó para cada una.
- En Niveles, el teléfono muestra notas y coleccionables debajo de cada nombre. En la computadora la lista no cambia: aparecen en la tarjeta del mejor tiempo.

# Versión 9.2.3

Drones más lentos en Azoteas, para que la dificultad suba de a poco (`src/level/difficulty.ts`). Tiempos en Medio; los otros modos los multiplican como antes.

| Drones: apuntan y descansan | Azoteas | Marea negra | Apagón | Ensayo general |
|---|---|---|---|---|
| Antes | 0,42 y 1,3 s | 0,40 y 1,2 s | 0,38 y 1,1 s | 0,35 s y al pulso |
| Ahora | 0,70 y 2,6 s | 0,60 y 1,9 s | 0,48 y 1,4 s | 0,35 s y al pulso |

Los de Azoteas son los del documento de progresión. Marea negra y Apagón quedan a mitad de camino hacia Ensayo general, que no cambia: con los valores anteriores, el segundo nivel disparaba de golpe el doble de rápido. La velocidad de los disparos es la misma. Reemplaza a la decisión de la 9.0.0.

# Versión 9.2.2

Auditoría de código sin uso, memoria y costo de dibujo. No cambia nada de lo que se ve ni de cómo se juega.

**Memoria**

- Cada nivel extra visitado quedaba armado para siempre. Ahora se suelta al salir, junto con su pelea y su memoria de video (`World.ts`, `Encounter.ts`, `src/render/release.ts`, archivo nuevo). Tras visitar los cuatro, el juego llegaba a 82 MB y ahora queda entre 54 y 60 según el nivel; al volver al principal, 46 (antes seguía en 82). Volver a armar un nivel lleva unos 50 ms en la computadora de prueba.
- Los índices de los niveles armados usan la mitad de memoria cuando alcanza (`ModuleKit.ts`).

**Dibujo**

- Las ondas sónicas libres se mandaban igual a la placa de video: 80.640 triángulos por cuadro aunque no hubiera ningún disparo. Ahora solo van las que están en vuelo (`Projectiles.ts`, `EnemyShots.ts`).
- Los materiales transparentes de dos caras de disparos y peligros se rearmaban en todos los cuadros (`forceSinglePass`).
- El color de los disparos se prepara en la carga y no con el primer tiro.
- El nivel que no se juega sale de la escena: ya no se recorren sus objetos.

**Código sin uso**

- Dos constantes y seis tipos que se exportaban sin que nadie los usara afuera dejan de exportarse.
- Los carteles pedían la fuente Michroma, que el juego nunca incluyó. Se quita el nombre.
- Sin archivos, recursos, estilos, eventos ni materiales sobrantes, y sin bloques repetidos.

# Versión 9.2.1

Título del menú (`src/menu/MenuTitle.ts`): en el iPhone podía aparecer con la letra con remates del sistema. El título se pinta una sola vez y Safari a veces avisa que la fuente está lista antes de poder usarla. Ahora el juego carga la fuente por su cuenta, comprueba que esté en uso antes de pintar y reintenta si falla. Sin archivos agregados, borrados ni renombrados.

# Versión 9.2.0

## Modos de dificultad

Historia, Fácil, Medio y Difícil, en la primera sección de Ajustes, desde el menú y desde la pausa. Medio usa los mismos valores de la 9.1.0 y viene elegido.

- La tabla está en `src/level/modes.ts` y `difficulty.ts` la aplica sobre los valores de cada nivel, sin reiniciar la partida.
- Cambian: daño recibido y a los jefes, recuperación de la vida, invencibilidad tras un golpe, aviso y ritmo de los rayos, puntería y pausa de los drones, velocidad de los disparos y de la marea, pausas de los jefes, duración de los carteles y margen para saltar.
- En cualquier modo el rayo avisa al menos 0,6 segundos y el dron apunta al menos 0,35. En La Maraña, dos cables nunca salen con menos de 0,85 segundos entre sí.
- Las marcas se guardan por modo. Las de antes quedan en Medio.
- Ensayo general conserva el pulso de la música en todos los modos.

## Velocidad de Emilia

Corre a 6 metros por segundo en lugar de 7,2, en todos los modos. El salto sube lo mismo y llega algo menos lejos. Por eso:

- La primera fila de rayos de Ensayo general se junta: sigue avanzando al paso de la carrera.
- La corriente que deja un rayo en Apagón dura 2,3 segundos en lugar de 2.
- La sombra corre a 5,4 en lugar de 6,4.

## Pantalla que se deslizaba en el iPhone

Un dedo podía arrastrar la página entera hacia arriba y dejar la pantalla negra. Ahora el arrastre se cancela en la partida y en los menús; solo se deslizan las listas largas. Si la página se corre igual, vuelve sola (`src/core/viewport.ts`).

Archivos agregados: `src/level/modes.ts` y `src/ui/DifficultyPicker.ts`. Ninguno borrado ni renombrado.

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

## 9.3.3

- Carteles del fondo: DISCO azul pasa a .MPEG, HOTEL rosa a PASARELLA, BAR 24 a FACTS con .MP3, VINILOS a KILL BILL y PINTURA a ICONIC.
- Apagón: los carteles que sirven de piso llevan canciones de "¿Tú crees en mí?" y ".mp3". Los avisos usan los mismos nombres.

## 9.4.0

- Tres carteles publicitarios separados en cada uno de los cuatro niveles, con los pósters de BODYPAINTING (`src/level/Billboard.ts`, imágenes en `src/assets/posters/`). En Apagón quedan a oscuras hasta que vuelve la luz.
