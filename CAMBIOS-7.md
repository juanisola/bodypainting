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
