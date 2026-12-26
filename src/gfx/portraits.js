// 48x48 dialog portraits, drawn once each and cached.
import { createSurface } from './surface.js';
import { brush, disc, dither, hash, stamp } from './tiles.js';

export const PORTRAIT_SIZE = 48;

const INK = '#261e24';
const SKIN = ['#9a5a45', '#c98662', '#e6ab82', '#f6cda0', '#ffe4c0'];
const SKIN_TAN = ['#7c4430', '#a86544', '#cf8a62', '#e8b086', '#f7cfab'];
const SKIN_SUN = ['#9a3d38', '#c85e52', '#e88a78', '#f8b2a0', '#ffd4c2'];
const SKIN_SEPIA = ['#4a3525', '#785a40', '#a88462', '#d0ae86', '#ead2b0'];
const HAIR = ['#3f2622', '#5e3a30', '#85594a', '#a87a62'];
const SILVER = ['#8f8488', '#bdb2ae', '#ebe5da'];
const TEAL = ['#12303f', '#183d56', '#286f82', '#4ea8a8', '#9bd9d2'];
const CREAM = ['#b99468', '#dfc394', '#f4e4c1', '#fffbe8'];

function backdrop(ctx, low, high) {
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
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

  disc(ctx, 30, 6, 8, 7, INK);
  disc(ctx, 30, 6, 7, 6, (x, y) => strand(x, y, -4, 5, -(x + y) / 9));
  for (let i = 0; i < 17; i++) {
    b(INK, 23 + i, 9 - (i >> 1), 1, 4);
    b(i > 13 ? '#f6dc8a' : '#d9a05a', 23 + i, 10 - (i >> 1), 1, 1);
    b('#8a5a30', 23 + i, 11 - (i >> 1), 1, 1);
  }

  disc(ctx, 24, 20, 15, 15, INK);
  disc(ctx, 24, 20, 14, 14, (x, y) => strand(x, y, 4, -13, -(x * 1.1 + y) / 17));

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
  for (let i = 0; i < 9; i++) {
    b(INK, 10 + i, 39 + i, 3, 4);
    b('#9f6c40', 10 + i, 40 + i, 3, 2);
    b('#d9a56a', 10 + i, 40 + i, 2, 1);
  }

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
  b(INK, 12, 20, 3, 7);
  b(SKIN[2], 13, 21, 2, 5);
  b('#f6dc8a', 13, 26, 1, 2);
  b(INK, 33, 20, 3, 7);
  b(SKIN[1], 33, 21, 2, 5);
  b('#e8c568', 34, 26, 1, 2);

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
  const lift = mood === 'neutral' ? 0 : wide ? 2 : 3;
  b(HAIR[0], 17, 19 - (wide ? 2 : 0), 6, 1);
  b(HAIR[1], 16, 20 - (wide ? 2 : 0), 2, 1);
  b(HAIR[0], 27, 19 - lift, 5, 1);
  b(HAIR[0], 26, 20 - lift, 2, 1);
  b(HAIR[1], 32, 20 - lift, 1, 1);
  if (lift === 3) b(SKIN[1], 28, 14, 4, 1);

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
  b(SKIN[0], 32, 26, 2, 1);

  b(SKIN[1], 25, 21, 1, 5);
  b(SKIN[4], 23, 24, 1, 3);
  b(SKIN[0], 23, 28, 3, 1);
  b(SKIN[1], 26, 27, 1, 1);
  b(SKIN[1], 19, 28, 1, 2);
  b(SKIN[1], 18, 30, 1, 1);
  b(SKIN[0], 29, 28, 1, 2);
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

// --- Expressive 48x48 Cast Portrait Painter ----------------------------------

/** Shared sculpted 48x48 portrait renderer with per-character hair, expressions, hats & props. */
function paintCastPortrait(ctx, cfg) {
  const b = brush(ctx);
  const ink = cfg.ink ?? INK;
  const sk = cfg.skin ?? SKIN;
  const [h0, h1, h2] = cfg.hair;
  const [c0, c1, c2] = cfg.coat;
  const [s0, s1] = cfg.shirt ?? ['#dfc394', '#fffdf2'];
  const cx = 24 + (cfg.tilt ?? 0);
  const cy = 21;
  const faceW = cfg.round ? 12 : 10;
  const jawH = 13;

  backdrop(ctx, cfg.bg[0], [cfg.bg[1], cfg.bg[2]]);

  // Optional back hair volume
  if (cfg.backHair) {
    disc(ctx, cx, cy + 2, faceW + 5, 14, ink);
    disc(ctx, cx, cy + 2, faceW + 4, 13, h1);
    disc(ctx, cx - 2, cy, faceW + 2, 10, h2);
  }
  if (cfg.bun) {
    disc(ctx, cx + 8, cy - 13, 6, 6, ink);
    disc(ctx, cx + 8, cy - 13, 5, 5, h1);
    disc(ctx, cx + 7, cy - 14, 3, 3, h2);
  }

  // Neck & shoulders
  b(ink, cx - 6, cy + jawH - 3, 12, 10);
  b(sk[1], cx - 5, cy + jawH - 2, 10, 9);
  b(sk[0], cx - 5, cy + jawH - 2, 10, 2);
  for (let y = 36; y < 48; y++) {
    const spread = Math.min(22, 9 + Math.round(Math.sqrt(y - 35) * 4.2));
    b(ink, cx - spread - 1, y, spread * 2 + 2);
    b(c1, cx - spread, y, spread * 2);
    b(c2, cx - spread, y, 4);
    b(c0, cx + Math.round(spread * 0.45), y, Math.round(spread * 0.55));
  }
  // Shirt collar / striped sweater / apron / bowtie (clipped cleanly to shoulders!)
  if (cfg.stripes) {
    for (let y = 37; y < 48; y += 3) {
      const spread = Math.min(21, 9 + Math.round(Math.sqrt(y - 35) * 4.2));
      b(s1, cx - spread + 1, y, spread * 2 - 2, 1);
      b(s0, cx + Math.round(spread * 0.45), y, Math.max(1, Math.round(spread * 0.55) - 1), 1);
    }
  } else {
    for (let y = 36; y < 48; y++) {
      const w = 3 + Math.round((y - 36) * 0.35);
      b(ink, cx - w - 1, y, w * 2 + 2);
      b(s1, cx - w, y, w * 2);
      b(s0, cx + w - 2, y, 2);
    }
  }
  if (cfg.bowtie) {
    b(ink, cx - 5, 39, 10, 5);
    b('#d94130', cx - 4, 40, 8, 3);
    b('#f6a08a', cx - 3, 40, 2, 1);
  }
  if (cfg.satchelStrap) {
    for (let i = 0; i < 12; i++) {
      b(ink, 10 + i, 36 + i, 5, 3);
      b('#74492e', 11 + i, 37 + i, 3, 2);
      b('#c8965c', 11 + i, 37 + i, 1, 1);
    }
  }

  // Sculpted Face
  const topY = cy - 10;
  const botY = cy + jawH;
  const halfAt = (y) => {
    if (y < cy) return faceW - Math.round(((cy - y) / 11) ** 2 * 3);
    return faceW - Math.round(((y - cy) / (jawH + 1)) ** 2 * (cfg.round ? 4.5 : 6));
  };
  for (let y = topY; y < botY; y++) {
    const w = halfAt(y);
    b(ink, cx - w - 1, y, w * 2 + 2);
  }
  b(ink, cx - 4, botY, 8, 1);
  for (let y = topY; y < botY; y++) {
    const w = halfAt(y);
    for (let x = -w; x < w; x++) {
      const t = (x + 0.5) / Math.max(1, w);
      let k = t < -0.35 ? 3 : t < 0.55 ? 2 : 1;
      if (y < topY + 6 && t < 0.3) k = Math.max(k, 3);
      if (y > botY - 4 && t > -0.2) k = Math.min(k, 1);
      b(sk[k], cx + x, y);
    }
  }
  // Ears
  b(ink, cx - faceW - 2, cy - 1, 3, 6);
  b(sk[2], cx - faceW - 1, cy, 2, 4);
  b(ink, cx + faceW - 1, cy - 1, 3, 6);
  b(sk[1], cx + faceW - 1, cy, 2, 4);
  if (cfg.earrings) {
    b('#f5c76b', cx - faceW - 1, cy + 4, 2, 3);
    b('#f5c76b', cx + faceW - 1, cy + 4, 2, 3);
  }

  // Hair front crown & bangs
  if (!cfg.baldTop) {
    for (let y = topY - 4; y < topY + 8; y++) {
      const hw = faceW + 2 - Math.round(Math.max(0, topY - y) * 1.4);
      if (hw < 2) continue;
      if (y < topY + 2) {
        b(ink, cx - hw - 1, y, hw * 2 + 2, 1);
        b(h1, cx - hw, y, hw * 2, 1);
        b(h2, cx - hw + 2, y, Math.max(2, hw - 2), 1);
        b(h0, cx + (hw >> 1), y, Math.max(2, hw >> 1), 1);
      } else {
        const edge = Math.max(2, 6 - (y - topY));
        b(h0, cx - faceW - 1, y, edge, 1);
        b(h1, cx + faceW + 1 - edge, y, edge, 1);
      }
    }
    if (cfg.pompadour) {
      disc(ctx, cx - 2, topY - 4, 9, 4, ink);
      disc(ctx, cx - 2, topY - 4, 8, 3, h1);
      b(h2, cx - 7, topY - 6, 8, 2);
    }
  }

  // Rosy cheeks, sunburn nose, sweat!
  if (cfg.rosy) {
    b('#e88a78', cx - 7, cy + 4, 3, 2);
    b('#e88a78', cx + 4, cy + 4, 3, 2);
  }
  if (cfg.sweat) {
    b('#9bd9d2', cx - 7, cy - 4, 2, 3);
    b('#ffffff', cx - 7, cy - 4, 1, 1);
    b('#9bd9d2', cx + 6, cy - 2, 2, 3);
  }

  // Expressive Brows
  const browY = cy - 3;
  if (cfg.brow === 'angry') {
    b(h0, cx - 7, browY - 1, 5, 2);
    b(h0, cx - 3, browY, 2, 2);
    b(h0, cx + 2, browY - 1, 5, 2);
    b(h0, cx + 1, browY, 2, 2);
  } else if (cfg.brow === 'severe') {
    b(h0, cx - 7, browY, 5, 1);
    b(h0, cx + 2, browY - 2, 5, 1);
    b(h0, cx + 1, browY - 1, 2, 1);
  } else if (cfg.brow === 'worried') {
    b(h0, cx - 7, browY, 4, 1);
    b(h0, cx - 4, browY - 1, 2, 1);
    b(h0, cx + 2, browY - 1, 2, 1);
    b(h0, cx + 3, browY, 4, 1);
  } else if (cfg.brow === 'raised') {
    b(h0, cx - 6, browY - 3, 4, 1);
    b(h0, cx - 7, browY - 2, 2, 1);
    b(h0, cx + 2, browY - 3, 4, 1);
    b(h0, cx + 5, browY - 2, 2, 1);
  } else if (cfg.brow === 'relaxed') {
    b(h0, cx - 6, browY - 2, 4, 1);
    b(h0, cx - 7, browY - 1, 1, 1);
    b(h0, cx + 2, browY - 2, 4, 1);
    b(h0, cx + 6, browY - 1, 1, 1);
  } else {
    b(h0, cx - 7, browY, 5, 1);
    b(h0, cx + 2, browY, 5, 1);
  }

  // Expressive Eyes
  const eyeY = cy;
  const eyeCol = cfg.eyeCol ?? '#2e4c56';
  for (const side of [-1, 1]) {
    const ex = side < 0 ? cx - 6 : cx + 2;
    if (cfg.eyes === 'asleep') {
      b(sk[0], ex, eyeY, 4, 1);
      b(ink, ex, eyeY + 1, 4, 1);
    } else if (cfg.eyes === 'squint') {
      b(ink, ex, eyeY, 4, 1);
      b('#fffaf0', ex, eyeY + 1, 4, 1);
      b(ink, ex + 1, eyeY + 1, 2, 1);
    } else if (cfg.eyes === 'darting') {
      b(ink, ex, eyeY - 1, 5, 1);
      b('#fffaf0', ex, eyeY, 5, 3);
      b(ink, ex + 3, eyeY, 2, 2);
    } else if (cfg.eyes === 'soft') {
      // Warm, nostalgic eyes with a gentle lower-lid smile crinkle.
      b(ink, ex + 1, eyeY - 1, 3, 1);
      b('#fffaf0', ex, eyeY, 5, 2);
      b(eyeCol, ex + 1, eyeY, 3, 2);
      b(ink, ex + 2, eyeY, 1, 2);
      b('#fffaf0', ex + 1, eyeY);
      b(sk[1], ex, eyeY + 2, 5, 1);
      b(sk[3], ex + 1, eyeY + 3, 3, 1);
    } else if (cfg.eyes === 'warm') {
      // Calm, centered, happy bright eyes.
      b(ink, ex, eyeY - 1, 5, 1);
      b('#fffaf0', ex, eyeY, 5, 3);
      b(eyeCol, ex + 1, eyeY, 3, 3);
      b(ink, ex + 2, eyeY, 1, 2);
      b('#ffffff', ex + 1, eyeY);
      b(sk[3], ex + 1, eyeY + 3, 3, 1);
    } else {
      const h = cfg.eyes === 'wide' ? 4 : 3;
      b(ink, ex, eyeY - 1, 5, 1);
      b('#fffaf0', ex, eyeY, 5, h);
      b(eyeCol, ex + 1, eyeY, 3, h);
      b(ink, ex + 2, eyeY, 1, h);
      b('#fffaf0', ex + 1, eyeY);
    }
  }

  // Nose
  b(sk[1], cx + 1, cy + 1, 1, 4);
  b(sk[4], cx - 1, cy + 3, 1, 2);
  b(cfg.sunburnNose ? '#d94130' : sk[0], cx - 1, cy + 5, 3, 2);
  if (cfg.sunburnNose) b('#ff8c7a', cx - 1, cy + 5, 2, 1);

  // Beard / Mustache / Mouth
  if (cfg.beard) {
    disc(ctx, cx, cy + 10, faceW - 1, 5, ink);
    disc(ctx, cx, cy + 10, faceW - 2, 4, h0);
    disc(ctx, cx - 1, cy + 9, faceW - 3, 3, h1);
  }
  const mouthY = cy + 8;
  if (cfg.mouth === 'grin') {
    b(ink, cx - 4, mouthY, 8, 3);
    b('#fffdf2', cx - 3, mouthY + 1, 6, 1);
  } else if (cfg.mouth === 'happy_smile') {
    // Warm, open relieved grin with upturned corners.
    b(ink, cx - 4, mouthY, 8, 3);
    b('#fffdf2', cx - 3, mouthY + 1, 6, 1);
    b(ink, cx - 5, mouthY - 1, 1, 2);
    b(ink, cx + 4, mouthY - 1, 1, 2);
  } else if (cfg.mouth === 'oh') {
    // Alert startled small open mouth.
    b(ink, cx - 2, mouthY, 5, 4);
    b('#7a1f1b', cx - 1, mouthY + 1, 3, 2);
    b('#fffdf2', cx - 1, mouthY + 1, 3, 1);
  } else if (cfg.mouth === 'shout') {
    b(ink, cx - 4, mouthY - 1, 8, 5);
    b('#7a1f1b', cx - 3, mouthY, 6, 3);
    b('#fffdf2', cx - 2, mouthY, 4, 1);
  } else if (cfg.mouth === 'frown') {
    b(ink, cx - 3, mouthY + 1, 6, 1);
    b(ink, cx - 4, mouthY + 2, 1, 1);
    b(ink, cx + 3, mouthY + 2, 1, 1);
  } else if (cfg.mouth === 'smirk') {
    b(ink, cx - 3, mouthY + 1, 6, 1);
    b(ink, cx + 3, mouthY, 2, 1);
  } else {
    b('#8e3f3a', cx - 3, mouthY + 1, 6, 1);
    b(ink, cx - 4, mouthY + 1, 1, 1);
  }
  if (cfg.mustache === 'handlebar') {
    b(ink, cx - 8, mouthY - 2, 16, 4);
    b(h0, cx - 7, mouthY - 1, 14, 2);
    b(h1, cx - 6, mouthY - 1, 5, 1);
    b(h1, cx + 1, mouthY - 1, 5, 1);
    b(ink, cx - 9, mouthY - 3, 2, 2);
    b(ink, cx + 7, mouthY - 3, 2, 2);
  } else if (cfg.mustache === 'thick') {
    b(ink, cx - 6, mouthY - 2, 12, 3);
    b(h0, cx - 5, mouthY - 1, 10, 2);
    b(h1, cx - 4, mouthY - 1, 4, 1);
  } else if (cfg.mustache === 'thin') {
    b(h0, cx - 5, mouthY - 1, 10, 1);
  }

  // Signature Hats & Foreground Props!
  if (cfg.hat === 'postal_cap') {
    b(ink, cx - 12, 5, 24, 8);
    b('#1d3252', cx - 11, 6, 22, 5);
    b('#3a5c8a', cx - 10, 6, 14, 3);
    b('#e8c568', cx - 2, 7, 4, 3);
    b(ink, cx - 13, 12, 26, 3);
  } else if (cfg.hat === 'captain_cap') {
    b(ink, cx - 13, 6, 26, 9);
    b('#182c48', cx - 12, 7, 24, 6);
    b('#2c4d7a', cx - 11, 7, 15, 3);
    b('#e8c568', cx - 3, 9, 6, 2);
    b(ink, cx - 14, 14, 28, 4);
    b('#0e1a2e', cx - 13, 15, 26, 2);
  } else if (cfg.hat === 'captain_cap_back') {
    // Same captain's cap pushed back high on his head, revealing his full forehead and raised brows!
    b(ink, cx - 13, 2, 26, 8);
    b('#182c48', cx - 12, 3, 24, 5);
    b('#2c4d7a', cx - 11, 3, 15, 3);
    b('#e8c568', cx - 3, 5, 6, 2);
    b(ink, cx - 14, 9, 28, 3);
    b('#0e1a2e', cx - 13, 10, 26, 1);
  } else if (cfg.hat === 'sunhat_pigeons') {
    b(ink, 2, 11, 44, 5);
    b('#e6a84c', 3, 12, 42, 3);
    b('#f6dc8a', 4, 12, 32, 1);
    b(ink, 11, 5, 26, 7);
    b('#dfc394', 12, 6, 24, 5);
    // Two adorable pigeons perched on the hat!
    for (const px of [12, 29]) {
      b(ink, px, 1, 7, 6);
      b('#8a96a6', px + 1, 2, 5, 4);
      b('#d4dce4', px + 2, 2, 2, 2);
      b('#e6a84c', px + 6, 4, 2, 1);
    }
  } else if (cfg.hat === 'kerchief') {
    disc(ctx, cx, 13, 14, 9, ink);
    disc(ctx, cx, 13, 13, 8, '#a84228');
    disc(ctx, cx - 2, 11, 10, 6, '#d96b43');
    for (const [dx, dy] of [[-5, 9], [1, 8], [6, 10], [-2, 12]]) b('#f6dc8a', cx + dx, dy, 2, 2);
  } else if (cfg.hat === 'headscarf') {
    // The neighbor's: down past the ears and tied under the chin, round the parting of her silver hair.
    const [d0, d1, d2] = ['#4c2a66', '#75469a', '#a67ac6'];
    for (let y = 1; y < 35; y++) {
      const out = y < 15 ? Math.round(14 * Math.sqrt(1 - ((y - 15) / 14.5) ** 2)) : y < 24 ? 14 : 14 - Math.round((y - 24) * 0.8);
      const inner = y < 12 ? 0 : Math.round(10 * Math.sqrt(1 - ((y - 23) / 12.5) ** 2));
      b(ink, cx - out - 1, y, out - inner + 2);
      b(ink, cx + inner - 1, y, out - inner + 2);
      b(d1, cx - out, y, out - inner);
      b(d1, cx + inner, y, out - inner);
      b(d2, cx - out, y, Math.min(out - inner, y < 12 ? out : 2));
      b(d0, cx + out - 2, y, 2);
      if (y >= 12 && y < 17) {
        const brow = (y - 12) * 2;
        b(h1, cx - inner, y, Math.max(0, inner - brow));
        b(h2, cx - inner + 1, y, Math.max(0, inner - brow - 2));
        b(h1, cx + brow, y, Math.max(0, inner - brow - 1));
        b(h0, cx + inner - 2, y, 1);
      }
    }
    b(h0, cx, 12, 1, 2);
    b(ink, cx - 6, 1, 12, 1);
    for (const [x, y] of [[-10, 8], [-4, 4], [4, 6], [10, 11], [-13, 18], [12, 21], [-12, 26]]) b('#fff3d6', cx + x, y, 2, 2);
    // The knot, and its two ends.
    b(ink, cx - 5, 34, 10, 5);
    b(d2, cx - 4, 35, 3, 3);
    b(d1, cx + 1, 35, 3, 3);
    b(d1, cx - 1, 35, 2, 2);
  } else if (cfg.hat === 'bandana') {
    b(ink, cx - 11, 11, 22, 6);
    b('#d94130', cx - 10, 12, 20, 4);
    b('#f6a08a', cx - 9, 12, 12, 1);
    b('#fffdf2', cx - 4, 13, 2, 2);
    b('#fffdf2', cx + 4, 13, 2, 2);
  } else if (cfg.hat === 'beret') {
    disc(ctx, cx + 2, 9, 14, 6, ink);
    disc(ctx, cx + 2, 9, 13, 5, '#7e2f1e');
    disc(ctx, cx, 8, 10, 3, '#a84228');
    b(ink, cx + 2, 2, 2, 3);
  } else if (cfg.hat === 'souwester') {
    disc(ctx, cx, 11, 15, 7, ink);
    disc(ctx, cx, 11, 14, 6, '#d9a038');
    disc(ctx, cx - 2, 9, 11, 4, '#f5c76b');
    b(ink, cx - 16, 13, 32, 4);
    b('#e6a84c', cx - 15, 14, 30, 2);
    // Gleaming water droplets dripping off the brim!
    b('#9bd9d2', cx - 13, 18, 2, 3);
    b('#ffffff', cx - 13, 18, 1, 1);
    b('#9bd9d2', cx + 12, 19, 2, 3);
  } else if (cfg.hat === 'tourist_hat') {
    b(ink, 4, 10, 40, 4);
    b('#f4e4c1', 5, 11, 38, 2);
    b(ink, 11, 4, 26, 7);
    b('#e6c88a', 12, 5, 24, 5);
    b('#4ea8a8', 12, 9, 24, 2);
  }

  if (cfg.crinkles) {
    // Laughter at the corners of the eyes, and round the mouth.
    for (const side of [-1, 1]) {
      const x = side < 0 ? cx - 8 : cx + 7;
      b(sk[1], x, cy + 1);
      b(sk[1], x, cy + 3);
      b(sk[1], side < 0 ? cx - 6 : cx + 5, cy + 7, 1, 2);
    }
  }

  // Foreground signature character props!
  if (cfg.prop === 'rug_wall') {
    // Elbows on the rug over the garden wall, one hand on the other, as in neighbor_wall.
    b(ink, 0, 43, 48, 5);
    b('#c25a36', 0, 44, 48, 4);
    b('#e2865a', 0, 44, 48, 1);
    b('#f4e4c1', 0, 46, 48, 1);
    for (let x = 2; x < 48; x += 6) b('#4ea8a8', x, 47, 3, 1);
    b(ink, 5, 39, 38, 5);
    b(c1, 6, 40, 36, 3);
    b(c2, 6, 40, 18, 1);
    b(ink, 16, 38, 17, 7);
    b(sk[2], 17, 39, 15, 5);
    b(sk[3], 17, 39, 9, 2);
    for (const x of [20, 23, 26]) b(sk[1], x, 41, 1, 3);
    b(sk[1], 28, 40, 4, 4);
  } else if (cfg.prop === 'menu_fan') {
    b(ink, 35, 28, 12, 18);
    b('#fffdf2', 36, 29, 10, 16);
    b('#d94130', 38, 32, 6, 2);
    b('#927457', 38, 36, 6, 1);
  } else if (cfg.prop === 'terrier_peek') {
    b(ink, 2, 34, 12, 14);
    b('#8a684a', 3, 35, 10, 12);
    b('#c9a67e', 4, 37, 7, 8);
    b(ink, 3, 31, 3, 5);
    b(ink, 9, 31, 3, 5);
    b(ink, 5, 39, 2, 2);
    b(ink, 9, 39, 2, 2);
    b(ink, 7, 42, 2, 2);
  } else if (cfg.prop === 'scissors_float') {
    // Crossed glinting silver barber scissors pulling magnetically east!
    b(ink, 35, 16, 11, 7);
    b('#eef3ec', 36, 18, 6, 2);
    b('#c8d2dc', 36, 20, 6, 1);
    // Finger rings on right
    b('#9aa4a8', 41, 16, 4, 3);
    b('#261e24', 42, 17, 2, 1);
    b('#9aa4a8', 41, 20, 4, 3);
    b('#261e24', 42, 21, 2, 1);
    b('#4ed8e6', 33, 15, 2, 1);
    b('#4ed8e6', 33, 23, 2, 1);
  } else if (cfg.prop === 'wine_glass') {
    b(ink, 36, 34, 9, 14);
    b('#9bd9d2', 37, 35, 7, 7);
    b('#ffffff', 38, 36, 2, 4);
    b('#d0e8e4', 40, 42, 2, 5);
  } else if (cfg.prop === 'wine_glass_gleam') {
    b(ink, 36, 34, 9, 14);
    b('#9bd9d2', 37, 35, 7, 7);
    b('#ffffff', 38, 36, 2, 4);
    b('#d0e8e4', 40, 42, 2, 5);
    // Gleaming star sparkle on the steady polished glass!
    b('#fffbe8', 41, 31, 1, 5);
    b('#fffbe8', 39, 33, 5, 1);
    b('#ffe082', 41, 33, 1, 1);
  } else if (cfg.prop === 'snore_bubble') {
    disc(ctx, 33, 30, 5, 5, ink);
    disc(ctx, 33, 30, 4, 4, '#c4fbff');
    b('#ffffff', 31, 28, 2, 2);
  }
}

/** Dr. Helena Vane (1866) — Historical sepia daguerreotype in a riveted brass frame! */
function paintVane(ctx) {
  const b = brush(ctx);
  paintCastPortrait(ctx, {
    ink: '#241910',
    bg: ['#38281c', '#59422e', '#7d6044'],
    skin: SKIN_SEPIA,
    hair: ['#2c1e14', '#4e3726', '#785a40'],
    coat: ['#241a12', '#3d2d20', '#5a4432'],
    shirt: ['#c4a47e', '#e8d0ad'],
    backHair: true,
    bun: true,
    brow: 'severe',
    eyeCol: '#38281c',
    mouth: 'neutral',
  });
  // Subtle historical sepia vignette & riveted 1866 brass frame!
  const [b0, b1, b2, b3] = ['#4d3518', '#7a5828', '#b88a3e', '#e8c568'];
  b('#1a120a', 0, 0, 48, 3);
  b('#1a120a', 0, 45, 48, 3);
  b('#1a120a', 0, 0, 3, 48);
  b('#1a120a', 45, 0, 3, 48);
  b(b2, 1, 1, 46, 2);
  b(b3, 1, 1, 45, 1);
  b(b1, 1, 45, 46, 2);
  b(b2, 1, 1, 2, 46);
  b(b1, 45, 1, 2, 46);
  // Corner brass rivets
  for (const [rx, ry] of [[3, 3], [42, 3], [3, 42], [42, 42]]) {
    b('#1a120a', rx - 1, ry - 1, 5, 5);
    b(b2, rx, ry, 3, 3);
    b(b3, rx, ry, 2, 1);
    b(b0, rx + 2, ry + 2, 1, 1);
  }
}

// --- The five principals -------------------------------------------------------
// Tommaso, Bellini, Vera, Aldo and Nina are each drawn by hand, like Cheryl: their own build, posture and
// turn of the head. `mood` is null, or the one other expression each of them has.

/** One [y, left, right] span per row, eased between the `keys` of an outline. */
function contour(keys) {
  const rows = [];
  for (let i = 1; i < keys.length; i++) {
    const [y0, l0, r0] = keys[i - 1];
    const [y1, l1, r1] = keys[i];
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      rows.push([y, Math.round(l0 + (l1 - l0) * t), Math.round(r0 + (r1 - r0) * t)]);
    }
  }
  rows.push(keys.at(-1));
  return rows;
}

/** Fill an outline and ink its edge. `paint(x, y, t)` picks a colour; t runs 0 to 1 across the row. */
function mass(ctx, keys, paint) {
  const b = brush(ctx);
  const rows = contour(keys);
  for (const [y, l, r] of rows) {
    b(INK, l - 1, y, r - l + 2);
    b(INK, l, y - 1, r - l, 3);
  }
  for (const [y, l, r] of rows) for (let x = l; x < r; x++) b(paint(x, y, (x - l + 0.5) / (r - l)), x, y);
}

/** Skin lit from the upper left. `brow` rows and above are brightest, `chin` rows and below fall into shade. */
const flesh = (brow, chin, lit = 0.34, dark = 0.8) => (x, y, t) => {
  let k = t < lit ? 3 : t < dark ? 2 : 1;
  if (y <= brow && t < 0.66) k = 3;
  if (y >= chin && t > 0.36) k = 1;
  return SKIN[k];
};

/** Cloth from a [dark, mid, light] ramp, with a lit left edge and a shaded right one. */
const cloth = ([c0, c1, c2], lit = 0.16, dark = 0.72) => (x, y, t) => (t < lit ? c2 : t < dark ? c1 : c0);

/** Hair in locks combed out from (ox, oy). */
const combed = ([h0, h1, h2], ox, oy, locks = 8) => (x, y, t) => {
  const n = hash(Math.floor(Math.atan2(y - oy, x - ox) * locks), 5);
  const light = 0.75 - t + (n - 0.5) * 0.7;
  return light > 0.42 ? h2 : light > -0.05 ? h1 : h0;
};

/** An eye `w` wide with its lash line at y. `look` is where the iris sits, or a shut or widened shape. */
function eye(b, x, y, w, look, iris) {
  if (look === 'beam') {
    // Shut tight by the grin under it.
    b(INK, x + 1, y, w - 2, 1);
    b(INK, x, y + 1);
    b(INK, x + w - 1, y + 1);
    b(SKIN[3], x + 1, y + 1, w - 2, 1);
    return;
  }
  const wide = look === 'wide';
  const h = wide ? 4 : look === 'soft' || look === 'stern' ? 2 : 3;
  const top = wide ? y - 1 : y;
  const ix = x + (look === 'aside' ? w - 2 : w >> 1) - 1;
  b(INK, x, top, w, 1);
  b('#fffaf0', x, top + 1, w, h);
  b(iris, ix, top + 1, 3, look === 'aside' ? 2 : Math.min(h, 3));
  b(INK, ix + 1, top + 1 + (wide ? 1 : 0), 1, 2);
  b('#ffffff', ix, top + 1);
  if (wide) b('#ffffff', ix + 2, top + 3);
  b(SKIN[1], x, top + 1 + h, w, 1);
}

const TOMMASO = { hair: ['#36221c', '#58382e', '#7c5244'], linen: ['#b99468', '#dfc394', '#f4e4c1'], white: ['#d8cbb4', '#f4e4c1', '#fffdf2'] };

/** Broad and round, chin up, beaming over a moustache; his toque has started to lean. */
function paintTommaso(ctx, mood) {
  const b = brush(ctx);
  const loaves = mood === 'loaves';
  const { hair, linen, white } = TOMMASO;
  backdrop(ctx, '#6b4228', ['#9c633a', '#c98a52']);

  // Shoulders that fill the frame, and the bib of a very large apron.
  mass(ctx, [[32, 13, 35], [34, 6, 42], [37, 2, 46], [41, 0, 48], [47, 0, 48]], cloth(linen, 0.14, 0.78));
  for (const [x, y, h] of [[4, 41, 5], [6, 44, 4], [42, 40, 5], [40, 44, 4]]) b(linen[0], x, y, 1, h);
  mass(ctx, [[37, 13, 17], [47, 11, 15]], () => white[2]);
  mass(ctx, [[37, 32, 36], [47, 33, 37]], () => white[1]);
  mass(ctx, [[42, 12, 37], [47, 10, 39]], cloth(white, 0.62, 0.86));
  b(white[0], 13, 44, 23, 1);

  // Neck and second chin, with a red kerchief knotted under them.
  mass(ctx, [[31, 16, 33], [36, 15, 34]], (x, y, t) => SKIN[t < 0.3 ? 2 : t < 0.7 ? 1 : 0]);
  mass(ctx, [[36, 13, 36], [38, 14, 35], [40, 20, 29]], cloth(['#8e2a22', '#d94130', '#f6a08a'], 0.12, 0.74));
  mass(ctx, [[39, 22, 27], [43, 21, 24]], cloth(['#8e2a22', '#d94130', '#f6a08a'], 0.2, 0.7));

  // Ears, then a face as wide as it is high.
  mass(ctx, [[19, 8, 12], [23, 8, 12], [25, 10, 12]], () => SKIN[2]);
  mass(ctx, [[19, 36, 40], [23, 36, 40], [25, 36, 38]], () => SKIN[1]);
  mass(ctx, [[12, 14, 34], [16, 12, 36], [22, 11, 37], [27, 11, 37], [30, 14, 34], [33, 19, 29]], flesh(16, 31));
  mass(ctx, [[12, 11, 14], [18, 11, 13]], () => hair[1]);
  mass(ctx, [[12, 34, 37], [18, 35, 37]], () => hair[0]);
  b(SKIN[4], 17, 15, 6, 1);
  // Round cheeks, pink from the oven, with a soft warm dusting of flour.
  for (const [x, w] of [[12, 6], [30, 6]]) { b('#e88a78', x, 24, w, 2); b('#f8b2a0', x + 1, 23, w - 3, 1); }
  b('#f4e4c1', 13, 26, 3, 1);
  b('#f4e4c1', 12, 25, 2, 1);
  b('#f4e4c1', 33, 22, 2, 1);

  const browY = loaves ? 14 : 16;
  for (const x of [15, 26]) { b(hair[0], x + 1, browY, 5, 1); b(hair[0], x + (x < 20 ? 0 : 5), browY + 1, 2, 1); }
  for (const x of [16, 27]) eye(b, x, 19, 5, loaves ? 'wide' : 'soft', '#2e4c56');
  if (!loaves) for (const [x, y] of [[14, 20], [14, 22], [33, 20], [33, 22]]) b(SKIN[1], x, y);

  // Chin up, so the nose is short and round and shows its underside.
  mass(ctx, [[22, 22, 26], [24, 21, 28]], (x, y, t) => SKIN[t < 0.5 ? 4 : t < 0.8 ? 2 : 1]);
  b(SKIN[2], 22, 21, 4, 2);
  b(SKIN[0], 22, 25, 5, 1);

  if (loaves) {
    mass(ctx, [[29, 22, 27], [32, 22, 27]], () => '#7a1f1b');
    b('#c8443e', 23, 32, 3, 1);
  } else {
    mass(ctx, [[29, 19, 30], [31, 21, 28]], () => '#c8443e');
    b('#fffdf2', 19, 29, 11, 1);
  }
  // Handlebars that curl up into the cheeks.
  mass(ctx, [[26, 18, 31], [28, 16, 33]], combed(hair, 24, 22, 5));
  b(INK, 23, 28, 3, 1);
  for (const side of [-1, 1]) {
    const x = side < 0 ? 13 : 34;
    b(INK, x - 1, 24, 4, 4);
    b(hair[1], x, 25, 2, 2);
    b(hair[side < 0 ? 2 : 0], x + (side < 0 ? 0 : 1), 24);
  }

  // The toque: a tall band, and a cloud on top of it sliding to one side.
  const puffs = [[22, 6, 7, 4], [37, 7, 6, 5], [30, 4, 9, 4]];
  for (const [x, y, rx, ry] of puffs) disc(ctx, x, y + 1, rx + 1, ry + 1, INK);
  for (const [x, y, rx, ry] of puffs) disc(ctx, x, y + 1, rx, ry, (u, v) => (u + v * 1.5 > rx * 0.7 ? white[0] : u + v > rx * 0.1 ? white[1] : white[2]));
  mass(ctx, [[7, 17, 39], [12, 12, 35]], cloth(white, 0.55, 0.82));
  for (const x of [18, 23, 28, 33]) { b(white[0], x, 8, 1, 2); b(white[0], x - 1, 10, 1, 2); }
  b(INK, 13, 13, 22, 1);
  // Subtle flour dusting right on his linen shoulder so nothing reads as stray backdrop pixels.
  b('#f4e4c1', 6, 38, 3, 1);
  b('#f4e4c1', 38, 37, 2, 1);
}

const BELLINI = { hair: ['#1f1a24', '#383042', '#564c64'], coat: ['#785d3c', '#a88658', '#d4b282'], cap: ['#3a3228', '#6b5a45', '#9e8660'] };

/** Narrow and bolt upright, chin tucked into a high collar, looking out from under his peak and over his clipboard. */
function paintBellini(ctx, mood) {
  const b = brush(ctx);
  const dodging = mood === 'lamppost';
  const { hair, coat, cap } = BELLINI;
  backdrop(ctx, '#3c3448', ['#5c5268', '#82768c']);

  mass(ctx, [[34, 15, 33], [36, 10, 38], [39, 8, 40], [47, 7, 41]], cloth(coat, 0.13, 0.74));
  // Epaulettes, buttoned down.
  for (const [x, c] of [[9, 2], [33, 1]]) {
    b(INK, x, 36, 7, 4);
    b(coat[c], x + 1, 37, 5, 2);
    b('#e8c568', x + (x < 20 ? 1 : 4), 37, 2, 1);
  }

  mass(ctx, [[18, 13, 16], [23, 13, 16]], () => SKIN[2]);
  mass(ctx, [[18, 32, 35], [23, 32, 35]], () => SKIN[1]);
  // A long face, hollow under the cheekbones.
  mass(ctx, [[12, 16, 32], [20, 15, 33], [25, 16, 32], [29, 18, 30], [33, 20, 28]], flesh(0, 31, 0.3, 0.72));
  b(SKIN[1], 16, 25, 1, 3);
  b(SKIN[1], 17, 26, 2, 3);
  b(SKIN[0], 29, 25, 2, 4);
  mass(ctx, [[12, 14, 16], [20, 15, 16]], () => hair[1]);
  mass(ctx, [[12, 32, 34], [20, 32, 33]], () => hair[0]);

  // The brows do most of the talking.
  if (dodging) {
    b(hair[0], 17, 17, 5, 1);
    b(hair[0], 26, 16, 5, 1);
    b(hair[0], 16, 18);
    b(hair[0], 31, 17);
  } else {
    b(hair[0], 16, 18, 4, 2);
    b(hair[0], 19, 19, 4, 2);
    b(hair[0], 25, 19, 4, 2);
    b(hair[0], 28, 18, 4, 2);
    b(SKIN[0], 24, 18, 1, 3);
  }
  for (const x of [17, 26]) eye(b, x, 21, 5, dodging ? 'aside' : 'stern', '#2e4c56');
  // Long straight nose.
  b(SKIN[4], 23, 21, 1, 7);
  b(SKIN[1], 24, 21, 1, 7);
  b(SKIN[3], 22, 26, 2, 2);
  b(SKIN[0], 22, 28, 4, 1);
  if (dodging) {
    // Clean, centered startled mouth clearly separated from the nose.
    b(INK, 22, 30, 5, 3);
    b('#7a1f1b', 23, 31, 3, 1);
    b('#fffdf2', 23, 30, 3, 1);
    b(INK, 21, 31);
    b(INK, 27, 31);
  } else {
    b(INK, 21, 31, 7, 1);
    b(INK, 20, 32);
    b(INK, 28, 32);
    b(SKIN[1], 22, 32, 5, 1);
  }

  // A stiff white collar up to the jaw on each side, and the municipal tie.
  mass(ctx, [[30, 14, 18], [33, 14, 21], [37, 16, 24]], (x, y, t) => (t < 0.7 ? '#fffdf2' : '#dfc394'));
  mass(ctx, [[30, 30, 34], [33, 27, 34], [37, 24, 32]], (x, y, t) => (t < 0.4 ? '#fffdf2' : '#dfc394'));
  mass(ctx, [[35, 22, 26], [37, 23, 25], [47, 21, 27]], cloth(['#4c1410', '#7a1f1b', '#b8443c'], 0.3, 0.75));

  // A tall cap with a brass badge, set dead level, and its peak well down.
  mass(ctx, [[2, 16, 32], [4, 12, 36], [7, 12, 36], [10, 14, 34]], cloth(cap, 0.42, 0.8));
  b(cap[2], 15, 3, 11, 1);
  mass(ctx, [[11, 14, 34], [12, 14, 34]], () => '#b88a3e');
  mass(ctx, [[14, 12, 36], [16, 14, 34]], (x, y) => (y === 14 ? cap[1] : cap[0]));
  mass(ctx, [[4, 22, 26], [7, 21, 27], [10, 23, 25]], (x, y, t) => (t < 0.4 ? '#fff0c0' : t < 0.75 ? '#e8c568' : '#b88a3e'));
  b('#7a1f1b', 23, 7, 2, 2);

  // The clipboard, hugged flat to his chest.
  mass(ctx, [[36, 22, 43], [47, 22, 43]], (x) => (x > 40 ? '#8a6430' : '#b88a3e'));
  b(INK, 24, 38, 17, 10);
  b('#fffdf2', 25, 39, 15, 9);
  b('#dfc394', 38, 39, 2, 9);
  for (const [y, w] of [[41, 11], [43, 8], [45, 10], [47, 6]]) b('#927457', 26, y, w, 1);
  b('#d94130', 35, 43, 3, 3);
  mass(ctx, [[35, 29, 36], [37, 28, 37]], (x, y) => (y === 35 ? '#fff0c0' : '#e8c568'));
  // Both hands on it.
  for (const y of [40, 43]) { b(INK, 19, y - 1, 6, 4); b(SKIN[3], 20, y, 4, 2); b(SKIN[1], 20, y + 1, 4, 1); }
  b(INK, 41, 40, 5, 6);
  b(SKIN[2], 42, 41, 3, 4);
  b(SKIN[1], 42, 43, 3, 1);
}

const VERA = { hair: ['#7a7478', '#b0aaa8', '#e6e0da'], smock: ['#2b4629', '#3f6338', '#6f9954'], straw: ['#a8844c', '#c8a870', '#dfc394'] };

/** Three-quarters to the light, all cheekbone, with her sunhat pushed off her silver hair and a lemon on her lapel. */
function paintVera(ctx, mood) {
  const b = brush(ctx);
  const fog = mood === 'fog';
  const { hair, smock, straw } = VERA;
  backdrop(ctx, '#224634', ['#366b4c', '#589468']);

  // The hat sits on the back of her head, so its brim stands up behind her, tipped to one side.
  const brim = (x, y) => (Math.hypot(x / 20, y / 13) > 0.9 ? '#f4e4c1' : Math.floor(Math.hypot(x, y * 1.5) / 2) % 2 ? straw[1] : straw[x + y > 6 ? 0 : 2]);
  for (let x = -20; x < 21; x++) {
    const half = Math.round(12 * Math.sqrt(1 - (x / 21) ** 2));
    const y = 15 - Math.round(x * 0.16);
    b(INK, 21 + x, y - half - 1, 1, half * 2 + 2);
    for (let v = -half; v < half; v++) b(brim(x, v), 21 + x, y + v);
  }
  b(INK, 0, 17, 1, 3);

  // Loose bun low at the nape.
  mass(ctx, [[21, 7, 13], [24, 4, 14], [28, 5, 14], [31, 8, 13]], combed(hair, 13, 20, 7));
  b(hair[0], 7, 26, 5, 1);

  // Long neck, then the cream shawl over her smock.
  mass(ctx, [[29, 18, 28], [38, 17, 28]], (x, y, t) => SKIN[y < 34 ? (t < 0.25 ? 1 : 0) : t < 0.3 ? 3 : t < 0.7 ? 2 : 1]);
  mass(ctx, [[37, 14, 32], [40, 8, 38], [47, 4, 43]], cloth(smock, 0.1, 0.7));
  b('#b88a3e', 19, 38, 1, 4);
  b('#b88a3e', 27, 38, 1, 4);
  b('#b88a3e', 20, 42, 1, 2);
  b('#b88a3e', 26, 42, 1, 2);
  disc(ctx, 23, 45, 4, 4, INK);
  disc(ctx, 23, 45, 3, 3, '#e8c568');
  disc(ctx, 23, 45, 2, 2, '#9bd9d2');
  b('#ffffff', 22, 44);
  mass(ctx, [[36, 14, 18], [39, 7, 18], [43, 3, 16], [47, 1, 13]], (x, y, t) => (t < 0.55 ? CREAM[3] : t < 0.85 ? CREAM[2] : CREAM[1]));
  mass(ctx, [[36, 28, 32], [39, 29, 39], [43, 31, 43], [47, 34, 45]], (x, y, t) => (t < 0.35 ? CREAM[3] : t < 0.72 ? CREAM[2] : CREAM[1]));
  for (let y = 39; y < 48; y += 2) { b(CREAM[0], 17 - ((y - 38) >> 1), y); b(CREAM[0], 29 + ((y - 38) >> 1), y); }

  // Hair swept back off the brow.
  mass(ctx, [[7, 18, 30], [10, 13, 34], [15, 11, 36], [21, 11, 35], [26, 13, 24]], combed(hair, 34, 12, 9));

  // Three-quarter face: the far cheekbone breaks the outline on the right, and the jaw comes to a fine point.
  mass(ctx, [[12, 22, 34], [15, 18, 35], [20, 17, 36], [23, 17, 37], [26, 19, 35], [30, 22, 33], [33, 25, 31]], flesh(15, 32, 0.42, 0.82));
  b(SKIN[4], 24, 14, 6, 1);
  b(SKIN[4], 19, 23, 4, 1);
  b('#f0a890', 19, 24, 4, 1);
  b('#f0a890', 33, 24, 3, 1);
  for (let i = 0; i < 4; i++) b(SKIN[1], 19 + i, 26 + i, 2, 1);
  mass(ctx, [[19, 13, 16], [24, 14, 16]], () => SKIN[2]);
  b('#e8c568', 14, 26, 2, 1);
  b('#f2d020', 14, 27, 2, 2);
  // A few strands that would not go back.
  for (const [x, y, h] of [[17, 14, 4], [18, 12, 3], [16, 17, 6], [35, 13, 3]]) b(hair[2], x, y, 1, h);

  const browY = fog ? 15 : 17;
  b(hair[0], 20, browY, 5, 1);
  b(hair[0], 19, browY + 1);
  b(hair[0], 30, browY - (fog ? 0 : 1), 4, 1);
  eye(b, 20, 19, 5, fog ? 'wide' : 'open', '#3f7468');
  eye(b, 30, 19, 4, fog ? 'wide' : 'open', '#3f7468');
  // Fine gold spectacles; the far lens is foreshortened, and the arm runs to her ear.
  for (const [x, w] of [[19, 7], [29, 6]]) {
    b('#b88a3e', x + 1, 23, w - 2, 1);
    b('#e8c568', x, 19, 1, 4);
    b('#b88a3e', x + w - 1, 19, 1, 4);
  }
  b('#e8c568', 26, 20, 3, 1);
  b('#b88a3e', 16, 20, 3, 1);

  // Nose in three-quarter view.
  b(SKIN[4], 27, 21, 1, 5);
  b(SKIN[1], 28, 21, 1, 3);
  b(SKIN[3], 28, 24, 2, 2);
  b(SKIN[0], 27, 26, 3, 1);
  if (fog) {
    mass(ctx, [[28, 24, 31], [30, 26, 30]], () => '#b8443c');
    b('#fffdf2', 24, 28, 7, 1);
  } else {
    b('#8e3f3a', 25, 29, 6, 1);
    b('#c4665a', 26, 30, 4, 1);
    b(INK, 24, 28);
    b(INK, 31, 28);
  }
  // Potting soil, on the cheek she wiped.
  b('#74492e', 20, 25, 3, 1);
  b('#5e3a24', 21, 26, 1, 1);

  // Leaves in the hat band, and a fresh lemon sprig pinned to the shawl.
  const leaf = (x, y, flip) => {
    b(INK, x - 1, y - 1, 6, 4);
    b('#a9c46c', x, y, 4, 1);
    b('#6f9954', x + (flip ? -1 : 1), y + 1, 4, 1);
  };
  leaf(4, 38, false);
  leaf(13, 41, true);
  leaf(4, 45, false);
  disc(ctx, 10, 42, 4, 4, INK);
  disc(ctx, 10, 42, 3, 3, (x, y) => (x + y < -2 ? '#fff7b8' : x + y < 2 ? '#f2d020' : '#c89018'));
  b('#c89018', 10, 45);
  b('#fffdf2', 14, 38, 2, 2);
  b('#f2d020', 15, 39);
}

const ALDO = { hair: ['#8c8686', '#c4beba', '#f0ece8'], coat: ['#4a2f22', '#74492e', '#9f6c40'] };

/** Head bowed as if over a movement, round-backed and warm, all beard, with the loupe standing on his brow. */
function paintAldo(ctx, mood) {
  const b = brush(ctx);
  const stamp1866 = mood === 'stamp';
  const { hair, coat } = ALDO;
  backdrop(ctx, '#4a3222', ['#704e36', '#9a6e4c']);

  // His back rises behind his neck; the shoulders slope away from it.
  mass(ctx, [[26, 18, 36], [29, 12, 40], [33, 7, 43], [38, 3, 46], [47, 1, 47]], cloth(coat, 0.13, 0.72));
  for (const [x, y, h] of [[7, 38, 9], [39, 37, 10], [9, 43, 5]]) b(coat[0], x, y, 1, h);
  // Leather apron and its strap.
  mass(ctx, [[40, 12, 36], [47, 10, 38]], cloth(['#8a4a24', '#c8703a', '#f2a860'], 0.08, 0.8));
  b('#f2a860', 13, 41, 22, 1);
  for (let x = 13; x < 36; x += 3) b('#8a4a24', x, 43);
  mass(ctx, [[31, 11, 14], [40, 11, 14]], () => '#c8703a');
  mass(ctx, [[31, 35, 38], [40, 35, 38]], () => '#8a4a24');

  // Bowed, so there is a great deal of forehead and everything else is low.
  mass(ctx, [[22, 10, 14], [27, 11, 14]], () => SKIN[2]);
  mass(ctx, [[22, 34, 38], [27, 34, 37]], () => SKIN[1]);
  mass(ctx, [[7, 19, 30], [9, 15, 33], [13, 13, 35], [21, 12, 36], [28, 13, 35], [33, 16, 32]], flesh(15, 40));
  b(SKIN[4], 18, 9, 7, 1);
  // Silver tufts over the ears.
  mass(ctx, [[14, 11, 14], [18, 9, 14], [22, 10, 13]], combed(hair, 15, 12, 6));
  mass(ctx, [[14, 34, 37], [18, 34, 39], [22, 35, 38]], combed(hair, 33, 12, 6));

  // Beard first, then the moustache over it. It is combed, but only just.
  mass(ctx, [[25, 12, 15], [28, 12, 36], [32, 11, 37], [36, 13, 35], [40, 17, 31], [43, 21, 27]], (x, y, t) => {
    if (y < 29 && x > 14 && x < 34) return SKIN[2];
    const wave = Math.floor(x + Math.sin(y / 2.2) * 1.4 + (y - 28) * (x < 24 ? -0.25 : 0.25));
    const n = hash(wave, 3);
    return t < 0.42 ? hair[n > 0.35 ? 2 : 1] : t < 0.76 ? hair[n > 0.6 ? 2 : n > 0.2 ? 1 : 0] : hair[n > 0.55 ? 1 : 0];
  });
  b(INK, 33, 27, 1, 2);
  b(hair[0], 34, 25, 2, 4);
  b(hair[1], 13, 25, 2, 4);

  b('#e88a78', 15, 27, 3, 1);
  b('#e88a78', 30, 27, 3, 1);
  // Bushy brows and eyes looking down, or lifted when he knows the mark.
  const browY = stamp1866 ? 18 : 20;
  for (const [inner, outer] of [[18, 14], [27, 31]]) {
    b(hair[0], inner, browY + 1, 4, 1);
    b(hair[2], inner, browY, 4, 1);
    b(hair[0], outer, browY + 2, 4, 1);
    b(hair[2], outer, browY + 1, 4, 1);
  }
  for (const x of [16, 27]) {
    if (stamp1866) eye(b, x, 22, 5, 'open', '#2e4c56');
    else {
      b(SKIN[1], x, 22, 5, 1);
      b(INK, x, 24, 5, 1);
      b('#fffaf0', x, 25, 5, 1);
      b('#2e4c56', x + 1, 25, 3, 1);
      b(INK, x + 2, 25);
    }
  }
  // Round spectacles, slid down.
  for (const x of [15, 26]) {
    b('#e8c568', x + 1, 27, 5, 1);
    b('#e8c568', x, 23, 1, 4);
    b('#b88a3e', x + 6, 23, 1, 4);
    b('#fffbe8', x + 1, 26);
  }
  b('#e8c568', 22, 24, 4, 1);
  // Nose.
  mass(ctx, [[27, 23, 26], [29, 22, 27]], (x, y, t) => SKIN[t < 0.4 ? 4 : t < 0.75 ? 2 : 1]);
  b(SKIN[2], 23, 25, 3, 2);

  // Two wings of moustache, parted under the nose and drooping into the beard.
  const wing = [[21, 4], [18, 7], [15, 8], [14, 6], [13, 4]];
  wing.forEach(([x, w], i) => {
    b(hair[0], x + 1, 30 + i, w, 1);
    b(hair[0], 48 - x - w, 30 + i, w, 1);
  });
  wing.forEach(([x, w], i) => {
    b('#fffdf8', x, 29 + i, w, 1);
    b(hair[1], 49 - x - w, 29 + i, w, 1);
  });
  if (stamp1866) {
    b('#fffdf2', 20, 35, 8, 1);
    b('#8e3f3a', 21, 36, 6, 1);
    b(INK, 19, 34);
    b(INK, 28, 34);
  } else {
    b('#8e3f3a', 21, 35, 6, 1);
    b(INK, 20, 34);
    b(INK, 27, 34);
  }

  // The band, and the loupe on its hinge: over one brow at work, thrown up on his crown when he looks at you.
  mass(ctx, [[14, 12, 36], [16, 12, 36]], (x, y) => (y === 14 ? '#b07a44' : '#74492e'));
  const [lx, ly] = stamp1866 ? [17, 7] : [18, 14];
  b(INK, lx + 5, ly - 1, 5, 4);
  b('#b88a3e', lx + 5, ly, 4, 2);
  disc(ctx, lx, ly, 7, 7, INK);
  disc(ctx, lx, ly, 6, 6, (x, y) => (x + y < -2 ? '#fff0c0' : x + y < 5 ? '#e8c568' : '#b88a3e'));
  disc(ctx, lx, ly, 4, 4, INK);
  disc(ctx, lx, ly, 3, 3, (x, y) => (x + y > 1 ? '#4ea8a8' : '#9bd9d2'));
  b('#ffffff', lx - 2, ly - 2, 2, 2);
}

const NINA = { hair: ['#3b241c', '#663e2e', '#945e44'], knit: ['#183d56', '#286f82', '#4ea8a8'], cap: ['#a84228', '#c94e38', '#e67e56'] };

/** Leaning in from one side with her listening wand, curls escaping everywhere. */
function paintNina(ctx, mood) {
  const grin = mood === 'grin';
  const { hair, knit, cap } = NINA;
  backdrop(ctx, '#244c68', ['#3a7294', '#5ca0be']);

  // Drawn upright on its own sheet, and then slid over row by row so that all of her leans.
  const sheet = createSurface(64, 48);
  const { ctx: c } = sheet;
  const b = brush(c);
  const curl = (x, y, r, tone = 1) => {
    disc(c, x, y, r + 1, r + 1, INK);
    disc(c, x, y, r, r, (u, v) => (u + v < -r * 0.5 ? hair[2] : u + v < r * 0.7 ? hair[1] : hair[0]));
    b(hair[tone ? 0 : 2], x - 1, y, 2, 1);
    b(hair[0], x, y - 1);
  };
  for (const [x, y, r] of [[15, 33, 4], [47, 33, 4], [11, 28, 5], [51, 28, 4], [12, 21, 5], [51, 21, 5], [18, 36, 3], [44, 36, 3]]) curl(x, y, r);

  // A big hand-me-down fisherman's jersey, in cables and stripes.
  mass(c, [[36, 25, 40], [38, 18, 46], [41, 13, 51], [47, 9, 56]], (x, y, t) => {
    const purl = (x + (y % 2)) % 3 === 0;
    if ((y - 36) % 4 >= 2) return t > 0.74 ? '#b99468' : purl ? '#dfc394' : '#f4e4c1';
    return t > 0.74 ? knit[0] : purl ? knit[1] : t < 0.2 ? knit[2] : knit[(y % 4) === 0 ? 2 : 1];
  });
  mass(c, [[33, 25, 40], [37, 23, 42]], (x, y, t) => (x % 2 ? knit[t > 0.7 ? 0 : 1] : knit[t > 0.7 ? 1 : 2]));

  mass(c, [[14, 22, 42], [19, 20, 44], [25, 20, 44], [29, 22, 42], [32, 26, 38], [34, 29, 35]], flesh(18, 33));
  b(SKIN[4], 24, 18, 5, 1);
  for (const x of [21, 38]) { b('#e88a78', x, 26, 5, 2); b('#f8b2a0', x + 1, 25, 3, 1); }
  for (const [x, y] of [[23, 25], [26, 26], [22, 27], [38, 25], [41, 26], [40, 28]]) b(SKIN[0], x, y);

  const browY = grin ? 17 : 18;
  b(hair[0], 23, browY + 1, 5, 1);
  b(hair[0], 24, browY, 3, 1);
  b(hair[0], 36, browY - 1, 4, 1);
  b(hair[0], 40, browY, 2, 1);
  for (const x of [23, 35]) eye(b, x, 22, 6, grin ? 'beam' : 'wide', '#6b4a2e');
  b(SKIN[4], 31, 24, 1, 2);
  b(SKIN[1], 32, 25, 1, 1);
  b(SKIN[0], 30, 26, 3, 1);
  if (grin) {
    mass(c, [[28, 25, 39], [30, 26, 38], [32, 29, 35]], (x, y) => (y === 28 ? '#fffdf2' : y < 31 ? '#c8443e' : '#f08278'));
    b(INK, 31, 28); // a gap where one is coming in
  } else {
    // Lopsided: she knows something.
    b(INK, 27, 29, 8, 1);
    b(INK, 34, 28, 3, 1);
    b('#fffdf2', 29, 30, 6, 1);
    b(INK, 28, 30);
    b(INK, 29, 31, 6, 1);
    b(INK, 35, 29, 1, 2);
  }

  // Curls over the brow and out from under both sides of the cap.
  for (const [x, y, r] of [[17, 15, 4], [47, 15, 4], [23, 15, 3], [41, 15, 3], [29, 14, 2]]) curl(x, y, r, 0);
  // The cap, ribbed and pulled on in a hurry.
  mass(c, [[1, 27, 39], [3, 22, 43], [6, 19, 45], [9, 18, 46]], (x, y, t) => (x % 4 === 0 && y > 2 ? cap[0] : t < 0.46 ? cap[2] : t < 0.82 ? cap[1] : cap[0]));
  mass(c, [[10, 17, 47], [13, 16, 48]], (x, y, t) => (x % 4 === 0 ? cap[0] : t > 0.8 ? '#dfc394' : y === 10 ? '#fffbe8' : '#f4e4c1'));

  const lean = (y) => Math.round((y - 24) * 0.27) - 10;
  for (let y = 0; y < 48; y++) ctx.drawImage(sheet.canvas, 0, y, 64, 1, lean(y), y, 64, 1);

  // The listening wand, a whittled stick with a tin can wired on, held out at her own angle.
  const w = brush(ctx);
  const at = (i) => [36 + Math.round(i * 0.34), 46 - i];
  for (let i = 0; i < 34; i++) { const [x, y] = at(i); w(INK, x - 1, y - 1, 4, 3); }
  for (let i = 0; i < 34; i++) { const [x, y] = at(i); w('#d98a55', x, y, 2, 1); w(i % 7 === 3 ? '#8a5530' : '#f0b078', x, y); }
  w(INK, 39, 22, 9, 8);
  w('#9aa4a8', 40, 23, 7, 6);
  w('#eef3ec', 41, 23, 2, 6);
  w('#5a636c', 45, 23, 2, 6);
  w('#5a636c', 40, 25, 7, 1);
  // Fingers round the handle.
  w(INK, 35, 36, 8, 7);
  w(SKIN[2], 36, 37, 6, 5);
  w(SKIN[3], 36, 37, 3, 5);
  w(SKIN[1], 36, 39, 6, 1);
  w(SKIN[1], 36, 41, 6, 1);
  const [tx, ty] = [44, 11];
  disc(ctx, tx, ty, grin ? 4 : 3, grin ? 4 : 3, INK);
  disc(ctx, tx, ty, grin ? 3 : 2, grin ? 3 : 2, '#4ed8e6');
  w('#ffffff', tx - 1, ty - 1, grin ? 2 : 1, grin ? 2 : 1);
  if (grin) for (const [x, y, sw, sh] of [[43, 4, 1, 2], [38, 11, 2, 1], [39, 6, 1, 1], [40, 7, 1, 1], [47, 6, 1, 1]]) w('#ffe082', x, y, sw, sh);
}

const WIDOW = {
  hair: ['#6e6870', '#a6a0a8', '#e2dce4'],
  cloak: ['#241c2c', '#3c2e48', '#5a466b'],
  straw: ['#a87434', '#d9a44a', '#f6dc8a'],
};

/** Aristocratic, chin slightly up, draped in a plum cloak under a wide straw sunhat with two plump pigeons. */
function paintWidow(ctx) {
  const b = brush(ctx);
  const { hair, cloak, straw } = WIDOW;
  backdrop(ctx, '#5c4232', ['#8c6648', '#bc9264']);

  // Sweeping high-collared plum cloak across her shoulders.
  mass(ctx, [[34, 15, 33], [36, 9, 39], [40, 4, 44], [47, 1, 47]], cloth(cloak, 0.16, 0.72));
  // Draped cloak folds & plum lapel highlights.
  for (const [x, y, h] of [[8, 39, 8], [13, 41, 6], [35, 40, 7], [40, 39, 8]]) b('#241c2c', x, y, 1, h);
  for (const [x, y, h] of [[6, 40, 7], [11, 41, 5]]) b('#7e6694', x, y, 1, h);

  // Sculpted neck and high ivory lace jabot with antique gold cameo brooch.
  mass(ctx, [[30, 19, 29], [37, 19, 29]], (x, y, t) => SKIN[y < 33 ? 0 : t < 0.35 ? 2 : 1]);
  mass(ctx, [[34, 15, 20], [38, 16, 22], [41, 18, 23]], () => '#5a466b');
  mass(ctx, [[34, 28, 33], [38, 26, 32], [41, 25, 30]], () => '#3c2e48');
  mass(ctx, [[36, 20, 28], [41, 19, 29], [47, 18, 30]], (x, y, t) => (t < 0.3 ? '#fffdf2' : t < 0.75 ? '#f4e4c1' : '#d8cbb4'));
  for (let y = 39; y < 47; y += 3) b('#d8cbb4', 20, y, 8, 1);
  // Cameo brooch at the throat.
  disc(ctx, 24, 41, 4, 4, INK);
  disc(ctx, 24, 41, 3, 3, '#e8c568');
  disc(ctx, 24, 41, 2, 2, '#9a78a8');
  b('#fffdf2', 23, 40);

  // Coiffed silver waves tucked behind her ears and cheeks.
  mass(ctx, [[15, 11, 37], [21, 10, 38], [28, 11, 37], [32, 13, 35]], combed(hair, 24, 14, 9));
  // Pearl drop earrings peeking from the silver waves.
  for (const [ex, ey] of [[12, 26], [35, 26]]) {
    b(INK, ex - 1, ey - 1, 4, 4);
    b('#f2eef2', ex, ey, 2, 2);
    b('#ffffff', ex, ey);
  }

  // Refined oval face, chin held lightly up.
  mass(ctx, [[14, 15, 33], [20, 14, 34], [25, 15, 33], [30, 17, 31], [34, 21, 27]], flesh(17, 32, 0.36, 0.78));
  b(SKIN[4], 18, 17, 5, 1);
  b(SKIN[4], 16, 25, 3, 1);
  b('#e89a8c', 16, 26, 3, 1);
  b('#e89a8c', 29, 26, 3, 1);
  // Silver waves framing her temples under the brim.
  mass(ctx, [[15, 13, 18], [18, 13, 16]], combed(hair, 22, 13, 6));
  mass(ctx, [[15, 30, 35], [18, 32, 35]], combed(hair, 26, 13, 6));

  // Expressive severe/imperious arched brows & poised eyes.
  b(hair[0], 16, 19, 5, 1);
  b(hair[0], 15, 20);
  b(hair[0], 26, 18, 5, 1);
  b(hair[0], 25, 19, 2, 1);
  b(hair[0], 31, 19);
  eye(b, 16, 21, 5, 'stern', '#3b5868');
  eye(b, 27, 21, 5, 'stern', '#3b5868');

  // Aquiline nose & amused aristocratic half-smirk.
  b(SKIN[4], 23, 21, 1, 6);
  b(SKIN[1], 24, 22, 1, 5);
  b(SKIN[0], 22, 27, 4, 1);
  b('#8e3f3a', 20, 30, 7, 1);
  b('#c4665a', 21, 31, 5, 1);
  b(INK, 27, 29, 2, 1);
  b(SKIN[1], 22, 33, 4, 1);

  // Wide woven straw sunhat with plum ribbon and gently curving brim.
  mass(ctx, [[5, 15, 33], [7, 12, 36], [11, 11, 37]], (x, y, t) => ((x + y) % 3 === 0 ? straw[0] : t < 0.45 ? straw[2] : straw[1]));
  mass(ctx, [[10, 11, 37], [12, 11, 37]], cloth(cloak, 0.2, 0.72));
  // Broad curved brim spanning almost the full width of the portrait.
  for (let x = 2; x < 46; x++) {
    const dip = Math.round(((x - 24) / 22) ** 2 * 2);
    const y0 = 12 + dip;
    b(INK, x, y0 - 1, 1, 6);
    b(x < 28 ? straw[2] : straw[1], x, y0, 1, 1);
    b((x + y0) % 4 === 0 ? straw[0] : straw[1], x, y0 + 1, 1, 2);
    b(straw[0], x, y0 + 3, 1, 1);
  }
  b(INK, 1, 14, 1, 4);
  b(INK, 46, 14, 1, 4);
  // Subtle brim shadow across the brow.
  b(SKIN[0], 15, 16, 18, 1);

  // Two lifelike plump pigeons perched proudly on the sunhat brim!
  const pigeon = (ox, oy, flip) => {
    const px = (color, x, y, w = 1, h = 1) => b(color, flip ? ox + 12 - x - w : ox + x, oy + y, w, h);
    // Body & folded wing.
    px(INK, 1, 3, 9, 6);
    px(INK, 0, 5, 3, 3);
    px(INK, 5, 0, 5, 5);
    px('#8f9bb0', 2, 4, 7, 4);
    px('#dce4ec', 2, 4, 5, 2);
    px('#4c5868', 1, 6, 4, 2); // tail & wing bar
    px('#4c5868', 3, 5, 3, 1);
    // Iridescent green-violet neck sheen.
    px('#5fa88c', 6, 4, 3, 2);
    px('#9a78a8', 6, 6, 3, 1);
    // Head, amber eye & golden beak.
    px('#9aa8ba', 6, 1, 3, 3);
    px('#dce4ec', 6, 1, 2, 1);
    px('#ffb84a', 8, 2);
    px(INK, 10, 2, 2, 2);
    px('#f2a838', 10, 2, 2, 1);
    // Tiny coral feet gripping the straw brim.
    px('#c8523a', 5, 9, 1, 1);
    px('#c8523a', 7, 9, 1, 1);
  };
  pigeon(5, 3, false);  // left pigeon, facing inward
  pigeon(31, 2, true);  // right pigeon, perched slightly higher on the crown slope
}

const CAST_CONFIGS = {
  laundry_auntie: {
    bg: ['#2c586e', '#42809a', '#68aac2'],
    hair: ['#36201c', '#5c3830', '#865446'],
    coat: ['#1d5666', '#286f82', '#4ea8a8'],
    round: true, rosy: true, earrings: true, mouth: 'grin', hat: 'kerchief',
  },
  // Next door to No. 4. The Laundry-Auntie's sister, and nothing like her: silver hair, a violet scarf
  // tied under the chin and a mustard cardigan, all as in neighbor_wall in sprites.js.
  neighbor: {
    bg: ['#8a6a3a', '#c0a066', '#e6d09a'],
    skin: SKIN_TAN, hair: ['#8f8488', '#c8c2be', '#f6f0e8'],
    coat: ['#8c5a14', '#cc922a', '#f2c864'],
    eyes: 'soft', brow: 'raised', mouth: 'happy_smile', rosy: true, crinkles: true,
    hat: 'headscarf', prop: 'rug_wall',
  },
  olive_seller: {
    bg: ['#6b3224', '#9c4b34', '#cc6e4c'],
    skin: SKIN_TAN, hair: ['#201a1e', '#3c3238', '#5c4e56'],
    coat: ['#2b4629', '#3f6338', '#6f9954'],
    brow: 'angry', mustache: 'thick', mouth: 'shout',
  },
  postman: {
    bg: ['#2c3a56', '#42567c', '#627aa4'],
    hair: ['#463830', '#705a4c', '#987c6a'],
    coat: ['#182842', '#28426a', '#426696'],
    tilt: -3, brow: 'worried', mouth: 'frown',
    hat: 'postal_cap', satchelStrap: true,
  },
  waiter: {
    bg: ['#7a4626', '#b06834', '#dc9248'],
    hair: ['#1e1a20', '#38303c', '#564c5c'],
    coat: ['#221e2a', '#3a3446', '#564e66'],
    pompadour: true, sweat: true, eyes: 'wide', brow: 'worried',
    bowtie: true, prop: 'menu_fan',
  },
  tile_polisher: {
    bg: ['#183d56', '#286f82', '#4ea8a8'],
    skin: SKIN_TAN, hair: ['#36241e', '#5a3e34', '#805c4e'],
    coat: ['#9e825a', '#c8aa7e', '#e8cea4'],
    sweat: true, eyes: 'squint', mouth: 'smirk', hat: 'bandana',
  },
  tourist: {
    bg: ['#1d6878', '#2f94a0', '#62c4c4'],
    skin: SKIN_SUN, sunburnNose: true,
    hair: ['#9c6a2e', '#cc9244', '#f0be6a'],
    coat: ['#d94130', '#f29f38', '#4ea8a8'], stripes: true,
    mouth: 'grin', hat: 'tourist_hat',
  },
  dog_walker: {
    bg: ['#4a3e2c', '#726044', '#9e8862'],
    hair: ['#543222', '#825038', '#b07658'],
    coat: ['#785622', '#a87c34', '#d8aa54'],
    backHair: true, brow: 'severe', mouth: 'frown',
    hat: 'beret', prop: 'terrier_peek',
  },
  barber: {
    bg: ['#5c282c', '#8c3e42', '#bc6264'],
    hair: ['#1e1a20', '#3a323e', '#584e60'],
    coat: ['#d4c8b4', '#f2eadc', '#fffdf2'], shirt: ['#9e2a20', '#d94130'], stripes: true,
    pompadour: true, eyes: 'wide', mustache: 'handlebar', prop: 'scissors_float',
  },
  fisherman: {
    bg: ['#143044', '#224e68', '#387690'],
    skin: SKIN_TAN, hair: ['#4a3c36', '#726058', '#9c887e'],
    coat: ['#9e6c1e', '#cf922e', '#f0bc52'],
    beard: true, eyes: 'squint', mouth: 'frown', hat: 'souwester',
  },
  tavern_keeper: {
    bg: ['#3e1c28', '#642c3e', '#8e4458'],
    hair: ['#362420', '#5c4038', '#846054'],
    coat: ['#4c1824', '#782838', '#a43e50'],
    bowtie: true, eyes: 'darting', brow: 'worried', mustache: 'thin',
    prop: 'wine_glass',
  },
  ferryman: {
    bg: ['#1c2e48', '#2e4a70', '#486e9c'],
    skin: SKIN_TAN, hair: ['#6e6c74', '#9e9ca4', '#d0ced6'],
    coat: ['#14243c', '#223a5e', '#365888'],
    beard: true, eyes: 'asleep', mouth: 'neutral',
    hat: 'captain_cap', prop: 'snore_bubble',
  },
};

// Second-expression variants: same hat/coat/background, changing only eyes/brows/mouth (& at most one prop).
const CAST_MOODS = {
  ferryman_awake: {
    ...CAST_CONFIGS.ferryman,
    eyes: 'wide', brow: 'raised', mouth: 'oh',
    hat: 'captain_cap_back', prop: null,
  },
  postman_relaxed: {
    ...CAST_CONFIGS.postman,
    tilt: 0, eyes: 'warm', brow: 'relaxed', mouth: 'happy_smile', rosy: true,
  },
  // The coil is out of his radio, and his scissors hang from their hook instead of flying at his ear.
  barber_calm: {
    ...CAST_CONFIGS.barber,
    eyes: 'warm', brow: 'relaxed', mouth: 'happy_smile', prop: null,
  },
  tavern_keeper_relaxed: {
    ...CAST_CONFIGS.tavern_keeper,
    eyes: 'warm', brow: 'relaxed', mouth: 'happy_smile',
    prop: 'wine_glass_gleam',
  },
};

const PRINCIPALS = {
  tommaso: [paintTommaso, 'loaves'],
  bellini: [paintBellini, 'lamppost'],
  vera: [paintVera, 'fog'],
  aldo: [paintAldo, 'stamp'],
  nina: [paintNina, 'grin'],
};

const PAINTERS = {
  cheryl: (ctx, blink) => paintCheryl(ctx, 'amused', blink),
  cheryl_neutral: (ctx, blink) => paintCheryl(ctx, 'neutral', blink),
  cheryl_startled: (ctx, blink) => paintCheryl(ctx, 'startled', blink),
  margo: (ctx) => paintMargo(ctx),
  ...Object.fromEntries(Object.entries(PRINCIPALS).flatMap(([id, [paint, mood]]) => [
    [id, (ctx) => paint(ctx, null)], [`${id}_${mood}`, (ctx) => paint(ctx, mood)],
  ])),
  widow: (ctx) => paintWidow(ctx),
  ...Object.fromEntries(Object.entries(CAST_CONFIGS).map(([id, cfg]) => [id, (ctx) => paintCastPortrait(ctx, cfg)])),
  ...Object.fromEntries(Object.entries(CAST_MOODS).map(([id, cfg]) => [id, (ctx) => paintCastPortrait(ctx, cfg)])),
  vane: (ctx) => paintVane(ctx),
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
  const slug = String(speaker).split('.').pop().replace(/_named$/, '');
  if (mood && PAINTERS[`${slug}_${mood}`]) return `${slug}_${mood}`;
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
  ctx.drawImage(getPortrait(name, name.startsWith('cheryl') && tick % 230 > 223), Math.round(x), Math.round(y));
}
