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
  const cy = cfg.child ? 24 : 21;
  const faceW = cfg.round ? 12 : cfg.narrow ? 9 : 10;
  const jawH = cfg.child ? 11 : 13;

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
    const spread = Math.min(22, (cfg.child ? 7 : 9) + Math.round(Math.sqrt(y - 35) * 4.2));
    b(ink, cx - spread - 1, y, spread * 2 + 2);
    b(c1, cx - spread, y, spread * 2);
    b(c2, cx - spread, y, 4);
    b(c0, cx + Math.round(spread * 0.45), y, Math.round(spread * 0.55));
  }
  // Shirt collar / striped sweater / apron / bowtie (clipped cleanly to shoulders!)
  if (cfg.stripes) {
    for (let y = 37; y < 48; y += 3) {
      const spread = Math.min(21, (cfg.child ? 7 : 9) + Math.round(Math.sqrt(y - 35) * 4.2));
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
  if (cfg.tie) {
    b(ink, cx - 2, 39, 4, 9);
    b(cfg.tie, cx - 1, 40, 2, 8);
  }
  if (cfg.apronStraps) {
    b(ink, cx - 11, 36, 4, 12);
    b('#fffdf2', cx - 10, 36, 2, 12);
    b(ink, cx + 7, 36, 4, 12);
    b('#fffdf2', cx + 8, 36, 2, 12);
  }
  if (cfg.satchelStrap) {
    for (let i = 0; i < 12; i++) {
      b(ink, 10 + i, 36 + i, 5, 3);
      b('#74492e', 11 + i, 37 + i, 3, 2);
      b('#c8965c', 11 + i, 37 + i, 1, 1);
    }
  }
  if (cfg.loupeNeck) {
    b('#7a5828', cx - 3, 38, 1, 5);
    b('#7a5828', cx + 3, 38, 1, 5);
    disc(ctx, cx, 44, 3, 3, ink);
    disc(ctx, cx, 44, 2, 2, '#e8c568');
    b('#c4fbff', cx - 1, 43, 2, 1);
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

  // Rosy cheeks, freckles, flour smudge, soil smudge, sunburn nose, sweat!
  if (cfg.rosy) {
    b('#e88a78', cx - 7, cy + 4, 3, 2);
    b('#e88a78', cx + 4, cy + 4, 3, 2);
  }
  if (cfg.freckles) {
    for (const [fx, fy] of [[-6, 4], [-4, 5], [4, 4], [6, 5]]) b(sk[0], cx + fx, cy + fy);
  }
  if (cfg.flour) {
    b('#fffdf2', cx - 7, cy + 3, 3, 2);
    b('#f4e4c1', cx + 5, cy + 5, 2, 2);
  }
  if (cfg.soil) {
    b('#5e3a24', cx + 4, cy + 4, 3, 2);
    b('#74492e', cx + 5, cy + 4, 1, 1);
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
  } else if (cfg.brow === 'innocent') {
    b(h0, cx - 6, browY - 3, 4, 1);
    b(h0, cx - 7, browY - 2, 1, 1);
    b(h0, cx + 2, browY - 4, 4, 1);
    b(h0, cx + 6, browY - 3, 1, 1);
  } else if (cfg.brow === 'soft') {
    b(h0, cx - 6, browY - 2, 4, 1);
    b(h1, cx - 7, browY - 1, 2, 1);
    b(h0, cx + 2, browY - 2, 4, 1);
    b(h1, cx + 5, browY - 1, 2, 1);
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
    } else if (cfg.eyes === 'sideways') {
      // Eyes slid all the way sideways and slightly up, pointedly studying a lamppost.
      b(ink, ex, eyeY - 1, 5, 1);
      b('#fffaf0', ex, eyeY, 5, 3);
      b(eyeCol, ex + 3, eyeY, 2, 2);
      b(ink, ex + 4, eyeY, 1, 2);
      b('#fffaf0', ex + 3, eyeY);
      b(sk[1], ex, eyeY + 3, 5, 1);
    } else if (cfg.eyes === 'marvel') {
      // Wide-open, glittering wonder (for basketball-sized sourdough).
      b(ink, ex, eyeY - 2, 5, 1);
      b('#fffaf0', ex, eyeY - 1, 5, 5);
      b(eyeCol, ex + 1, eyeY, 3, 3);
      b(ink, ex + 2, eyeY + 1, 1, 2);
      b('#ffffff', ex + 1, eyeY, 1, 1);
      b('#ffffff', ex + 3, eyeY + 2, 1, 1);
    } else if (cfg.eyes === 'soft') {
      // Warm, nostalgic eyes with a gentle lower-lid smile crinkle.
      b(ink, ex + 1, eyeY - 1, 3, 1);
      b('#fffaf0', ex, eyeY, 5, 2);
      b(eyeCol, ex + 1, eyeY, 3, 2);
      b(ink, ex + 2, eyeY, 1, 2);
      b('#fffaf0', ex + 1, eyeY);
      b(sk[1], ex, eyeY + 2, 5, 1);
      b(sk[3], ex + 1, eyeY + 3, 3, 1);
    } else if (cfg.eyes === 'happy_squint') {
      // Joyful upturned ^ ^ beaming eyes!
      b(ink, ex + 1, eyeY - 1, 3, 1);
      b(ink, ex, eyeY, 2, 1);
      b(ink, ex + 3, eyeY, 2, 1);
      b(sk[3], ex + 1, eyeY + 1, 3, 1);
      b('#e88a78', ex, eyeY + 2, 5, 1);
    } else if (cfg.eyes === 'sparkle') {
      // Wide delighted eyes gleaming behind spectacles.
      b(ink, ex, eyeY - 1, 5, 1);
      b('#fffaf0', ex, eyeY, 5, 3);
      b('#3f7468', ex + 1, eyeY, 3, 3);
      b(ink, ex + 2, eyeY + 1, 1, 2);
      b('#ffffff', ex + 1, eyeY, 2, 1);
      b('#fffbe8', ex + 3, eyeY + 2, 1, 1);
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

  // Spectacles
  if (cfg.glasses) {
    for (const gx of [cx - 7, cx + 1]) {
      b('#b88a3e', gx, eyeY - 2, 7, 1);
      b('#b88a3e', gx, eyeY + 3, 7, 1);
      b('#b88a3e', gx, eyeY - 1, 1, 4);
      b('#b88a3e', gx + 6, eyeY - 1, 1, 4);
      b('#fffbe8', gx + 1, eyeY - 1, 1, 1);
    }
    b('#b88a3e', cx, eyeY, 1, 1);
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
  } else if (cfg.mouth === 'big_grin') {
    // Huge triumphant open grin!
    b(ink, cx - 5, mouthY - 1, 10, 5);
    b('#fffdf2', cx - 4, mouthY, 8, 1);
    b('#c8443e', cx - 4, mouthY + 1, 8, 2);
    b('#f08278', cx - 2, mouthY + 2, 4, 1);
    b(ink, cx - 6, mouthY - 1, 1, 2);
    b(ink, cx + 5, mouthY - 1, 1, 2);
  } else if (cfg.mouth === 'big_smile') {
    // Warm radiant open smile (Vera delighted by the fog).
    b(ink, cx - 4, mouthY - 1, 8, 4);
    b('#fffdf2', cx - 3, mouthY, 6, 1);
    b('#b8443c', cx - 3, mouthY + 1, 6, 1);
    b(ink, cx - 5, mouthY - 1, 1, 1);
    b(ink, cx + 4, mouthY - 1, 1, 1);
  } else if (cfg.mouth === 'warm_smile') {
    // Gentle fond smile peeking through a beard.
    b(ink, cx - 3, mouthY + 1, 6, 1);
    b('#fffdf2', cx - 2, mouthY, 4, 1);
    b(ink, cx - 4, mouthY, 1, 1);
    b(ink, cx + 3, mouthY, 1, 1);
  } else if (cfg.mouth === 'happy_smile') {
    // Warm, open relieved grin with upturned corners.
    b(ink, cx - 4, mouthY, 8, 3);
    b('#fffdf2', cx - 3, mouthY + 1, 6, 1);
    b(ink, cx - 5, mouthY - 1, 1, 2);
    b(ink, cx + 4, mouthY - 1, 1, 2);
  } else if (cfg.mouth === 'awe') {
    // Open marveling O-mouth.
    b(ink, cx - 3, mouthY, 6, 5);
    b('#7a1f1b', cx - 2, mouthY + 1, 4, 3);
    b('#c8443e', cx - 1, mouthY + 3, 2, 1);
  } else if (cfg.mouth === 'oh') {
    // Alert startled small open mouth.
    b(ink, cx - 2, mouthY, 5, 4);
    b('#7a1f1b', cx - 1, mouthY + 1, 3, 2);
    b('#fffdf2', cx - 1, mouthY + 1, 3, 1);
  } else if (cfg.mouth === 'whistle') {
    // Tiny pursed innocent 'ahem' whistling mouth.
    b(ink, cx - 1, mouthY, 3, 3);
    b('#8e3f3a', cx, mouthY + 1, 1, 1);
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
  if (cfg.hat === 'toque') {
    disc(ctx, cx, 7, 13, 6, ink);
    disc(ctx, cx, 6, 12, 5, '#fffdf2');
    disc(ctx, cx + 2, 7, 10, 4, '#f4e4c1');
    b(ink, cx - 10, 10, 20, 4);
    b('#fffdf2', cx - 9, 11, 18, 2);
  } else if (cfg.hat === 'inspector_cap') {
    b(ink, cx - 12, 5, 24, 8);
    b('#6b5a45', cx - 11, 6, 22, 5);
    b('#9e8660', cx - 10, 6, 14, 3);
    b('#e8c568', cx - 2, 7, 4, 3);
    b(ink, cx - 13, 12, 26, 3);
    b('#3a3228', cx - 12, 13, 24, 1);
  } else if (cfg.hat === 'postal_cap') {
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
  } else if (cfg.hat === 'sunhat_botanist') {
    b(ink, 3, 9, 42, 5);
    b('#dfc394', 4, 10, 40, 3);
    b('#f4e4c1', 5, 10, 26, 1);
    b(ink, 12, 4, 24, 6);
    b('#c8a870', 13, 5, 22, 4);
    b('#3f6338', 12, 8, 24, 2);
    b('#6f9954', 30, 5, 5, 4);
    b('#a9c46c', 31, 4, 3, 2);
  } else if (cfg.hat === 'loupe_forehead') {
    b(ink, cx - 11, 11, 22, 5);
    b('#7a5828', cx - 10, 12, 20, 3);
    disc(ctx, cx - 4, 12, 4, 4, ink);
    disc(ctx, cx - 4, 12, 3, 3, '#e8c568');
    disc(ctx, cx - 4, 12, 2, 2, '#9bd9d2');
    b('#ffffff', cx - 5, 11, 1, 1);
  } else if (cfg.hat === 'loupe_flipped_up') {
    // Same leather band, with the brass loupe/visor flipped UP onto his crown so his brows and eyes open!
    b(ink, cx - 11, 11, 22, 4);
    b('#7a5828', cx - 10, 12, 20, 2);
    // Brass hinge & flipped-up visor lens perched above the strap
    b(ink, cx - 8, 5, 10, 7);
    b('#b88a3e', cx - 7, 6, 8, 5);
    b('#e8c568', cx - 7, 6, 8, 2);
    b('#9bd9d2', cx - 6, 8, 5, 2);
    b('#ffffff', cx - 6, 8, 2, 1);
    b('#4d3518', cx - 5, 11, 4, 2);
  } else if (cfg.hat === 'knit_cap') {
    disc(ctx, cx, 11, 13, 8, ink);
    disc(ctx, cx, 11, 12, 7, '#c94e38');
    disc(ctx, cx - 2, 9, 9, 5, '#e67e56');
    b(ink, cx - 13, 13, 26, 4);
    b('#f4e4c1', cx - 12, 14, 24, 2);
    b('#a84228', cx - 10, 14, 4, 2);
    b('#a84228', cx - 2, 14, 4, 2);
    b('#a84228', cx + 6, 14, 4, 2);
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
  } else if (cfg.prop === 'clipboard') {
    b(ink, 35, 31, 12, 17);
    b('#b88a3e', 36, 32, 10, 15);
    b('#fffdf2', 37, 35, 8, 11);
    b('#7a5828', 39, 32, 4, 2);
  } else if (cfg.prop === 'antenna') {
    b(ink, 37, 6, 3, 32);
    b('#d98a55', 38, 7, 1, 30);
    disc(ctx, 38, 6, 3, 3, '#4ed8e6');
    b('#ffffff', 37, 5, 2, 2);
  } else if (cfg.prop === 'antenna_glow') {
    b(ink, 37, 6, 3, 32);
    b('#d98a55', 38, 7, 1, 30);
    // Active signal spark around the coil tip!
    b('#ffe082', 33, 6, 2, 1);
    b('#ffe082', 42, 6, 2, 1);
    b('#ffe082', 38, 1, 1, 2);
    b('#ffe082', 38, 10, 1, 2);
    disc(ctx, 38, 6, 4, 4, '#4ed8e6');
    disc(ctx, 38, 6, 2, 2, '#c4fbff');
    b('#ffffff', 37, 5, 2, 2);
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

const CAST_CONFIGS = {
  tommaso: {
    bg: ['#6b4228', '#9c633a', '#c98a52'],
    hair: ['#36221c', '#58382e', '#7c5244'],
    coat: ['#d8cbb4', '#f4e4c1', '#fffdf2'],
    apronStraps: true, round: true, rosy: true, flour: true,
    mustache: 'handlebar', mouth: 'grin', hat: 'toque',
  },
  bellini: {
    bg: ['#3c3448', '#5c5268', '#82768c'],
    hair: ['#1f1a24', '#383042', '#564c64'],
    coat: ['#785d3c', '#a88658', '#d4b282'],
    tie: '#7a1f1b', narrow: true, brow: 'severe', mouth: 'frown',
    hat: 'inspector_cap', prop: 'clipboard',
  },
  vera: {
    bg: ['#224634', '#366b4c', '#589468'],
    hair: ['#7a7478', '#b0aaa8', '#e6e0da'],
    coat: ['#2b4629', '#3f6338', '#6f9954'],
    backHair: true, bun: true, glasses: true, soil: true,
    mouth: 'smirk', hat: 'sunhat_botanist', loupeNeck: true,
  },
  aldo: {
    bg: ['#4a3222', '#704e36', '#9a6e4c'],
    hair: ['#8c8686', '#c4beba', '#f0ece8'],
    coat: ['#4a2f22', '#74492e', '#9f6c40'],
    glasses: true, beard: true, brow: 'worried', mouth: 'smirk',
    hat: 'loupe_forehead',
  },
  nina: {
    bg: ['#244c68', '#3a7294', '#5ca0be'],
    hair: ['#3b241c', '#663e2e', '#945e44'],
    coat: ['#183d56', '#286f82', '#4ea8a8'],
    shirt: ['#dfc394', '#f4e4c1'], stripes: true, child: true,
    backHair: true, rosy: true, freckles: true, mouth: 'grin',
    hat: 'knit_cap', prop: 'antenna',
  },
  widow: {
    bg: ['#5c4232', '#8c6648', '#bc9264'],
    hair: ['#6e6870', '#a6a0a8', '#dcd6dc'],
    coat: ['#241c2c', '#3c2e48', '#5a466b'],
    backHair: true, brow: 'severe', mouth: 'smirk', hat: 'sunhat_pigeons',
  },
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
  bellini_lamppost: {
    ...CAST_CONFIGS.bellini,
    eyes: 'sideways', brow: 'innocent', mouth: 'whistle',
  },
  tommaso_loaves: {
    ...CAST_CONFIGS.tommaso,
    eyes: 'marvel', brow: 'raised', mouth: 'awe',
  },
  aldo_stamp: {
    ...CAST_CONFIGS.aldo,
    eyes: 'soft', brow: 'soft', mouth: 'warm_smile',
    hat: 'loupe_flipped_up',
  },
  nina_grin: {
    ...CAST_CONFIGS.nina,
    eyes: 'happy_squint', brow: 'raised', mouth: 'big_grin',
    prop: 'antenna_glow',
  },
  vera_fog: {
    ...CAST_CONFIGS.vera,
    eyes: 'sparkle', brow: 'raised', mouth: 'big_smile', rosy: true,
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

const PAINTERS = {
  cheryl: (ctx, blink) => paintCheryl(ctx, 'amused', blink),
  cheryl_neutral: (ctx, blink) => paintCheryl(ctx, 'neutral', blink),
  cheryl_startled: (ctx, blink) => paintCheryl(ctx, 'startled', blink),
  margo: (ctx) => paintMargo(ctx),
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
