import { SPRITES, getHeroSprite } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';
import { PERKS, RARITIES, formatTime } from '../state/config.js';

const ARENA_HALF = 800;

export class BattleEngine {
  constructor(canvas, store, stage, checkpoint, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.stage = stage;
    this.cb = callbacks;

    this.raf = null;
    this.running = false;
    this.paused = false;
    this.speedMult = 1;
    this.lastFrame = 0;

    // Restore from checkpoint if continuing
    const cp = checkpoint && checkpoint.elapsed >= 5 ? checkpoint : null;
    this.elapsed = cp ? cp.elapsed : 0;
    this.miniBoss1Defeated = cp ? !!cp.miniBoss1Defeated : false;
    this.miniBoss2Defeated = cp ? !!cp.miniBoss2Defeated : false;
    this.level = cp ? (cp.level || 1) : 1;
    this.xp = cp ? (cp.xp || 0) : 0;
    this.xpNeed = cp ? (cp.xpNeed || 18) : 18;
    this.perks = cp && cp.perks ? { ...cp.perks } : { sword: 1 };
    this.bonusMaxHp = cp ? (cp.bonusMaxHp || 0) : 0;

    const stats = store.getHeroStats();
    this.stats = stats;
    this.weaponTier = Math.max(0, store.getEquippedTier('weapon'));
    this.armorTier = store.getEquippedTier('armor');
    this.helmetTier = store.getEquippedTier('helmet');

    this.hero = {
      x: 0,
      y: 0,
      hp: stats.maxHp + this.bonusMaxHp,
      maxHp: stats.maxHp + this.bonusMaxHp,
      facingX: 1,
      facingY: 0,
      hitFlash: 0,
      walkAnim: 0,
      invuln: cp ? 1.8 : 0.6,
      dashTime: 0,
      dashVx: 0,
      dashVy: 0,
      stepDustCd: 0,
    };

    this.dashCd = 0;
    this.dashMaxCd = 3.5;
    this.afterimages = [];

    // Combo & Fury
    this.combo = 0;
    this.comboTimer = 0;
    this.fury = 0;
    this.furyTimer = 0;

    this.loot = {
      emeralds: 0,
      ore: 0,
      kills: 0,
      droppedCases: { wood: 0, iron: 0, diamond: 0, mythic: 0 },
    };

    this.enemies = [];
    this.drops = [];
    this.events = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.slashes = [];
    this.lightnings = [];
    this.fireRings = [];
    this.telegraphs = [];
    this.particles = [];
    this.floaters = [];

    this.props = this.generateProps();

    this.timers = {
      spawn: 0.35,
      sword: 0.2,
      bow: 0.6,
      lightning: 2.0,
      fire: 2.2,
      event: 12,
    };

    this.activeBoss = null;
    this.activeBossKind = null; // 'mb1' | 'mb2' | 'boss'
    this.bannerTimer = 0;
    this.shake = 0;
    this.hitStop = 0;
    this.pickaxeAngle = 0;
    this.globalMagnetTimer = 0;
    this.t = 0;

    // Controls
    this.keys = new Set();
    this.joy = { active: false, pointerId: null, ox: 0, oy: 0, dx: 0, dy: 0 };

    this.resize();
    this.bind();
    this.start(!!cp);
  }

  generateProps() {
    const list = [];
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 135 + Math.random() * (ARENA_HALF - 190);
      list.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        kind: Math.random() < 0.72 ? 'tree' : 'rock',
      });
    }
    return list;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, rect.width || 390);
    const h = Math.max(400, rect.height || 760);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.w = w;
    this.h = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  bind() {
    this.onResize = () => this.resize();
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        this.keys.add(e.code);
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.triggerDash();
      }
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);

    this.onPointerDown = (e) => {
      if (this.paused) return;
      sound.unlock();
      this.canvas.setPointerCapture?.(e.pointerId);
      const rect = this.canvas.getBoundingClientRect();
      this.joy.active = true;
      this.joy.pointerId = e.pointerId;
      this.joy.ox = e.clientX - rect.left;
      this.joy.oy = e.clientY - rect.top;
      this.joy.dx = 0;
      this.joy.dy = 0;
    };
    this.onPointerMove = (e) => {
      if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const vx = x - this.joy.ox;
      const vy = y - this.joy.oy;
      const maxR = 48;
      const dist = Math.hypot(vx, vy);
      if (dist > 0) {
        const clamped = Math.min(maxR, dist);
        this.joy.dx = (vx / dist) * (clamped / maxR);
        this.joy.dy = (vy / dist) * (clamped / maxR);
      }
    };
    this.onPointerUp = (e) => {
      if (e.pointerId === this.joy.pointerId) {
        this.joy.active = false;
        this.joy.dx = 0;
        this.joy.dy = 0;
      }
    };

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
  }

  destroy() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
  }

  setPaused(p) {
    this.paused = p;
    this.joy.active = false;
    this.joy.dx = 0;
    this.joy.dy = 0;
  }

  toggleSpeed() {
    this.speedMult = this.speedMult === 1 ? 2 : 1;
    return this.speedMult;
  }

  triggerDash() {
    if (this.paused || !this.running || this.dashCd > 0) return;
    let dx = this.hero.facingX;
    let dy = this.hero.facingY;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    this.hero.dashTime = 0.2;
    this.hero.dashVx = dx * 560;
    this.hero.dashVy = dy * 560;
    this.hero.invuln = Math.max(this.hero.invuln, 0.48);
    this.dashCd = this.dashMaxCd;
    this.shake = Math.max(this.shake, 4);
    sound.dash();
    this.spawnFloater(this.hero.x, this.hero.y - 26, 'РЫВОК!', '#5CEEFF', true);
  }

  applyPerk(perkId) {
    if (perkId === 'apple') {
      this.bonusMaxHp += 30;
      this.hero.maxHp += 30;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.5));
      this.spawnFloater(this.hero.x, this.hero.y - 24, '+ОЗ!', '#7CFF9B', true);
    } else {
      this.perks[perkId] = (this.perks[perkId] || 0) + 1;
    }
    this.cb.onSkillsChange(this.perks);
    this.paused = false;
  }

  getPerkChoices() {
    const available = PERKS.filter((p) => (this.perks[p.id] || 0) < p.maxLv);
    return [...available].sort(() => Math.random() - 0.5).slice(0, 3);
  }

  showBanner(text, dur = 2.6) {
    this.bannerTimer = dur;
    this.cb.onBanner(text);
  }

  start(resumed) {
    this.running = true;
    this.lastFrame = performance.now();
    this.cb.onSkillsChange(this.perks);
    if (resumed) {
      this.showBanner(`Продолжаем с ${formatTime(this.elapsed)}!`, 2.6);
      sound.fury();
    } else {
      this.showBanner(`${this.stage.name}!`, 1.8);
    }
    const tick = (now) => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      if (!this.paused) {
        if (this.hitStop > 0) {
          this.hitStop -= rawDt;
        } else {
          this.update(rawDt * this.speedMult);
        }
      }
      this.render();
      this.pushHud();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  getTotalDroppedCases() {
    return Object.values(this.loot.droppedCases).reduce((a, b) => a + b, 0);
  }

  pushHud() {
    let milestone = 'БОСС!';
    if (!this.activeBoss) {
      if (!this.miniBoss1Defeated && this.elapsed < 120) milestone = `МБ1: ${formatTime(120 - this.elapsed)}`;
      else if (!this.miniBoss2Defeated && this.elapsed < 240) milestone = `МБ2: ${formatTime(240 - this.elapsed)}`;
      else if (this.elapsed < this.stage.duration) milestone = `Босс: ${formatTime(this.stage.duration - this.elapsed)}`;
    } else {
      milestone = this.activeBossKind === 'boss' ? 'ФИНАЛ БОСС' : 'МИНИ-БОСС';
    }

    this.cb.onHud({
      elapsed: this.elapsed,
      duration: this.stage.duration,
      hp: this.hero.hp,
      maxHp: this.hero.maxHp,
      xp: this.xp,
      xpNeed: this.xpNeed,
      level: this.level,
      loot: this.loot,
      casesCount: this.getTotalDroppedCases(),
      boss: this.activeBoss && !this.activeBoss.dead ? this.activeBoss : null,
      combo: this.combo,
      fury: this.fury,
      furyActive: this.furyTimer > 0,
      dashPct: Math.min(1, Math.max(0, this.dashCd / this.dashMaxCd)),
      dashSec: this.dashCd,
      milestone,
    });
  }

  update(dt) {
    this.t += dt;
    // Pause stage clock while fighting a mini-boss or final boss
    if (!this.activeBoss) {
      this.elapsed = Math.min(this.stage.duration, this.elapsed + dt);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.cb.onBanner('');
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 20);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.globalMagnetTimer > 0) this.globalMagnetTimer -= dt;

    // Combo decay
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Fury timer
    if (this.furyTimer > 0) {
      this.furyTimer -= dt;
      this.fury = Math.max(0, (this.furyTimer / 7) * 100);
      if (Math.random() < dt * 14) {
        this.spawnParticle(this.hero.x + (Math.random() - 0.5) * 18, this.hero.y + 8, Math.random() < 0.5 ? '#FFE14D' : '#FF5722', 0.9);
      }
    }

    this.updateHeroMove(dt);
    this.updateSpawning(dt);
    this.updateEvents(dt);
    this.updateWeapons(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
  }

  updateHeroMove(dt) {
    const hasteLv = this.perks.haste || 0;
    const furyBoost = this.furyTimer > 0 ? 1.25 : 1;

    if (this.hero.dashTime > 0) {
      this.hero.dashTime -= dt;
      this.hero.x += this.hero.dashVx * dt;
      this.hero.y += this.hero.dashVy * dt;
      this.afterimages.push({ x: this.hero.x, y: this.hero.y, life: 0.24 });
      if (this.hero.dashTime <= 0) {
        // Shockwave on dash finish!
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: 96, life: 0.28, maxLife: 0.28, color: '#5CEEFF' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
          if (d <= 104 + e.size * 0.4) {
            const ang = Math.atan2(e.y - this.hero.y, e.x - this.hero.x);
            const { dmg, isCrit } = this.rollHeroDamage(1.6);
            this.damageEnemy(e, dmg, isCrit, Math.cos(ang) * 190, Math.sin(ang) * 190);
          }
        }
      }
    } else {
      let mx = 0, my = 0;
      if (this.joy.active) {
        mx = this.joy.dx;
        my = this.joy.dy;
      } else {
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
        const len = Math.hypot(mx, my);
        if (len > 0) { mx /= len; my /= len; }
      }

      const speed = this.stats.moveSpeed * (1 + hasteLv * 0.16) * furyBoost;
      this.hero.x += mx * speed * dt;
      this.hero.y += my * speed * dt;

      if (Math.hypot(mx, my) > 0.1) {
        this.hero.facingX = mx;
        this.hero.facingY = my;
        this.hero.walkAnim += dt * 11;
        this.hero.stepDustCd -= dt;
        if (this.hero.stepDustCd <= 0) {
          this.stepDust(this.hero.x, this.hero.y + 14);
          this.hero.stepDustCd = 0.14;
        }
      } else {
        this.hero.walkAnim = 0;
      }
    }

    this.hero.x = Math.max(-ARENA_HALF + 28, Math.min(ARENA_HALF - 28, this.hero.x));
    this.hero.y = Math.max(-ARENA_HALF + 28, Math.min(ARENA_HALF - 28, this.hero.y));
    if (this.hero.hitFlash > 0) this.hero.hitFlash -= dt;
    if (this.hero.invuln > 0) this.hero.invuln -= dt;
  }

  stepDust(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vx: (Math.random() - 0.5) * 18,
      vy: -8 - Math.random() * 12,
      size: 4,
      color: 'rgba(255,255,255,0.55)',
      life: 0.28,
    });
  }

  updateSpawning(dt) {
    // Mini-boss 1 at 2:00 (120s)
    if (!this.activeBoss && !this.miniBoss1Defeated && this.elapsed >= 120) {
      this.activeBoss = this.spawnBoss(this.stage.miniBoss1, 'mb1');
      this.activeBossKind = 'mb1';
      this.showBanner(`МИНИ-БОСС 1: ${this.stage.miniBoss1.name}!`, 3.2);
      sound.bossHorn();
      return;
    }

    // Mini-boss 2 at 4:00 (240s)
    if (!this.activeBoss && !this.miniBoss2Defeated && this.elapsed >= 240) {
      this.activeBoss = this.spawnBoss(this.stage.miniBoss2, 'mb2');
      this.activeBossKind = 'mb2';
      this.showBanner(`МИНИ-БОСС 2: ${this.stage.miniBoss2.name}!`, 3.2);
      sound.bossHorn();
      return;
    }

    // Final Boss at 6:00 (360s)
    if (!this.activeBoss && this.elapsed >= this.stage.duration) {
      this.activeBoss = this.spawnBoss(this.stage.boss, 'boss');
      this.activeBossKind = 'boss';
      this.showBanner(`БОСС: ${this.stage.boss.name}!`, 3.8);
      sound.bossHorn();
      sound.boom();
      return;
    }

    // Dynamic escalating mob waves
    this.timers.spawn -= dt;
    const maxMobs = this.activeBoss ? 18 : 42;
    if (this.timers.spawn <= 0 && this.enemies.length < maxMobs) {
      const progress = Math.min(1, this.elapsed / this.stage.duration);
      const count = 2 + Math.floor(progress * 3) + (Math.random() < progress * 0.65 ? 1 : 0);
      for (let i = 0; i < count; i++) this.spawnMob(progress);
      this.timers.spawn = this.activeBoss ? 1.8 : Math.max(0.48, 1.35 - progress * 0.85);
    }
  }

  pickMobType() {
    let chosen = this.stage.pool[0].mobs;
    for (const seg of this.stage.pool) {
      if (this.elapsed >= seg.t) chosen = seg.mobs;
    }
    return chosen[Math.floor(Math.random() * chosen.length)];
  }

  spawnMob(progress) {
    const type = this.pickMobType();
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(this.w, this.h) * 0.52 + 44;
    const x = Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.x + Math.cos(angle) * dist));
    const y = Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.y + Math.sin(angle) * dist));

    const hpMult = (1 + progress * 1.3) * this.stage.enemyHpScale;
    const dmgMult = (1 + progress * 0.4) * this.stage.enemyDmgScale;

    const defs = {
      slime: { hp: 28, dmg: 7, speed: 60, xp: 5, em: 2, size: 32 },
      zombie: { hp: 48, dmg: 10, speed: 62, xp: 7, em: 3, size: 36 },
      skeleton: { hp: 38, dmg: 9, speed: 55, xp: 8, em: 4, size: 36, ranged: true, shootCd: 2.2 },
      frost_skeleton: { hp: 50, dmg: 11, speed: 58, xp: 9, em: 5, size: 36, ranged: true, shootCd: 2.1 },
      spider: { hp: 35, dmg: 11, speed: 94, xp: 8, em: 4, size: 36 },
      creeper: { hp: 44, dmg: 22, speed: 70, xp: 10, em: 5, size: 36, creeper: true, fuse: -1 },
      piglin: { hp: 62, dmg: 13, speed: 72, xp: 9, em: 5, size: 37 },
      blaze: { hp: 54, dmg: 12, speed: 64, xp: 11, em: 6, size: 36, ranged: true, shootCd: 1.9 },
      snow_golem: { hp: 78, dmg: 14, speed: 56, xp: 12, em: 6, size: 42 },
    };
    const d = defs[type] || defs.slime;
    this.enemies.push({
      type,
      x,
      y,
      hp: Math.round(d.hp * hpMult),
      maxHp: Math.round(d.hp * hpMult),
      dmg: Math.round(d.dmg * dmgMult),
      speed: d.speed,
      xp: d.xp,
      em: Math.round(d.em * this.stage.rewardScale),
      size: d.size,
      ranged: !!d.ranged,
      shootCd: d.shootCd || 0,
      creeper: !!d.creeper,
      fuse: -1,
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      dead: false,
      bossKind: null,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnBoss(def, bossKind) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
    const x = Math.max(-ARENA_HALF + 85, Math.min(ARENA_HALF - 85, this.hero.x + Math.cos(angle) * 260));
    const y = Math.max(-ARENA_HALF + 85, Math.min(ARENA_HALF - 85, this.hero.y + Math.sin(angle) * 260));
    const boss = {
      type: def.type,
      name: def.name,
      caseDrop: def.caseDrop || 'wood',
      x,
      y,
      hp: def.hp,
      maxHp: def.hp,
      dmg: def.dmg,
      speed: def.speed,
      xp: bossKind === 'boss' ? 120 : 50,
      em: Math.round((bossKind === 'boss' ? 110 : 48) * this.stage.rewardScale),
      size: Math.round(38 * def.scale),
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      dead: false,
      bossKind,
      slamCd: 3.0,
      burstCd: 2.6,
      phase: 0,
    };
    this.enemies.push(boss);
    return boss;
  }

  updateEvents(dt) {
    this.timers.event -= dt;
    if (this.timers.event <= 0 && this.events.length < 3) {
      const kinds = ['tnt', 'gold_vein', 'magnet_star'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const a = Math.random() * Math.PI * 2;
      const dist = 190 + Math.random() * 140;
      this.events.push({
        kind,
        x: Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, this.hero.x + Math.cos(a) * dist)),
        y: Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, this.hero.y + Math.sin(a) * dist)),
        fuse: -1,
        life: 32,
      });
      this.timers.event = 22 + Math.random() * 8;
    }

    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      ev.life -= dt;
      if (ev.life <= 0) {
        this.events.splice(i, 1);
        continue;
      }
      const d = Math.hypot(this.hero.x - ev.x, this.hero.y - ev.y);
      if (ev.kind === 'tnt') {
        if (d < 52 && ev.fuse < 0) {
          ev.fuse = 0.65;
          this.spawnFloater(ev.x, ev.y - 24, 'БАБАХ!', '#FF6B6B', true);
        }
        if (ev.fuse >= 0) {
          ev.fuse -= dt;
          if (ev.fuse <= 0) {
            sound.tnt();
            this.shake = 10;
            this.hitStop = 0.045;
            this.fireRings.push({ x: ev.x, y: ev.y, radius: 165, life: 0.4, maxLife: 0.4, color: '#FF6B1A' });
            for (let p = 0; p < 24; p++) this.spawnParticle(ev.x, ev.y, p % 2 ? '#FFE14D' : '#FF4D4D', 2.2);
            for (const e of this.enemies) {
              if (e.dead) continue;
              if (Math.hypot(e.x - ev.x, e.y - ev.y) <= 175) {
                this.damageEnemy(e, Math.round(this.stats.dmg * 4.5), true);
              }
            }
            this.events.splice(i, 1);
          }
        }
      } else if (d < 38) {
        if (ev.kind === 'gold_vein') {
          sound.emerald();
          const em = Math.round(28 * this.stage.rewardScale * this.stats.emeraldMult);
          const ore = Math.round(10 * this.stats.oreBonus * this.stage.rewardScale);
          this.loot.emeralds += em;
          this.loot.ore += ore;
          this.spawnFloater(ev.x, ev.y - 22, `+${em}💎 +${ore}⛏`, '#FFE14D', true);
          for (let p = 0; p < 16; p++) this.spawnParticle(ev.x, ev.y, '#FFD43B', 1.6);
        } else if (ev.kind === 'magnet_star') {
          sound.legendary();
          this.globalMagnetTimer = 2.6;
          this.spawnFloater(ev.x, ev.y - 22, 'МАГНИТ!', '#5CEEFF', true);
          for (let p = 0; p < 16; p++) this.spawnParticle(ev.x, ev.y, '#38E8FF', 1.5);
        }
        this.events.splice(i, 1);
      }
    }
  }

  findNearestEnemy(maxRange = 420) {
    let best = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  rollHeroDamage(mult = 1) {
    const isCrit = Math.random() * 100 < this.stats.crit;
    const base = this.stats.dmg * mult * (isCrit ? this.stats.critMult : 1);
    return { dmg: Math.max(1, Math.round(base)), isCrit };
  }

  damageEnemy(e, dmg, isCrit, kx = 0, ky = 0) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 0.09;
    const resist = e.bossKind === 'boss' ? 0.07 : e.bossKind ? 0.22 : 1;
    e.knockX += kx * resist;
    e.knockY += ky * resist;
    this.spawnFloater(e.x + (Math.random() - 0.5) * 16, e.y - e.size * 0.45, String(dmg), isCrit ? '#FFE14D' : '#FFFFFF', isCrit);

    // Lifesteal from Epic+ weapon
    if (this.stats.lifesteal > 0 && this.hero.hp < this.hero.maxHp) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.max(1, Math.round(dmg * (this.stats.lifesteal / 100))));
    }

    for (let i = 0; i < (isCrit ? 5 : 3); i++) {
      this.spawnParticle(e.x, e.y, isCrit ? '#FFE14D' : '#FFFFFF', isCrit ? 1.1 : 0.8);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    this.loot.kills += 1;

    // Combo & Fury buildup
    this.combo += 1;
    this.comboTimer = 2.6;
    if (this.furyTimer <= 0) {
      this.fury = Math.min(100, this.fury + (e.bossKind ? 35 : 5));
      if (this.fury >= 100) {
        this.furyTimer = 7;
        sound.fury();
        this.showBanner('🔥 ЯРОСТЬ! ×1.8 АТАКА!', 2.2);
      }
    }

    sound.blockBreak();
    const pCount = e.bossKind ? 28 : 9;
    for (let i = 0; i < pCount; i++) {
      this.spawnParticle(e.x, e.y, e.type === 'slime' ? '#4ADE4D' : e.bossKind ? '#FFD43B' : '#CBD5E1', e.bossKind ? 2.2 : 1.15);
    }

    // XP Orb
    this.drops.push({ kind: 'xp', x: e.x, y: e.y, val: e.xp, life: 32 });

    const emMult = this.stats.emeraldMult * (this.furyTimer > 0 ? 1.5 : 1);
    if (e.bossKind || Math.random() < 0.62) {
      this.drops.push({
        kind: 'emerald',
        x: e.x + (Math.random() - 0.5) * 18,
        y: e.y + (Math.random() - 0.5) * 18,
        val: Math.max(1, Math.round(e.em * emMult)),
        life: 36,
      });
    }

    if (e.bossKind || Math.random() < 0.3) {
      const oreAmt = Math.max(1, Math.round((e.bossKind === 'boss' ? 22 : e.bossKind ? 10 : 2) * this.stats.oreBonus * this.stage.rewardScale));
      this.drops.push({ kind: 'ore', x: e.x + (Math.random() - 0.5) * 18, y: e.y + (Math.random() - 0.5) * 18, val: oreAmt, life: 36 });
    }

    if (Math.random() < 0.065) {
      this.drops.push({ kind: 'apple', x: e.x, y: e.y, val: 28, life: 28 });
    }

    if (e.bossKind === 'mb1' || e.bossKind === 'mb2') {
      this.hitStop = 0.06;
      this.shake = 8;
      if (e.bossKind === 'mb1') this.miniBoss1Defeated = true;
      if (e.bossKind === 'mb2') this.miniBoss2Defeated = true;
      this.activeBoss = null;
      this.activeBossKind = null;
      const cid = e.caseDrop || 'wood';
      this.drops.push({ kind: `case_${cid}`, caseId: cid, x: e.x, y: e.y, val: 1, life: 90 });
      this.showBanner('Выпал кейс! Дальше!', 2.6);
      sound.legendary();
    } else if (e.bossKind === 'boss') {
      this.hitStop = 0.09;
      const cid = e.caseDrop || 'iron';
      this.loot.droppedCases[cid] = (this.loot.droppedCases[cid] || 0) + 1;
      sound.victory();
      this.finishRun(true);
    }
  }

  updateWeapons(dt) {
    const hasteMult = (1 + (this.perks.haste || 0) * 0.14) * (this.furyTimer > 0 ? 1.8 : 1);

    // 1. Auto-Sword Cleave
    this.timers.sword -= dt;
    if (this.timers.sword <= 0) {
      const target = this.findNearestEnemy(138 + (this.perks.sword || 1) * 14);
      if (target) {
        const swordLv = this.perks.sword || 1;
        const angle = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
        const reach = 78 + swordLv * 12;
        const halfArc = 0.9 + swordLv * 0.08;
        this.slashes.push({ x: this.hero.x, y: this.hero.y, angle, reach, arc: halfArc, life: 0.17, maxLife: 0.17, color: RARITIES[this.weaponTier].color });
        sound.swing();

        const mult = 1 + (swordLv - 1) * 0.25;
        let hitAny = false;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dx = e.x - this.hero.x;
          const dy = e.y - this.hero.y;
          const d = Math.hypot(dx, dy);
          if (d <= reach + e.size * 0.45) {
            let da = Math.atan2(dy, dx) - angle;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            if (Math.abs(da) <= halfArc || d < 36) {
              const { dmg, isCrit } = this.rollHeroDamage(mult);
              this.damageEnemy(e, dmg, isCrit, Math.cos(angle) * 115, Math.sin(angle) * 115);
              hitAny = true;
            }
          }
        }
        if (hitAny) sound.hit();
        this.timers.sword = 1 / (this.stats.atkSpeed * hasteMult);
      } else {
        this.timers.sword = 0.1;
      }
    }

    // 2. Enchanted Bow
    const bowLv = this.perks.bow || 0;
    if (bowLv > 0) {
      this.timers.bow -= dt;
      if (this.timers.bow <= 0) {
        const target = this.findNearestEnemy(400);
        if (target) {
          const baseAngle = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
          const count = Math.min(5, 1 + Math.floor(bowLv / 2));
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.18;
            const a = baseAngle + spread;
            this.projectiles.push({
              x: this.hero.x, y: this.hero.y,
              vx: Math.cos(a) * 420, vy: Math.sin(a) * 420,
              angle: a, dmgMult: 0.78 + bowLv * 0.18, life: 1.25,
            });
          }
          sound.bow();
        }
        this.timers.bow = Math.max(0.36, 0.98 - bowLv * 0.11) / (this.furyTimer > 0 ? 1.4 : 1);
      }
    }

    // 3. Orbiting Pickaxes
    const pickLv = this.perks.pickaxes || 0;
    if (pickLv > 0) {
      this.pickaxeAngle += dt * (2.8 + pickLv * 0.35);
      const count = Math.min(5, 1 + Math.floor((pickLv + 1) / 2));
      const radius = 66 + pickLv * 6;
      for (let i = 0; i < count; i++) {
        const a = this.pickaxeAngle + (i * Math.PI * 2) / count;
        const px = this.hero.x + Math.cos(a) * radius;
        const py = this.hero.y + Math.sin(a) * radius;
        for (const e of this.enemies) {
          if (e.dead || (e.pickCd && e.pickCd > 0)) continue;
          if (Math.hypot(e.x - px, e.y - py) < e.size * 0.5 + 16) {
            const { dmg, isCrit } = this.rollHeroDamage(0.65 + pickLv * 0.14);
            this.damageEnemy(e, dmg, isCrit, Math.cos(a) * 70, Math.sin(a) * 70);
            e.pickCd = 0.38;
          }
        }
      }
    }

    // 4. Lightning
    const lightLv = this.perks.lightning || 0;
    if (lightLv > 0) {
      this.timers.lightning -= dt;
      if (this.timers.lightning <= 0) {
        const alive = this.enemies.filter((e) => !e.dead);
        const strikes = Math.min(alive.length, 1 + Math.floor(lightLv / 2));
        for (let i = 0; i < strikes; i++) {
          const e = alive[Math.floor(Math.random() * alive.length)];
          if (!e) continue;
          this.lightnings.push({ x: e.x, y: e.y, life: 0.24, maxLife: 0.24 });
          const { dmg, isCrit } = this.rollHeroDamage(1.4 + lightLv * 0.3);
          this.damageEnemy(e, dmg, isCrit);
          this.shake = Math.max(this.shake, 3);
        }
        if (strikes > 0) sound.crit();
        this.timers.lightning = Math.max(1.1, 2.5 - lightLv * 0.25);
      }
    }

    // 5. Fire Ring
    const fireLv = this.perks.fire || 0;
    if (fireLv > 0) {
      this.timers.fire -= dt;
      if (this.timers.fire <= 0) {
        const rad = 96 + fireLv * 18;
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: rad, life: 0.35, maxLife: 0.35, color: '#FF7B1C' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= rad + e.size * 0.4) {
            const { dmg, isCrit } = this.rollHeroDamage(1.0 + fireLv * 0.25);
            this.damageEnemy(e, dmg, isCrit);
          }
        }
        this.timers.fire = Math.max(1.4, 2.8 - fireLv * 0.24);
      }
    }
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) { this.enemies.splice(i, 1); continue; }
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.pickCd > 0) e.pickCd -= dt;
      e.phase += dt * 7;

      const dx = this.hero.x - e.x;
      const dy = this.hero.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (e.creeper && dist < 58 && e.fuse < 0) e.fuse = 0.8;
      if (e.creeper && e.fuse >= 0) {
        e.fuse -= dt;
        if (e.fuse <= 0) {
          sound.boom();
          this.shake = Math.max(this.shake, 7);
          for (let p = 0; p < 16; p++) this.spawnParticle(e.x, e.y, p % 2 ? '#FFE14D' : '#FF5722', 1.8);
          if (dist < 90) this.hurtHero(e.dmg);
          e.dead = true;
          this.enemies.splice(i, 1);
          continue;
        }
      } else {
        const stopDist = e.ranged ? 170 : 18;
        if (dist > stopDist) {
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
        }
      }

      e.x += e.knockX * dt;
      e.y += e.knockY * dt;
      e.knockX *= Math.pow(0.05, dt);
      e.knockY *= Math.pow(0.05, dt);

      if (e.ranged) {
        e.shootCd -= dt;
        if (e.shootCd <= 0 && dist < 350) {
          this.enemyProjectiles.push({
            x: e.x, y: e.y,
            vx: (dx / dist) * 170, vy: (dy / dist) * 170,
            dmg: Math.round(e.dmg * 0.8),
            life: 2.6,
            color: e.type === 'blaze' ? '#FF8F00' : e.type === 'frost_skeleton' ? '#38BDF8' : '#E2E8F0',
          });
          e.shootCd = 2.3;
        }
      }

      if (e.bossKind) {
        e.slamCd -= dt;
        if (e.slamCd <= 0 && dist < 310) {
          this.telegraphs.push({
            x: this.hero.x, y: this.hero.y,
            radius: e.bossKind === 'boss' ? 76 : 58,
            timer: 0.92, maxTimer: 0.92,
            dmg: Math.round(e.dmg * 1.15),
          });
          e.slamCd = e.bossKind === 'boss' ? 3.5 : 4.6;
        }
        if (e.bossKind === 'boss' || e.bossKind === 'mb2') {
          e.burstCd -= dt;
          if (e.burstCd <= 0) {
            const cnt = e.bossKind === 'boss' ? 8 : 5;
            for (let b = 0; b < cnt; b++) {
              const a = (b * Math.PI * 2) / cnt + this.t * 0.4;
              this.enemyProjectiles.push({
                x: e.x, y: e.y,
                vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
                dmg: Math.round(e.dmg * 0.7),
                life: 3.0,
                color: e.type === 'ice_lord' ? '#38BDF8' : '#FF5722',
              });
            }
            e.burstCd = e.bossKind === 'boss' ? 3.4 : 4.6;
          }
        }
      }

      if (!e.creeper && dist < e.size * 0.4 + 13) this.hurtHero(e.dmg);
    }
  }

  hurtHero(rawDmg) {
    if (this.hero.invuln > 0) return;
    const reduced = Math.max(2, Math.round(rawDmg - this.stats.armor * 0.5));
    this.hero.hp -= reduced;
    this.hero.invuln = 0.5;
    this.hero.hitFlash = 0.16;
    this.shake = Math.max(this.shake, 5);
    sound.hurt();
    this.spawnFloater(this.hero.x, this.hero.y - 24, `-${reduced}`, '#FF6B6B', true);
    if (this.hero.hp <= 0) {
      this.hero.hp = 0;
      this.finishRun(false, false);
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.size * 0.48 + 7) {
          const { dmg, isCrit } = this.rollHeroDamage(p.dmgMult);
          this.damageEnemy(e, dmg, isCrit, p.vx * 0.12, p.vy * 0.12);
          this.projectiles.splice(i, 1);
          break;
        }
      }
    }

    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) { this.enemyProjectiles.splice(i, 1); continue; }
      if (Math.hypot(p.x - this.hero.x, p.y - this.hero.y) < 15) {
        this.hurtHero(p.dmg);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.timer -= dt;
      if (tg.timer <= 0) {
        sound.boom();
        this.shake = Math.max(this.shake, 6);
        for (let k = 0; k < 14; k++) this.spawnParticle(tg.x, tg.y, '#FF5722', 1.7);
        if (Math.hypot(this.hero.x - tg.x, this.hero.y - tg.y) <= tg.radius) this.hurtHero(tg.dmg);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  updateDrops(dt) {
    const magnetRad = this.globalMagnetTimer > 0
      ? 2400
      : this.stats.magnet + (this.perks.magnet || 0) * 50;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) { this.drops.splice(i, 1); continue; }
      const dx = this.hero.x - d.x;
      const dy = this.hero.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < magnetRad) {
        const pull = (this.globalMagnetTimer > 0 ? 520 : 300) * (1 + Math.max(0, magnetRad - dist) / Math.max(1, magnetRad));
        d.x += (dx / dist) * pull * dt;
        d.y += (dy / dist) * pull * dt;
      }
      if (dist < 24) {
        if (d.kind === 'xp') {
          this.xp += d.val * this.stats.xpBonus;
          sound.xp();
          if (this.xp >= this.xpNeed) {
            this.xp -= this.xpNeed;
            this.level += 1;
            this.xpNeed = Math.round(this.xpNeed * 1.28 + 10);
            sound.levelUp();
            this.paused = true;
            this.cb.onLevelUp(this.getPerkChoices());
          }
        } else if (d.kind === 'emerald') {
          this.loot.emeralds += d.val;
          sound.emerald();
        } else if (d.kind === 'ore') {
          this.loot.ore += d.val;
          sound.click();
        } else if (d.kind === 'apple') {
          this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + d.val);
          this.spawnFloater(this.hero.x, this.hero.y - 20, `+${d.val} ОЗ`, '#7CFF9B', false);
          sound.emerald();
        } else if (d.kind.startsWith('case_')) {
          const cid = d.caseId || 'wood';
          this.loot.droppedCases[cid] = (this.loot.droppedCases[cid] || 0) + 1;
          sound.chest();
          this.spawnFloater(this.hero.x, this.hero.y - 26, '+КЕЙС!', '#FFE14D', true);
        }
        this.drops.splice(i, 1);
      }
    }
  }

  updateEffects(dt) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.fireRings.length - 1; i >= 0; i--) {
      this.fireRings[i].life -= dt;
      if (this.fireRings[i].life <= 0) this.fireRings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt; f.y -= 38 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }

  spawnParticle(x, y, color, mult = 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (35 + Math.random() * 88) * mult;
    this.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      size: 4 + Math.random() * 4, color, life: 0.34 + Math.random() * 0.2,
    });
  }

  spawnFloater(x, y, text, color, big = false) {
    this.floaters.push({ x, y, text, color, big, life: 0.72 });
  }

  retreat() {
    this.finishRun(false, true);
  }

  finishRun(victory, retreated = false) {
    if (!this.running) return;
    this.running = false;
    const bonusEm = victory ? Math.round(90 * this.stage.rewardScale * this.stats.emeraldMult) : 0;
    const bonusTickets = victory ? 2 : 0;
    const checkpoint = victory ? null : {
      elapsed: Math.floor(this.elapsed),
      miniBoss1Defeated: this.miniBoss1Defeated,
      miniBoss2Defeated: this.miniBoss2Defeated,
      level: this.level,
      xp: this.xp,
      xpNeed: this.xpNeed,
      perks: { ...this.perks },
      bonusMaxHp: this.bonusMaxHp,
    };

    const result = {
      stageId: this.stage.id,
      victory,
      retreated,
      emeralds: this.loot.emeralds + bonusEm,
      ore: this.loot.ore,
      droppedCases: { ...this.loot.droppedCases },
      casesCount: this.getTotalDroppedCases(),
      tickets: bonusTickets,
      kills: this.loot.kills,
      time: this.elapsed,
      checkpoint,
      nextStage: victory ? this.store.getNextStage(this.stage.id) : null,
    };
    this.store.applyBattleRewards(result);
    this.cb.onFinish(result);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const camX = this.hero.x - this.w / 2 + sx;
    const camY = this.hero.y - this.h / 2 + sy;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 32x32 tiled high-detail biome ground
    const tileSize = 64;
    const tiles = SPRITES.tiles[this.stage.biome] || SPRITES.tiles.meadow;
    const startX = Math.floor(camX / tileSize) * tileSize;
    const startY = Math.floor(camY / tileSize) * tileSize;
    for (let y = startY; y < camY + this.h + tileSize; y += tileSize) {
      for (let x = startX; x < camX + this.w + tileSize; x += tileSize) {
        const outside = Math.abs(x) > ARENA_HALF || Math.abs(y) > ARENA_HALF;
        if (outside) {
          ctx.drawImage(SPRITES.water0, x, y, tileSize, tileSize);
        } else {
          const hash = Math.abs(((x * 19) ^ (y * 37)) >> 6) % tiles.length;
          ctx.drawImage(tiles[hash], x, y, tileSize, tileSize);
        }
      }
    }

    ctx.strokeStyle = '#5E3818';
    ctx.lineWidth = 10;
    ctx.strokeRect(-ARENA_HALF, -ARENA_HALF, ARENA_HALF * 2, ARENA_HALF * 2);

    // Telegraphs
    for (const tg of this.telegraphs) {
      const p = 1 - tg.timer / tg.maxTimer;
      ctx.fillStyle = 'rgba(255, 65, 54, 0.25)';
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FF3B30'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius * p, 0, Math.PI * 2); ctx.stroke();
    }

    // Fire & Shockwave Rings
    for (const fr of this.fireRings) {
      const a = fr.life / fr.maxLife;
      ctx.strokeStyle = fr.color || '#FF7B1C';
      ctx.globalAlpha = a;
      ctx.lineWidth = 10 * a;
      ctx.beginPath(); ctx.arc(fr.x, fr.y, fr.radius * (1 - a * 0.22), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Interactive map events
    for (const ev of this.events) {
      const bob = Math.sin(this.t * 5 + ev.x) * 3;
      const spr = SPRITES[ev.kind] || SPRITES.tnt;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(ev.x, ev.y + bob, 24, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(spr, ev.x - 19, ev.y - 19 + bob, 38, 38);
      if (ev.fuse >= 0 && Math.floor(ev.fuse * 14) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fillRect(ev.x - 19, ev.y - 19 + bob, 38, 38);
      }
    }

    // Drops
    for (const d of this.drops) {
      const bob = Math.sin(this.t * 5 + d.x) * 2.5;
      const sprite = SPRITES[d.kind] || SPRITES.emerald;
      const sz = d.kind.startsWith('case_') ? 34 : d.kind === 'xp' ? 18 : 24;
      ctx.drawImage(sprite, d.x - sz / 2, d.y - sz / 2 + bob, sz, sz);
    }

    // Props
    const treeSprite = SPRITES.trees[this.stage.biome] || SPRITES.trees.meadow;
    for (const pr of this.props) {
      if (Math.abs(pr.x - this.hero.x) > this.w * 0.72 || Math.abs(pr.y - this.hero.y) > this.h * 0.72) continue;
      if (pr.kind === 'tree') ctx.drawImage(treeSprite, pr.x - 26, pr.y - 42, 52, 62);
      else ctx.drawImage(SPRITES.cobble, pr.x - 16, pr.y - 16, 32, 32);
    }

    // Enemies with squash/stretch bounce
    for (const e of this.enemies) {
      const sz = e.size;
      const bounce = Math.sin(e.phase) * (e.type.includes('slime') ? 0.1 : 0.04);
      const drawW = sz * (1 + bounce);
      const drawH = sz * (1 - bounce);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(e.x - sz * 0.36, e.y + sz * 0.28, sz * 0.72, 7);

      let sprite = SPRITES.mobs[e.type] || SPRITES.mobs.slime;
      if (e.creeper && e.fuse >= 0 && Math.floor(e.fuse * 14) % 2 === 0) sprite = SPRITES.mobs.creeper_flash;
      ctx.drawImage(sprite, e.x - drawW / 2, e.y - drawH / 2, drawW, drawH);

      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(e.x - sz * 0.35, e.y - sz * 0.35, sz * 0.7, sz * 0.7);
      }
      if (!e.bossKind && e.hp < e.maxHp) {
        const bw = 28;
        ctx.fillStyle = '#2B1D12';
        ctx.fillRect(e.x - bw / 2, e.y - sz * 0.62, bw, 5);
        ctx.fillStyle = '#FF4D4D';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - sz * 0.62 + 1, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
      }
    }

    // Orbiting pickaxes
    const pickLv = this.perks.pickaxes || 0;
    if (pickLv > 0) {
      const count = Math.min(5, 1 + Math.floor((pickLv + 1) / 2));
      const radius = 66 + pickLv * 6;
      for (let i = 0; i < count; i++) {
        const a = this.pickaxeAngle + (i * Math.PI * 2) / count;
        const px = this.hero.x + Math.cos(a) * radius;
        const py = this.hero.y + Math.sin(a) * radius;
        ctx.save(); ctx.translate(px, py); ctx.rotate(this.pickaxeAngle * 2.6);
        ctx.drawImage(SPRITES.pickaxe, -16, -16, 32, 32);
        ctx.restore();
      }
    }

    // Dash afterimages
    const walkFrame = this.hero.walkAnim === 0 ? 0 : (Math.floor(this.hero.walkAnim) % 2) + 1;
    const heroSprite = getHeroSprite(this.weaponTier, this.armorTier, this.helmetTier, walkFrame);
    for (const img of this.afterimages) {
      ctx.globalAlpha = img.life * 2.2;
      ctx.drawImage(heroSprite, img.x - 24, img.y - 26, 48, 48);
    }
    ctx.globalAlpha = 1;

    // Hero
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(this.hero.x - 14, this.hero.y + 15, 28, 7);
    if (this.hero.invuln > 0.2 && this.hero.hitFlash <= 0) {
      ctx.strokeStyle = 'rgba(92, 238, 255, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.hero.x, this.hero.y, 28, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save();
    ctx.translate(this.hero.x, this.hero.y);
    if (this.hero.facingX < -0.1) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite, -24, -27, 48, 48);
    ctx.restore();

    if (this.hero.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,80,80,0.45)';
      ctx.fillRect(this.hero.x - 18, this.hero.y - 20, 36, 38);
    }

    // Slashes
    for (const sl of this.slashes) {
      const a = sl.life / sl.maxLife;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = a * 0.92;
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(0, 0, sl.reach * 0.78, -sl.arc, sl.arc); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, sl.reach * 0.85, -sl.arc * 0.85, sl.arc * 0.85); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Lightnings
    for (const ln of this.lightnings) {
      ctx.strokeStyle = '#FFE44D';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ln.x - 10, ln.y - 200);
      ctx.lineTo(ln.x + 12, ln.y - 120);
      ctx.lineTo(ln.x - 8, ln.y - 60);
      ctx.lineTo(ln.x, ln.y);
      ctx.stroke();
    }

    // Projectiles
    for (const p of this.projectiles) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      ctx.fillStyle = '#38E8FF'; ctx.fillRect(-10, -2, 20, 4);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(6, -3, 5, 6);
      ctx.restore();
    }
    for (const p of this.enemyProjectiles) {
      ctx.fillStyle = '#2B1D12'; ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
      ctx.fillStyle = p.color; ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    }

    // Particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    // Floaters
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 0.72);
      ctx.font = f.big ? '900 16px Rubik, sans-serif' : '800 13px Rubik, sans-serif';
      ctx.fillStyle = '#2B1D12';
      ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Directional edge arrows for off-screen interactive events / boss
    const drawPointerArrow = (wx, wy, color) => {
      const dx = wx - this.hero.x;
      const dy = wy - this.hero.y;
      const sx2 = this.w / 2 + dx;
      const sy2 = this.h / 2 + dy;
      if (sx2 > 26 && sx2 < this.w - 26 && sy2 > 96 && sy2 < this.h - 90) return;
      const ang = Math.atan2(dy, dx);
      const ax = Math.max(24, Math.min(this.w - 24, this.w / 2 + Math.cos(ang) * (this.w * 0.43)));
      const ay = Math.max(115, Math.min(this.h - 110, this.h / 2 + Math.sin(ang) * (this.h * 0.4)));
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = '#2B1D12';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-9, -9); ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    if (this.activeBoss && !this.activeBoss.dead) drawPointerArrow(this.activeBoss.x, this.activeBoss.y, '#FF4D4D');
    for (const ev of this.events) {
      drawPointerArrow(ev.x, ev.y, ev.kind === 'tnt' ? '#FF5252' : ev.kind === 'gold_vein' ? '#FFD43B' : '#38E8FF');
    }

    // Virtual joystick
    if (this.joy.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.joy.ox, this.joy.oy, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const kx = this.joy.ox + this.joy.dx * 42;
      const ky = this.joy.oy + this.joy.dy * 42;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.arc(kx, ky, 20, 0, Math.PI * 2); ctx.fill();
    }
  }
}
