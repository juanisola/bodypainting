import * as THREE from 'three';
import { LightBeams } from './LightBeams';
import { Mist } from './Mist';
import { NeonSigns } from './NeonSigns';
import { Rain } from './Rain';
import { Sky } from './Sky';
import { Skyline } from './Skyline';

/** todo lo que rodea al nivel y solo depende del tiempo, la camara y los relampagos. */
export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly sky = new Sky();
  private readonly skyline = new Skyline(-20, 176);
  private readonly mist = new Mist();
  private readonly rain = new Rain();
  private readonly signs = new NeonSigns();
  private readonly beams = new LightBeams();

  constructor() {
    this.group.add(this.sky.mesh, this.skyline.mesh, this.mist.mesh, this.rain.mesh, this.signs.group, this.beams.mesh);
  }

  /** el piso mojado no los refleja: el cielo ya esta en su color y la lluvia no se distinguiria. */
  get unreflected(): readonly THREE.Object3D[] {
    return [this.sky.mesh, this.rain.mesh];
  }

  setDensity(density: number): void {
    this.rain.setDensity(density);
  }

  /** flash es la intensidad del relampago lejano y power la luz de la ciudad. */
  update(time: number, x: number, y: number, flash: number, power: number): void {
    this.sky.update(time, x, flash);
    this.skyline.setLight(flash, power);
    this.mist.update(time, x, y, flash);
    this.rain.update(time, x, y);
    this.signs.update(time, power);
    this.beams.update(time);
    this.beams.mesh.visible = power > 0.5;
  }
}
