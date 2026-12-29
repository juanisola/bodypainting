import * as THREE from 'three';
import { CharacterModel } from '../character/CharacterModel';
import type { CharacterAssets } from '../character/characterAssets';
import { createMotion } from '../character/motionState';
import { BEAM, LOOP, NORMAL_SHOT, PAINT, PAINT_SHOT, PLAYER } from '../config/gameConfig';
import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import { approach, clamp, damp } from '../core/math';
import { followGround, moveBody, type Body, type Solid } from '../physics/collision';
import type { Projectiles } from './Projectiles';
import type { SonicBeam } from './SonicBeam';
import { SpeakerWeapon, type WeaponCarrier } from './SpeakerWeapon';

/** giro del modelo: se deja ver parte del frente para que se distingan los parlantes. */
const SIDE_YAW = 1.08;
const RUN_YAW = 1.32;
/** al usar los parlantes gira hacia camara para que se vea de donde sale el ataque. */
const ATTACK_YAW = 0.86;
const TRANSFORM_POSE_TIME = 0.75;
/** mas rapido que esto no es movimiento sino una reaparicion. */
const MAX_DRIFT = 14;

/** personaje jugable: movimiento, disparo, vida y transformacion. */
export class Player implements WeaponCarrier {
  readonly body: Body = {
    x: 0, y: 0, velocityX: 0, velocityY: 0, halfWidth: PLAYER.halfWidth, height: PLAYER.height, ground: null,
  };
  readonly model: CharacterModel;
  health: number = PLAYER.maxHealth;
  energy = 0;
  paintTime = 0;
  facing: 1 | -1 = 1;
  recoil = 0;
  /** profundidad fuera del plano de juego: solo cambia al entrar al ascensor. */
  depth = 0;
  readonly weapon: SpeakerWeapon;
  private coyote = 0;
  private jumpBuffer = 0;
  private invincible = 0;
  private hurtLock = 0;
  private wasGrounded = true;
  /** reloj del baile final; negativo mientras no corresponde. */
  danceTime = -1;
  /** hacia donde mira durante el viaje final. */
  rideYaw = 0;
  private lastSpeed = 0;
  private yaw = SIDE_YAW;
  private readonly safePoint = { x: 0, y: 0 };
  private readonly motion = createMotion();

  constructor(assets: CharacterAssets, private readonly events: EventBus, private readonly projectiles: Projectiles, private readonly beam: SonicBeam) {
    this.model = new CharacterModel(assets);
    this.weapon = new SpeakerWeapon(events, this);
  }

  get isPainted(): boolean {
    return this.paintTime > 0;
  }

  get canTransform(): boolean {
    return !this.isPainted && this.energy >= PAINT.maxEnergy;
  }

  spawn(x: number, y: number): void {
    Object.assign(this.body, { x, y, velocityX: 0, velocityY: 0, ground: null });
    Object.assign(this.safePoint, { x, y });
    this.health = PLAYER.maxHealth;
    this.energy = this.paintTime = this.recoil = this.depth = 0;
    this.invincible = this.hurtLock = this.jumpBuffer = 0;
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
    motion.hurt = this.hurtLock > 0;
    motion.transforming = this.paintTime > PAINT.duration - TRANSFORM_POSE_TIME;
    motion.danceTime = this.danceTime;
    const attacking = this.recoil > 0.1 || motion.windup > 0 || motion.beaming || motion.charge > 0;
    const sideYaw = attacking ? ATTACK_YAW : motion.speed > 0.3 ? RUN_YAW : SIDE_YAW;
    this.turnBody(facingYaw ?? sideYaw * this.facing, facingYaw === undefined ? 12 : 4.6, delta);
    this.moveBodyTo(body.x, body.y, this.depth, delta);
    // el parpadeo comunica la invencibilidad temporal.
    this.model.group.visible = this.invincible <= 0 || this.hurtLock > 0 || Math.sin(time * 42) > -0.35;
    this.model.update(motion, this.isPainted, delta, time);
  }

  private turnBody(target: number, rate: number, delta: number): void {
    const before = this.yaw;
    this.yaw = damp(before, target, rate, delta);
    this.motion.spin = (this.yaw - before) / Math.max(delta, 1e-3);
    this.model.group.rotation.y = this.yaw;
  }

  /** mide el desplazamiento visto desde el cuerpo: con eso los pies saben cuanto se corrio el piso. */
  private moveBodyTo(x: number, y: number, z: number, delta: number): void {
    const { position } = this.model.group;
    const inverse = 1 / Math.max(delta, 1e-3);
    const speedX = (x - position.x) * inverse;
    const speedZ = (z - position.z) * inverse;
    const jumped = Math.hypot(speedX, speedZ) > MAX_DRIFT;
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    this.motion.driftX = jumped ? 0 : speedX * cos - speedZ * sin;
    this.motion.driftZ = jumped ? 0 : speedX * sin + speedZ * cos;
    position.set(x, y, z);
  }

  /** aplica dano salvo invencibilidad o escudo de pintura. */
  takeDamage(amount: number, sourceX: number): void {
    if (this.invincible > 0) return;
    this.invincible = PLAYER.invincibleTime;
    if (this.isPainted) {
      this.events.emit('shieldBlock', this.body.x, this.body.y + 1);
      return;
    }
    this.health = Math.max(0, this.health - amount);
    this.weapon.cancel();
    this.hurtLock = PLAYER.hurtLockTime;
    this.body.velocityX = (this.body.x < sourceX ? -1 : 1) * PLAYER.knockbackX;
    this.body.velocityY = PLAYER.knockbackY;
    this.events.emit('hurt', this.body.x, this.body.y + 1);
  }

  /** la caida ignora el escudo porque es un error de plataforma y no un golpe. */
  fall(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    this.events.emit('hurt', this.body.x, this.safePoint.y);
    Object.assign(this.body, { x: this.safePoint.x, y: this.safePoint.y + 0.05, velocityX: 0, velocityY: 0 });
    this.invincible = PLAYER.invincibleTime;
  }

  gainEnergy(amount: number): void {
    if (!this.isPainted) this.energy = Math.min(PAINT.maxEnergy, this.energy + amount);
  }

  heal(amount: number): void {
    this.health = Math.min(PLAYER.maxHealth, this.health + amount);
  }

  /** queda quieto dentro del ascensor. */
  celebrate(): void {
    this.body.velocityX = this.body.velocityY = 0;
    this.invincible = this.hurtLock = this.recoil = 0;
    this.weapon.reset();
  }

  private updateTimers(delta: number): void {
    this.coyote -= delta;
    this.jumpBuffer -= delta;
    this.weapon.tick(delta);
    this.invincible -= delta;
    this.hurtLock -= delta;
    this.recoil = this.weapon.isBeaming ? 1 : Math.max(0, this.recoil - delta * 3.6);
    if (this.isPainted) {
      this.paintTime = Math.max(0, this.paintTime - delta);
      this.energy = (this.paintTime / PAINT.duration) * PAINT.maxEnergy;
      if (this.paintTime === 0) this.events.emit('paintEnd', this.body.x, this.body.y + 1);
    } else {
      this.gainEnergy(PAINT.passiveGain * delta);
    }
  }

  private handleActions(delta: number, input: Input): void {
    // el rayo queda fijo hacia un lado: girar con el encendido barreria toda la pantalla.
    if (input.axis !== 0 && !this.weapon.isBeaming) this.facing = input.axis > 0 ? 1 : -1;
    if (input.consumePress('jump')) this.jumpBuffer = PLAYER.jumpBufferTime;
    if (input.consumePress('transform') && this.canTransform) this.startPaint();
    this.weapon.handle(delta, input, this.body.x, this.body.y + PLAYER.muzzleHeight);
  }

  private startPaint(): void {
    this.paintTime = PAINT.duration;
    this.invincible = Math.max(this.invincible, 0.01);
    this.events.emit('paintStart', this.body.x, this.body.y + 1);
  }

  /** onda corta, una por toque. */
  fireShot(): void {
    const stats = this.isPainted ? PAINT_SHOT : NORMAL_SHOT;
    this.recoil = 1;
    const x = this.body.x + this.facing * PLAYER.muzzleReach;
    const y = this.body.y + PLAYER.muzzleHeight;
    this.projectiles.fire(x, y, this.facing, stats, this.model.speakers);
    this.events.emit(this.isPainted ? 'paintShot' : 'shot', x, y);
  }

  /** rayo sostenido que sale de los dos parlantes. */
  fireBeam(): void {
    this.recoil = 1;
    this.beam.fire(this.isPainted);
  }

  private stepPhysics(delta: number, axis: number, input: Input, solids: readonly Solid[]): void {
    const { body } = this;
    const acceleration = body.ground ? this.groundAcceleration(axis) : PLAYER.airAcceleration;
    if (this.hurtLock <= 0) {
      body.velocityX = approach(body.velocityX, axis * PLAYER.runSpeed, acceleration * delta);
    }
    // el margen tras dejar el borde y la memoria del boton perdonan errores de milisegundos.
    if (this.jumpBuffer > 0 && this.coyote > 0) this.jump();
    if (!input.isHeld('jump') && body.velocityY > 0 && this.hurtLock <= 0) {
      body.velocityY -= body.velocityY * (1 - PLAYER.jumpCutFactor) * Math.min(1, delta * 22);
    }
    // caer mas rapido que subir da peso al salto sin reducir su altura.
    const pull = this.weapon.isBeaming ? BEAM.gravityFactor : 1;
    const gravity = (body.velocityY > 0 ? PLAYER.gravityRising : PLAYER.gravityFalling) * pull;
    body.velocityY = Math.max(body.velocityY - gravity * delta, -PLAYER.maxFallSpeed);
    moveBody(body, solids, delta);
    if (body.ground) this.coyote = PLAYER.coyoteTime;
  }

  /** arrancar y frenar cuestan; girar sobre la marcha sigue siendo inmediato para no perder control. */
  private groundAcceleration(axis: number): number {
    if (axis === 0) return PLAYER.groundBrake;
    return axis * this.body.velocityX < 0 ? PLAYER.groundTurn : PLAYER.groundAcceleration;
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
    const isStable = ground && !ground.oneWay
      && this.body.x > ground.minX + 0.6 && this.body.x < ground.maxX - 0.6;
    // solo se guarda suelo firme: reaparecer sobre una plataforma movil seria injusto.
    if (isStable) Object.assign(this.safePoint, { x: this.body.x, y: this.body.y });
  }

  /** punto del que nace la luz de los parlantes. */
  writeMuzzle(target: THREE.Vector3): void {
    target.set(this.body.x + this.facing * 0.55, this.body.y + PLAYER.muzzleHeight, 0.7);
  }
}
