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
