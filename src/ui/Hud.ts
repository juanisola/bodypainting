import type { ShadowBoss } from '../boss/ShadowBoss';
import { PAINT, PLAYER, SHADOW } from '../config/gameConfig';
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
  private readonly bossBar = requireElement('boss-bar');
  private readonly bossFill = requireElement('boss-fill');
  private lastHealth = -1;
  private lastBoss = -1;
  private lastEnergy = -1;
  private lastStatus = '';
  private isBossShown = false;

  onPause(callback: () => void): void {
    requireElement('pause-button').addEventListener('click', callback);
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
  }

  /** escribe en el dom solo cuando un valor cambia, para no forzar repintados. */
  update(player: Player, boss: ShadowBoss): void {
    this.updateBoss(boss);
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
    }
    this.updateStatus(player);
  }

  private updateBoss(boss: ShadowBoss): void {
    const isBossShown = boss.isFighting && !boss.isDefeated;
    if (isBossShown !== this.isBossShown) {
      this.isBossShown = isBossShown;
      this.bossBar.hidden = !isBossShown;
    }
    if (!isBossShown) return;
    const health = Math.ceil(boss.health);
    if (health === this.lastBoss) return;
    this.lastBoss = health;
    this.bossFill.style.transform = `scaleX(${health / SHADOW.maxHealth})`;
    this.bossBar.setAttribute('aria-valuenow', String(health));
  }

  private updateStatus(player: Player): void {
    const status = this.describe(player);
    if (status === this.lastStatus) return;
    this.lastStatus = status;
    this.status.textContent = status;
    this.root.classList.toggle('is-ready', player.canTransform);
    this.root.classList.toggle('is-painted', player.isPainted);
    this.transformButton.classList.toggle('is-ready', player.canTransform);
  }

  private describe(player: Player): string {
    if (player.weapon.isReady) return 'Rayo listo: suelta para lanzarlo';
    if (player.weapon.charge > 0) return 'Cargando los parlantes';
    if (player.isPainted) return `Pintura negra: ${Math.ceil(player.paintTime)} s`;
    return player.canTransform ? 'Pintura lista' : 'Parlantes';
  }
}
