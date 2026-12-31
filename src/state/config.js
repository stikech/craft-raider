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
];

export const BUILDINGS = [
  {
    id: 'keep',
    name: 'Ратуша',
    icon: 'keep',
    maxLv: 10,
    desc: 'Открывает новые карты, кейсы и мини-игры',
    baseEmerald: 160,
    baseOre: 30,
    mult: 2.05,
  },
  {
    id: 'farm',
    name: 'Пшеничная Ферма',
    icon: 'farm',
    maxLv: 15,
    desc: 'Пассивные изумруды (даже офлайн)',
    baseEmerald: 60,
    baseOre: 0,
    mult: 1.65,
  },
  {
    id: 'mine',
    name: 'Шахта',
    icon: 'mine',
    maxLv: 15,
    desc: 'Пассивная руда и бонус добычи',
    baseEmerald: 75,
    baseOre: 0,
    mult: 1.68,
  },
  {
    id: 'smithy',
    name: 'Кузница',
    icon: 'smithy',
    maxLv: 10,
    desc: 'Увеличивает шанс редких вещей в кейсах',
    baseEmerald: 110,
    baseOre: 25,
    mult: 1.78,
  },
  {
    id: 'enchant',
    name: 'Башня Зачарований',
    icon: 'enchant',
    maxLv: 10,
    desc: '+ОЗ, +Урон героя и быстрее опыт',
    baseEmerald: 140,
    baseOre: 35,
    mult: 1.82,
  },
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
