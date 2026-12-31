# Versión 7.6.3

- Drones: esperan a que se los vea por primera vez y después siguen atacando aunque queden fuera de la pantalla, dentro de su alcance (`Drone.ts`).
- Jefa: también ataca cuando queda lejos o fuera de la pantalla. Desde ahí usa la embestida y el salto, que la traen de vuelta, así no se pierde de vista (`ShadowBoss.ts`, `shadowMoves.ts`).
- Sin archivos agregados, borrados ni renombrados.

# Versión 7.6.2

Dos errores de la pelea final que aparecían en el teléfono.

- La jefa desaparecía: la arena no tenía cierre del lado derecho y se podía pasar de largo hasta el borde de la azotea, lejos de ella. Ahora la pelea se cierra con una cortina de rayos de cada lado, que se apagan al ganar (`ArenaGate.ts`, `Level.ts`, `World.ts`).
- Encuadre: con el teléfono parado, la cámara reparte la pantalla entre las dos (`CameraRig.ts`, `Game.ts`).
- La jefa corre si queda lejos y recién ataca cuando se la ve (`reach` y `runSpeed` en `gameConfig.ts`, `ShadowBoss.ts`).
- Control trabado: si el teléfono no avisaba que el dedo se levantó, la palanca quedaba apretada y no aceptaba otro dedo. Ahora se suelta sola y siempre manda el último toque; los botones también (`TouchControls.ts`).
- Sin archivos agregados, borrados ni renombrados.

# Versión 7.6.1

El pelo largo se mueve sin tirones. La forma del pelo, los modelos y las texturas no cambian.

- Mechones de adelante: al bailar, girar o rozar los brazos cambiaban de velocidad de golpe. Ahora cada mechón alcanza su lugar con una curva suave (`SpringChains.ts`).
- Choques: el pelo sale un poco más rápido de los brazos, para compensar ese retraso. La falda y los flecos se mueven igual que antes.
- Sin archivos agregados, borrados ni renombrados.

# Versión 7.6.0

Pelo largo y lacio nuevo para el look del videoclip. La cara, el cuerpo, la ropa y el rodete de "Pintura negra" no cambian.

- Forma: mechones gruesos que nacen en la raya, se levantan del cráneo y se pisan entre sí, con otras capas por dentro que dan volumen real.
- Raíz: en la frente las hebras salen de la piel y se peinan hacia atrás, así el pelo no se ve flotando.
- Movimiento: los mechones de adelante tienen dos huesos más por lado (`hairL5`, `hairL6`, `hairR5`, `hairR6`). El pelo tiene topes propios contra cintura, busto y brazos; la falda usa los de antes (`skeletonSpec.ts`, `BodyColliders.ts`, `SpringChains.ts`).
- Brillo: el de la melena suelta es menos gris y se apaga en los surcos (`characterShader.ts`).
- Se reemplazan `emilia.glb`, `emilia-menu.glb`, `shadow.glb`, `melena.webp`, `melena-fine.webp` y `melena-normal.webp`. Sin archivos agregados, borrados ni renombrados.

# Versión 7.5.1

Retoque de forma sobre la cara de la 7.5.0. Ojos, cejas, nariz, labios, maquillaje y texturas quedan como estaban.

- Papada: el piso de la boca caía hacia el cuello. Se levantó hasta 9 mm y ahora el borde de la mandíbula es una sola línea limpia.
- Marcas de expresión: se alisaron los pliegues de la nariz a la boca, los costados de la boca y las ondas de la mejilla.
- Labio de abajo: se quitó una mella que estaba de un solo lado.
- Se reemplazan `emilia.glb` y `emilia-menu.glb`. Sin archivos agregados, borrados ni renombrados.

# Versión 7.5.0

Cara nueva de Emilia, modelada en Blender sobre la foto de referencia. El cuerpo, la ropa, el esqueleto, las animaciones y la luz del juego no cambian.

- Rasgos: ojos, párpados, cejas, nariz, boca y contorno llevados a las medidas de la foto. El pelo solo acompaña la frente y las sienes.
- Nariz: los orificios ahora son huecos modelados e iguales de los dos lados; antes eran una mancha pintada.
- Piel: poros, pliegues y tono más fieles, con relieve real en primer plano. El alfa de `head-finish.webp` guarda la altura.
- Ojos: iris más fiel, superficie húmeda y los dos reflejos de estudio de la foto.
- Sombreado: relieve de la cara, brillo de los ojos y oscuridad dentro de la nariz (`characterShader.ts`).
- Se reemplazan `emilia.glb`, `emilia-menu.glb`, `head-fine.webp`, `head-stage.webp`, `head-finish.webp`, `head-paint.webp` e `iris.webp`. Sin archivos agregados, borrados ni renombrados.
- Límite: la jefa sombra conserva la cara anterior, porque es una silueta de humo.

# Versión 7.4.1

- Parlantes: ahora nacen del cuero y siguen la curva de cada copa, en lugar de ser discos planos apoyados encima. El cono se hunde dentro de la copa, con su borde de goma, el centro plateado y el aro de luz curvados con él. Son un poco más chicos, para que se vea el corpiño alrededor.
- Corpiño: el cuero se ciñe en el puente, así se leen dos copas. El cuerpo no cambia.
- La luz y los disparos salen del centro nuevo (`CharacterModel.ts`).
- Se reemplazan `emilia.glb`, `emilia-menu.glb` y `shadow.glb`. Sin archivos agregados, borrados ni renombrados.

# Versión 7.4.0

Cuerpo ajustado a cuatro fotos de Emilia. Se puso el modelo en la misma pose y cámara de cada foto y se corrigió la diferencia. Los rasgos, el maquillaje, el peinado y las texturas no se tocaron.

- Cabezas de alto: de 7,7 a 8,3. La cabeza con el pelo se achica pareja un 5 por ciento; la forma de la cara es la misma.
- Torso: más largo, con el corpiño y los parlantes unos 4 cm más arriba y su banda más corta. Cintura apenas más llena, sobre todo de perfil, y costillas un poco más anchas que la cintura.
- Cadera y muslos más llenos, rodilla y pantorrilla con más forma, pierna baja más larga. Brazos un 4 por ciento más cortos, clavículas 7 mm más anchas por lado.
- Postura en reposo: pecho más abierto, cuello más erguido y más quiebre de cadera (`StanceMotion.ts`).
- La ropa, el pelo, los huesos y la jefa sombra pasan por la misma deformación, así nada se despega. El alto en el juego y el tamaño de choque son los de antes (`CharacterModel.ts`).
- Medidas que dependen del cuerpo: `ArmGuard.ts`, `danceSteps.ts`, `skeletonSpec.ts`, `CharacterAnimator.ts`.
- Se reemplazan `emilia.glb`, `emilia-menu.glb` y `shadow.glb`. Sin archivos agregados, borrados ni renombrados.
- Límites: no hay foto de perfil ni de espalda, así que la profundidad se dedujo de las dos fotos de tres cuartos. Los zapatos no cambian: las plataformas de las fotos dan unos centímetros más.

# Versión 7.3.0

Refinado de las animaciones de Emilia. El rostro 6.11, los modelos, las texturas y la coreografía del video no se tocaron.

- Manos: cada dedo llega al gesto a su tiempo y se atrasa según el giro real de la mano. La lectura de la velocidad se filtra para que un cuadro irregular no los haga temblar (`FingerMotion.ts`, `WristMotion.ts`, `gripShapes.ts`).
- Baile: arranca en un golpe de la música y corrige su paso para no separarse. Se suma un acento leve de pecho, cabeza y dedos. La captura se lee con una curva y no en línea recta entre cuadros. Al terminar ya no salta a la primera pose (`DanceMotion.ts`, `MotionClip.ts`, `core/World.ts`, `core/MusicLoop.ts`, `core/AudioEngine.ts`, `core/Game.ts`).
- Pelo: antes temblaba en pantallas de más de 60 cuadros y se metía hasta 54 mm en los hombros al golpear; ahora no pasa de 15 mm en un choque fuerte y vuelve sin latigazo (`SpringChains.ts`, `BodyColliders.ts`, `skeletonSpec.ts`).
- Plumas y flecos: quedan atrás al arrancar y rebotan al frenar (`characterShader.ts`, `characterMaterials.ts`, `CharacterModel.ts`).
- Transiciones: aire, daño, pintura, ataque y baile entran y salen sin tirón en el primer cuadro. Pasos más suaves en las rodillas y menos vibración con el rayo (`springs.ts`, `CharacterAnimator.ts`, `AttackMotion.ts`, `CombatMotion.ts`, `FootPlanter.ts`, `Skeleton.ts`, `TorsoMotion.ts`, `curves.ts`).
- Gestos: el dolor cierra los ojos en un par de cuadros, la pintura los entrega de a poco y en el baile cejas y sonrisa siguen el acento (`FaceMotion.ts`).
- Agregado: `character/motion/PlumeDrag.ts`. Sin archivos borrados ni renombrados.
- Pruebas: la misma secuencia de acciones a 30, 60, 120 y con cuadros irregulares; baile completo y reposo de 40 segundos; manos sin entrar en la cara ni en el cuerpo en los gestos de reposo; mismo tiempo de cálculo y misma memoria por cuadro que la 7.2.2.
- Límites: los aros siguen fijos al lóbulo. No se probó en un teléfono real ni se midieron 60 cuadros por segundo con placa de video.

# Versión 7.2.2

- Resuelto: al girar el iPhone la escena quedaba estirada. El aviso de giro llega antes que las medidas nuevas; ahora el juego mide el lienzo cuando cambia de verdad, también en pausa y en el menú (`core/viewport.ts`, `core/Game.ts`).
- Drones: solo apuntan y disparan si están a la vista en la pantalla, con cualquier tamaño y ajuste de cámara. Tardan 0,2 segundos en reaccionar y 0,65 en apuntar con un destello (`entities/Drone.ts`, `render/CameraRig.ts`, `core/World.ts`, `DRONE_ATTACK` en `config/gameConfig.ts`).
- Pruebas: seis giros seguidos en Chromium y WebKit con el aviso adelantado; los nueve drones en tres pantallas y tres ajustes de cámara, sin un disparo desde fuera.
- Límite: el giro se probó imitando el comportamiento del iPhone, no en uno real.

# Versión 7.2.1

- Resuelto: los íconos y textos de los botones táctiles se salían del círculo durante la partida. Venía de la 7.1: al unificar los dibujos perdieron su alto (`styles/touch.css`). Se agregó una prueba que mide cada ícono dentro de su botón.
- iPhone con el juego instalado: se corrige la franja negra de abajo y se baja el marcador para que iOS no lo difumine bajo la hora (`styles/base.css`).
- Aviso legal: proyecto de fans, gratuito y sin fines de lucro. Aparece en la carga, en el menú de computadora y completo en Cómo jugar.
- Límite: la franja y el difuminado solo ocurren en un iPhone real, así que ese arreglo no se pudo comprobar acá.

# Versión 7.2.0

- Menú nuevo para el teléfono: Emilia grande, botón Jugar ancho y el resto en una barra de íconos abajo. "Tu look" usa la misma barra. El menú de computadora no cambió.
- Reemplaza a la lista de opciones del teléfono. Modificados: `index.html`, `styles/menu-small.css`, `styles/menu.css`, `ui/MainMenu.ts`, `menu/MenuStage.ts`, `render/CameraRig.ts`, `core/viewport.ts`, `config/gameConfig.ts`.
- El aviso de proyecto no oficial pasó, en el teléfono, a la pantalla Cómo jugar.
- Pruebas: seis tamaños de teléfono y tableta en Chromium y uno en WebKit. En computadora, cero píxeles de diferencia con la 7.1 a 1280x720 y 1920x1080.
- Límite: no se probó en un teléfono real.

# Versión 7.1.0

- Los controles se explican todos juntos antes de la primera partida, con Emilia al centro. El juego espera a que se toque Empezar.
- Eliminado: los carteles que aparecían durante la partida (`ui/Coach.ts`, `ui/coachTips.ts`, `styles/coach.css`).
- Agregado: `styles/controls.css`. Modificados: `index.html`, `core/Game.ts`, `core/settings.ts`, `ui/Screens.ts`, `ui/SettingsPanel.ts`, `menu/MenuStage.ts`, `render/CameraRig.ts`, `render/GameRenderer.ts`.
- Después de la primera vez el juego empieza directo. Se reactiva en Ajustes, General, Mostrar los controles al empezar.
- Pruebas: ocho tamaños de pantalla en Chromium y uno en WebKit, con teclado y con toque, sin errores.
- Límite: no se probó en un teléfono real.

# Versión 7.0.0

Base: 6.11.0. Hay un punto de restauración por fase y un respaldo completo de la 6.11.

## Fase 1. Auditoría y errores

- Modificado: calidad automática, tamaño del lienzo, zoom de pantalla. Archivos: `render/AdaptiveQuality.ts`, `render/graphics.ts`, `core/viewport.ts`, `ui/DeviceNotice.ts`, `render/GameRenderer.ts`.
- Resuelto: sin aceleración por hardware el juego quedaba trabado con la calidad alta. Ahora la baja y avisa cómo activarla. En el teléfono, la página quedaba con zoom.
- Pruebas: dibujo por software a 1920x1080, de 0,6 a 6 cuadros por segundo. Zoom con dos dedos simulado, de 1,61 a 1.
- Límite: sin placa de video sigue siendo lento en cualquier navegador. No se probó en Opera GX ni en un iPhone reales.

## Fase 2. Cuerpo

- Modificado: ancho y caída de hombros, cintura, gemelos y escala general, en los tres modelos `.glb`. La cara no se tocó.
- Pruebas: comparación con las fotos de frente, tres cuartos, perfil y espalda. La ropa no se rompe.
- Límite: las fotos no dejan medir profundidad, espalda ni manos; ahí se estimó.

## Fase 3. Animaciones

- Agregado en `character/motion/`: `TorsoMotion.ts`, `HandFacing.ts`, `ArmGuard.ts`. Ajustados espera, baile y armado de la pose.
- Resuelto: en el gesto de tocarse el pelo los dedos atravesaban la mejilla. En 90 segundos de espera, los puntos de mano dentro de la cara pasaron de 2123 a 0.
- Límite: el brazo se corrige contra formas simples de cabeza y torso, no contra cada pluma o fleco.

## Fase 4. Mecánicas

- Agregado: `entities/Vitality.ts`, `PaintEnergy.ts`, `SonicShield.ts`, `MeleeStrike.ts`, `BodyTracker.ts`, `render/ShieldBubble.ts`, `render/shieldShader.ts`, `core/ShieldHum.ts`, `character/motion/CombatMotion.ts`.
- Regeneración: 6 puntos por segundo después de 5 segundos sin golpes.
- Escudo: pide 15 de energía, gasta 8 por segundo y 0,9 por punto de daño frenado.
- Golpe: alcance de 1,3 m, o 2,4 m con escudo. Hace el triple de daño que la onda.
- Pruebas: 23 comprobaciones automáticas y 5 peleas simuladas contra la jefa, las 5 ganadas en unos 35 segundos.
- Límite: la dificultad se midió con un jugador automático.

## Fase 5. Indicaciones, cámara y gráficos

- Agregado: `core/settings.ts`, `ui/Drawers.ts`, `ui/SettingsPanel.ts`, `ui/Coach.ts`, `ui/coachTips.ts`, `render/Atmosphere.ts`, `styles/coach.css`, `styles/drawer.css`.
- Eliminado: `ui/ControlsHint.ts` y `styles/controls-hint.css`. El cartel inicial de controles se reemplazó por indicaciones que aparecen cuando hacen falta y por la pantalla Cómo jugar.
- Resuelto: al cambiar la resolución se veía un cuadro negro (14 de 14 cambios antes, 0 ahora). En teléfono acostado, un botón de la pausa quedaba fuera de la pantalla.
- Pruebas: 1280x720, 780x360 y 390x844; ajustes extremos de cámara con carrera y caída, el personaje siempre en cuadro; los cuatro perfiles cambian el dibujo; los ajustes se conservan al recargar y los datos rotos no traban el juego.
- Límite: no hay opción de distancia de dibujo, porque en este nivel no ahorra trabajo.

## Fase 6. Instalación

- Agregado: `ui/InstallOffer.ts`. Modificados: manifest, service worker y `core/pwa.ts`.
- Tomado de deslizoo como idea, sin copiar código: capturar temprano el pedido de instalación, pasos por plataforma, pedir almacenamiento persistente y poner un tope de píxeles.
- Pruebas: Chromium no informa errores de instalación ni de manifest; el juego abre sin conexión; el botón se probó con un pedido simulado; las instrucciones cambian entre iPhone y Android.
- Límite: no se instaló en un teléfono real. No se generó una APK: necesita la dirección ya publicada, una clave de firma propia y el registro de desarrollador de Android.

## Fase 7. Validación final

- Chromium: menú, partida, pausa, ajustes, mecánicas, jefa, baile, modo sin conexión y archivo único, sin errores de consola.
- Firefox 155 y WebKit 26.6 (el motor de Safari, con tamaño de iPhone): arranque, partida, pausa y cambio de perfil, sin errores.
- Tipos sin errores y ningún archivo de código supera las 300 líneas.
- No se pudo probar: Opera GX, un iPhone o un Android reales, y los 60 cuadros por segundo, porque el equipo de prueba no tiene placa de video.
