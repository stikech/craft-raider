import {
  BASE_TIER_NAMES,
  BUILDINGS,
  CASES,
  HERO_UPGRADES,
  MINIGAMES,
  PERKS,
  PETS,
  RARITIES,
  SLOTS,
  SLOT_ORDER,
  STAGES,
  formatNum,
  formatTime,
  getPassiveBonus,
  getStagePerks,
  getTierLabel,
} from '../state/config.js';
import { getHeroSprite, getIconUrl, getItemIconUrl } from '../assets/sprites.js';
import { sound } from '../assets/audio.js';
import { BaseScene } from '../game/baseScene.js';
import { BattleEngine } from '../game/battleEngine.js';
import { MineGame } from '../minigames/mineGame.js';
import { FishingGame } from '../minigames/fishingGame.js';
import { DefenseGame } from '../minigames/defenseGame.js';

export class UIController {
  constructor(store) {
    this.store = store;
    this.activeTab = 'base';
    this.baseScene = null;
    this.battle = null;
    this.activeMinigame = null;
    this.lastMinigameId = null;
    this.rouletteTimer = null;
    this.lastCaseId = null;
    this.lastCaseResult = null;
    this.nextStageToLaunch = null;
    this.versionTapCount = 0;

    this.hydrateStaticIcons();
    this.bindEvents();
    this.baseScene = new BaseScene(document.getElementById('base-canvas'), store, (res) => {
      this.toast(`Собрано: ${res.emeralds ? `+${formatNum(res.emeralds)} 💎 ` : ''}${res.ore ? `+${formatNum(res.ore)} ⛏` : ''}`);
    });

    store.subscribe(() => this.renderAll());
    this.renderAll();

    this.passiveTimer = setInterval(() => {
      this.store.tickPassive(0.5);
      this.updateHarvestButton();
    }, 500);

    if (store.offlineReport) {
      this.showOfflineModal(store.offlineReport);
    }

    sound.setMuted(store.state.muted);
    sound.playMenuMusic();
    const unlockOnce = () => sound.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    this.updateMuteBtn();
    this.loadVersionBadge();
  }

  async loadVersionBadge() {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const el = document.getElementById('app-version-label');
      if (el && data.version) el.textContent = `v: ${data.version}`;
    } catch {
      // ignore offline
    }
  }

  hydrateStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const iconName = el.getAttribute('data-icon');
      el.innerHTML = `<img src="${getIconUrl(iconName)}" alt="" />`;
    });
  }

  bindEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        this.switchTab(btn.dataset.tab);
      });
    });

    document.getElementById('btn-mute').addEventListener('click', () => {
      const muted = this.store.toggleMute();
      sound.setMuted(muted);
      this.updateMuteBtn();
    });

    // Dev Mode triggers & tabs
    document.getElementById('btn-dev-open').addEventListener('click', () => this.openDevModal());
    document.getElementById('btn-battle-dev').addEventListener('click', () => this.openDevModal());
    document.getElementById('btn-close-dev').addEventListener('click', () => this.closeDevModal());
    document.getElementById('app-version-label').addEventListener('click', () => {
      this.versionTapCount += 1;
      if (this.versionTapCount >= 5) {
        this.versionTapCount = 0;
        this.store.setDevButtonHidden(false);
        this.toast('Кнопка разработчика 🛠 возвращена!');
      }
    });
    document.querySelectorAll('.dev-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.switchDevTab(btn.dataset.devTab));
    });

    // Dev Base actions
    document.getElementById('dev-add-res').addEventListener('click', () => {
      this.store.devAddResources(1000, 500, 10);
      sound.emerald();
      this.toast('DEV: +1000💎 +500⛏ +10🎫');
    });
    document.getElementById('dev-add-cases').addEventListener('click', () => {
      this.store.devAddAllCases(2);
      sound.chest();
      this.toast('DEV: +2 кейса каждого типа');
    });
    document.getElementById('dev-keep-up').addEventListener('click', () => {
      this.store.devUpgradeKeep(false);
      sound.levelUp();
      this.toast(`DEV: База Ур. ${this.store.state.buildings.keep}`);
    });
    document.getElementById('dev-keep-max').addEventListener('click', () => {
      this.store.devUpgradeKeep(true);
      sound.legendary();
      this.toast('DEV: Максимальная база!');
    });
    document.getElementById('dev-unlock-stages').addEventListener('click', () => {
      this.store.devUnlockAllStages();
      sound.click();
      this.toast('DEV: Все 14 карт открыты');
    });
    document.getElementById('dev-unlock-pets').addEventListener('click', () => {
      this.store.devUnlockAllPets();
      sound.legendary();
      this.toast('DEV: Все питомцы Ур. 3 открыты');
    });
    document.getElementById('dev-mythic-set').addEventListener('click', () => {
      this.store.devGrantMythicSet();
      sound.evolution();
      this.toast('DEV: Мифический сет надет!');
    });
    document.getElementById('dev-complete-quest').addEventListener('click', () => {
      this.store.devCompleteQuest();
      sound.questClaim();
      this.toast('DEV: Текущее задание готово к сбору!');
    });
    document.getElementById('dev-offline-1h').addEventListener('click', () => {
      this.store.devSimulateOffline(3600);
      sound.emerald();
      this.toast('DEV: Начислен +1 час пассивного дохода');
    });
    document.getElementById('dev-hide-btn').addEventListener('click', () => {
      this.store.setDevButtonHidden(true);
      this.closeDevModal();
      this.toast('Кнопка 🛠 скрыта (5 тапов по v:... вернёт)');
    });

    // Dev Battle actions
    document.getElementById('dev-god-mode').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.godMode = !this.battle.godMode;
      sound.click();
      this.renderDevBattleState();
    });
    document.querySelectorAll('.dev-spd-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.battle) return;
        const m = this.battle.setSpeed(Number(btn.dataset.spd));
        document.getElementById('btn-battle-speed').textContent = `${m}x`;
        document.getElementById('btn-battle-speed').classList.toggle('fast', m > 1);
        sound.click();
        this.renderDevBattleState();
      });
    });
    document.getElementById('dev-skip-30').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devJumpToTime(this.battle.elapsed + 30);
      this.closeDevModal();
    });
    document.getElementById('dev-jump-mb1').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devJumpToTime(120);
      this.closeDevModal();
    });
    document.getElementById('dev-jump-mb2').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devJumpToTime(240);
      this.closeDevModal();
    });
    document.getElementById('dev-jump-boss').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devJumpToTime(this.battle.stage.duration);
      this.closeDevModal();
    });
    document.getElementById('dev-spawn-elite').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.spawnElite();
      this.closeDevModal();
    });
    document.getElementById('dev-spawn-swarm').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.spawnSwarmRing(18);
      this.closeDevModal();
    });
    document.getElementById('dev-full-fury').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devFullFury();
      this.closeDevModal();
    });
    document.getElementById('dev-full-heal').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devFullHeal();
      this.closeDevModal();
    });
    document.getElementById('dev-kill-all').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devKillAll();
      this.closeDevModal();
    });
    document.getElementById('dev-lvl-1').addEventListener('click', () => {
      if (!this.battle) return;
      this.closeDevModal();
      this.battle.devForceLevelUp(1);
    });
    document.getElementById('dev-lvl-3').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.devForceLevelUp(3);
      this.closeDevModal();
    });
    document.getElementById('dev-evolve-all').addEventListener('click', () => {
      if (!this.battle) return;
      const cnt = this.battle.devEvolveAll();
      this.toast(`DEV: Эволюционировано оружий: ${cnt}`);
      this.renderDevBattleState();
    });
    const stagePerksBtn = document.getElementById('dev-stage-perks');
    if (stagePerksBtn) {
      stagePerksBtn.addEventListener('click', () => {
        if (!this.battle) return;
        this.battle.devGrantStagePerks();
        sound.legendary();
        this.renderDevBattleState();
      });
    }

    document.getElementById('btn-collect-all').addEventListener('click', (e) => {
      e.stopPropagation();
      const res = this.store.collectStored();
      if (res.emeralds > 0 || res.ore > 0) {
        sound.emerald();
        this.toast(`Собрано: +${formatNum(res.emeralds)} 💎  +${formatNum(res.ore)} ⛏`);
      }
    });

    // Stage modal
    document.getElementById('btn-open-stages').addEventListener('click', () => {
      sound.click();
      this.renderStagesModal();
      document.getElementById('modal-stages').classList.remove('hidden');
    });
    document.getElementById('btn-close-stages').addEventListener('click', () => {
      document.getElementById('modal-stages').classList.add('hidden');
    });
    document.getElementById('btn-diff-normal').addEventListener('click', () => {
      this.store.setDifficulty('normal');
      sound.click();
      this.renderStagesModal();
    });
    document.getElementById('btn-diff-heroic').addEventListener('click', () => {
      this.store.setDifficulty('heroic');
      sound.click();
      this.renderStagesModal();
    });
    document.getElementById('btn-claim-quest').addEventListener('click', () => {
      const q = this.store.claimCurrentQuest();
      if (!q) return;
      sound.questClaim();
      this.toast(`Задание выполнено! +${q.rewardEm}💎 +${q.rewardOre}⛏${q.rewardCase ? ' +1 кейс!' : ''}`);
    });
    document.getElementById('btn-perk-reroll').addEventListener('click', () => {
      if (!this.battle) return;
      const next = this.battle.rerollPerks();
      if (!next) {
        this.toast('Не хватает изумрудов (нужно 15 💎)');
        return;
      }
      this.renderPerkChoices(next);
    });

    document.getElementById('btn-reset-stage').addEventListener('click', () => {
      const st = this.store.getSelectedStage();
      if (confirm(`Начать карту «${st.name}» заново с 00:00?`)) {
        this.store.resetStageProgress(st.id);
        this.toast('Точка сохранения сброшена');
      }
    });

    // Launch / Continue Battle
    document.getElementById('btn-start-battle').addEventListener('click', () => {
      sound.click();
      this.startBattle(this.store.getSelectedStage());
    });

    // Dash button
    document.getElementById('btn-battle-dash').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.battle) this.battle.triggerDash();
    });

    // Battle HUD buttons
    document.getElementById('btn-battle-speed').addEventListener('click', (e) => {
      if (!this.battle) return;
      const spd = this.battle.toggleSpeed();
      e.currentTarget.textContent = `${spd}x`;
      e.currentTarget.classList.toggle('fast', spd > 1);
      sound.click();
    });
    document.getElementById('btn-battle-pause').addEventListener('click', () => {
      if (!this.battle) return;
      this.battle.setPaused(true);
      document.getElementById('modal-pause').classList.remove('hidden');
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
      document.getElementById('modal-pause').classList.add('hidden');
      if (this.battle) this.battle.setPaused(false);
    });
    document.getElementById('btn-retreat').addEventListener('click', () => {
      document.getElementById('modal-pause').classList.add('hidden');
      if (this.battle) this.battle.retreat();
    });

    document.getElementById('btn-summary-close').addEventListener('click', () => {
      document.getElementById('modal-summary').classList.add('hidden');
      document.getElementById('battle-overlay').classList.add('hidden');
      document.getElementById('battle-overlay').classList.remove('fury-active');
      if (this.battle) {
        this.battle.destroy();
        this.battle = null;
      }
      sound.playMenuMusic();
      this.renderAll();
    });

    document.getElementById('btn-summary-next').addEventListener('click', () => {
      document.getElementById('modal-summary').classList.add('hidden');
      const next = this.nextStageToLaunch || this.store.getSelectedStage();
      if (this.battle) {
        this.battle.destroy();
        this.battle = null;
      }
      this.startBattle(next);
    });

    // Hero actions
    document.getElementById('btn-merge-all').addEventListener('click', () => {
      const count = this.store.mergeAll();
      if (count > 0) {
        sound.legendary();
        this.toast(`Успешно слито: ${count} улучш.!`);
      } else {
        sound.click();
        this.toast('Нужно 3 одинаковых предмета одной редкости');
      }
    });

    // Case roulette modal buttons
    document.getElementById('btn-case-skip').addEventListener('click', () => this.finishRouletteNow());
    document.getElementById('btn-case-close').addEventListener('click', () => {
      this.clearRoulette();
      document.getElementById('modal-case-open').classList.add('hidden');
      this.renderAll();
    });
    document.getElementById('btn-case-again').addEventListener('click', () => {
      if (!this.lastCaseId) return;
      const hasFree = (this.store.state.freeCases[this.lastCaseId] || 0) > 0;
      this.tryOpenCase(this.lastCaseId, hasFree);
    });

    document.getElementById('btn-claim-offline').addEventListener('click', () => {
      const res = this.store.collectStored();
      sound.emerald();
      document.getElementById('modal-offline').classList.add('hidden');
      this.toast(`Забрано: +${formatNum(res.emeralds)} 💎  +${formatNum(res.ore)} ⛏`);
    });

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (confirm('Сбросить весь прогресс и начать заново?')) {
        this.store.reset();
        this.toast('Прогресс сброшен');
      }
    });

    // Minigame modal
    document.getElementById('btn-close-minigame').addEventListener('click', () => this.closeMinigame());
    document.getElementById('btn-mg-done').addEventListener('click', () => this.closeMinigame());
    document.getElementById('btn-mg-retry').addEventListener('click', () => {
      if (this.lastMinigameId) this.launchMinigame(this.lastMinigameId);
    });
  }

  switchTab(tab) {
    this.activeTab = tab;
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-view').forEach((v) => v.classList.toggle('active', v.id === `tab-${tab}`));
    if (tab === 'base' && this.baseScene) {
      setTimeout(() => this.baseScene.resize(), 10);
    }
    this.renderAll();
  }

  updateMuteBtn() {
    document.getElementById('btn-mute').textContent = this.store.state.muted ? '🔇' : '🔊';
  }

  toast(msg) {
    const wrap = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  renderAll() {
    const s = this.store.state;
    document.getElementById('hud-base-level').textContent = `Ур. ${s.buildings.keep}`;
    document.getElementById('hud-emeralds').textContent = formatNum(s.emeralds);
    document.getElementById('hud-ore').textContent = formatNum(s.ore);
    document.getElementById('hud-tickets').textContent = formatNum(s.tickets);
    document.getElementById('mg-tickets-count').textContent = formatNum(s.tickets);

    const totalFree = this.store.getTotalFreeCases();
    const dot = document.getElementById('nav-cases-dot');
    dot.textContent = String(totalFree);
    dot.classList.toggle('hidden', totalFree <= 0);

    const hideDev = !!s.devButtonHidden;
    document.getElementById('btn-dev-open').classList.toggle('hidden', hideDev);
    document.getElementById('btn-battle-dev').classList.toggle('hidden', hideDev);

    const rates = this.store.getPassiveRates();
    document.getElementById('base-passive-rate').textContent = `+${rates.emPerSec.toFixed(1)}💎/с`;
    const tierIdx = Math.min(BASE_TIER_NAMES.length - 1, Math.floor((s.buildings.keep - 1) / 2));
    document.getElementById('base-tier-tag').textContent = BASE_TIER_NAMES[tierIdx];

    this.updateHarvestButton();
    this.renderQuestBar();
    this.renderStageStrip();
    this.renderBuildings();
    this.renderHeroTab();
    this.renderCasesTab();
    this.renderMinigamesTab();
  }

  renderQuestBar() {
    const q = this.store.getCurrentQuest();
    document.getElementById('quest-label').textContent = q.label;
    document.getElementById('quest-progress-text').textContent = `${q.current} / ${q.target}`;
    document.getElementById('quest-progress-fill').style.width = `${Math.min(100, (q.current / Math.max(1, q.target)) * 100)}%`;
    document.getElementById('quest-reward-text').textContent = `Награда: +${q.rewardEm}💎 +${q.rewardOre}⛏${q.rewardTicket ? ` +${q.rewardTicket}🎫` : ''}${q.rewardCase ? ' +1 кейс' : ''}`;
    const btn = document.getElementById('btn-claim-quest');
    btn.disabled = !q.ready;
    btn.textContent = q.ready ? 'Забрать!' : 'В процессе';
    btn.classList.toggle('btn-emerald', q.ready);
    btn.classList.toggle('btn-gold', !q.ready);
  }

  updateHarvestButton() {
    const btn = document.getElementById('btn-collect-all');
    const em = Math.floor(this.store.state.storedEmeralds);
    const ore = Math.floor(this.store.state.storedOre);
    if (em >= 1 || ore >= 1) {
      btn.classList.remove('hidden');
      document.getElementById('harvest-summary').textContent = `${em > 0 ? `+${formatNum(em)}💎 ` : ''}${ore > 0 ? `+${formatNum(ore)}⛏` : ''}`;
    } else {
      btn.classList.add('hidden');
    }
  }

  renderStageStrip() {
    const st = this.store.getSelectedStage();
    const cp = this.store.getStageProgress(st.id);
    const elapsed = cp ? Math.min(st.duration, cp.elapsed) : 0;
    const pct = (elapsed / st.duration) * 100;

    document.getElementById('selected-stage-swatch').style.background = st.swatch;
    document.getElementById('selected-stage-name').textContent = st.name;
    document.getElementById('selected-stage-info').textContent = cp
      ? `${formatTime(elapsed)} / ${formatTime(st.duration)} • Сохранено`
      : `00:00 / ${formatTime(st.duration)} • ${st.desc}`;

    document.getElementById('stage-progress-fill').style.width = `${pct}%`;

    const playBtn = document.getElementById('btn-start-battle');
    const resetBtn = document.getElementById('btn-reset-stage');
    const cpLabel = document.getElementById('stage-checkpoint-label');

    if (cp && elapsed >= 5) {
      playBtn.innerHTML = `ДАЛЬШЕ<br><small style="font-size:10px">${formatTime(elapsed)}</small>`;
      playBtn.classList.remove('btn-emerald');
      playBtn.classList.add('btn-gold');
      resetBtn.classList.remove('hidden');
      const mbDone = (cp.miniBoss1Defeated ? 1 : 0) + (cp.miniBoss2Defeated ? 1 : 0);
      cpLabel.textContent = `Ур. ${cp.level} • Мини-боссов: ${mbDone}/2`;
    } else {
      playBtn.textContent = 'В БОЙ!';
      playBtn.classList.add('btn-emerald');
      playBtn.classList.remove('btn-gold');
      resetBtn.classList.add('hidden');
      cpLabel.textContent = 'При смерти продолжаешь с той же точки!';
    }
  }

  renderStagesModal() {
    const diff = this.store.state.difficulty || 'normal';
    document.getElementById('btn-diff-normal').classList.toggle('active', diff === 'normal');
    const heroBtn = document.getElementById('btn-diff-heroic');
    heroBtn.classList.toggle('active', diff === 'heroic');
    heroBtn.classList.add('heroic');

    const wrap = document.getElementById('stages-modal-list');
    wrap.innerHTML = '';
    STAGES.forEach((st, idx) => {
      const unlocked = this.store.isStageUnlocked(st.id);
      const selected = this.store.state.selectedStageId === st.id;
      const cleared = this.store.state.clearedStages.includes(st.id);
      const cp = this.store.getStageProgress(st.id);
      const stagePerks = getStagePerks(st.id);
      const perksLine = stagePerks.length
        ? `<div class="card-desc" style="color:#6D28D9;font-size:10px;">✨ 5 способн.: ${stagePerks.map((p) => p.name).join(', ')}</div>`
        : '';
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="stage-swatch" style="width:42px;height:42px;background:${st.swatch}"></div>
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">#${idx + 1} ${st.name}</span>
            ${cleared ? '<span class="card-lv">Пройдено</span>' : ''}
            ${cp && !cleared ? `<span class="card-lv" style="background:#F59E0B">${formatTime(cp.elapsed)}</span>` : ''}
          </div>
          <div class="card-desc">06:00 • ${st.desc}</div>
          ${perksLine}
          ${!unlocked ? `<div class="card-desc" style="color:#B71C1C">Нужна База Ур. ${st.unlockBaseLv} или победа ранее</div>` : ''}
        </div>
        <button class="btn-block ${selected ? 'btn-gold' : 'btn-emerald'} btn-sm" ${unlocked ? '' : 'disabled'}>
          ${selected ? 'Выбрано' : unlocked ? 'Выбрать' : 'Закрыто'}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (!unlocked) return;
        this.store.selectStage(st.id);
        sound.click();
        document.getElementById('modal-stages').classList.add('hidden');
      });
      wrap.appendChild(card);
    });
  }

  renderBuildings() {
    const list = document.getElementById('buildings-list');
    list.innerHTML = '';
    const s = this.store.state;

    BUILDINGS.forEach((b) => {
      const lv = s.buildings[b.id] || 0;
      const cost = this.store.getBuildingCost(b.id);
      const canBuy = cost && s.emeralds >= cost.emeralds && s.ore >= cost.ore;

      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="card-icon-box"><img src="${getIconUrl(b.icon)}" alt="" /></div>
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">${b.name}</span>
            <span class="card-lv">Ур. ${lv}</span>
          </div>
          <div class="card-desc">${b.desc}</div>
        </div>
        <button class="btn-block ${canBuy ? 'btn-emerald' : 'btn-oak'} card-buy-btn" ${canBuy ? '' : 'disabled'}>
          ${cost ? `
            <span>${lv === 0 ? 'Построить' : 'Улучшить'}</span>
            <span class="cost-line">${cost.emeralds}💎${cost.ore ? ` ${cost.ore}⛏` : ''}</span>
          ` : '<span>МАКС</span>'}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (this.store.upgradeBuilding(b.id)) {
          sound.levelUp();
          const extra = b.id === 'keep' ? ' (+1 кейс и +1 билет!)' : '';
          this.toast(`${b.name} → Ур. ${this.store.state.buildings[b.id]}!${extra}`);
        }
      });
      list.appendChild(card);
    });
  }

  renderHeroTab() {
    const stats = this.store.getHeroStats();
    const s = this.store.state;

    const pc = document.getElementById('hero-preview-canvas');
    const pctx = pc.getContext('2d');
    pctx.clearRect(0, 0, pc.width, pc.height);
    pctx.imageSmoothingEnabled = false;
    const sprite = getHeroSprite(
      Math.max(0, this.store.getEquippedTier('weapon')),
      this.store.getEquippedTier('armor'),
      this.store.getEquippedTier('helmet'),
      0
    );
    pctx.drawImage(sprite, 4, 4, 88, 88);

    document.getElementById('hero-stats-grid').innerHTML = `
      <div class="stat-chip"><span>Урон</span><strong>${stats.dmg}</strong></div>
      <div class="stat-chip"><span>Здоровье</span><strong>${stats.maxHp}</strong></div>
      <div class="stat-chip"><span>Скорость</span><strong>${stats.atkSpeed}/с</strong></div>
      <div class="stat-chip"><span>Крит / Защ</span><strong>${stats.crit}% / ${stats.armor}</strong></div>
    `;

    const eqWrap = document.getElementById('equipped-slots');
    eqWrap.innerHTML = '';
    SLOT_ORDER.forEach((slot) => {
      const def = SLOTS[slot];
      const item = this.store.getItemById(s.equipped[slot]);
      const div = document.createElement('div');
      div.className = `equip-slot${item ? ` rarity-${item.tier}` : ''}`;
      if (item) {
        const r = RARITIES[item.tier];
        div.style.background = r.bg;
        div.innerHTML = `
          <img src="${getItemIconUrl(slot, item.tier)}" alt="" />
          <span class="equip-slot-rarity ${r.badgeClass}">${r.rarity}</span>
          <span class="equip-slot-name">${r.short}</span>
          <span class="equip-slot-stat">+${this.store.getItemStatValue(item)} ${def.statLabel}</span>
        `;
      } else {
        div.innerHTML = `
          <img src="${getItemIconUrl(slot, 0)}" style="opacity:0.25" alt="" />
          <span class="equip-slot-name">${def.label}</span>
          <span class="equip-slot-stat" style="color:#8F714A">Пусто</span>
        `;
      }
      eqWrap.appendChild(div);
    });

    const invWrap = document.getElementById('inventory-grid');
    invWrap.innerHTML = '';
    const sorted = [...s.inventory].sort((a, b) => b.tier - a.tier || SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    if (!sorted.length) {
      invWrap.innerHTML = '<div class="inv-empty">Открой кейс, чтобы получить вещи!</div>';
    } else {
      sorted.forEach((item) => {
        const r = RARITIES[item.tier];
        const isEq = s.equipped[item.slot] === item.id;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `inv-item rarity-${item.tier}${isEq ? ' equipped' : ''}`;
        el.style.background = r.bg;
        el.innerHTML = `
          ${isEq ? '<span class="inv-badge">✓</span>' : ''}
          <img src="${getItemIconUrl(item.slot, item.tier)}" alt="" />
          <span class="inv-item-label">${r.short}<br>${SLOTS[item.slot].label}</span>
        `;
        el.addEventListener('click', () => {
          this.store.equipItem(item.id);
          sound.click();
        });
        invWrap.appendChild(el);
      });
    }

    const petsWrap = document.getElementById('pets-list');
    petsWrap.innerHTML = '';
    PETS.forEach((p) => {
      const unlocked = s.unlockedPets.includes(p.id);
      const active = s.activePetId === p.id;
      const lv = s.petLevels[p.id] || 1;
      const baseOk = s.buildings.keep >= p.unlockBaseLv;
      const upCost = unlocked ? this.store.getPetUpgradeCost(p.id) : null;
      const canBuy = !unlocked && baseOk && s.emeralds >= p.unlockCost;
      const canUp = unlocked && upCost && s.emeralds >= upCost.emeralds && s.ore >= upCost.ore;

      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="card-icon-box" style="background:${active ? '#DCFCE7' : '#E2CFA8'}"><img src="${getIconUrl(p.icon)}" alt="" /></div>
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">${p.name}</span>
            ${unlocked ? `<span class="card-lv">Ур. ${lv}</span>` : ''}
            ${active ? '<span class="card-lv" style="background:#0EA5E9">В бою</span>' : ''}
          </div>
          <div class="card-desc">${p.desc}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;">
          ${!unlocked ? `
            <button class="btn-block ${canBuy ? 'btn-emerald' : 'btn-oak'} btn-sm btn-pet-buy" ${canBuy ? '' : 'disabled'}>
              ${baseOk ? `${p.unlockCost} 💎` : `База ${p.unlockBaseLv}`}
            </button>
          ` : `
            ${!active ? `<button class="btn-block btn-diamond btn-sm btn-pet-equip">Взять</button>` : ''}
            <button class="btn-block ${canUp ? 'btn-emerald' : 'btn-oak'} btn-sm btn-pet-up" ${canUp ? '' : 'disabled'}>
              ${upCost ? `▲ ${upCost.emeralds}💎` : 'МАКС'}
            </button>
          `}
        </div>
      `;
      const buyBtn = card.querySelector('.btn-pet-buy');
      if (buyBtn) buyBtn.addEventListener('click', () => {
        if (this.store.buyPet(p.id)) { sound.legendary(); this.toast(`${p.name} теперь с тобой!`); }
      });
      const eqBtn = card.querySelector('.btn-pet-equip');
      if (eqBtn) eqBtn.addEventListener('click', () => {
        this.store.equipPet(p.id); sound.click();
      });
      const upBtn = card.querySelector('.btn-pet-up');
      if (upBtn) upBtn.addEventListener('click', () => {
        if (this.store.upgradePet(p.id)) { sound.emerald(); }
      });
      petsWrap.appendChild(card);
    });

    const upWrap = document.getElementById('hero-upgrades-list');
    upWrap.innerHTML = '';
    HERO_UPGRADES.forEach((u) => {
      const lv = s.heroUpgrades[u.id] || 0;
      const cost = this.store.getHeroUpgradeCost(u.id);
      const canBuy = s.emeralds >= cost.emeralds && s.ore >= cost.ore;
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="card-icon-box"><img src="${getIconUrl(u.icon)}" alt="" /></div>
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">${u.name}</span>
            <span class="card-lv">Ур. ${lv}</span>
          </div>
          <div class="card-desc">${u.desc}</div>
        </div>
        <button class="btn-block ${canBuy ? 'btn-emerald' : 'btn-oak'} card-buy-btn" ${canBuy ? '' : 'disabled'}>
          <span>Качать</span>
          <span class="cost-line">${cost.emeralds}💎 ${cost.ore}⛏</span>
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (this.store.buyHeroUpgrade(u.id)) sound.emerald();
      });
      upWrap.appendChild(card);
    });
  }

  renderCasesTab() {
    const s = this.store.state;
    const smithyBonus = Math.max(0, (s.buildings.smithy || 1) - 1) * 2;
    document.getElementById('cases-smithy-bonus').textContent = `Кузница: +${smithyBonus}%`;
    document.getElementById('cases-free-total').textContent = `Подарочных: ${this.store.getTotalFreeCases()}`;

    const legend = document.getElementById('rarity-legend');
    legend.innerHTML = RARITIES.map((r) => `<span class="rarity-pill ${r.badgeClass}">${r.rarity}</span>`).join('');

    const list = document.getElementById('cases-list');
    list.innerHTML = '';
    CASES.forEach((c) => {
      const unlocked = this.store.isCaseUnlocked(c);
      const reqStage = c.requireStageCleared ? STAGES.find((st) => st.id === c.requireStageCleared) : null;
      const needBase = s.buildings.keep < c.unlockBaseLv;
      const needStage = reqStage && !s.clearedStages.includes(reqStage.id);
      const lockParts = [];
      if (needBase) lockParts.push(`База Ур. ${c.unlockBaseLv}`);
      if (needStage) lockParts.push(`победа в «${reqStage.name}»`);
      const lockText = lockParts.join(' и ');
      const shortBtnLock = needBase ? `База Ур. ${c.unlockBaseLv}` : reqStage ? `Карта: ${reqStage.short}` : 'Закрыто';

      const freeCount = s.freeCases[c.id] || 0;
      const canBuy = unlocked && s.emeralds >= c.price;
      const eff = this.store.getEffectiveCaseWeights(c);
      const total = eff.reduce((a, b) => a + b, 0) || 1;
      const oddsHtml = eff
        .map((w, idx) => (w > 0 ? `<span class="odds-chip ${RARITIES[idx].badgeClass}">${RARITIES[idx].rarity.slice(0, 4)}. ${Math.round((w / total) * 100)}%</span>` : ''))
        .join('');

      const card = document.createElement('div');
      card.className = 'case-card';
      card.innerHTML = `
        <div class="case-card-top">
          <div class="case-icon-box" style="background:${c.bg}">
            <img src="${getIconUrl(c.icon)}" alt="" />
            ${freeCount > 0 ? `<span class="case-free-tag">×${freeCount}</span>` : ''}
          </div>
          <div class="case-meta">
            <strong>${c.name}</strong>
            ${!unlocked ? `<span style="font-size:10px;font-weight:800;color:#B71C1C;display:block;margin-top:2px;">Нужна ${lockText}</span>` : ''}
            <div class="case-odds">${oddsHtml}</div>
          </div>
        </div>
        <div class="case-actions">
          ${freeCount > 0 ? `<button class="btn-block btn-emerald btn-free-open" type="button">Открыть бесплатно (×${freeCount})</button>` : ''}
          <button class="btn-block ${canBuy ? 'btn-gold' : 'btn-oak'} btn-buy-open" type="button" ${canBuy ? '' : 'disabled'}>
            ${unlocked ? `Открыть за ${c.price} 💎` : shortBtnLock}
          </button>
        </div>
      `;
      const freeBtn = card.querySelector('.btn-free-open');
      if (freeBtn) freeBtn.addEventListener('click', () => this.tryOpenCase(c.id, true));
      card.querySelector('.btn-buy-open').addEventListener('click', () => this.tryOpenCase(c.id, false));
      list.appendChild(card);
    });
  }

  tryOpenCase(caseId, useFree) {
    const res = this.store.openCase(caseId, useFree);
    if (!res) {
      this.toast('Недостаточно изумрудов!');
      return;
    }
    this.lastCaseId = caseId;
    this.lastCaseResult = res;
    this.showCaseRoulette(res);
  }

  clearRoulette() {
    if (this.rouletteTimer) {
      clearInterval(this.rouletteTimer);
      this.rouletteTimer = null;
    }
  }

  showCaseRoulette(res) {
    this.clearRoulette();
    const modal = document.getElementById('modal-case-open');
    const title = document.getElementById('case-modal-title');
    const track = document.getElementById('roulette-track');
    const resultBox = document.getElementById('case-result-box');
    const btnSkip = document.getElementById('btn-case-skip');
    const btnAgain = document.getElementById('btn-case-again');
    const btnClose = document.getElementById('btn-case-close');

    title.textContent = res.caseDef.name;
    resultBox.classList.add('hidden');
    btnAgain.classList.add('hidden');
    btnClose.classList.add('hidden');
    btnSkip.classList.remove('hidden');
    modal.classList.remove('hidden');

    // Build 34-slot roulette strip, winner at index 26
    const winIdx = 26;
    const totalSlots = 34;
    const slots = [];
    for (let i = 0; i < totalSlots; i++) {
      if (i === winIdx) {
        slots.push(res.item);
      } else {
        const tier = this.store.rollRarityFromCase(res.caseDef);
        const slot = SLOT_ORDER[Math.floor(Math.random() * SLOT_ORDER.length)];
        slots.push({ slot, tier });
      }
    }

    track.style.transition = 'none';
    track.style.transform = 'translateX(0px)';
    track.innerHTML = slots.map((it) => {
      const r = RARITIES[it.tier];
      return `
        <div class="roulette-slot rarity-${it.tier}" style="background:${r.bg}">
          <img src="${getItemIconUrl(it.slot, it.tier)}" alt="" />
          <span>${r.short}<br>${SLOTS[it.slot].label}</span>
        </div>
      `;
    }).join('');

    const slotStep = 90; // 82px + 8px gap
    const winCenter = 8 + winIdx * slotStep + 41;
    const winWidth = track.parentElement.getBoundingClientRect().width || 330;
    const targetX = -(winCenter - winWidth / 2);

    // Latch clunk + escalating ticks during spin
    sound.caseLatch();
    let tickCount = 0;
    this.rouletteTimer = setInterval(() => {
      sound.caseTick(tickCount);
      tickCount += 1;
      if (tickCount >= 18) this.clearRoulette();
    }, 150);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        track.style.transition = 'transform 2.9s cubic-bezier(0.14, 0.88, 0.22, 1)';
        track.style.transform = `translateX(${targetX}px)`;
      });
    });

    this.rouletteFinishTimeout = setTimeout(() => this.finishRouletteNow(), 3000);
  }

  finishRouletteNow() {
    this.clearRoulette();
    if (this.rouletteFinishTimeout) {
      clearTimeout(this.rouletteFinishTimeout);
      this.rouletteFinishTimeout = null;
    }
    const res = this.lastCaseResult;
    if (!res) return;

    const r = RARITIES[res.item.tier];
    const slotDef = SLOTS[res.item.slot];
    const passive = getPassiveBonus(res.item.slot, res.item.tier);

    sound.caseReveal(res.item.tier);

    document.getElementById('btn-case-skip').classList.add('hidden');
    const resultBox = document.getElementById('case-result-box');
    resultBox.innerHTML = `
      <span class="rarity-pill ${r.badgeClass}">${r.rarity}</span>
      <div class="rarity-${res.item.tier}" style="background:${r.bg};border:4px solid;border-radius:10px;padding:12px;">
        <img src="${getItemIconUrl(res.item.slot, res.item.tier)}" alt="" />
      </div>
      <strong style="font-size:18px">${getTierLabel(res.item.tier, res.item.slot)} ${slotDef.label}</strong>
      <span style="font-size:13px;font-weight:900;color:#167A34">+${this.store.getItemStatValue(res.item)} ${slotDef.statLabel}${res.autoEquipped ? ' • Надето!' : ''}</span>
      ${passive ? `<span style="font-size:12px;font-weight:800;color:#7C3AED">${passive.label}</span>` : ''}
      <span style="font-size:11px;font-weight:700;color:#6C5239">+${res.bonusOre} руды${res.bonusTicket ? ' • +1 билет!' : ''}</span>
    `;
    resultBox.classList.remove('hidden');

    const btnAgain = document.getElementById('btn-case-again');
    const hasFree = (this.store.state.freeCases[this.lastCaseId] || 0) > 0;
    const canBuy = this.store.isCaseUnlocked(res.caseDef) && this.store.state.emeralds >= res.caseDef.price;
    btnAgain.textContent = hasFree ? `Открыть ещё бесплатно` : `Открыть ещё (${res.caseDef.price} 💎)`;
    btnAgain.disabled = !hasFree && !canBuy;
    btnAgain.classList.remove('hidden');
    document.getElementById('btn-case-close').classList.remove('hidden');
  }

  renderMinigamesTab() {
    const wrap = document.getElementById('minigames-list');
    wrap.innerHTML = '';
    const keepLv = this.store.state.buildings.keep;
    const freeLeftSec = Math.max(0, Math.ceil(((this.store.state.freeMineReadyAt || 0) - Date.now()) / 1000));

    MINIGAMES.forEach((mg) => {
      const unlocked = !mg.soon && keepLv >= mg.unlockBaseLv;
      const card = document.createElement('div');
      card.className = `mg-card${unlocked ? '' : ' locked'}`;
      const canFree = mg.id === 'mine' && freeLeftSec === 0;
      const canPlay = unlocked && (this.store.state.tickets > 0 || canFree);
      const btnText = mg.soon
        ? 'Скоро'
        : !unlocked
        ? `База Ур. ${mg.unlockBaseLv}`
        : this.store.state.tickets > 0
        ? 'Играть (1 🎫)'
        : canFree
        ? 'Бесплатно!'
        : `${freeLeftSec}с`;

      card.innerHTML = `
        <div class="mg-icon" style="background:${mg.bg}"><img src="${getIconUrl(mg.icon)}" alt="" /></div>
        <div class="mg-info">
          <strong>${mg.name}</strong>
          <p>${mg.desc}</p>
        </div>
        <button class="btn-block ${canPlay ? 'btn-emerald' : 'btn-oak'} btn-sm" ${canPlay ? '' : 'disabled'}>
          ${btnText}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (!canPlay) return;
        this.launchMinigame(mg.id);
      });
      wrap.appendChild(card);
    });
  }

  launchMinigame(id) {
    const spent = this.store.spendTicketOrFreeMine(id);
    if (!spent) {
      this.toast('Нет билетов! Побеждай боссов или улучшай Ратушу.');
      return;
    }
    this.lastMinigameId = id;
    const modal = document.getElementById('modal-minigame');
    const title = document.getElementById('mg-player-title');
    const hint = document.getElementById('mg-player-hint');
    const result = document.getElementById('mg-player-result');
    const retry = document.getElementById('btn-mg-retry');
    const done = document.getElementById('btn-mg-done');

    result.classList.add('hidden');
    retry.classList.add('hidden');
    done.classList.add('hidden');
    modal.classList.remove('hidden');

    if (this.activeMinigame) {
      this.activeMinigame.destroy();
      this.activeMinigame = null;
    }

    const canvas = document.getElementById('minigame-canvas');
    const onFinish = (msg) => {
      result.textContent = msg;
      result.classList.remove('hidden');
      done.classList.remove('hidden');
      if (this.store.state.tickets > 0) retry.classList.remove('hidden');
    };

    if (id === 'mine') {
      title.textContent = 'Алмазная Шахта';
      hint.textContent = 'Нажимай на экран, когда бегунок в жёлтой или зелёной зоне!';
      this.activeMinigame = new MineGame(canvas, this.store, onFinish);
    } else if (id === 'fishing') {
      title.textContent = 'Удачная Рыбалка';
      hint.textContent = 'Зажимай экран, чтобы поднимать зелёную зону и держать рыбу!';
      this.activeMinigame = new FishingGame(canvas, this.store, onFinish);
    } else if (id === 'defense') {
      title.textContent = 'Оборона Базы';
      hint.textContent = 'Нажимай или зажимай экран, чтобы стрелять из башни по мобам!';
      this.activeMinigame = new DefenseGame(canvas, this.store, onFinish);
    }
  }

  closeMinigame() {
    if (this.activeMinigame) {
      this.activeMinigame.destroy();
      this.activeMinigame = null;
    }
    document.getElementById('modal-minigame').classList.add('hidden');
    this.renderAll();
  }

  showOfflineModal(report) {
    const mins = Math.max(1, Math.round(report.elapsedSec / 60));
    document.getElementById('offline-sub').textContent = `Прошло ~${mins} мин. Ферма и шахта накопили:`;
    document.getElementById('offline-rewards').innerHTML = `
      <div class="reward-box"><img src="${getIconUrl('emerald')}" alt="" /><strong>+${formatNum(report.emeralds)}</strong><span>Изумруды</span></div>
      <div class="reward-box"><img src="${getIconUrl('ore')}" alt="" /><strong>+${formatNum(report.ore)}</strong><span>Руда</span></div>
      <div class="reward-box"><img src="${getIconUrl('farm')}" alt="" /><strong>${mins}м</strong><span>Офлайн</span></div>
    `;
    document.getElementById('modal-offline').classList.remove('hidden');
  }

  startBattle(stage) {
    if (this.battle) this.battle.destroy();
    sound.playBattleMusic();
    const overlay = document.getElementById('battle-overlay');
    overlay.classList.remove('hidden', 'fury-active');
    document.getElementById('battle-stage-label').textContent = stage.short;
    document.getElementById('btn-battle-speed').textContent = '1x';
    document.getElementById('btn-battle-speed').classList.remove('fast');
    document.getElementById('boss-hp-wrap').classList.add('hidden');
    document.getElementById('battle-banner').classList.add('hidden');

    const checkpoint = this.store.getStageProgress(stage.id);
    const canvas = document.getElementById('battle-canvas');
    this.battle = new BattleEngine(canvas, this.store, stage, checkpoint, {
      onHud: (h) => this.updateBattleHud(h),
      onBanner: (text) => {
        const el = document.getElementById('battle-banner');
        if (!text) el.classList.add('hidden');
        else { el.textContent = text; el.classList.remove('hidden'); }
      },
      onSkillsChange: (perks) => {
        const strip = document.getElementById('battle-skills-strip');
        strip.innerHTML = '';
        Object.entries(perks).forEach(([id, lv]) => {
          const pDef = PERKS.find((p) => p.id === id);
          const icon = pDef ? pDef.icon : 'sword';
          const slot = document.createElement('div');
          slot.className = 'skill-slot';
          slot.innerHTML = `<img src="${getIconUrl(icon)}" alt="" /><span>${lv >= 6 ? '★' : lv}</span>`;
          strip.appendChild(slot);
        });
      },
      onLevelUp: (choices) => {
        this.renderPerkChoices(choices);
        document.getElementById('modal-levelup').classList.remove('hidden');
      },
      onFinish: (res) => {
        this.nextStageToLaunch = res.nextStage || null;
        document.getElementById('summary-title').textContent = res.victory ? 'Карта пройдена!' : res.retreated ? 'Точка сохранена' : 'Поражение';
        document.getElementById('summary-sub').textContent = res.victory
          ? `Босс повержен! Убито мобов: ${res.kills}`
          : `Убито мобов: ${res.kills}. Прокачай героя и открой кейсы!`;
        document.getElementById('summary-rewards').innerHTML = `
          <div class="reward-box"><img src="${getIconUrl('emerald')}" alt="" /><strong>+${formatNum(res.emeralds)}</strong><span>Изумруды</span></div>
          <div class="reward-box"><img src="${getIconUrl('ore')}" alt="" /><strong>+${formatNum(res.ore)}</strong><span>Руда</span></div>
          <div class="reward-box"><img src="${getIconUrl('case_wood')}" alt="" /><strong>+${res.casesCount}</strong><span>Кейсы</span></div>
        `;
        const cpNote = document.getElementById('summary-checkpoint-note');
        if (!res.victory && res.checkpoint && res.checkpoint.elapsed >= 5) {
          cpNote.textContent = `Точка сохранения: ${formatTime(res.checkpoint.elapsed)} / 06:00 — продолжишь с этого места!`;
          cpNote.classList.remove('hidden');
        } else {
          cpNote.classList.add('hidden');
        }

        const nextBtn = document.getElementById('btn-summary-next');
        if (res.victory && res.nextStage) {
          nextBtn.textContent = `Далее: ${res.nextStage.name} →`;
          nextBtn.classList.remove('hidden');
        } else {
          nextBtn.classList.add('hidden');
        }

        document.getElementById('btn-summary-close').textContent = res.victory ? 'На базу' : 'На базу и прокачаться';
        document.getElementById('modal-summary').classList.remove('hidden');
      },
    });
  }

  renderPerkChoices(choices) {
    const list = document.getElementById('perk-choices');
    list.innerHTML = '';
    choices.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perk-card${p.isEvo ? ' evo' : ''}`;
      const tierTag = p.isNewTier && p.minLevel >= 3 ? ` • НОВОЕ` : '';
      const lvLabel = p.isEvo ? '★ ЭВОЛЮЦИЯ' : `Ур. ${p.curLv || 0} → ${p.nextLv || 1}${tierTag}`;
      btn.innerHTML = `
        <img src="${getIconUrl(p.icon)}" alt="" />
        <div>
          <strong>${p.name} <small style="color:${p.isEvo ? '#9333EA' : p.isNewTier ? '#EA580C' : '#167A34'};font-size:10px;">${lvLabel}</small></strong>
          <span>${p.desc}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        sound.click();
        document.getElementById('modal-levelup').classList.add('hidden');
        if (this.battle) this.battle.applyPerk(p.id);
      });
      list.appendChild(btn);
    });
  }

  openDevModal() {
    sound.click();
    if (this.battle && this.battle.running) {
      this.battle.setPaused(true);
      this.switchDevTab('battle');
    } else {
      this.switchDevTab('base');
    }
    this.renderDevBattleState();
    document.getElementById('modal-dev').classList.remove('hidden');
  }

  closeDevModal() {
    document.getElementById('modal-dev').classList.add('hidden');
    const levelModalOpen = !document.getElementById('modal-levelup').classList.contains('hidden');
    const pauseModalOpen = !document.getElementById('modal-pause').classList.contains('hidden');
    if (this.battle && this.battle.running && !levelModalOpen && !pauseModalOpen) {
      this.battle.setPaused(false);
    }
  }

  switchDevTab(tab) {
    document.querySelectorAll('.dev-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.devTab === tab));
    document.getElementById('dev-panel-base').classList.toggle('hidden', tab !== 'base');
    document.getElementById('dev-panel-battle').classList.toggle('hidden', tab !== 'battle');
    if (tab === 'battle') this.renderDevBattleState();
  }

  renderDevBattleState() {
    const active = !!(this.battle && this.battle.running);
    document.getElementById('dev-battle-inactive').classList.toggle('hidden', active);
    document.getElementById('dev-battle-controls').classList.toggle('hidden', !active);
    if (!active) return;

    const godBtn = document.getElementById('dev-god-mode');
    godBtn.textContent = this.battle.godMode ? '🛡 Бессмертие: ВКЛ' : '🛡 Бессмертие: ВЫКЛ';
    godBtn.classList.toggle('btn-diamond', this.battle.godMode);
    godBtn.classList.toggle('btn-oak', !this.battle.godMode);

    document.querySelectorAll('.dev-spd-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.spd) === this.battle.speedMult);
    });

    const grid = document.getElementById('dev-skills-grid');
    grid.innerHTML = '';
    PERKS.forEach((p) => {
      const lv = this.battle.perks[p.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dev-skill-btn';
      if (p.stageId && p.stageId === this.battle.stage.id) {
        btn.style.background = '#EDE9FE';
        btn.style.borderColor = '#7C3AED';
      }
      btn.innerHTML = `
        <img src="${getIconUrl(p.icon)}" alt="" />
        <span>${p.name.split(' ')[0]}</span>
        <strong>${lv >= 6 ? '★' : lv}</strong>
      `;
      btn.addEventListener('click', () => {
        this.battle.devGivePerk(p.id);
        sound.click();
        this.renderDevBattleState();
      });
      grid.appendChild(btn);
    });
  }

  updateBattleHud(h) {
    const left = Math.max(0, h.duration - h.elapsed);
    document.getElementById('battle-timer').textContent = h.boss ? 'БОСС' : formatTime(left);
    document.getElementById('battle-emeralds').textContent = formatNum(h.loot.emeralds);
    document.getElementById('battle-ore').textContent = formatNum(h.loot.ore);
    document.getElementById('battle-cases').textContent = formatNum(h.casesCount);

    const xpPct = Math.min(100, (h.xp / Math.max(1, h.xpNeed)) * 100);
    document.getElementById('battle-xp-fill').style.width = `${xpPct}%`;
    document.getElementById('battle-level-text').textContent = `Ур. ${h.level}`;

    // Combo & Fury
    const comboEl = document.getElementById('battle-combo-badge');
    if (h.combo >= 2) {
      comboEl.textContent = `×${h.combo}`;
      comboEl.classList.remove('hidden');
    } else {
      comboEl.classList.add('hidden');
    }
    document.getElementById('battle-fury-fill').style.width = `${Math.min(100, h.fury)}%`;
    document.getElementById('battle-fury-text').textContent = h.furyActive ? '🔥 ЯРОСТЬ!' : `ЯРОСТЬ ${Math.round(h.fury)}%`;
    document.getElementById('battle-overlay').classList.toggle('fury-active', !!h.furyActive);
    document.getElementById('battle-next-milestone').textContent = h.milestone;

    // Dash cooldown fill & countdown text
    const dashBtn = document.getElementById('btn-battle-dash');
    dashBtn.classList.toggle('cooling', h.dashPct > 0);
    dashBtn.disabled = h.dashPct > 0;
    document.getElementById('dash-cd-fill').style.height = `${Math.round(h.dashPct * 100)}%`;
    dashBtn.querySelector('.dash-label').innerHTML = h.dashSec > 0.05
      ? `${h.dashSec.toFixed(1)}с`
      : '⚡<br>РЫВОК';

    const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100));
    const hpFill = document.getElementById('battle-hp-fill');
    hpFill.style.width = `${hpPct}%`;
    hpFill.classList.toggle('low', hpPct < 32);
    document.getElementById('battle-overlay').classList.toggle('low-hp', hpPct < 32);
    document.getElementById('battle-hp-text').textContent = `${Math.ceil(h.hp)} / ${h.maxHp}`;

    const bossWrap = document.getElementById('boss-hp-wrap');
    if (h.boss) {
      bossWrap.classList.remove('hidden');
      document.getElementById('boss-name-label').textContent = h.boss.name;
      document.getElementById('boss-hp-fill').style.width = `${Math.max(0, (h.boss.hp / h.boss.maxHp) * 100)}%`;
    } else {
      bossWrap.classList.add('hidden');
    }
  }
}
