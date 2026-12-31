# Versión 8.2.3

Drones (`gameConfig.ts`, `Drone.ts`, `AudioEngine.ts`):

- Disparan cada 1,7 segundos en lugar de cada 3. Apuntan 0,42 segundos en lugar de 0,65 y el disparo viaja un 30 % más rápido.
- Siguen esperando a que se los vea por primera vez. En Ensayo general conservan el pulso de la música: solo cambian el aviso y la velocidad del disparo.
- Sin archivos agregados, borrados ni renombrados.

# Versión 8.2.2

Apagón (`blackout.ts`, `PowerPanel.ts`, `PowerGrid.ts`, `PowerSign.ts`):

- Corregido el tramo de CINE y TEATRO. El único tablero estaba a más de diez metros de la azotea y con el teléfono parado no se veía; además, cada disparo de más deshacía el anterior. Ahora hay uno por cartel, pegado al borde: el primero enciende CINE y apaga TEATRO, el segundo hace lo contrario. Insistir no cambia nada.
- Los tableros de RADIO, HOTEL y DISCO también se acercan al borde.
- Un tablero responde a menos de seis metros. Cuando apaga un cartel, el aviso dura 1,4 segundos en lugar de 0,8.
- El contorno de los carteles apagados se ve más.

Controles táctiles (`TouchControls.ts`, `touch.css`, `Input.ts`, `Player.ts`, `SpeakerWeapon.ts`); el teclado no cambia:

- Palanca: para darse vuelta alcanza con volver el dedo 29 píxeles desde cualquier lugar.
- Botones: responden 9 píxeles más allá del dibujo.
- Un toque nuevo cuenta siempre, aunque el teléfono no haya avisado que el anterior terminó.
- Arranque, giro y disparo más rápidos, y más margen para saltar apenas antes de caer o apenas después de dejar el borde.

Rayos (`gameConfig.ts`, `LightningHazard.ts`): caen un 25 % más seguido y el aviso baja de 0,95 a 0,7 segundos. En Ensayo general conservan el pulso de la música y solo se acorta el aviso. En Apagón la corriente que dejan dura 2,3 segundos en lugar de 2,6.

- Sin archivos agregados, borrados ni renombrados.

# Versión 8.2.1

- Menú con el teléfono acostado: sin la franja violeta. Las bocinas quedan sobre la escena, con una sombra suave para que se lean los nombres (`menu-small.css`). Parado no cambia.
- Sin archivos agregados, borrados ni renombrados.

# Versión 8.2.0

- Al terminar un nivel aparece "Seguir" con el nombre del próximo: Azoteas, Marea negra, Apagón y Ensayo general. En el último quedan "Jugar de nuevo" y "Volver al menú" (`Screens.ts`, `Run.ts`, `levels/index.ts`).
- Menú del teléfono: consola oscura con una bocina por opción y "Jugar" como una rejilla con luz violeta detrás del nombre (`menu-small.css`). Reemplaza la barra lisa y el botón violeta. El menú de PC no cambia.
- Tu look: la opción elegida se ve como una bocina encendida.
- Agregados: `src/assets/ui/play.webp` y `src/assets/ui/console.webp`. Ninguno borrado ni renombrado.

# Versión 8.1.0

Controles táctiles con la estética del traje. El tamaño, el lugar y la respuesta de cada botón no cambian.

- Botones: son las bocinas del corpiño, con aro de cuero y línea de luz violeta, en acabado mate. Al tocarlos se encienden (`touch.css`).
- Pintura: una luz rosa da la vuelta a medida que se junta energía; completa, está lista (`Hud.ts`).
- Escudo: se ve apagado cuando no alcanza la energía y encendido mientras está activo.
- Palanca: rejilla de parlante con una bocina que se desliza dentro del aro (`TouchControls.ts`).
- Se reemplazan los círculos lisos anteriores. Agregados: `src/assets/ui/` (cinco imágenes) y `tools/ui/speakers.py`, que las genera. Ninguno borrado ni renombrado.

# Versión 8.0.0

Tres niveles extra. "Jugar" sigue abriendo las azoteas, que son el nivel principal; los demás están en el menú, en Niveles, sin nada que desbloquear.

- Marea negra (`tide.ts`): subida vertical por el hueco de un edificio que se inunda de pintura. Mecánica nueva: golpear en el aire a los drones celestes impulsa hacia arriba. Tiene descanso, balcón secreto y tramo con rayos.
- Apagón (`blackout.ts`): la ciudad está sin luz y los carteles encendidos son las plataformas. Se prenden disparando a los tableros; algunos se apagan solos y otros los enciende el rayo. Hay un camino alto con premios y al final vuelve la luz.
- Ensayo general (`rehearsal.ts`): rayos, plataformas y disparos siguen el pulso de la música, a 120 pulsos por minuto. El tempo es un dato del nivel, listo para sincronizar la canción si se agrega.

## Cambios en lo que ya existía

- Azoteas: el primer dron pasa de la primera azotea (x 27) a la segunda (x 37), así el rayo se aprende solo. El segundo se corre de x 43 a x 44,2.
- Menú: "Niveles" ocupa el lugar de "Jefa final", que ahora está dentro de Niveles.
- La marca de tiempo es una por nivel. La que ya estaba guardada se conserva.
- Cómo jugar: una explicación corta de los niveles extra.

## Archivos

- Ninguno borrado ni renombrado.
- Agregados:
  - `src/assets/world/modules.glb`
  - `src/core/BeatClock.ts`
  - `src/core/Finale.ts`
  - `src/core/LevelCast.ts`
  - `src/core/Run.ts`
  - `src/entities/groundAcceleration.ts`
  - `src/hazards/Fuse.ts`
  - `src/level/Exit.ts`
  - `src/level/GiantSpeaker.ts`
  - `src/level/ModuleKit.ts`
  - `src/level/Mover.ts`
  - `src/level/PowerGrid.ts`
  - `src/level/PowerPanel.ts`
  - `src/level/PowerSign.ts`
  - `src/level/SoloLamps.ts`
  - `src/level/SpotMark.ts`
  - `src/level/Tide.ts`
  - `src/level/levels/blackout.ts`
  - `src/level/levels/index.ts`
  - `src/level/levels/rehearsal.ts`
  - `src/level/levels/tide.ts`
  - `src/level/tideShader.ts`
  - `tools/world/modules.py`
  - `CAMBIOS-8.md`
