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
    price: 35,
    bg: '#EAD6BC',
    unlockBaseLv: 1,
    weights: [52, 35, 11, 2, 0, 0],
    oreBonus: [3, 7],
  },
  {
    id: 'iron',
    name: 'Железный кейс',
    icon: 'case_iron',
    price: 120,
    bg: '#DCE8F5',
    unlockBaseLv: 1,
    weights: [0, 42, 38, 16, 4, 0],
    oreBonus: [8, 16],
  },
  {
    id: 'diamond',
    name: 'Алмазный кейс',
    icon: 'case_diamond',
    price: 350,
    bg: '#D2FAFF',
    unlockBaseLv: 2,
    weights: [0, 0, 40, 40, 17, 3],
    oreBonus: [18, 32],
  },
  {
    id: 'mythic',
    name: 'Незеритовый кейс',
    icon: 'case_mythic',
    price: 900,
    bg: '#FFE0E7',
    unlockBaseLv: 3,
    weights: [0, 0, 0, 46, 38, 16],
    oreBonus: [35, 60],
  },
];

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
    enemyHpScale: 1.0,
    enemyDmgScale: 1.0,
    rewardScale: 1.0,
    miniBoss1: { type: 'slime_king', name: 'Гигантский Слизень', hp: 340, dmg: 13, speed: 62, scale: 1.75, caseDrop: 'wood' },
    miniBoss2: { type: 'zombie', name: 'Железный Зомби', hp: 620, dmg: 16, speed: 68, scale: 1.85, caseDrop: 'iron' },
    boss: { type: 'slime_king', name: 'Король Слизней', hp: 1180, dmg: 20, speed: 70, scale: 2.35, caseDrop: 'iron' },
    pool: [
      { t: 0, mobs: ['slime'] },
      { t: 35, mobs: ['slime', 'zombie'] },
      { t: 90, mobs: ['slime', 'zombie', 'skeleton'] },
      { t: 180, mobs: ['zombie', 'skeleton', 'spider'] },
      { t: 255, mobs: ['zombie', 'skeleton', 'spider', 'creeper'] },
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
    enemyHpScale: 2.0,
    enemyDmgScale: 1.45,
    rewardScale: 2.2,
    miniBoss1: { type: 'spider', name: 'Королева Пауков', hp: 620, dmg: 16, speed: 84, scale: 1.8, caseDrop: 'iron' },
    miniBoss2: { type: 'skeleton', name: 'Скелет-Командир', hp: 960, dmg: 19, speed: 72, scale: 1.9, caseDrop: 'diamond' },
    boss: { type: 'golem', name: 'Древний Голем', hp: 1950, dmg: 24, speed: 62, scale: 2.4, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['slime', 'spider'] },
      { t: 45, mobs: ['zombie', 'spider', 'skeleton'] },
      { t: 130, mobs: ['skeleton', 'spider', 'creeper'] },
      { t: 230, mobs: ['zombie', 'skeleton', 'creeper', 'spider'] },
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
    enemyHpScale: 3.3,
    enemyDmgScale: 1.9,
    rewardScale: 3.6,
    miniBoss1: { type: 'frost_skeleton', name: 'Ледяной Скелет', hp: 980, dmg: 20, speed: 74, scale: 1.85, caseDrop: 'iron' },
    miniBoss2: { type: 'snow_golem', name: 'Снежный Голем', hp: 1520, dmg: 24, speed: 66, scale: 2.0, caseDrop: 'diamond' },
    boss: { type: 'ice_lord', name: 'Повелитель Вьюги', hp: 2950, dmg: 29, speed: 70, scale: 2.45, caseDrop: 'diamond' },
    pool: [
      { t: 0, mobs: ['slime', 'frost_skeleton'] },
      { t: 55, mobs: ['frost_skeleton', 'spider', 'zombie'] },
      { t: 140, mobs: ['frost_skeleton', 'creeper', 'snow_golem'] },
      { t: 240, mobs: ['frost_skeleton', 'snow_golem', 'creeper', 'spider'] },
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
    enemyHpScale: 5.0,
    enemyDmgScale: 2.4,
    rewardScale: 5.4,
    miniBoss1: { type: 'piglin', name: 'Брутальный Пиглин', hp: 1450, dmg: 24, speed: 78, scale: 1.9, caseDrop: 'diamond' },
    miniBoss2: { type: 'blaze', name: 'Огненный Ифрит', hp: 2150, dmg: 28, speed: 78, scale: 2.0, caseDrop: 'mythic' },
    boss: { type: 'nether_lord', name: 'Владыка Незера', hp: 4200, dmg: 34, speed: 72, scale: 2.5, caseDrop: 'mythic' },
    pool: [
      { t: 0, mobs: ['piglin', 'spider'] },
      { t: 50, mobs: ['piglin', 'skeleton', 'blaze'] },
      { t: 140, mobs: ['piglin', 'blaze', 'creeper'] },
      { t: 240, mobs: ['piglin', 'blaze', 'creeper', 'zombie'] },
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
    baseEmerald: 55,
    baseOre: 12,
    mult: 1.75,
  },
  {
    id: 'farm',
    name: 'Пшеничная Ферма',
    icon: 'farm',
    maxLv: 15,
    desc: 'Пассивные изумруды (даже офлайн)',
    baseEmerald: 25,
    baseOre: 0,
    mult: 1.52,
  },
  {
    id: 'mine',
    name: 'Шахта',
    icon: 'mine',
    maxLv: 15,
    desc: 'Пассивная руда и бонус добычи',
    baseEmerald: 35,
    baseOre: 0,
    mult: 1.56,
  },
  {
    id: 'smithy',
    name: 'Кузница',
    icon: 'smithy',
    maxLv: 10,
    desc: 'Увеличивает шанс редких вещей в кейсах',
    baseEmerald: 48,
    baseOre: 15,
    mult: 1.66,
  },
  {
    id: 'enchant',
    name: 'Башня Зачарований',
    icon: 'enchant',
    maxLv: 10,
    desc: '+ОЗ, +Урон героя и быстрее опыт',
    baseEmerald: 60,
    baseOre: 20,
    mult: 1.7,
  },
];

export const HERO_UPGRADES = [
  { id: 'atk', name: 'Сила удара', icon: 'sword', desc: '+5 урона меча', baseEmerald: 20, baseOre: 4, mult: 1.46 },
  { id: 'hp', name: 'Крепкое здоровье', icon: 'apple', desc: '+28 макс. ОЗ', baseEmerald: 20, baseOre: 4, mult: 1.44 },
  { id: 'spd', name: 'Ловкость рук', icon: 'pickaxe', desc: '+8% скорости атаки', baseEmerald: 28, baseOre: 6, mult: 1.52 },
  { id: 'crit', name: 'Точность крита', icon: 'lightning', desc: '+3% шанса крита', baseEmerald: 32, baseOre: 8, mult: 1.58 },
  { id: 'magnet', name: 'Магнит лута', icon: 'emerald', desc: '+20 к радиусу сбора', baseEmerald: 22, baseOre: 3, mult: 1.48 },
];

export const PERKS = [
  { id: 'sword', name: 'Острый клинок', icon: 'sword', desc: '+25% урона меча и шире удар', maxLv: 5 },
  { id: 'bow', name: 'Зачарованный лук', icon: 'bow', desc: 'Сам стреляет стрелами по врагам', maxLv: 5 },
  { id: 'pickaxes', name: 'Крутящиеся кирки', icon: 'pickaxe', desc: 'Кирки вращаются вокруг героя', maxLv: 5 },
  { id: 'lightning', name: 'Грозовая молния', icon: 'lightning', desc: 'Бьёт случайных врагов сверху', maxLv: 5 },
  { id: 'fire', name: 'Кольцо огня', icon: 'fire', desc: 'Периодически обжигает всех рядом', maxLv: 5 },
  { id: 'haste', name: 'Зелье скорости', icon: 'boots', desc: '+16% скорость бега и атаки', maxLv: 4 },
  { id: 'magnet', name: 'Магнит опыта', icon: 'xp', desc: '+50 радиус притяжения лута', maxLv: 4 },
  { id: 'apple', name: 'Золотое яблоко', icon: 'apple', desc: 'Лечит 50% ОЗ и +30 макс. ОЗ', maxLv: 99 },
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
    unlockBaseLv: 4,
    desc: 'Скоро! Защищай ворота от волн мобов с турелями (нужна База Ур. 4).',
    soon: true,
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
