import {
  BUILDINGS,
  CASES,
  HERO_UPGRADES,
  PETS,
  QUEST_TEMPLATES,
  RARITIES,
  SLOTS,
  SLOT_ORDER,
  STAGES,
  getPassiveBonus,
} from './config.js';

const SAVE_KEY = 'craftbase_save_v2';
const LEGACY_KEY = 'craftbase_save_v1';

function createDefaultState() {
  return {
    version: 2,
    emeralds: 60,
    ore: 12,
    tickets: 3,
    freeCases: {
      wood: 1,
      iron: 0,
      diamond: 0,
      mythic: 0,
    },
    selectedStageId: 'meadow',
    difficulty: 'normal',
    clearedStages: [],
    stageProgress: {},
    unlockedPets: [],
    petLevels: {},
    activePetId: null,
    stats: {
      kills: 0,
      miniBosses: 0,
      casesOpened: 0,
      buildingsUpgraded: 0,
      maxCombo: 0,
      dashesUsed: 0,
      minigamesPlayed: 0,
      stagesCleared: 0,
    },
    questIndex: 0,
    buildings: {
      keep: 1,
      farm: 1,
      mine: 1,
      smithy: 1,
      enchant: 0,
    },
    heroUpgrades: {
      atk: 0,
      hp: 0,
      spd: 0,
      crit: 0,
      magnet: 0,
    },
    equipped: {
      weapon: 'item_starter_sword',
      armor: null,
      helmet: null,
      amulet: null,
    },
    inventory: [
      { id: 'item_starter_sword', slot: 'weapon', tier: 0 },
    ],
    nextItemSeq: 1,
    storedEmeralds: 0,
    storedOre: 0,
    lastSavedAt: Date.now(),
    muted: false,
    freeMineReadyAt: 0,
    devButtonHidden: false,
  };
}

class GameStore {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
    this.offlineReport = null;
    this.computeOfflineEarnings();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.save();
    for (const fn of this.listeners) fn(this.state);
  }

  load() {
    const base = createDefaultState();
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const merged = {
        ...base,
        ...parsed,
        version: 2,
        freeCases: { ...base.freeCases, ...(parsed.freeCases || {}) },
        buildings: { ...base.buildings, ...(parsed.buildings || {}) },
        heroUpgrades: { ...base.heroUpgrades, ...(parsed.heroUpgrades || {}) },
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        stageProgress: { ...(parsed.stageProgress || {}) },
        unlockedPets: Array.isArray(parsed.unlockedPets) ? parsed.unlockedPets : [],
        petLevels: { ...(parsed.petLevels || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        inventory: Array.isArray(parsed.inventory) && parsed.inventory.length
          ? parsed.inventory
          : base.inventory,
      };
      if (parsed.chests && parsed.chests > 0) {
        merged.freeCases.wood = (merged.freeCases.wood || 0) + parsed.chests;
      }
      if (!STAGES.some((s) => s.id === merged.selectedStageId)) {
        merged.selectedStageId = STAGES[0].id;
      }
      return merged;
    } catch {
      return base;
    }
  }

  save() {
    this.state.lastSavedAt = Date.now();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
  }

  reset() {
    this.state = createDefaultState();
    this.offlineReport = null;
    this.emit();
  }

  getPassiveRates() {
    const keep = this.state.buildings.keep;
    const farm = this.state.buildings.farm;
    const mine = this.state.buildings.mine;
    const keepMult = 1 + (keep - 1) * 0.28;
    const emPerSec = farm * 0.22 * keepMult;
    const orePerSec = mine * 0.08 * keepMult;
    const capSec = 3600 * (2 + keep * 0.35);
    return {
      emPerSec,
      orePerSec,
      capEmeralds: Math.max(120, Math.floor(emPerSec * capSec)),
      capOre: Math.max(40, Math.floor(orePerSec * capSec)),
    };
  }

  computeOfflineEarnings() {
    const now = Date.now();
    const elapsedSec = Math.min(3 * 3600, Math.max(0, (now - (this.state.lastSavedAt || now)) / 1000));
    if (elapsedSec < 25) return;
    const { emPerSec, orePerSec, capEmeralds, capOre } = this.getPassiveRates();
    const gainEm = Math.floor(Math.min(capEmeralds - this.state.storedEmeralds, emPerSec * elapsedSec));
    const gainOre = Math.floor(Math.min(capOre - this.state.storedOre, orePerSec * elapsedSec));
    if (gainEm >= 10 || gainOre >= 3) {
      this.state.storedEmeralds = Math.min(capEmeralds, this.state.storedEmeralds + Math.max(0, gainEm));
      this.state.storedOre = Math.min(capOre, this.state.storedOre + Math.max(0, gainOre));
      this.offlineReport = { elapsedSec, emeralds: Math.max(0, gainEm), ore: Math.max(0, gainOre) };
    }
  }

  tickPassive(dtSec) {
    const { emPerSec, orePerSec, capEmeralds, capOre } = this.getPassiveRates();
    this.state.storedEmeralds = Math.min(capEmeralds, this.state.storedEmeralds + emPerSec * dtSec);
    this.state.storedOre = Math.min(capOre, this.state.storedOre + orePerSec * dtSec);
  }

  collectStored() {
    const em = Math.floor(this.state.storedEmeralds);
    const ore = Math.floor(this.state.storedOre);
    if (em <= 0 && ore <= 0) return { emeralds: 0, ore: 0 };
    this.state.emeralds += em;
    this.state.ore += ore;
    this.state.storedEmeralds -= em;
    this.state.storedOre -= ore;
    this.emit();
    return { emeralds: em, ore };
  }

  getBuildingCost(id) {
    const def = BUILDINGS.find((b) => b.id === id);
    const lv = this.state.buildings[id] || 0;
    if (!def || lv >= def.maxLv) return null;
    const scale = Math.pow(def.mult, id === 'keep' ? lv - 1 : lv);
    return {
      emeralds: Math.floor(def.baseEmerald * scale),
      ore: Math.floor(def.baseOre * scale),
    };
  }

  upgradeBuilding(id) {
    const cost = this.getBuildingCost(id);
    if (!cost) return false;
    if (this.state.emeralds < cost.emeralds || this.state.ore < cost.ore) return false;
    this.state.emeralds -= cost.emeralds;
    this.state.ore -= cost.ore;
    this.state.buildings[id] = (this.state.buildings[id] || 0) + 1;
    this.state.stats.buildingsUpgraded = (this.state.stats.buildingsUpgraded || 0) + 1;
    if (id === 'keep') {
      this.state.tickets += 1;
      this.state.freeCases.wood = (this.state.freeCases.wood || 0) + 1;
    }
    this.emit();
    return true;
  }

  getHeroUpgradeCost(id) {
    const def = HERO_UPGRADES.find((u) => u.id === id);
    const lv = this.state.heroUpgrades[id] || 0;
    const scale = Math.pow(def.mult, lv);
    return {
      emeralds: Math.floor(def.baseEmerald * scale),
      ore: Math.floor(def.baseOre * scale),
    };
  }

  buyHeroUpgrade(id) {
    const cost = this.getHeroUpgradeCost(id);
    if (this.state.emeralds < cost.emeralds || this.state.ore < cost.ore) return false;
    this.state.emeralds -= cost.emeralds;
    this.state.ore -= cost.ore;
    this.state.heroUpgrades[id] = (this.state.heroUpgrades[id] || 0) + 1;
    this.emit();
    return true;
  }

  getItemById(id) {
    return this.state.inventory.find((i) => i.id === id) || null;
  }

  getItemStatValue(item) {
    if (!item) return 0;
    const def = SLOTS[item.slot];
    const r = RARITIES[item.tier] || RARITIES[0];
    return Math.round(def.base * r.mult);
  }

  getHeroStats() {
    const u = this.state.heroUpgrades;
    const enchantLv = this.state.buildings.enchant || 0;
    const enchantMult = 1 + enchantLv * 0.1;

    let weaponDmg = 0;
    let armorHp = 0;
    let helmetArm = 0;
    let amuletCrit = 0;
    let lifesteal = 0;
    let emeraldBonusPct = 0;
    let atkSpdBonusPct = 0;
    let critDmgBonusPct = 0;

    for (const slot of SLOT_ORDER) {
      const item = this.getItemById(this.state.equipped[slot]);
      if (!item) continue;
      const val = this.getItemStatValue(item);
      if (slot === 'weapon') weaponDmg = val;
      if (slot === 'armor') armorHp = val;
      if (slot === 'helmet') helmetArm = val;
      if (slot === 'amulet') amuletCrit = val;
      const passive = getPassiveBonus(slot, item.tier);
      if (passive) {
        if (passive.key === 'lifesteal') lifesteal += passive.val;
        if (passive.key === 'emeraldBonus') emeraldBonusPct += passive.val;
        if (passive.key === 'atkSpdPct') atkSpdBonusPct += passive.val;
        if (passive.key === 'critDmg') critDmgBonusPct += passive.val;
      }
    }

    const dmg = Math.round((15 + u.atk * 5 + weaponDmg) * enchantMult);
    const maxHp = Math.round((120 + u.hp * 28 + armorHp) * enchantMult);
    const atkSpeed = Number((1.42 * (1 + u.spd * 0.08 + atkSpdBonusPct / 100)).toFixed(2));
    const crit = Math.min(80, 10 + u.crit * 3 + amuletCrit);
    const critMult = 1.9 + critDmgBonusPct / 100;
    const magnet = 86 + u.magnet * 20;
    const armor = helmetArm;
    const xpBonus = 1 + enchantLv * 0.12;
    const oreBonus = 1 + (this.state.buildings.mine - 1) * 0.08;
    const emeraldMult = 1 + emeraldBonusPct / 100;

    return {
      dmg, maxHp, atkSpeed, crit, critMult, magnet, armor,
      moveSpeed: 185, xpBonus, oreBonus, lifesteal, emeraldMult,
    };
  }

  getEquippedTier(slot) {
    const item = this.getItemById(this.state.equipped[slot]);
    return item ? item.tier : -1;
  }

  getTotalFreeCases() {
    return Object.values(this.state.freeCases || {}).reduce((a, b) => a + b, 0);
  }

  isCaseUnlocked(caseDef) {
    if (!caseDef) return false;
    if (this.state.buildings.keep < caseDef.unlockBaseLv) return false;
    if (caseDef.requireStageCleared && !this.state.clearedStages.includes(caseDef.requireStageCleared)) {
      return false;
    }
    return true;
  }

  getEffectiveCaseWeights(caseDef) {
    const boost = Math.max(0, (this.state.buildings.smithy || 1) - 1) * 2;
    const w = [...caseDef.weights];
    if (boost > 0) {
      const topIdx = w.reduce((acc, v, idx) => (v > 0 ? idx : acc), 0);
      const lowIdx = w.findIndex((v) => v > 0);
      if (topIdx > lowIdx) {
        const shift = Math.min(w[lowIdx] * 0.35, boost);
        w[lowIdx] -= shift;
        w[topIdx] += shift;
      }
    }
    return w;
  }

  rollRarityFromCase(caseDef) {
    const weights = this.getEffectiveCaseWeights(caseDef);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return weights.findIndex((v) => v > 0) || 0;
  }

  openCase(caseId, useFree = false) {
    const caseDef = CASES.find((c) => c.id === caseId);
    if (!caseDef) return null;
    if (useFree) {
      if ((this.state.freeCases[caseId] || 0) <= 0) return null;
      this.state.freeCases[caseId] -= 1;
    } else {
      if (!this.isCaseUnlocked(caseDef)) return null;
      if (this.state.emeralds < caseDef.price) return null;
      this.state.emeralds -= caseDef.price;
    }

    const tier = this.rollRarityFromCase(caseDef);
    const slot = SLOT_ORDER[Math.floor(Math.random() * SLOT_ORDER.length)];
    const item = {
      id: `item_${Date.now()}_${this.state.nextItemSeq++}`,
      slot,
      tier,
    };
    this.state.inventory.push(item);

    const cur = this.getItemById(this.state.equipped[slot]);
    let autoEquipped = false;
    if (!cur || item.tier > cur.tier) {
      this.state.equipped[slot] = item.id;
      autoEquipped = true;
    }

    const [minO, maxO] = caseDef.oreBonus;
    const bonusOre = minO + Math.floor(Math.random() * (maxO - minO + 1));
    this.state.ore += bonusOre;
    const bonusTicket = Math.random() < (caseId === 'mythic' ? 0.55 : caseId === 'diamond' ? 0.35 : 0.16) ? 1 : 0;
    this.state.tickets += bonusTicket;
    this.state.stats.casesOpened = (this.state.stats.casesOpened || 0) + 1;

    this.emit();
    return { item, autoEquipped, bonusOre, bonusTicket, caseDef };
  }

  equipItem(itemId) {
    const item = this.getItemById(itemId);
    if (!item) return false;
    this.state.equipped[item.slot] = item.id;
    this.emit();
    return true;
  }

  mergeAll() {
    let merges = 0;
    let changed = true;
    while (changed) {
      changed = false;
      for (const slot of SLOT_ORDER) {
        for (let tier = 0; tier < RARITIES.length - 1; tier++) {
          const matches = this.state.inventory.filter((i) => i.slot === slot && i.tier === tier);
          if (matches.length >= 3) {
            const toRemove = matches.slice(0, 3);
            const removeIds = new Set(toRemove.map((i) => i.id));
            this.state.inventory = this.state.inventory.filter((i) => !removeIds.has(i.id));
            const upgraded = {
              id: `item_${Date.now()}_${this.state.nextItemSeq++}`,
              slot,
              tier: tier + 1,
            };
            this.state.inventory.push(upgraded);
            if (removeIds.has(this.state.equipped[slot]) || !this.state.equipped[slot]) {
              this.state.equipped[slot] = upgraded.id;
            }
            merges += 1;
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }
    if (merges > 0) this.emit();
    return merges;
  }

  isStageUnlocked(stageId) {
    const idx = STAGES.findIndex((s) => s.id === stageId);
    if (idx <= 0) return true;
    const st = STAGES[idx];
    const prev = STAGES[idx - 1];
    return this.state.buildings.keep >= st.unlockBaseLv || this.state.clearedStages.includes(prev.id);
  }

  selectStage(stageId) {
    if (!this.isStageUnlocked(stageId)) return false;
    this.state.selectedStageId = stageId;
    this.emit();
    return true;
  }

  getSelectedStage() {
    return STAGES.find((s) => s.id === this.state.selectedStageId) || STAGES[0];
  }

  getNextStage(stageId) {
    const idx = STAGES.findIndex((s) => s.id === stageId);
    if (idx < 0 || idx >= STAGES.length - 1) return null;
    return STAGES[idx + 1];
  }

  getStageProgress(stageId) {
    return this.state.stageProgress[stageId] || null;
  }

  resetStageProgress(stageId) {
    if (this.state.stageProgress[stageId]) {
      delete this.state.stageProgress[stageId];
      this.emit();
    }
  }

  applyBattleRewards({ stageId, victory, emeralds, ore, droppedCases, tickets, checkpoint }) {
    this.state.emeralds += emeralds;
    this.state.ore += ore;
    this.state.tickets += tickets;
    if (droppedCases) {
      for (const [cid, count] of Object.entries(droppedCases)) {
        if (count > 0) this.state.freeCases[cid] = (this.state.freeCases[cid] || 0) + count;
      }
    }
    if (victory) {
      if (!this.state.clearedStages.includes(stageId)) {
        this.state.clearedStages.push(stageId);
      }
      delete this.state.stageProgress[stageId];
      const next = this.getNextStage(stageId);
      if (next) this.state.selectedStageId = next.id;
    } else if (checkpoint && checkpoint.elapsed >= 5) {
      this.state.stageProgress[stageId] = { ...checkpoint };
    }
    this.emit();
  }

  spendTicketOrFreeMine(minigameId) {
    if (this.state.tickets > 0) {
      this.state.tickets -= 1;
      this.emit();
      return 'ticket';
    }
    if (minigameId === 'mine' && Date.now() >= (this.state.freeMineReadyAt || 0)) {
      this.state.freeMineReadyAt = Date.now() + 30000;
      this.emit();
      return 'free';
    }
    return null;
  }

  grantMinigameRewards({ emeralds = 0, ore = 0, chests = 0 }) {
    this.state.emeralds += emeralds;
    this.state.ore += ore;
    if (chests > 0) this.state.freeCases.wood = (this.state.freeCases.wood || 0) + chests;
    this.state.stats.minigamesPlayed = (this.state.stats.minigamesPlayed || 0) + 1;
    this.emit();
  }

  setDifficulty(diff) {
    if (diff !== 'normal' && diff !== 'heroic') return;
    this.state.difficulty = diff;
    this.emit();
  }

  spendEmeralds(amount) {
    if (this.state.emeralds < amount) return false;
    this.state.emeralds -= amount;
    this.emit();
    return true;
  }

  // ===== PETS =====
  buyPet(petId) {
    const def = PETS.find((p) => p.id === petId);
    if (!def) return false;
    if (this.state.unlockedPets.includes(petId)) return false;
    if (this.state.buildings.keep < def.unlockBaseLv) return false;
    if (this.state.emeralds < def.unlockCost) return false;
    this.state.emeralds -= def.unlockCost;
    this.state.unlockedPets.push(petId);
    this.state.petLevels[petId] = 1;
    if (!this.state.activePetId) this.state.activePetId = petId;
    this.emit();
    return true;
  }

  getPetUpgradeCost(petId) {
    const def = PETS.find((p) => p.id === petId);
    const lv = this.state.petLevels[petId] || 1;
    if (!def || lv >= 10) return null;
    const scale = Math.pow(def.upMult, lv - 1);
    return {
      emeralds: Math.floor(def.upBaseEm * scale),
      ore: Math.floor(def.upBaseOre * scale),
    };
  }

  upgradePet(petId) {
    if (!this.state.unlockedPets.includes(petId)) return false;
    const cost = this.getPetUpgradeCost(petId);
    if (!cost || this.state.emeralds < cost.emeralds || this.state.ore < cost.ore) return false;
    this.state.emeralds -= cost.emeralds;
    this.state.ore -= cost.ore;
    this.state.petLevels[petId] = (this.state.petLevels[petId] || 1) + 1;
    this.emit();
    return true;
  }

  equipPet(petId) {
    if (!this.state.unlockedPets.includes(petId)) return false;
    this.state.activePetId = petId;
    this.emit();
    return true;
  }

  // ===== QUESTS =====
  addBattleStats({ kills = 0, miniBosses = 0, maxCombo = 0, dashesUsed = 0, victory = false }) {
    const s = this.state.stats;
    s.kills = (s.kills || 0) + kills;
    s.miniBosses = (s.miniBosses || 0) + miniBosses;
    s.dashesUsed = (s.dashesUsed || 0) + dashesUsed;
    s.maxCombo = Math.max(s.maxCombo || 0, maxCombo);
    if (victory) s.stagesCleared = (s.stagesCleared || 0) + 1;
    this.save();
  }

  getCurrentQuest() {
    const idx = this.state.questIndex || 0;
    const tpl = QUEST_TEMPLATES[idx % QUEST_TEMPLATES.length];
    const cycle = Math.floor(idx / QUEST_TEMPLATES.length);
    const target = tpl.baseTarget + cycle * tpl.step;
    const current = this.state.stats[tpl.stat] || 0;
    const mult = 1 + cycle * 0.65;
    return {
      index: idx,
      tpl,
      label: `${tpl.label}: ${target}`,
      target,
      current: Math.min(target, current),
      ready: current >= target,
      rewardEm: Math.round(tpl.em * mult),
      rewardOre: Math.round(tpl.ore * mult),
      rewardTicket: tpl.ticket,
      rewardCase: tpl.caseId,
    };
  }

  claimCurrentQuest() {
    const q = this.getCurrentQuest();
    if (!q.ready) return null;
    this.state.emeralds += q.rewardEm;
    this.state.ore += q.rewardOre;
    this.state.tickets += q.rewardTicket;
    if (q.rewardCase) {
      this.state.freeCases[q.rewardCase] = (this.state.freeCases[q.rewardCase] || 0) + 1;
    }
    this.state.questIndex = (this.state.questIndex || 0) + 1;
    this.emit();
    return q;
  }

  toggleMute() {
    this.state.muted = !this.state.muted;
    this.emit();
    return this.state.muted;
  }

  // ===== DEV MODE HELPERS =====
  setDevButtonHidden(hidden) {
    this.state.devButtonHidden = !!hidden;
    this.emit();
  }

  devAddResources(em = 1000, ore = 500, tickets = 10) {
    this.state.emeralds += em;
    this.state.ore += ore;
    this.state.tickets += tickets;
    this.emit();
  }

  devAddAllCases(count = 2) {
    for (const c of CASES) {
      this.state.freeCases[c.id] = (this.state.freeCases[c.id] || 0) + count;
    }
    this.emit();
  }

  devUpgradeKeep(toMax = false) {
    if (toMax) {
      this.state.buildings.keep = 10;
      this.state.buildings.farm = Math.max(this.state.buildings.farm || 0, 8);
      this.state.buildings.mine = Math.max(this.state.buildings.mine || 0, 8);
      this.state.buildings.smithy = Math.max(this.state.buildings.smithy || 0, 8);
      this.state.buildings.enchant = Math.max(this.state.buildings.enchant || 0, 6);
    } else {
      this.state.buildings.keep = Math.min(10, (this.state.buildings.keep || 1) + 1);
    }
    this.emit();
  }

  devUnlockAllStages() {
    if (this.state.buildings.keep < 4) this.state.buildings.keep = 4;
    for (const id of ['meadow', 'birch', 'frost']) {
      if (!this.state.clearedStages.includes(id)) this.state.clearedStages.push(id);
    }
    this.emit();
  }

  devUnlockAllPets() {
    for (const p of PETS) {
      if (!this.state.unlockedPets.includes(p.id)) {
        this.state.unlockedPets.push(p.id);
      }
      this.state.petLevels[p.id] = Math.max(this.state.petLevels[p.id] || 1, 3);
    }
    if (!this.state.activePetId) this.state.activePetId = PETS[0].id;
    this.emit();
  }

  devGrantMythicSet() {
    for (const slot of SLOT_ORDER) {
      const item = {
        id: `dev_${slot}_${Date.now()}_${this.state.nextItemSeq++}`,
        slot,
        tier: 5,
      };
      this.state.inventory.push(item);
      this.state.equipped[slot] = item.id;
    }
    this.emit();
  }

  devCompleteQuest() {
    const q = this.getCurrentQuest();
    this.state.stats[q.tpl.stat] = Math.max(this.state.stats[q.tpl.stat] || 0, q.target);
    this.emit();
  }

  devSimulateOffline(seconds = 3600) {
    this.tickPassive(seconds);
    this.emit();
  }
}

export const store = new GameStore();
