export const RARITIES = [
  { id: 0, rarity: 'Обычный', name: 'Деревянный', nameF: 'Деревянная', short: 'Дерево', color: '#B87E45', frame: '#9AA7B4', bg: '#E6EBF0', mult: 1.0, badgeClass: 'r-badge-0' },
  { id: 1, rarity: 'Необычный', name: 'Каменный', nameF: 'Каменная', short: 'Камень', color: '#34D399', frame: '#34D399', bg: '#D7FBE8', mult: 1.55, badgeClass: 'r-badge-1' },
  { id: 2, rarity: 'Редкий', name: 'Железный', nameF: 'Железная', short: 'Железо', color: '#38BDF8', frame: '#38BDF8', bg: '#D8F1FF', mult: 2.35, badgeClass: 'r-badge-2' },
  { id: 3, rarity: 'Эпический', name: 'Золотой', nameF: 'Золотая', short: 'Золото', color: '#C084FC', frame: '#C084FC', bg: '#F2E5FF', mult: 3.6, badgeClass: 'r-badge-3' },
  { id: 4, rarity: 'Легендарный', name: 'Алмазный', nameF: 'Алмазная', short: 'Алмаз', color: '#FFD43B', frame: '#FFD43B', bg: '#FFF4C4', mult: 5.6, badgeClass: 'r-badge-4' },
  { id: 5, rarity: 'Мифический', name: 'Незеритовый', nameF: 'Незеритовая', short: 'Незерит', color: '#FF4D6D', frame: '#FF4D6D', bg: '#FFE0E7', mult: 8.8, badgeClass: 'r-badge-5' },
];

export const TIERS = RARITIES;

export const getTierLabel = (tierIdx, slot) => {
  const t = RARITIES[tierIdx] || RARITIES[0];
  return slot === 'armor' ? t.nameF : t.name;
};

export const getPassiveBonus = (slot, tierIdx) => {
  if (tierIdx < 3) return null;
  const lvl = tierIdx - 2; // 1 = Epic, 2 = Legendary, 3 = Mythic
  if (slot === 'weapon') return { key: 'lifesteal', val: lvl * 3, label: `+${lvl * 3}% вампиризм` };
  if (slot === 'armor') return { key: 'emeraldBonus', val: lvl * 12, label: `+${lvl * 12}% изумруды` };
  if (slot === 'helmet') return { key: 'atkSpdPct', val: lvl * 8, label: `+${lvl * 8}% скорость` };
  return { key: 'critDmg', val: lvl * 20, label: `+${lvl * 20}% сила крита` };
};

export const CASES = [
  {
    id: 'wood',
    name: 'Деревянный кейс',
    icon: 'case_wood',
    price: 120,
    bg: '#EAD6BC',
    unlockBaseLv: 1,
    requireStageCleared: null,
    weights: [68, 28, 4, 0, 0, 0],
    oreBonus: [4, 8],
  },
  {
    id: 'iron',
    name: 'Железный кейс',
    icon: 'case_iron',
    price: 450,
    bg: '#DCE8F5',
    unlockBaseLv: 3,
    requireStageCleared: null,
    weights: [0, 58, 34, 8, 0, 0],
    oreBonus: [10, 20],
  },
  {
    id: 'diamond',
    name: 'Алмазный кейс',
    icon: 'case_diamond',
    price: 2200,
    bg: '#D2FAFF',
    unlockBaseLv: 5,
    requireStageCleared: 'birch',
    weights: [0, 0, 54, 36, 10, 0],
    oreBonus: [24, 42],
  },
  {
    id: 'mythic',
    name: 'Незеритовый кейс',
    icon: 'case_mythic',
    price: 9500,
    bg: '#FFE0E7',
    unlockBaseLv: 7,
    requireStageCleared: 'frost',
    weights: [0, 0, 0, 55, 37, 8],
    oreBonus: [50, 90],
  },
];

export const DIFFICULTIES = {
  normal: { id: 'normal', label: 'Обычный', hpMult: 1.0, dmgMult: 1.0, rewardMult: 1.0, caseBonus: 0 },
  heroic: { id: 'heroic', label: 'Героический ×1.65', hpMult: 1.75, dmgMult: 1.35, rewardMult: 1.65, caseBonus: 0.25 },
};

export const PETS = [
  {
    id: 'wolf',
    name: 'Пиксельный Волк',
    icon: 'pet_wolf',
    unlockBaseLv: 1,
    unlockCost: 220,
    desc: 'Бросается на врагов, кусает и накладывает кровоток',
    upBaseEm: 110,
    upBaseOre: 20,
    upMult: 1.65,
  },
  {
    id: 'allay',
    name: 'Аллей-Фея',
    icon: 'pet_allay',
    unlockBaseLv: 3,
    unlockCost: 950,
    desc: 'Собирает опыт вокруг и лечит +4% ОЗ каждые 7с',
    upBaseEm: 260,
    upBaseOre: 45,
    upMult: 1.68,
  },
  {
    id: 'mini_golem',
    name: 'Мини-Голем',
    icon: 'pet_golem',
    unlockBaseLv: 5,
    unlockCost: 3200,
    desc: 'Кидает валуны по площади, отбрасывая толпу',
    upBaseEm: 650,
    upBaseOre: 110,
    upMult: 1.72,
  },
];

export const QUEST_TEMPLATES = [
  { id: 'kills', label: 'Убить мобов', stat: 'kills', baseTarget: 25, step: 35, em: 55, ore: 10, ticket: 0, caseId: 'wood' },
  { id: 'dashes', label: 'Сделать рывков', stat: 'dashesUsed', baseTarget: 5, step: 6, em: 55, ore: 8, ticket: 1, caseId: null },
  { id: 'combo', label: 'Набить комбо', stat: 'maxCombo', baseTarget: 15, step: 12, em: 75, ore: 12, ticket: 0, caseId: null, isRecord: true },
  { id: 'cases', label: 'Открыть кейсов', stat: 'casesOpened', baseTarget: 1, step: 2, em: 80, ore: 14, ticket: 1, caseId: 'wood' },
  { id: 'buildings', label: 'Улучшить постройки', stat: 'buildingsUpgraded', baseTarget: 2, step: 3, em: 95, ore: 18, ticket: 0, caseId: null },
  { id: 'miniboss', label: 'Победить мини-боссов', stat: 'miniBosses', baseTarget: 1, step: 2, em: 120, ore: 24, ticket: 1, caseId: 'iron' },
  { id: 'minigame', label: 'Сыграть мини-игр', stat: 'minigamesPlayed', baseTarget: 1, step: 2, em: 75, ore: 14, ticket: 1, caseId: null },
];

export const EVOLUTIONS = {
  sword: { id: 'sword', name: 'Клинок Края', icon: 'sword', desc: 'Удар 360° + волна по врагам!' },
  shield: { id: 'shield', name: 'Эгида Титана', icon: 'shield', desc: '2 заряда щита + мощный взрыв!' },
  bow: { id: 'bow', name: 'Штормовой Арбалет', icon: 'bow', desc: 'Стрелы пробивают 3 врагов насквозь!' },
  lightning: { id: 'lightning', name: 'Гнев Зевса', icon: 'lightning', desc: 'Цепная молния бьёт 4 цели + стан!' },
  comet: { id: 'comet', name: 'Метеоритный Дождь', icon: 'comet', desc: 'Обрушивает 4 кометы с огненным следом!' },
  summon: { id: 'summon', name: 'Легион Базы', icon: 'summon', desc: '5 элитных рыцарей с ударом по площади!' },
  pickaxes: { id: 'pickaxes', name: 'Незеритовый Вихрь', icon: 'pickaxe', desc: '6 кирок сбивают вражеские снаряды!' },
  fire: { id: 'fire', name: 'Инферно', icon: 'fire', desc: 'Двойная огненная нова с огромным радиусом!' },
  frost_nova: { id: 'frost_nova', name: 'Абсолютный Ноль', icon: 'frost_nova', desc: 'Замораживает всех + 10 ледяных осколков!' },
  tnt_barrage: { id: 'tnt_barrage', name: 'Ядерный ТНТ', icon: 'tnt_barrage', desc: '3 мега-динамита с огромным взрывом!' },
};

export const BASE_TIER_NAMES = [
  'Деревянная',
  'Каменная',
  'Железная',
  'Золотая',
  'Алмазная',
  'Мифическая',
];

export const SLOTS = {
  weapon: { id: 'weapon', label: 'Меч', stat: 'dmg', statLabel: 'Урон', base: 9 },
  armor: { id: 'armor', label: 'Броня', stat: 'hp', statLabel: 'ОЗ', base: 42 },
  helmet: { id: 'helmet', label: 'Шлем', stat: 'armor', statLabel: 'Защ', base: 3 },
  amulet: { id: 'amulet', label: 'Амулет', stat: 'crit', statLabel: 'Крит%', base: 4 },
};

export const SLOT_ORDER = ['weapon', 'armor', 'helmet', 'amulet'];

// 4 vivid 6-minute maps (360s), each with 2 Mini-Bosses (2:00 & 4:00) + Final Boss (6:00)
export const STAGES = [
  {
    id: 'meadow',
    name: 'Солнечный Луг',
    short: 'Луг',
    duration: 360,
    unlockBaseLv: 1,
    swatch: '#63C74D',
    desc: 'Слизни, зомби, скелеты и криперы',
    biome: 'meadow',
    enemyHpScale: 1.85,
    enemyDmgScale: 1.48,
    rewardScale: 1.0,
    miniBoss1: { type: 'slime_king', name: 'Гигантский Слизень', hp: 760, dmg: 20, speed: 74, scale: 1.75, caseDrop: 'wood' },
    miniBoss2: { type: 'zombie', name: 'Железный Зомби', hp: 1450, dmg: 25, speed: 80, scale: 1.85, caseDrop: 'wood' },
    boss: { type: 'slime_king', name: 'Король Слизней', hp: 2850, dmg: 31, speed: 82, scale: 2.35, caseDrop: 'iron' },
    pool: [
      { t: 0, mobs: ['slime', 'zombie'] },
      { t: 30, mobs: ['slime', 'zombie', 'skeleton'] },
      { t: 55, mobs: ['zombie', 'skeleton', 'spider', 'shield_zombie'] },
      { t: 100, mobs: ['zombie', 'skeleton', 'spider', 'creeper', 'witch'] },
      { t: 145, mobs: ['shield_zombie', 'skeleton', 'spider', 'creeper', 'enderman', 'witch'] },
    ],
  },
  {
    id: 'birch',
    name: 'Золотой Лес',
    short: 'Лес',
    duration: 360,
    unlockBaseLv: 2,
    swatch: '#E6B84C',
    desc: 'Пауки, криперы и древний голем',
    biome: 'birch',
    enemyHpScale: 3.5,
    enemyDmgScale: 2.05,
    rewardScale: 2.2,
    miniBoss1: { type: 'spider', name: 'Королева Пауков', hp: 1380, dmg: 26, speed: 96, scale: 1.8, caseDrop: 'wood' },
    miniBoss2: { type: 'skeleton', name: 'Скелет-Командир', hp: 2250, dmg: 30, speed: 84, scale: 1.9, caseDrop: 'iron' },
    boss: { type: 'golem', name: 'Древний Голем', hp: 4400, dmg: 37, speed: 74, scale: 2.4, caseDrop: 'iron' },
    pool: [
      { t: 0, mobs: ['slime', 'spider', 'shield_zombie'] },
      { t: 45, mobs: ['zombie', 'spider', 'skeleton', 'witch'] },
      { t: 125, mobs: ['skeleton', 'spider', 'creeper', 'enderman'] },
      { t: 225, mobs: ['shield_zombie', 'skeleton', 'creeper', 'witch', 'enderman'] },
    ],
  },
  {
    id: 'frost',
    name: 'Ледяные Пики',
    short: 'Пики',
    duration: 360,
    unlockBaseLv: 3,
    swatch: '#5CE1FF',
    desc: 'Снежные големы и повелитель вьюги',
    biome: 'frost',
    enemyHpScale: 5.6,
    enemyDmgScale: 2.75,
    rewardScale: 4.5,
    miniBoss1: { type: 'frost_skeleton', name: 'Ледяной Скелет', hp: 2150, dmg: 32, speed: 86, scale: 1.85, caseDrop: 'iron' },
    miniBoss2: { type: 'snow_golem', name: 'Снежный Голем', hp: 3400, dmg: 38, speed: 78, scale: 2.0, caseDrop: 'iron' },
    boss: { type: 'ice_lord', name: 'Повелитель Вьюги', hp: 6500, dmg: 45, speed: 82, scale: 2.45, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['slime', 'frost_skeleton', 'shield_zombie'] },
      { t: 55, mobs: ['frost_skeleton', 'spider', 'witch'] },
      { t: 135, mobs: ['frost_skeleton', 'creeper', 'snow_golem', 'enderman'] },
      { t: 230, mobs: ['frost_skeleton', 'snow_golem', 'creeper', 'enderman', 'witch'] },
    ],
  },
  {
    id: 'nether',
    name: 'Лавовый Форт',
    short: 'Форт',
    duration: 360,
    unlockBaseLv: 4,
    swatch: '#E04632',
    desc: 'Пиглины, ифриты и владыка Незера',
    biome: 'nether',
    enemyHpScale: 8.4,
    enemyDmgScale: 3.5,
    rewardScale: 9.0,
    miniBoss1: { type: 'piglin', name: 'Брутальный Пиглин', hp: 3200, dmg: 39, speed: 90, scale: 1.9, caseDrop: 'diamond' },
    miniBoss2: { type: 'blaze', name: 'Огненный Ифрит', hp: 4900, dmg: 44, speed: 90, scale: 2.0, caseDrop: 'diamond' },
    boss: { type: 'nether_lord', name: 'Владыка Незера', hp: 9200, dmg: 54, speed: 84, scale: 2.5, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['piglin', 'shield_zombie'] },
      { t: 48, mobs: ['piglin', 'skeleton', 'blaze', 'witch'] },
      { t: 130, mobs: ['piglin', 'blaze', 'creeper', 'enderman'] },
      { t: 225, mobs: ['piglin', 'blaze', 'creeper', 'enderman', 'witch'] },
    ],
  },
  // ===== 10 NEW LEVELS (5–14) =====
  {
    id: 'desert', name: 'Песчаный Храм', short: 'Храм', duration: 360, unlockBaseLv: 5, swatch: '#F4D35E',
    desc: 'Кадавры, скорпионы и фараон пустыни', biome: 'desert',
    enemyHpScale: 12.2, enemyDmgScale: 4.35, rewardScale: 15.5,
    miniBoss1: { type: 'husk', name: 'Песчаный Страж', hp: 4500, dmg: 46, speed: 86, scale: 1.9, caseDrop: 'iron' },
    miniBoss2: { type: 'spider', name: 'Скорпион Пустыни', hp: 6900, dmg: 52, speed: 98, scale: 1.95, caseDrop: 'diamond' },
    boss: { type: 'pharaoh', name: 'Фараон Пустыни', hp: 13200, dmg: 62, speed: 84, scale: 2.5, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['husk', 'skeleton'] },
      { t: 50, mobs: ['husk', 'spider', 'skeleton', 'witch'] },
      { t: 135, mobs: ['husk', 'spider', 'creeper', 'witch'] },
      { t: 230, mobs: ['husk', 'skeleton', 'spider', 'creeper', 'witch'] },
    ],
  },
  {
    id: 'mushroom', name: 'Грибной Остров', short: 'Грибы', duration: 360, unlockBaseLv: 6, swatch: '#C084FC',
    desc: 'Споровые слизни и грибной титан', biome: 'mushroom',
    enemyHpScale: 17.5, enemyDmgScale: 5.3, rewardScale: 25.0,
    miniBoss1: { type: 'spore_slime', name: 'Гигантский Мухомор', hp: 6400, dmg: 54, speed: 82, scale: 1.95, caseDrop: 'iron' },
    miniBoss2: { type: 'witch', name: 'Споровая Ведьма', hp: 9800, dmg: 60, speed: 84, scale: 1.95, caseDrop: 'diamond' },
    boss: { type: 'mushroom_titan', name: 'Грибной Титан', hp: 18800, dmg: 72, speed: 80, scale: 2.5, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['spore_slime', 'mushroom_cow'] },
      { t: 50, mobs: ['spore_slime', 'mushroom_cow', 'witch'] },
      { t: 135, mobs: ['spore_slime', 'witch', 'creeper', 'enderman'] },
      { t: 230, mobs: ['spore_slime', 'mushroom_cow', 'witch', 'creeper', 'enderman'] },
    ],
  },
  {
    id: 'jungle', name: 'Храм Джунглей', short: 'Джунгли', duration: 360, unlockBaseLv: 7, swatch: '#22C55E',
    desc: 'Ядовитые пауки и идол джунглей', biome: 'jungle',
    enemyHpScale: 24.5, enemyDmgScale: 6.4, rewardScale: 39.0,
    miniBoss1: { type: 'jungle_spider', name: 'Ядовитый Паук', hp: 9100, dmg: 63, speed: 100, scale: 1.95, caseDrop: 'diamond' },
    miniBoss2: { type: 'shield_zombie', name: 'Вождь Джунглей', hp: 14000, dmg: 70, speed: 82, scale: 2.0, caseDrop: 'diamond' },
    boss: { type: 'jungle_idol', name: 'Идол Джунглей', hp: 26500, dmg: 82, speed: 78, scale: 2.55, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['jungle_spider', 'zombie'] },
      { t: 50, mobs: ['jungle_spider', 'zombie', 'witch', 'creeper'] },
      { t: 135, mobs: ['jungle_spider', 'shield_zombie', 'witch', 'creeper'] },
      { t: 230, mobs: ['jungle_spider', 'zombie', 'creeper', 'witch', 'shield_zombie'] },
    ],
  },
  {
    id: 'ocean', name: 'Океанский Монумент', short: 'Океан', duration: 360, unlockBaseLv: 8, swatch: '#06B6D4',
    desc: 'Утопленники, стражи и древний страж', biome: 'ocean',
    enemyHpScale: 34.0, enemyDmgScale: 7.7, rewardScale: 60.0,
    miniBoss1: { type: 'drowned', name: 'Капитан Утопленников', hp: 12800, dmg: 74, speed: 86, scale: 1.95, caseDrop: 'diamond' },
    miniBoss2: { type: 'guardian', name: 'Призмариновый Страж', hp: 19500, dmg: 82, speed: 82, scale: 2.0, caseDrop: 'diamond' },
    boss: { type: 'elder_guardian', name: 'Древний Страж', hp: 37500, dmg: 96, speed: 78, scale: 2.55, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['drowned', 'frost_skeleton'] },
      { t: 50, mobs: ['drowned', 'guardian', 'frost_skeleton'] },
      { t: 135, mobs: ['drowned', 'guardian', 'witch', 'snow_golem'] },
      { t: 230, mobs: ['drowned', 'guardian', 'frost_skeleton', 'witch', 'snow_golem'] },
    ],
  },
  {
    id: 'mansion', name: 'Тёмный Особняк', short: 'Особняк', duration: 360, unlockBaseLv: 9, swatch: '#6D28D9',
    desc: 'Поборники, вызыватели и архивызыватель', biome: 'mansion',
    enemyHpScale: 47.0, enemyDmgScale: 9.2, rewardScale: 90.0,
    miniBoss1: { type: 'vindicator', name: 'Мясник-Поборник', hp: 17800, dmg: 86, speed: 94, scale: 1.95, caseDrop: 'diamond' },
    miniBoss2: { type: 'evoker', name: 'Тёмный Маг', hp: 27500, dmg: 96, speed: 84, scale: 2.0, caseDrop: 'mythic' },
    boss: { type: 'arch_evoker', name: 'Архивызыватель', hp: 52000, dmg: 112, speed: 84, scale: 2.55, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['vindicator', 'shield_zombie'] },
      { t: 50, mobs: ['vindicator', 'evoker', 'witch'] },
      { t: 135, mobs: ['vindicator', 'evoker', 'shield_zombie', 'enderman'] },
      { t: 230, mobs: ['vindicator', 'evoker', 'witch', 'shield_zombie', 'enderman'] },
    ],
  },
  {
    id: 'amethyst', name: 'Аметистовая Жеода', short: 'Жеода', duration: 360, unlockBaseLv: 10, swatch: '#E879F9',
    desc: 'Кристальные слизни и аметистовый колосс', biome: 'amethyst',
    enemyHpScale: 64.0, enemyDmgScale: 11.0, rewardScale: 135.0,
    miniBoss1: { type: 'crystal_slime', name: 'Кристальный Слизень', hp: 24500, dmg: 100, speed: 88, scale: 2.0, caseDrop: 'diamond' },
    miniBoss2: { type: 'evoker', name: 'Аметистовый Маг', hp: 38000, dmg: 112, speed: 86, scale: 2.05, caseDrop: 'mythic' },
    boss: { type: 'amethyst_golem', name: 'Аметистовый Колосс', hp: 72000, dmg: 128, speed: 78, scale: 2.6, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['crystal_slime', 'enderman'] },
      { t: 50, mobs: ['crystal_slime', 'guardian', 'enderman'] },
      { t: 135, mobs: ['crystal_slime', 'guardian', 'blaze', 'evoker'] },
      { t: 230, mobs: ['crystal_slime', 'enderman', 'guardian', 'blaze', 'evoker'] },
    ],
  },
  {
    id: 'basalt', name: 'Базальтовые Дельты', short: 'Дельты', duration: 360, unlockBaseLv: 11, swatch: '#F97316',
    desc: 'Магмакубы, ифриты и магмовый владыка', biome: 'basalt',
    enemyHpScale: 88.0, enemyDmgScale: 13.0, rewardScale: 200.0,
    miniBoss1: { type: 'magma_cube', name: 'Мега-Магмакуб', hp: 34000, dmg: 116, speed: 86, scale: 2.05, caseDrop: 'diamond' },
    miniBoss2: { type: 'blaze', name: 'Пылающий Капитан', hp: 52000, dmg: 128, speed: 92, scale: 2.1, caseDrop: 'mythic' },
    boss: { type: 'magma_lord', name: 'Магмовый Владыка', hp: 98000, dmg: 148, speed: 82, scale: 2.6, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['magma_cube', 'piglin'] },
      { t: 50, mobs: ['magma_cube', 'blaze', 'piglin'] },
      { t: 135, mobs: ['magma_cube', 'blaze', 'creeper', 'vindicator'] },
      { t: 230, mobs: ['magma_cube', 'blaze', 'piglin', 'creeper', 'vindicator'] },
    ],
  },
  {
    id: 'deepdark', name: 'Глубокая Тьма', short: 'Тьма', duration: 360, unlockBaseLv: 12, swatch: '#0D9488',
    desc: 'Скалк-охотники, фантомы и Надзиратель', biome: 'deepdark',
    enemyHpScale: 120.0, enemyDmgScale: 15.5, rewardScale: 295.0,
    miniBoss1: { type: 'sculk_crawler', name: 'Скалк-Охотник', hp: 46500, dmg: 134, speed: 94, scale: 2.0, caseDrop: 'mythic' },
    miniBoss2: { type: 'enderman', name: 'Эхо-Фантом', hp: 72000, dmg: 148, speed: 96, scale: 2.1, caseDrop: 'mythic' },
    boss: { type: 'warden', name: 'Надзиратель', hp: 136000, dmg: 172, speed: 82, scale: 2.65, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['sculk_crawler', 'enderman'] },
      { t: 50, mobs: ['sculk_crawler', 'enderman', 'evoker'] },
      { t: 135, mobs: ['sculk_crawler', 'evoker', 'vindicator', 'drowned'] },
      { t: 230, mobs: ['sculk_crawler', 'enderman', 'evoker', 'vindicator', 'drowned'] },
    ],
  },
  {
    id: 'bastion', name: 'Золотой Бастион', short: 'Бастион', duration: 360, unlockBaseLv: 13, swatch: '#F59E0B',
    desc: 'Визер-рыцари и король пиглинов', biome: 'bastion',
    enemyHpScale: 164.0, enemyDmgScale: 18.5, rewardScale: 430.0,
    miniBoss1: { type: 'wither_skeleton', name: 'Визер-Рыцарь', hp: 64000, dmg: 156, speed: 92, scale: 2.05, caseDrop: 'mythic' },
    miniBoss2: { type: 'piglin', name: 'Золотой Палач', hp: 98000, dmg: 172, speed: 94, scale: 2.15, caseDrop: 'mythic' },
    boss: { type: 'piglin_king', name: 'Король Пиглинов', hp: 185000, dmg: 198, speed: 86, scale: 2.65, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['piglin', 'wither_skeleton'] },
      { t: 50, mobs: ['piglin', 'wither_skeleton', 'blaze'] },
      { t: 135, mobs: ['piglin', 'wither_skeleton', 'magma_cube', 'shield_zombie'] },
      { t: 230, mobs: ['piglin', 'wither_skeleton', 'blaze', 'magma_cube', 'shield_zombie'] },
    ],
  },
  {
    id: 'end_citadel', name: 'Цитадель Края', short: 'Край', duration: 360, unlockBaseLv: 14, swatch: '#A855F7',
    desc: 'Шалкеры, странники и Дракон Края', biome: 'end_citadel',
    enemyHpScale: 225.0, enemyDmgScale: 22.0, rewardScale: 640.0,
    miniBoss1: { type: 'shulker', name: 'Архи-Шалкер', hp: 88000, dmg: 182, speed: 82, scale: 2.1, caseDrop: 'mythic' },
    miniBoss2: { type: 'wither_skeleton', name: 'Визер-Полководец', hp: 135000, dmg: 202, speed: 94, scale: 2.15, caseDrop: 'mythic' },
    boss: { type: 'ender_dragon', name: 'Дракон Края', hp: 260000, dmg: 232, speed: 92, scale: 2.75, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['shulker', 'enderman'] },
      { t: 50, mobs: ['shulker', 'enderman', 'wither_skeleton'] },
      { t: 135, mobs: ['shulker', 'enderman', 'sculk_crawler', 'evoker'] },
      { t: 230, mobs: ['shulker', 'enderman', 'wither_skeleton', 'sculk_crawler', 'evoker'] },
    ],
  },
];

export const getStageIndex = (stageId) => STAGES.findIndex((s) => s.id === stageId);
export const getStagePerks = (stageId) => PERKS.filter((p) => p.stageId === stageId);

export const BUILDINGS = [
  { id: 'keep', name: 'Ратуша', icon: 'keep', maxLv: 15, desc: 'Открывает новые карты, кейсы и мини-игры', baseEmerald: 160, baseOre: 30, mult: 2.05 },
  { id: 'farm', name: 'Пшеничная Ферма', icon: 'farm', maxLv: 20, desc: 'Пассивные изумруды (даже офлайн)', baseEmerald: 60, baseOre: 0, mult: 1.65 },
  { id: 'mine', name: 'Шахта', icon: 'mine', maxLv: 20, desc: 'Пассивная руда и бонус добычи', baseEmerald: 75, baseOre: 0, mult: 1.68 },
  { id: 'smithy', name: 'Кузница', icon: 'smithy', maxLv: 15, desc: 'Увеличивает шанс редких вещей в кейсах', baseEmerald: 110, baseOre: 25, mult: 1.78 },
  { id: 'enchant', name: 'Башня Зачарований', icon: 'enchant', maxLv: 15, desc: '+ОЗ, +Урон героя и быстрее опыт', baseEmerald: 140, baseOre: 35, mult: 1.82 },
];

export const HERO_UPGRADES = [
  { id: 'atk', name: 'Сила удара', icon: 'sword', desc: '+5 урона меча', baseEmerald: 45, baseOre: 8, mult: 1.56 },
  { id: 'hp', name: 'Крепкое здоровье', icon: 'apple', desc: '+28 макс. ОЗ', baseEmerald: 45, baseOre: 8, mult: 1.55 },
  { id: 'spd', name: 'Ловкость рук', icon: 'pickaxe', desc: '+8% скорости атаки', baseEmerald: 65, baseOre: 12, mult: 1.60 },
  { id: 'crit', name: 'Точность крита', icon: 'lightning', desc: '+3% шанса крита', baseEmerald: 75, baseOre: 15, mult: 1.64 },
  { id: 'magnet', name: 'Магнит лута', icon: 'emerald', desc: '+20 к радиусу сбора', baseEmerald: 50, baseOre: 8, mult: 1.55 },
];

export const PERKS = [
  // Tier 1 (available from Level 1)
  { id: 'sword', name: 'Острый клинок', icon: 'sword', desc: '+25% урона меча и шире удар', maxLv: 5, minLevel: 1 },
  { id: 'shield', name: 'Энергощит', icon: 'shield', desc: 'Блокирует удар и отбрасывает врагов', maxLv: 5, minLevel: 1 },
  { id: 'lightning', name: 'Грозовая молния', icon: 'lightning', desc: 'Бьёт случайных врагов сверху', maxLv: 5, minLevel: 1 },
  { id: 'bow', name: 'Зачарованный лук', icon: 'bow', desc: 'Сам стреляет стрелами по врагам', maxLv: 5, minLevel: 1 },
  { id: 'haste', name: 'Зелье скорости', icon: 'boots', desc: '+15% скорость бега и атаки', maxLv: 4, minLevel: 1 },
  { id: 'apple', name: 'Золотое яблоко', icon: 'apple', desc: 'Лечит 35% ОЗ и +25 макс. ОЗ', maxLv: 99, minLevel: 1 },

  // Tier 2 (unlocks at Level 3 — mixes & repeats with Tier 1)
  { id: 'comet', name: 'Огненная Комета', icon: 'comet', desc: 'Обрушивает метеоры с кратером огня', maxLv: 5, minLevel: 3 },
  { id: 'summon', name: 'Призыв Союзников', icon: 'summon', desc: 'Спавнит рыцарей, бьющих мобов', maxLv: 5, minLevel: 3 },
  { id: 'pickaxes', name: 'Крутящиеся кирки', icon: 'pickaxe', desc: 'Кирки вращаются вокруг героя', maxLv: 5, minLevel: 3 },
  { id: 'fire', name: 'Кольцо огня', icon: 'fire', desc: 'Периодически обжигает всех рядом', maxLv: 5, minLevel: 3 },
  { id: 'magnet', name: 'Магнит опыта', icon: 'xp', desc: '+50 радиус притяжения лута', maxLv: 4, minLevel: 3 },

  // Tier 3 (unlocks at Level 5 — mixes & repeats with Tiers 1–2)
  { id: 'frost_nova', name: 'Ледяная Нова', icon: 'frost_nova', desc: 'Замораживает врагов на 1.5с + урон', maxLv: 5, minLevel: 5 },
  { id: 'tnt_barrage', name: 'Бросок ТНТ', icon: 'tnt_barrage', desc: 'Швыряет динамит в толпу врагов', maxLv: 5, minLevel: 5 },
  { id: 'vampirism', name: 'Кровавая Жатва', icon: 'vampirism', desc: '+4% вампиризм и +6% крит', maxLv: 4, minLevel: 5 },

  // ===== 50 NEW ABILITIES (5 PER NEW LEVEL, STAGES 5–14) =====
  // Stage 5: desert
  { id: 'sand_darts', name: 'Песчаные дротики', icon: 'skill_sand_darts', desc: 'Веер острых песчаных игл по врагам', maxLv: 5, minLevel: 4, stageId: 'desert', spec: { archetype: 'ProjectileVolley', primary: '#F4D35E', accent: '#C99A2E', baseCd: 1.15, cdStep: 0.12, baseDmg: 0.85, dmgStep: 0.22, range: 380, baseCount: 3, countPer2Lv: 1, pierce: 1, status: 'None' } },
  { id: 'quicksand', name: 'Зыбучий песок', icon: 'skill_quicksand', desc: 'Воронка замедляет и грызёт мобов', maxLv: 5, minLevel: 4, stageId: 'desert', spec: { archetype: 'GroundZone', primary: '#D4A359', accent: '#8D5E24', baseCd: 4.6, cdStep: 0.35, baseDmg: 0.48, dmgStep: 0.14, range: 82, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Slow' } },
  { id: 'sun_beam', name: 'Луч солнца', icon: 'skill_sun_beam', desc: 'Обжигает врагов с неба огнём', maxLv: 5, minLevel: 4, stageId: 'desert', spec: { archetype: 'SkyStrike', primary: '#FFE042', accent: '#FF9F1C', baseCd: 3.4, cdStep: 0.30, baseDmg: 1.85, dmgStep: 0.42, range: 70, baseCount: 1, countPer2Lv: 1, pierce: 0, status: 'Burn' } },
  { id: 'cactus_thorns', name: 'Шипы кактуса', icon: 'skill_cactus_thorns', desc: 'Выбрасывает шипы при ударе и рывке', maxLv: 5, minLevel: 4, stageId: 'desert', spec: { archetype: 'ReactiveProc', primary: '#4ADE80', accent: '#166534', baseCd: 0, cdStep: 0, baseDmg: 0.95, dmgStep: 0.24, range: 260, baseCount: 8, countPer2Lv: 2, pierce: 1, status: 'Push', passiveKey: 'armor', passiveVal: 3 } },
  { id: 'desert_obelisk', name: 'Обелиск пустыни', icon: 'skill_desert_obelisk', desc: 'Ставит тотем, стреляющий по врагам', maxLv: 5, minLevel: 4, stageId: 'desert', spec: { archetype: 'TurretTotem', primary: '#EAB308', accent: '#FEF08A', baseCd: 6.5, cdStep: 0.45, baseDmg: 0.82, dmgStep: 0.20, range: 270, baseCount: 1, countPer2Lv: 0, pierce: 1, status: 'None' } },

  // Stage 6: mushroom
  { id: 'spore_cloud', name: 'Облако спор', icon: 'skill_spore_cloud', desc: 'Ядовитая волна отравляет всех вокруг', maxLv: 5, minLevel: 5, stageId: 'mushroom', spec: { archetype: 'PulseNova', primary: '#C084FC', accent: '#4ADE80', baseCd: 3.2, cdStep: 0.28, baseDmg: 1.15, dmgStep: 0.26, range: 128, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Poison' } },
  { id: 'bouncy_shroom', name: 'Прыгучий гриб', icon: 'skill_bouncy_shroom', desc: 'Швыряет гриб-бумеранг туда и обратно', maxLv: 5, minLevel: 5, stageId: 'mushroom', spec: { archetype: 'BoomerangArc', primary: '#EF4444', accent: '#FDE68A', baseCd: 2.2, cdStep: 0.18, baseDmg: 1.35, dmgStep: 0.30, range: 240, baseCount: 1, countPer2Lv: 1, pierce: 99, status: 'None' } },
  { id: 'mycelium_trap', name: 'Мицелий-ловушка', icon: 'skill_mycelium_trap', desc: 'Грибница травит врагов в зоне', maxLv: 5, minLevel: 5, stageId: 'mushroom', spec: { archetype: 'GroundZone', primary: '#A855F7', accent: '#86EFAC', baseCd: 4.4, cdStep: 0.34, baseDmg: 0.56, dmgStep: 0.16, range: 88, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Poison' } },
  { id: 'spore_turret', name: 'Грибная турель', icon: 'skill_spore_turret', desc: 'Спавнит гриб, плюющийся ядом', maxLv: 5, minLevel: 5, stageId: 'mushroom', spec: { archetype: 'TurretTotem', primary: '#EC4899', accent: '#4ADE80', baseCd: 6.6, cdStep: 0.45, baseDmg: 0.85, dmgStep: 0.22, range: 280, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Poison' } },
  { id: 'regen_spores', name: 'Целебные споры', icon: 'skill_regen_spores', desc: 'Реген ОЗ каждую секунду и +макс. ОЗ', maxLv: 5, minLevel: 5, stageId: 'mushroom', spec: { archetype: 'TacticalPassive', primary: '#4ADE80', accent: '#E879F9', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'regen_hp', passiveVal: 20 } },

  // Stage 7: jungle
  { id: 'poison_dart', name: 'Ядовитый дротик', icon: 'skill_poison_dart', desc: 'Быстрые отравляющие стрелы джунглей', maxLv: 5, minLevel: 6, stageId: 'jungle', spec: { archetype: 'ProjectileVolley', primary: '#4ADE80', accent: '#14532D', baseCd: 1.05, cdStep: 0.10, baseDmg: 0.90, dmgStep: 0.22, range: 410, baseCount: 2, countPer2Lv: 1, pierce: 1, status: 'Poison' } },
  { id: 'vine_whip', name: 'Удар лианы', icon: 'skill_vine_whip', desc: 'Пробивающий луч оглушает линию врагов', maxLv: 5, minLevel: 6, stageId: 'jungle', spec: { archetype: 'BeamSweep', primary: '#22C55E', accent: '#A3E635', baseCd: 2.8, cdStep: 0.24, baseDmg: 1.65, dmgStep: 0.36, range: 280, baseCount: 1, countPer2Lv: 0, pierce: 99, status: 'Stun' } },
  { id: 'jungle_machete', name: 'Мачете джунглей', icon: 'skill_jungle_machete', desc: 'Возвратный клинок режет толпу дважды', maxLv: 5, minLevel: 6, stageId: 'jungle', spec: { archetype: 'BoomerangArc', primary: '#16A34A', accent: '#FACC15', baseCd: 2.1, cdStep: 0.18, baseDmg: 1.45, dmgStep: 0.32, range: 260, baseCount: 1, countPer2Lv: 1, pierce: 99, status: 'None' } },
  { id: 'temple_boulder', name: 'Валун храма', icon: 'skill_temple_boulder', desc: 'Обрушивает камень со станом с небес', maxLv: 5, minLevel: 6, stageId: 'jungle', spec: { archetype: 'SkyStrike', primary: '#94A3B8', accent: '#65A30D', baseCd: 3.6, cdStep: 0.32, baseDmg: 2.25, dmgStep: 0.48, range: 84, baseCount: 1, countPer2Lv: 1, pierce: 0, status: 'Stun' } },
  { id: 'wild_agility', name: 'Ловкость зверя', icon: 'skill_wild_agility', desc: '+скорость, -КД рывка и шанс уворота', maxLv: 5, minLevel: 6, stageId: 'jungle', spec: { archetype: 'TacticalPassive', primary: '#A3E635', accent: '#059669', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'agility', passiveVal: 1 } },

  // Stage 8: ocean
  { id: 'trident_throw', name: 'Бросок трезубца', icon: 'skill_trident_throw', desc: 'Пробивает до 3 врагов насквозь', maxLv: 5, minLevel: 7, stageId: 'ocean', spec: { archetype: 'ProjectileVolley', primary: '#06B6D4', accent: '#67E8F9', baseCd: 1.30, cdStep: 0.13, baseDmg: 1.30, dmgStep: 0.28, range: 460, baseCount: 2, countPer2Lv: 1, pierce: 3, status: 'None' } },
  { id: 'tidal_wave', name: 'Приливная волна', icon: 'skill_tidal_wave', desc: 'Мощный импульс отбрасывает толпу', maxLv: 5, minLevel: 7, stageId: 'ocean', spec: { archetype: 'PulseNova', primary: '#0EA5E9', accent: '#BAE6FD', baseCd: 3.1, cdStep: 0.26, baseDmg: 1.45, dmgStep: 0.34, range: 148, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Push' } },
  { id: 'guardian_laser', name: 'Луч стража', icon: 'skill_guardian_laser', desc: 'Цепной лазер прыгает между врагами', maxLv: 5, minLevel: 7, stageId: 'ocean', spec: { archetype: 'ChainArc', primary: '#22D3EE', accent: '#F97316', baseCd: 2.5, cdStep: 0.22, baseDmg: 1.38, dmgStep: 0.30, range: 230, baseCount: 3, countPer2Lv: 1, pierce: 0, status: 'None' } },
  { id: 'coral_orbit', name: 'Коралловый круг', icon: 'skill_coral_orbit', desc: 'Кораллы вращаются и режут мобов', maxLv: 5, minLevel: 7, stageId: 'ocean', spec: { archetype: 'OrbitRing', primary: '#FB7185', accent: '#22D3EE', baseCd: 0, cdStep: 0, baseDmg: 0.90, dmgStep: 0.22, range: 84, baseCount: 2, countPer2Lv: 1, pierce: 0, status: 'None' } },
  { id: 'bubble_turret', name: 'Башня пузырей', icon: 'skill_bubble_turret', desc: 'Тотем замедляет врагов пузырями', maxLv: 5, minLevel: 7, stageId: 'ocean', spec: { archetype: 'TurretTotem', primary: '#38BDF8', accent: '#E0F2FE', baseCd: 6.2, cdStep: 0.42, baseDmg: 0.88, dmgStep: 0.24, range: 290, baseCount: 1, countPer2Lv: 0, pierce: 1, status: 'Slow' } },

  // Stage 9: mansion
  { id: 'evoker_fangs', name: 'Клыки мага', icon: 'skill_evoker_fangs', desc: 'Клыки бьют из земли и оглушают', maxLv: 5, minLevel: 8, stageId: 'mansion', spec: { archetype: 'SkyStrike', primary: '#94A3B8', accent: '#6D28D9', baseCd: 3.2, cdStep: 0.28, baseDmg: 2.05, dmgStep: 0.45, range: 76, baseCount: 2, countPer2Lv: 1, pierce: 0, status: 'Stun' } },
  { id: 'vex_swarm', name: 'Рой досаждателей', icon: 'skill_vex_swarm', desc: 'Призывает быстрых духов-союзников', maxLv: 5, minLevel: 8, stageId: 'mansion', spec: { archetype: 'CompanionSummon', primary: '#7DD3FC', accent: '#4C1D95', baseCd: 5.2, cdStep: 0.40, baseDmg: 1.05, dmgStep: 0.26, range: 340, baseCount: 2, countPer2Lv: 1, pierce: 0, status: 'None' } },
  { id: 'dark_axe', name: 'Тёмный топор', icon: 'skill_dark_axe', desc: 'Тяжёлый бумеранг с мощным отбросом', maxLv: 5, minLevel: 8, stageId: 'mansion', spec: { archetype: 'BoomerangArc', primary: '#475569', accent: '#C084FC', baseCd: 2.3, cdStep: 0.20, baseDmg: 1.80, dmgStep: 0.38, range: 270, baseCount: 1, countPer2Lv: 1, pierce: 99, status: 'Push' } },
  { id: 'totem_ward', name: 'Тотем бессмертия', icon: 'skill_totem_ward', desc: '+броня и 1 воскрешение за бой', maxLv: 5, minLevel: 8, stageId: 'mansion', spec: { archetype: 'TacticalPassive', primary: '#FFD43B', accent: '#10B981', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'totem_revive', passiveVal: 4 } },
  { id: 'shadow_chain', name: 'Теневая цепь', icon: 'skill_shadow_chain', desc: 'Цепь тьмы бьёт и замедляет врагов', maxLv: 5, minLevel: 8, stageId: 'mansion', spec: { archetype: 'ChainArc', primary: '#7C3AED', accent: '#E879F9', baseCd: 2.7, cdStep: 0.24, baseDmg: 1.45, dmgStep: 0.32, range: 240, baseCount: 3, countPer2Lv: 1, pierce: 0, status: 'Slow' } },

  // Stage 10: amethyst
  { id: 'amethyst_shards', name: 'Осколки аметиста', icon: 'skill_amethyst_shards', desc: 'Веер острых кристальных осколков', maxLv: 5, minLevel: 9, stageId: 'amethyst', spec: { archetype: 'ProjectileVolley', primary: '#E879F9', accent: '#A855F7', baseCd: 1.10, cdStep: 0.11, baseDmg: 1.10, dmgStep: 0.26, range: 420, baseCount: 4, countPer2Lv: 1, pierce: 2, status: 'None' } },
  { id: 'crystal_orbs', name: 'Аметистовые сферы', icon: 'skill_crystal_orbs', desc: 'Сферы кружат и сбивают снаряды', maxLv: 5, minLevel: 9, stageId: 'amethyst', spec: { archetype: 'OrbitRing', primary: '#C084FC', accent: '#FDF4FF', baseCd: 0, cdStep: 0, baseDmg: 1.12, dmgStep: 0.28, range: 92, baseCount: 3, countPer2Lv: 1, pierce: 0, status: 'None' } },
  { id: 'prism_beam', name: 'Призменный луч', icon: 'skill_prism_beam', desc: 'Яркий луч света прошивает линию мобов', maxLv: 5, minLevel: 9, stageId: 'amethyst', spec: { archetype: 'BeamSweep', primary: '#F0ABFC', accent: '#38BDF8', baseCd: 2.6, cdStep: 0.22, baseDmg: 2.00, dmgStep: 0.44, range: 320, baseCount: 1, countPer2Lv: 0, pierce: 99, status: 'None' } },
  { id: 'geode_spikes', name: 'Шипы жеоды', icon: 'skill_geode_spikes', desc: 'Кристальная зона замедляет и режет', maxLv: 5, minLevel: 9, stageId: 'amethyst', spec: { archetype: 'GroundZone', primary: '#A855F7', accent: '#F5D0FE', baseCd: 4.2, cdStep: 0.32, baseDmg: 0.72, dmgStep: 0.20, range: 94, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Slow' } },
  { id: 'crystal_echo', name: 'Эхо кристалла', icon: 'skill_crystal_echo', desc: '+крит, +сила крита и -КД способностей', maxLv: 5, minLevel: 9, stageId: 'amethyst', spec: { archetype: 'TacticalPassive', primary: '#E879F9', accent: '#60A5FA', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'echo_crit', passiveVal: 5 } },

  // Stage 11: basalt
  { id: 'magma_orbs', name: 'Магмовые ядра', icon: 'skill_magma_orbs', desc: 'Пылающие орбиты обжигают врагов', maxLv: 5, minLevel: 10, stageId: 'basalt', spec: { archetype: 'OrbitRing', primary: '#F97316', accent: '#FDE047', baseCd: 0, cdStep: 0, baseDmg: 1.15, dmgStep: 0.28, range: 88, baseCount: 3, countPer2Lv: 1, pierce: 0, status: 'Burn' } },
  { id: 'lava_geyser', name: 'Лавовый гейзер', icon: 'skill_lava_geyser', desc: 'Кипящая лава сжигает врагов в круге', maxLv: 5, minLevel: 10, stageId: 'basalt', spec: { archetype: 'GroundZone', primary: '#EA580C', accent: '#FACC15', baseCd: 4.0, cdStep: 0.32, baseDmg: 0.78, dmgStep: 0.22, range: 96, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Burn' } },
  { id: 'blaze_barrage', name: 'Залп ифрита', icon: 'skill_blaze_barrage', desc: 'Огненные шары поджигают цель', maxLv: 5, minLevel: 10, stageId: 'basalt', spec: { archetype: 'ProjectileVolley', primary: '#FB923C', accent: '#FEF08A', baseCd: 1.20, cdStep: 0.12, baseDmg: 1.22, dmgStep: 0.28, range: 430, baseCount: 3, countPer2Lv: 1, pierce: 1, status: 'Burn' } },
  { id: 'volcanic_slam', name: 'Вулканический удар', icon: 'skill_volcanic_slam', desc: 'Волна лавы оглушает всех вокруг', maxLv: 5, minLevel: 10, stageId: 'basalt', spec: { archetype: 'PulseNova', primary: '#DC2626', accent: '#FDE047', baseCd: 3.4, cdStep: 0.28, baseDmg: 1.85, dmgStep: 0.42, range: 152, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Stun' } },
  { id: 'basalt_armor', name: 'Базальтовая броня', icon: 'skill_basalt_armor', desc: '+броня и бонус урона при низком ОЗ', maxLv: 5, minLevel: 10, stageId: 'basalt', spec: { archetype: 'TacticalPassive', primary: '#64748B', accent: '#F97316', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'berserk_armor', passiveVal: 5 } },

  // Stage 12: deepdark
  { id: 'sonic_boom', name: 'Звуковой удар', icon: 'skill_sonic_boom', desc: 'Волна Надзирателя бьёт и оглушает', maxLv: 5, minLevel: 11, stageId: 'deepdark', spec: { archetype: 'BeamSweep', primary: '#14B8A6', accent: '#99F6E4', baseCd: 2.9, cdStep: 0.24, baseDmg: 2.35, dmgStep: 0.50, range: 350, baseCount: 1, countPer2Lv: 0, pierce: 99, status: 'Stun' } },
  { id: 'sculk_shriek', name: 'Крик скалка', icon: 'skill_sculk_shriek', desc: 'Тёмная волна отшвыривает орду', maxLv: 5, minLevel: 11, stageId: 'deepdark', spec: { archetype: 'PulseNova', primary: '#0F766E', accent: '#5EEAD4', baseCd: 3.0, cdStep: 0.25, baseDmg: 1.75, dmgStep: 0.40, range: 165, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Push' } },
  { id: 'sculk_saw', name: 'Пила скалка', icon: 'skill_sculk_saw', desc: 'Острый диск прорезает толпу и назад', maxLv: 5, minLevel: 11, stageId: 'deepdark', spec: { archetype: 'BoomerangArc', primary: '#0D9488', accent: '#2DD4BF', baseCd: 2.0, cdStep: 0.16, baseDmg: 1.95, dmgStep: 0.44, range: 290, baseCount: 1, countPer2Lv: 1, pierce: 99, status: 'None' } },
  { id: 'echo_turret', name: 'Эхо-сенсор', icon: 'skill_echo_turret', desc: 'Тотем оглушает врагов импульсами', maxLv: 5, minLevel: 11, stageId: 'deepdark', spec: { archetype: 'TurretTotem', primary: '#115E59', accent: '#5EEAD4', baseCd: 6.0, cdStep: 0.40, baseDmg: 1.05, dmgStep: 0.26, range: 300, baseCount: 1, countPer2Lv: 0, pierce: 2, status: 'Stun' } },
  { id: 'soul_harvest', name: 'Жатва душ', icon: 'skill_soul_harvest', desc: '+вампиризм, +ярость и добивание', maxLv: 5, minLevel: 11, stageId: 'deepdark', spec: { archetype: 'TacticalPassive', primary: '#2DD4BF', accent: '#06B6D4', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'soul_execute', passiveVal: 3 } },

  // Stage 13: bastion
  { id: 'gold_cleaver', name: 'Золотой тесак', icon: 'skill_gold_cleaver', desc: 'Широкий золотой бумеранг бастиона', maxLv: 5, minLevel: 12, stageId: 'bastion', spec: { archetype: 'BoomerangArc', primary: '#F59E0B', accent: '#FEF08A', baseCd: 2.0, cdStep: 0.16, baseDmg: 2.05, dmgStep: 0.46, range: 285, baseCount: 1, countPer2Lv: 1, pierce: 99, status: 'None' } },
  { id: 'wither_skulls', name: 'Черепа визера', icon: 'skill_wither_skulls', desc: 'Тёмные черепа отравляют врагов', maxLv: 5, minLevel: 12, stageId: 'bastion', spec: { archetype: 'ProjectileVolley', primary: '#334155', accent: '#A855F7', baseCd: 1.25, cdStep: 0.12, baseDmg: 1.48, dmgStep: 0.34, range: 440, baseCount: 3, countPer2Lv: 1, pierce: 2, status: 'Poison' } },
  { id: 'piglin_guard', name: 'Стража пиглинов', icon: 'skill_piglin_guard', desc: 'Призывает мощных стражей бастиона', maxLv: 5, minLevel: 12, stageId: 'bastion', spec: { archetype: 'CompanionSummon', primary: '#F59E0B', accent: '#F97316', baseCd: 5.5, cdStep: 0.42, baseDmg: 1.35, dmgStep: 0.32, range: 320, baseCount: 2, countPer2Lv: 1, pierce: 0, status: 'None' } },
  { id: 'gold_anvil', name: 'Золотая наковальня', icon: 'skill_gold_anvil', desc: 'Падает с неба, станит и даёт изумруды', maxLv: 5, minLevel: 12, stageId: 'bastion', spec: { archetype: 'SkyStrike', primary: '#FFD43B', accent: '#B45309', baseCd: 3.5, cdStep: 0.30, baseDmg: 2.55, dmgStep: 0.56, range: 88, baseCount: 1, countPer2Lv: 1, pierce: 0, status: 'Stun' } },
  { id: 'midas_touch', name: 'Касание Мидаса', icon: 'skill_midas_touch', desc: '+изумруды и +урон за серию комбо', maxLv: 5, minLevel: 12, stageId: 'bastion', spec: { archetype: 'TacticalPassive', primary: '#FACC15', accent: '#F59E0B', baseCd: 1, cdStep: 0, baseDmg: 0, dmgStep: 0, range: 0, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'None', passiveKey: 'midas', passiveVal: 15 } },

  // Stage 14: end_citadel
  { id: 'shulker_bolts', name: 'Снаряды шалкера', icon: 'skill_shulker_bolts', desc: 'Самонаводящиеся сферы Края', maxLv: 5, minLevel: 13, stageId: 'end_citadel', spec: { archetype: 'ProjectileVolley', primary: '#D8B4FE', accent: '#FFFFFF', baseCd: 1.15, cdStep: 0.10, baseDmg: 1.60, dmgStep: 0.36, range: 470, baseCount: 3, countPer2Lv: 1, pierce: 1, status: 'None' } },
  { id: 'void_rift', name: 'Разлом Бездны', icon: 'skill_void_rift', desc: 'Стягивает всех врагов в чёрную дыру', maxLv: 5, minLevel: 13, stageId: 'end_citadel', spec: { archetype: 'GroundZone', primary: '#581C87', accent: '#E879F9', baseCd: 4.3, cdStep: 0.34, baseDmg: 0.92, dmgStep: 0.25, range: 118, baseCount: 1, countPer2Lv: 0, pierce: 0, status: 'Pull' } },
  { id: 'end_crystal', name: 'Кристалл Края', icon: 'skill_end_crystal', desc: 'Тотем обстреливает врагов пурпуром', maxLv: 5, minLevel: 13, stageId: 'end_citadel', spec: { archetype: 'TurretTotem', primary: '#E879F9', accent: '#FFFFFF', baseCd: 5.8, cdStep: 0.40, baseDmg: 1.25, dmgStep: 0.30, range: 340, baseCount: 1, countPer2Lv: 0, pierce: 2, status: 'None' } },
  { id: 'dragon_breath', name: 'Дыхание Дракона', icon: 'skill_dragon_breath', desc: 'Мощный фиолетовый луч сжигает орду', maxLv: 5, minLevel: 13, stageId: 'end_citadel', spec: { archetype: 'BeamSweep', primary: '#C084FC', accent: '#F472B6', baseCd: 2.5, cdStep: 0.20, baseDmg: 2.50, dmgStep: 0.55, range: 360, baseCount: 1, countPer2Lv: 0, pierce: 99, status: 'Burn' } },
  { id: 'void_orbs', name: 'Сферы Пустоты', icon: 'skill_void_orbs', desc: 'Орбиты Бездны уничтожают всё вокруг', maxLv: 5, minLevel: 13, stageId: 'end_citadel', spec: { archetype: 'OrbitRing', primary: '#9333EA', accent: '#F0ABFC', baseCd: 0, cdStep: 0, baseDmg: 1.38, dmgStep: 0.34, range: 98, baseCount: 4, countPer2Lv: 1, pierce: 0, status: 'None' } },
];

export const MINIGAMES = [
  {
    id: 'mine',
    name: 'Алмазная Шахта',
    icon: 'pickaxe',
    bg: '#4FC3F7',
    unlockBaseLv: 1,
    desc: 'Бей по жиле в зелёной зоне! Комбо даёт кучу руды, изумрудов и кейс.',
  },
  {
    id: 'fishing',
    name: 'Удачная Рыбалка',
    icon: 'fish',
    bg: '#29B6F6',
    unlockBaseLv: 2,
    desc: 'Удерживай поплавок на рыбе и вытаскивай кейсы и изумруды.',
  },
  {
    id: 'defense',
    name: 'Оборона Базы',
    icon: 'keep',
    bg: '#8BC34A',
    unlockBaseLv: 2,
    desc: '25 секунд! Стреляй из башни по волнам мобов и береги ворота.',
  },
];

export const formatTime = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

export const formatNum = (n) => {
  const val = Math.floor(n);
  if (val >= 1000000) return (val / 1000000).toFixed(1).replace(/\.0$/, '') + 'М';
  if (val >= 10000) return (val / 1000).toFixed(1).replace(/\.0$/, '') + 'К';
  return String(val);
};
