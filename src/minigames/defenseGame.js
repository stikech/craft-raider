import { SPRITES } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';

export class DefenseGame {
  constructor(canvas, store, onDone) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.onDone = onDone;

    this.raf = null;
    this.finished = false;
    this.timeLeft = 25;
    this.gateHp = 100;
    this.maxGateHp = 100;
    this.kills = 0;
    this.holding = false;
    this.aimX = 160;
    this.aimY = 90;
    this.fireCd = 0;
    this.spawnCd = 0.5;
    this.mobs = [];
    this.bolts = [];
    this.particles = [];

    this.resize();
    this.aimX = this.w / 2;
    this.aimY = this.h * 0.3;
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
    const setAim = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.aimX = e.clientX - rect.left;
      this.aimY = e.clientY - rect.top;
    };
    this.onDown = (e) => {
      e.preventDefault();
      sound.unlock();
      this.holding = true;
      setAim(e);
      this.fireBolt();
    };
    this.onMove = (e) => {
      if (this.holding) setAim(e);
    };
    this.onUp = () => { this.holding = false; };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    if (!this.finished && this.kills > 0) {
      this.finish(false, true);
    }
  }

  fireBolt() {
    if (this.finished || this.fireCd > 0) return;
    const ox = this.w / 2;
    const oy = this.h - 46;
    const ang = Math.atan2(this.aimY - oy, this.aimX - ox);
    this.bolts.push({ x: ox, y: oy, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, ang, life: 1.2 });
    this.fireCd = 0.16;
    sound.bow();
  }

  spawnMob() {
    const r = Math.random();
    const kind = r < 0.2 ? 'creeper' : r < 0.5 ? 'spider' : 'zombie';
    const baseHp = kind === 'creeper' ? 50 : kind === 'spider' ? 28 : 42;
    const speed = kind === 'spider' ? 58 : kind === 'creeper' ? 42 : 34;
    this.mobs.push({
      kind,
      x: 26 + Math.random() * (this.w - 52),
      y: -18,
      hp: baseHp,
      maxHp: baseHp,
      speed: speed + (25 - this.timeLeft) * 0.85,
      dmg: kind === 'creeper' ? 24 : 12,
    });
  }

  finish(won, silent = false) {
    if (this.finished) return;
    this.finished = true;
    const keepScale = 1 + (this.store.state.buildings.keep - 1) * 0.25;
    const emeralds = Math.round((this.kills * 4 + (won ? 55 : 0)) * keepScale);
    const ore = Math.round((this.kills * 1.1 + (won ? 14 : 0)) * keepScale);
    const chests = won ? 1 : 0;
    this.store.grantMinigameRewards({ emeralds, ore, chests });
    if (!silent) {
      if (won) sound.victory();
      else sound.boom();
      const msg = won
        ? `База спасена! +${emeralds} 💎  +${ore} ⛏  +1 кейс!`
        : `Ворота пробиты! Награда: +${emeralds} 💎  +${ore} ⛏`;
      this.onDone(msg, { emeralds, ore, chests });
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.finished) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.fireCd > 0) this.fireCd -= dt;
      if (this.holding) this.fireBolt();

      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        this.spawnMob();
        this.spawnCd = Math.max(0.42, 1.05 - (25 - this.timeLeft) * 0.025);
      }

      const gateY = this.h - 48;
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        m.y += m.speed * dt;
        if (m.y >= gateY) {
          this.gateHp -= m.dmg;
          sound.hurt();
          this.mobs.splice(i, 1);
          if (this.gateHp <= 0) {
            this.gateHp = 0;
            this.finish(false);
            break;
          }
        }
      }

      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const b = this.bolts[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -20 || b.x > this.w + 20 || b.y < -20) {
          this.bolts.splice(i, 1);
          continue;
        }
        for (let j = this.mobs.length - 1; j >= 0; j--) {
          const m = this.mobs[j];
          if (Math.hypot(m.x - b.x, m.y - b.y) < 22) {
            m.hp -= 24 + this.store.state.buildings.keep * 4;
            for (let k = 0; k < 5; k++) {
              this.particles.push({
                x: m.x, y: m.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120,
                color: '#FFE14D', life: 0.35,
              });
            }
            this.bolts.splice(i, 1);
            if (m.hp <= 0) {
              this.kills += 1;
              sound.blockBreak();
              this.mobs.splice(j, 1);
            }
            break;
          }
        }
      }

      if (this.timeLeft <= 0 && !this.finished) {
        this.finish(true);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    this.render();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // Meadow battlefield
    const tiles = SPRITES.tiles.meadow;
    for (let y = 0; y < this.h; y += 36) {
      for (let x = 0; x < this.w; x += 36) {
        ctx.drawImage(tiles[(x + y) % tiles.length], x, y, 36, 36);
      }
    }

    // Cobble wall + gate at bottom
    const gateY = this.h - 46;
    for (let x = 0; x < this.w; x += 32) {
      ctx.drawImage(SPRITES.cobble, x, gateY, 32, 46);
    }
    ctx.drawImage(SPRITES.keep, this.w / 2 - 22, gateY - 8, 44, 44);

    // Mobs
    for (const m of this.mobs) {
      const spr = SPRITES.mobs[m.kind] || SPRITES.mobs.zombie;
      ctx.drawImage(spr, m.x - 18, m.y - 18, 36, 36);
      if (m.hp < m.maxHp) {
        ctx.fillStyle = '#2B1D12'; ctx.fillRect(m.x - 14, m.y - 23, 28, 5);
        ctx.fillStyle = '#FF4D4D'; ctx.fillRect(m.x - 13, m.y - 22, 26 * (m.hp / m.maxHp), 3);
      }
    }

    // Bolts
    for (const b of this.bolts) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
      ctx.fillStyle = '#38E8FF'; ctx.fillRect(-10, -3, 20, 6);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(5, -3, 6, 6);
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }

    // Top HUD
    ctx.fillStyle = 'rgba(43,29,18,0.82)';
    ctx.fillRect(8, 8, this.w - 16, 26);
    ctx.fillStyle = '#FFF';
    ctx.font = '900 12px Rubik, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Осталось: ${Math.ceil(this.timeLeft)}с`, 16, 25);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE14D';
    ctx.fillText(`Убито: ${this.kills}`, this.w / 2, 25);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.gateHp > 35 ? '#7CFF9B' : '#FF6B6B';
    ctx.fillText(`Ворота: ${Math.ceil(this.gateHp)}`, this.w - 16, 25);
  }
}
