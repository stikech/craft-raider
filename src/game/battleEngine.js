import { SPRITES, getHeroSprite } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';
import { DIFFICULTIES, EVOLUTIONS, PERKS, RARITIES, formatTime, getStageIndex, getStagePerks } from '../state/config.js';

const ARENA_HALF = 800;

export class BattleEngine {
  constructor(canvas, store, stage, checkpoint, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.stage = stage;
    this.cb = callbacks;

    this.diff = DIFFICULTIES[store.state.difficulty] || DIFFICULTIES.normal;

    this.raf = null;
    this.running = false;
    this.paused = false;
    this.speedMult = 1;
    this.godMode = false;
    this.lastFrame = 0;

    // Restore from checkpoint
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
      slowTimer: 0,
    };

    // Active Pet companion
    this.petId = store.state.activePetId || null;
    this.petLv = this.petId ? (store.state.petLevels[this.petId] || 1) : 0;
    this.pet = this.petId ? { x: -34, y: 12, cd: 1.2, healCd: 7 } : null;

    this.dashCd = 0;
    this.dashMaxCd = 3.5;
    this.afterimages = [];

    // Combo & Fury
    this.combo = 0;
    this.maxComboRun = 0;
    this.comboTimer = 0;
    this.fury = 0;
    this.furyTimer = 0;

    // Session stats for quests
    this.runStats = { kills: 0, miniBosses: 0, dashesUsed: 0 };

    this.loot = {
      emeralds: 0,
      ore: 0,
      kills: 0,
      droppedCases: { wood: 0, iron: 0, diamond: 0, mythic: 0 },
    };

    this.enemies = [];
    this.allies = [];
    this.boomerangs = [];
    this.turrets = [];
    this.beams = [];
    this.chains = [];
    this.comets = [];
    this.thrownTnts = [];
    this.friendlyHazards = [];
    this.skillCds = {};
    this.orbitHitCds = {};
    this.regenAcc = 0;
    this.totemUsed = false;
    this.drops = [];
    this.events = [];
    this.hazards = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.slashes = [];
    this.lightnings = [];
    this.fireRings = [];
    this.telegraphs = [];
    this.chargeLanes = [];
    this.particles = [];
    this.floaters = [];

    this.shieldCharges = this.perks.shield ? (this.perks.shield >= 6 ? 2 : 1) : 0;
    this.shieldRegenCd = 0;

    this.props = this.generateProps();

    this.timers = {
      spawn: 0.3,
      sword: 0.2,
      bow: 0.6,
      lightning: 1.9,
      fire: 2.2,
      comet: 2.6,
      summon: 1.5,
      frost_nova: 2.4,
      tnt_barrage: 2.6,
      event: 12,
      elite: 36,
    };

    this.swarmTriggered = {
      s1: this.elapsed > 57,
      s2: this.elapsed > 172,
      s3: this.elapsed > 287,
    };

    this.activeBoss = null;
    this.activeBossKind = null;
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
    this.speedMult = this.speedMult === 1 ? 2 : this.speedMult === 2 ? 4 : 1;
    return this.speedMult;
  }

  setSpeed(mult) {
    this.speedMult = mult;
    return this.speedMult;
  }

  devJumpToTime(sec) {
    const target = Math.max(0, Math.min(this.stage.duration, sec));
    // Clear existing active boss and normal mobs for a clean jump
    this.enemies = [];
    this.enemyProjectiles = [];
    this.telegraphs = [];
    this.chargeLanes = [];
    this.hazards = [];
    this.activeBoss = null;
    this.activeBossKind = null;
    this.elapsed = target;
    if (target >= 120) this.miniBoss1Defeated = target > 120;
    else this.miniBoss1Defeated = false;
    if (target >= 240) this.miniBoss2Defeated = target > 240;
    else this.miniBoss2Defeated = false;
    this.swarmTriggered.s1 = target > 57;
    this.swarmTriggered.s2 = target > 172;
    this.swarmTriggered.s3 = target > 287;
    this.timers.spawn = 0.2;
    this.showBanner(`DEV: переход на ${formatTime(target)}`, 2.0);
  }

  devGivePerk(perkId) {
    if (perkId === 'apple') {
      this.bonusMaxHp += 25;
      this.hero.maxHp += 25;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.35));
      this.spawnFloater(this.hero.x, this.hero.y - 24, '+ОЗ!', '#7CFF9B', true);
      return;
    }
    const maxCap = EVOLUTIONS[perkId] ? 6 : ((PERKS.find((p) => p.id === perkId) || {}).maxLv || 5);
    const cur = this.perks[perkId] || 0;
    const next = Math.min(maxCap, cur + 1);
    this.perks[perkId] = next;
    if (perkId === 'shield') {
      this.shieldCharges = next >= 6 ? 2 : 1;
      this.shieldRegenCd = 0;
    }
    if (next === 6 && EVOLUTIONS[perkId]) {
      sound.evolution();
      this.showBanner(`★ ЭВОЛЮЦИЯ: ${EVOLUTIONS[perkId].name}!`, 2.4);
    }
    this.cb.onSkillsChange(this.perks);
  }

  devEvolveAll() {
    let evolved = 0;
    for (const id of Object.keys(EVOLUTIONS)) {
      if ((this.perks[id] || 0) > 0 && this.perks[id] < 6) {
        this.perks[id] = 6;
        if (id === 'shield') this.shieldCharges = 2;
        evolved += 1;
      }
    }
    sound.evolution();
    this.cb.onSkillsChange(this.perks);
    return evolved;
  }

  devForceLevelUp(levels = 1) {
    this.level += levels;
    this.xp = 0;
    sound.levelUp();
    if (levels === 1) {
      this.paused = true;
      this.cb.onLevelUp(this.getPerkChoices());
    } else {
      this.showBanner(`DEV: Уровень → ${this.level}`, 1.8);
    }
  }

  devFullFury() {
    this.fury = 100;
    this.furyTimer = 7;
    sound.fury();
    this.showBanner('🔥 ЯРОСТЬ! ×1.8 АТАКА!', 2.0);
  }

  devFullHeal() {
    this.hero.hp = this.hero.maxHp;
    this.spawnFloater(this.hero.x, this.hero.y - 24, 'ФУЛЛ ОЗ!', '#7CFF9B', true);
  }

  devKillAll() {
    const list = [...this.enemies];
    for (const e of list) {
      if (!e.dead) this.killEnemy(e);
    }
  }

  devGrantStagePerks() {
    let list = getStagePerks(this.stage.id);
    if (!list.length) list = PERKS.slice(0, 5);
    for (const p of list) this.devGivePerk(p.id);
    this.showBanner(`DEV: +1 к ${list.length} способн. карты!`, 2.2);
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
    this.hero.invuln = Math.max(this.hero.invuln, 0.5);
    const agiMult = Math.max(0.45, 1 - (this.perks.wild_agility || 0) * 0.10);
    this.dashCd = this.dashMaxCd * agiMult;
    this.runStats.dashesUsed += 1;
    this.shake = Math.max(this.shake, 4);
    sound.dash();
    this.fireCactusThorns();
    this.spawnFloater(this.hero.x, this.hero.y - 26, 'РЫВОК!', '#5CEEFF', true);
  }

  applyPerk(perkId) {
    if (perkId === 'apple') {
      this.bonusMaxHp += 25;
      this.hero.maxHp += 25;
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.35));
      this.spawnFloater(this.hero.x, this.hero.y - 24, '+ОЗ!', '#7CFF9B', true);
    } else {
      const prev = this.perks[perkId] || 0;
      const next = prev + 1;
      this.perks[perkId] = next;
      if (perkId === 'shield') {
        this.shieldCharges = next >= 6 ? 2 : 1;
        this.shieldRegenCd = 0;
      }
      if (perkId === 'regen_spores') {
        this.bonusMaxHp += 20;
        this.hero.maxHp += 20;
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 20);
      }
      if (next === 6 && EVOLUTIONS[perkId]) {
        sound.evolution();
        this.showBanner(`★ ЭВОЛЮЦИЯ: ${EVOLUTIONS[perkId].name}!`, 3.0);
      }
    }
    this.cb.onSkillsChange(this.perks);
    this.paused = false;
  }

  getPerkChoices() {
    const choices = [];
    const used = new Set();

    // 1. Prioritize eligible Weapon Evolutions (Lv 5 -> Lv 6!)
    for (const [id, evo] of Object.entries(EVOLUTIONS)) {
      if ((this.perks[id] || 0) === 5 && choices.length < 3) {
        choices.push({ ...evo, isEvo: true, curLv: 5, nextLv: 6, minLevel: 1 });
        used.add(id);
      }
    }

    // 2. Pool filtered by current stage's 5 signature abilities OR level!
    const curStageIdx = getStageIndex(this.stage.id);
    const eligible = PERKS.filter((p) => {
      if (used.has(p.id)) return false;
      const cur = this.perks[p.id] || 0;
      if (EVOLUTIONS[p.id] ? cur >= 5 : cur >= p.maxLv) return false;
      if (p.stageId === this.stage.id) return true;
      if (!p.stageId) return (p.minLevel || 1) <= this.level;
      return getStageIndex(p.stageId) <= curStageIdx || (p.minLevel || 1) <= this.level;
    });

    // 2b. Guarantee at least 1 signature ability of the current stage!
    const stageSig = eligible.filter((p) => p.stageId === this.stage.id);
    if (stageSig.length > 0 && choices.length < 3) {
      const pick = stageSig[Math.floor(Math.random() * stageSig.length)];
      const cur = this.perks[pick.id] || 0;
      choices.push({ ...pick, curLv: cur, nextLv: cur + 1, isEvo: false, isNewTier: cur === 0 });
      used.add(pick.id);
    }

    // 3. On unlock milestones (Lv 3 or Lv 5), guarantee at least 1 newly unlocked ability!
    const freshlyUnlocked = eligible.filter((p) => (p.minLevel || 1) === this.level);
    if (freshlyUnlocked.length > 0 && choices.length < 3) {
      const pick = freshlyUnlocked[Math.floor(Math.random() * freshlyUnlocked.length)];
      const cur = this.perks[pick.id] || 0;
      choices.push({ ...pick, curLv: cur, nextLv: cur + 1, isEvo: false, isNewTier: true });
      used.add(pick.id);
    }

    // 4. Weighted random draw from ALL unlocked tiers so earlier skills repeat & stack!
    const weighted = [];
    for (const p of eligible) {
      if (used.has(p.id)) continue;
      let weight = 2;
      if (this.stage.biome === 'frost' && p.id === 'frost_nova') weight = 4;
      if (this.stage.biome === 'nether' && (p.id === 'comet' || p.id === 'fire' || p.id === 'tnt_barrage')) weight = 4;
      if ((this.perks[p.id] || 0) > 0) weight += 1; // gentle bias so stacking feels cohesive
      for (let k = 0; k < weight; k++) weighted.push(p);
    }

    while (choices.length < 3 && weighted.length > 0) {
      const pick = weighted[Math.floor(Math.random() * weighted.length)];
      if (!used.has(pick.id)) {
        const cur = this.perks[pick.id] || 0;
        choices.push({ ...pick, curLv: cur, nextLv: cur + 1, isEvo: false, isNewTier: (pick.minLevel || 1) === this.level });
        used.add(pick.id);
      }
      for (let i = weighted.length - 1; i >= 0; i--) {
        if (weighted[i].id === pick.id) weighted.splice(i, 1);
      }
    }
    return choices;
  }

  rerollPerks() {
    const cost = 15;
    if (this.loot.emeralds >= cost) {
      this.loot.emeralds -= cost;
    } else if (!this.store.spendEmeralds(cost)) {
      return null;
    }
    sound.click();
    return this.getPerkChoices();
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
      const diffTag = this.diff.id === 'heroic' ? ' • ГЕРОИЧЕСКИЙ!' : '';
      this.showBanner(`${this.stage.name}${diffTag}`, 2.1);
    }
    const tick = (now) => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      if (!this.paused) {
        if (this.hitStop > 0) this.hitStop -= rawDt;
        else this.update(rawDt * this.speedMult);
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
    if (this.hero.slowTimer > 0) this.hero.slowTimer -= dt;

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.furyTimer > 0) {
      this.furyTimer -= dt;
      this.fury = Math.max(0, (this.furyTimer / 7) * 100);
      if (Math.random() < dt * 14) {
        this.spawnParticle(this.hero.x + (Math.random() - 0.5) * 18, this.hero.y + 8, Math.random() < 0.5 ? '#FFE14D' : '#FF5722', 0.9);
      }
    }

    this.updateHeroMove(dt);
    this.updatePet(dt);
    this.updateSpawning(dt);
    this.updateEvents(dt);
    this.updateHazards(dt);
    this.updateChargeLanes(dt);
    this.updateWeapons(dt);
    this.updateAbilities(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
  }

  updateHeroMove(dt) {
    const hasteLv = this.perks.haste || 0;
    const furyBoost = this.furyTimer > 0 ? 1.25 : 1;
    const slowMult = this.hero.slowTimer > 0 ? 0.65 : 1;

    if (this.hero.dashTime > 0) {
      this.hero.dashTime -= dt;
      this.hero.x += this.hero.dashVx * dt;
      this.hero.y += this.hero.dashVy * dt;
      this.afterimages.push({ x: this.hero.x, y: this.hero.y, life: 0.24 });
      if (this.hero.dashTime <= 0) {
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: 100, life: 0.28, maxLife: 0.28, color: '#5CEEFF' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
          if (d <= 108 + e.size * 0.4) {
            const ang = Math.atan2(e.y - this.hero.y, e.x - this.hero.x);
            const { dmg, isCrit } = this.rollHeroDamage(1.65);
            this.damageEnemy(e, dmg, isCrit, Math.cos(ang) * 195, Math.sin(ang) * 195);
          }
        }
      }
    } else {
      let mx = 0, my = 0;
      if (this.joy.active) { mx = this.joy.dx; my = this.joy.dy; }
      else {
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
        const len = Math.hypot(mx, my);
        if (len > 0) { mx /= len; my /= len; }
      }

      const speed = this.stats.moveSpeed * (1 + hasteLv * 0.16 + (this.perks.wild_agility || 0) * 0.08) * furyBoost * slowMult;
      this.hero.x += mx * speed * dt;
      this.hero.y += my * speed * dt;

      if (Math.hypot(mx, my) > 0.1) {
        this.hero.facingX = mx; this.hero.facingY = my;
        this.hero.walkAnim += dt * 11;
        this.hero.stepDustCd -= dt;
        if (this.hero.stepDustCd <= 0) {
          this.particles.push({
            x: this.hero.x + (Math.random() - 0.5) * 10, y: this.hero.y + 14,
            vx: (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 12,
            size: 4, color: this.hero.slowTimer > 0 ? '#7DD3FC' : 'rgba(255,255,255,0.55)', life: 0.28,
          });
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

  updatePet(dt) {
    if (!this.pet || !this.petId) return;
    const tx = this.hero.x - this.hero.facingX * 36;
    const ty = this.hero.y - this.hero.facingY * 26 + Math.sin(this.t * 4) * 6;
    this.pet.x += (tx - this.pet.x) * Math.min(1, dt * 6);
    this.pet.y += (ty - this.pet.y) * Math.min(1, dt * 6);

    const dmgScale = 0.65 + (this.petLv - 1) * 0.18;
    if (this.petId === 'wolf') {
      this.pet.cd -= dt;
      if (this.pet.cd <= 0) {
        const target = this.findNearestEnemy(200);
        if (target) {
          this.pet.x += (target.x - this.pet.x) * 0.6;
          this.pet.y += (target.y - this.pet.y) * 0.6;
          this.damageEnemy(target, Math.round(this.stats.dmg * dmgScale), false);
          this.pet.cd = Math.max(0.65, 1.35 - this.petLv * 0.06);
        } else {
          this.pet.cd = 0.25;
        }
      }
    } else if (this.petId === 'allay') {
      // Auto-pull nearby loot
      for (const d of this.drops) {
        const dd = Math.hypot(d.x - this.pet.x, d.y - this.pet.y);
        if (dd < 150 + this.petLv * 14) {
          d.x += (this.hero.x - d.x) * dt * 4.2;
          d.y += (this.hero.y - d.y) * dt * 4.2;
        }
      }
      this.pet.healCd -= dt;
      if (this.pet.healCd <= 0) {
        const heal = Math.round(this.hero.maxHp * (0.04 + this.petLv * 0.008));
        if (this.hero.hp < this.hero.maxHp) {
          this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
          this.spawnFloater(this.hero.x, this.hero.y - 24, `+${heal} ОЗ`, '#7CFF9B', false);
        }
        this.pet.healCd = Math.max(4.5, 7.2 - this.petLv * 0.25);
      }
    } else if (this.petId === 'mini_golem') {
      this.pet.cd -= dt;
      if (this.pet.cd <= 0) {
        const target = this.findNearestEnemy(260);
        if (target) {
          this.fireRings.push({ x: target.x, y: target.y, radius: 66, life: 0.28, maxLife: 0.28, color: '#FFD43B' });
          for (const e of this.enemies) {
            if (!e.dead && Math.hypot(e.x - target.x, e.y - target.y) <= 72) {
              const ang = Math.atan2(e.y - target.y, e.x - target.x);
              this.damageEnemy(e, Math.round(this.stats.dmg * (dmgScale * 1.35)), false, Math.cos(ang) * 140, Math.sin(ang) * 140);
              e.stunTimer = Math.max(e.stunTimer || 0, 0.35);
            }
          }
          sound.hit();
          this.pet.cd = Math.max(1.8, 3.0 - this.petLv * 0.12);
        } else {
          this.pet.cd = 0.3;
        }
      }
    }
  }

  spawnSwarmRing(count = 16) {
    this.showBanner('⚠ ВОЛНА ОКРУЖЕНИЯ!', 2.6);
    sound.bossHorn();
    const progress = Math.min(1, this.elapsed / this.stage.duration);
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const r = 250;
      const x = Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.x + Math.cos(a) * r));
      const y = Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.y + Math.sin(a) * r));
      const mobType = this.pickMobType();
      this.spawnMob(progress, { type: mobType, x, y, hpBonus: 0.85 });
    }
  }

  spawnElite() {
    const progress = Math.min(1, this.elapsed / this.stage.duration);
    const affixes = [
      { id: 'fast', label: '⚡ БЫСТРЫЙ', color: '#38BDF8', speedMult: 1.45, hpMult: 2.2 },
      { id: 'tank', label: '🛡 БРОНЯ', color: '#CBD5E1', speedMult: 0.85, hpMult: 4.0 },
      { id: 'fire', label: '🔥 ОГНЕННЫЙ', color: '#FF6B1A', speedMult: 1.05, hpMult: 2.7 },
      { id: 'frost', label: '❄️ МОРОЗНЫЙ', color: '#7DD3FC', speedMult: 1.0, hpMult: 2.6 },
    ];
    const affix = affixes[Math.floor(Math.random() * affixes.length)];
    const lastSeg = this.stage.pool[this.stage.pool.length - 1];
    const type = lastSeg.mobs[0] || 'shield_zombie';
    const e = this.spawnMob(progress, { type, eliteAffix: affix, hpBonus: affix.hpMult, sizeMult: 1.45 });
    if (e) {
      sound.elite();
      this.showBanner(`ЭЛИТА: ${affix.label}!`, 2.6);
    }
  }

  updateSpawning(dt) {
    // Swarm Ring events (tighter & larger!)
    if (!this.swarmTriggered.s1 && this.elapsed >= 55) { this.swarmTriggered.s1 = true; this.spawnSwarmRing(16); }
    if (!this.swarmTriggered.s2 && this.elapsed >= 170) { this.swarmTriggered.s2 = true; this.spawnSwarmRing(22); }
    if (!this.swarmTriggered.s3 && this.elapsed >= 285) { this.swarmTriggered.s3 = true; this.spawnSwarmRing(28); }

    // Periodic Elite mob
    this.timers.elite -= dt;
    if (this.timers.elite <= 0 && !this.activeBoss) {
      this.spawnElite();
      this.timers.elite = 36 + Math.random() * 10;
    }

    // Mini-boss 1 (2:00)
    if (!this.activeBoss && !this.miniBoss1Defeated && this.elapsed >= 120) {
      this.activeBoss = this.spawnBoss(this.stage.miniBoss1, 'mb1');
      this.activeBossKind = 'mb1';
      this.showBanner(`МИНИ-БОСС 1: ${this.stage.miniBoss1.name}!`, 3.2);
      sound.bossHorn();
      return;
    }
    // Mini-boss 2 (4:00)
    if (!this.activeBoss && !this.miniBoss2Defeated && this.elapsed >= 240) {
      this.activeBoss = this.spawnBoss(this.stage.miniBoss2, 'mb2');
      this.activeBossKind = 'mb2';
      this.showBanner(`МИНИ-БОСС 2: ${this.stage.miniBoss2.name}!`, 3.2);
      sound.bossHorn();
      return;
    }
    // Final Boss (6:00)
    if (!this.activeBoss && this.elapsed >= this.stage.duration) {
      this.activeBoss = this.spawnBoss(this.stage.boss, 'boss');
      this.activeBossKind = 'boss';
      this.showBanner(`БОСС: ${this.stage.boss.name}!`, 3.8);
      sound.bossHorn();
      sound.boom();
      return;
    }

    this.timers.spawn -= dt;
    const maxMobs = this.activeBoss ? 26 : 68;
    if (this.timers.spawn <= 0 && this.enemies.length < maxMobs) {
      const progress = Math.min(1, this.elapsed / this.stage.duration);
      const count = 3 + Math.floor(progress * 4) + (Math.random() < progress * 0.75 ? 1 : 0);
      for (let i = 0; i < count; i++) this.spawnMob(progress);
      this.timers.spawn = this.activeBoss ? 1.45 : Math.max(0.32, 1.05 - progress * 0.72);
    }
  }

  pickMobType() {
    let chosen = this.stage.pool[0].mobs;
    for (const seg of this.stage.pool) {
      if (this.elapsed >= seg.t) chosen = seg.mobs;
    }
    return chosen[Math.floor(Math.random() * chosen.length)];
  }

  spawnMob(progress, override = null) {
    const type = (override && override.type) || this.pickMobType();
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(this.w, this.h) * 0.52 + 44;
    const x = override && override.x !== undefined
      ? override.x
      : Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.x + Math.cos(angle) * dist));
    const y = override && override.y !== undefined
      ? override.y
      : Math.max(-ARENA_HALF + 32, Math.min(ARENA_HALF - 32, this.hero.y + Math.sin(angle) * dist));

    const hpMult = (1 + progress * 2.35) * this.stage.enemyHpScale * this.diff.hpMult * ((override && override.hpBonus) || 1);
    const dmgMult = (1 + progress * 0.75) * this.stage.enemyDmgScale * this.diff.dmgMult;

    const defs = {
      slime: { hp: 30, dmg: 8, speed: 62, xp: 5, em: 1, size: 32 },
      zombie: { hp: 52, dmg: 11, speed: 64, xp: 7, em: 1, size: 36 },
      shield_zombie: { hp: 105, dmg: 13, speed: 48, xp: 12, em: 2, size: 40, kbResist: 0.2 },
      skeleton: { hp: 40, dmg: 10, speed: 56, xp: 8, em: 1, size: 36, ranged: true, shootCd: 2.3 },
      frost_skeleton: { hp: 54, dmg: 12, speed: 58, xp: 9, em: 2, size: 36, ranged: true, shootCd: 2.1 },
      spider: { hp: 38, dmg: 12, speed: 96, xp: 8, em: 1, size: 36 },
      creeper: { hp: 46, dmg: 24, speed: 72, xp: 10, em: 2, size: 36, creeper: true, fuse: -1 },
      enderman: { hp: 64, dmg: 16, speed: 78, xp: 13, em: 2, size: 38, tpCd: 3.4 },
      witch: { hp: 58, dmg: 12, speed: 52, xp: 12, em: 2, size: 38, witch: true, flaskCd: 3.2 },
      piglin: { hp: 66, dmg: 14, speed: 74, xp: 9, em: 2, size: 37 },
      blaze: { hp: 56, dmg: 13, speed: 66, xp: 11, em: 2, size: 36, ranged: true, shootCd: 1.9 },
      snow_golem: { hp: 84, dmg: 15, speed: 58, xp: 12, em: 3, size: 42 },
      husk: { hp: 70, dmg: 14, speed: 62, xp: 10, em: 2, size: 37 },
      spore_slime: { hp: 62, dmg: 13, speed: 66, xp: 10, em: 2, size: 34 },
      mushroom_cow: { hp: 76, dmg: 13, speed: 58, xp: 11, em: 2, size: 38 },
      jungle_spider: { hp: 58, dmg: 15, speed: 102, xp: 11, em: 2, size: 36 },
      drowned: { hp: 74, dmg: 14, speed: 68, xp: 12, em: 2, size: 37, ranged: true, shootCd: 2.3 },
      guardian: { hp: 82, dmg: 16, speed: 62, xp: 13, em: 3, size: 38, ranged: true, shootCd: 2.0 },
      vindicator: { hp: 86, dmg: 18, speed: 86, xp: 14, em: 3, size: 38 },
      evoker: { hp: 74, dmg: 17, speed: 56, xp: 15, em: 3, size: 38, ranged: true, shootCd: 2.1 },
      crystal_slime: { hp: 78, dmg: 15, speed: 70, xp: 14, em: 3, size: 36 },
      magma_cube: { hp: 88, dmg: 17, speed: 68, xp: 15, em: 3, size: 38 },
      sculk_crawler: { hp: 80, dmg: 18, speed: 94, xp: 16, em: 3, size: 38 },
      wither_skeleton: { hp: 96, dmg: 20, speed: 76, xp: 17, em: 3, size: 40 },
      shulker: { hp: 92, dmg: 19, speed: 44, xp: 18, em: 4, size: 38, kbResist: 0.2, ranged: true, shootCd: 2.0 },
    };
    const d = defs[type] || defs.slime;
    const affix = override && override.eliteAffix ? override.eliteAffix : null;
    const enemy = {
      type,
      x, y,
      hp: Math.round(d.hp * hpMult),
      maxHp: Math.round(d.hp * hpMult),
      dmg: Math.round(d.dmg * dmgMult),
      speed: d.speed * 1.16 * (affix ? affix.speedMult : 1),
      xp: Math.round(d.xp * (affix ? 3 : 1)),
      em: Math.round(d.em * this.stage.rewardScale * this.diff.rewardMult * (affix ? 4 : 1)),
      size: Math.round(d.size * ((override && override.sizeMult) || 1)),
      kbResist: d.kbResist || (affix ? 0.25 : 1),
      ranged: !!d.ranged,
      shootCd: d.shootCd || 0,
      aimTimer: -1,
      aimAng: 0,
      creeper: !!d.creeper,
      fuse: -1,
      tpCd: d.tpCd || 0,
      witch: !!d.witch,
      flaskCd: d.flaskCd || 0,
      eliteAffix: affix,
      trailCd: 0.9,
      hitFlash: 0,
      stunTimer: 0,
      freezeTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      poisonTimer: 0,
      dotTickCd: 0,
      knockX: 0, knockY: 0,
      dead: false,
      bossKind: null,
      phase: Math.random() * Math.PI * 2,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnBoss(def, bossKind) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
    const x = Math.max(-ARENA_HALF + 85, Math.min(ARENA_HALF - 85, this.hero.x + Math.cos(angle) * 260));
    const y = Math.max(-ARENA_HALF + 85, Math.min(ARENA_HALF - 85, this.hero.y + Math.sin(angle) * 260));
    const hp = Math.round(def.hp * this.diff.hpMult);
    const dmg = Math.round(def.dmg * this.diff.dmgMult);
    const boss = {
      type: def.type,
      name: def.name,
      caseDrop: def.caseDrop || 'wood',
      x, y,
      hp, maxHp: hp, dmg, speed: def.speed,
      xp: bossKind === 'boss' ? 140 : 60,
      em: Math.round((bossKind === 'boss' ? 70 : 28) * this.stage.rewardScale * this.diff.rewardMult),
      size: Math.round(38 * def.scale),
      kbResist: bossKind === 'boss' ? 0.05 : 0.15,
      hitFlash: 0,
      stunTimer: 0,
      freezeTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      poisonTimer: 0,
      dotTickCd: 0,
      knockX: 0, knockY: 0,
      dead: false,
      bossKind,
      enraged: false,
      slamCd: 2.8,
      burstCd: 2.5,
      chargeCd: 4.5,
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
      const dist = 185 + Math.random() * 145;
      this.events.push({
        kind,
        x: Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, this.hero.x + Math.cos(a) * dist)),
        y: Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, this.hero.y + Math.sin(a) * dist)),
        fuse: -1, life: 32,
      });
      this.timers.event = 22 + Math.random() * 8;
    }

    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i];
      ev.life -= dt;
      if (ev.life <= 0) { this.events.splice(i, 1); continue; }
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
            this.shake = 10; this.hitStop = 0.045;
            this.fireRings.push({ x: ev.x, y: ev.y, radius: 170, life: 0.4, maxLife: 0.4, color: '#FF6B1A' });
            for (let p = 0; p < 24; p++) this.spawnParticle(ev.x, ev.y, p % 2 ? '#FFE14D' : '#FF4D4D', 2.2);
            for (const e of this.enemies) {
              if (!e.dead && Math.hypot(e.x - ev.x, e.y - ev.y) <= 180) {
                this.damageEnemy(e, Math.round(this.stats.dmg * 4.8), true);
              }
            }
            this.events.splice(i, 1);
          }
        }
      } else if (d < 38) {
        if (ev.kind === 'gold_vein') {
          sound.emerald();
          const em = Math.round(18 * this.stage.rewardScale * this.stats.emeraldMult * this.diff.rewardMult);
          const ore = Math.round(8 * this.stats.oreBonus * this.stage.rewardScale * this.diff.rewardMult);
          this.loot.emeralds += em; this.loot.ore += ore;
          this.spawnFloater(ev.x, ev.y - 22, `+${em}💎 +${ore}⛏`, '#FFE14D', true);
          for (let p = 0; p < 16; p++) this.spawnParticle(ev.x, ev.y, '#FFD43B', 1.6);
        } else if (ev.kind === 'magnet_star') {
          sound.legendary();
          this.globalMagnetTimer = 2.8;
          this.spawnFloater(ev.x, ev.y - 22, 'МАГНИТ!', '#5CEEFF', true);
        }
        this.events.splice(i, 1);
      }
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.tickCd -= dt;
      if (h.life <= 0) { this.hazards.splice(i, 1); continue; }
      if (h.tickCd <= 0 && Math.hypot(this.hero.x - h.x, this.hero.y - h.y) <= h.radius) {
        this.hurtHero(h.dmg);
        h.tickCd = 0.65;
      }
    }
  }

  updateChargeLanes(dt) {
    for (let i = this.chargeLanes.length - 1; i >= 0; i--) {
      const cl = this.chargeLanes[i];
      cl.timer -= dt;
      if (cl.timer <= 0) {
        const b = cl.boss;
        if (b && !b.dead) {
          const tx = Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, cl.x + Math.cos(cl.ang) * cl.len));
          const ty = Math.max(-ARENA_HALF + 60, Math.min(ARENA_HALF - 60, cl.y + Math.sin(cl.ang) * cl.len));
          // Hit check along lane
          for (let s = 0; s <= 10; s++) {
            const px = cl.x + (tx - cl.x) * (s / 10);
            const py = cl.y + (ty - cl.y) * (s / 10);
            this.spawnParticle(px, py, '#FF4D4D', 1.4);
            if (Math.hypot(this.hero.x - px, this.hero.y - py) < 34) {
              this.hurtHero(Math.round(b.dmg * 1.15));
            }
          }
          b.x = tx; b.y = ty;
          sound.boom();
          this.shake = 7;
        }
        this.chargeLanes.splice(i, 1);
      }
    }
  }

  findNearestEnemy(maxRange = 420) {
    let best = null; let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  rollHeroDamage(mult = 1) {
    const vampLv = this.perks.vampirism || 0;
    const echoLv = this.perks.crystal_echo || 0;
    const midasLv = this.perks.midas_touch || 0;
    const basaltLv = this.perks.basalt_armor || 0;
    const isCrit = Math.random() * 100 < (this.stats.crit + vampLv * 6 + echoLv * 5);
    let bonus = 1;
    if (midasLv > 0) bonus += Math.min(0.6, Math.floor(this.combo / 10) * 0.01 * midasLv);
    if (basaltLv > 0 && this.hero.maxHp > 0) bonus += (1 - this.hero.hp / this.hero.maxHp) * 0.12 * basaltLv;
    const critMult = this.stats.critMult + echoLv * 0.15;
    const base = this.stats.dmg * mult * bonus * (isCrit ? critMult : 1);
    return { dmg: Math.max(1, Math.round(base)), isCrit };
  }

  damageEnemy(e, dmg, isCrit, kx = 0, ky = 0) {
    if (e.dead) return;
    const soulLv = this.perks.soul_harvest || 0;
    if (soulLv > 0 && e.hp / Math.max(1, e.maxHp) < 0.30) {
      dmg = Math.round(dmg * (e.bossKind ? 1.15 : 1.35));
    }
    e.hp -= dmg;
    e.hitFlash = 0.09;
    e.knockX += kx * (e.kbResist || 1);
    e.knockY += ky * (e.kbResist || 1);
    this.spawnFloater(e.x + (Math.random() - 0.5) * 16, e.y - e.size * 0.45, String(dmg), isCrit ? '#FFE14D' : '#FFFFFF', isCrit);

    const totalLifesteal = this.stats.lifesteal + (this.perks.vampirism || 0) * 4 + soulLv * 3;
    if (totalLifesteal > 0 && this.hero.hp < this.hero.maxHp) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.max(1, Math.round(dmg * (totalLifesteal / 100))));
    }

    // Trigger Phase 2 earlier on Bosses (below 60% HP!)
    if (e.bossKind && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.6) {
      e.enraged = true;
      e.speed *= 1.28;
      sound.bossHorn();
      this.shake = 9;
      this.showBanner(`🔥 ФАЗА 2: ${e.name} В ЯРОСТИ!`, 2.6);
      const progress = Math.min(1, this.elapsed / this.stage.duration);
      for (let i = 0; i < 6; i++) this.spawnMob(progress);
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
    this.runStats.kills += 1;

    this.combo += 1;
    this.maxComboRun = Math.max(this.maxComboRun, this.combo);
    this.comboTimer = 2.6;
    if (this.furyTimer <= 0) {
      const soulFury = 1 + (this.perks.soul_harvest || 0) * 0.25;
      this.fury = Math.min(100, this.fury + (e.bossKind ? 28 : e.eliteAffix ? 16 : 3.2) * soulFury);
      if (this.fury >= 100) {
        this.furyTimer = 5.5;
        sound.fury();
        this.showBanner('🔥 ЯРОСТЬ! ×1.8 АТАКА!', 2.2);
      }
    }

    sound.blockBreak();
    const pCount = e.bossKind ? 28 : e.eliteAffix ? 18 : 9;
    for (let i = 0; i < pCount; i++) {
      this.spawnParticle(e.x, e.y, e.eliteAffix ? e.eliteAffix.color : e.type === 'slime' ? '#4ADE4D' : e.bossKind ? '#FFD43B' : '#CBD5E1', e.bossKind ? 2.2 : 1.15);
    }

    this.drops.push({ kind: 'xp', x: e.x, y: e.y, val: e.xp, life: 32 });

    const emMult = this.stats.emeraldMult * (this.furyTimer > 0 ? 1.5 : 1) * (1 + (this.perks.midas_touch || 0) * 0.15);
    if (e.bossKind || e.eliteAffix || Math.random() < 0.36) {
      this.drops.push({
        kind: 'emerald',
        x: e.x + (Math.random() - 0.5) * 18, y: e.y + (Math.random() - 0.5) * 18,
        val: Math.max(1, Math.round(e.em * emMult)), life: 36,
      });
    }

    if (e.bossKind || e.eliteAffix || Math.random() < 0.2) {
      const oreAmt = Math.max(1, Math.round((e.bossKind === 'boss' ? 24 : e.bossKind ? 12 : e.eliteAffix ? 8 : 2) * this.stats.oreBonus * this.stage.rewardScale * this.diff.rewardMult));
      this.drops.push({ kind: 'ore', x: e.x + (Math.random() - 0.5) * 18, y: e.y + (Math.random() - 0.5) * 18, val: oreAmt, life: 36 });
    }

    if (e.eliteAffix) {
      this.drops.push({ kind: 'elite_crate', x: e.x, y: e.y, val: 1, life: 60 });
      this.spawnFloater(e.x, e.y - 26, 'ЭЛИТНЫЙ СУНДУК!', '#FFE14D', true);
    } else if (Math.random() < 0.022) {
      this.drops.push({ kind: 'apple', x: e.x, y: e.y, val: 28, life: 28 });
    }

    if (e.bossKind === 'mb1' || e.bossKind === 'mb2') {
      this.hitStop = 0.06; this.shake = 8;
      this.runStats.miniBosses += 1;
      if (e.bossKind === 'mb1') this.miniBoss1Defeated = true;
      if (e.bossKind === 'mb2') this.miniBoss2Defeated = true;
      this.activeBoss = null; this.activeBossKind = null;
      const cid = e.caseDrop || 'wood';
      this.drops.push({ kind: `case_${cid}`, caseId: cid, x: e.x, y: e.y, val: 1, life: 90 });
      this.showBanner('Выпал кейс! Дальше!', 2.6);
      sound.legendary();
    } else if (e.bossKind === 'boss') {
      this.hitStop = 0.09;
      const cid = e.caseDrop || 'iron';
      this.loot.droppedCases[cid] = (this.loot.droppedCases[cid] || 0) + 1;
      if (this.diff.id === 'heroic' && Math.random() < 0.4) {
        const idx = getStageIndex(this.stage.id);
        const bonusCid = idx >= 6 ? 'mythic' : idx >= 2 ? 'diamond' : 'iron';
        this.loot.droppedCases[bonusCid] = (this.loot.droppedCases[bonusCid] || 0) + 1;
      }
      sound.victory();
      this.finishRun(true);
    }
  }

  updateWeapons(dt) {
    const hasteMult = (1 + (this.perks.haste || 0) * 0.14) * (this.furyTimer > 0 ? 1.8 : 1);

    // 1. Sword (Lv 6 = Клинок Края: 360° crimson/violet double slash + wave!)
    this.timers.sword -= dt;
    if (this.timers.sword <= 0) {
      const swordLv = this.perks.sword || 1;
      const isEvo = swordLv >= 6;
      const target = this.findNearestEnemy(isEvo ? 185 : 138 + swordLv * 14);
      if (target) {
        const angle = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
        const reach = isEvo ? 128 : 78 + swordLv * 12;
        const halfArc = isEvo ? Math.PI : 0.9 + swordLv * 0.08;
        this.slashes.push({
          x: this.hero.x, y: this.hero.y, angle, reach, arc: halfArc,
          life: 0.2, maxLife: 0.2, color: isEvo ? '#E879F9' : RARITIES[this.weaponTier].color,
        });
        if (isEvo) {
          this.projectiles.push({
            x: this.hero.x, y: this.hero.y, vx: Math.cos(angle) * 340, vy: Math.sin(angle) * 340,
            angle, dmgMult: 1.5, life: 0.8, pierce: 5, color: '#E879F9', big: true,
          });
        }
        sound.swing();

        const mult = isEvo ? 2.5 : 1 + (swordLv - 1) * 0.25;
        let hitAny = false;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dx = e.x - this.hero.x; const dy = e.y - this.hero.y;
          const d = Math.hypot(dx, dy);
          if (d <= reach + e.size * 0.45) {
            let da = Math.atan2(dy, dx) - angle;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            if (isEvo || Math.abs(da) <= halfArc || d < 36) {
              const { dmg, isCrit } = this.rollHeroDamage(mult);
              this.damageEnemy(e, dmg, isCrit, Math.cos(angle) * 75, Math.sin(angle) * 75);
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

    // 2. Bow (Lv 6 = Штормовой Арбалет: piercing bolts!)
    const bowLv = this.perks.bow || 0;
    if (bowLv > 0) {
      const isEvo = bowLv >= 6;
      this.timers.bow -= dt;
      if (this.timers.bow <= 0) {
        const target = this.findNearestEnemy(420);
        if (target) {
          const baseAngle = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
          const count = isEvo ? 5 : Math.min(4, 1 + Math.floor(bowLv / 2));
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * (isEvo ? 0.14 : 0.18);
            const a = baseAngle + spread;
            this.projectiles.push({
              x: this.hero.x, y: this.hero.y,
              vx: Math.cos(a) * (isEvo ? 480 : 420), vy: Math.sin(a) * (isEvo ? 480 : 420),
              angle: a, dmgMult: isEvo ? 1.55 : 0.78 + bowLv * 0.18, life: 1.35,
              pierce: isEvo ? 3 : 0, color: isEvo ? '#FFE14D' : '#38E8FF',
            });
          }
          sound.bow();
        }
        this.timers.bow = (isEvo ? 0.36 : Math.max(0.4, 0.98 - bowLv * 0.1)) / (this.furyTimer > 0 ? 1.4 : 1);
      }
    }

    // 3. Pickaxes (Lv 6 = Незеритовый Вихрь: 6 pickaxes destroying enemy projectiles!)
    const pickLv = this.perks.pickaxes || 0;
    if (pickLv > 0) {
      const isEvo = pickLv >= 6;
      this.pickaxeAngle += dt * (isEvo ? 4.2 : 2.8 + pickLv * 0.35);
      const count = isEvo ? 6 : Math.min(5, 1 + Math.floor((pickLv + 1) / 2));
      const radius = isEvo ? 82 : 66 + pickLv * 6;
      for (let i = 0; i < count; i++) {
        const a = this.pickaxeAngle + (i * Math.PI * 2) / count;
        const px = this.hero.x + Math.cos(a) * radius;
        const py = this.hero.y + Math.sin(a) * radius;
        if (isEvo) {
          for (let j = this.enemyProjectiles.length - 1; j >= 0; j--) {
            if (Math.hypot(this.enemyProjectiles[j].x - px, this.enemyProjectiles[j].y - py) < 22) {
              this.enemyProjectiles.splice(j, 1);
            }
          }
        }
        for (const e of this.enemies) {
          if (e.dead || (e.pickCd && e.pickCd > 0)) continue;
          if (Math.hypot(e.x - px, e.y - py) < e.size * 0.5 + 16) {
            const { dmg, isCrit } = this.rollHeroDamage(isEvo ? 1.4 : 0.65 + pickLv * 0.14);
            this.damageEnemy(e, dmg, isCrit, Math.cos(a) * 75, Math.sin(a) * 75);
            e.pickCd = isEvo ? 0.25 : 0.38;
          }
        }
      }
    }

    // 4. Lightning (Lv 6 = Гнев Зевса: chain bounces + stun!)
    const lightLv = this.perks.lightning || 0;
    if (lightLv > 0) {
      const isEvo = lightLv >= 6;
      this.timers.lightning -= dt;
      if (this.timers.lightning <= 0) {
        const alive = this.enemies.filter((e) => !e.dead);
        const strikes = isEvo ? Math.min(alive.length, 4) : Math.min(alive.length, 1 + Math.floor(lightLv / 2));
        for (let i = 0; i < strikes; i++) {
          const e = alive[Math.floor(Math.random() * alive.length)];
          if (!e) continue;
          this.lightnings.push({ x: e.x, y: e.y, life: 0.26, maxLife: 0.26, color: isEvo ? '#38E8FF' : '#FFE44D' });
          const { dmg, isCrit } = this.rollHeroDamage(isEvo ? 2.4 : 1.4 + lightLv * 0.3);
          this.damageEnemy(e, dmg, isCrit);
          if (isEvo) e.stunTimer = Math.max(e.stunTimer || 0, 0.45);
          this.shake = Math.max(this.shake, 3);
        }
        if (strikes > 0) sound.crit();
        this.timers.lightning = isEvo ? 0.95 : Math.max(1.1, 2.5 - lightLv * 0.25);
      }
    }

    // 5. Fire Ring (Lv 6 = Инферно: double nova!)
    const fireLv = this.perks.fire || 0;
    if (fireLv > 0) {
      const isEvo = fireLv >= 6;
      this.timers.fire -= dt;
      if (this.timers.fire <= 0) {
        const rad = isEvo ? 185 : 96 + fireLv * 18;
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: rad, life: 0.38, maxLife: 0.38, color: isEvo ? '#FF4D4D' : '#FF7B1C' });
        if (isEvo) this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: rad * 0.65, life: 0.32, maxLife: 0.32, color: '#FFE14D' });
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= rad + e.size * 0.4) {
            const { dmg, isCrit } = this.rollHeroDamage(isEvo ? 2.15 : 1.0 + fireLv * 0.25);
            this.damageEnemy(e, dmg, isCrit);
          }
        }
        this.timers.fire = isEvo ? 1.2 : Math.max(1.4, 2.8 - fireLv * 0.24);
      }
    }
  }

  updateAbilities(dt) {
    // A. Energy Shield regeneration
    const shieldLv = this.perks.shield || 0;
    if (shieldLv > 0) {
      const maxCharges = shieldLv >= 6 ? 2 : 1;
      const regenTime = shieldLv >= 6 ? 6.5 : Math.max(5.5, 11.5 - shieldLv * 1.1);
      if (this.shieldCharges < maxCharges) {
        this.shieldRegenCd += dt;
        if (this.shieldRegenCd >= regenTime) {
          this.shieldCharges += 1;
          this.shieldRegenCd = 0;
          this.spawnFloater(this.hero.x, this.hero.y - 28, 'ЩИТ ГОТОВ!', '#38BDF8', false);
        }
      }
    }

    // B. Fiery Comets (Tier 2, Lv 3+)
    const cometLv = this.perks.comet || 0;
    if (cometLv > 0) {
      const isEvo = cometLv >= 6;
      this.timers.comet -= dt;
      if (this.timers.comet <= 0) {
        const count = isEvo ? 4 : 1 + Math.floor((cometLv - 1) / 2);
        const alive = this.enemies.filter((e) => !e.dead);
        for (let i = 0; i < count; i++) {
          const target = alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
          const tx = target ? target.x + (Math.random() - 0.5) * 40 : this.hero.x + (Math.random() - 0.5) * 200;
          const ty = target ? target.y + (Math.random() - 0.5) * 40 : this.hero.y + (Math.random() - 0.5) * 200;
          this.comets.push({
            tx, ty, x: tx + 160, y: ty - 280, timer: 0.48 + i * 0.12, maxTimer: 0.48 + i * 0.12,
            radius: isEvo ? 96 : 64 + cometLv * 5,
            dmgMult: isEvo ? 2.6 : 1.6 + cometLv * 0.3,
          });
        }
        this.timers.comet = isEvo ? 2.2 : Math.max(2.6, 4.4 - cometLv * 0.32);
      }
    }

    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i];
      c.timer -= dt;
      const p = Math.max(0, 1 - c.timer / c.maxTimer);
      c.x = c.tx + (1 - p) * 160;
      c.y = c.ty - (1 - p) * 280;
      if (c.timer <= 0) {
        sound.cometImpact();
        this.shake = Math.max(this.shake, 6);
        this.fireRings.push({ x: c.tx, y: c.ty, radius: c.radius, life: 0.36, maxLife: 0.36, color: '#FF6B1A' });
        for (let k = 0; k < 16; k++) this.spawnParticle(c.tx, c.ty, k % 2 ? '#FFE14D' : '#FF4D4D', 1.8);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - c.tx, e.y - c.ty) <= c.radius + e.size * 0.4) {
            const { dmg, isCrit } = this.rollHeroDamage(c.dmgMult);
            this.damageEnemy(e, dmg, isCrit);
          }
        }
        // Leave burning crater harming enemies
        this.friendlyHazards.push({ x: c.tx, y: c.ty, radius: c.radius * 0.72, life: 3.4, tickCd: 0.2, dmgMult: c.dmgMult * 0.25 });
        this.comets.splice(i, 1);
      }
    }

    // Friendly burning craters
    for (let i = this.friendlyHazards.length - 1; i >= 0; i--) {
      const fh = this.friendlyHazards[i];
      fh.life -= dt; fh.tickCd -= dt;
      if (fh.life <= 0) { this.friendlyHazards.splice(i, 1); continue; }
      if (fh.tickCd <= 0) {
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - fh.x, e.y - fh.y) <= fh.radius) {
            this.damageEnemy(e, Math.max(1, Math.round(this.stats.dmg * fh.dmgMult)), false);
            if (fh.status) this.applyStatus(e, fh.status, fh.x, fh.y);
          }
        }
        fh.tickCd = 0.5;
      }
    }

    // C. Summon Allies (Tier 2, Lv 3+)
    const sumLv = this.perks.summon || 0;
    if (sumLv > 0) {
      const isEvo = sumLv >= 6;
      const maxAllies = isEvo ? 5 : Math.min(4, 1 + Math.floor((sumLv + 1) / 2));
      this.timers.summon -= dt;
      if (this.timers.summon <= 0 && this.allies.length < maxAllies) {
        const a = Math.random() * Math.PI * 2;
        this.allies.push({
          x: this.hero.x + Math.cos(a) * 34, y: this.hero.y + Math.sin(a) * 34,
          life: isEvo ? 20 : 14, maxLife: isEvo ? 20 : 14, atkCd: 0.25,
          dmgMult: isEvo ? 1.5 : 0.7 + sumLv * 0.16, elite: isEvo,
        });
        sound.summon();
        this.timers.summon = isEvo ? 2.4 : Math.max(3.2, 5.8 - sumLv * 0.45);
      }
    }

    for (let i = this.allies.length - 1; i >= 0; i--) {
      const al = this.allies[i];
      al.life -= dt;
      if (al.life <= 0) { this.allies.splice(i, 1); continue; }
      if (al.atkCd > 0) al.atkCd -= dt;

      let best = null; let bestD = 360;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - al.x, e.y - al.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) {
        const dx = best.x - al.x; const dy = best.y - al.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 24) { al.x += (dx / d) * 165 * dt; al.y += (dy / d) * 165 * dt; }
        else if (al.atkCd <= 0) {
          if (al.elite) {
            this.fireRings.push({ x: al.x, y: al.y, radius: 52, life: 0.2, maxLife: 0.2, color: '#38BDF8' });
            for (const e of this.enemies) {
              if (!e.dead && Math.hypot(e.x - al.x, e.y - al.y) <= 56) {
                this.damageEnemy(e, Math.round(this.stats.dmg * al.dmgMult), false);
              }
            }
          } else {
            this.damageEnemy(best, Math.round(this.stats.dmg * al.dmgMult), false);
          }
          al.atkCd = al.elite ? 0.5 : 0.72;
        }
      } else {
        al.x += (this.hero.x - al.x) * dt * 2.4;
        al.y += (this.hero.y - al.y) * dt * 2.4;
      }
    }

    // D. Frost Nova (Tier 3, Lv 5+)
    const frostLv = this.perks.frost_nova || 0;
    if (frostLv > 0) {
      const isEvo = frostLv >= 6;
      this.timers.frost_nova -= dt;
      if (this.timers.frost_nova <= 0) {
        const rad = isEvo ? 210 : 125 + frostLv * 18;
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: rad, life: 0.42, maxLife: 0.42, color: '#7DD3FC' });
        sound.freeze();
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= rad + e.size * 0.4) {
            e.freezeTimer = Math.max(e.freezeTimer || 0, isEvo ? 2.4 : 1.5);
            this.damageEnemy(e, Math.round(this.stats.dmg * (isEvo ? 2.0 : 0.9 + frostLv * 0.22)), false);
          }
        }
        if (isEvo) {
          for (let s = 0; s < 10; s++) {
            const a = (s * Math.PI * 2) / 10;
            this.projectiles.push({
              x: this.hero.x, y: this.hero.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380,
              angle: a, dmgMult: 1.35, life: 0.85, pierce: 3, color: '#7DD3FC',
            });
          }
        }
        this.timers.frost_nova = isEvo ? 2.6 : Math.max(3.2, 5.2 - frostLv * 0.35);
      }
    }

    // E. TNT Barrage (Tier 3, Lv 5+)
    const tntLv = this.perks.tnt_barrage || 0;
    if (tntLv > 0) {
      const isEvo = tntLv >= 6;
      this.timers.tnt_barrage -= dt;
      if (this.timers.tnt_barrage <= 0) {
        const count = isEvo ? 3 : 1 + Math.floor((tntLv - 1) / 3);
        const target = this.findNearestEnemy(300);
        for (let i = 0; i < count; i++) {
          const tx = target ? target.x + (Math.random() - 0.5) * 70 : this.hero.x + (Math.random() - 0.5) * 140;
          const ty = target ? target.y + (Math.random() - 0.5) * 70 : this.hero.y + (Math.random() - 0.5) * 140;
          this.thrownTnts.push({
            sx: this.hero.x, sy: this.hero.y, tx, ty, x: this.hero.x, y: this.hero.y,
            timer: 0.72 + i * 0.14, maxTimer: 0.72 + i * 0.14,
            radius: isEvo ? 135 : 92 + tntLv * 8,
            dmgMult: isEvo ? 3.2 : 1.9 + tntLv * 0.35,
          });
        }
        this.timers.tnt_barrage = isEvo ? 2.4 : Math.max(2.9, 4.8 - tntLv * 0.32);
      }
    }

    for (let i = this.thrownTnts.length - 1; i >= 0; i--) {
      const tb = this.thrownTnts[i];
      tb.timer -= dt;
      const p = Math.max(0, 1 - tb.timer / tb.maxTimer);
      tb.x = tb.sx + (tb.tx - tb.sx) * p;
      tb.y = tb.sy + (tb.ty - tb.sy) * p - Math.sin(p * Math.PI) * 70;
      if (tb.timer <= 0) {
        sound.tnt(); this.shake = Math.max(this.shake, 7);
        this.fireRings.push({ x: tb.tx, y: tb.ty, radius: tb.radius, life: 0.35, maxLife: 0.35, color: '#FF5252' });
        for (let k = 0; k < 18; k++) this.spawnParticle(tb.tx, tb.ty, k % 2 ? '#FFE14D' : '#FF4D4D', 1.8);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - tb.tx, e.y - tb.ty) <= tb.radius + e.size * 0.4) {
            const { dmg, isCrit } = this.rollHeroDamage(tb.dmgMult);
            this.damageEnemy(e, dmg, isCrit);
          }
        }
        this.thrownTnts.splice(i, 1);
      }
    }

    this.updateDynamicAbilities(dt);
  }

  applyStatus(e, status, fx, fy) {
    if (e.dead || !status || status === 'None') return;
    if (status === 'Slow') e.slowTimer = Math.max(e.slowTimer || 0, 2.2);
    else if (status === 'Freeze') e.freezeTimer = Math.max(e.freezeTimer || 0, 1.5);
    else if (status === 'Stun') e.stunTimer = Math.max(e.stunTimer || 0, e.bossKind ? 0.35 : 0.75);
    else if (status === 'Burn') e.burnTimer = Math.max(e.burnTimer || 0, 3.0);
    else if (status === 'Poison') e.poisonTimer = Math.max(e.poisonTimer || 0, 3.6);
    else if (status === 'Push') {
      const dx = e.x - fx; const dy = e.y - fy; const d = Math.hypot(dx, dy) || 1;
      e.knockX += (dx / d) * 210 * (e.kbResist || 1);
      e.knockY += (dy / d) * 210 * (e.kbResist || 1);
    } else if (status === 'Pull') {
      const dx = fx - e.x; const dy = fy - e.y; const d = Math.hypot(dx, dy) || 1;
      const pull = Math.min(d, 42) * Math.max(0.25, e.kbResist || 1);
      e.x += (dx / d) * pull; e.y += (dy / d) * pull;
    }
  }

  fireCactusThorns() {
    const lv = this.perks.cactus_thorns || 0;
    if (lv <= 0) return;
    const cnt = 8 + lv * 2;
    for (let i = 0; i < cnt; i++) {
      const a = (i * Math.PI * 2) / cnt;
      this.projectiles.push({
        x: this.hero.x, y: this.hero.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
        angle: a, dmgMult: 0.95 + (lv - 1) * 0.24, life: 0.75, pierce: 1, color: '#4ADE80', status: 'Push',
      });
    }
    sound.bow();
  }

  updateDynamicAbilities(dt) {
    const cdrMult = Math.max(0.45, 1 - (this.perks.crystal_echo || 0) * 0.08);
    const furyRate = this.furyTimer > 0 ? 1.35 : 1;

    // Regen spores passive
    const regLv = this.perks.regen_spores || 0;
    if (regLv > 0 && this.hero.hp > 0 && this.hero.hp < this.hero.maxHp) {
      this.regenAcc += dt;
      if (this.regenAcc >= 1.0) {
        this.regenAcc -= 1.0;
        const heal = this.hero.maxHp * (0.015 + regLv * 0.006);
        this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
        this.spawnFloater(this.hero.x, this.hero.y - 24, `+${Math.ceil(heal)}`, '#4ADE80', false);
      }
    }

    for (const k of Object.keys(this.orbitHitCds)) {
      this.orbitHitCds[k] -= dt;
      if (this.orbitHitCds[k] <= 0) delete this.orbitHitCds[k];
    }

    for (const [id, lv] of Object.entries(this.perks)) {
      if (lv <= 0) continue;
      const perk = PERKS.find((p) => p.id === id);
      const spec = perk && perk.spec;
      if (!spec || spec.archetype === 'ReactiveProc' || spec.archetype === 'TacticalPassive') continue;

      const dmgMult = spec.baseDmg + (lv - 1) * spec.dmgStep;
      const cnt = spec.baseCount + (spec.countPer2Lv > 0 ? Math.floor((lv - 1) / 2) * spec.countPer2Lv : 0);

      if (spec.archetype === 'OrbitRing') {
        const rad = spec.range + lv * 4;
        const baseAng = this.t * 3.1 + id.length * 0.7;
        for (let i = 0; i < cnt; i++) {
          const a = baseAng + (i * Math.PI * 2) / cnt;
          const ox = this.hero.x + Math.cos(a) * rad;
          const oy = this.hero.y + Math.sin(a) * rad;
          if (lv >= 3 || id === 'crystal_orbs') {
            this.enemyProjectiles = this.enemyProjectiles.filter((ep) => Math.hypot(ep.x - ox, ep.y - oy) >= 22);
          }
          for (const e of this.enemies) {
            if (e.dead || Math.hypot(e.x - ox, e.y - oy) > e.size * 0.5 + 16) continue;
            const key = `${id}_${e.phase.toFixed(4)}`;
            if (this.orbitHitCds[key]) continue;
            const { dmg, isCrit } = this.rollHeroDamage(dmgMult);
            this.damageEnemy(e, dmg, isCrit, Math.cos(a) * 65, Math.sin(a) * 65);
            this.applyStatus(e, spec.status, this.hero.x, this.hero.y);
            this.orbitHitCds[key] = 0.36;
          }
        }
        continue;
      }

      let cd = (this.skillCds[id] !== undefined ? this.skillCds[id] : 0.25) - dt * furyRate;
      if (cd > 0) { this.skillCds[id] = cd; continue; }
      this.skillCds[id] = Math.max(0.32, (spec.baseCd - (lv - 1) * spec.cdStep) * cdrMult);

      if (spec.archetype === 'ProjectileVolley') {
        const tar = this.findNearestEnemy(spec.range);
        if (!tar) { this.skillCds[id] = 0.15; continue; }
        const baseAng = Math.atan2(tar.y - this.hero.y, tar.x - this.hero.x);
        for (let i = 0; i < cnt; i++) {
          const a = baseAng + (i - (cnt - 1) / 2) * 0.16;
          this.projectiles.push({
            x: this.hero.x, y: this.hero.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
            angle: a, dmgMult, life: 1.45, pierce: spec.pierce, color: spec.primary,
            big: spec.pierce >= 3, homing: id === 'shulker_bolts', status: spec.status,
          });
        }
        sound.bow();
      } else if (spec.archetype === 'BoomerangArc') {
        const tar = this.findNearestEnemy(spec.range + 120);
        const baseAng = tar ? Math.atan2(tar.y - this.hero.y, tar.x - this.hero.x) : Math.atan2(this.hero.facingY, this.hero.facingX);
        for (let i = 0; i < cnt; i++) {
          const a = baseAng + (i - (cnt - 1) / 2) * 0.36;
          this.boomerangs.push({
            x: this.hero.x, y: this.hero.y, dx: Math.cos(a), dy: Math.sin(a), speed: 370,
            timer: 0.58, returning: false, dmgMult, color: spec.primary, accent: spec.accent,
            status: spec.status, hits: new Set(),
          });
        }
        sound.swing();
      } else if (spec.archetype === 'SkyStrike') {
        const alive = this.enemies.filter((e) => !e.dead);
        if (!alive.length) { this.skillCds[id] = 0.2; continue; }
        const hits = Math.min(cnt, alive.length);
        for (let i = 0; i < hits; i++) {
          const tgt = alive[Math.floor(Math.random() * alive.length)];
          this.lightnings.push({ x: tgt.x, y: tgt.y, life: 0.32, color: spec.primary });
          this.fireRings.push({ x: tgt.x, y: tgt.y, radius: spec.range, life: 0.34, maxLife: 0.34, color: spec.accent });
          for (const e of this.enemies) {
            if (!e.dead && Math.hypot(e.x - tgt.x, e.y - tgt.y) <= spec.range + e.size * 0.4) {
              const { dmg, isCrit } = this.rollHeroDamage(dmgMult);
              this.damageEnemy(e, dmg, isCrit);
              this.applyStatus(e, spec.status, tgt.x, tgt.y);
            }
          }
          if (id === 'gold_anvil') {
            this.drops.push({ kind: 'emerald', x: tgt.x, y: tgt.y, val: Math.max(2, Math.round(4 * this.stage.rewardScale)), life: 32 });
          }
        }
        sound.boom();
      } else if (spec.archetype === 'PulseNova') {
        const rad = spec.range + lv * 10;
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: rad, life: 0.40, maxLife: 0.40, color: spec.primary });
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= rad + e.size * 0.4) {
            const { dmg, isCrit } = this.rollHeroDamage(dmgMult);
            this.damageEnemy(e, dmg, isCrit);
            this.applyStatus(e, spec.status, this.hero.x, this.hero.y);
          }
        }
        sound.freeze();
      } else if (spec.archetype === 'GroundZone') {
        const tar = this.findNearestEnemy(320);
        const px = tar ? tar.x : this.hero.x + this.hero.facingX * 80;
        const py = tar ? tar.y : this.hero.y + this.hero.facingY * 80;
        this.friendlyHazards.push({
          x: px, y: py, radius: spec.range + lv * 6, life: 3.8 + lv * 0.35, tickCd: 0.1,
          dmgMult, color: spec.primary, accent: spec.accent, status: spec.status,
        });
        this.fireRings.push({ x: px, y: py, radius: spec.range, life: 0.3, maxLife: 0.3, color: spec.accent });
      } else if (spec.archetype === 'ChainArc') {
        let cur = this.findNearestEnemy(spec.range + 80);
        if (!cur) { this.skillCds[id] = 0.2; continue; }
        const pts = [{ x: this.hero.x, y: this.hero.y }];
        const visited = new Set();
        for (let j = 0; j < cnt + 1 && cur; j++) {
          visited.add(cur);
          pts.push({ x: cur.x, y: cur.y });
          const { dmg, isCrit } = this.rollHeroDamage(dmgMult);
          this.damageEnemy(cur, dmg, isCrit);
          this.applyStatus(cur, spec.status, this.hero.x, this.hero.y);
          let next = null; let bd = spec.range;
          for (const e of this.enemies) {
            if (e.dead || visited.has(e)) continue;
            const d = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (d < bd) { bd = d; next = e; }
          }
          cur = next;
        }
        this.chains.push({ points: pts, life: 0.26, maxLife: 0.26, color: spec.primary });
        sound.crit();
      } else if (spec.archetype === 'TurretTotem') {
        const maxTurrets = 1 + Math.floor(lv / 3);
        if (this.turrets.filter((t) => t.skillId === id).length >= maxTurrets) continue;
        const a = Math.random() * Math.PI * 2;
        this.turrets.push({
          x: this.hero.x + Math.cos(a) * 46, y: this.hero.y + Math.sin(a) * 46,
          life: 13 + lv * 1.2, maxLife: 13 + lv * 1.2, fireCd: 0.4,
          range: spec.range, dmgMult, color: spec.primary, accent: spec.accent,
          status: spec.status, skillId: id,
        });
        sound.summon();
      } else if (spec.archetype === 'CompanionSummon') {
        const maxAl = Math.min(6, cnt + 1);
        if (this.allies.length >= maxAl + 3) continue;
        const a = Math.random() * Math.PI * 2;
        this.allies.push({
          x: this.hero.x + Math.cos(a) * 36, y: this.hero.y + Math.sin(a) * 36,
          life: 15 + lv * 1.5, maxLife: 15 + lv * 1.5, atkCd: 0.25,
          dmgMult, elite: lv >= 4, tint: spec.primary,
        });
        sound.summon();
      } else if (spec.archetype === 'BeamSweep') {
        const tar = this.findNearestEnemy(spec.range);
        const ang = tar ? Math.atan2(tar.y - this.hero.y, tar.x - this.hero.x) : Math.atan2(this.hero.facingY, this.hero.facingX);
        const sx = this.hero.x; const sy = this.hero.y;
        const ex = sx + Math.cos(ang) * spec.range; const ey = sy + Math.sin(ang) * spec.range;
        const width = 28 + lv * 4;
        this.beams.push({ sx, sy, ex, ey, life: 0.28, maxLife: 0.28, width, color: spec.primary, accent: spec.accent });
        const abx = ex - sx; const aby = ey - sy; const lenSq = Math.max(1, abx * abx + aby * aby);
        for (const e of this.enemies) {
          if (e.dead) continue;
          const t = Math.max(0, Math.min(1, ((e.x - sx) * abx + (e.y - sy) * aby) / lenSq));
          const cx = sx + abx * t; const cy = sy + aby * t;
          if (Math.hypot(e.x - cx, e.y - cy) <= width * 0.5 + e.size * 0.45) {
            const { dmg, isCrit } = this.rollHeroDamage(dmgMult);
            this.damageEnemy(e, dmg, isCrit, Math.cos(ang) * 90, Math.sin(ang) * 90);
            this.applyStatus(e, spec.status, sx, sy);
          }
        }
        sound.crit();
      }
    }

    // Update Boomerangs
    for (let i = this.boomerangs.length - 1; i >= 0; i--) {
      const bm = this.boomerangs[i];
      if (!bm.returning) {
        bm.timer -= dt;
        bm.x += bm.dx * bm.speed * dt;
        bm.y += bm.dy * bm.speed * dt;
        if (bm.timer <= 0) { bm.returning = true; bm.hits.clear(); }
      } else {
        const vx = this.hero.x - bm.x; const vy = this.hero.y - bm.y;
        const dist = Math.hypot(vx, vy) || 1;
        if (dist < 26) { this.boomerangs.splice(i, 1); continue; }
        bm.x += (vx / dist) * bm.speed * 1.18 * dt;
        bm.y += (vy / dist) * bm.speed * 1.18 * dt;
      }
      for (const e of this.enemies) {
        if (e.dead || bm.hits.has(e)) continue;
        if (Math.hypot(e.x - bm.x, e.y - bm.y) <= e.size * 0.5 + 16) {
          bm.hits.add(e);
          const { dmg, isCrit } = this.rollHeroDamage(bm.dmgMult);
          this.damageEnemy(e, dmg, isCrit, bm.dx * 85, bm.dy * 85);
          this.applyStatus(e, bm.status, bm.x, bm.y);
        }
      }
    }

    // Update Turrets
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const tr = this.turrets[i];
      tr.life -= dt;
      if (tr.life <= 0) { this.turrets.splice(i, 1); continue; }
      tr.fireCd -= dt;
      if (tr.fireCd <= 0) {
        let best = null; let bd = tr.range;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - tr.x, e.y - tr.y);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const a = Math.atan2(best.y - tr.y, best.x - tr.x);
          this.projectiles.push({
            x: tr.x, y: tr.y, vx: Math.cos(a) * 390, vy: Math.sin(a) * 390,
            angle: a, dmgMult: tr.dmgMult, life: 1.2,
            pierce: tr.skillId === 'echo_turret' || tr.skillId === 'end_crystal' ? 2 : 1,
            color: tr.accent, status: tr.status,
          });
          tr.fireCd = 0.85;
        } else tr.fireCd = 0.25;
      }
    }

    // Decay beams & chains
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.chains.length - 1; i >= 0; i--) {
      this.chains[i].life -= dt;
      if (this.chains[i].life <= 0) this.chains.splice(i, 1);
    }
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) { this.enemies.splice(i, 1); continue; }
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.pickCd > 0) e.pickCd -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.burnTimer > 0 || e.poisonTimer > 0) {
        if (e.burnTimer > 0) e.burnTimer -= dt;
        if (e.poisonTimer > 0) e.poisonTimer -= dt;
        e.dotTickCd = (e.dotTickCd || 0) - dt;
        if (e.dotTickCd <= 0) {
          e.dotTickCd = 0.5;
          this.damageEnemy(e, Math.max(1, Math.round(this.stats.dmg * 0.28)), false);
          if (e.dead) { this.enemies.splice(i, 1); continue; }
        }
      }
      if (e.stunTimer > 0) { e.stunTimer -= dt; continue; }
      if (e.freezeTimer > 0) { e.freezeTimer -= dt; continue; }
      e.phase += dt * 7;

      const dx = this.hero.x - e.x;
      const dy = this.hero.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      // Elite fire trail
      if (e.eliteAffix && e.eliteAffix.id === 'fire') {
        e.trailCd -= dt;
        if (e.trailCd <= 0) {
          this.hazards.push({ x: e.x, y: e.y, radius: 26, life: 3.0, tickCd: 0.4, dmg: Math.round(e.dmg * 0.6), color: 'rgba(255, 107, 26, 0.42)' });
          e.trailCd = 0.85;
        }
      }

      // Enderman teleport near hero
      if (e.type === 'enderman') {
        e.tpCd -= dt;
        if (e.tpCd <= 0 && dist > 90) {
          const a = Math.random() * Math.PI * 2;
          for (let k = 0; k < 10; k++) this.spawnParticle(e.x, e.y, '#E879F9', 1.3);
          e.x = Math.max(-ARENA_HALF + 40, Math.min(ARENA_HALF - 40, this.hero.x + Math.cos(a) * 95));
          e.y = Math.max(-ARENA_HALF + 40, Math.min(ARENA_HALF - 40, this.hero.y + Math.sin(a) * 95));
          for (let k = 0; k < 10; k++) this.spawnParticle(e.x, e.y, '#E879F9', 1.3);
          sound.teleport();
          e.tpCd = 3.8 + Math.random();
        }
      }

      // Witch flask hazard puddle
      if (e.witch) {
        e.flaskCd -= dt;
        if (e.flaskCd <= 0 && dist < 300) {
          this.hazards.push({
            x: this.hero.x + (Math.random() - 0.5) * 32,
            y: this.hero.y + (Math.random() - 0.5) * 32,
            radius: 44, life: 4.5, tickCd: 0.45, dmg: Math.round(e.dmg * 0.72),
            color: 'rgba(74, 222, 128, 0.42)',
          });
          e.flaskCd = 4.2;
        }
      }

      // Creeper fuse
      if (e.creeper && dist < 60 && e.fuse < 0) e.fuse = 0.75;
      if (e.creeper && e.fuse >= 0) {
        e.fuse -= dt;
        if (e.fuse <= 0) {
          sound.boom(); this.shake = Math.max(this.shake, 7);
          for (let p = 0; p < 16; p++) this.spawnParticle(e.x, e.y, p % 2 ? '#FFE14D' : '#FF5722', 1.8);
          if (dist < 92) this.hurtHero(e.dmg);
          e.dead = true; this.enemies.splice(i, 1);
          continue;
        }
      } else {
        const stopDist = (e.ranged || e.witch) ? 175 : 18;
        if (dist > stopDist) {
          const sp = e.speed * (e.slowTimer > 0 ? 0.55 : 1);
          e.x += (dx / dist) * sp * dt;
          e.y += (dy / dist) * sp * dt;
        }
      }

      e.x += e.knockX * dt; e.y += e.knockY * dt;
      e.knockX *= Math.pow(0.05, dt); e.knockY *= Math.pow(0.05, dt);

      // Telegraphed ranged shot
      if (e.ranged) {
        if (e.aimTimer >= 0) {
          e.aimTimer -= dt;
          if (e.aimTimer <= 0) {
            const pCol = e.type === 'frost_skeleton' ? '#38BDF8'
              : (e.type === 'guardian' || e.type === 'elder_guardian') ? '#22D3EE'
              : e.type === 'drowned' ? '#2DD4BF'
              : (e.type === 'evoker' || e.type === 'arch_evoker') ? '#A855F7'
              : e.type === 'shulker' ? '#E879F9'
              : e.type === 'blaze' ? '#FF8F00' : '#E2E8F0';
            this.enemyProjectiles.push({
              x: e.x, y: e.y,
              vx: Math.cos(e.aimAng) * 235, vy: Math.sin(e.aimAng) * 235,
              dmg: Math.round(e.dmg * 0.85), life: 2.5,
              color: pCol,
            });
            e.shootCd = 2.4;
          }
        } else {
          e.shootCd -= dt;
          if (e.shootCd <= 0 && dist < 350) {
            e.aimTimer = 0.45;
            e.aimAng = Math.atan2(dy, dx);
          }
        }
      }

      // 2-Phase Boss attacks
      if (e.bossKind) {
        const cdScale = e.enraged ? 0.72 : 1.0;
        e.slamCd -= dt;
        if (e.slamCd <= 0 && dist < 320) {
          this.telegraphs.push({
            x: this.hero.x, y: this.hero.y,
            radius: e.bossKind === 'boss' ? 80 : 60,
            timer: 0.88, maxTimer: 0.88,
            dmg: Math.round(e.dmg * 1.15),
          });
          e.slamCd = (e.bossKind === 'boss' ? 3.4 : 4.4) * cdScale;
        }
        if (e.bossKind === 'boss' || e.bossKind === 'mb1' || e.bossKind === 'mb2' || e.enraged) {
          e.burstCd -= dt;
          if (e.burstCd <= 0) {
            const cnt = e.bossKind === 'boss' ? (e.enraged ? 14 : 10) : 6;
            for (let b = 0; b < cnt; b++) {
              const a = (b * Math.PI * 2) / cnt + this.t * 0.4;
              this.enemyProjectiles.push({
                x: e.x, y: e.y,
                vx: Math.cos(a) * 165, vy: Math.sin(a) * 165,
                dmg: Math.round(e.dmg * 0.72), life: 3.0,
                color: e.type === 'ice_lord' ? '#38BDF8' : '#FF5722',
              });
            }
            e.burstCd = (e.bossKind === 'boss' ? 3.2 : 4.4) * cdScale;
          }
        }
        if (e.enraged) {
          e.chargeCd -= dt;
          if (e.chargeCd <= 0) {
            this.chargeLanes.push({
              boss: e, x: e.x, y: e.y, ang: Math.atan2(dy, dx), len: 240, timer: 0.72, maxTimer: 0.72,
            });
            e.chargeCd = 4.6;
          }
        }
      }

      if (!e.creeper && dist < e.size * 0.4 + 13) {
        if (e.eliteAffix && e.eliteAffix.id === 'frost') this.hero.slowTimer = 1.6;
        this.hurtHero(e.dmg);
      }
    }
  }

  hurtHero(rawDmg) {
    if (this.hero.invuln > 0 || this.godMode) return;
    const agilLv = this.perks.wild_agility || 0;
    if (agilLv > 0 && Math.random() * 100 < agilLv * 5) {
      this.hero.invuln = 0.25;
      this.spawnFloater(this.hero.x, this.hero.y - 26, 'УВОРОТ!', '#A3E635', true);
      return;
    }
    // Energy Shield intercepts incoming hit!
    if (this.shieldCharges > 0) {
      this.shieldCharges -= 1;
      this.shieldRegenCd = 0;
      this.hero.invuln = 0.55;
      sound.shieldBreak();
      const blastRad = (this.perks.shield || 1) >= 6 ? 150 : 95;
      this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: blastRad, life: 0.3, maxLife: 0.3, color: '#38BDF8' });
      this.spawnFloater(this.hero.x, this.hero.y - 28, 'БЛОК!', '#38BDF8', true);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= blastRad) {
          const ang = Math.atan2(e.y - this.hero.y, e.x - this.hero.x);
          this.damageEnemy(e, Math.round(this.stats.dmg * ((this.perks.shield || 1) >= 6 ? 2.2 : 1.0)), false, Math.cos(ang) * 180, Math.sin(ang) * 180);
        }
      }
      return;
    }

    const extraArmor = (this.perks.cactus_thorns || 0) * 3 + (this.perks.totem_ward || 0) * 4 + (this.perks.basalt_armor || 0) * 5;
    const reduced = Math.max(2, Math.round(rawDmg - (this.stats.armor + extraArmor) * 0.5));
    this.hero.hp -= reduced;
    this.hero.invuln = 0.34;
    this.hero.hitFlash = 0.16;
    this.shake = Math.max(this.shake, 5);
    sound.hurt();
    this.fireCactusThorns();
    this.spawnFloater(this.hero.x, this.hero.y - 24, `-${reduced}`, '#FF6B6B', true);
    if (this.hero.hp <= 0) {
      if (!this.totemUsed && (this.perks.totem_ward || 0) > 0) {
        this.totemUsed = true;
        this.hero.hp = Math.round(this.hero.maxHp * 0.55);
        this.hero.invuln = 2.5;
        this.shake = 9;
        sound.legendary();
        this.fireRings.push({ x: this.hero.x, y: this.hero.y, radius: 190, life: 0.5, maxLife: 0.5, color: '#FFD43B' });
        this.showBanner('✨ ТОТЕМ БЕССМЕРТИЯ СПАС ТЕБЯ!', 2.6);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= 190) {
            this.applyStatus(e, 'Push', this.hero.x, this.hero.y);
          }
        }
        return;
      }
      this.hero.hp = 0;
      this.finishRun(false, false);
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.homing) {
        let best = null; let bd = 280;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const spd = Math.hypot(p.vx, p.vy) || 430;
          const dx = best.x - p.x; const dy = best.y - p.y; const dl = Math.hypot(dx, dy) || 1;
          const lerp = Math.min(1, dt * 6);
          p.vx += ((dx / dl) * spd - p.vx) * lerp;
          p.vy += ((dy / dl) * spd - p.vy) * lerp;
          p.angle = Math.atan2(p.vy, p.vx);
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }
      for (const e of this.enemies) {
        if (e.dead || (p.hitSet && p.hitSet.has(e))) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.size * 0.48 + (p.big ? 16 : 8)) {
          const { dmg, isCrit } = this.rollHeroDamage(p.dmgMult);
          this.damageEnemy(e, dmg, isCrit, p.vx * 0.12, p.vy * 0.12);
          if (p.status) this.applyStatus(e, p.status, p.x, p.y);
          if (p.pierce && p.pierce > 0) {
            p.pierce -= 1;
            if (!p.hitSet) p.hitSet = new Set();
            p.hitSet.add(e);
          } else {
            this.projectiles.splice(i, 1);
            break;
          }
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
        sound.boom(); this.shake = Math.max(this.shake, 6);
        for (let k = 0; k < 14; k++) this.spawnParticle(tg.x, tg.y, '#FF5722', 1.7);
        if (Math.hypot(this.hero.x - tg.x, this.hero.y - tg.y) <= tg.radius) this.hurtHero(tg.dmg);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  updateDrops(dt) {
    const magnetRad = this.globalMagnetTimer > 0 ? 2400 : this.stats.magnet + (this.perks.magnet || 0) * 50;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) { this.drops.splice(i, 1); continue; }
      const dx = this.hero.x - d.x; const dy = this.hero.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < magnetRad) {
        const pull = (this.globalMagnetTimer > 0 ? 520 : 300) * (1 + Math.max(0, magnetRad - dist) / Math.max(1, magnetRad));
        d.x += (dx / dist) * pull * dt; d.y += (dy / dist) * pull * dt;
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
          this.loot.emeralds += d.val; sound.emerald();
        } else if (d.kind === 'ore') {
          this.loot.ore += d.val; sound.click();
        } else if (d.kind === 'apple') {
          this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + d.val);
          this.spawnFloater(this.hero.x, this.hero.y - 20, `+${d.val} ОЗ`, '#7CFF9B', false);
          sound.emerald();
        } else if (d.kind === 'elite_crate') {
          sound.evolution();
          this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.25));
          this.loot.emeralds += Math.round(22 * this.stage.rewardScale * this.diff.rewardMult);
          this.loot.ore += Math.round(8 * this.stage.rewardScale * this.diff.rewardMult);
          const choices = this.getPerkChoices();
          if (choices.length) {
            this.applyPerk(choices[0].id);
            this.showBanner(`Джекпот! +${choices[0].name}`, 2.5);
          }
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
      this.afterimages[i].life -= dt; if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt; if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt; if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.fireRings.length - 1; i >= 0; i--) {
      this.fireRings[i].life -= dt; if (this.fireRings[i].life <= 0) this.fireRings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]; f.life -= dt; f.y -= 38 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }

  spawnParticle(x, y, color, mult = 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (35 + Math.random() * 88) * mult;
    this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 4 + Math.random() * 4, color, life: 0.34 + Math.random() * 0.2 });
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
    const bonusEm = victory ? Math.round(65 * this.stage.rewardScale * this.stats.emeraldMult * this.diff.rewardMult) : 0;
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

    this.store.addBattleStats({
      kills: this.runStats.kills,
      miniBosses: this.runStats.miniBosses,
      dashesUsed: this.runStats.dashesUsed,
      maxCombo: this.maxComboRun,
      victory,
    });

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

    // 32x32 Biome tiles
    const tileSize = 64;
    const tiles = SPRITES.tiles[this.stage.biome] || SPRITES.tiles.meadow;
    const startX = Math.floor(camX / tileSize) * tileSize;
    const startY = Math.floor(camY / tileSize) * tileSize;
    for (let y = startY; y < camY + this.h + tileSize; y += tileSize) {
      for (let x = startX; x < camX + this.w + tileSize; x += tileSize) {
        if (Math.abs(x) > ARENA_HALF || Math.abs(y) > ARENA_HALF) ctx.drawImage(SPRITES.water0, x, y, tileSize, tileSize);
        else ctx.drawImage(tiles[Math.abs(((x * 19) ^ (y * 37)) >> 6) % tiles.length], x, y, tileSize, tileSize);
      }
    }

    ctx.strokeStyle = '#5E3818'; ctx.lineWidth = 10;
    ctx.strokeRect(-ARENA_HALF, -ARENA_HALF, ARENA_HALF * 2, ARENA_HALF * 2);

    // Hazard puddles (Witch / Elite Fire) + friendly comet craters
    for (const h of this.hazards) {
      ctx.fillStyle = h.color;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
    }
    for (const fh of this.friendlyHazards) {
      ctx.fillStyle = fh.color || 'rgba(255, 115, 25, 0.36)';
      ctx.globalAlpha = fh.color ? 0.36 : 1;
      ctx.beginPath(); ctx.arc(fh.x, fh.y, fh.radius, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = fh.accent || 'rgba(255, 225, 77, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Boss dash charge lanes
    for (const cl of this.chargeLanes) {
      ctx.save();
      ctx.translate(cl.x, cl.y); ctx.rotate(cl.ang);
      ctx.fillStyle = 'rgba(255, 59, 48, 0.28)';
      ctx.fillRect(0, -24, cl.len, 48);
      ctx.strokeStyle = '#FF3B30'; ctx.lineWidth = 3;
      ctx.strokeRect(0, -24, cl.len, 48);
      ctx.restore();
    }

    // Telegraphs
    for (const tg of this.telegraphs) {
      const p = 1 - tg.timer / tg.maxTimer;
      ctx.fillStyle = 'rgba(255, 65, 54, 0.25)';
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FF3B30'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius * p, 0, Math.PI * 2); ctx.stroke();
    }

    // Rings
    for (const fr of this.fireRings) {
      const a = fr.life / fr.maxLife;
      ctx.strokeStyle = fr.color || '#FF7B1C'; ctx.globalAlpha = a; ctx.lineWidth = 10 * a;
      ctx.beginPath(); ctx.arc(fr.x, fr.y, fr.radius * (1 - a * 0.22), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Events
    for (const ev of this.events) {
      const bob = Math.sin(this.t * 5 + ev.x) * 3;
      const spr = SPRITES[ev.kind] || SPRITES.tnt;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(ev.x, ev.y + bob, 24, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(spr, ev.x - 19, ev.y - 19 + bob, 38, 38);
      if (ev.fuse >= 0 && Math.floor(ev.fuse * 14) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillRect(ev.x - 19, ev.y - 19 + bob, 38, 38);
      }
    }

    // Drops
    for (const d of this.drops) {
      const bob = Math.sin(this.t * 5 + d.x) * 2.5;
      const sprite = SPRITES[d.kind] || SPRITES.emerald;
      const sz = d.kind.startsWith('case_') || d.kind === 'elite_crate' ? 34 : d.kind === 'xp' ? 18 : 24;
      ctx.drawImage(sprite, d.x - sz / 2, d.y - sz / 2 + bob, sz, sz);
    }

    // Props
    const treeSprite = SPRITES.trees[this.stage.biome] || SPRITES.trees.meadow;
    for (const pr of this.props) {
      if (Math.abs(pr.x - this.hero.x) > this.w * 0.72 || Math.abs(pr.y - this.hero.y) > this.h * 0.72) continue;
      if (pr.kind === 'tree') ctx.drawImage(treeSprite, pr.x - 26, pr.y - 42, 52, 62);
      else ctx.drawImage(SPRITES.cobble, pr.x - 16, pr.y - 16, 32, 32);
    }

    // Enemies + ranged aim-line telegraphs
    for (const e of this.enemies) {
      if (e.aimTimer >= 0) {
        ctx.strokeStyle = 'rgba(255, 59, 48, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAng) * 260, e.y + Math.sin(e.aimAng) * 260);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const sz = e.size;
      const bounce = Math.sin(e.phase) * (e.type.includes('slime') ? 0.1 : 0.04);
      const drawW = sz * (1 + bounce);
      const drawH = sz * (1 - bounce);

      if (e.eliteAffix) {
        ctx.strokeStyle = e.eliteAffix.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, sz * 0.56, 0, Math.PI * 2); ctx.stroke();
      }
      if (e.enraged) {
        ctx.strokeStyle = 'rgba(255, 50, 50, 0.85)';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(e.x, e.y, sz * 0.56 + Math.sin(this.t * 14) * 3, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(e.x - sz * 0.36, e.y + sz * 0.28, sz * 0.72, 7);

      let sprite = SPRITES.mobs[e.type] || SPRITES.mobs.slime;
      if (e.creeper && e.fuse >= 0 && Math.floor(e.fuse * 14) % 2 === 0) sprite = SPRITES.mobs.creeper_flash;
      ctx.drawImage(sprite, e.x - drawW / 2, e.y - drawH / 2, drawW, drawH);

      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(e.x - sz * 0.35, e.y - sz * 0.35, sz * 0.7, sz * 0.7);
      } else if (e.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.52)';
        ctx.fillRect(e.x - sz * 0.42, e.y - sz * 0.42, sz * 0.84, sz * 0.84);
      }
      if (e.eliteAffix) {
        ctx.font = '900 9px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = e.eliteAffix.color;
        ctx.fillText(e.eliteAffix.label, e.x, e.y - sz * 0.68);
      }
      if (!e.bossKind && e.hp < e.maxHp) {
        const bw = e.eliteAffix ? 38 : 28;
        ctx.fillStyle = '#2B1D12'; ctx.fillRect(e.x - bw / 2, e.y - sz * 0.6, bw, 5);
        ctx.fillStyle = e.eliteAffix ? '#FFD43B' : '#FF4D4D';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - sz * 0.6 + 1, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
      }
    }

    // Orbiting pickaxes
    const pickLv = this.perks.pickaxes || 0;
    if (pickLv > 0) {
      const isEvo = pickLv >= 6;
      const count = isEvo ? 6 : Math.min(5, 1 + Math.floor((pickLv + 1) / 2));
      const radius = isEvo ? 82 : 66 + pickLv * 6;
      for (let i = 0; i < count; i++) {
        const a = this.pickaxeAngle + (i * Math.PI * 2) / count;
        const px = this.hero.x + Math.cos(a) * radius;
        const py = this.hero.y + Math.sin(a) * radius;
        ctx.save(); ctx.translate(px, py); ctx.rotate(this.pickaxeAngle * 2.6);
        if (isEvo) {
          ctx.fillStyle = 'rgba(255, 77, 109, 0.38)';
          ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
        }
        ctx.drawImage(SPRITES.pickaxe, -16, -16, 32, 32);
        ctx.restore();
      }
    }

    // Summoned Allies
    for (const al of this.allies) {
      ctx.strokeStyle = al.elite ? '#FFD43B' : al.tint || '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(al.x, al.y + 10, 14, 0, Math.PI * 2); ctx.stroke();
      const sz = al.elite ? 40 : 34;
      ctx.drawImage(SPRITES.ally_minion, al.x - sz / 2, al.y - sz / 2, sz, sz);
      // Lifetime bar
      ctx.fillStyle = '#0C4A6E'; ctx.fillRect(al.x - 12, al.y - sz * 0.58, 24, 3);
      ctx.fillStyle = al.tint || '#38BDF8'; ctx.fillRect(al.x - 12, al.y - sz * 0.58, 24 * (al.life / al.maxLife), 3);
    }

    // Turrets
    for (const tr of this.turrets) {
      ctx.strokeStyle = tr.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = tr.color; ctx.fillRect(tr.x - 11, tr.y - 11, 22, 22);
      ctx.fillStyle = tr.accent; ctx.fillRect(tr.x - 6, tr.y - 6, 12, 12);
    }

    // Dynamic OrbitRing orbs
    for (const [id, lv] of Object.entries(this.perks)) {
      if (lv <= 0) continue;
      const perk = PERKS.find((p) => p.id === id);
      const spec = perk && perk.spec;
      if (!spec || spec.archetype !== 'OrbitRing') continue;
      const cnt = spec.baseCount + (spec.countPer2Lv > 0 ? Math.floor((lv - 1) / 2) * spec.countPer2Lv : 0);
      const rad = spec.range + lv * 4;
      const baseAng = this.t * 3.1 + id.length * 0.7;
      for (let i = 0; i < cnt; i++) {
        const a = baseAng + (i * Math.PI * 2) / cnt;
        const ox = this.hero.x + Math.cos(a) * rad;
        const oy = this.hero.y + Math.sin(a) * rad;
        ctx.fillStyle = spec.primary; ctx.beginPath(); ctx.arc(ox, oy, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = spec.accent; ctx.beginPath(); ctx.arc(ox, oy, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Boomerangs
    for (const bm of this.boomerangs) {
      ctx.strokeStyle = bm.color; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, 13, this.t * 14, this.t * 14 + Math.PI * 1.4); ctx.stroke();
      ctx.fillStyle = bm.accent; ctx.beginPath(); ctx.arc(bm.x, bm.y, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Falling Comets & Thrown TNTs
    for (const c of this.comets) {
      ctx.strokeStyle = 'rgba(255, 107, 26, 0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.tx, c.ty, c.radius * (1 - c.timer / c.maxTimer), 0, Math.PI * 2); ctx.stroke();
      ctx.drawImage(SPRITES.comet, c.x - 20, c.y - 20, 40, 40);
    }
    for (const tb of this.thrownTnts) {
      ctx.strokeStyle = 'rgba(255, 82, 82, 0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tb.tx, tb.ty, tb.radius * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.drawImage(SPRITES.tnt, tb.x - 16, tb.y - 16, 32, 32);
    }

    // Active Pet
    if (this.pet && this.petId) {
      const pSpr = this.petId === 'wolf' ? SPRITES.pet_wolf : this.petId === 'allay' ? SPRITES.pet_allay : SPRITES.pet_golem;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(this.pet.x - 10, this.pet.y + 12, 20, 5);
      ctx.drawImage(pSpr, this.pet.x - 18, this.pet.y - 18, 36, 36);
    }

    // Dash afterimages + Hero
    const walkFrame = this.hero.walkAnim === 0 ? 0 : (Math.floor(this.hero.walkAnim) % 2) + 1;
    const heroSprite = getHeroSprite(this.weaponTier, this.armorTier, this.helmetTier, walkFrame);
    for (const img of this.afterimages) {
      ctx.globalAlpha = img.life * 2.2;
      ctx.drawImage(heroSprite, img.x - 24, img.y - 26, 48, 48);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(this.hero.x - 14, this.hero.y + 15, 28, 7);
    if (this.shieldCharges > 0) {
      ctx.strokeStyle = this.shieldCharges >= 2 ? '#FFD43B' : '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.hero.x, this.hero.y, 32 + Math.sin(this.t * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      if (this.shieldCharges >= 2) {
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.hero.x, this.hero.y, 37, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (this.hero.invuln > 0.2 && this.hero.hitFlash <= 0) {
      ctx.strokeStyle = 'rgba(92, 238, 255, 0.78)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.hero.x, this.hero.y, 28, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save(); ctx.translate(this.hero.x, this.hero.y);
    if (this.hero.facingX < -0.1) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite, -24, -27, 48, 48);
    ctx.restore();
    if (this.hero.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,80,80,0.45)'; ctx.fillRect(this.hero.x - 18, this.hero.y - 20, 36, 38);
    }

    // Slashes, Lightnings, Projectiles
    for (const sl of this.slashes) {
      const a = sl.life / sl.maxLife;
      ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.angle);
      ctx.strokeStyle = sl.color; ctx.globalAlpha = a * 0.92; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(0, 0, sl.reach * 0.78, -sl.arc, sl.arc); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, sl.reach * 0.85, -sl.arc * 0.85, sl.arc * 0.85); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }

    for (const ln of this.lightnings) {
      ctx.strokeStyle = ln.color || '#FFE44D'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(ln.x - 10, ln.y - 200); ctx.lineTo(ln.x + 12, ln.y - 120);
      ctx.lineTo(ln.x - 8, ln.y - 60); ctx.lineTo(ln.x, ln.y); ctx.stroke();
    }

    for (const b of this.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = a * 0.8; ctx.strokeStyle = b.color; ctx.lineWidth = b.width;
      ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.ex, b.ey); ctx.stroke();
      ctx.globalAlpha = a; ctx.strokeStyle = b.accent; ctx.lineWidth = b.width * 0.42;
      ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.ex, b.ey); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const ch of this.chains) {
      const a = Math.max(0, ch.life / ch.maxLife);
      ctx.globalAlpha = a; ctx.strokeStyle = ch.color; ctx.lineWidth = 4;
      ctx.beginPath();
      ch.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const p of this.projectiles) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      ctx.fillStyle = p.color || '#38E8FF';
      ctx.fillRect(p.big ? -16 : -10, p.big ? -6 : -2, p.big ? 32 : 20, p.big ? 12 : 4);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(6, -3, 5, 6);
      ctx.restore();
    }
    for (const p of this.enemyProjectiles) {
      ctx.fillStyle = '#2B1D12'; ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
      ctx.fillStyle = p.color; ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    }

    for (const p of this.particles) {
      ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 0.72);
      ctx.font = f.big ? '900 16px Rubik, sans-serif' : '800 13px Rubik, sans-serif';
      ctx.fillStyle = '#2B1D12'; ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Screen-edge pointers for boss & events
    const drawPointerArrow = (wx, wy, color) => {
      const dx = wx - this.hero.x; const dy = wy - this.hero.y;
      const sx2 = this.w / 2 + dx; const sy2 = this.h / 2 + dy;
      if (sx2 > 26 && sx2 < this.w - 26 && sy2 > 96 && sy2 < this.h - 90) return;
      const ang = Math.atan2(dy, dx);
      const ax = Math.max(24, Math.min(this.w - 24, this.w / 2 + Math.cos(ang) * (this.w * 0.43)));
      const ay = Math.max(115, Math.min(this.h - 110, this.h / 2 + Math.sin(ang) * (this.h * 0.4)));
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = '#2B1D12'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-9, -9); ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    if (this.activeBoss && !this.activeBoss.dead) drawPointerArrow(this.activeBoss.x, this.activeBoss.y, '#FF4D4D');
    for (const ev of this.events) drawPointerArrow(ev.x, ev.y, ev.kind === 'tnt' ? '#FF5252' : ev.kind === 'gold_vein' ? '#FFD43B' : '#38E8FF');

    if (this.joy.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.joy.ox, this.joy.oy, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.arc(this.joy.ox + this.joy.dx * 42, this.joy.oy + this.joy.dy * 42, 20, 0, Math.PI * 2); ctx.fill();
    }
  }
}
