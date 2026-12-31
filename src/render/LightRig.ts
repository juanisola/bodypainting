import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { damp } from '../core/math';
import type { Player } from '../entities/Player';
import type { Level } from '../level/Level';

const HAZARD_LIGHTS = 2;
const VISIBLE_RANGE = 11;
const MENU_KEY_HEIGHT = 5.5;

/**
 * iluminacion de la escena. la cantidad de luces es fija:
 * agregar o quitar luces obligaria a recompilar los sombreadores en plena partida.
 */
export class LightRig {
  readonly group = new THREE.Group();
  private readonly key = new THREE.DirectionalLight(0xd6dcff, 3.1);
  private readonly speaker = new THREE.PointLight(PALETTE.violet, 0, 9, 1.7);
  private readonly hazards: THREE.PointLight[] = [];
  private readonly accent = new THREE.PointLight(PALETTE.gold, 0, 11, 1.6);
  private readonly speakerColor = new THREE.Color(PALETTE.violet);
  private readonly paintColor = new THREE.Color(PALETTE.magenta);
  private flash = 0;

  constructor() {
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
    const rim = new THREE.DirectionalLight(0x7a46ff, 2.4);
    rim.position.set(-5, 6, -9);
    const rimTarget = new THREE.Object3D();
    rim.target = rimTarget;
    this.group.add(new THREE.HemisphereLight(0x5a6cc8, 0x2a1240, 0.75), rim, rimTarget);
    this.group.add(this.key, this.key.target, this.speaker, this.accent);
    for (let i = 0; i < HAZARD_LIGHTS; i++) {
      const light = new THREE.PointLight(PALETTE.electric, 0, 13, 1.5);
      this.hazards.push(light);
      this.group.add(light);
    }
  }

  /** cero apaga las sombras; otro valor es el lado del mapa. */
  setShadows(size: number): void {
    const { shadow } = this.key;
    this.key.castShadow = size > 0;
    if (size === 0 || shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    // el mapa viejo conserva su tamano hasta que se descarta.
    shadow.map?.dispose();
    shadow.map = null;
  }

  /** destello breve de la transformacion. */
  pulse(): void {
    this.flash = 1;
  }

  update(delta: number, focusX: number, focusY: number, player: Player, level: Level, isMenu: boolean): void {
    // en el menu la luz baja: desde arriba, la sombra de la ceja endurece la mirada.
    this.key.position.set(focusX + 5, focusY + (isMenu ? MENU_KEY_HEIGHT : 13), 11);
    this.key.target.position.set(focusX, focusY, 0);
    this.flash = damp(this.flash, 0, 3.4, delta);
    this.updateSpeaker(player);
    if (isMenu) this.lightPortrait(focusX, focusY);
    else this.updateHazards(focusX, level);
    this.updateAccent(focusX, level);
  }

  private updateSpeaker(player: Player): void {
    player.writeMuzzle(this.speaker.position);
    this.speaker.color.copy(player.isPainted ? this.paintColor : this.speakerColor);
    this.speaker.intensity = 1.4 + player.weapon.charge * 3 + player.recoil * 7 + this.flash * 70;
  }

  /** reparte las luces disponibles entre los rayos encendidos que se ven. */
  private updateHazards(focusX: number, level: Level): void {
    let used = 0;
    for (const hazard of level.lightning) {
      if (used >= HAZARD_LIGHTS) break;
      if (hazard.lightPower === 0 || Math.abs(hazard.x - focusX) > VISIBLE_RANGE) continue;
      const light = this.hazards[used++];
      const isStriking = hazard.phase === 'strike';
      light.color.setHex(isStriking ? PALETTE.electric : PALETTE.warning);
      light.position.set(hazard.x, hazard.groundY + 1.6, 1.1);
      light.intensity = hazard.lightPower * (isStriking ? 26 + Math.random() * 26 : 60);
    }
    for (const barrier of level.barriers) {
      if (used >= HAZARD_LIGHTS) break;
      if (!barrier.active || Math.abs(barrier.x - focusX) > VISIBLE_RANGE) continue;
      const light = this.hazards[used++];
      light.color.setHex(PALETTE.violet);
      light.position.set(barrier.x, barrier.groundY + 2, 1.2);
      light.intensity = 16 + Math.random() * 12;
    }
    for (; used < HAZARD_LIGHTS; used++) this.hazards[used].intensity = 0;
  }

  /** en el menu no hay rayos: esas dos luces modelan la cara y separan el pelo del fondo. */
  private lightPortrait(x: number, y: number): void {
    const [face, back] = this.hazards;
    face.color.setHex(0xffeadf);
    face.position.set(x - 0.9, y + 2, 2.3);
    face.intensity = 3.6;
    // tan cerca del pecho, la luz de los parlantes tine la cara desde abajo.
    this.speaker.intensity *= 0.12;
    back.color.setHex(0xa05cff);
    back.position.set(x + 1.3, y + 2, -1.3);
    back.intensity = 9;
  }

  /** una sola luz sirve al departamento y al ascensor porque nunca se ven juntos. */
  private updateAccent(focusX: number, level: Level): void {
    const { exit, spec } = level;
    if (focusX > 60 || spec.id !== 'azoteas') {
      this.accent.color.setHex(0xff9ade);
      this.accent.position.set(exit.x - 1.15, exit.y + 2.3 + exit.lift, exit.depth + 2.1);
      this.accent.intensity = 2.3 * exit.glow;
    } else {
      this.accent.color.setHex(PALETTE.gold);
      this.accent.position.set(8.4, 2.4, -3.2);
      this.accent.intensity = 7;
    }
  }
}
