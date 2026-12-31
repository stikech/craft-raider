import { PERKS, RARITIES } from '../state/config.js';

function makeCanvas(w = 32, h = 32) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function px(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function hash2d(x, y, seed = 1) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function fillNoise(ctx, x0, y0, w, h, colors, seed = 1) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = Math.floor(hash2d(x0 + x, y0 + y, seed) * colors.length);
      px(ctx, x0 + x, y0 + y, colors[idx]);
    }
  }
}

function outlineBox(ctx, x, y, w, h, fill, hi, shade, out = '#24170E') {
  rect(ctx, x, y, w, h, out);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  if (hi) {
    rect(ctx, x + 1, y + 1, w - 2, 1, hi);
    rect(ctx, x + 1, y + 1, 1, h - 2, hi);
  }
  if (shade) {
    rect(ctx, x + 1, y + h - 2, w - 2, 1, shade);
    rect(ctx, x + w - 2, y + 1, 1, h - 2, shade);
  }
}

function upscale16(drawFn) {
  const small = makeCanvas(16, 16);
  drawFn(small.getContext('2d'));
  const big = makeCanvas(32, 32);
  const ctx = big.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, 32, 32);
  return big;
}

const iconCache = new Map();
const heroCache = new Map();

// ===== 32x32 BIOME GROUND TILES =====
function buildBiomeTile(variant = 0, biome = 'meadow') {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  let pal = ['#5BC245', '#68CF51', '#4FA83C', '#7AE05F', '#439632'];
  let flowerA = '#FFD43B', flowerB = '#FF6B6B';
  if (biome === 'birch') {
    pal = ['#A2C944', '#B2D654', '#8FB336', '#C8E469', '#7C9E2B'];
    flowerA = '#FFF4C2'; flowerB = '#F97316';
  } else if (biome === 'frost') {
    pal = ['#DCEFF8', '#EEF8FF', '#C2DFEE', '#FFFFFF', '#A9CCE0'];
    flowerA = '#5CE1FF'; flowerB = '#93C5FD';
  } else if (biome === 'nether') {
    pal = ['#992822', '#AD332B', '#7F1E1A', '#C44537', '#631613'];
    flowerA = '#FF9F1C'; flowerB = '#FFD43B';
  } else if (biome === 'desert') {
    pal = ['#E6C27A', '#F0D08A', '#D4AD63', '#F7DE9E', '#C29A52'];
    flowerA = '#4ADE80'; flowerB = '#F59E0B';
  } else if (biome === 'mushroom') {
    pal = ['#7E6B8F', '#8F7BA1', '#6B5A7A', '#A592B8', '#574666'];
    flowerA = '#EF4444'; flowerB = '#E879F9';
  } else if (biome === 'jungle') {
    pal = ['#3A8F3E', '#47A34B', '#2E7832', '#57BD5B', '#235E26'];
    flowerA = '#FACC15'; flowerB = '#EC4899';
  } else if (biome === 'ocean') {
    pal = ['#2D7D8A', '#3A92A1', '#216672', '#4FA9B8', '#1A5059'];
    flowerA = '#67E8F9'; flowerB = '#FB7185';
  } else if (biome === 'mansion') {
    pal = ['#4E392E', '#5C4437', '#3D2B22', '#6B5041', '#2E2019'];
    flowerA = '#A855F7'; flowerB = '#CBD5E1';
  } else if (biome === 'amethyst') {
    pal = ['#5B3A75', '#6E468F', '#482C5E', '#8A5BAD', '#37214A'];
    flowerA = '#F0ABFC'; flowerB = '#60A5FA';
  } else if (biome === 'basalt') {
    pal = ['#3E3B42', '#4D4952', '#302D33', '#5D5863', '#232126'];
    flowerA = '#F97316'; flowerB = '#FDE047';
  } else if (biome === 'deepdark') {
    pal = ['#14282E', '#1B363E', '#0E1D21', '#234650', '#0A1518'];
    flowerA = '#2DD4BF'; flowerB = '#06B6D4';
  } else if (biome === 'bastion') {
    pal = ['#382B2E', '#47373B', '#2A2022', '#594449', '#1E1618'];
    flowerA = '#FACC15'; flowerB = '#F59E0B';
  } else if (biome === 'end_citadel') {
    pal = ['#D8D39E', '#E6E2B0', '#C7C18B', '#F0ECC2', '#B3AC76'];
    flowerA = '#C084FC'; flowerB = '#A855F7';
  }

  fillNoise(ctx, 0, 0, 32, 32, pal, variant * 17 + biome.length * 31);

  // Authentic Minecraft blade tufts & subtle darker micro-edges
  for (let i = 0; i < 6; i++) {
    const gx = Math.floor(hash2d(i, variant, 77) * 28) + 2;
    const gy = Math.floor(hash2d(variant, i, 93) * 26) + 2;
    rect(ctx, gx, gy, 1, 3, pal[4]);
    rect(ctx, gx + 1, gy + 1, 1, 2, pal[3]);
  }

  if (variant === 1) {
    // Detailed pixel flower cluster
    rect(ctx, 6, 8, 2, 4, '#2D7A22');
    rect(ctx, 5, 6, 4, 3, flowerA);
    rect(ctx, 6, 7, 2, 1, '#FFFFFF');
    rect(ctx, 21, 19, 2, 4, '#2D7A22');
    rect(ctx, 20, 17, 4, 3, flowerB);
    rect(ctx, 21, 18, 2, 1, '#FFF3B0');
  } else if (variant === 2) {
    // Small pebbles / frost shards / ash spots
    rect(ctx, 10, 12, 5, 3, biome === 'frost' ? '#7DD3FC' : biome === 'nether' ? '#473332' : '#94A3B8');
    rect(ctx, 11, 12, 3, 1, biome === 'frost' ? '#E0F2FE' : biome === 'nether' ? '#735351' : '#CBD5E1');
    rect(ctx, 22, 6, 4, 3, biome === 'frost' ? '#38BDF8' : biome === 'nether' ? '#FF6B1A' : '#80909E');
  } else if (variant === 3) {
    // Grass patch or lava crack
    if (biome === 'nether') {
      rect(ctx, 8, 10, 2, 8, '#FF6B1A');
      rect(ctx, 10, 14, 6, 2, '#FF9F1C');
      rect(ctx, 12, 14, 2, 1, '#FFF3B0');
    } else if (biome === 'frost') {
      rect(ctx, 14, 6, 2, 12, '#7DD3FC');
      rect(ctx, 10, 11, 10, 2, '#BAE6FD');
    } else {
      rect(ctx, 4, 20, 8, 6, pal[3]);
      rect(ctx, 5, 19, 6, 2, pal[3]);
      rect(ctx, 18, 8, 7, 5, pal[2]);
    }
  }
  return c;
}

function buildWaterTile(frame = 0) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  fillNoise(ctx, 0, 0, 32, 32, ['#22AEEB', '#2CB8F5', '#1C9CD6', '#3BC4FF'], 55 + frame);
  const s = frame ? 6 : 0;
  for (let i = 0; i < 4; i++) {
    const x = (i * 9 + s) % 26;
    const y = (i * 8 + 3) % 28;
    rect(ctx, x, y, 7, 2, '#82E6FF');
    rect(ctx, x + 2, y + 2, 5, 1, '#0F82BA');
  }
  return c;
}

function buildCobbleTile() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 0, 0, 32, 32, '#5F6973');
  const stones = [
    [1, 1, 14, 10], [16, 1, 15, 8], [1, 12, 9, 9], [11, 12, 10, 10],
    [22, 10, 9, 11], [1, 22, 13, 9], [15, 23, 16, 8],
  ];
  stones.forEach(([x, y, w, h], i) => {
    outlineBox(ctx, x, y, w, h, i % 2 ? '#A6B2BD' : '#9AA6B2', '#CDD6DF', '#727D87', '#58626B');
    fillNoise(ctx, x + 2, y + 2, w - 4, h - 4, ['#9AA6B2', '#AEB9C4', '#8B97A3'], i + 10);
  });
  return c;
}

// ===== 40x48 BIOME TREES / PROPS =====
function buildTree(biome = 'meadow') {
  const c = makeCanvas(40, 48);
  const ctx = c.getContext('2d');
  let leaf = '#3DB549', leafHi = '#72EA63', leafDark = '#247D30', trunk = '#8B572A', trunkHi = '#B87E45';
  if (biome === 'birch') {
    leaf = '#EAB308'; leafHi = '#FDE047'; leafDark = '#B45309'; trunk = '#E2E8F0'; trunkHi = '#FFFFFF';
  } else if (biome === 'frost') {
    leaf = '#1D7874'; leafHi = '#E0F7FF'; leafDark = '#114B4F'; trunk = '#6D4C41'; trunkHi = '#8D6E63';
  } else if (biome === 'nether') {
    leaf = '#DC2626'; leafHi = '#FF6B4A'; leafDark = '#7F1D1D'; trunk = '#472D30'; trunkHi = '#6B4246';
  } else if (biome === 'desert') {
    rect(ctx, 10, 39, 20, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 15, 8, 10, 35, '#22C55E', '#86EFAC', '#166534');
    outlineBox(ctx, 8, 18, 8, 10, '#22C55E', '#86EFAC', '#166534');
    outlineBox(ctx, 24, 14, 8, 10, '#22C55E', '#86EFAC', '#166534');
    rect(ctx, 17, 6, 6, 3, '#FACC15');
    return c;
  } else if (biome === 'mushroom') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 14, 22, 12, 21, '#E5D5C5', '#FFFFFF', '#A89583');
    outlineBox(ctx, 4, 8, 32, 16, '#DC2626', '#F87171', '#7F1D1D');
    rect(ctx, 9, 11, 5, 5, '#FFFFFF'); rect(ctx, 22, 13, 6, 5, '#FFFFFF'); rect(ctx, 16, 17, 4, 4, '#FFFFFF');
    return c;
  } else if (biome === 'jungle') {
    leaf = '#16A34A'; leafHi = '#4ADE80'; leafDark = '#14532D'; trunk = '#6D4C41'; trunkHi = '#8D6E63';
  } else if (biome === 'ocean') {
    rect(ctx, 10, 39, 20, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 11, 10, 18, 33, '#0891B2', '#67E8F9', '#164E63');
    rect(ctx, 14, 14, 12, 6, '#22D3EE');
    outlineBox(ctx, 14, 4, 12, 8, '#FB7185', '#FECDD3', '#BE123C');
    return c;
  } else if (biome === 'mansion') {
    leaf = '#4C1D95'; leafHi = '#7C3AED'; leafDark = '#2E1065'; trunk = '#3E2723'; trunkHi = '#5D4037';
  } else if (biome === 'amethyst') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 13, 6, 14, 37, '#A855F7', '#F5D0FE', '#581C87');
    outlineBox(ctx, 6, 18, 10, 22, '#C084FC', '#FFFFFF', '#6B21A8');
    outlineBox(ctx, 24, 16, 10, 24, '#E879F9', '#FFFFFF', '#7E22CE');
    return c;
  } else if (biome === 'basalt') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 11, 8, 18, 35, '#475569', '#94A3B8', '#1E293B');
    rect(ctx, 16, 12, 8, 5, '#F97316'); rect(ctx, 15, 24, 10, 4, '#FDE047');
    return c;
  } else if (biome === 'deepdark') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 12, 12, 16, 31, '#0F2A30', '#2DD4BF', '#051013');
    rect(ctx, 16, 6, 8, 7, '#5EEAD4'); rect(ctx, 14, 20, 12, 4, '#14B8A6');
    return c;
  } else if (biome === 'bastion') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 10, 8, 20, 35, '#2B2123', '#594449', '#171112');
    rect(ctx, 13, 12, 6, 5, '#FACC15'); rect(ctx, 20, 22, 6, 5, '#F59E0B');
    rect(ctx, 12, 32, 14, 4, '#FDE047');
    return c;
  } else if (biome === 'end_citadel') {
    rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
    outlineBox(ctx, 12, 12, 16, 31, '#1E1B2E', '#6D28D9', '#09070F');
    outlineBox(ctx, 13, 3, 14, 14, '#E879F9', '#FFFFFF', '#7E22CE');
    return c;
  }

  // Ground shadow
  rect(ctx, 8, 39, 24, 6, 'rgba(0,0,0,0.22)');
  // Trunk
  outlineBox(ctx, 15, 24, 10, 19, trunk, trunkHi, '#3B2313', '#22150D');
  if (biome === 'birch') {
    rect(ctx, 16, 28, 4, 2, '#334155');
    rect(ctx, 20, 34, 4, 2, '#334155');
    rect(ctx, 16, 38, 3, 2, '#475569');
  }

  if (biome === 'frost') {
    // Layered snowy pine
    outlineBox(ctx, 6, 21, 28, 10, leaf, '#32A89C', leafDark, '#102A2E');
    rect(ctx, 7, 22, 26, 3, leafHi);
    outlineBox(ctx, 10, 13, 20, 10, leaf, '#32A89C', leafDark, '#102A2E');
    rect(ctx, 11, 14, 18, 3, leafHi);
    outlineBox(ctx, 14, 5, 12, 10, leaf, '#32A89C', leafDark, '#102A2E');
    rect(ctx, 15, 6, 10, 4, leafHi);
  } else {
    // Full Minecraft block canopy with pixel grain
    outlineBox(ctx, 4, 8, 32, 20, leaf, leafHi, leafDark, '#1B2F18');
    outlineBox(ctx, 8, 2, 24, 12, leaf, leafHi, leafDark, '#1B2F18');
    fillNoise(ctx, 6, 10, 28, 16, [leaf, leaf, leafHi, leafDark], 42);
    fillNoise(ctx, 10, 4, 20, 10, [leaf, leafHi, leaf], 99);
    // Highlight crown
    rect(ctx, 9, 4, 12, 4, leafHi);
    rect(ctx, 6, 11, 9, 4, leafHi);
    if (biome === 'nether') {
      rect(ctx, 12, 12, 3, 3, '#FFE082');
      rect(ctx, 25, 18, 3, 3, '#FFE082');
      rect(ctx, 18, 6, 2, 2, '#FFF3B0');
    }
  }
  return c;
}

// ===== 32x32 ICONS & ITEMS =====
function buildEmerald() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 11, 3, 10, 3, '#0B3D1C');
  rect(ctx, 8, 6, 16, 20, '#0B3D1C');
  rect(ctx, 6, 9, 20, 14, '#0B3D1C');
  rect(ctx, 11, 26, 10, 3, '#0B3D1C');
  rect(ctx, 9, 7, 14, 18, '#17B950');
  rect(ctx, 7, 10, 18, 12, '#2EE86C');
  rect(ctx, 11, 5, 10, 22, '#2EE86C');
  // Facets
  rect(ctx, 11, 6, 7, 10, '#8CFFB0');
  rect(ctx, 9, 9, 4, 7, '#B8FFD0');
  rect(ctx, 11, 7, 2, 5, '#FFFFFF');
  rect(ctx, 18, 15, 5, 8, '#0D8B3A');
  rect(ctx, 13, 21, 9, 4, '#0E7331');
  return c;
}

function buildOre() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 5, 5, 22, 22, '#7D8994', '#AEB9C4', '#4B555E', '#1F262C');
  fillNoise(ctx, 7, 7, 18, 18, ['#6E7A85', '#87939E', '#5D6770'], 13);
  // Glowing diamond veins
  const veins = [[9, 9, 6, 5], [18, 10, 5, 4], [12, 17, 7, 5], [20, 19, 4, 4]];
  veins.forEach(([x, y, w, h]) => {
    rect(ctx, x, y, w, h, '#0B7B99');
    rect(ctx, x + 1, y + 1, w - 2, h - 2, '#38E8FF');
    px(ctx, x + 1, y + 1, '#E0FFFF');
  });
  return c;
}

function buildTicket() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 3, 8, 26, 16, '#FFD43B', '#FFF3A1', '#D98208', '#4E3104');
  rect(ctx, 2, 13, 3, 6, '#2B1D12');
  rect(ctx, 27, 13, 3, 6, '#2B1D12');
  rect(ctx, 6, 11, 20, 10, '#F59E0B');
  rect(ctx, 7, 12, 18, 8, '#FFE066');
  rect(ctx, 13, 13, 6, 6, '#FF4D6D');
  rect(ctx, 14, 14, 2, 2, '#FFFFFF');
  return c;
}

function buildXpOrb() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 10, 6, 12, 20, '#0C4A30');
  rect(ctx, 6, 10, 20, 12, '#0C4A30');
  rect(ctx, 9, 9, 14, 14, '#2EE86C');
  rect(ctx, 11, 10, 8, 8, '#A9FF70');
  rect(ctx, 12, 11, 4, 4, '#FFFFFF');
  return c;
}

function buildApple() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 15, 3, 3, 5, '#5E3818');
  rect(ctx, 17, 4, 4, 3, '#4ADE80');
  outlineBox(ctx, 7, 8, 18, 18, '#FFD43B', '#FFF6A3', '#CA8A04', '#4A2C06');
  rect(ctx, 5, 11, 22, 12, '#4A2C06');
  rect(ctx, 6, 12, 20, 10, '#FFE047');
  rect(ctx, 9, 10, 14, 14, '#FFE047');
  rect(ctx, 10, 11, 6, 6, '#FFFFFF');
  rect(ctx, 18, 18, 6, 5, '#E59F14');
  return c;
}

function buildCaseSprite(caseId) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const map = {
    wood: { body: '#C68B53', hi: '#E8B67D', shade: '#8A5628', trim: '#FFD43B', lock: '#FFF3B0' },
    iron: { body: '#94A3B8', hi: '#E2E8F0', shade: '#475569', trim: '#38BDF8', lock: '#E0F2FE' },
    diamond: { body: '#22D3EE', hi: '#A5F3FC', shade: '#0E7490', trim: '#FFD43B', lock: '#FFFFFF' },
    mythic: { body: '#7E22CE', hi: '#E879F9', shade: '#4A044E', trim: '#FF4D6D', lock: '#FFE14D' },
  };
  const s = map[caseId] || map.wood;
  // Base shadow
  rect(ctx, 4, 27, 24, 3, 'rgba(0,0,0,0.3)');
  // Chest body
  outlineBox(ctx, 4, 8, 24, 20, s.body, s.hi, s.shade, '#22150D');
  // Lid split
  rect(ctx, 4, 15, 24, 3, '#22150D');
  // Trim straps
  rect(ctx, 8, 9, 3, 18, s.trim);
  rect(ctx, 21, 9, 3, 18, s.trim);
  // Center glowing clasp
  outlineBox(ctx, 13, 12, 6, 9, s.trim, s.lock, '#78350F', '#22150D');
  rect(ctx, 15, 14, 2, 3, s.lock);
  // Grain sparkle
  fillNoise(ctx, 12, 10, 8, 3, [s.hi, s.body], 7);
  if (caseId === 'diamond' || caseId === 'mythic') {
    rect(ctx, 2, 4, 3, 3, '#FFFFFF');
    rect(ctx, 27, 5, 2, 2, '#FFE14D');
  }
  return c;
}

function buildTnt() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 3, 3, 26, 26, '#E52521', '#FF7675', '#991B1B', '#2B0D0D');
  rect(ctx, 4, 11, 24, 10, '#F8FAFC');
  // Simple pixel TNT letters
  ctx.fillStyle = '#111827';
  rect(ctx, 6, 13, 6, 2, '#111827'); rect(ctx, 8, 15, 2, 4, '#111827');
  rect(ctx, 14, 13, 2, 6, '#111827'); rect(ctx, 16, 15, 2, 2, '#111827'); rect(ctx, 18, 13, 2, 6, '#111827');
  rect(ctx, 22, 13, 5, 2, '#111827'); rect(ctx, 24, 15, 2, 4, '#111827');
  return c;
}

function buildGoldVein() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 4, 4, 24, 24, '#7E8A96', '#AEB9C4', '#4B555E', '#1F262C');
  const gold = [[7, 7, 7, 6], [18, 8, 6, 5], [9, 18, 7, 6], [18, 17, 7, 7]];
  gold.forEach(([x, y, w, h]) => {
    rect(ctx, x, y, w, h, '#B45309');
    rect(ctx, x + 1, y + 1, w - 2, h - 2, '#FFD43B');
    rect(ctx, x + 1, y + 1, 2, 2, '#FFFBEB');
  });
  return c;
}

function buildMagnetStar() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 12, 3, 8, 26, '#2B1D12');
  rect(ctx, 3, 12, 26, 8, '#2B1D12');
  rect(ctx, 7, 7, 18, 18, '#2B1D12');
  rect(ctx, 13, 5, 6, 22, '#38E8FF');
  rect(ctx, 5, 13, 22, 6, '#38E8FF');
  rect(ctx, 9, 9, 14, 14, '#A5F3FC');
  rect(ctx, 12, 12, 8, 8, '#FFFFFF');
  return c;
}

// ===== 32x32 GEAR ICONS BY RARITY =====
function buildSwordTier(color, frame) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Diagonal detailed blade
  for (let i = 0; i < 14; i++) {
    const x = 10 + i;
    const y = 20 - i;
    rect(ctx, x - 1, y - 1, 5, 5, '#24170E');
    rect(ctx, x, y, 3, 3, color);
    px(ctx, x, y, '#FFFFFF');
    px(ctx, x + 2, y + 2, frame);
  }
  // Crossguard
  outlineBox(ctx, 6, 17, 10, 4, '#FFD43B', '#FFF59D', '#B45309', '#24170E');
  outlineBox(ctx, 11, 20, 4, 9, '#8B572A', '#C68B53', '#5E3818', '#24170E');
  // Handle + pommel
  for (let i = 0; i < 5; i++) {
    rect(ctx, 7 - i, 22 + i, 4, 4, '#24170E');
    rect(ctx, 8 - i, 23 + i, 2, 2, '#9A6332');
  }
  outlineBox(ctx, 2, 26, 5, 5, color, '#FFFFFF', frame, '#24170E');
  return c;
}

function buildArmorTier(color, frame) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 4, 4, 9, 10, color, '#FFFFFF', frame, '#24170E');
  outlineBox(ctx, 19, 4, 9, 10, color, '#FFFFFF', frame, '#24170E');
  outlineBox(ctx, 8, 9, 16, 19, color, '#FFFFFF', frame, '#24170E');
  rect(ctx, 11, 12, 10, 5, 'rgba(255,255,255,0.4)');
  rect(ctx, 12, 19, 8, 3, frame);
  rect(ctx, 13, 6, 6, 5, '#24170E');
  rect(ctx, 14, 7, 4, 3, '#4E3421');
  return c;
}

function buildHelmetTier(color, frame) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 5, 6, 22, 18, color, '#FFFFFF', frame, '#24170E');
  fillNoise(ctx, 7, 8, 18, 6, [color, color, '#FFFFFF'], 5);
  rect(ctx, 8, 16, 6, 8, '#24170E');
  rect(ctx, 18, 16, 6, 8, '#24170E');
  rect(ctx, 13, 21, 6, 4, '#24170E');
  rect(ctx, 9, 17, 4, 6, '#1E293B');
  rect(ctx, 19, 17, 4, 6, '#1E293B');
  return c;
}

function buildAmuletTier(color, frame) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Gold chain
  rect(ctx, 8, 3, 2, 10, '#FFD43B');
  rect(ctx, 22, 3, 2, 10, '#FFD43B');
  rect(ctx, 10, 11, 12, 2, '#FFD43B');
  // Gem medallion
  outlineBox(ctx, 8, 12, 16, 16, '#FFD43B', '#FFF59D', '#B45309', '#24170E');
  outlineBox(ctx, 11, 15, 10, 10, color, '#FFFFFF', frame, '#24170E');
  rect(ctx, 13, 17, 3, 3, '#FFFFFF');
  return c;
}

function buildSimpleIcon(kind) {
  return upscale16((ctx) => {
    if (kind === 'bow') {
      rect(ctx, 10, 2, 3, 2, '#24170E');
      rect(ctx, 7, 3, 4, 9, '#B87E45');
      rect(ctx, 11, 3, 1, 10, '#F1F5F9');
      rect(ctx, 10, 12, 3, 2, '#24170E');
      rect(ctx, 4, 7, 9, 2, '#38E8FF');
      rect(ctx, 12, 6, 2, 4, '#FFFFFF');
    } else if (kind === 'pickaxe') {
      for (let i = 0; i < 9; i++) rect(ctx, 3 + i, 12 - i, 2, 2, '#B87E45');
      rect(ctx, 5, 2, 8, 3, '#24170E');
      rect(ctx, 6, 3, 6, 2, '#38E8FF');
      rect(ctx, 11, 4, 3, 6, '#38E8FF');
      rect(ctx, 7, 3, 3, 1, '#FFFFFF');
    } else if (kind === 'lightning') {
      rect(ctx, 8, 1, 5, 4, '#FFE14D');
      rect(ctx, 6, 5, 6, 4, '#FFE14D');
      rect(ctx, 8, 9, 4, 4, '#FFF59D');
      rect(ctx, 5, 11, 4, 4, '#FFD43B');
    } else if (kind === 'fire') {
      rect(ctx, 6, 2, 4, 5, '#FF5722');
      rect(ctx, 4, 6, 8, 8, '#FF5722');
      rect(ctx, 5, 7, 6, 6, '#FFD43B');
      rect(ctx, 6, 9, 4, 4, '#FFFBEB');
    } else if (kind === 'boots') {
      rect(ctx, 2, 5, 5, 8, '#38E8FF');
      rect(ctx, 9, 5, 5, 8, '#38E8FF');
      rect(ctx, 2, 11, 6, 3, '#0284C7');
      rect(ctx, 9, 11, 6, 3, '#0284C7');
    } else if (kind === 'fish') {
      rect(ctx, 3, 5, 9, 6, '#38E8FF');
      rect(ctx, 11, 4, 3, 8, '#0284C7');
      rect(ctx, 5, 6, 2, 2, '#FFFFFF');
      rect(ctx, 5, 7, 1, 1, '#111827');
    } else if (kind === 'keep') {
      rect(ctx, 2, 2, 12, 12, '#B0BAC4');
      rect(ctx, 2, 1, 3, 3, '#E2E8F0');
      rect(ctx, 6, 1, 4, 3, '#E2E8F0');
      rect(ctx, 11, 1, 3, 3, '#E2E8F0');
      rect(ctx, 6, 8, 4, 6, '#8B572A');
      rect(ctx, 4, 5, 2, 2, '#FFD43B');
      rect(ctx, 10, 5, 2, 2, '#FFD43B');
    } else if (kind === 'farm') {
      rect(ctx, 2, 9, 12, 5, '#7A4B23');
      rect(ctx, 7, 9, 2, 5, '#38BDF8');
      for (let i = 0; i < 6; i++) rect(ctx, 2 + i * 2, 4 + (i % 2), 1, 5, '#FFE047');
    } else if (kind === 'mine') {
      rect(ctx, 2, 3, 12, 11, '#7D8994');
      rect(ctx, 5, 6, 6, 8, '#1E242B');
      rect(ctx, 4, 5, 8, 1, '#B87E45');
      rect(ctx, 3, 4, 2, 2, '#38E8FF');
      rect(ctx, 11, 5, 2, 2, '#38E8FF');
    } else if (kind === 'smithy') {
      rect(ctx, 2, 4, 12, 10, '#64748B');
      rect(ctx, 5, 6, 6, 5, '#FF7A21');
      rect(ctx, 6, 7, 4, 3, '#FFE047');
      rect(ctx, 3, 12, 10, 2, '#1E293B');
    } else if (kind === 'enchant') {
      rect(ctx, 3, 6, 10, 8, '#4C1D95');
      rect(ctx, 5, 3, 6, 4, '#C084FC');
      rect(ctx, 6, 8, 4, 4, '#38E8FF');
    }
  });
}

// ===== 32x32 DETAILED HERO =====
export function getHeroSprite(weaponTier = 0, armorTier = -1, helmetTier = -1, walkFrame = 0) {
  const key = `${weaponTier}_${armorTier}_${helmetTier}_${walkFrame}`;
  if (heroCache.has(key)) return heroCache.get(key);

  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const shirt = armorTier >= 0 ? RARITIES[armorTier].color : '#29B6F6';
  const shirtDark = armorTier >= 0 ? RARITIES[armorTier].frame : '#0284C7';
  const helm = helmetTier >= 0 ? RARITIES[helmetTier].color : null;
  const wCol = RARITIES[Math.max(0, weaponTier)].color;
  const wFrame = RARITIES[Math.max(0, weaponTier)].frame;

  // Cape accent for Rare+ armor
  if (armorTier >= 2) {
    rect(ctx, 8, 13, 16, 11, armorTier >= 4 ? '#E11D48' : '#7C3AED');
  }

  // Head
  outlineBox(ctx, 9, 3, 14, 11, '#F6C7A6', '#FFE2C7', '#D9A079', '#24170E');
  // Detailed hair
  rect(ctx, 10, 4, 12, 4, '#5D3A1A');
  rect(ctx, 10, 5, 4, 2, '#7D4E26');
  rect(ctx, 10, 7, 2, 2, '#5D3A1A');
  rect(ctx, 20, 7, 2, 2, '#5D3A1A');
  // Expressive eyes
  rect(ctx, 12, 9, 3, 2, '#FFFFFF');
  rect(ctx, 13, 9, 2, 2, '#1E293B');
  rect(ctx, 17, 9, 3, 2, '#FFFFFF');
  rect(ctx, 18, 9, 2, 2, '#1E293B');
  // Mouth
  rect(ctx, 14, 12, 4, 1, '#C57B57');

  // Optional helmet
  if (helm) {
    outlineBox(ctx, 8, 1, 16, 7, helm, '#FFFFFF', RARITIES[helmetTier].frame, '#24170E');
    rect(ctx, 9, 7, 2, 4, helm);
    rect(ctx, 21, 7, 2, 4, helm);
  }

  // Torso / armor
  outlineBox(ctx, 8, 13, 16, 10, shirt, '#FFFFFF', shirtDark, '#24170E');
  fillNoise(ctx, 10, 15, 12, 6, [shirt, shirt, shirtDark], 3);
  rect(ctx, 13, 16, 6, 2, '#FFFFFF');

  // Arms
  outlineBox(ctx, 4, 14, 5, 8, '#F6C7A6', '#FFE2C7', '#D9A079', '#24170E');
  outlineBox(ctx, 23, 14, 5, 8, '#F6C7A6', '#FFE2C7', '#D9A079', '#24170E');

  // Legs animated
  const lOff = walkFrame === 1 ? 2 : 0;
  const rOff = walkFrame === 2 ? 2 : 0;
  outlineBox(ctx, 9, 22 + lOff, 6, 8, '#3B5BDB', '#60A5FA', '#1E3A8A', '#24170E');
  outlineBox(ctx, 17, 22 + rOff, 6, 8, '#3B5BDB', '#60A5FA', '#1E3A8A', '#24170E');

  // Held sword on right
  rect(ctx, 25, 12, 4, 3, '#FFD43B');
  for (let i = 0; i < 8; i++) {
    rect(ctx, 25 + Math.floor(i * 0.4), 10 - i, 4, 3, '#24170E');
    rect(ctx, 26 + Math.floor(i * 0.4), 11 - i, 2, 2, wCol);
    px(ctx, 26 + Math.floor(i * 0.4), 11 - i, i > 4 ? '#FFFFFF' : wFrame);
  }

  heroCache.set(key, c);
  return c;
}

// ===== 32x32 DETAILED MOBS =====
function buildSlime(body = '#4ADE4D', hi = '#B6FFB3', dark = '#1F9D2B') {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 4, 8, 24, 20, body, hi, dark, '#113A16');
  fillNoise(ctx, 6, 10, 20, 16, [body, body, hi, dark], 8);
  // Inner core glow
  rect(ctx, 10, 14, 12, 9, 'rgba(255,255,255,0.28)');
  // Gloss highlight
  rect(ctx, 7, 10, 6, 4, '#D9FFD7');
  // Eyes & smile
  rect(ctx, 9, 17, 4, 4, '#113A16');
  rect(ctx, 19, 17, 4, 4, '#113A16');
  rect(ctx, 10, 18, 1, 1, '#FFFFFF');
  rect(ctx, 20, 18, 1, 1, '#FFFFFF');
  rect(ctx, 14, 22, 4, 2, '#113A16');
  return c;
}

function buildZombie() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 9, 2, 14, 12, '#62B854', '#8CE07A', '#3D7E33', '#162415');
  fillNoise(ctx, 10, 4, 12, 9, ['#62B854', '#55A848', '#72C963'], 21);
  rect(ctx, 11, 8, 4, 2, '#112211');
  rect(ctx, 17, 8, 4, 2, '#112211');
  rect(ctx, 13, 11, 6, 1, '#2D5925');
  outlineBox(ctx, 8, 14, 16, 10, '#2AA6B5', '#5CE1E6', '#166D78', '#162415');
  outlineBox(ctx, 4, 14, 5, 7, '#62B854', '#8CE07A', '#3D7E33', '#162415');
  outlineBox(ctx, 23, 14, 5, 7, '#62B854', '#8CE07A', '#3D7E33', '#162415');
  outlineBox(ctx, 9, 23, 6, 7, '#3F51B5', '#6479E0', '#232F75', '#162415');
  outlineBox(ctx, 17, 23, 6, 7, '#3F51B5', '#6479E0', '#232F75', '#162415');
  return c;
}

function buildSkeleton(frost = false) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const bone = frost ? '#E0F7FF' : '#F1F5F9';
  const hi = '#FFFFFF';
  const shade = frost ? '#7DD3FC' : '#CBD5E1';
  const eye = frost ? '#0EA5E9' : '#1E293B';

  outlineBox(ctx, 9, 2, 14, 12, bone, hi, shade, '#262B30');
  rect(ctx, 11, 7, 4, 3, eye);
  rect(ctx, 17, 7, 4, 3, eye);
  rect(ctx, 15, 10, 2, 2, '#475569');
  // Ribcage
  outlineBox(ctx, 10, 14, 12, 10, '#334155', '#475569', '#1E293B', '#111827');
  rect(ctx, 11, 15, 10, 2, bone);
  rect(ctx, 11, 18, 10, 2, bone);
  rect(ctx, 15, 14, 2, 10, bone);
  // Limbs
  outlineBox(ctx, 6, 14, 4, 9, bone, hi, shade, '#262B30');
  outlineBox(ctx, 22, 14, 4, 9, bone, hi, shade, '#262B30');
  outlineBox(ctx, 11, 24, 4, 7, bone, hi, shade, '#262B30');
  outlineBox(ctx, 17, 24, 4, 7, bone, hi, shade, '#262B30');
  return c;
}

function buildSpider() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Legs
  const legs = [[2, 10], [2, 16], [2, 22], [24, 10], [24, 16], [24, 22]];
  legs.forEach(([x, y]) => {
    outlineBox(ctx, x, y, 6, 4, '#3C3236', '#5C4D52', '#1F191C', '#111111');
  });
  outlineBox(ctx, 7, 9, 18, 15, '#3A2E32', '#5A4A4F', '#241B1E', '#111111');
  // Glowing red eyes cluster
  rect(ctx, 10, 15, 4, 3, '#FF2A2A');
  rect(ctx, 18, 15, 4, 3, '#FF2A2A');
  rect(ctx, 14, 17, 2, 2, '#FF5252');
  rect(ctx, 16, 17, 2, 2, '#FF5252');
  px(ctx, 11, 15, '#FFD0D0');
  px(ctx, 19, 15, '#FFD0D0');
  return c;
}

function buildCreeper(flash = false) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const pal = flash
    ? ['#FFFFFF', '#F0FFF0', '#FFFFFF', '#E5FFE5']
    : ['#34CE42', '#55E85E', '#219E2D', '#80FF85'];
  outlineBox(ctx, 9, 2, 14, 12, pal[0], pal[3], pal[2], '#103B14');
  fillNoise(ctx, 10, 3, 12, 10, pal, 6);
  // Iconic face
  const face = flash ? '#262626' : '#0E1F10';
  rect(ctx, 11, 6, 4, 3, face);
  rect(ctx, 17, 6, 4, 3, face);
  rect(ctx, 14, 9, 4, 4, face);
  rect(ctx, 12, 11, 2, 3, face);
  rect(ctx, 18, 11, 2, 3, face);
  // Body & legs
  outlineBox(ctx, 10, 14, 12, 11, pal[0], pal[3], pal[2], '#103B14');
  fillNoise(ctx, 11, 15, 10, 9, pal, 19);
  outlineBox(ctx, 8, 24, 6, 6, pal[0], pal[3], pal[2], '#103B14');
  outlineBox(ctx, 18, 24, 6, 6, pal[0], pal[3], pal[2], '#103B14');
  return c;
}

function buildPiglin() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 8, 2, 16, 12, '#F3A683', '#FFD0B5', '#C87854', '#261414');
  rect(ctx, 6, 5, 3, 5, '#E6B800');
  rect(ctx, 23, 5, 3, 5, '#E6B800');
  rect(ctx, 11, 7, 3, 2, '#1E1111');
  rect(ctx, 18, 7, 3, 2, '#1E1111');
  rect(ctx, 13, 10, 6, 3, '#D47B5B');
  outlineBox(ctx, 8, 14, 16, 10, '#5D4037', '#8D6E63', '#3E2723', '#261414');
  rect(ctx, 12, 16, 8, 3, '#FFD43B');
  outlineBox(ctx, 9, 23, 6, 7, '#4E342E', '#6D4C41', '#2B1B17', '#261414');
  outlineBox(ctx, 17, 23, 6, 7, '#4E342E', '#6D4C41', '#2B1B17', '#261414');
  return c;
}

function buildBlaze(ice = false) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const main = ice ? '#38BDF8' : '#FFE042';
  const hi = '#FFFFFF';
  const dark = ice ? '#0284C7' : '#F97316';
  outlineBox(ctx, 9, 3, 14, 11, main, hi, dark, '#2E1804');
  rect(ctx, 11, 8, 3, 2, '#1E1111');
  rect(ctx, 18, 8, 3, 2, '#1E1111');
  // Floating rods
  const rods = [[4, 12], [24, 11], [7, 21], [21, 20], [14, 18]];
  rods.forEach(([x, y]) => {
    outlineBox(ctx, x, y, 4, 8, main, hi, dark, '#2E1804');
  });
  return c;
}

function buildGolem(snow = false) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const body = snow ? '#E0F2FE' : '#CFD8DC';
  const hi = '#FFFFFF';
  const dark = snow ? '#7DD3FC' : '#78909C';
  outlineBox(ctx, 8, 2, 16, 12, body, hi, dark, '#263238');
  rect(ctx, 11, 7, 3, 2, snow ? '#0284C7' : '#EF4444');
  rect(ctx, 18, 7, 3, 2, snow ? '#0284C7' : '#EF4444');
  rect(ctx, 15, 9, 2, 4, snow ? '#F97316' : '#90A4AE');
  outlineBox(ctx, 5, 13, 22, 12, body, hi, dark, '#263238');
  rect(ctx, 7, 15, 6, 4, snow ? '#38BDF8' : '#63C74D');
  outlineBox(ctx, 1, 14, 5, 13, body, hi, dark, '#263238');
  outlineBox(ctx, 26, 14, 5, 13, body, hi, dark, '#263238');
  outlineBox(ctx, 8, 24, 6, 7, body, hi, dark, '#263238');
  outlineBox(ctx, 18, 24, 6, 7, body, hi, dark, '#263238');
  return c;
}

function makeCrowned(base) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  ctx.drawImage(base, 0, 2, 32, 30);
  // Rich golden crown
  rect(ctx, 9, 0, 14, 6, '#4A2C06');
  rect(ctx, 10, 2, 12, 3, '#FFD43B');
  rect(ctx, 10, 1, 2, 3, '#FFF59D');
  rect(ctx, 15, 0, 2, 4, '#FFF59D');
  rect(ctx, 20, 1, 2, 3, '#FFF59D');
  rect(ctx, 15, 3, 2, 2, '#FF2A2A');
  return c;
}

function buildVillager() {
  return upscale16((ctx) => {
    rect(ctx, 5, 1, 6, 6, '#24170E');
    rect(ctx, 6, 2, 4, 4, '#C68B53');
    rect(ctx, 7, 3, 1, 1, '#1E293B');
    rect(ctx, 9, 3, 1, 1, '#1E293B');
    rect(ctx, 4, 7, 8, 6, '#6D4C41');
    rect(ctx, 5, 13, 2, 3, '#4E342E');
    rect(ctx, 9, 13, 2, 3, '#4E342E');
  });
}

function buildEnderman() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 10, 2, 12, 10, '#181822', '#2E2E3E', '#0D0D14', '#000000');
  rect(ctx, 11, 7, 4, 2, '#E879F9');
  rect(ctx, 17, 7, 4, 2, '#E879F9');
  rect(ctx, 12, 7, 2, 2, '#FFFFFF');
  rect(ctx, 18, 7, 2, 2, '#FFFFFF');
  outlineBox(ctx, 11, 12, 10, 10, '#181822', '#2E2E3E', '#0D0D14', '#000000');
  rect(ctx, 7, 11, 3, 14, '#181822');
  rect(ctx, 22, 11, 3, 14, '#181822');
  rect(ctx, 12, 22, 3, 9, '#181822');
  rect(ctx, 17, 22, 3, 9, '#181822');
  return c;
}

function buildWitch() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Pointy hat
  rect(ctx, 13, 1, 6, 4, '#2E1065');
  rect(ctx, 10, 4, 12, 4, '#3B0764');
  rect(ctx, 6, 7, 20, 3, '#1E1B4B');
  rect(ctx, 10, 6, 12, 2, '#22C55E');
  // Face
  outlineBox(ctx, 10, 9, 12, 8, '#D8B49B', '#F0D5C2', '#A67F68', '#24170E');
  rect(ctx, 12, 12, 2, 2, '#1E293B');
  rect(ctx, 18, 12, 2, 2, '#1E293B');
  rect(ctx, 15, 13, 2, 4, '#B3886D');
  // Robe
  outlineBox(ctx, 8, 17, 16, 12, '#581C87', '#9333EA', '#3B0764', '#1E1B4B');
  rect(ctx, 13, 18, 6, 10, '#7E22CE');
  // Toxic flask in hand
  rect(ctx, 22, 18, 6, 6, '#14532D');
  rect(ctx, 23, 19, 4, 4, '#4ADE80');
  return c;
}

function buildShieldZombie() {
  const c = buildZombie();
  const ctx = c.getContext('2d');
  // Heavy iron shield strapped to left arm
  outlineBox(ctx, 1, 10, 10, 16, '#94A3B8', '#E2E8F0', '#475569', '#1E293B');
  rect(ctx, 3, 12, 6, 12, '#64748B');
  rect(ctx, 5, 14, 2, 8, '#FFD43B');
  // Iron helmet rim
  outlineBox(ctx, 8, 1, 16, 6, '#CBD5E1', '#FFFFFF', '#64748B', '#1E293B');
  return c;
}

function buildEliteCrate() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 4, 6, 24, 22, '#FFD43B', '#FFF9C4', '#B45309', '#24170E');
  rect(ctx, 4, 15, 24, 3, '#24170E');
  rect(ctx, 9, 7, 4, 20, '#A855F7');
  rect(ctx, 19, 7, 4, 20, '#A855F7');
  outlineBox(ctx, 13, 12, 6, 9, '#FF4D6D', '#FFC2D1', '#9F1239', '#24170E');
  rect(ctx, 15, 14, 2, 3, '#FFFFFF');
  rect(ctx, 2, 2, 3, 3, '#FFFFFF');
  rect(ctx, 27, 3, 3, 3, '#FFE14D');
  return c;
}

function buildPetWolf() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Tail
  outlineBox(ctx, 2, 16, 7, 5, '#E2E8F0', '#FFFFFF', '#94A3B8', '#1E293B');
  // Body
  outlineBox(ctx, 7, 15, 16, 10, '#E2E8F0', '#FFFFFF', '#94A3B8', '#1E293B');
  // Collar
  rect(ctx, 17, 15, 3, 10, '#EF4444');
  // Head
  outlineBox(ctx, 17, 7, 12, 11, '#F1F5F9', '#FFFFFF', '#94A3B8', '#1E293B');
  rect(ctx, 18, 4, 3, 4, '#64748B');
  rect(ctx, 25, 4, 3, 4, '#64748B');
  rect(ctx, 24, 11, 2, 2, '#1E293B');
  rect(ctx, 27, 13, 3, 3, '#334155');
  // Legs
  outlineBox(ctx, 8, 24, 4, 6, '#CBD5E1', '#FFFFFF', '#64748B', '#1E293B');
  outlineBox(ctx, 18, 24, 4, 6, '#CBD5E1', '#FFFFFF', '#64748B', '#1E293B');
  return c;
}

function buildPetAllay() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Glowing wings
  outlineBox(ctx, 2, 11, 9, 10, '#7DD3FC', '#E0F2FE', '#0284C7', '#0C4A6E');
  outlineBox(ctx, 21, 11, 9, 10, '#7DD3FC', '#E0F2FE', '#0284C7', '#0C4A6E');
  // Head & body
  outlineBox(ctx, 9, 5, 14, 13, '#38BDF8', '#BAE6FD', '#0284C7', '#0C4A6E');
  rect(ctx, 12, 11, 2, 4, '#FFFFFF');
  rect(ctx, 18, 11, 2, 4, '#FFFFFF');
  outlineBox(ctx, 11, 17, 10, 10, '#0EA5E9', '#7DD3FC', '#0369A1', '#0C4A6E');
  // Little emerald sparkle
  rect(ctx, 14, 20, 4, 4, '#2EE86C');
  return c;
}

function buildPetGolem() {
  const c = buildGolem(false);
  const ctx = c.getContext('2d');
  // Golden chest emblem to distinguish ally Mini-Golem
  rect(ctx, 13, 16, 6, 5, '#FFD43B');
  rect(ctx, 14, 17, 4, 3, '#FFF59D');
  return c;
}

function buildShieldIcon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 5, 3, 22, 16, '#38BDF8', '#E0F2FE', '#0284C7', '#0C4A6E');
  outlineBox(ctx, 8, 17, 16, 8, '#38BDF8', '#BAE6FD', '#0284C7', '#0C4A6E');
  outlineBox(ctx, 11, 23, 10, 6, '#0EA5E9', '#7DD3FC', '#0369A1', '#0C4A6E');
  rect(ctx, 14, 7, 4, 16, '#FFFFFF');
  rect(ctx, 9, 11, 14, 4, '#FFFFFF');
  return c;
}

function buildCometIcon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Fiery diagonal tail
  rect(ctx, 18, 2, 11, 7, '#FF5722');
  rect(ctx, 14, 6, 12, 8, '#FF7B00');
  rect(ctx, 11, 10, 11, 9, '#FFD43B');
  // Meteor rock core
  outlineBox(ctx, 4, 12, 16, 16, '#7C2D12', '#FDBA74', '#451A03', '#1C0D02');
  rect(ctx, 6, 15, 6, 5, '#FF7B00');
  rect(ctx, 12, 20, 5, 5, '#FFE14D');
  return c;
}

function buildSummonIcon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  // Friendly glowing cyan knight helmet + gold crown
  outlineBox(ctx, 7, 5, 18, 16, '#22D3EE', '#ECFEFF', '#0E7490', '#083344');
  rect(ctx, 10, 2, 12, 4, '#FFD43B');
  rect(ctx, 10, 12, 4, 3, '#FFFFFF');
  rect(ctx, 18, 12, 4, 3, '#FFFFFF');
  outlineBox(ctx, 9, 21, 14, 8, '#38BDF8', '#BAE6FD', '#0284C7', '#083344');
  rect(ctx, 14, 22, 4, 6, '#FFD43B');
  return c;
}

function buildFrostNovaIcon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 14, 2, 4, 28, '#0284C7');
  rect(ctx, 2, 14, 28, 4, '#0284C7');
  rect(ctx, 15, 3, 2, 26, '#E0F2FE');
  rect(ctx, 3, 15, 26, 2, '#E0F2FE');
  outlineBox(ctx, 8, 8, 16, 16, '#38BDF8', '#FFFFFF', '#0284C7', '#0C4A6E');
  rect(ctx, 12, 12, 8, 8, '#FFFFFF');
  return c;
}

function buildTntBarrageIcon() {
  const c = buildTnt();
  const ctx = c.getContext('2d');
  rect(ctx, 14, 0, 4, 4, '#FFD43B');
  rect(ctx, 12, 0, 2, 2, '#FF4D4D');
  rect(ctx, 18, 0, 2, 2, '#FF4D4D');
  return c;
}

function buildVampirismIcon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 11, 4, 10, 10, '#FF4D6D', '#FFC2D1', '#9F1239', '#4C0519');
  outlineBox(ctx, 6, 12, 20, 14, '#E11D48', '#FF8FA3', '#881337', '#4C0519');
  rect(ctx, 9, 14, 5, 5, '#FFE0E7');
  return c;
}

function buildAllyMinion() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 9, 2, 14, 12, '#38BDF8', '#E0F2FE', '#0284C7', '#082F49');
  rect(ctx, 11, 1, 10, 3, '#FFD43B');
  rect(ctx, 11, 8, 3, 2, '#FFFFFF');
  rect(ctx, 18, 8, 3, 2, '#FFFFFF');
  outlineBox(ctx, 8, 14, 16, 10, '#0EA5E9', '#BAE6FD', '#0369A1', '#082F49');
  rect(ctx, 13, 16, 6, 4, '#FFD43B');
  outlineBox(ctx, 9, 24, 6, 6, '#1E40AF', '#60A5FA', '#1E3A8A', '#082F49');
  outlineBox(ctx, 17, 24, 6, 6, '#1E40AF', '#60A5FA', '#1E3A8A', '#082F49');
  // Small glowing sword
  rect(ctx, 25, 12, 3, 10, '#7DD3FC');
  rect(ctx, 24, 18, 5, 2, '#FFD43B');
  return c;
}

function buildTintedHumanoid(body, shirt, eye) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 9, 3, 14, 11, body, '#FFFFFF', body);
  rect(ctx, 12, 8, 3, 2, eye); rect(ctx, 17, 8, 3, 2, eye);
  outlineBox(ctx, 8, 14, 16, 10, shirt, shirt, '#1E1E1E');
  outlineBox(ctx, 4, 14, 4, 8, body, '#FFFFFF', body);
  outlineBox(ctx, 24, 14, 4, 8, body, '#FFFFFF', body);
  outlineBox(ctx, 9, 24, 6, 7, shirt, shirt, '#111111');
  outlineBox(ctx, 17, 24, 6, 7, shirt, shirt, '#111111');
  return c;
}

function buildMushroomMob(giant) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const cap = giant ? '#9333EA' : '#DC2626';
  outlineBox(ctx, 5, 3, 22, 11, cap, '#FFFFFF', '#4A044E');
  rect(ctx, 9, 5, 4, 4, '#FFFFFF'); rect(ctx, 19, 6, 5, 4, '#FFFFFF');
  outlineBox(ctx, 10, 14, 12, 11, '#E5D5C5', '#FFFFFF', '#9C8A78');
  rect(ctx, 12, 17, 3, 2, '#24170E'); rect(ctx, 17, 17, 3, 2, '#24170E');
  outlineBox(ctx, 9, 24, 5, 7, '#C7B4A0', '#FFFFFF', '#8A7763');
  outlineBox(ctx, 18, 24, 5, 7, '#C7B4A0', '#FFFFFF', '#8A7763');
  return c;
}

function buildTintedSpider(body, eye) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  [[2, 10], [2, 16], [2, 22], [24, 10], [24, 16], [24, 22]].forEach(([x, y]) =>
    outlineBox(ctx, x, y, 6, 4, body, body, '#111111')
  );
  outlineBox(ctx, 7, 9, 18, 15, body, '#FFFFFF', '#111111');
  rect(ctx, 10, 15, 4, 3, eye); rect(ctx, 18, 15, 4, 3, eye);
  return c;
}

function buildTintedGolem(body, shade, eye) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 8, 2, 16, 12, body, '#FFFFFF', shade);
  rect(ctx, 11, 7, 3, 3, eye); rect(ctx, 18, 7, 3, 3, eye);
  outlineBox(ctx, 5, 13, 22, 12, body, body, shade);
  outlineBox(ctx, 1, 14, 5, 13, body, body, shade); outlineBox(ctx, 26, 14, 5, 13, body, body, shade);
  outlineBox(ctx, 8, 24, 6, 7, body, body, shade); outlineBox(ctx, 18, 24, 6, 7, body, body, shade);
  return c;
}

function buildGuardian(elder) {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  const main = elder ? '#CBD5E1' : '#0891B2';
  const dk = elder ? '#475569' : '#155E75';
  const sp = elder ? '#38BDF8' : '#F97316';
  rect(ctx, 4, 13, 4, 6, sp); rect(ctx, 24, 13, 4, 6, sp); rect(ctx, 13, 3, 6, 4, sp); rect(ctx, 13, 25, 6, 4, sp);
  outlineBox(ctx, 7, 7, 18, 18, main, '#FFFFFF', dk);
  outlineBox(ctx, 12, 12, 8, 8, '#FFFFFF', '#FFFFFF', '#CBD5E1');
  rect(ctx, 14, 14, 4, 4, sp);
  return c;
}

function buildWarden() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 4, 2, 5, 9, '#2DD4BF'); rect(ctx, 23, 2, 5, 9, '#2DD4BF');
  outlineBox(ctx, 8, 4, 16, 11, '#0F2A30', '#2DD4BF', '#061317');
  rect(ctx, 10, 8, 12, 4, '#0B1A1F');
  outlineBox(ctx, 5, 14, 22, 12, '#0F2A30', '#1B4D54', '#051013');
  rect(ctx, 12, 17, 8, 6, '#5EEAD4');
  outlineBox(ctx, 2, 15, 4, 12, '#0F2A30', '#2DD4BF', '#051013');
  outlineBox(ctx, 26, 15, 4, 12, '#0F2A30', '#2DD4BF', '#051013');
  outlineBox(ctx, 9, 25, 5, 6, '#0F2A30', '#1B4D54', '#051013');
  outlineBox(ctx, 18, 25, 5, 6, '#0F2A30', '#1B4D54', '#051013');
  return c;
}

function buildWitherSkeleton() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 9, 2, 14, 12, '#262626', '#525252', '#000000');
  rect(ctx, 11, 7, 4, 3, '#C084FC'); rect(ctx, 17, 7, 4, 3, '#C084FC');
  outlineBox(ctx, 10, 14, 12, 10, '#171717', '#404040', '#000000');
  rect(ctx, 11, 16, 10, 2, '#525252'); rect(ctx, 11, 19, 10, 2, '#525252');
  outlineBox(ctx, 11, 24, 4, 7, '#262626', '#525252', '#000000');
  outlineBox(ctx, 17, 24, 4, 7, '#262626', '#525252', '#000000');
  return c;
}

function buildShulker() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 6, 5, 20, 10, '#9333EA', '#E879F9', '#581C87');
  outlineBox(ctx, 9, 12, 14, 10, '#FEF3C7', '#FFFFFF', '#D6D3D1');
  rect(ctx, 12, 15, 3, 3, '#24170E'); rect(ctx, 17, 15, 3, 3, '#24170E');
  outlineBox(ctx, 6, 19, 20, 10, '#7E22CE', '#C084FC', '#4C1D95');
  return c;
}

function buildEnderDragon() {
  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  rect(ctx, 1, 8, 8, 12, '#1E1B2E'); rect(ctx, 23, 8, 8, 12, '#1E1B2E');
  rect(ctx, 2, 10, 5, 8, '#6D28D9'); rect(ctx, 25, 10, 5, 8, '#6D28D9');
  outlineBox(ctx, 8, 5, 16, 14, '#18181B', '#52525B', '#000000');
  rect(ctx, 10, 11, 4, 3, '#E879F9'); rect(ctx, 18, 11, 4, 3, '#E879F9');
  rect(ctx, 12, 16, 8, 4, '#3F3F46');
  outlineBox(ctx, 10, 19, 12, 10, '#18181B', '#4C1D95', '#000000');
  rect(ctx, 13, 21, 6, 6, '#C084FC');
  return c;
}

function buildSkillIcon(perkId) {
  const perk = PERKS.find((p) => p.id === perkId);
  const spec = perk && perk.spec;
  const pCol = spec ? spec.primary : '#38BDF8';
  const aCol = spec ? spec.accent : '#FFFFFF';
  const arch = spec ? spec.archetype : 'PulseNova';

  const c = makeCanvas(32, 32);
  const ctx = c.getContext('2d');
  outlineBox(ctx, 2, 2, 28, 28, '#1E1624', pCol, '#0F0B14', '#24170E');
  ctx.fillStyle = pCol;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(4, 4, 24, 24);
  ctx.globalAlpha = 1;

  if (arch === 'ProjectileVolley') {
    [-7, 0, 7].forEach((oy) => {
      rect(ctx, 6, 15 + oy, 16, 3, pCol);
      rect(ctx, 20, 13 + oy, 5, 7, aCol);
      rect(ctx, 23, 15 + oy, 3, 3, '#FFFFFF');
    });
  } else if (arch === 'BoomerangArc') {
    outlineBox(ctx, 7, 7, 18, 6, pCol, '#FFFFFF', pCol);
    outlineBox(ctx, 19, 7, 6, 18, aCol, '#FFFFFF', aCol);
    rect(ctx, 10, 20, 6, 5, pCol);
  } else if (arch === 'OrbitRing') {
    outlineBox(ctx, 12, 12, 8, 8, '#FFFFFF', '#FFFFFF', aCol);
    outlineBox(ctx, 13, 4, 6, 6, pCol, '#FFFFFF', pCol);
    outlineBox(ctx, 13, 22, 6, 6, pCol, '#FFFFFF', pCol);
    outlineBox(ctx, 4, 13, 6, 6, aCol, '#FFFFFF', aCol);
    outlineBox(ctx, 22, 13, 6, 6, aCol, '#FFFFFF', aCol);
  } else if (arch === 'SkyStrike') {
    rect(ctx, 12, 4, 8, 18, pCol);
    rect(ctx, 14, 4, 4, 18, '#FFFFFF');
    outlineBox(ctx, 7, 20, 18, 7, aCol, '#FFFFFF', pCol);
  } else if (arch === 'PulseNova') {
    outlineBox(ctx, 5, 5, 22, 22, pCol, aCol, '#111111');
    outlineBox(ctx, 9, 9, 14, 14, aCol, '#FFFFFF', pCol);
    rect(ctx, 13, 13, 6, 6, '#FFFFFF');
  } else if (arch === 'GroundZone') {
    outlineBox(ctx, 5, 14, 22, 12, pCol, aCol, '#111111');
    rect(ctx, 9, 17, 5, 4, aCol);
    rect(ctx, 17, 19, 6, 4, '#FFFFFF');
    rect(ctx, 13, 9, 3, 4, aCol); rect(ctx, 19, 7, 3, 5, pCol);
  } else if (arch === 'ChainArc') {
    rect(ctx, 6, 6, 6, 6, aCol);
    rect(ctx, 12, 10, 8, 3, pCol);
    rect(ctx, 13, 13, 6, 6, '#FFFFFF');
    rect(ctx, 19, 18, 5, 3, pCol);
    rect(ctx, 20, 20, 6, 6, aCol);
  } else if (arch === 'TurretTotem') {
    outlineBox(ctx, 10, 15, 12, 12, pCol, '#FFFFFF', '#111111');
    outlineBox(ctx, 8, 7, 16, 10, aCol, '#FFFFFF', pCol);
    rect(ctx, 14, 9, 4, 4, '#FFFFFF');
  } else if (arch === 'CompanionSummon') {
    outlineBox(ctx, 9, 6, 14, 12, pCol, '#FFFFFF', '#111111');
    rect(ctx, 12, 11, 3, 2, aCol); rect(ctx, 17, 11, 3, 2, aCol);
    outlineBox(ctx, 8, 18, 16, 9, aCol, '#FFFFFF', pCol);
  } else if (arch === 'BeamSweep') {
    rect(ctx, 4, 11, 24, 10, pCol);
    rect(ctx, 4, 13, 24, 6, aCol);
    rect(ctx, 4, 15, 24, 2, '#FFFFFF');
    outlineBox(ctx, 4, 9, 7, 14, aCol, '#FFFFFF', pCol);
  } else if (arch === 'ReactiveProc') {
    outlineBox(ctx, 9, 7, 14, 18, pCol, aCol, '#111111');
    rect(ctx, 5, 12, 4, 3, '#FFFFFF'); rect(ctx, 23, 12, 4, 3, '#FFFFFF');
    rect(ctx, 14, 4, 4, 4, aCol); rect(ctx, 14, 24, 4, 4, aCol);
  } else {
    outlineBox(ctx, 7, 7, 18, 18, pCol, '#FFFFFF', '#111111');
    rect(ctx, 13, 9, 6, 14, aCol);
    rect(ctx, 9, 13, 14, 6, aCol);
    rect(ctx, 14, 14, 4, 4, '#FFFFFF');
  }
  return c;
}

export const SPRITES = {
  emerald: buildEmerald(),
  ore: buildOre(),
  ticket: buildTicket(),
  xp: buildXpOrb(),
  apple: buildApple(),
  chest: buildCaseSprite('wood'),
  case_wood: buildCaseSprite('wood'),
  case_iron: buildCaseSprite('iron'),
  case_diamond: buildCaseSprite('diamond'),
  case_mythic: buildCaseSprite('mythic'),
  tnt: buildTnt(),
  gold_vein: buildGoldVein(),
  magnet_star: buildMagnetStar(),
  elite_crate: buildEliteCrate(),
  pet_wolf: buildPetWolf(),
  pet_allay: buildPetAllay(),
  pet_golem: buildPetGolem(),
  bow: buildSimpleIcon('bow'),
  pickaxe: buildSimpleIcon('pickaxe'),
  lightning: buildSimpleIcon('lightning'),
  fire: buildSimpleIcon('fire'),
  shield: buildShieldIcon(),
  comet: buildCometIcon(),
  summon: buildSummonIcon(),
  frost_nova: buildFrostNovaIcon(),
  tnt_barrage: buildTntBarrageIcon(),
  vampirism: buildVampirismIcon(),
  ally_minion: buildAllyMinion(),
  boots: buildSimpleIcon('boots'),
  fish: buildSimpleIcon('fish'),
  keep: buildSimpleIcon('keep'),
  farm: buildSimpleIcon('farm'),
  mine: buildSimpleIcon('mine'),
  smithy: buildSimpleIcon('smithy'),
  enchant: buildSimpleIcon('enchant'),
  sword: buildSwordTier('#38BDF8', '#0284C7'),
  villager: buildVillager(),
  water0: buildWaterTile(0),
  water1: buildWaterTile(1),
  cobble: buildCobbleTile(),
  trees: {
    meadow: buildTree('meadow'),
    birch: buildTree('birch'),
    frost: buildTree('frost'),
    nether: buildTree('nether'),
    desert: buildTree('desert'),
    mushroom: buildTree('mushroom'),
    jungle: buildTree('jungle'),
    ocean: buildTree('ocean'),
    mansion: buildTree('mansion'),
    amethyst: buildTree('amethyst'),
    basalt: buildTree('basalt'),
    deepdark: buildTree('deepdark'),
    bastion: buildTree('bastion'),
    end_citadel: buildTree('end_citadel'),
  },
  tiles: {
    meadow: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'meadow')),
    birch: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'birch')),
    frost: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'frost')),
    nether: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'nether')),
    desert: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'desert')),
    mushroom: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'mushroom')),
    jungle: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'jungle')),
    ocean: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'ocean')),
    mansion: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'mansion')),
    amethyst: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'amethyst')),
    basalt: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'basalt')),
    deepdark: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'deepdark')),
    bastion: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'bastion')),
    end_citadel: [0, 1, 2, 3].map((v) => buildBiomeTile(v, 'end_citadel')),
  },
  mobs: {
    slime: buildSlime(),
    slime_king: makeCrowned(buildSlime('#3DE37B', '#C4FFD7', '#138A40')),
    zombie: buildZombie(),
    skeleton: buildSkeleton(false),
    frost_skeleton: buildSkeleton(true),
    spider: buildSpider(),
    creeper: buildCreeper(false),
    creeper_flash: buildCreeper(true),
    piglin: buildPiglin(),
    blaze: buildBlaze(false),
    enderman: buildEnderman(),
    witch: buildWitch(),
    shield_zombie: buildShieldZombie(),
    golem: makeCrowned(buildGolem(false)),
    snow_golem: buildGolem(true),
    ice_lord: makeCrowned(buildBlaze(true)),
    nether_lord: makeCrowned(buildBlaze(false)),
    husk: buildTintedHumanoid('#D6B67C', '#9E7B42', '#3B2B13'),
    pharaoh: makeCrowned(buildTintedHumanoid('#FACC15', '#B45309', '#0EA5E9')),
    spore_slime: buildSlime('#A855F7', '#F0ABFC', '#581C87'),
    mushroom_cow: buildMushroomMob(false),
    mushroom_titan: makeCrowned(buildMushroomMob(true)),
    jungle_spider: buildTintedSpider('#166534', '#84CC16'),
    jungle_idol: makeCrowned(buildTintedGolem('#22C55E', '#14532D', '#FACC15')),
    drowned: buildTintedHumanoid('#0D9488', '#164E63', '#67E8F9'),
    guardian: buildGuardian(false),
    elder_guardian: makeCrowned(buildGuardian(true)),
    vindicator: buildTintedHumanoid('#94A3B8', '#334155', '#38BDF8'),
    evoker: buildTintedHumanoid('#475569', '#1E1B4B', '#FACC15'),
    arch_evoker: makeCrowned(buildTintedHumanoid('#6D28D9', '#2E1065', '#FDE047')),
    crystal_slime: buildSlime('#E879F9', '#FFFFFF', '#7E22CE'),
    amethyst_golem: makeCrowned(buildTintedGolem('#C084FC', '#6B21A8', '#FDF4FF')),
    magma_cube: buildSlime('#EA580C', '#FDE047', '#7C2D12'),
    magma_lord: makeCrowned(buildTintedGolem('#F97316', '#9A3412', '#FEF08A')),
    sculk_crawler: buildTintedSpider('#0F2A30', '#2DD4BF'),
    warden: makeCrowned(buildWarden()),
    wither_skeleton: buildWitherSkeleton(),
    piglin_king: makeCrowned(buildPiglin()),
    shulker: buildShulker(),
    ender_dragon: makeCrowned(buildEnderDragon()),
  },
};

export function getItemSprite(slot, tier = 0) {
  const r = RARITIES[tier] || RARITIES[0];
  const key = `item_${slot}_${tier}`;
  if (SPRITES[key]) return SPRITES[key];
  let canvas;
  if (slot === 'weapon') canvas = buildSwordTier(r.color, r.frame);
  else if (slot === 'armor') canvas = buildArmorTier(r.color, r.frame);
  else if (slot === 'helmet') canvas = buildHelmetTier(r.color, r.frame);
  else canvas = buildAmuletTier(r.color, r.frame);
  SPRITES[key] = canvas;
  return canvas;
}

export function getIconUrl(name) {
  const key = `url_${name}`;
  if (iconCache.has(key)) return iconCache.get(key);
  let canvas = SPRITES[name];
  if (!canvas && typeof name === 'string' && name.startsWith('skill_')) {
    canvas = buildSkillIcon(name.slice(6));
    SPRITES[name] = canvas;
  }
  const url = (canvas || SPRITES.emerald).toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export function getItemIconUrl(slot, tier = 0) {
  const key = `url_item_${slot}_${tier}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const url = getItemSprite(slot, tier).toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}
