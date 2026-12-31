import type { Boss } from '../boss/Boss';
import { PAINT, PLAYER, SHIELD } from '../config/gameConfig';
import type { Player } from '../entities/Player';
import { requireElement } from './dom';

/** panel de vida, energia y estado. */
export class Hud {
  private readonly root = requireElement('hud');
  private readonly healthFill = requireElement('health-fill');
  private readonly healthBar = requireElement('health-bar');
  private readonly energyFill = requireElement('energy-fill');
  private readonly energyBar = requireElement('energy-bar');
  private readonly status = requireElement('status');
  private readonly transformButton = requireElement('touch-transform');
  private readonly shieldButton = requireElement('touch-shield');
  private readonly bossBar = requireElement('boss-bar');
  private readonly bossFill = requireElement('boss-fill');
  private readonly bossName = requireElement('boss-name');
  private readonly tip = requireElement('tip');
  private lastTip = '';
  private lastHealth = -1;
  private lastBoss = -1;
  private lastTitle = '';
  private lastEnergy = -1;
  private lastStatus = '';
  private isBossShown = false;
  private lastFlags = -1;

  onPause(callback: () => void): void {
    requireElement('pause-button').addEventListener('click', callback);
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
  }

  /** escribe en el dom solo cuando un valor cambia, para no forzar repintados. */
  update(player: Player, boss: Boss | null, tip: string): void {
    this.updateBoss(boss);
    if (tip !== this.lastTip) {
      this.lastTip = tip;
      // al irse conserva las letras para que el fundido no muestre un cartel vacio.
      if (tip) this.tip.textContent = tip;
      this.tip.classList.toggle('is-shown', tip !== '');
    }
    const health = Math.round(player.health);
    if (health !== this.lastHealth) {
      this.lastHealth = health;
      this.healthFill.style.transform = `scaleX(${health / PLAYER.maxHealth})`;
      this.healthBar.setAttribute('aria-valuenow', String(health));
      this.root.classList.toggle('is-critical', health <= 25);
    }
    const energy = Math.floor(player.energy);
    if (energy !== this.lastEnergy) {
      this.lastEnergy = energy;
      this.energyFill.style.transform = `scaleX(${energy / PAINT.maxEnergy})`;
      this.energyBar.setAttribute('aria-valuenow', String(energy));
      this.transformButton.style.setProperty('--charge', `${(energy / PAINT.maxEnergy) * 100}%`);
    }
    this.updateFlags(player);
    this.updateStatus(player);
  }

  private updateBoss(boss: Boss | null): void {
    const isBossShown = boss !== null && boss.isFighting && !boss.isDefeated;
    if (isBossShown !== this.isBossShown) {
      this.isBossShown = isBossShown;
      this.bossBar.hidden = !isBossShown;
      // la ayuda baja un renglon para no taparle la barra.
      this.tip.classList.toggle('is-below-boss', isBossShown);
    }
    if (!isBossShown) return;
    if (boss.title !== this.lastTitle) this.bossName.textContent = this.lastTitle = boss.title;
    const health = Math.ceil(boss.health);
    if (health === this.lastBoss) return;
    this.lastBoss = health;
    this.bossFill.style.transform = `scaleX(${health / 100})`;
    this.bossBar.setAttribute('aria-valuenow', String(health));
  }

  private updateStatus(player: Player): void {
    const status = this.describe(player);
    if (status === this.lastStatus) return;
    this.lastStatus = status;
    this.status.textContent = status;
  }

  /** marcas visuales del estado, reunidas en un numero para tocar las clases solo cuando algo cambia. */
  private updateFlags({ canTransform, isPainted, shield, vitality, energy }: Player): void {
    const canShield = shield.active || (!isPainted && energy >= SHIELD.minEnergy);
    const flags = Number(canTransform) + Number(isPainted) * 2 + Number(shield.active) * 4 + Number(vitality.isRecovering) * 8 + Number(canShield) * 16;
    if (flags === this.lastFlags) return;
    this.lastFlags = flags;
    this.root.classList.toggle('is-ready', canTransform);
    this.root.classList.toggle('is-painted', isPainted);
    this.root.classList.toggle('is-shielded', shield.active);
    this.root.classList.toggle('is-recovering', vitality.isRecovering);
    this.transformButton.classList.toggle('is-ready', canTransform);
    this.shieldButton.classList.toggle('is-ready', canShield);
    this.shieldButton.classList.toggle('is-active', shield.active);
  }

  private describe(player: Player): string {
    if (player.weapon.isReady) return 'Rayo listo: suelta para lanzarlo';
    if (player.weapon.charge > 0) return 'Cargando los parlantes';
    if (player.isPainted) return `Pintura negra: ${Math.ceil(player.paintTime)} s`;
    if (player.shield.active) return `Escudo: ${Math.ceil(player.energy / SHIELD.drain)} s`;
    return player.canTransform ? 'Pintura lista' : 'Parlantes';
  }
}
