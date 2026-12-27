import { SPRITES } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';

const VEINS = [
  { name: 'Камень', color: '#8F99A3', speck: '#CBD5E1', hp: 40, ore: 5, em: 12 },
  { name: 'Уголь', color: '#5D6670', speck: '#1E242B', hp: 55, ore: 7, em: 18 },
  { name: 'Железо', color: '#99A3AD', speck: '#F3D7BC', hp: 70, ore: 10, em: 25 },
  { name: 'Золото', color: '#8F99A3', speck: '#FFD43B', hp: 85, ore: 14, em: 36 },
  { name: 'Алмаз', color: '#7D8A96', speck: '#38E8FF', hp: 100, ore: 20, em: 52 },
  { name: 'Изумруд', color: '#6E7F79', speck: '#2EE86C', hp: 120, ore: 28, em: 75 },
];

export class MineGame {
  constructor(canvas, store, onDone) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.onDone = onDone;

    this.raf = null;
    this.finished = false;
    this.swingsLeft = 10;
    this.veinIdx = 0;
    this.veinHp = VEINS[0].hp;
    this.combo = 0;
    this.barPos = 0.2;
    this.barDir = 1;
    this.barSpeed = 1.25;
    this.swingAnim = 0;
    this.shake = 0;
    this.earned = { emeralds: 0, ore: 0, chests: 0 };
    this.particles = [];
    this.floaters = [];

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
    this.onPointerDown = (e) => {
      e.preventDefault();
      this.swing();
    };
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    if (!this.finished && (this.earned.emeralds > 0 || this.earned.ore > 0 || this.earned.chests > 0)) {
      this.finished = true;
      this.store.grantMinigameRewards(this.earned);
    }
  }

  swing() {
    if (this.finished) return;
    sound.unlock();
    this.swingsLeft -= 1;
    this.swingAnim = 0.2;
    const dist = Math.abs(this.barPos - 0.5);
    let mult = 1;
    let label = 'УДАР';
    let col = '#FFFFFF';
    if (dist < 0.08) {
      mult = 3;
      this.combo += 1;
      label = `КРИТ ×3!`;
      col = '#FFE14D';
      sound.crit();
    } else if (dist < 0.2) {
      mult = 2;
      this.combo += 1;
      label = 'ОТЛИЧНО ×2';
      col = '#7CFF9B';
      sound.hit();
    } else {
      this.combo = 0;
      sound.swing();
    }

    const dmg = Math.round((24 + this.store.state.buildings.mine * 5) * mult * (1 + this.combo * 0.12));
    this.veinHp -= dmg;
    this.shake = mult >= 2 ? 7 : 3;

    const cx = this.w / 2;
    const cy = this.h * 0.43;
    this.floaters.push({ x: cx, y: cy - 34, text: `${label} -${dmg}`, color: col, life: 0.75 });
    const v = VEINS[this.veinIdx];
    for (let i = 0; i < (mult * 6); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      this.particles.push({
        x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 40,
        size: 5 + Math.random() * 4, color: i % 2 ? v.speck : v.color, life: 0.55,
      });
    }

    // Small reward every swing
    this.earned.ore += Math.max(1, mult);
    this.earned.emeralds += mult * 2;

    if (this.veinHp <= 0) {
      sound.blockBreak();
      this.earned.ore += v.ore;
      this.earned.emeralds += v.em;
      this.floaters.push({ x: cx, y: cy - 58, text: `+${v.em}💎 +${v.ore}⛏`, color: '#FFE14D', life: 1.0 });
      this.veinIdx += 1;
      if (this.veinIdx >= VEINS.length) {
        this.earned.chests += 1;
        sound.chest();
        this.finish(true);
        return;
      }
      this.veinHp = VEINS[this.veinIdx].hp;
      this.barSpeed = Math.min(2.2, 1.25 + this.veinIdx * 0.16);
    }

    if (this.swingsLeft <= 0) {
      this.finish(false);
    }
  }

  finish(fullClear) {
    if (this.finished) return;
    this.finished = true;
    this.store.grantMinigameRewards(this.earned);
    const msg = fullClear
      ? `Все жилы разбиты! +${this.earned.emeralds} 💎  +${this.earned.ore} ⛏  +1 сундук!`
      : `Добыча: +${this.earned.emeralds} 💎  +${this.earned.ore} ⛏`;
    this.onDone(msg, this.earned);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (!this.finished) {
      this.barPos += this.barDir * this.barSpeed * dt;
      if (this.barPos >= 1) {
        this.barPos = 1;
        this.barDir = -1;
      } else if (this.barPos <= 0) {
        this.barPos = 0;
        this.barDir = 1;
      }
    }
    if (this.swingAnim > 0) this.swingAnim = Math.max(0, this.swingAnim - dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }

    this.render();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // Bright mine cavern backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, this.h);
    bg.addColorStop(0, '#3C4E63');
    bg.addColorStop(1, '#263240');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    // Torches
    ctx.fillStyle = '#8B572A';
    ctx.fillRect(28, 70, 8, 28);
    ctx.fillRect(this.w - 36, 70, 8, 28);
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(26, 60, 12, 12);
    ctx.fillRect(this.w - 38, 60, 12, 12);

    // Header stats
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px Rubik, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Удары: ${this.swingsLeft}`, 12, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFE14D';
    ctx.fillText(`Комбо: ×${this.combo}`, this.w - 12, 24);

    // Ore block
    const v = VEINS[Math.min(this.veinIdx, VEINS.length - 1)];
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const bx = this.w / 2 - 48 + sx;
    const by = this.h * 0.43 - 48 + sy;

    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(bx - 4, by - 4, 104, 104);
    ctx.fillStyle = v.color;
    ctx.fillRect(bx, by, 96, 96);
    // Ore specks
    ctx.fillStyle = v.speck;
    const spots = [[14, 18, 16, 12], [58, 22, 18, 14], [26, 56, 20, 14], [64, 62, 16, 16], [42, 36, 12, 12]];
    for (const [px, py, pw, ph] of spots) ctx.fillRect(bx + px, by + py, pw, ph);

    // Block label + HP bar
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 14px Rubik, sans-serif';
    ctx.fillText(v.name, this.w / 2, by - 12);
    ctx.fillStyle = '#1E242B';
    ctx.fillRect(this.w / 2 - 52, by + 106, 104, 12);
    ctx.fillStyle = '#2EE86C';
    ctx.fillRect(this.w / 2 - 50, by + 108, 100 * Math.max(0, this.veinHp / v.hp), 8);

    // Pickaxe swing animation
    ctx.save();
    ctx.translate(this.w / 2 + 54, this.h * 0.44 - 16);
    const rot = this.swingAnim > 0 ? -1.15 * (this.swingAnim / 0.2) : 0.25;
    ctx.rotate(rot);
    ctx.drawImage(SPRITES.pickaxe, -24, -46, 48, 48);
    ctx.restore();

    // Timing bar
    const barW = this.w - 40;
    const barX = 20;
    const barY = this.h - 42;
    ctx.fillStyle = '#1A2027';
    ctx.fillRect(barX - 3, barY - 3, barW + 6, 26);
    ctx.fillStyle = '#EF5350';
    ctx.fillRect(barX, barY, barW, 20);
    // Good zone
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(barX + barW * 0.3, barY, barW * 0.4, 20);
    // Crit center zone
    ctx.fillStyle = '#FFE14D';
    ctx.fillRect(barX + barW * 0.42, barY, barW * 0.16, 20);
    // Moving cursor
    const cx = barX + barW * this.barPos;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 4, barY - 5, 8, 30);

    // Particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    // Floaters
    ctx.font = '900 14px Rubik, sans-serif';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#111827';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
