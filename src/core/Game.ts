import * as THREE from 'three';
import { BEAT_SECONDS, DANCE_BEATS } from '../character/motion/danceSteps';
import { CAMERA } from '../config/gameConfig';
import { PALETTE } from '../config/palette';
import { Atmosphere } from '../render/Atmosphere';
import { CameraRig } from '../render/CameraRig';
import { Effects } from '../render/Effects';
import { createEnvironment } from '../render/environment';
import { GameRenderer } from '../render/GameRenderer';
import { LightRig } from '../render/LightRig';
import { Reflection } from '../render/Reflection';
import { MenuStage } from '../menu/MenuStage';
import { showDeviceNotice } from '../ui/DeviceNotice';
import { Drawers } from '../ui/Drawers';
import { Hud } from '../ui/Hud';
import { MainMenu } from '../ui/MainMenu';
import { Screens, type ScreenName } from '../ui/Screens';
import { SettingsPanel } from '../ui/SettingsPanel';
import { TouchControls } from '../ui/TouchControls';
import type { GameAssets } from './assets';
import { AudioEngine } from './AudioEngine';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { damp } from './math';
import { Run } from './Run';
import { SettingsStore, type GameSettings } from './settings';
import { watchSize } from './viewport';
import type { LevelId } from '../level/levelData';
import { World, type Entry } from './World';

type GameState = 'title' | 'briefing' | 'playing' | 'paused' | 'riding' | 'victory' | 'gameOver';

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
  private readonly atmosphere = new Atmosphere();
  private readonly reflection: Reflection;
  private readonly hud = new Hud();
  private readonly audio = new AudioEngine(this.events);
  private readonly settings = new SettingsStore((settings) => this.applySettings(settings));
  private readonly drawers = new Drawers();
  private readonly panel: SettingsPanel;
  private readonly renderer: GameRenderer;
  private readonly lights: LightRig;
  private readonly effects: Effects;
  private readonly world: World;
  private readonly screens: Screens;
  private readonly menu: MainMenu;
  private readonly menuStage: MenuStage;
  private state: GameState = 'title';
  private time = 0;
  private readonly run = new Run(this.events);
  private rideTimer = 0;
  private paintMood = 0;
  private needsFrame = true;
  private isResized = false;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    this.reflection = new Reflection(this.atmosphere.unreflected);
    this.lights = new LightRig();
    this.effects = new Effects(this.events, this.cameraRig, this.lights);
    this.renderer = new GameRenderer(canvas, this.scene, this.cameraRig.camera, this.reflection, this.touch.isTouchDevice, (settings) => {
      this.lights.setShadows(settings.shadows);
      this.effects.setDensity(settings.particles);
      this.atmosphere.setDensity(settings.particles);
    });
    this.world = new World(assets, this.reflection.uniforms, this.events, this.cameraRig, this.run);
    this.menuStage = new MenuStage(assets.cast.portrait, canvas);
    this.screens = new Screens({
      // en la portada es el nivel principal; en el cierre, el que se acaba de jugar.
      start: () => this.prepare(this.state === 'title' ? 'azoteas' : this.run.level),
      practice: () => this.prepare('ensayo', 'arena', true),
      begin: () => this.begin(),
      next: () => this.prepare(this.run.next),
      retry: () => this.start(this.run.level, this.world.retryEntry, this.run.isPractice),
      resume: () => this.resume(),
      menu: () => this.openMenu(),
    });
    this.menu = new MainMenu({
      play: (level) => this.prepare(level),
      selectForm: (painted) => this.menuStage.setPainted(painted),
      setCloseUp: (close) => { this.cameraRig.closeUp = close; },
    });
    this.panel = new SettingsPanel(this.settings, this.renderer.device, () => this.renderer.status);
    this.composeScene();
    this.bindEvents();
    this.applySettings(this.settings.value);
    if (this.renderer.device.isSoftware) showDeviceNotice();
    this.resize();
    this.openMenu();
  }

  /** aplica todo lo elegido; se llama al abrir el juego y con cada cambio. */
  private applySettings(settings: GameSettings): void {
    const { graphics, custom, camera, sound, shake, difficulty } = settings;
    this.run.useMode(difficulty);
    this.panel.show(settings);
    this.menu.updateRecord();
    this.audio.setMuted(!sound);
    this.cameraRig.shakeEnabled = shake;
    this.cameraRig.settings = camera;
    if (this.renderer.useMode(graphics, custom)) this.resize();
  }

  /** arranca el bucle principal cuando la placa de video ya tiene todo preparado. */
  async launch(): Promise<void> {
    await this.renderer.warmUp();
    new GameLoop((delta) => this.update(delta), (rawDelta) => {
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
      this.atmosphere.group, this.lights.group, this.effects.group, this.world.group, this.menuStage.model.group, this.menuStage.title.mesh, this.menuStage.veil.mesh,
    );
  }

  private bindEvents(): void {
    watchSize(this.renderer.webgl.domElement, () => { this.isResized = true; });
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
    this.isResized = false;
    this.needsFrame = true;
    // el lienzo no cambia con el zoom del navegador; las medidas de la ventana en ios si.
    const { clientWidth, clientHeight } = this.renderer.webgl.domElement;
    this.cameraRig.resize(clientWidth, clientHeight);
    this.menuStage.layout();
    this.renderer.resize();
    this.effects.setViewport(this.renderer.webgl.domElement.height, CAMERA.fov);
  }

  private openMenu(): void {
    this.world.load('azoteas');
    this.enter(true);
    this.menu.refresh();
    this.setState('title');
  }

  /** reinicia el mundo y pone en escena a la protagonista de cerca o a la de la partida. */
  private enter(onStage: boolean, entry: Entry = 'start'): void {
    this.world.reset(entry);
    const { body } = this.world.player;
    this.cameraRig.snapTo(body.x, body.y);
    this.menuStage.setVisible(onStage, body.x, body.y);
  }

  /** la primera vez muestra los controles; despues va directo a la partida. */
  private prepare(level: LevelId, entry: Entry = 'start', isPractice = false): void {
    if (!this.settings.value.showControls) return this.start(level, entry, isPractice);
    this.run.choose(level, entry, isPractice);
    if (this.state !== 'title') this.enter(true);
    this.screens.setTouch(this.touch.isTouchDevice);
    this.setState('briefing');
  }

  private begin(): void {
    this.settings.update({ showControls: false });
    this.start(this.run.level, this.run.entry, this.run.isPractice);
  }

  private start(level: LevelId = 'azoteas', entry: Entry = 'start', isPractice = false): void {
    this.audio.unlock();
    this.run.choose(level, entry, isPractice);
    this.world.load(level);
    this.enter(false, entry);
    this.setState('playing');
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
      title: 'title', briefing: 'controls', paused: 'pause', victory: 'victory', gameOver: 'gameOver',
    };
    this.screens.show(screens[state] ?? null, {
      playTime: this.run.time, isRecord: this.run.isRecord, outcome: this.run.outcome, mode: this.run.mode, lostTo: this.world.boss?.isFighting ? this.world.boss : null, level: this.world.spec,
    });
    const isPlaying = state === 'playing';
    this.audio.setPlaying(isPlaying);
    this.hud.setVisible(isPlaying);
    this.touch.setVisible(isPlaying);
  }

  /** avanza la simulacion sin dibujar, util tambien para pruebas automaticas. */
  update(delta: number): void {
    const isResized = this.isResized;
    if (isResized) this.resize();
    this.handleSystemInput();
    if (this.state === 'paused') {
      // en pausa los cambios de camara y graficos se ven en el momento, y el giro del telefono tambien.
      if (!isResized && !this.drawers.isOpen('settings')) return;
      this.followPlayer(0, delta);
      this.needsFrame = true;
      return;
    }
    this.time += delta;
    this.audio.score(this.world.spec.bpm, this.world.hasDrums);
    if (this.state === 'playing') {
      this.run.time += delta;
      this.world.update(delta, this.time, this.input, this.audio.beat);
    } else {
      this.world.updateAmbient(delta, this.time, this.audio.beat);
    }
    if (this.state === 'riding') this.updateRide(delta);
    this.updatePresentation(delta);
  }

  private handleSystemInput(): void {
    if (this.input.consumePress('mute')) this.settings.update({ sound: !this.settings.value.sound });
    if (!this.input.consumePress('pause')) return;
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
    else if (this.state === 'briefing') this.openMenu();
  }

  private updateRide(delta: number): void {
    this.rideTimer += delta;
    // quien ya vio el baile puede saltearlo con el boton de salto.
    const skipped = this.rideTimer > 2 && this.input.consumePress('jump');
    const isOver = this.world.player.danceTime >= DANCE_TIME || this.rideTimer > RIDE_LIMIT;
    if (!isOver && !skipped) return;
    this.run.finish();
    this.events.emit('victory');
    this.setState('victory');
  }

  private followPlayer(closeness: number, delta: number): void {
    const { body, facing } = this.world.player;
    this.cameraRig.update(body.x, body.y, facing, closeness, delta, this.time);
  }

  private updatePresentation(delta: number): void {
    const { player, level, boss } = this.world;
    const isTitle = this.state === 'title';
    const isOnStage = isTitle || this.state === 'briefing';
    if (isOnStage) {
      // de cerca solo se verian trozos de letras: el titulo se borra.
      this.menuStage.update(delta, this.time, isTitle && !this.cameraRig.closeUp);
      player.model.group.visible = false;
    } else {
      const facesCamera = this.state === 'riding' || this.state === 'victory';
      player.animate(delta, this.time, facesCamera ? player.rideYaw : undefined);
    }
    this.world.presentAttack(delta, this.time, isOnStage ? this.menuStage : player);
    if (player.isPainted && Math.random() < delta * 26) this.effects.drip(player.body.x, player.body.y);
    this.effects.update(delta);
    // el viaje en ascensor se mira de cerca, como el plano de la cabina en el videoclip.
    this.cameraRig.offCenter = isTitle;
    this.cameraRig.rivalX = boss?.isFighting && !boss.isDefeated ? boss.x : null;
    const closeness = Number(isOnStage || this.state === 'riding' || this.state === 'victory');
    this.followPlayer(closeness, delta);
    const { x, y } = this.cameraRig;
    this.lights.update(delta, x, y, player, level, isOnStage);
    this.atmosphere.update(this.time, x, y, this.effects.distantFlash, level.cityPower);
    this.reflection.follow(level.roofHeightNear(x, y), delta, this.time);
    this.paintMood = damp(this.paintMood, (isOnStage ? this.menuStage : player).isPainted ? 1 : 0, 5, delta);
    this.renderer.setMood(this.time, this.effects.hurt, this.paintMood);
    this.hud.update(player, boss, this.world.tip);
  }
}
