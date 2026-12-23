// 48x48 dialog portraits, drawn once each and cached.
import { createSurface } from './surface.js';
import { brush, disc, dither, hash, stamp } from './tiles.js';

export const PORTRAIT_SIZE = 48;

const INK = '#261e24';
const SKIN = ['#9a5a45', '#c98662', '#e6ab82', '#f6cda0', '#ffe4c0'];
const HAIR = ['#3f2622', '#5e3a30', '#85594a', '#a87a62'];
const SILVER = ['#8f8488', '#bdb2ae', '#ebe5da'];
const TEAL = ['#12303f', '#183d56', '#286f82', '#4ea8a8', '#9bd9d2'];
const CREAM = ['#b99468', '#dfc394', '#f4e4c1', '#fffbe8'];

function backdrop(ctx, low, high) {
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      // Light falls from the upper left, in three dithered steps.
      const v = 1 - (x + y * 1.3) / 100 + (dither(x, y) - 0.5) * 0.14;
      ctx.fillStyle = v > 0.68 ? high[1] : v > 0.4 ? high[0] : low;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Hair strand colour: chestnut locks combed from the crown, streaked with silver. */
function strand(x, y, ox, oy, light) {
  const a = Math.atan2(y - oy, x - ox);
  const lock = Math.floor(a * 9 + Math.sin(Math.hypot(x - ox, y - oy) / 5) * 0.8);
  const n = hash(lock, 11);
  if (n > 0.62) return SILVER[light > 0.35 ? 2 : light > -0.15 ? 1 : 0];
  const k = light > 0.45 ? 3 : light > 0 ? 2 : light > -0.45 ? 1 : 0;
  return HAIR[n < 0.18 ? Math.max(0, k - 1) : k];
}

function paintCheryl(ctx, mood, blink) {
  const b = brush(ctx);
  backdrop(ctx, '#2f4a66', ['#41688a', '#5b8ba3']);

  // Bun, with its wooden pin.
  disc(ctx, 30, 6, 8, 7, INK);
  disc(ctx, 30, 6, 7, 6, (x, y) => strand(x, y, -4, 5, -(x + y) / 9));
  for (let i = 0; i < 17; i++) {
    b(INK, 23 + i, 9 - (i >> 1), 1, 4);
    b(i > 13 ? '#f6dc8a' : '#d9a05a', 23 + i, 10 - (i >> 1), 1, 1);
    b('#8a5a30', 23 + i, 11 - (i >> 1), 1, 1);
  }

  // Hair mass behind the face.
  disc(ctx, 24, 20, 15, 15, INK);
  disc(ctx, 24, 20, 14, 14, (x, y) => strand(x, y, 4, -13, -(x * 1.1 + y) / 17));

  // Neck and shoulders.
  b(INK, 18, 30, 13, 9);
  b(SKIN[1], 19, 30, 11, 9);
  b(SKIN[2], 19, 33, 5, 6);
  b(SKIN[0], 19, 31, 11, 2);
  for (let y = 36; y < 48; y++) {
    const spread = Math.min(21, 8 + Math.round(Math.sqrt(y - 35) * 4.2));
    b(INK, 24 - spread - 1, y, spread * 2 + 2);
    b(TEAL[2], 24 - spread, y, spread * 2);
    b(TEAL[1], 24 + Math.round(spread * 0.45), y, Math.round(spread * 0.55));
    if (y < 45) b(TEAL[3], 24 - spread, y, 3);
  }
  // Stand-up jacket collar over a cream knit.
  for (let y = 36; y < 48; y++) {
    const w = 4 + Math.round((y - 36) * 0.42);
    b(INK, 24 - w - 1, y, w * 2 + 2);
    b(CREAM[2], 24 - w, y, w * 2);
    b(CREAM[1], 24 + w - 3, y, 3);
  }
  for (let y = 40; y < 48; y += 2) for (let x = 20; x < 28; x += 3) b(CREAM[1], x + ((y >> 1) & 1), y);
  b(CREAM[3], 20, 38, 6, 1);
  b(CREAM[0], 20, 37, 8, 1);
  for (let i = 0; i < 7; i++) {
    b(INK, 14 + i, 34 + i, 2, 5);
    b(TEAL[3], 14 + i, 35 + i, 1, 3);
    b(INK, 33 - i, 34 + i, 2, 5);
    b(TEAL[1], 33 - i, 35 + i, 1, 3);
  }
  // Satchel strap.
  for (let i = 0; i < 9; i++) {
    b(INK, 10 + i, 39 + i, 3, 4);
    b('#9f6c40', 10 + i, 40 + i, 3, 2);
    b('#d9a56a', 10 + i, 40 + i, 2, 1);
  }

  // Face: an egg with a firm jaw.
  const half = (y) => (y < 20 ? 10 - Math.round(((20 - y) / 11) ** 2 * 3) : 10 - Math.round(((y - 20) / 14) ** 2 * 6.4));
  for (let y = 10; y < 35; y++) {
    const w = half(y);
    b(INK, 24 - w - 1, y, w * 2 + 2);
  }
  b(INK, 21, 35, 6, 1);
  for (let y = 10; y < 35; y++) {
    const w = half(y);
    for (let x = -w; x < w; x++) {
      const t = (x + 0.5) / w;
      let k = t < -0.35 ? 3 : t < 0.55 ? 2 : 1;
      if (y < 16 && t < 0.3) k = Math.max(k, 3);
      if (y > 31 && t > -0.2) k = Math.min(k, 1);
      b(SKIN[k], 24 + x, y);
    }
  }
  b(SKIN[4], 17, 14, 5, 1);
  b(SKIN[4], 16, 23, 2, 2);
  // Ears and small brass studs.
  b(INK, 12, 20, 3, 7);
  b(SKIN[2], 13, 21, 2, 5);
  b('#f6dc8a', 13, 26, 1, 2);
  b(INK, 33, 20, 3, 7);
  b(SKIN[1], 33, 21, 2, 5);
  b('#e8c568', 34, 26, 1, 2);

  // Swept fringe, parted on her left.
  for (let y = 7; y < 21; y++) {
    const left = 27 - Math.round(((y - 6) ** 1.32) * 0.62);
    for (let x = 10; x < left; x++) {
      if (Math.hypot(x - 24, (y - 20) * 1.02) < 14) b(strand(x, y, 28, 5, 0.7 - (24 - x) / 34 + (y < 12 ? 0.2 : -0.1)), x, y);
    }
    b(INK, left, y, 1, 1);
    const right = 28 + Math.round(((y - 6) ** 1.25) * 0.38);
    for (let x = right; x < 38; x++) {
      if (Math.hypot(x - 24, (y - 20) * 1.02) < 14) b(strand(x, y, 27, 4, -(x - 27) / 16), x, y);
    }
    if (y > 8) b(HAIR[0], right - 1, y);
  }

  drawFace(b, mood, blink);
}

function drawFace(b, mood, blink) {
  const wide = mood === 'startled';
  // Brows. The near one sits level; the far one is unconvinced.
  const lift = mood === 'neutral' ? 0 : wide ? 2 : 3;
  b(HAIR[0], 17, 19 - (wide ? 2 : 0), 6, 1);
  b(HAIR[1], 16, 20 - (wide ? 2 : 0), 2, 1);
  b(HAIR[0], 27, 19 - lift, 5, 1);
  b(HAIR[0], 26, 20 - lift, 2, 1);
  b(HAIR[1], 32, 20 - lift, 1, 1);
  if (lift === 3) b(SKIN[1], 28, 14, 4, 1);

  // Eyes: grey-green, lidded, with laugh lines at the corners.
  for (const x of [17, 27]) {
    if (blink) {
      b(SKIN[1], x, 22, 5, 1);
      b(INK, x, 24, 5, 1);
      continue;
    }
    b(INK, x, 21 - (wide ? 1 : 0), 5, 1);
    b('#fffaf0', x, 22 - (wide ? 1 : 0), 5, wide ? 4 : 3);
    b('#3f7468', x + 1, 22, 3, 3);
    b(INK, x + 2, 22, 1, 3);
    b('#fffaf0', x + 1, 22);
    b(SKIN[1], x, 25, 5, 1);
  }
  b(SKIN[1], 15, 24, 1, 1);
  b(SKIN[1], 15, 26, 2, 1);
  b(SKIN[0], 32, 24, 1, 1);
  b(SKIN[0], 32, 26, 1, 1);

  // Nose.
  b(SKIN[1], 25, 21, 1, 5);
  b(SKIN[4], 23, 24, 1, 3);
  b(SKIN[0], 23, 28, 3, 1);
  b(SKIN[1], 26, 27, 1, 1);
  // Cheek creases.
  b(SKIN[1], 19, 28, 1, 2);
  b(SKIN[1], 18, 30, 1, 1);
  b(SKIN[0], 29, 28, 1, 2);
  // Mouth.
  if (wide) {
    b(INK, 22, 30, 5, 3);
    b('#8e3f3a', 23, 31, 3, 1);
  } else {
    b('#8e3f3a', 21, 31, 6, 1);
    b('#c4665a', 22, 32, 4, 1);
    if (mood === 'neutral') b(INK, 20, 31);
    else {
      b(INK, 20, 31);
      b(INK, 27, 30, 2, 1);
      b(SKIN[0], 29, 29, 1, 1);
    }
  }
  b(SKIN[1], 23, 34, 3, 1);
}

const SEAL_M = ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#'];

/** Aunt Margo is only ever a letter: cream paper, wax, and a sprig of rosemary. */
function paintMargo(ctx) {
  const b = brush(ctx);
  backdrop(ctx, '#4a2f46', ['#6b4358', '#8d5c62']);
  b('rgba(20,12,24,0.4)', 6, 15, 40, 28);
  b(INK, 3, 11, 42, 29);
  b(CREAM[2], 4, 12, 40, 27);
  b(CREAM[3], 4, 12, 40, 1);
  b(CREAM[3], 4, 12, 1, 26);
  b(CREAM[1], 4, 37, 40, 2);
  b(CREAM[1], 42, 13, 2, 26);
  // Folds: lower flaps, then the pointed upper flap over them.
  for (let i = 0; i < 14; i++) {
    b(CREAM[1], 5 + i, 37 - i, 2, 1);
    b(CREAM[1], 41 - i, 37 - i, 2, 1);
  }
  for (let i = 0; i < 16; i++) {
    const inset = Math.round(i * 1.18);
    b(i < 2 ? CREAM[3] : '#f9edcf', 5 + inset, 13 + i, 38 - inset * 2, 1);
    b(CREAM[0], 4 + inset, 13 + i, 2, 1);
    b(CREAM[0], 42 - inset, 13 + i, 2, 1);
  }
  // Rosemary laid under the seal.
  for (let i = 0; i < 25; i++) {
    const x = 10 + i;
    const y = 38 - Math.round(i * 0.86);
    b('#2b4629', x, y, 2, 2);
    if (i % 2 === 0) {
      b(INK, x - 3, y - 3, 4, 3);
      b(INK, x + 2, y + 1, 4, 3);
      b(i % 4 ? '#6f9954' : '#a9c46c', x - 2, y - 2, 3, 1);
      b(i % 4 ? '#3f6338' : '#6f9954', x + 2, y + 2, 3, 1);
    }
  }
  b('#c58ad0', 33, 14, 2, 2);
  b('#8a5aa0', 36, 17, 2, 2);
  // Wax seal, a little uneven at the edge, stamped with a crescent and an M.
  const wax = ['#5c1d16', '#a84228', '#d96b43', '#f6a878'];
  const edge = (x, y, r) => Math.hypot(x, y) < r + 0.8 * Math.sin(Math.atan2(y, x) * 5 + 1);
  for (let y = -13; y < 13; y++) {
    for (let x = -13; x < 13; x++) {
      const u = x + 0.5;
      const v = y + 0.5;
      if (edge(u, v, 10)) b(edge(u, v, 8.8) ? (u + v < -8 ? wax[3] : u + v > 7 ? wax[0] : wax[1]) : INK, 24 + x, 28 + y);
      if (Math.hypot(u, v) < 7) b(u + v > 6 ? wax[1] : wax[2], 24 + x, 28 + y);
      if (Math.hypot(u, v) < 7 && Math.hypot(u, v) > 6) b(u + v < 0 ? wax[0] : wax[3], 24 + x, 28 + y);
    }
  }
  stamp(ctx, SEAL_M, { '#': wax[3] }, 23, 27);
  stamp(ctx, SEAL_M, { '#': wax[0] }, 22, 26);
  b(wax[0], 23, 23, 3, 1);
  b(wax[0], 22, 24, 1, 1);
  b(wax[0], 26, 24, 1, 1);
}

const PAINTERS = {
  cheryl: (ctx, blink) => paintCheryl(ctx, 'amused', blink),
  cheryl_neutral: (ctx, blink) => paintCheryl(ctx, 'neutral', blink),
  cheryl_startled: (ctx, blink) => paintCheryl(ctx, 'startled', blink),
  margo: (ctx) => paintMargo(ctx),
};

export const PORTRAITS = Object.keys(PAINTERS);

const cache = new Map();

export function clearPortraitCache() {
  cache.clear();
}

/** Portrait name for a speaker id. Lines with no speaker are Cheryl's thoughts. */
export function portraitFor(speaker, mood) {
  if (!speaker || /cheryl/.test(speaker)) return PAINTERS[`cheryl_${mood}`] ? `cheryl_${mood}` : 'cheryl';
  if (/margo|note|letter/.test(speaker)) return 'margo';
  const slug = String(speaker).split('.').pop();
  return PAINTERS[slug] ? slug : null;
}

/** Cached 48x48 canvas for a portrait. */
export function getPortrait(name, blink = false) {
  const key = `${name}|${blink}`;
  let canvas = cache.get(key);
  if (!canvas) {
    const s = createSurface(PORTRAIT_SIZE, PORTRAIT_SIZE);
    PAINTERS[name](s.ctx, blink);
    canvas = s.canvas;
    cache.set(key, canvas);
  }
  return canvas;
}

/** Draw a portrait. Cheryl blinks every few seconds. */
export function drawPortrait(ctx, name, x, y, tick = 0) {
  ctx.drawImage(getPortrait(name, name.startsWith('cheryl') && tick % 230 > 223), x, y);
}
