import { SPRITES } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';

export class FishingGame {
  constructor(canvas, store, onDone) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.onDone = onDone;

    this.raf = null;
    this.holding = false;
    this.finished = false;
    this.zonePos = 0.5;
    this.zoneVel = 0;
    this.zoneSize = 0.28;
    this.fishPos = 0.5;
    this.fishTarget = 0.3;
    this.fishTimer = 0.8;
    this.progress = 0.32;
    this.timeLeft = 18;
    this.t = 0;

    this.resize();
    this.bind();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(260, rect.width || 320);
    this.h = Math.max(220, rect.height || 280);
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  bind() {
    this.onDown = (e) => {
      e.preventDefault();
      sound.unlock();
      this.holding = true;
    };
    this.onUp = () => {
      this.holding = false;
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }

  finish(caught) {
    if (this.finished) return;
    this.finished = true;
    const baseScale = 1 + (this.store.state.buildings.keep - 1) * 0.25;
    const rewards = caught
      ? { emeralds: Math.round(65 * baseScale), ore: Math.round(14 * baseScale), chests: Math.random() < 0.5 ? 1 : 0 }
      : { emeralds: Math.round(18 * baseScale), ore: 3, chests: 0 };
    this.store.grantMinigameRewards(rewards);
    if (caught) sound.chest();
    else sound.hit();
    const msg = caught
      ? `Улов! +${rewards.emeralds} 💎  +${rewards.ore} ⛏${rewards.chests ? '  +1 сундук!' : ''}`
      : `Рыба сорвалась. Утешительно: +${rewards.emeralds} 💎  +${rewards.ore} ⛏`;
    this.onDone(msg, rewards);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.t += dt;

    if (!this.finished) {
      this.timeLeft -= dt;

      // Zone physics (0 = top, 1 = bottom)
      this.zoneVel += (this.holding ? -2.4 : 2.1) * dt;
      this.zoneVel *= Math.pow(0.25, dt);
      this.zonePos += this.zoneVel * dt;
      const half = this.zoneSize / 2;
      if (this.zonePos < half) {
        this.zonePos = half;
        this.zoneVel = 0;
      } else if (this.zonePos > 1 - half) {
        this.zonePos = 1 - half;
        this.zoneVel = 0;
      }

      // Fish darting
      this.fishTimer -= dt;
      if (this.fishTimer <= 0) {
        this.fishTarget = 0.12 + Math.random() * 0.76;
        this.fishTimer = 0.65 + Math.random() * 0.9;
      }
      this.fishPos += (this.fishTarget - this.fishPos) * dt * 2.4;

      // Overlap check
      if (Math.abs(this.fishPos - this.zonePos) <= half + 0.03) {
        this.progress = Math.min(1, this.progress + dt * 0.34);
      } else {
        this.progress = Math.max(0, this.progress - dt * 0.17);
      }

      if (this.progress >= 1) this.finish(true);
      else if (this.timeLeft <= 0) this.finish(false);
    }

    this.render();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // Sunny pond backdrop
    const frame = Math.floor(this.t * 2) % 2;
    const wt = frame ? SPRITES.water1 : SPRITES.water0;
    for (let y = 0; y < this.h; y += 36) {
      for (let x = 0; x < this.w; x += 36) {
        ctx.drawImage(wt, x, y, 36, 36);
      }
    }

    // Grass bank strip on left
    ctx.fillStyle = '#63C74D';
    ctx.fillRect(0, 0, 52, this.h);
    ctx.fillStyle = '#8B572A';
    ctx.fillRect(50, 0, 6, this.h);
    ctx.drawImage(SPRITES.trees.meadow, 6, 30, 42, 50);

    // Time text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 14px Rubik, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Время: ${Math.max(0, Math.ceil(this.timeLeft))}с`, 68, 26);

    // Fishing tube
    const tubeX = this.w * 0.56;
    const tubeY = 38;
    const tubeW = 46;
    const tubeH = this.h - 62;
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(tubeX - 4, tubeY - 4, tubeW + 8, tubeH + 8);
    ctx.fillStyle = '#0D4761';
    ctx.fillRect(tubeX, tubeY, tubeW, tubeH);

    // Catch zone
    const zH = tubeH * this.zoneSize;
    const zY = tubeY + tubeH * this.zonePos - zH / 2;
    ctx.fillStyle = 'rgba(46, 232, 108, 0.86)';
    ctx.fillRect(tubeX + 3, zY, tubeW - 6, zH);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(tubeX + 3, zY, tubeW - 6, zH);

    // Fish icon
    const fY = tubeY + tubeH * this.fishPos;
    ctx.drawImage(SPRITES.fish, tubeX + 6, fY - 17, 34, 34);

    // Progress meter on right
    const pX = tubeX + tubeW + 18;
    const pW = 18;
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(pX - 3, tubeY - 3, pW + 6, tubeH + 6);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(pX, tubeY, pW, tubeH);
    const fillH = tubeH * this.progress;
    ctx.fillStyle = this.progress > 0.7 ? '#FFE14D' : '#2EE86C';
    ctx.fillRect(pX, tubeY + tubeH - fillH, pW, fillH);
  }
}
