import { SPRITES } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';
import { formatNum } from '../state/config.js';

export class BaseScene {
  constructor(canvas, store, onCollect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.onCollect = onCollect;
    this.raf = null;
    this.t = 0;
    this.lastTime = 0;
    this.particles = [];
    this.floaters = [];
    this.villager = { x: 0.5, y: 0.58, targetX: 0.25, targetY: 0.62, wait: 0.5 };
    this.resize();
    this.bind();
    this.start();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, rect.width || 400);
    const h = Math.max(200, rect.height || 256);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.w = w;
    this.h = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  bind() {
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.onPointerDown = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.handleTap(x, y);
    };
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
  }

  handleTap(x, y) {
    const res = this.store.collectStored();
    if (res.emeralds > 0 || res.ore > 0) {
      sound.emerald();
      if (res.emeralds > 0) this.spawnFloater(x - 16, y - 8, `+${formatNum(res.emeralds)} 💎`, '#7CFF9B');
      if (res.ore > 0) this.spawnFloater(x + 18, y - 22, `+${formatNum(res.ore)} ⛏`, '#82F2FF');
      for (let i = 0; i < 14; i++) {
        this.spawnParticle(x, y, i % 2 === 0 ? '#2EE86C' : '#FFD43B', 1.2);
      }
      if (this.onCollect) this.onCollect(res);
    } else {
      sound.click();
      for (let i = 0; i < 6; i++) {
        this.spawnParticle(x, y, '#FFE27A', 0.8);
      }
    }
  }

  spawnParticle(x, y, color, speedMult = 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (28 + Math.random() * 55) * speedMult;
    this.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.55 + Math.random() * 0.35,
      maxLife: 0.9,
      size: 4 + Math.random() * 3,
      color,
    });
  }

  spawnFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1.05, vy: -42 });
  }

  start() {
    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  update(dt) {
    this.t += dt;

    // Smoke from Smithy
    if (Math.random() < dt * 4.5 && this.store.state.buildings.smithy > 0) {
      this.particles.push({
        x: this.w * 0.77 + (Math.random() * 6 - 3),
        y: this.h * 0.42,
        vx: 8 + Math.random() * 10,
        vy: -22 - Math.random() * 14,
        life: 0.9,
        maxLife: 0.9,
        size: 5 + Math.random() * 3,
        color: 'rgba(235, 240, 245, 0.8)',
        noGrav: true,
      });
    }

    // Enchant sparkles
    if (Math.random() < dt * 5 && this.store.state.buildings.enchant > 0) {
      this.particles.push({
        x: this.w * 0.22 + (Math.random() * 30 - 15),
        y: this.h * 0.46 + (Math.random() * 16 - 8),
        vx: (Math.random() - 0.5) * 14,
        vy: -26 - Math.random() * 14,
        life: 0.75,
        maxLife: 0.75,
        size: 4,
        color: Math.random() < 0.5 ? '#C780FF' : '#38E8FF',
        noGrav: true,
      });
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.noGrav) p.vy += 120 * dt;
    }

    // Update floaters
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }

    // Villager patrol
    const v = this.villager;
    if (v.wait > 0) {
      v.wait -= dt;
      if (v.wait <= 0) {
        const spots = [
          [0.24, 0.62],
          [0.5, 0.58],
          [0.74, 0.63],
          [0.48, 0.73],
        ];
        const next = spots[Math.floor(Math.random() * spots.length)];
        v.targetX = next[0];
        v.targetY = next[1];
      }
    } else {
      const dx = v.targetX - v.x;
      const dy = v.targetY - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.015) {
        v.wait = 1.0 + Math.random() * 1.4;
      } else {
        const spd = 0.095 * dt;
        v.x += (dx / dist) * spd;
        v.y += (dy / dist) * spd;
      }
    }
  }

  drawWaterAndSky(ctx) {
    // Bright sunlit sky strip at top
    const skyH = this.h * 0.28;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
    skyGrad.addColorStop(0, '#3EB7F2');
    skyGrad.addColorStop(1, '#98E6FF');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.w, skyH);

    // Blocky sun
    const sunX = this.w - 58;
    const sunY = 26 + Math.sin(this.t * 0.8) * 2;
    ctx.fillStyle = 'rgba(255, 240, 130, 0.35)';
    ctx.fillRect(sunX - 6, sunY - 6, 42, 42);
    ctx.fillStyle = '#FFE44D';
    ctx.fillRect(sunX, sunY, 30, 30);
    ctx.fillStyle = '#FFF59D';
    ctx.fillRect(sunX + 4, sunY + 4, 22, 22);

    // Drifting blocky clouds
    const cx1 = ((this.t * 14) % (this.w + 90)) - 60;
    const cx2 = (((this.t * 9) + 180) % (this.w + 100)) - 60;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(cx1, 20, 48, 12);
    ctx.fillRect(cx1 + 10, 12, 28, 10);
    ctx.fillRect(cx2, 40, 56, 12);
    ctx.fillRect(cx2 + 12, 32, 30, 10);

    // Animated water sea below horizon
    const frame = Math.floor(this.t * 2) % 2;
    const wt = frame ? SPRITES.water1 : SPRITES.water0;
    for (let y = Math.floor(skyH); y < this.h; y += 32) {
      for (let x = 0; x < this.w; x += 32) {
        ctx.drawImage(wt, x, y, 32, 32);
      }
    }
  }

  drawIsland(ctx) {
    const ix = 20;
    const iy = this.h * 0.32;
    const iw = this.w - 40;
    const ih = this.h * 0.56;

    // Cliff / dirt side
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(ix - 3, iy + ih - 6, iw + 6, 22);
    ctx.fillStyle = '#8B572A';
    ctx.fillRect(ix, iy + ih - 4, iw, 16);
    ctx.fillStyle = '#6B401B';
    ctx.fillRect(ix, iy + ih + 6, iw, 6);

    // Island outline
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(ix - 3, iy - 3, iw + 6, ih + 3);

    // Grass top tiles
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();
    const tiles = SPRITES.tiles.meadow;
    for (let ty = 0; ty < ih; ty += 28) {
      for (let tx = 0; tx < iw; tx += 28) {
        const idx = ((tx * 7 + ty * 13) >> 4) % 3;
        ctx.drawImage(tiles[Math.abs(idx)], ix + tx, iy + ty, 28, 28);
      }
    }

    // Cobble crossroad paths
    const midX = Math.floor(this.w / 2);
    const pathY = Math.floor(iy + ih * 0.52);
    for (let px = ix + 18; px < ix + iw - 18; px += 22) {
      ctx.drawImage(SPRITES.cobble, px, pathY, 22, 22);
    }
    for (let py = iy + 26; py < iy + ih - 12; py += 22) {
      ctx.drawImage(SPRITES.cobble, midX - 11, py, 22, 22);
    }
    ctx.restore();

    // Decorative corner trees
    ctx.drawImage(SPRITES.trees.meadow, ix + 4, iy - 18, 36, 42);
    ctx.drawImage(SPRITES.trees.meadow, ix + iw - 42, iy - 16, 36, 42);
  }

  drawKeepBuilding(ctx, x, y, lv) {
    const color =
      lv >= 6 ? '#38E8FF' :
      lv >= 4 ? '#FFD43B' :
      lv >= 2 ? '#CFD8DC' : '#C68B53';
    const roof =
      lv >= 6 ? '#0095B6' :
      lv >= 4 ? '#D98208' :
      lv >= 2 ? '#78909C' : '#8B572A';

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x - 36, y + 18, 72, 12);

    // Base block
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(x - 34, y - 34, 68, 56);
    ctx.fillStyle = color;
    ctx.fillRect(x - 31, y - 31, 62, 50);

    // Battlements / tower height grows with level
    const extraH = Math.min(20, (lv - 1) * 4);
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(x - 24, y - 48 - extraH, 48, 22 + extraH);
    ctx.fillStyle = roof;
    ctx.fillRect(x - 21, y - 45 - extraH, 42, 16 + extraH);

    // Battlement notches
    ctx.fillStyle = color;
    ctx.fillRect(x - 22, y - 54 - extraH, 10, 9);
    ctx.fillRect(x - 5, y - 54 - extraH, 10, 9);
    ctx.fillRect(x + 12, y - 54 - extraH, 10, 9);

    // Flag
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(x - 1, y - 70 - extraH, 3, 18);
    const wave = Math.sin(this.t * 4) * 2;
    ctx.fillStyle = '#2EE86C';
    ctx.fillRect(x + 2, y - 70 - extraH, 15, 9 + wave * 0.4);

    // Door & glowing windows
    ctx.fillStyle = '#5E3818';
    ctx.fillRect(x - 10, y - 2, 20, 21);
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(x + 5, y + 8, 3, 3);
    ctx.fillStyle = '#FFF59D';
    ctx.fillRect(x - 24, y - 22, 9, 10);
    ctx.fillRect(x + 15, y - 22, 9, 10);
  }

  drawFarm(ctx, x, y, lv) {
    const sway = Math.sin(this.t * 2.8) * 1.5;
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(x - 38, y - 16, 76, 36);
    ctx.fillStyle = '#6E4722';
    ctx.fillRect(x - 35, y - 13, 70, 30);

    // Water strip
    ctx.fillStyle = '#29B6F6';
    ctx.fillRect(x - 4, y - 13, 8, 30);

    // Wheat rows
    const cropCol = lv >= 4 ? '#FFE44D' : '#A9DF48';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = cropCol;
        ctx.fillRect(x - 31 + c * 9 + sway, y - 10 + r * 9, 6, 7);
        ctx.fillStyle = '#4CA63B';
        ctx.fillRect(x - 31 + c * 9, y - 5 + r * 9, 6, 3);

        ctx.fillStyle = cropCol;
        ctx.fillRect(x + 8 + c * 9 + sway, y - 10 + r * 9, 6, 7);
        ctx.fillStyle = '#4CA63B';
        ctx.fillRect(x + 8 + c * 9, y - 5 + r * 9, 6, 3);
      }
    }
  }

  drawMine(ctx, x, y) {
    ctx.drawImage(SPRITES.mine, x - 26, y - 26, 52, 52);
  }

  drawSmithy(ctx, x, y) {
    ctx.drawImage(SPRITES.smithy, x - 26, y - 28, 52, 52);
  }

  drawEnchant(ctx, x, y, lv) {
    if (lv <= 0) {
      ctx.strokeStyle = 'rgba(43,29,18,0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x - 22, y - 18, 44, 36);
      ctx.setLineDash([]);
      return;
    }
    ctx.drawImage(SPRITES.enchant, x - 24, y - 28, 48, 48);
  }

  drawBubble(ctx, x, y, text, color) {
    const bob = Math.sin(this.t * 3.8 + x * 0.05) * 3;
    const by = y + bob;
    ctx.font = '900 11px Rubik, sans-serif';
    const w = Math.max(46, ctx.measureText(text).width + 16);
    ctx.fillStyle = '#2B1D12';
    ctx.fillRect(x - w / 2 - 2, by - 13, w + 4, 24);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, by - 11, w, 20);
    ctx.fillStyle = '#2B1D12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by - 1);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    this.drawWaterAndSky(ctx);
    this.drawIsland(ctx);

    const b = this.store.state.buildings;

    // Back row
    this.drawEnchant(ctx, this.w * 0.22, this.h * 0.48, b.enchant);
    this.drawKeepBuilding(ctx, this.w * 0.5, this.h * 0.44, b.keep);
    this.drawSmithy(ctx, this.w * 0.78, this.h * 0.48);

    // Front row
    this.drawFarm(ctx, this.w * 0.26, this.h * 0.72, b.farm);
    this.drawMine(ctx, this.w * 0.75, this.h * 0.71);

    // Patrol villager
    const vx = this.w * this.villager.x;
    const vy = this.h * this.villager.y;
    const hop = this.villager.wait > 0 ? 0 : Math.abs(Math.sin(this.t * 10)) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(vx - 8, vy + 8, 16, 5);
    ctx.drawImage(SPRITES.villager, vx - 14, vy - 20 - hop, 28, 28);

    // Harvest bubbles
    const storedEm = Math.floor(this.store.state.storedEmeralds);
    const storedOre = Math.floor(this.store.state.storedOre);
    if (storedEm >= 1) {
      this.drawBubble(ctx, this.w * 0.26, this.h * 0.61, `+${formatNum(storedEm)} 💎`, '#8BFFB0');
    }
    if (storedOre >= 1) {
      this.drawBubble(ctx, this.w * 0.75, this.h * 0.59, `+${formatNum(storedOre)} ⛏`, '#8CF3FF');
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floaters
    ctx.textAlign = 'center';
    ctx.font = '900 13px Rubik, sans-serif';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#2B1D12';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
