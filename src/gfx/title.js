// Title screen and reusable Calavero landmark skyline.
// A pure function of `tick` (60 per second) and the menu shown on it.
import { createSurface, VIEW_W, VIEW_H } from './surface.js';
import { drawText, measureText } from './font.js';

const SKY = ['#120f2e', '#1b1742', '#2a2158', '#45306e', '#6d4480', '#a05f85', '#d38a86'];
const WATER = ['#3a2c63', '#2c2456', '#201c48', '#171539'];
const MOONLIGHT = '#fff3c9';
const HORIZON = 172;

export const WATER_PULSE_PERIOD = 840; // 14 seconds at 60 fps, matching the market puddle
export const WATER_PULSE_DURATION = 72;

const LOGO_Y = 34;
const LOGO_H = 36;
const LOGO_GAP = 4;
const LOGO_INK = ['#fffbe8', '#fff0bd', '#fcd98a', '#f4b36c', '#dd8462'];
const OUTLINE = '#160f2c';

// 4x4 ordered dither, thresholds 0..1.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** Small deterministic hash, 0..1. */
function hash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

// --- Logo ------------------------------------------------------------------
// Letter shapes are tests on (x, y) inside a w-by-LOGO_H box.
const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;
const inEllipse = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const H = LOGO_H;
const STEM = 7;
const SERIF = 3;
/** A vertical stem with top and bottom serifs. */
const stem = (x, y, x0) =>
  inRect(x, y, x0, 0, x0 + STEM, H) ||
  inRect(x, y, x0 - 2, 0, x0 + STEM + 2, SERIF) ||
  inRect(x, y, x0 - 2, H - SERIF, x0 + STEM + 2, H);

const LETTERS = {
  M: [39, (x, y) => stem(x, y, 2) || stem(x, y, 30) ||
    (y < 26 && (Math.abs(x - (5 + y * 0.56)) < 4 || Math.abs(x - (33 - y * 0.56)) < 4))],
  O: [34, (x, y) => inEllipse(x, y, 17, H / 2, 17, H / 2) && !inEllipse(x, y, 17, H / 2, 9, 14)],
  N: [33, (x, y) => stem(x, y, 2) || stem(x, y, 24) || Math.abs(x - (5 + (y / H) * 22)) < 4.5],
  S: [25, (x, y) =>
    (inEllipse(x, y, 12.5, 10, 12.5, 10) && !inEllipse(x, y, 13, 10, 6, 6) && !(x > 12 && y >= 10)) ||
    (inEllipse(x, y, 12.5, 25.5, 12.5, 10.5) && !inEllipse(x, y, 12, 25.5, 6, 6.5) && !(x < 12 && y < 25)) ||
    inRect(x, y, 21, 1, 24, 10) || inRect(x, y, 1, 26, 4, 35)],
  H: [33, (x, y) => stem(x, y, 2) || stem(x, y, 24) || inRect(x, y, 8, 15, 25, 20)],
  I: [11, (x, y) => stem(x, y, 2)],
  E: [27, (x, y) => stem(x, y, 2) || inRect(x, y, 8, 0, 25, 4) || inRect(x, y, 22, 0, 25, 9) ||
    inRect(x, y, 8, 15, 19, 20) || inRect(x, y, 16, 12, 19, 23) ||
    inRect(x, y, 8, H - 4, 26, H) || inRect(x, y, 23, H - 10, 26, H)],
};

const WORD = 'MOONSHINE';
const LOGO_W = [...WORD].reduce((w, ch) => w + LETTERS[ch][0] + LOGO_GAP, -LOGO_GAP);
const LOGO_X = Math.floor((VIEW_W - LOGO_W) / 2);
// The second O is the moon itself.
const MOON = { x: LOGO_X + LETTERS.M[0] + LETTERS.O[0] + 2 * LOGO_GAP + 17, y: LOGO_Y + H / 2, r: 18 };

function drawLogo(ctx) {
  const ink = new Set();
  let left = 0;
  [...WORD].forEach((ch, i) => {
    const [w, inside] = LETTERS[ch];
    if (i !== 2) {
      for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (inside(x, y)) ink.add(y * 1000 + left + x);
    }
    left += w + LOGO_GAP;
  });
  // One-pixel outline with a deeper drop shadow, then the banded letter faces.
  ctx.fillStyle = OUTLINE;
  for (const p of ink) ctx.fillRect(LOGO_X + (p % 1000) - 1, LOGO_Y + Math.floor(p / 1000) - 1, 3, 5);
  for (const p of ink) {
    const x = p % 1000;
    const y = Math.floor(p / 1000);
    const topEdge = y === 0 || !ink.has(p - 1000);
    const bottomEdge = !ink.has(p + 1000);
    const band = Math.floor((y / H) * (LOGO_INK.length - 1) + dither(x, y));
    ctx.fillStyle = topEdge ? '#ffffff' : bottomEdge ? '#b45a58' : LOGO_INK[band];
    ctx.fillRect(LOGO_X + x, LOGO_Y + y, 1, 1);
  }
}

function drawMoon(ctx) {
  const craters = [[-6, -5, 4], [5, 3, 5], [-4, 8, 3], [7, -8, 2], [-11, 3, 2]];
  for (let y = -MOON.r; y < MOON.r; y++) {
    for (let x = -MOON.r; x < MOON.r; x++) {
      if (!inEllipse(x, y, 0, 0, MOON.r, MOON.r)) continue;
      const shade = (x + y) / (MOON.r * 2) + dither(x & 3, y & 3) * 0.3;
      const crater = craters.some(([cx, cy, r]) => inEllipse(x, y, cx, cy, r, r));
      ctx.fillStyle = crater ? '#ecd49a' : shade > 0.55 ? '#f3dfa6' : shade > -0.2 ? MOONLIGHT : '#fffdf0';
      ctx.fillRect(MOON.x + x, MOON.y + y, 1, 1);
    }
  }
}

// --- Scenery & Calavero Landmarks ------------------------------------------
function drawSky(ctx) {
  for (let y = 0; y < HORIZON; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const glow = Math.max(0, 1 - Math.hypot(x - MOON.x, y - MOON.y) / 62) * 1.7;
      const level = Math.pow(y / HORIZON, 1.5) * (SKY.length - 1) + glow;
      ctx.fillStyle = SKY[Math.min(SKY.length - 1, Math.floor(level + dither(x, y)))];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Height of the town above the water: two hills with a harbour dip between. */
const hill = (x) =>
  6 + 70 * Math.exp(-(((x - 24) / 62) ** 2)) + 84 * Math.exp(-(((x - 318) / 78) ** 2));

export const SKYLINE_PALETTES = {
  dusk: {
    outline: OUTLINE,
    hill: '#3b2a56',
    walls: [
      ['#e9c9ae', '#b98d92'], ['#d9a08c', '#a3707f'], ['#c7b3bd', '#90809f'], ['#e2b98a', '#ad7f7c'],
    ],
    roofs: [['#a3485a', '#6f2f50'], ['#4d6a8c', '#34456f'], ['#7d4a78', '#553463']],
    windowLit: '#ffd469',
    windowDark: '#3f3a6b',
    cypressDark: '#1c2b46',
    cypressLit: '#31526a',
    towerCream: '#f4e4c1',
    towerCreamShade: '#c29c98',
    towerRed: '#c96a48',
    towerRedShade: '#883a4c',
    towerRoof: '#c96a48',
    towerRoofShade: '#7e2f44',
    glass: ['#4b7f86', '#8fc4bd', '#a8d6c8', '#d9f0e0'],
    glassRib: '#284a5a',
    brass: ['#7a5828', '#b88a3e', '#e8c568', '#fffbe8'],
    clockBlue: ['#1d3480', '#2c4aa8', '#4668d4'],
    hands: [[0, -2, 1, 3], [0, 0, 3, 1]], // 3:14, as it has been all day
    face: 2.8,
    no4Wall: ['#f4e4c1', '#c9a098'],
    no4Roof: ['#c96a48', '#8a394c'],
    no4Door: ['#4ea8a8', '#286f82'],
  },
  night: {
    outline: '#0e1228',
    hill: '#1b2448',
    walls: [
      ['#8fa4c6', '#5d6c94'], ['#a59ac0', '#6f658f'], ['#7f95b8', '#50638f'], ['#b3a8b8', '#7a6f8c'],
    ],
    roofs: [['#70497a', '#4a305e'], ['#40597e', '#273c60'], ['#86536e', '#553550']],
    windowLit: '#ffc861',
    windowDark: '#33406e',
    cypressDark: '#13203d',
    cypressLit: '#2c486b',
    towerCream: '#c4dcf0',
    towerCreamShade: '#7f95b8',
    towerRed: '#a85a68',
    towerRedShade: '#6b3650',
    towerRoof: '#96546a',
    towerRoofShade: '#5c314e',
    glass: ['#325a70', '#689ea8', '#98ccc6', '#d6f0e8'],
    glassRib: '#1d364c',
    brass: ['#7a5828', '#b88a3e', '#e8c568', '#fff6dc'],
    clockBlue: ['#1b2f74', '#2c4aa8', '#4c74de'],
    hands: [[0, -1, 1, 2], [1, -3, 1, 2], [-1, 0, 1, 1], [-3, -1, 2, 1]], // 10:05, with every clock in the saved town
    face: 3.3, // a wider white, so that the hour can be read by moonlight
    no4Wall: ['#d6e4f6', '#8fa4c6'],
    no4Roof: ['#9c5868', '#60354e'],
    no4Door: ['#4ea8a8', '#286f82'],
  },
};

const TERRACES = 6;

function drawHouse(ctx, x, base, w, id, row, windows, P, scaleY) {
  const h = Math.max(8, Math.round((13 + Math.floor(hash(id * 7) * 9)) * scaleY));
  const top = base - h;
  const [wall, wallShade] = P.walls[Math.floor(hash(id * 11) * P.walls.length)];
  const [roof, roofShade] = P.roofs[Math.floor(hash(id * 13) * P.roofs.length)];
  ctx.fillStyle = P.outline;
  ctx.fillRect(x - 1, top - 1, w + 2, h + 1);
  // Moonlight falls from the left: lit wall, shaded right side.
  ctx.fillStyle = wall;
  ctx.fillRect(x, top, w, h);
  ctx.fillStyle = wallShade;
  ctx.fillRect(x + w - 4, top, 4, h);
  ctx.fillRect(x, base - 2, w, 2);

  const style = Math.floor(hash(id * 17) * 3);
  const rise = Math.max(2, Math.round((style === 0 ? 5 : style === 1 ? 6 : 2) * scaleY));
  for (let i = 0; i < rise; i++) {
    // 0: hipped tiles, 1: rounded vault, 2: flat terrace with a parapet.
    const inset = style === 0 ? i * 2 : style === 1 ? Math.round((w / 2) * (1 - Math.sqrt(1 - (i / Math.max(1, rise)) ** 2))) : 0;
    const rw = w + 2 - inset * 2;
    if (rw < 2) break;
    ctx.fillStyle = P.outline;
    ctx.fillRect(x - 2 + inset, top - 1 - i, rw + 2, 1);
    if (i === rise - 1) ctx.fillRect(x - 1 + inset, top - 2 - i, rw, 1);
    ctx.fillStyle = i === 0 ? roofShade : roof;
    ctx.fillRect(x - 1 + inset, top - 1 - i, rw, 1);
  }

  for (let wx = x + 3; wx + 3 < x + w - 3; wx += 6) {
    const lit = hash(id * 31 + wx) < 0.42;
    ctx.fillStyle = P.outline;
    ctx.fillRect(wx - 1, top + 3, 5, 6);
    ctx.fillStyle = lit ? P.windowLit : P.windowDark;
    ctx.fillRect(wx, top + 4, 3, 4);
    if (lit && row === 1) windows.push({ x: wx, y: top + 4 });
  }
}

function drawCypress(ctx, x, base, P, scaleY) {
  const height = Math.max(10, Math.round(17 * scaleY));
  for (let i = 0; i < height; i++) {
    const half = Math.min(3, 1 + (i >> 2));
    ctx.fillStyle = P.cypressDark;
    ctx.fillRect(x - half, base - height + i, half * 2, 1);
    ctx.fillStyle = P.cypressLit;
    ctx.fillRect(x - half, base - height + i, 1, 1);
  }
}

/** Ribbed Glass Conservatory dome on the left hill, matching the District Map's sea-glass dome. */
export function drawConservatoryDome(ctx, cx, baseY, P, scaleY) {
  const rx = 16;
  const ry = Math.max(8, Math.round(12 * scaleY));
  const wallH = Math.max(4, Math.round(6 * scaleY));
  const domeBase = baseY - wallH;

  // Stone base and arched glass lower wall, extending down into the hillside terrace.
  const footing = Math.max(8, Math.round(14 * scaleY));
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx - rx - 1, domeBase - 1, rx * 2 + 2, wallH + footing + 2);
  ctx.fillStyle = P.walls[0][1];
  ctx.fillRect(cx - rx, baseY, rx * 2, footing);
  ctx.fillStyle = P.walls[0][0];
  ctx.fillRect(cx - rx, baseY, rx * 2 - 4, footing);
  ctx.fillStyle = P.glass[0];
  ctx.fillRect(cx - rx, domeBase, rx * 2, wallH);
  ctx.fillStyle = P.glass[1];
  ctx.fillRect(cx - rx + 2, domeBase, rx * 2 - 4, wallH - 1);
  // Warm subtle glow of Vera's moonlit lemons inside the glasshouse.
  for (let gx = cx - rx + 3; gx <= cx + rx - 5; gx += 6) {
    ctx.fillStyle = '#c8d898';
    ctx.fillRect(gx, domeBase + 1, 3, Math.max(2, wallH - 2));
    ctx.fillStyle = P.glassRib;
    ctx.fillRect(gx + 3, domeBase, 1, wallH);
  }
  ctx.fillStyle = P.no4Wall[0];
  ctx.fillRect(cx - rx, baseY - 2, rx * 2, 2);

  // Ribbed curved sea-glass dome.
  for (let dy = -ry; dy <= 0; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
    const py = domeBase + dy;
    ctx.fillStyle = P.outline;
    ctx.fillRect(cx - half - 1, py, half * 2 + 2, 1);
    for (let dx = -half; dx < half; dx++) {
      // Brighter sea-glass highlight on the moonward (right) side of the dome.
      const lit = (dx + half) / Math.max(1, half * 2);
      const band = (dy & 1) === 0 ? 1 : 0;
      const col = lit > 0.65 ? P.glass[3] : lit > 0.32 ? P.glass[2 - band] : P.glass[1 - Math.min(1, band)];
      ctx.fillStyle = col;
      ctx.fillRect(cx + dx, py, 1, 1);
    }
    // Curved iron conservatory ribs converging toward the apex.
    const ratio = half / rx;
    for (const ribFrac of [-0.62, -0.22, 0.22, 0.62]) {
      const rxPos = cx + Math.round(ribFrac * rx * ratio);
      ctx.fillStyle = P.glassRib;
      ctx.fillRect(rxPos, py, 1, 1);
    }
  }
  // Top outline arc & small glass cupola lantern.
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx - 4, domeBase - ry - 4, 8, 4);
  ctx.fillStyle = P.glass[3];
  ctx.fillRect(cx - 3, domeBase - ry - 3, 6, 3);
  ctx.fillStyle = P.glassRib;
  ctx.fillRect(cx, domeBase - ry - 3, 1, 3);
  ctx.fillStyle = P.brass[2];
  ctx.fillRect(cx - 1, domeBase - ry - 6, 2, 2);
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx - 2, domeBase - ry - 5, 4, 1);
}

/** Striped Sea-Beacon Bell-Tower breaking the right-hand hillside roofline. */
function drawBellTower(ctx, cx, baseY, P, scaleY) {
  const w = 14;
  const half = w >> 1;
  const shaftH = Math.max(24, Math.round(35 * scaleY));
  const topY = baseY - shaftH;
  const x0 = cx - half;

  // Main tower shaft with crisp alternating terracotta and limestone horizontal stripes,
  // extending seamlessly down into the hillside behind the lower terraced houses.
  const footing = Math.max(14, Math.round(22 * scaleY));
  const totalH = shaftH + footing;
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 - 1, topY - 1, w + 2, totalH + 2);
  const stripeH = 3;
  for (let dy = 0; dy < totalH; dy++) {
    const red = Math.floor(dy / stripeH) % 2 === 1;
    ctx.fillStyle = red ? P.towerRed : P.towerCream;
    ctx.fillRect(x0, topY + dy, w - 4, 1);
    ctx.fillStyle = red ? P.towerRedShade : P.towerCreamShade;
    ctx.fillRect(x0 + w - 4, topY + dy, 4, 1);
  }
  // Moonlit left edge rim.
  ctx.fillStyle = P.brass[3];
  ctx.fillRect(x0, topY, 1, totalH);

  // Arched belfry opening with gleaming brass bell inside (matches District Map!).
  const archX = cx - 3;
  const archY = topY + 3;
  const archH = Math.max(6, Math.round(9 * scaleY));
  ctx.fillStyle = P.outline;
  ctx.fillRect(archX - 1, archY, 8, archH + 1);
  ctx.fillRect(archX, archY - 1, 6, 1);
  // Brass bell silhouette hanging inside the dark belfry arch.
  ctx.fillStyle = P.brass[0];
  ctx.fillRect(cx - 2, archY + 2, 4, 4);
  ctx.fillStyle = P.brass[1];
  ctx.fillRect(cx - 2, archY + 2, 3, 4);
  ctx.fillStyle = P.brass[2];
  ctx.fillRect(cx - 1, archY + 2, 2, 3);
  ctx.fillStyle = P.brass[3];
  ctx.fillRect(cx - 1, archY + 2, 1, 1);
  // Stone cornice ledge beneath belfry.
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 - 2, archY + archH + 1, w + 4, 2);
  ctx.fillStyle = P.towerCream;
  ctx.fillRect(x0 - 1, archY + archH + 1, w + 2, 1);

  // Small warm tower watch-window lower down.
  const wy = topY + Math.round(shaftH * 0.58);
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx - 2, wy - 1, 4, 6);
  ctx.fillStyle = P.windowLit;
  ctx.fillRect(cx - 1, wy, 2, 4);

  // Pitched terracotta roof & sea-beacon brass finial breaking the roofline!
  const roofH = Math.max(6, Math.round(9 * scaleY));
  for (let i = 0; i < roofH; i++) {
    const rw = Math.max(2, w + 4 - i * 2);
    const rx = cx - (rw >> 1);
    const ry = topY - 1 - i;
    ctx.fillStyle = P.outline;
    ctx.fillRect(rx - 1, ry, rw + 2, 1);
    ctx.fillStyle = P.towerRoof;
    ctx.fillRect(rx, ry, Math.max(1, rw - Math.max(1, rw >> 2)), 1);
    ctx.fillStyle = P.towerRoofShade;
    ctx.fillRect(rx + Math.max(1, rw - Math.max(1, rw >> 2)), ry, Math.max(1, rw >> 2), 1);
  }
  const apexY = topY - roofH - 1;
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx - 1, apexY - 5, 3, 5);
  ctx.fillStyle = P.brass[2];
  ctx.fillRect(cx, apexY - 4, 1, 4);
  ctx.fillStyle = P.brass[3];
  ctx.fillRect(cx - 1, apexY - 3, 3, 1);
  ctx.fillRect(cx, apexY - 5, 1, 1);
}

/** Aldo's Clockmaker facade with his big cobalt-blue brass-rimmed dial and little bracket clock. */
export function drawClockDial(ctx, cx, cy, baseY, P, scaleY) {
  const fw = 22;
  const fx = cx - (fw >> 1);
  const fTop = cy - 10;
  const fh = Math.max(18, baseY - fTop);

  // Clockmaker workshop facade seated solidly down to the lower terrace/quay & pitched slate roof.
  ctx.fillStyle = P.outline;
  ctx.fillRect(fx - 1, fTop - 1, fw + 2, fh + 2);
  ctx.fillStyle = P.walls[0][0];
  ctx.fillRect(fx, fTop, fw, fh);
  ctx.fillStyle = P.walls[0][1];
  ctx.fillRect(fx + fw - 4, fTop, 4, fh);
  ctx.fillRect(fx, baseY - 2, fw, 2);
  for (let i = 0; i < 4; i++) {
    const rw = fw + 2 - i * 4;
    ctx.fillStyle = P.outline;
    ctx.fillRect(cx - (rw >> 1) - 1, fTop - 1 - i, rw + 2, 1);
    ctx.fillStyle = i === 0 ? P.roofs[1][1] : P.roofs[1][0];
    ctx.fillRect(cx - (rw >> 1), fTop - 1 - i, rw, 1);
  }
  // Warm ground-floor workshop doorway beneath the great dial.
  if (baseY - (cy + 8) >= 6) {
    ctx.fillStyle = P.outline;
    ctx.fillRect(cx - 3, baseY - 7, 6, 7);
    ctx.fillStyle = '#ffd469';
    ctx.fillRect(cx - 2, baseY - 6, 4, 5);
    ctx.fillStyle = P.walls[0][1];
    ctx.fillRect(cx - 2, baseY - 2, 4, 2);
  }

  // Little bracket clock out on an iron arm (matching District Map).
  const bx = cx + (fw >> 1) + 3;
  const by = cy - 2;
  ctx.fillStyle = P.outline;
  ctx.fillRect(cx + (fw >> 1), by - 2, 5, 2);
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 3.1) {
        ctx.fillStyle = d > 2.2 ? P.outline : d > 1.3 ? P.brass[2] : P.brass[3];
        ctx.fillRect(bx + dx, by + dy, 1, 1);
      }
    }
  }

  // Great cobalt-blue clock dial in brass bezel (matching District Map's #2c4aa8 & brass).
  const r = 7;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r + 0.2) continue;
      let col;
      if (d > r - 1.1) col = P.outline;
      else if (d > r - 2.2) col = dx - dy > 0 ? P.brass[2] : P.brass[1];
      else if (d > P.face) col = dx - dy > 1 ? P.clockBlue[2] : dx - dy < -2 ? P.clockBlue[0] : P.clockBlue[1];
      else col = P.brass[3];
      ctx.fillStyle = col;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
  // Brass top-right highlight glint & the hands, at the palette's own hour.
  ctx.fillStyle = P.brass[3];
  ctx.fillRect(cx + 3, cy - 5, 2, 1);
  ctx.fillStyle = P.outline;
  for (const [hx, hy, hw, hh] of P.hands) ctx.fillRect(cx + hx, cy + hy, hw, hh);
}

/** Warm lit No. 4 cottage perched near the upper crest (Cheryl's house), anchored on its terrace wall. */
function drawNo4Cottage(ctx, cx, baseY, P, scaleY) {
  const w = 16;
  const h = Math.max(9, Math.round(12 * scaleY));
  const x0 = cx - (w >> 1);
  const topY = baseY - h;

  // Limestone terrace retaining wall & garden parapet anchoring No. 4 into the hillside!
  const terraceH = Math.max(10, Math.round(18 * scaleY));
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 - 8, baseY - 1, w + 13, terraceH + 2);
  ctx.fillStyle = P.walls[1][1];
  ctx.fillRect(x0 - 7, baseY, w + 11, terraceH);
  ctx.fillStyle = P.walls[0][0];
  ctx.fillRect(x0 - 7, baseY, w + 11, 2);
  ctx.fillStyle = P.walls[0][1];
  ctx.fillRect(x0 - 7, baseY + 2, w + 6, terraceH - 2);

  // Small fig-tree crown tucked beside No. 4's garden wall.
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 - 7, baseY - 8, 7, 8);
  ctx.fillStyle = P.cypressDark;
  ctx.fillRect(x0 - 6, baseY - 7, 6, 7);
  ctx.fillStyle = '#487654';
  ctx.fillRect(x0 - 6, baseY - 7, 4, 4);

  // Cottage facade.
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 - 1, topY - 1, w + 2, h + 2);
  ctx.fillStyle = P.no4Wall[0];
  ctx.fillRect(x0, topY, w - 3, h);
  ctx.fillStyle = P.no4Wall[1];
  ctx.fillRect(x0 + w - 3, topY, 3, h);
  ctx.fillStyle = P.brass[3];
  ctx.fillRect(x0, topY, 1, h);

  // Pitched terracotta roof + chimney.
  const rise = Math.max(4, Math.round(5 * scaleY));
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 + 1, topY - rise - 3, 4, 4);
  ctx.fillStyle = P.no4Wall[1];
  ctx.fillRect(x0 + 2, topY - rise - 2, 2, 3);
  for (let i = 0; i < rise; i++) {
    const rw = w + 2 - i * 2;
    const rx = cx - (rw >> 1);
    ctx.fillStyle = P.outline;
    ctx.fillRect(rx - 1, topY - 1 - i, rw + 2, 1);
    ctx.fillStyle = i === 0 ? P.no4Roof[1] : P.no4Roof[0];
    ctx.fillRect(rx, topY - 1 - i, rw, 1);
  }

  // Signature teal front door (matching District Map No. 4).
  ctx.fillStyle = P.outline;
  ctx.fillRect(x0 + 2, baseY - 6, 5, 6);
  ctx.fillStyle = P.no4Door[1];
  ctx.fillRect(x0 + 3, baseY - 5, 3, 5);
  ctx.fillStyle = P.no4Door[0];
  ctx.fillRect(x0 + 3, baseY - 5, 2, 4);

  // Warm inviting glowing window (never flickers off so returning players recognize No. 4!).
  const wx = x0 + 9;
  const wy = topY + 3;
  ctx.fillStyle = '#e6a84c';
  ctx.fillRect(wx - 1, wy - 1, 6, 6);
  ctx.fillStyle = P.outline;
  ctx.fillRect(wx - 1, wy - 1, 6, 1);
  ctx.fillRect(wx - 1, wy + 5, 6, 1);
  ctx.fillStyle = '#ffd469';
  ctx.fillRect(wx, wy, 4, 5);
  ctx.fillStyle = '#fffbe8';
  ctx.fillRect(wx + 1, wy + 1, 2, 3);
}

/**
 * Reusable Calavero landmark skyline painter for both the Title Screen and Credits Roll.
 * Draws the hillside village plus Calavero's four landmarks (Glass Conservatory dome,
 * Aldo's blue clock dial, No. 4 warm lit cottage, and Striped Sea-Beacon Bell-Tower)
 * at any strip rectangle `{ x, y, w, h, tick }`.
 * Returns `{ windows }` of front-row lit windows for water reflections / flicker.
 */
export function drawCalaveroSkyline(ctx, { x = 0, y = 0, w = VIEW_W, h = 120, tick = 0, palette = 'dusk', animateWindows = true } = {}) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const baseY = iy + ih;
  const scaleY = Math.min(1, ih / 120);
  const P = SKYLINE_PALETTES[palette] ?? SKYLINE_PALETTES.dusk;
  const sx = (u) => ix + Math.round((u / VIEW_W) * iw);
  const hillAt = (u) => hill(u) * scaleY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();

  // Base hillside silhouette.
  ctx.fillStyle = P.hill;
  for (let px = 0; px < iw; px++) {
    const u = (px / iw) * VIEW_W;
    const top = Math.round(baseY - hillAt(u));
    ctx.fillRect(ix + px, top, 1, baseY - top);
  }

  // Terraced houses and cypresses, interleaved with Calavero's landmarks so every landmark
  // sits organically anchored into its hillside terrace rather than floating over lower roofs.
  const windows = [];
  let id = 1;
  for (let row = TERRACES; row >= 1; row--) {
    let u = -Math.floor(hash(row * 77) * 14);
    while (u < VIEW_W) {
      const hw = 13 + Math.floor(hash(id * 3) * 11);
      const mid = u + hw / 2;
      const rowBase = Math.round(baseY - (hillAt(mid) * (row - 1)) / TERRACES);
      // Reserve crest space for the Conservatory dome (left top), No. 4 (upper right), and Bell-Tower (right crest).
      const inDome = row >= 5 && mid > 14 && mid < 54;
      const inNo4 = row >= 5 && mid > 304 && mid < 332;
      const inTower = row >= 5 && mid > 338 && mid < 364;
      // Reserve lower-left slot on row 1-2 for Aldo's Clockmaker facade so it seats cleanly to the quay.
      const inClock = row <= 2 && mid > 46 && mid < 72;
      if (!inDome && !inNo4 && !inTower && !inClock) {
        const px = sx(u);
        const pw = Math.max(8, Math.round((hw / VIEW_W) * iw));
        if (hash(id * 5) > 0.14) drawHouse(ctx, px, rowBase, pw, id, row, windows, P, scaleY);
        else drawCypress(ctx, px + (pw >> 1), rowBase, P, scaleY);
      }
      u += hw + 1;
      id++;
    }
    // Paint upper-hill landmarks right after row 5 so rows 4..1 layer naturally in front of their stone bases!
    if (row === 5) {
      const domeU = 34;
      const domeBase = Math.round(baseY - hillAt(domeU) + 16 * scaleY);
      drawConservatoryDome(ctx, sx(domeU), domeBase, P, scaleY);

      const no4U = 319;
      const no4Base = Math.round(baseY - hillAt(no4U) + 15 * scaleY);
      drawNo4Cottage(ctx, sx(no4U), no4Base, P, scaleY);

      const towerU = 351;
      const towerBase = Math.round(baseY - hillAt(towerU) + 16 * scaleY);
      drawBellTower(ctx, sx(towerU), towerBase, P, scaleY);
    }
    // Paint Aldo's Clockmaker workshop on row 1 so it anchors solidly to the waterfront beside its neighbours!
    if (row === 1) {
      const clockU = 58;
      const clockY = Math.round(baseY - Math.max(13, 18 * scaleY));
      drawClockDial(ctx, sx(clockU), clockY, baseY, P, scaleY);
    }
  }

  // Optional live window flicker when called directly per frame (e.g. from credits_roll).
  if (animateWindows && tick > 0) {
    windows.forEach((win, i) => {
      if (hash(i * 41 + Math.floor(tick / 240 + hash(i) * 9)) < 0.12) {
        ctx.fillStyle = P.windowDark;
        ctx.fillRect(win.x, win.y, 3, 4);
      }
    });
  }

  ctx.restore();
  return { windows };
}

function drawWater(ctx) {
  for (let y = HORIZON; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const level = ((y - HORIZON) / (VIEW_H - HORIZON)) * (WATER.length - 1);
      ctx.fillStyle = WATER[Math.min(WATER.length - 1, Math.floor(level + dither(x, y)))];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(0, HORIZON, VIEW_W, 2);
}

// --- Frame -----------------------------------------------------------------
let backdrop = null;

function buildBackdrop() {
  const surface = createSurface(VIEW_W, VIEW_H);
  const { ctx } = surface;
  drawSky(ctx);
  const { windows } = drawCalaveroSkyline(ctx, { x: 0, y: 52, w: VIEW_W, h: HORIZON - 52, tick: 0, animateWindows: false });
  drawWater(ctx);
  drawMoon(ctx);
  drawLogo(ctx);
  return { canvas: surface.canvas, windows };
}

function drawStars(ctx, tick) {
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(hash(i * 3 + 500) * VIEW_W);
    const y = Math.floor(hash(i * 3 + 501) * 84);
    const behindLogo = x > LOGO_X - 4 && x < LOGO_X + LOGO_W + 4 && y > LOGO_Y - 4 && y < LOGO_Y + H + 6;
    const behindTower = x > 338 && x < 364 && y > 48;
    if (behindLogo || behindTower || y > HORIZON - hill(x) - 26) continue;
    const phase = (tick / 40 + hash(i + 900) * 8) % 8;
    ctx.fillStyle = phase < 1 ? '#6d5a9c' : '#e8def5';
    ctx.fillRect(x, y, 1, 1);
    if (phase > 7 && i % 4 === 0) {
      ctx.fillStyle = '#8f7dbb';
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Brief, faint moonlight ripple across the bay reflection every 14 seconds (840 ticks). */
function drawWaterPulse(ctx, tick) {
  if (tick < WATER_PULSE_PERIOD) return;
  const age = tick % WATER_PULSE_PERIOD;
  if (age >= WATER_PULSE_DURATION) return;
  const t = age / WATER_PULSE_DURATION;
  const strength = Math.sin(t * Math.PI);
  if (strength < 0.08) return;

  const cx = MOON.x;
  const cy = HORIZON + 10;
  const rings = [[6 + t * 28, 2 + t * 6.5, strength]];
  if (t > 0.25) {
    const t2 = (t - 0.25) / 0.75;
    rings.push([4 + t2 * 18, 1.5 + t2 * 4.5, Math.sin(t2 * Math.PI) * 0.65]);
  }

  for (const [rx, ry, alpha] of rings) {
    const xMin = Math.max(0, Math.floor(cx - rx - 1));
    const xMax = Math.min(VIEW_W - 1, Math.ceil(cx + rx + 1));
    const yMin = Math.max(HORIZON + 2, Math.floor(cy - ry - 1));
    const yMax = Math.min(VIEW_H - 1, Math.ceil(cy + ry + 1));
    for (let py = yMin; py <= yMax; py++) {
      // Shimmer along water-wave rows like the reflections themselves, subtle & moonlit.
      for (let px = xMin; px <= xMax; px++) {
        const d = Math.hypot((px - cx) / rx, (py - cy) / ry);
        if (Math.abs(d - 1) > 0.095) continue;
        // Soft broken shimmer: denser near the moon reflection axis, delicate and eerie at the edges.
        const nearMoon = Math.abs(px - cx) < rx * 0.55;
        if (((px + (py >> 1) + (age >> 2)) & 1) === 0 && !nearMoon) continue;
        ctx.fillStyle = alpha > 0.62 ? (nearMoon ? '#e8f4ec' : '#9ebcd4') : alpha > 0.34 ? '#7ea0bf' : '#586898';
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

function drawReflections(ctx, tick, windows) {
  const step = Math.floor(tick / 12);
  // Richer moon path in the open water above the buttons, continuing cleanly down the bay.
  for (let y = HORIZON + 2; y < VIEW_H; y += 2) {
    const depth = y - HORIZON;
    const sway = Math.round(Math.sin(step * 0.5 + y * 0.9) * (1 + depth / 16));
    const half = 6 + Math.floor(depth / 3.5) - Math.floor(hash(y * 7 + step) * 4);
    const left = MOON.x - half + sway;
    ctx.fillStyle = depth < 14 ? MOONLIGHT : depth < 24 ? '#f3dfa6' : '#e9c79b';
    ctx.fillRect(left, y, half * 2, 1);
    if (depth < 16 && half > 3) {
      ctx.fillStyle = '#fffdf0';
      ctx.fillRect(MOON.x - (half >> 1) + sway, y, Math.max(2, half), 1);
    }
  }
  ctx.fillStyle = '#c98d63';
  windows.forEach((w, i) => {
    for (let k = 0; k < 3; k++) {
      if (hash(i * 9 + k + step * 13) > 0.3) ctx.fillRect(w.x + (k & 1), HORIZON + 4 + k * 3, 3, 1);
    }
  });
  drawWaterPulse(ctx, tick);
}

/** Menu button in the skyline's dusk colours, brass-lit when chosen and glinting with moonlight. */
function drawMenuButton(ctx, { label, rect }, chosen, tick) {
  const { x, y, w, h } = rect;
  const fill = (color, d) => {
    // Corners are clipped one pixel per layer, as on the in-game panels.
    ctx.fillStyle = color;
    ctx.fillRect(x + d + 1, y + d, w - d * 2 - 2, h - d * 2);
    ctx.fillRect(x + d, y + d + 1, w - d * 2, h - d * 2 - 2);
  };
  fill(OUTLINE, 0);
  fill(chosen ? '#fcd98a' : '#c98d63', 1);
  fill(OUTLINE, 2);
  fill(chosen ? '#45306e' : '#241c4c', 3);
  ctx.fillStyle = chosen ? '#6d4480' : '#2f2560';
  ctx.fillRect(x + 4, y + 3, w - 8, 1);

  // Catch the moon's reflection along the brass edges where the light column crosses or kisses a button.
  const step = Math.floor(tick / 12);
  const shimmerX = MOON.x + Math.round(Math.sin(step * 0.5 + y * 0.9) * 2);
  for (let px = x + 2; px < x + w - 2; px++) {
    const dist = Math.abs(px - shimmerX);
    if (dist < 26) {
      ctx.fillStyle = dist < 7 ? '#fffdf0' : dist < 15 ? MOONLIGHT : '#fcd98a';
      ctx.fillRect(px, y + 1, 1, 1);
      if (dist < 14) {
        ctx.fillStyle = dist < 6 ? MOONLIGHT : '#fcd98a';
        ctx.fillRect(px, y + h - 2, 1, 1);
      }
    }
  }
  for (const edgeX of [x + 1, x + w - 2]) {
    const dist = Math.abs(edgeX - shimmerX);
    if (dist < 22) {
      ctx.fillStyle = dist < 10 ? '#fffdf0' : MOONLIGHT;
      ctx.fillRect(edgeX, y + 2, 1, h - 4);
    }
  }

  const spacing = 2;
  const tx = x + ((w - measureText(label, spacing)) >> 1) + (chosen ? 4 : 0);
  const ty = y + ((h - 7) >> 1);
  drawText(ctx, label, tx + 1, ty + 1, OUTLINE, spacing);
  drawText(ctx, label, tx, ty, chosen ? '#fffbe8' : '#dcc3cf', spacing);
  if (!chosen) return;
  // A small moon marks the choice, breathing slowly.
  const mx = tx - 11;
  const my = ty + (Math.floor(tick / 24) % 2);
  for (const [dy, dx, mw] of [[0, 2, 3], [1, 1, 3], [2, 0, 3], [3, 0, 3], [4, 0, 3], [5, 1, 4], [6, 2, 4]]) {
    ctx.fillStyle = MOONLIGHT;
    ctx.fillRect(mx + dx, my + dy, mw, 1);
  }
}

/**
 * Draw the whole screen for `tick`. `menu` is `{ buttons: [{ label, rect }], cursor }`;
 * without one the screen announces that the game is on its way.
 */
export function drawTitle(ctx, tick, menu = null) {
  backdrop ??= buildBackdrop();
  ctx.drawImage(backdrop.canvas, 0, 0);
  drawStars(ctx, tick);
  drawReflections(ctx, tick, backdrop.windows);

  // Someone goes to bed; someone gets up again.
  backdrop.windows.forEach((w, i) => {
    if (hash(i * 41 + Math.floor(tick / 240 + hash(i) * 9)) < 0.12) {
      ctx.fillStyle = '#3f3a6b';
      ctx.fillRect(w.x, w.y, 3, 4);
    }
  });

  if (menu) {
    menu.buttons.forEach((button, i) => drawMenuButton(ctx, button, i === menu.cursor, tick));
    return;
  }

  const label = 'COMING SOON';
  const spacing = 3;
  const w = measureText(label, spacing);
  const x = (VIEW_W - w) >> 1;
  const y = 196;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 10, y - 6, w + 20, 19);
  ctx.fillStyle = '#c98d63';
  ctx.fillRect(x - 9, y - 5, w + 18, 17);
  ctx.fillStyle = '#241c4c';
  ctx.fillRect(x - 8, y - 4, w + 16, 15);
  drawText(ctx, label, x + 1, y + 1, OUTLINE, spacing);
  drawText(ctx, label, x, y, MOONLIGHT, spacing);
}
