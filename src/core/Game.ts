import * as THREE from 'three';
import { BEAT_SECONDS, DANCE_BEATS } from '../character/motion/danceSteps';
import { CAMERA } from '../config/gameConfig';
import { PALETTE } from '../config/palette';
import { CameraRig } from '../render/CameraRig';
import { Effects } from '../render/Effects';
import { createEnvironment } from '../render/environment';
import { GameRenderer } from '../render/GameRenderer';
import { LightBeams } from '../render/LightBeams';
import { LightRig } from '../render/LightRig';
import { Mist } from '../render/Mist';
import { NeonSigns } from '../render/NeonSigns';
import { Rain } from '../render/Rain';
import { Reflection } from '../render/Reflection';
import { Sky } from '../render/Sky';
import { Skyline } from '../render/Skyline';
import { MenuStage } from '../menu/MenuStage';
import { ControlsHint } from '../ui/ControlsHint';
import { Hud } from '../ui/Hud';
import { MainMenu } from '../ui/MainMenu';
import { Screens, type ScreenName } from '../ui/Screens';
import { TouchControls } from '../ui/TouchControls';
import type { GameAssets } from './assets';
import { AudioEngine } from './AudioEngine';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { damp } from './math';
import { saveRecord } from './preferences';
import { World } from './World';

type GameState = 'title' | 'playing' | 'paused' | 'riding' | 'victory' | 'gameOver';

/** la pose final se sostiene un momento antes de mostrar el resultado. */
const DANCE_TIME = DANCE_BEATS * BEAT_SECONDS + 1.9;
/** tope por si algo impide llegar al centro de la cabina. */
const RIDE_LIMIT = 24;

/** coordina estados, actualizacion y dibujo; las reglas viven en el mundo. */
export class Game {
  private readonly scene = new THREE.Scene();
  private readonly events = new EventBus();
  private readonly input = new Input();
  private readonly touch = new TouchControls(this.input);
  private readonly cameraRig = new CameraRig(this.touch.isTouchDevice);
  private readonly sky = new Sky();
  private readonly skyline = new Skyline(-20, 176);
  private readonly mist = new Mist();
  private readonly rain = new Rain();
  private readonly signs = new NeonSigns();
  private readonly beams = new LightBeams();
  private readonly reflection: Reflection;
  private readonly hud = new Hud();
  private readonly audio = new AudioEngine(this.events);
  private readonly controlsHint = new ControlsHint();
  private readonly renderer: GameRenderer;
  private readonly lights: LightRig;
  private readonly effects: Effects;
  private readonly world: World;
  private readonly screens: Screens;
  private readonly menu: MainMenu;
  private readonly menuStage: MenuStage;
  private state: GameState = 'title';
  private time = 0;
  private playTime = 0;
  private rideTimer = 0;
  private paintMood = 0;
  private needsFrame = true;
  /** una practica o un reintento no recorren todo el nivel y no cuentan para la marca. */
  private isFullRun = true;
  private isRecord = false;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    this.reflection = new Reflection([this.sky.mesh, this.rain.mesh], this.touch.isTouchDevice ? 0.35 : 0.55);
    this.renderer = new GameRenderer(canvas, this.scene, this.cameraRig.camera, this.reflection, this.touch.isTouchDevice);
    this.lights = new LightRig(this.touch.isTouchDevice ? 1024 : 2048);
    this.effects = new Effects(this.events, this.cameraRig, this.lights);
    this.world = new World(assets, this.reflection.uniforms, this.events);
    this.menuStage = new MenuStage(assets.cast.portrait, canvas);
    this.screens = new Screens({
      start: () => this.start(),
      practice: () => this.start(true),
      retry: () => this.start(this.world.boss.isFighting),
      resume: () => this.resume(),
      menu: () => this.openMenu(),
    });
    this.menu = new MainMenu({
      selectForm: (painted) => this.menuStage.setPainted(painted),
      setCloseUp: (close) => { this.cameraRig.closeUp = close; },
      setSound: (enabled) => this.audio.setMuted(!enabled),
      setShake: (enabled) => { this.cameraRig.shakeEnabled = enabled; },
    });
    this.composeScene();
    this.bindEvents();
    this.resize();
    this.openMenu();
  }

  /** arranca el bucle principal cuando la placa de video ya tiene todo preparado. */
  async run(): Promise<void> {
    await this.renderer.warmUp();
    new GameLoop((delta, rawDelta) => {
      this.update(delta);
      // en pausa la imagen no cambia: dibujarla una vez alcanza y el telefono descansa.
      if (this.state === 'paused' && !this.needsFrame) return;
      this.needsFrame = false;
      this.renderer.render(rawDelta);
    }).start();
  }

  private composeScene(): void {
    this.scene.environment = createEnvironment(this.renderer.webgl);
    this.scene.environmentIntensity = 0.55;
    this.scene.fog = new THREE.Fog(PALETTE.haze, 26, 80);
    this.scene.add(
      this.sky.mesh, this.skyline.mesh, this.mist.mesh, this.rain.mesh, this.signs.group, this.beams.mesh,
      this.lights.group, this.effects.group, this.world.group, this.menuStage.model.group, this.menuStage.title.mesh, this.menuStage.veil.mesh,
    );
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.pause();
      this.audio.suspend();
    });
    this.hud.onPause(() => this.pause());
    this.events.on('gameOver', () => this.setState('gameOver'));
    this.events.on('elevator', () => {
      this.rideTimer = 0;
      this.setState('riding');
    });
  }

  private resize(): void {
    this.needsFrame = true;
    this.cameraRig.resize(window.innerWidth, window.innerHeight);
    this.menuStage.layout();
    this.renderer.resize();
    this.effects.setViewport(this.renderer.webgl.domElement.height, CAMERA.fov);
  }

  private openMenu(): void {
    this.world.reset();
    const { body } = this.world.player;
    this.cameraRig.snapTo(body.x, body.y);
    this.menuStage.setVisible(true, body.x, body.y);
    this.menu.refresh();
    this.setState('title');
  }

  /** con el indicador activo empieza en la puerta de la pelea final. */
  private start(atArena = false): void {
    this.audio.unlock();
    this.world.reset(atArena);
    this.menuStage.setVisible(false, 0, 0);
    this.playTime = 0;
    this.isFullRun = !atArena;
    const { body } = this.world.player;
    this.cameraRig.snapTo(body.x, body.y);
    this.setState('playing');
    this.controlsHint.showOnce(this.touch.isTouchDevice);
  }

  private pause(): void {
    if (this.state === 'playing') this.setState('paused');
  }

  private resume(): void {
    this.audio.unlock();
    this.setState('playing');
  }

  private setState(state: GameState): void {
    this.state = state;
    this.needsFrame = true;
    this.input.reset();
    const screens: Partial<Record<GameState, ScreenName>> = {
      title: 'title', paused: 'pause', victory: 'victory', gameOver: 'gameOver',
    };
    this.screens.show(screens[state] ?? null, {
      playTime: this.playTime, isRecord: this.isRecord, lostToShadow: this.world.boss.isFighting,
    });
    const isPlaying = state === 'playing';
    if (!isPlaying) this.controlsHint.hide();
    this.hud.setVisible(isPlaying);
    this.touch.setVisible(isPlaying);
  }

  /** avanza la simulacion sin dibujar, util tambien para pruebas automaticas. */
  update(delta: number): void {
    this.handleSystemInput();
    if (this.state === 'paused') return;
    this.time += delta;
    if (this.state === 'playing') {
      this.playTime += delta;
      this.world.update(delta, this.time, this.input);
    } else {
      this.world.updateAmbient(delta, this.time);
    }
    if (this.state === 'riding') this.updateRide(delta);
    this.updatePresentation(delta);
  }

  private handleSystemInput(): void {
    if (this.input.consumePress('mute')) {
      this.audio.setMuted(!this.audio.isMuted);
      this.menu.showSound(!this.audio.isMuted);
    }
    if (!this.input.consumePress('pause')) return;
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  private updateRide(delta: number): void {
    this.rideTimer += delta;
    // quien ya vio el baile puede saltearlo con el boton de salto.
    const skipped = this.rideTimer > 2 && this.input.consumePress('jump');
    const isOver = this.world.player.danceTime >= DANCE_TIME || this.rideTimer > RIDE_LIMIT;
    if (!isOver && !skipped) return;
    this.isRecord = this.isFullRun && saveRecord(this.playTime);
    this.events.emit('victory');
    this.setState('victory');
  }

  private updatePresentation(delta: number): void {
    const { player, level } = this.world;
    const isTitle = this.state === 'title';
    if (isTitle) {
      this.menuStage.update(delta, this.time, this.cameraRig.closeUp);
      player.model.group.visible = false;
    } else {
      const facesCamera = this.state === 'riding' || this.state === 'victory';
      player.animate(delta, this.time, facesCamera ? player.rideYaw : undefined);
    }
    this.world.presentAttack(delta, this.time, isTitle ? this.menuStage : player);
    if (player.isPainted && Math.random() < delta * 26) this.effects.drip(player.body.x, player.body.y);
    this.effects.update(delta);
    // el viaje en ascensor se mira de cerca, como el plano de la cabina en el videoclip.
    this.cameraRig.offCenter = isTitle;
    this.cameraRig.isDuel = this.world.boss.isFighting && !this.world.boss.isDefeated;
    const closeness = Number(isTitle || this.state === 'riding' || this.state === 'victory');
    this.cameraRig.update(player.body.x, player.body.y, player.facing, closeness, delta, this.time);
    const { x, y } = this.cameraRig;
    this.lights.update(delta, x, y, player, level, isTitle);
    this.sky.update(this.time, x, this.effects.distantFlash);
    this.skyline.setFlash(this.effects.distantFlash);
    this.mist.update(this.time, x, y, this.effects.distantFlash);
    this.rain.update(this.time, x, y);
    this.signs.update(this.time);
    this.beams.update(this.time);
    this.reflection.follow(level.roofHeightNear(x), delta, this.time);
    this.paintMood = damp(this.paintMood, (isTitle ? this.menuStage : player).isPainted ? 1 : 0, 5, delta);
    this.renderer.setMood(this.time, this.effects.hurt, this.paintMood);
    this.hud.update(player, this.world.boss);
  }
}
