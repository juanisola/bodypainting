import * as THREE from 'three';
import { CharacterModel } from '../character/CharacterModel';
import type { CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { BEAM, BOUNCE, LOOP, MELEE, NORMAL_SHOT, PAINT, PAINT_SHOT, PLAYER, SHIELD, SHOT_WINDUP, TOUCH } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import { rules } from '../level/difficulty';
import { approach, clamp } from '../core/math';
import { followGround, moveBody, type Body, type Solid } from '../physics/collision';
import { groundAcceleration } from './groundAcceleration';
import { BodyTracker } from './BodyTracker';
import type { MeleeStrike } from './MeleeStrike';
import { PaintEnergy } from './PaintEnergy';
import type { Projectiles } from './Projectiles';
import type { SonicBeam } from './SonicBeam';
import { SonicShield } from './SonicShield';
import { SpeakerWeapon, type WeaponCarrier } from './SpeakerWeapon';
import { Vitality } from './Vitality';

/** giro del modelo: se deja ver parte del frente para que se distingan los parlantes. */
const SIDE_YAW = 1.08;
const RUN_YAW = 1.32;
/** al usar los parlantes gira hacia camara para que se vea de donde sale el ataque. */
const ATTACK_YAW = 0.86;
const TRANSFORM_POSE_TIME = 0.75;

/** lo que lanza el personaje; vive en el mundo porque sigue existiendo lejos de el. */
export interface Arsenal {
  readonly projectiles: Projectiles;
  readonly beam: SonicBeam;
  readonly melee: MeleeStrike;
}

/** personaje jugable: movimiento, ataques, escudo y transformacion. */
export class Player implements WeaponCarrier {
  readonly body: Body = {
    x: 0, y: 0, velocityX: 0, velocityY: 0, halfWidth: PLAYER.halfWidth, height: PLAYER.height, ground: null,
  };
  readonly model: CharacterModel;
  readonly vitality: Vitality;
  readonly shield: SonicShield;
  paintTime = 0;
  facing: 1 | -1 = 1;
  recoil = 0;
  /** golpe cercano en curso, de uno a cero. */
  strike = 0;
  /** profundidad fuera del plano de juego: solo cambia al entrar al ascensor. */
  depth = 0;
  readonly weapon: SpeakerWeapon;
  private coyote = 0;
  private jumpBuffer = 0;
  private hurtLock = 0;
  private wasGrounded = true;
  /** el impulso de un dron no depende de sostener el boton de salto. */
  private isLaunched = false;
  /** reloj del baile final; negativo mientras no corresponde. */
  danceTime = -1;
  /** hacia donde mira durante el viaje final. */
  rideYaw = 0;
  private lastSpeed = 0;
  /** lugar al que devuelve una caida. */
  readonly safePoint = { x: 0, y: 0 };
  private readonly motion = createMotion();
  private readonly tracker: BodyTracker;
  private readonly tank = new PaintEnergy();

  constructor(assets: CharacterAssets, private readonly events: EventBus, private readonly arsenal: Arsenal) {
    this.model = new CharacterModel(assets);
    this.tracker = new BodyTracker(this.model.group, this.motion, SIDE_YAW);
    this.weapon = new SpeakerWeapon(events, this);
    this.vitality = new Vitality(events);
    this.shield = new SonicShield(events, this.tank);
  }

  get health(): number {
    return this.vitality.health;
  }

  get energy(): number {
    return this.tank.value;
  }

  /** alcance del golpe cercano; el escudo lo empuja mas lejos. */
  get meleeReach(): number {
    return this.shield.active ? MELEE.shieldReach : MELEE.reach;
  }

  get isPainted(): boolean {
    return this.paintTime > 0;
  }

  get canTransform(): boolean {
    // con el escudo encendido el medidor nunca esta lleno: nunca conviven las dos protecciones.
    return !this.isPainted && this.energy >= PAINT.maxEnergy;
  }

  spawn(x: number, y: number): void {
    Object.assign(this.body, { x, y, velocityX: 0, velocityY: 0, ground: null });
    Object.assign(this.safePoint, { x, y });
    this.vitality.reset();
    this.shield.turnOff();
    this.tank.value = this.paintTime = this.recoil = this.strike = this.depth = 0;
    this.hurtLock = this.jumpBuffer = 0;
    this.isLaunched = false;
    this.weapon.reset();
    this.facing = 1;
    this.danceTime = -1;
    this.model.reset();
  }

  /** procesa controles, temporizadores y fisica de un cuadro. */
  update(delta: number, input: Input, solids: readonly Solid[]): void {
    this.updateTimers(delta);
    followGround(this.body);
    if (this.hurtLock <= 0) this.handleActions(delta, input);
    const axis = this.hurtLock > 0 ? 0 : input.axis * (this.weapon.isBeaming ? BEAM.moveFactor : 1);
    // los pasos cortos impiden atravesar pasarelas finas a maxima velocidad.
    const steps = Math.max(1, Math.ceil(delta / LOOP.physicsStep));
    for (let i = 0; i < steps; i++) this.stepPhysics(delta / steps, axis, input, solids);
    this.updateGroundState();
  }

  /** refleja el estado en el modelo; se llama tambien fuera de la partida. */
  animate(delta: number, time: number, facingYaw?: number): void {
    const { body, motion } = this;
    // fuera de la partida no hay fisica y el personaje debe seguir apoyado.
    motion.grounded = body.ground !== null || facingYaw !== undefined;
    // en el ascensor nadie la controla: la marcha sale de lo que se movio.
    const pace = facingYaw === undefined ? Math.abs(body.velocityX) : Math.hypot(motion.driftX, motion.driftZ);
    motion.speed = clamp(pace / PLAYER.runSpeed, 0, 1);
    // la aceleracion se mide hacia donde mira, asi el torso se inclina al arrancar y al frenar.
    const velocity = body.velocityX * this.facing;
    motion.thrust = clamp((velocity - this.lastSpeed) / Math.max(delta, 1e-3) / PLAYER.groundAcceleration, -1, 1);
    this.lastSpeed = velocity;
    motion.velocityY = motion.grounded ? 0 : body.velocityY;
    motion.windup = this.weapon.windup;
    motion.recoil = this.recoil;
    motion.charge = this.weapon.charge;
    motion.beaming = this.weapon.isBeaming;
    motion.strike = this.strike;
    motion.shielding = this.shield.active;
    motion.hurt = this.hurtLock > 0;
    motion.transforming = this.paintTime > PAINT.duration - TRANSFORM_POSE_TIME;
    motion.danceTime = this.danceTime;
    const attacking = this.recoil > 0.1 || motion.windup > 0 || motion.beaming || motion.charge > 0 || this.strike > 0;
    const sideYaw = attacking ? ATTACK_YAW : motion.speed > 0.3 ? RUN_YAW : SIDE_YAW;
    this.tracker.turn(facingYaw ?? sideYaw * this.facing, facingYaw === undefined ? 12 : 4.6, delta);
    this.tracker.move(body.x, body.y, this.depth, delta);
    // el parpadeo comunica la invencibilidad temporal; con el escudo ya la comunica la burbuja.
    this.model.group.visible = this.vitality.invincible <= 0 || this.shield.active || this.hurtLock > 0 || Math.sin(time * 42) > -0.35;
    this.model.update(motion, this.isPainted, delta, time);
  }

  /** aplica dano salvo invencibilidad, pintura o lo que alcance a cubrir el escudo. */
  takeDamage(amount: number, sourceX: number): void {
    const { body, vitality } = this;
    if (vitality.invincible > 0) return;
    const chest = body.y + 1;
    if (this.isPainted) {
      vitality.invincible = rules.mercy;
      this.events.emit('paintBlock', body.x, chest);
      return;
    }
    const left = this.shield.absorb(amount, body.x + Math.sign(sourceX - body.x) * 0.7, chest);
    if (left <= 0) {
      vitality.invincible = SHIELD.hitInterval;
      return;
    }
    vitality.hurt(left);
    this.weapon.cancel();
    this.hurtLock = PLAYER.hurtLockTime;
    body.velocityX = (body.x < sourceX ? -1 : 1) * PLAYER.knockbackX;
    body.velocityY = PLAYER.knockbackY;
    this.events.emit('hurt', body.x, chest);
  }

  /** la caida ignora el escudo porque es un error de plataforma y no un golpe. */
  fall(amount: number): void {
    this.vitality.hurt(amount);
    this.events.emit('hurt', this.body.x, this.safePoint.y);
    Object.assign(this.body, { x: this.safePoint.x, y: this.safePoint.y + 0.05, velocityX: 0, velocityY: 0 });
  }

  gainEnergy(amount: number): void {
    if (!this.isPainted) this.tank.value += amount;
  }

  /** queda quieto dentro del ascensor. */
  celebrate(): void {
    this.body.velocityX = this.body.velocityY = 0;
    this.vitality.invincible = this.hurtLock = this.recoil = this.strike = 0;
    this.shield.turnOff();
    this.weapon.reset();
  }

  private updateTimers(delta: number): void {
    this.coyote -= delta;
    this.jumpBuffer -= delta;
    this.weapon.tick(delta);
    this.vitality.update(delta, this.body.x, this.body.y + 1);
    this.shield.update(delta, this.body.x, this.body.y + 1);
    this.strike = Math.max(0, this.strike - delta / MELEE.time);
    this.hurtLock -= delta;
    this.recoil = this.weapon.isBeaming ? 1 : Math.max(0, this.recoil - delta * 3.6);
    if (this.isPainted) {
      this.paintTime = Math.max(0, this.paintTime - delta);
      this.tank.value = (this.paintTime / PAINT.duration) * PAINT.maxEnergy;
      if (this.paintTime === 0) this.events.emit('paintEnd', this.body.x, this.body.y + 1);
    } else if (!this.shield.active) {
      this.gainEnergy(PAINT.passiveGain * delta);
    }
  }

  private handleActions(delta: number, input: Input): void {
    // el rayo queda fijo hacia un lado: girar con el encendido barreria toda la pantalla.
    if (input.axis !== 0 && !this.weapon.isBeaming) this.facing = input.axis > 0 ? 1 : -1;
    if (input.consumePress('jump')) this.jumpBuffer = (input.isTouch ? TOUCH : PLAYER).jumpBufferTime + rules.jumpGrace;
    if (input.consumePress('transform') && this.canTransform) this.startPaint();
    if (input.consumePress('shield') && !this.isPainted) this.shield.toggle(this.body.x, this.body.y + 1);
    this.weapon.handle(delta, input, this.body.x, this.body.y + PLAYER.muzzleHeight);
  }

  private startPaint(): void {
    this.paintTime = PAINT.duration;
    this.events.emit('paintStart', this.body.x, this.body.y + 1);
  }

  /** golpe si hay algo al alcance y onda si no; devuelve la espera hasta el proximo ataque. */
  attack(): number {
    const { body, facing, isPainted } = this;
    const y = body.y + PLAYER.muzzleHeight;
    if (!body.ground && this.arsenal.melee.tryBounce(body.x, y)) return this.bounce();
    if (this.arsenal.melee.tryStrike(body.x, y, facing, this.meleeReach, isPainted ? MELEE.paintDamage : MELEE.damage)) {
      this.strike = 1;
      return MELEE.cooldown;
    }
    const stats = isPainted ? PAINT_SHOT : NORMAL_SHOT;
    this.recoil = 1;
    const x = body.x + facing * PLAYER.muzzleReach;
    this.arsenal.projectiles.fire(x, y, facing, stats, this.model.speakers);
    this.events.emit(isPainted ? 'paintShot' : 'shot', x, y);
    // la espera del disparo se cuenta desde el toque, que ya gasto la preparacion.
    return stats.cooldown - SHOT_WINDUP;
  }

  private bounce(): number {
    this.body.velocityY = BOUNCE.speed;
    this.isLaunched = true;
    this.strike = 1;
    return BOUNCE.rest;
  }

  /** rayo sostenido que sale de los dos parlantes. */
  fireBeam(): void {
    this.recoil = 1;
    this.arsenal.beam.fire(this.isPainted);
  }

  private stepPhysics(delta: number, axis: number, input: Input, solids: readonly Solid[]): void {
    const { body } = this;
    const acceleration = (body.ground ? groundAcceleration(axis, body.velocityX) : PLAYER.airAcceleration) * (input.isTouch ? TOUCH.grip : 1);
    if (this.hurtLock <= 0) {
      body.velocityX = approach(body.velocityX, axis * PLAYER.runSpeed, acceleration * delta);
    }
    // el margen tras dejar el borde y la memoria del boton perdonan errores de milisegundos.
    if (this.jumpBuffer > 0 && this.coyote > 0) this.jump();
    if (body.velocityY <= 0) this.isLaunched = false;
    if (!this.isLaunched && !input.isHeld('jump') && body.velocityY > 0 && this.hurtLock <= 0) {
      body.velocityY -= body.velocityY * (1 - PLAYER.jumpCutFactor) * Math.min(1, delta * 22);
    }
    // caer mas rapido que subir da peso al salto sin reducir su altura.
    const pull = this.weapon.isBeaming ? BEAM.gravityFactor : 1;
    const gravity = (body.velocityY > 0 ? PLAYER.gravityRising : PLAYER.gravityFalling) * pull;
    body.velocityY = Math.max(body.velocityY - gravity * delta, -PLAYER.maxFallSpeed);
    moveBody(body, solids, delta);
    if (body.ground) this.coyote = (input.isTouch ? TOUCH : PLAYER).coyoteTime + rules.jumpGrace;
  }

  private jump(): void {
    this.body.velocityY = PLAYER.jumpSpeed;
    this.body.ground = null;
    this.jumpBuffer = this.coyote = 0;
    this.events.emit('jump', this.body.x, this.body.y);
  }

  private updateGroundState(): void {
    const { ground } = this.body;
    if (ground && !this.wasGrounded) this.events.emit('land', this.body.x, this.body.y);
    this.wasGrounded = ground !== null;
    const isStable = ground?.firm && this.body.x > ground.minX + 0.6 && this.body.x < ground.maxX - 0.6;
    // solo se guarda suelo firme: reaparecer sobre una plataforma movil seria injusto.
    if (isStable) Object.assign(this.safePoint, { x: this.body.x, y: this.body.y });
  }

  /** punto del que nace la luz de los parlantes. */
  writeMuzzle(target: THREE.Vector3): void {
    target.set(this.body.x + this.facing * 0.55, this.body.y + PLAYER.muzzleHeight, 0.7);
  }
}
