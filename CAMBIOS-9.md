# Versión 9.9.0

Los dedos dejan de moverse en bloque: cada mano descansa, se acomoda y actúa por su cuenta.

- El pulgar descansa junto al índice. Antes salía siempre duro y en ángulo recto.
- De pie, la mano ya no oscila todo el tiempo: se acomoda cada tanto, una mano por vez. Empieza un dedo, los vecinos lo siguen y después queda casi quieta (`motion/RestingHands.ts`). El pulgar lleva su propio reloj y la mano del lado que carga el peso cuelga más recogida.
- Cada gesto dobla el nudillo y la falange del medio en distinta proporción: antes todos repetían la misma curva.
- En las animaciones: puño flojo al correr, dedos recogidos al subir y abiertos al caer, rebote al aterrizar, garra al cargar, mano que se abre de sorpresa y después se encoge con el daño. En el golpe solo se abre la mano que pega.
- En el menú hay un gesto nuevo, mostrar las uñas. Al tocarse el pelo los dedos entran abiertos y se cierran sobre el mechón.
- Los dedos del baile calcados del video no cambiaron. Sí cambia el balanceo que sigue al final.
- Archivos nuevos: `motion/RestingHands.ts` y `motion/HandActing.ts`. Cambiados: `CharacterAnimator.ts` y, en `motion/`, `FingerMotion.ts`, `gripShapes.ts`, `StanceMotion.ts`, `CombatMotion.ts`, `PoseWriter.ts`, `curves.ts` y `danceSteps.ts`.

# Versión 9.8.0

Codos, rodillas y hombros conservan su forma al doblarse.

- Cada codo, rodilla y hombro tiene un hueso intermedio que gira la mitad que la articulación (`character/HelperBones.ts`). Antes la piel se repartía directo entre dos huesos y el codo doblado se aplastaba.
- La piel del cuerpo suma vértices solo alrededor de codos y rodillas (`character/refineJoints.ts`): la malla del juego tenía muy pocos ahí y la articulación terminaba en punta.
- En el hombro el cambio actúa solo del lado de afuera. En la axila daba un bulto.
- La cadera quedó como estaba: a los ángulos del juego no se deforma.
- Se arma al cargar, así que vale para los dos vestuarios, la pintura negra, el menú y la jefa, y para cualquier vestuario nuevo. Los modelos y `dance.bin` no cambiaron.
- Cambiados: `CharacterModel.ts`, `CharacterAnimator.ts` y `Outfit.ts`.

# Versión 9.7.2

Los dos vestuarios ocupan un solo lugar en Tu look.

- Una sola opción muestra el vestuario puesto, con una flecha a cada lado. Se cambia tocándola, con las flechas de los lados, con Enter o con izquierda y derecha del teclado.
- Con la pintura negra a la vista, tocar el nombre vuelve a ese vestuario y las flechas pasan al otro.
- Archivo nuevo: `ui/OutfitPicker.ts`. Cambiados: `MainMenu.ts`, `index.html`, `menu.css` y `menu-small.css`.

# Versión 9.7.1

Segunda ronda de optimización, sobre técnicas recomendadas para WebGL en teléfonos.

- Una sola pasada final suma el resplandor, ajusta el tono y termina el color (`render/FramePasses.ts` y `gradePass.ts`). Antes eran dos pasadas a pantalla completa más y una segunda imagen con suavizado en memoria de video: en un monitor 1080p con el perfil alto eran unos 110 MB, y en un teléfono unos 20 MB (cálculo, no medido).
- La profundidad de la escena ya no se copia al resolver el suavizado, y el lienzo no reserva la suya.
- Las luces puntuales apagadas o lejanas no se calculan en cada pixel (`render/lightSkip.ts`).
- El cielo se dibuja después de lo sólido, así sus nubes solo se calculan donde se ven.
- Medido sin placa de video: el cuadro tarda entre 1 % y 12 % menos según el nivel y el perfil. Las capturas antes y después difieren en menos del 0,3 % de los pixeles. Los cuadros por segundo en un equipo real no se midieron.
- Archivos nuevos: `render/FramePasses.ts` y `render/lightSkip.ts`. Cambiados: `GameRenderer.ts`, `gradePass.ts` y `Sky.ts`.

# Versión 9.7.0

Vestuario y maquillaje principales rehechos desde las fotos de estudio.

- El vestuario principal (Escenario) se rehizo desde las fotos de estudio: corpiño de cuero con costuras y parlantes de vinilo con centro de aluminio, correas largas con ojales y argolla, hebras de mostacilla con auriculares de cristales, collar de dos gotas, hombreras de avestruz violeta con puntas negras, faja de cuentas con flores facetadas, tiras tejidas y de lentejuela, ligas con broche, medias casi opacas, guantes de tul con recortes bordeados de cristales, uñas violetas con strass, anillos y botines abiertos.
- Maquillaje nuevo: ahumado gris, brillo lila bajo las pestañas y en el lagrimal, rubor coral alto y labios durazno con contorno ciruela. Las facciones no cambiaron.
- La pintura negra usa el mismo corpiño, los mismos zapatos y las mismas uñas nuevas. El aro de los parlantes queda casi apagado y se enciende al cargar, al disparar y al pintarse.
- Los dos vestuarios comparten ahora el mismo mecanismo: `Outfit.ts` y `outfitAssets.ts` reemplazan a `GalaOutfit.ts` y `galaAssets.ts`. Cada uno vive en su carpeta, `assets/character/stage/` y `assets/character/gala/`.
- De lejos se tallan menos cuentas: el principal dibuja lo mismo que antes y Pedrería cerca de un 9 % menos.
- Archivos borrados: `GalaOutfit.ts`, `galaAssets.ts`, `gala/gala.glb`, `gala/plumes.webp`, `body-stage.webp`, `body-finish.webp`, `head-stage.webp` y `head-fine.webp`.

# Versión 9.6.1

Optimización del dibujo. La imagen principal no cambia.

- La sombra y el reflejo del piso dibujan a los personajes con una malla de cerca de un tercio de los triángulos, que usa los mismos vértices (`character/passDetail.ts`). Se calcula al cargar.
- Cada dron pasa de diez mallas a seis, y solo dos proyectan sombra. Las geometrías se comparten entre drones.
- Sin partículas vivas no se suben sus datos a la placa ni se dibujan.
- Medido en el contenedor contando lo que se le pide a la placa: entre 18 % y 37 % menos triángulos por cuadro según el lugar, y en Marea negra hasta 32 pedidos de dibujo menos. Los cuadros por segundo en una placa real no se midieron.
- Archivos nuevos: `character/passDetail.ts` y `meshopt.d.ts`. Cambiados: `CharacterModel.ts`, `GalaOutfit.ts`, `assets.ts`, `Reflection.ts`, `Particles.ts` y `Drone.ts`.

# Versión 9.6.0

Segundo vestuario de Emilia: pedrería, boa magenta y pollera de plumas.

- Se elige en el menú, en Tu look: Escenario o Pedrería. Queda guardado y se usa en los cuatro niveles y en el baile final.
- Maquillaje propio con cristales en la cara. En el abdomen lleva la nota musical de glitter violeta, con su estrella, calcada de la foto. El pelo es el mismo.
- Con este vestuario el ataque sale de la piedra violeta de cada copa, que se enciende al cargar el rayo.
- Pintura negra funciona igual: la pintura baja, cubre la ropa y al terminar vuelve el vestuario elegido.
- Las piedras se tallan al cargar a partir de una lista (`gemCutter.ts`): con más detalle en el menú de la PC y más simples en partida y en el teléfono.
- El vestuario se descarga recién cuando se elige.
- Las mallas del archivo único viajan con gzip para que no pase de 25 MB.
- Archivos nuevos: `assets/character/gala/`, `GalaOutfit.ts`, `galaAssets.ts`, `gemCutter.ts`, `outfits.ts`, `Wardrobe.ts`, `gameStates.ts` y `core/models.ts`.
- Archivos cambiados: `index.html`, `Game.ts`, `MainMenu.ts`, `MenuStage.ts`, `settings.ts`, `CharacterModel.ts`, `characterAssets.ts`, `characterMaterials.ts`, `characterShader.ts`, `worldAssets.ts` y `buildStandalone.mjs`. Ninguno borrado.

# Versión 9.5.5

Manos y dedos del baile calcados del video de Emilia.

- Cada cuadro de `dance.bin` trae ahora los dedos de las dos manos: nudillo, falange del medio y abanico, leídos del video. También el giro de muñeca y antebrazo.
- Puños, manos abiertas en el pecho y en los costados, y manos cruzadas en la estocada siguen el momento en que ella los hace.
- Donde su mano queda tapada o sale movida no hay lectura: se une con lo más cercano o quedan los gestos del juego.
- La mano que sale de al lado de la cabeza ya no pega un salto (`ArmGuard.ts`).
- La mano izquierda del modelo está esculpida con los dedos echados hacia atrás. En el baile se compensa.
- Archivos: `dance.bin`, `handCapture.ts` (nuevo), `danceClip.ts`, `MotionClip.ts`, `DanceMotion.ts`, `FingerMotion.ts`, `ArmGuard.ts`, `CharacterAnimator.ts`.

# Versión 9.5.4

Todo el juego a 120 pulsos por minuto, como la canción, y salida de la estocada más natural.

- Música y baile pasan de 122 a 120 en Azoteas, Marea negra y Apagón. Ensayo general ya estaba a 120, y es el único con peligros que van a tempo. El baile conserva la velocidad del video.
- De la estocada sale girando con los dos pies apoyados: junta el izquierdo, gira, y recién entonces lo lleva atrás. Antes esa pierna quedaba colgando durante toda la vuelta.
- La vuelta empieza antes y dura dos pulsos, con el peso pasando de un pie al otro.
- Archivos: `dance.bin`, `danceSteps.ts`, `MusicLoop.ts`, `AudioEngine.ts` y los niveles `index.ts`, `tide.ts`, `blackout.ts`.

# Versión 9.5.3

Entrada al ascensor sin atravesar el marco y baile más justo con la música.

- Si el cierre empieza de costado al ascensor, primero se pone enfrente y después entra. Antes iba en línea recta y cruzaba la columna.
- Sube el escalón al pisarlo, en vez de aparecer más alta desde la azotea.
- El baile arranca con el golpe o apenas después, nunca antes, y la captura se adelanta 0,075 segundos: las frenadas llegaban tarde respecto del bombo.
- Archivos: `Finale.ts`, `Exit.ts`, `Elevator.ts`, `SpotMark.ts`, `DanceMotion.ts`.

# Versión 9.5.2

Vuelve la estocada de espaldas del video, refinada, y los hombros acompañan a los brazos.

- La estocada tiene las piernas abiertas y los brazos cruzados arriba, como en el video. El pecho queda alineado con la cadera: la torsión venía de ahí.
- Se sale con media vuelta sobre el pie derecho mientras el izquierdo pasa por detrás. El baile pasa de 34 a 35 pulsos.
- Hombros en todo el baile: suben cuando el brazo sube, se adelantan cuando se estira al frente y marcan el pulso cuando el brazo está bajo.
- Archivos: `dance.bin`, `danceSteps.ts`, `DanceMotion.ts` y `ShoulderRhythm.ts` (nuevo).

# Versión 9.5.1

La vuelta de los pulsos 12 a 14 del baile se veía torcida: el torso iba para un lado y la cadera para el otro, con las piernas cruzadas.

- Ahora es un giro continuo sobre el pie derecho: el izquierdo lo rodea en dos pasos, los brazos suben y el derecho baja por el costado.
- Se quitó la estocada de espaldas del video, que obligaba a frenar y destorcerse.
- Al caer, la cadera acompaña a las piernas.
- Archivos: `dance.bin`, `danceSteps.ts` (lugar de arranque).

# Versión 9.5.0

Baile final rehecho: pasos unidos y pies que pisan.

- `dance.bin` se volvió a calcular sobre el mismo video, con las medidas actuales del cuerpo. El anterior era de antes de la 7.4, con piernas más cortas, y por eso los pies resbalaban.
- Las uniones tienen pasos propios: abre las piernas antes de empezar, gira sobre un pie donde el video salta la parte del piso, baja la pierna de la patada y vuelve de frente al terminar. El baile pasa de 29 a 34 pulsos.
- Los pies que viajan se levantan y los de apoyo quedan quietos. El salto a piernas abiertas despega del piso, como en el video.
- La cabeza sigue el cabeceo del video.
- El balanceo de cierre sigue donde terminó el baile, en vez de volver deslizándose al centro.
- La altura de la cadera sale de la captura (`DanceMotion.height`): medirla cuadro a cuadro daba un golpe en cada cambio de pierna.
- Si el navegador frena el audio, el baile arranca igual a los 0,7 segundos. Antes esperaba el golpe de la música sin límite propio.
- Archivos: `dance.bin`, `danceSteps.ts`, `DanceMotion.ts`, `CharacterAnimator.ts`, `MotionClip.ts`, `Finale.ts`.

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
