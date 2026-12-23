// Title screen. A pure function of `tick` (60 per second) and the menu shown on it.
import { createSurface, VIEW_W, VIEW_H } from './surface.js';
import { drawText, measureText } from './font.js';

const SKY = ['#120f2e', '#1b1742', '#2a2158', '#45306e', '#6d4480', '#a05f85', '#d38a86'];
const WATER = ['#3a2c63', '#2c2456', '#201c48', '#171539'];
const MOONLIGHT = '#fff3c9';
const HORIZON = 172;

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

// --- Scenery ---------------------------------------------------------------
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

const WALLS = [
  ['#e9c9ae', '#b98d92'], ['#d9a08c', '#a3707f'], ['#c7b3bd', '#90809f'], ['#e2b98a', '#ad7f7c'],
];
const ROOFS = [['#a3485a', '#6f2f50'], ['#4d6a8c', '#34456f'], ['#7d4a78', '#553463']];
const TERRACES = 6;

/** Returns the front row's lit windows, which nothing overlaps, so they can flicker and reflect. */
function drawTown(ctx) {
  const windows = [];
  for (let x = 0; x < VIEW_W; x++) {
    const top = Math.round(HORIZON - hill(x));
    ctx.fillStyle = '#3b2a56';
    ctx.fillRect(x, top, 1, HORIZON - top);
  }
  let id = 1;
  for (let row = TERRACES; row >= 1; row--) {
    let x = -Math.floor(hash(row * 77) * 14);
    while (x < VIEW_W) {
      const w = 13 + Math.floor(hash(id * 3) * 11);
      const base = Math.round(HORIZON - (hill(x + w / 2) * (row - 1)) / TERRACES);
      // Leave the odd gap so stairs and trees show through.
      if (hash(id * 5) > 0.14) drawHouse(ctx, x, base, w, id, row, windows);
      else drawCypress(ctx, x + (w >> 1), base);
      x += w + 1;
      id++;
    }
  }
  return windows;
}

function drawHouse(ctx, x, base, w, id, row, windows) {
  const h = 13 + Math.floor(hash(id * 7) * 9);
  const top = base - h;
  const [wall, wallShade] = WALLS[Math.floor(hash(id * 11) * WALLS.length)];
  const [roof, roofShade] = ROOFS[Math.floor(hash(id * 13) * ROOFS.length)];
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1, top - 1, w + 2, h + 1);
  // Moonlight falls from the left: lit wall, shaded right side.
  ctx.fillStyle = wall;
  ctx.fillRect(x, top, w, h);
  ctx.fillStyle = wallShade;
  ctx.fillRect(x + w - 4, top, 4, h);
  ctx.fillRect(x, base - 2, w, 2);

  const style = Math.floor(hash(id * 17) * 3);
  const rise = style === 0 ? 5 : style === 1 ? 6 : 2;
  for (let i = 0; i < rise; i++) {
    // 0: hipped tiles, 1: rounded vault, 2: flat terrace with a parapet.
    const inset = style === 0 ? i * 2 : style === 1 ? Math.round((w / 2) * (1 - Math.sqrt(1 - (i / 6) ** 2))) : 0;
    const rw = w + 2 - inset * 2;
    if (rw < 2) break;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 2 + inset, top - 1 - i, rw + 2, 1);
    if (i === rise - 1) ctx.fillRect(x - 1 + inset, top - 2 - i, rw, 1);
    ctx.fillStyle = i === 0 ? roofShade : roof;
    ctx.fillRect(x - 1 + inset, top - 1 - i, rw, 1);
  }

  for (let wx = x + 3; wx + 3 < x + w - 3; wx += 6) {
    const lit = hash(id * 31 + wx) < 0.42;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(wx - 1, top + 3, 5, 6);
    ctx.fillStyle = lit ? '#ffd469' : '#3f3a6b';
    ctx.fillRect(wx, top + 4, 3, 4);
    if (lit && row === 1) windows.push({ x: wx, y: top + 4 });
  }
}

function drawCypress(ctx, x, base) {
  for (let i = 0; i < 17; i++) {
    const half = Math.min(3, 1 + (i >> 2));
    ctx.fillStyle = '#1c2b46';
    ctx.fillRect(x - half, base - 17 + i, half * 2, 1);
    ctx.fillStyle = '#31526a';
    ctx.fillRect(x - half, base - 17 + i, 1, 1);
  }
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
  const windows = drawTown(ctx);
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
    if (behindLogo || y > HORIZON - hill(x) - 26) continue;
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

function drawReflections(ctx, tick, windows) {
  const step = Math.floor(tick / 12);
  for (let y = HORIZON + 3; y < VIEW_H; y += 2) {
    const depth = y - HORIZON;
    const sway = Math.round(Math.sin(step * 0.5 + y * 0.9) * (1 + depth / 16));
    const half = 5 + Math.floor(depth / 4) - Math.floor(hash(y * 7 + step) * 5);
    ctx.fillStyle = depth < 20 ? MOONLIGHT : '#e9c79b';
    ctx.fillRect(MOON.x - half + sway, y, half * 2, 1);
  }
  ctx.fillStyle = '#c98d63';
  windows.forEach((w, i) => {
    for (let k = 0; k < 3; k++) {
      if (hash(i * 9 + k + step * 13) > 0.3) ctx.fillRect(w.x + (k & 1), HORIZON + 4 + k * 3, 3, 1);
    }
  });
}

/** Menu button in the skyline's dusk colours, brass-lit when chosen. */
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
