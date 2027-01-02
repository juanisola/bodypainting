# Bodypainting: The Game

Plataformero 2.5D para navegador, instalable como PWA. Hecho con TypeScript estricto, Three.js y Vite.
Proyecto de fans no oficial, gratuito y sin fines de lucro. No está afiliado a Emilia Mernes, a su equipo ni a su sello discográfico, ni cuenta con su aprobación o patrocinio. El nombre, la imagen, las canciones, los logos y las marcas pertenecen a sus respectivos titulares.

## Ejecutar en local

Requiere Node 22 o superior.

```bash
npm install
npm run dev
```

Abre la dirección que muestra la terminal. Con el teléfono en la misma red Wi-Fi puedes usar la dirección "Network".

| Comando | Uso |
| --- | --- |
| `npm run build` | Revisa tipos y genera `dist/` para publicar |
| `npm run preview` | Sirve `dist/` y permite probar la PWA |
| `npm run standalone` | Genera `emilia-jugable.html`, un único archivo que se abre con doble clic |

## Instalar en el teléfono

`dist/` debe publicarse en un sitio con HTTPS. Desde esa página, el botón Instalar del menú abre el pedido del navegador cuando existe y, si no, muestra los pasos:

- Android con Chrome o Samsung Internet: queda como una aplicación con ícono y ventana propia.
- iPhone y iPad: Compartir y Agregar a inicio. Apple no permite hacerlo con un botón.

Después de la primera carga funciona sin conexión. `emilia-jugable.html` no se puede instalar: los navegadores solo lo permiten desde un sitio.

## Controles

| Acción | Teclado | Pantalla táctil |
| --- | --- | --- |
| Moverse | A y D, o flechas | Joystick |
| Saltar | Espacio, W o flecha arriba | Saltar |
| Onda, o golpe si hay un enemigo cerca | Q o E | Tocar Atacar |
| Rayo cargado | Mantener Q o E y soltar | Mantener Atacar y soltar |
| Escudo sonoro | F o L, enciende y apaga | Escudo |
| Pintura negra | K, C o Shift izquierdo | Pintura |
| Pausa | Escape o P | Botón superior |
| Silenciar | M | |

## Mecánicas

- La vida se recupera sola después de unos segundos sin recibir golpes: cuatro en Azoteas, cinco en Marea negra y Apagón, siete en Ensayo general. La espera está en `src/level/difficulty.ts` y la velocidad en `src/level/modes.ts`.
- El escudo gasta energía de pintura mientras está encendido y con cada golpe que frena. Alarga el golpe cercano. Los valores están en `SHIELD` y `MELEE`.
- Los drones comparten la visión de quien juega: solo atacan si están en pantalla. Los tiempos están en `DRONE_ATTACK`.
- Antes de la primera partida una pantalla muestra todos los controles. Se puede volver a activar en Ajustes, General.

## Ajustes

La cámara (distancia, altura, adelanto y rapidez) y los gráficos (automático, bajo, medio, alto y personalizado) se cambian durante la partida desde la pausa y quedan guardados. Los perfiles están en `src/render/graphics.ts` y los límites de cámara en `src/core/settings.ts`.

## Jefes

Cada nivel termina con un encuentro. Todos los ataques se anuncian y hay un punto de control antes de cada pelea.

- Azoteas: la sombra débil. Medias lunas, embestida y salto; al perder un tercio de la vida se deshace en humo y escapa.
- Marea negra: la sombra persigue durante el último tramo y tira medias lunas desde los costados. No tiene vida: se esquiva o se frena con el escudo.
- Apagón: La Maraña, un nudo de cables sobre el tablero general. Hay que saltar los latigazos, subirse a un cartel cuando la pintura cubre el piso y romper el fusible cuando se enchufa; recién ahí se le puede pegar.
- Ensayo general: la sombra completa, con cuatro fases que siguen el pulso. Cada una toma lo que enseñó un nivel.

Las fases están en `src/boss/shadowPlans.ts`, los ataques en `shadowMoves.ts`, La Maraña en `CableTangle.ts` y las medidas de la sombra en `SHADOW`, dentro de `src/config/gameConfig.ts`. En Niveles, "Jefa final" abre directamente la pelea de Ensayo general.

## Niveles

"Jugar" abre siempre las azoteas, el nivel principal. En Niveles hay tres más, sin nada que desbloquear:

- Marea negra: subida por el hueco de un edificio mientras sube la pintura. Se rebota en los drones celestes.
- Apagón: la ciudad está a oscuras y los carteles encendidos son las plataformas.
- Ensayo general: rayos, plataformas y disparos siguen el pulso de la música.

Cada uno es un archivo de datos en `src/level/levels/` con sus plataformas, peligros y su `bpm`. `BeatClock.ts` lleva ese pulso y lo toma de la música cuando suena. Para usar otra canción en Ensayo general alcanza con reemplazar la pista y poner su tempo en `bpm`; hoy es 120.

La dificultad de cada nivel (rayos, drones y espera de la vida) está en `src/level/difficulty.ts`. El aviso de un rayo no debe bajar de 0,6 segundos.

### Notas y coleccionables

Cada nivel da tres notas: llegar, jugar bien (hasta `hitLimit` golpes o caídas desde el inicio) y explorar (los tres `treasures`). Las reglas están en `src/core/Run.ts` y lo guardado en `src/core/score.ts`.

### Modos de dificultad

Historia, Fácil, Medio y Difícil se eligen en Ajustes, desde el menú o la pausa. Son factores sobre los valores de cada nivel y están en `src/level/modes.ts`; Medio es siempre uno. Para agregar un modo alcanza con sumarlo a esa tabla. Cada modo guarda sus marcas, y si se cambia a mitad de partida cuenta para el más fácil que se usó.

Medidas para que un salto obligatorio sea cómodo en el teléfono: hasta 3 m de hueco y 2,5 m de altura.

## Estructura

```text
index.html            interfaz y pantallas
public/               manifest, service worker e iconos
scripts/              generador del html unico
src/
  main.ts             arranque
  config/             ajustes de juego y colores
  core/               estados, bucle, entrada, audio y reglas
  physics/            colisiones compartidas
  level/              niveles, plataformas, carteles, marea y ascensor
    levels/           datos de cada nivel extra
  hazards/            rayos y barreras electricas
  entities/           jugador, vida, energia, escudo, ataques, drones, disparos enemigos y objetos
  boss/               sombra, persecucion y la marana: reglas, ataques por fase y cuerpos
  character/          materiales, captura y armado de la pose de cada cuadro
    motion/           peso, apoyo de pies, inercia, plumas, ataque y baile
  menu/               personaje y titulo pintado del menu principal
  render/             postproceso, luces, reflejos, neon, haces, ciudad y clima
  assets/             modelos glb y texturas webp ya horneados
  ui/                 menu, hud, ajustes, instalacion y controles tactiles
  styles/             hojas de estilo
tools/world/          generador del escenario en blender (python)
tools/models/         compresor de modelos glb
tools/ui/             generador de las bocinas de los controles y del menu del telefono
licenses/             licencias de terceros
```

Las medidas del nivel principal están en `src/level/level.json` y el balance en `src/config/gameConfig.ts`.

## Animación

`CharacterAnimator.ts` arma cada cuadro en orden: intención, peso, pies, manos y lo que cuelga.

- `StanceMotion.ts`: espera, cambios de pierna, respiración y gestos.
- `BodyInertia.ts`: inclinación al arrancar, frenada y caída.
- `FootPlanter.ts`: los pies quedan donde pisaron y dan un paso cuando hace falta.
- `AttackMotion.ts`: preparación, impacto y retroceso.
- `CombatMotion.ts`: golpe cercano y postura con el escudo.
- `TorsoMotion.ts`: contragiro del torso al correr y al girar.
- `HandFacing.ts`: hacia dónde mira cada palma.
- `HandActing.ts`: elige el gesto de cada mano según lo que hace el cuerpo; `RestingHands.ts` la acomoda mientras espera y `FingerMotion.ts` mueve las falanges.
- `ArmGuard.ts`: último control, evita que manos y dedos entren en la cara o el cuerpo.
- `danceSteps.ts`: balanceo de cierre del ascensor, en pulsos de la música.
- `danceClip.ts`: lee el baile capturado (`assets/character/dance.bin`).

## Regenerar el escenario

El departamento y las azoteas se modelan por código y su luz se calcula en Blender. Solo hace falta si cambias `level.json` o los archivos de `tools/world`:

```bash
pip install bpy numpy scipy opencv-python pillow
python tools/world/textures.py src/assets/world
python tools/world/build.py . 40
python tools/world/modules.py . 32 src/assets/world/modules.glb
```

`modules.py` hornea las piezas sueltas con las que `ModuleKit.ts` arma los niveles extra.

El resultado pesa casi el doble que el incluido. Para comprimirlo:

```bash
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node tools/models/compress.mjs src/assets/world/world.glb src/assets/world/world.glb
node tools/models/compress.mjs src/assets/world/modules.glb src/assets/world/modules.glb
```

El departamento sigue la sala de emiliaoficial.com: la estructura está en `apartment.py` y los objetos en `lounge.py`.

Los carteles de neón se editan en `src/render/NeonSigns.ts` y los haces de luz en `src/render/LightBeams.ts`.

## Créditos

- Cuerpo y cabeza: malla de [Google GNM](https://github.com/google/GNM), licencia Apache 2.0, modificada. Copia en `licenses/`.
- Rostro: forma y color base tomados de un busto generado con Hi3D (hi3d.ai) desde la cuenta del autor, con licencia privada, y adaptados a esa malla.
- Carrera, paso y reposo: captura de movimiento de Carnegie Mellon (tomas 35_22, 08_01 y 40_11). The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Baile final: movimiento reconstruido a partir de un video público de Emilia bailando (tiktok.com/@emiliamernes/video/7704443753750088978). El video no se incluye; `dance.bin` guarda solo los giros del esqueleto.
- Tipografías, con licencia SIL OFL 1.1: Afiche para el título y los botones, una versión angostada de Arimo negrita hecha con `tools/fonts/afiche.py` (licencia en `src/assets/fonts/OFL.txt`), y Poppins para los textos (`@fontsource/poppins`).
- Hebras del pelo: [Hair Alphas For Days](https://opengameart.org/content/hair-alphas-for-days), de OwlishMedia, CC0.
- Brillo del pelo y del iris: ideas de [Humanoit](https://github.com/azakhary/humanoit), sin incluir su código ni su modelo base.
