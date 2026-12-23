// Tileset atlas and room baking.
//
// Every tile is drawn once per palette into an atlas, and a room's still layers
// are assembled once from that atlas into room-sized canvases. Per frame the
// renderer only copies: one ground image, the visible animated cells, one overhead image.
import { createSurface } from './surface.js';
import { PALETTES } from './palette.js';

export const TILE = 16;

// --- Shared drawing helpers --------------------------------------------------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** 4x4 ordered dither threshold, 0..1. */
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** Deterministic hash of up to three integers, 0..1. */
export function hash(a, b = 0, c = 0) {
  let n = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

/** A rectangle brush whose origin is (ox, oy). */
export const brush = (ctx, ox = 0, oy = 0) => (color, x, y, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(ox + x), Math.round(oy + y), Math.round(w), Math.round(h));
};

/** Draw rows of characters, one per pixel. Characters missing from `key` stay clear. */
export function stamp(ctx, rows, key, ox, oy, flip = false) {
  const bx = Math.round(ox);
  const by = Math.round(oy);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = key[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(bx + (flip ? row.length - 1 - x : x), by + y, 1, 1);
    }
  });
}

/** Filled ellipse from horizontal runs. `color` may be a function of (x, y) offsets. */
export function disc(ctx, cx, cy, rx, ry, color) {
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const irx = Math.round(rx);
  const iry = Math.round(ry);
  for (let y = -iry; y < iry; y++) {
    const half = Math.round(irx * Math.sqrt(Math.max(0, 1 - ((y + 0.5) / iry) ** 2)));
    if (half < 1) continue;
    if (typeof color === 'string') {
      ctx.fillStyle = color;
      ctx.fillRect(icx - half, icy + y, half * 2, 1);
    } else {
      for (let x = -half; x < half; x++) {
        const c = color(x, y);
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(icx + x, icy + y, 1, 1);
      }
    }
  }
}

const LEAF = ['.hh..', 'hmmh.', '.mmms', '..ms.'];
const LEAF_B = ['..hh', '.hmm', 'hmms', '.ss.'];

/** A leafy mass: dark silhouette, then lit leaves biased to the upper left. */
export function foliage(ctx, x, y, w, h, P, seed = 1, outline = P.ink) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  const cx = ix + (iw >> 1);
  const cy = iy + (ih >> 1);
  const inside = (px, py) => {
    const wob = 0.8 + 0.34 * hash((px / 3) | 0, (py / 3) | 0, seed);
    return ((px - cx + 0.5) / (iw / 2)) ** 2 + ((py - cy + 0.5) / (ih / 2)) ** 2 < wob;
  };
  for (let py = iy - 1; py <= iy + ih; py++) {
    for (let px = ix - 1; px <= ix + iw; px++) {
      if (inside(px, py)) {
        ctx.fillStyle = P.leaf[0];
        ctx.fillRect(px, py, 1, 1);
      } else if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py - 1) || inside(px, py + 1)) {
        ctx.fillStyle = outline;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
  const n = Math.round((iw * ih) / 13);
  for (let i = 0; i < n; i++) {
    const lx = ix + Math.floor(hash(i, seed, 1) * iw) - 2;
    const ly = iy + Math.floor(hash(i, seed, 2) * ih) - 2;
    if (!inside(lx + 1, ly + 1) || !inside(lx + 3, ly + 2)) continue;
    const light = (lx - cx) / iw + ((ly - cy) / ih) * 1.5;
    const k = light < -0.25 ? 1 : 0;
    stamp(ctx, i % 2 ? LEAF : LEAF_B, { h: P.leaf[2 + k], m: P.leaf[1 + k], s: P.leaf[k ? 1 : 0] }, lx, ly, i % 3 === 0);
  }
}

// --- Tile painters -----------------------------------------------------------
// Macro tiles are 64x64 so a pattern takes four tiles to repeat.
const MACRO = 64;

/** Courses of irregular limestone. Contrast stays low so actors read on top. */
function paintPaving(ctx, P) {
  const b = brush(ctx);
  const [joint, shade, base, light] = P.paving;
  b(joint, 0, 0, MACRO, MACRO);
  let y = 0;
  [9, 7, 8, 9, 7, 8, 9, 7].forEach((h, course) => {
    const start = Math.floor(hash(course, 5) * 12);
    let x = start;
    while (x < start + MACRO) {
      let w = 9 + Math.floor(hash(x, course, 9) * 9);
      if (start + MACRO - (x + w) < 8) w = start + MACRO - x;
      const tone = hash(x, course, 3);
      const face = tone < 0.17 ? shade : base;
      for (const wrap of [0, -MACRO]) {
        const sx = x + wrap;
        b(face, sx, y, w - 1, h - 1);
        b(light, sx + 1, y, w - 3, 1);
        b(light, sx, y + 1, 1, h - 4);
        if (tone > 0.8) b(light, sx + 1, y + 1, w - 4, h - 4);
        b(shade, sx + 1, y + h - 2, w - 2, 1);
        b(shade, sx + w - 2, y + 2, 1, h - 3);
        b(joint, sx, y, 1, 1);
        b(joint, sx + w - 2, y + h - 2, 1, 1);
        if (hash(x, course, 21) > 0.55) {
          const px = sx + 2 + Math.floor(hash(x, course, 22) * (w - 6));
          b(shade, px, y + 3, 2, 1);
          b(light, px + 1, y + 4, 1, 1);
        }
      }
      x += w;
    }
    y += h;
  });
}

/** Neatly cut slabs, alternating slate and honey stone. */
function paintPorch(ctx, P) {
  const b = brush(ctx);
  const slabs = [
    [0, 0, 32, 16, 0], [32, 0, 16, 16, 1], [48, 0, 16, 32, 0],
    [0, 16, 16, 16, 1], [16, 16, 32, 16, 0],
    [0, 32, 16, 32, 0], [16, 32, 32, 16, 1], [48, 32, 16, 16, 0],
    [16, 48, 16, 16, 0], [32, 48, 32, 16, 0],
  ];
  b(P.slate[0], 0, 0, MACRO, MACRO);
  slabs.forEach(([x, y, w, h, honey], i) => {
    const face = honey ? P.paving[1] : P.slate[2];
    const lit = honey ? P.paving[3] : P.slate[3];
    const dim = honey ? P.paving[0] : P.slate[1];
    b(face, x, y, w - 1, h - 1);
    b(lit, x, y, w - 1, 1);
    b(lit, x, y, 1, h - 1);
    b(dim, x + 1, y + h - 2, w - 2, 1);
    b(dim, x + w - 2, y + 1, 1, h - 2);
    for (let k = 0; k < (w * h) / 60; k++) {
      const px = x + 3 + Math.floor(hash(i, k, 31) * (w - 8));
      const py = y + 3 + Math.floor(hash(i, k, 32) * (h - 7));
      b(k & 1 ? lit : dim, px, py, 1 + (k & 1), 1);
    }
  });
}

/** Basket-weave terracotta pavers in a sandy bed. */
function paintGarden(ctx, P) {
  const b = brush(ctx);
  const joint = P.paving[0];
  const tones = P.name === 'surface'
    ? [['#c98a5c', '#dba274', '#ab6c44'], ['#c07f53', '#d3986a', '#a2633e'], ['#cf9566', '#e2ad80', '#b07449']]
    : [[P.paving[1], P.paving[2], P.paving[0]], [P.roof[2], P.paving[2], P.roof[1]], [P.paving[2], P.paving[3], P.paving[1]]];
  b(joint, 0, 0, MACRO, MACRO);
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      for (let k = 0; k < 2; k++) {
        const [face, lit, dim] = tones[Math.floor(hash(gx, gy, k + 40) * 3)];
        const flat = (gx + gy) & 1;
        const x = gx * 8 + (flat ? 0 : k * 4);
        const y = gy * 8 + (flat ? k * 4 : 0);
        const w = flat ? 7 : 3;
        const h = flat ? 3 : 7;
        b(face, x, y, w, h);
        b(lit, x, y, w, 1);
        b(dim, x + w - 1, y + h - 1, 1, 1);
        if (hash(gx, gy, k + 50) > 0.8) b(P.leaf[2], x + w, y + (h >> 1), 1, 2);
      }
    }
  }
}

/** Bay water, one of four frames. Swell lines drift and break into glints. */
function paintWater(ctx, P, frame) {
  const b = brush(ctx);
  const [deep, mid, lit, foam] = P.sea;
  b(mid, 0, 0, MACRO, MACRO);
  for (let y = 0; y < MACRO; y++) {
    const swell = Math.sin(((y + frame * 2) / MACRO) * Math.PI * 16);
    for (let x = 0; x < MACRO; x++) {
      const v = swell + 0.7 * Math.sin((x / MACRO) * Math.PI * 6 + Math.floor(y / 4) * 2.1);
      if (v < -1.35 + dither(x, y) * 0.3) b(deep, x, y);
      else if (v > 1.5 - dither(x, y) * 0.2) b(lit, x, y);
    }
  }
  for (let i = 0; i < 26; i++) {
    const phase = (Math.floor(hash(i, 61) * 4) + frame) % 4;
    if (phase === 3) continue;
    const x = Math.floor(hash(i, 62) * (MACRO - 6));
    const y = Math.floor(hash(i, 63) * MACRO);
    const w = [2, 5, 3][phase];
    b(phase === 1 ? foam : lit, x + (phase === 1 ? 0 : 1), y, w, 1);
    if (phase === 1 && i % 3 === 0) b('#fffbe8', x + 2, y, 2, 1);
  }
}

/** Bigger, darker, damp harbor quay slabs with mooring rings. */
function paintQuay(ctx, P) {
  const b = brush(ctx);
  const [d0, d1, d2, d3] = P.slate;
  b(P.ink, 0, 0, MACRO, MACRO);
  for (let row = 0; row < 4; row++) {
    const y = row * 16;
    const off = (row & 1) * 16;
    for (let col = -1; col < 3; col++) {
      const x = col * 32 + off;
      const tone = hash(col + 10, row, 141);
      const face = tone < 0.28 ? d1 : d2;
      b(face, x + 1, y + 1, 30, 14);
      b(d3, x + 1, y + 1, 29, 1);
      b(d3, x + 1, y + 1, 1, 13);
      b(d0, x + 2, y + 14, 29, 1);
      b(d0, x + 30, y + 2, 1, 13);
      // Damp coastal speckle
      for (let i = 0; i < 6; i++) {
        const px = x + 3 + Math.floor(hash(col + 10, row, 150 + i) * 24);
        const py = y + 3 + Math.floor(hash(col + 10, row, 160 + i) * 9);
        b(i % 2 ? d1 : d3, px, py, 2, 1);
      }
    }
  }
  // Recessed iron mooring ring in one slab.
  b(P.ink, 21, 5, 6, 6);
  b(P.iron[2], 22, 6, 4, 4);
  b(P.slate[0], 23, 7, 2, 2);
  b(P.iron[3], 22, 6, 2, 1);
}

/** Glazed Mediterranean ceramic tiles (conservatory & archive courtyard). */
function paintCourtyard(ctx, P) {
  const b = brush(ctx);
  const cream = P.stucco[3];
  const warm = P.stucco[2];
  const grout = P.paving[0];
  const glaze = P.sea[2];
  const glazeLit = P.sea[3];
  b(grout, 0, 0, MACRO, MACRO);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const x = tx * 16;
      const y = ty * 16;
      b(warm, x + 1, y + 1, 14, 14);
      b(cream, x + 1, y + 1, 13, 1);
      b(cream, x + 1, y + 1, 1, 13);
      b(P.stucco[1], x + 2, y + 14, 13, 1);
      b(P.stucco[1], x + 14, y + 2, 1, 13);
      // Glazed diamond medallion in every tile
      b(P.sea[1], x + 6, y + 4, 4, 8);
      b(P.sea[1], x + 4, y + 6, 8, 4);
      b(glaze, x + 7, y + 5, 2, 6);
      b(glaze, x + 5, y + 7, 6, 2);
      b(glazeLit, x + 7, y + 7, 2, 2);
      // Corner terracotta dots
      if ((tx + ty) % 2 === 0) {
        b(P.roof[2], x + 2, y + 2, 2, 2);
        b(P.roof[2], x + 12, y + 12, 2, 2);
      }
    }
  }
}

/** Harbor timber pier planks, weathered by salt air. */
function paintPier(ctx, P) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  b(P.ink, 0, 0, MACRO, MACRO);
  for (let py = 0; py < MACRO; py += 4) {
    const plank = py >> 2;
    const tone = hash(plank, 211);
    const face = tone < 0.25 ? w1 : w2;
    b(face, 0, py, MACRO, 3);
    b(tone > 0.65 ? w3 : w2, 0, py, MACRO, 1);
    b(w0, 0, py + 3, MACRO, 1);
    const seam = 8 + Math.floor(hash(plank, 212) * 44);
    b(P.ink, seam, py, 1, 3);
    b(P.iron[1], seam - 2, py + 1, 1, 1);
    b(P.iron[1], seam + 2, py + 1, 1, 1);
    // Occasional sunlit wood grain
    const gx = Math.floor(hash(plank, 213) * 48);
    b(w3, gx, py + 1, 6, 1);
  }
}

/** Wooden footbridge deck over the cistern outfall. */
function paintBridge(ctx, P) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  b(P.ink, 0, 0, 16, 16);
  for (let py = 0; py < 16; py += 4) {
    b(w2, 0, py, 16, 3);
    b(w3, 0, py, 16, 1);
    b(w1, 0, py + 2, 16, 1);
    b(w0, 0, py + 3, 16, 1);
    b(P.iron[1], 2, py + 1, 1, 1);
    b(P.iron[1], 13, py + 1, 1, 1);
  }
}

/** Fast narrow cistern outfall water in a carved stone channel. */
function paintOutfall(ctx, P, frame) {
  const b = brush(ctx);
  const [d, m, l, f] = P.sea;
  b(d, 0, 0, 16, 16);
  b(m, 0, 2, 16, 12);
  // Stone channel lips top and bottom
  b(P.stone[0], 0, 0, 16, 2);
  b(P.stone[2], 0, 0, 16, 1);
  b(P.stone[0], 0, 14, 16, 2);
  b(P.stone[1], 0, 15, 16, 1);
  // Streaming whitewater streaks moving west-to-east
  const shift = frame * 4;
  for (let i = 0; i < 6; i++) {
    const sx = (i * 5 + shift) % 16;
    const sy = 3 + ((i * 3) % 9);
    b(i % 2 ? f : l, sx, sy, 4, 1);
    if (i % 3 === 0) b('#fffbe8', (sx + 1) % 16, sy, 2, 1);
  }
}

/** Single-tile fallback for mosaic plaza. */
function paintMosaicTile(ctx, P) {
  const b = brush(ctx);
  b(P.sea[0], 0, 0, 16, 16);
  b(P.sea[1], 1, 1, 14, 14);
  b(P.sea[2], 2, 2, 12, 12);
  b(P.brass[2], 5, 5, 6, 6);
  b(P.brass[3], 6, 6, 4, 4);
  b(P.sea[3], 7, 7, 2, 2);
}

/** Wet olive-brown harbor silt with ripple marks & kelp (M3 ready). */
function paintSilt(ctx, P) {
  const b = brush(ctx);
  const [kelp, dark, mid, lit] = P.silt;
  b(mid, 0, 0, MACRO, MACRO);
  for (let y = 0; y < MACRO; y += 2) {
    for (let x = 0; x < MACRO; x += 2) {
      const wave = Math.sin(x * 0.22 + Math.sin(y * 0.18) * 1.6);
      if (wave > 0.55) b(lit, x, y, 2, 1);
      else if (wave < -0.55) b(dark, x, y, 2, 2);
    }
  }
  for (let i = 0; i < 10; i++) {
    const kx = Math.floor(hash(i, 301) * 56);
    const ky = Math.floor(hash(i, 302) * 56);
    b(kelp, kx, ky, 5, 2);
    b(kelp, kx + 3, ky + 1, 4, 2);
  }
}

/** Barnacle-crusted coastal boulder on silt (M3 ready). */
function paintBarnacleRock(ctx, P) {
  const b = brush(ctx);
  b(P.silt[2], 0, 0, 16, 16);
  disc(ctx, 8, 9, 7, 6, P.ink);
  disc(ctx, 8, 8, 6, 5, P.slate[1]);
  disc(ctx, 7, 7, 4, 3, P.slate[2]);
  for (const [x, y] of [[5, 6], [9, 5], [11, 9], [6, 10]]) {
    b(P.stone[3], x, y, 2, 2);
    b(P.slate[0], x + 1, y + 1, 1, 1);
  }
}

/** Pier piling down into exposed silt (M3 ready). */
function paintPierPiling(ctx, P) {
  const b = brush(ctx);
  b(P.silt[1], 0, 0, 16, 16);
  b(P.ink, 3, 0, 10, 15);
  b(P.wood[1], 4, 0, 8, 14);
  b(P.wood[2], 5, 0, 3, 14);
  b(P.wood[0], 10, 0, 2, 14);
  b(P.silt[0], 4, 10, 8, 4);
  b(P.stone[3], 5, 11, 2, 1);
  b(P.stone[3], 9, 12, 2, 1);
}

// --- Selenostat underground tile painters ------------------------------------

/** Razor-cut dark basalt slate slabs (32x16 / 16x16 coursed precision masonry). */
function paintBasaltFloor(ctx, P) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.basalt;
  b('#111724', 0, 0, MACRO, MACRO);
  for (let r = 0; r < 4; r++) {
    const y = r * 16;
    const off = (r & 1) * 16;
    for (let c = -1; c < 3; c++) {
      const x = c * 32 + off;
      const tone = hash(c + 5, r, 411);
      const face = tone < 0.3 ? '#151c2b' : b1;
      b(face, x + 1, y + 1, 30, 14);
      b('#222d42', x + 1, y + 1, 29, 1);
      b('#222d42', x + 1, y + 1, 1, 13);
      b(b0, x + 2, y + 14, 29, 1);
      b(b0, x + 30, y + 2, 1, 13);
      // Subtle recessed corner rivet
      b(b2, x + 3, y + 3, 1, 1);
      if (tone > 0.72) b('#222d42', x + 10, y + 7, 5, 1);
    }
  }
  void b3;
}

/** Vaulted basalt wall front with iron pilasters and precision brass trim. */
function paintBasaltWallFront(ctx, P, variant) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.basalt;
  b(P.ink, 0, 0, 16, 1);
  b(b3, 0, 1, 16, 3);
  b(b2, 0, 4, 16, 2);
  b(P.brass[2], 0, 6, 16, 1); // precision brass cornice strip
  b(P.brass[3], 0, 6, 10, 1);
  b(b0, 0, 7, 16, 1);
  b(b1, 0, 8, 16, 11);
  // Vaulted recessed panel
  b(b0, 2, 9, 12, 8);
  b(b2, 3, 10, 10, 6);
  b(b1, 4, 11, 8, 5);
  // Vertical riveted pilaster at edges
  b(b3, 0, 8, 2, 11);
  b(b2, 14, 8, 2, 11);
  b(P.brass[3], 0, 10, 1, 1);
  b(P.brass[3], 0, 16, 1, 1);
  if (variant === 1) {
    // Glowing cyan inspection slit
    b(P.lunar[1], 6, 12, 4, 2);
    b(P.lunar[2], 7, 12, 2, 1);
  } else if (variant === 2) {
    // Brass conduit collar
    b(P.brass[1], 6, 11, 4, 4);
    b(P.brass[3], 7, 12, 2, 1);
  }
  b(b0, 0, 19, 16, 1);
  b(P.shadow, 0, 20, 16, 3);
}

/** Basalt wall cap / upper masonry. */
function paintBasaltWallTop(ctx, P, variant) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.basalt;
  b(b0, 0, 0, 16, 16);
  b(b1, 1, 1, 14, 14);
  b(b2, 1, 1, 14, 2);
  b(b2, 1, 1, 2, 14);
  if (variant % 2 === 0) {
    b(b3, 3, 3, 1, 1);
    b(b3, 12, 3, 1, 1);
    b(b3, 3, 12, 1, 1);
    b(b3, 12, 12, 1, 1);
  }
}

/** Industrial steel floor grating over glowing optical lunar cyan. */
function paintIronGrating(ctx, P, frame) {
  const b = brush(ctx);
  const [l0, l1, l2, l3] = P.lunar;
  const glow = frame === 1 ? l2 : frame === 2 ? l3 : l1;
  b(l0, 0, 0, 16, 16);
  // Subtle pulsing cyan beam beneath grating
  b(l1, 2, 2, 12, 12);
  b(glow, 4, 4, 8, 8);
  if (frame === 2) b('#e8ffff', 6, 6, 4, 4);
  // Heavy riveted steel mesh over the glow
  for (let x = 0; x < 16; x += 4) {
    b(P.basalt[0], x, 0, 2, 16);
    b(P.basalt[2], x, 0, 1, 16);
  }
  for (let y = 0; y < 16; y += 4) {
    b(P.basalt[0], 0, y, 16, 2);
    b(P.basalt[3], 0, y, 16, 1);
  }
  // Corner bolt highlights
  b(P.brass[2], 0, 0, 1, 1);
  b(P.brass[2], 12, 0, 1, 1);
  b(P.brass[2], 0, 12, 1, 1);
}

/** Elevated riveted steel & brass-trimmed mezzanine catwalk deck. */
function paintMezzanine(ctx, P) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.basalt;
  b(b0, 0, 0, MACRO, MACRO);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * 16;
      const y = r * 16;
      b(b2, x + 1, y + 1, 14, 14);
      b(b3, x + 1, y + 1, 13, 1);
      b(b3, x + 1, y + 1, 1, 13);
      b(b1, x + 2, y + 14, 13, 1);
      // Diamond plate tread dots
      for (let py = 4; py < 13; py += 4) {
        for (let px = 4; px < 13; px += 4) {
          b(b3, x + px, y + py, 2, 1);
          b(b1, x + px + 1, y + py + 1, 1, 1);
        }
      }
      // Brass corner rivets
      b(P.brass[2], x + 2, y + 2, 1, 1);
      b(P.brass[2], x + 13, y + 13, 1, 1);
    }
  }
}

/** Heavy riveted iron & brass industrial catwalk railing. */
function paintCatwalkRail(ctx, P, vertical) {
  const b = brush(ctx);
  b(P.basalt[0], 0, 0, 16, 16);
  if (vertical) {
    b(P.ink, 5, 0, 6, 16);
    b(P.basalt[2], 6, 0, 4, 16);
    b(P.brass[2], 7, 0, 2, 16);
    b(P.brass[3], 7, 0, 1, 16);
    for (const y of [2, 10]) {
      b(P.ink, 4, y, 8, 3);
      b(P.basalt[3], 5, y + 1, 6, 1);
    }
  } else {
    b(P.basalt[1], 0, 0, 16, 16);
    b(P.ink, 0, 2, 16, 5);
    b(P.brass[3], 0, 3, 16, 1);
    b(P.brass[2], 0, 4, 16, 2);
    b(P.ink, 0, 10, 16, 3);
    b(P.basalt[3], 0, 11, 16, 1);
    for (const x of [2, 12]) {
      b(P.ink, x, 2, 3, 13);
      b(P.basalt[3], x + 1, 3, 1, 11);
    }
  }
}

/** Ladder well gap in mezzanine rail with dark iron rungs. */
function paintLadderWell(ctx, P) {
  const b = brush(ctx);
  b(P.basalt[0], 0, 0, 16, 16);
  b(P.basalt[1], 2, 0, 12, 16);
  // Side brass caution lips
  b(P.brass[2], 0, 0, 2, 16);
  b(P.brass[2], 14, 0, 2, 16);
  // Recessed iron rungs
  for (let y = 2; y < 16; y += 4) {
    b(P.ink, 3, y, 10, 3);
    b(P.basalt[3], 4, y, 8, 1);
    b(P.brass[2], 4, y + 1, 8, 1);
  }
}

/** Heavy bronze recessed bulkhead doorway. */
function paintDoorDark(ctx, P) {
  const b = brush(ctx);
  b('#05070c', 0, 0, 16, 16);
  b(P.brass[0], 0, 0, 16, 3);
  b(P.brass[2], 0, 1, 16, 1);
  b(P.brass[1], 0, 0, 2, 16);
  b(P.brass[1], 14, 0, 2, 16);
  b(P.lunar[0], 4, 4, 8, 10);
  b('#07090f', 5, 5, 6, 9);
}

/** Open deep abyssal shaft with distant optical cyan depth beacons. */
function paintDeepShaft(ctx, P, frame) {
  const b = brush(ctx);
  b('#05070c', 0, 0, 16, 16);
  b('#090e18', 1, 1, 14, 14);
  // Faint subterranean abyssal cross-beams
  b('#0f1828', 0, 7, 16, 2);
  b('#0f1828', 7, 0, 2, 16);
  const c = frame === 1 ? P.lunar[2] : P.lunar[1];
  b(P.lunar[0], 6, 6, 4, 4);
  b(c, 7, 7, 2, 2);
}

/** Recessed bronze baffle rail track with mounting bolts. */
function paintBaffleTrack(ctx, P) {
  const b = brush(ctx);
  b(P.basalt[1], 0, 0, 16, 16);
  b(P.ink, 0, 3, 16, 10);
  b('#0a0e16', 0, 5, 16, 6);
  // Twin polished brass rails
  b(P.brass[1], 0, 4, 16, 2);
  b(P.brass[3], 0, 4, 16, 1);
  b(P.brass[1], 0, 10, 16, 2);
  b(P.brass[3], 0, 10, 16, 1);
  // Cross ties & notch tick
  for (const x of [3, 11]) {
    b(P.basalt[2], x, 6, 2, 4);
    b(P.brass[2], x, 7, 2, 2);
  }
}

const WALL_H = 23; // cap, face, and the face's cast shadow
/** Wall seen from the front: sunny coping above a rendered stone face. */
function paintWallFront(ctx, x, P, variant) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, 0, 0, 16, 1);
  b(s3, 0, 1, 16, 4);
  b(s2, 0, 5, 16, 1);
  b(s1, 0, 6, 16, 1);
  b(s2, (variant * 5 + 3) & 15, 1, 1, 4);
  b(s2, (variant * 7 + 9) & 15, 3, 2, 1);
  b(s0, 0, 7, 16, 1);
  b(s2, 0, 8, 16, 11);
  b(s1, 0, 8, 16, 1);
  const patches = [[2, 11, 6, 3], [9, 13, 6, 3], [0, 15, 4, 2], [5, 10, 7, 3]];
  const [px, py, pw, ph] = patches[variant];
  b(s1, px, py, pw, ph);
  b(s2, px + 1, py + 1, pw - 2, ph - 2);
  b(s3, px, py + ph, pw - 1, 1);
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? s3 : s1;
    b(c, Math.floor(hash(i, variant, 71) * 15), 9 + Math.floor(hash(i, variant, 72) * 8), 1 + (i & 1), 1);
  }
  b(s1, 0, 17, 16, 2);
  b(s0, 0, 19, 16, 1);
  b(P.shadow, 0, 20, 16, 3);
}

/** Wall running away from the viewer: only its coping shows. */
function paintWallSide(ctx, x, P, variant) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(s2, 0, 0, 16, 16);
  b(P.ink, 0, 0, 1, 16);
  b(s0, 1, 0, 1, 16);
  b(s1, 2, 0, 2, 16);
  b(s3, 4, 0, 9, 16);
  b(s1, 14, 0, 2, 16);
  const joint = [3, 11, 7, 14][variant];
  b(s1, 4, joint, 10, 1);
  b('#fffbe8', 5, joint + 1 > 15 ? 0 : joint + 1, 6, 1);
  for (let i = 0; i < 4; i++) {
    b(i & 1 ? s2 : '#fbf0d2', 5 + Math.floor(hash(i, variant, 81) * 8), Math.floor(hash(i, variant, 82) * 15), 2, 1);
  }
}

/** Low sea parapet, 9 px wide. The bay shows to its left (west). */
function paintParapet(ctx, x, P) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(P.sea[0], 0, 0, 2, MACRO);
  b(P.ink, 2, 0, 1, MACRO);
  b(s1, 3, 0, 1, MACRO);
  b(s3, 4, 0, 5, MACRO);
  b(s2, 9, 0, 1, MACRO);
  b(s1, 10, 0, 1, MACRO);
  b(s0, 11, 0, 1, MACRO);
  b(P.shadow, 12, 0, 3, MACRO);
  for (let y = 5; y < MACRO; y += 13) {
    b(s1, 3, y, 7, 1);
    b('#fffbe8', 4, y + 1, 4, 1);
    b(s2, 5 + (y % 3), y + 6, 2, 1);
  }
}

/** Mirror sea parapet: bay to its right (east). */
function paintParapetEast(ctx, x, P) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(P.shadow, 1, 0, 3, MACRO);
  b(s0, 4, 0, 1, MACRO);
  b(s1, 5, 0, 1, MACRO);
  b(s2, 6, 0, 1, MACRO);
  b(s3, 7, 0, 5, MACRO);
  b(s1, 12, 0, 1, MACRO);
  b(P.ink, 13, 0, 1, MACRO);
  b(P.sea[0], 14, 0, 2, MACRO);
  for (let y = 5; y < MACRO; y += 13) {
    b(s1, 6, y, 7, 1);
    b('#fffbe8', 8, y + 1, 4, 1);
    b(s2, 8 + (y % 3), y + 6, 2, 1);
  }
}

/** Two broad treads per tile descending south. `edge` is 'l', 'm' or 'r'. */
function paintSteps(ctx, x, P, edge) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  for (const y of [0, 8]) {
    b(s3, 0, y, 16, 2);
    b(s2, 0, y + 2, 16, 3);
    b(s1, 0, y + 5, 16, 2);
    b(s0, 0, y + 7, 16, 1);
    b(s2, (y ? 4 : 10), y, 2, 1);
    b(s3, (y ? 9 : 3), y + 3, 3, 1);
  }
  if (edge !== 'm') {
    const l = edge === 'l';
    const e = l ? 0 : 12;
    b(s2, e, 0, 4, 16);
    b(s3, e + (l ? 1 : 0), 0, 2, 16);
    b(P.ink, l ? 0 : 15, 0, 1, 16);
    b(s0, l ? 4 : 11, 0, 1, 16);
    b(s1, e, 15, 4, 1);
  }
}

/** East-west stair treads rising eastward (e.g. Bell-Tower steps 81-82,12-13). */
function paintStepsEW(ctx, P, edge) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  for (const x of [0, 8]) {
    b(s0, x, 0, 1, 16);
    b(s1, x + 1, 0, 2, 16);
    b(s2, x + 3, 0, 3, 16);
    b(s3, x + 6, 0, 2, 16);
    b(s2, x + 4, x ? 9 : 3, 1, 3);
  }
  if (edge === 't') {
    b(P.ink, 0, 0, 16, 1);
    b(s3, 0, 1, 16, 2);
    b(s0, 0, 3, 16, 1);
  } else if (edge === 'b') {
    b(s0, 0, 12, 16, 1);
    b(s2, 0, 13, 16, 2);
    b(P.ink, 0, 15, 16, 1);
  }
}

/** Sunlit Mediterranean dressed ashlar retaining wall (upper / lower). */
function paintRetaining(ctx, P, lower, variant) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  if (!lower) {
    // Upper course of a 2-row terrace drop: sunny coping + dressed ashlar
    b(P.ink, 0, 0, 16, 1);
    b(s3, 0, 1, 16, 4);
    b('#fffbe8', 1, 1, 12, 1);
    b(s1, 0, 5, 16, 1);
    b(s0, 0, 6, 16, 1);
    b(s2, 0, 7, 16, 9);
    b(s1, 0, 7, 16, 1);
    b(s0, 0, 11, 16, 1);
    b(s1, (variant * 5 + 4) & 15, 7, 1, 4);
    b(s1, (variant * 7 + 10) & 15, 12, 1, 4);
    b(s3, 1, 12, 6, 1);
    return;
  }
  // Lower course or single-row retaining wall with shadow niche & plinth
  b(s2, 0, 0, 16, 14);
  b(s0, 0, 0, 16, 1);
  b(s3, 0, 1, 16, 2);
  b(s1, 0, 7, 16, 1);
  b(s0, 0, 13, 16, 2);
  b(P.ink, 0, 15, 16, 1);
  // Staggered ashlar joints
  b(s0, (variant * 6 + 3) & 15, 1, 1, 6);
  b(s0, (variant * 6 + 11) & 15, 8, 1, 5);
  if (variant === 0) {
    // Recessed drainage arch niche
    b(s0, 4, 5, 8, 8);
    b(s1, 5, 6, 6, 7);
    b(s3, 4, 4, 8, 1);
  }
  b(P.shadow, 0, 16, 16, 3);
}

/** Dark arched stone doorway recess. */
function paintDoorRecess(ctx, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  b(s2, 0, 0, 16, 16);
  b(s3, 0, 0, 16, 2);
  b(P.ink, 1, 1, 14, 15);
  b('#161118', 2, 2, 12, 14);
  b(s1, 0, 2, 1, 14);
  b(s1, 15, 2, 1, 14);
  b(s0, 2, 14, 12, 2);
}

const N = 1, E = 2, S = 4, W = 8;
/** Copper pipe for a neighbour mask. A single-ended run carries on straight. */
function paintPipe(ctx, x, y, P, mask) {
  const b = brush(ctx, x, y);
  const [c0, c1, c2, c3] = P.copper;
  const horizontal = (x0, x1) => {
    b(P.shadow, x0, 11, x1 - x0, 2);
    b(P.ink, x0, 5, x1 - x0, 6);
    b(c2, x0, 6, x1 - x0, 1);
    b(c3, x0, 7, x1 - x0, 1);
    b(c1, x0, 8, x1 - x0, 1);
    b(c0, x0, 9, x1 - x0, 1);
  };
  const vertical = (y0, y1) => {
    b(P.shadow, 11, y0, 2, y1 - y0);
    b(P.ink, 5, y0, 6, y1 - y0);
    b(c2, 6, y0, 1, y1 - y0);
    b(c3, 7, y0, 1, y1 - y0);
    b(c1, 8, y0, 1, y1 - y0);
    b(c0, 9, y0, 1, y1 - y0);
  };
  const collar = (cx, cy, w, h) => {
    b(P.ink, cx - 1, cy - 1, w + 2, h + 2);
    b(P.brass[2], cx, cy, w, h);
    b(P.brass[3], cx, cy, w > h ? w : 1, w > h ? 1 : h);
    b(P.brass[1], w > h ? cx : cx + w - 1, w > h ? cy + h - 1 : cy, w > h ? w : 1, w > h ? 1 : h);
  };
  if (mask & (E | W)) horizontal(mask & W ? 0 : 6, mask & E ? 16 : 10);
  if (mask & (N | S)) vertical(mask & N ? 0 : 6, mask & S ? 16 : 10);
  const straight = mask === (E | W) || mask === (N | S);
  if (!straight) {
    disc(ctx, x + 8, y + 8, 5, 5, P.ink);
    disc(ctx, x + 8, y + 8, 4, 4, P.brass[1]);
    disc(ctx, x + 8, y + 8, 3, 3, P.brass[2]);
    b(P.brass[3], 6, 5, 3, 1);
    b(P.brass[3], 5, 6, 1, 2);
  } else if (mask & E) collar(6, 5, 2, 6);
  else collar(5, 6, 6, 2);
}

function paintPipeEnd(ctx, x, y, P) {
  paintPipe(ctx, x, y, P, W);
  const b = brush(ctx, x, y);
  b(P.ink, 9, 3, 5, 10);
  b(P.brass[2], 10, 4, 3, 8);
  b(P.brass[3], 10, 4, 1, 8);
  b(P.brass[1], 12, 5, 1, 7);
}

function paintBeam(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 4, 16, 8);
  b(P.wood[3], 0, 5, 16, 1);
  b(P.wood[2], 0, 6, 16, 3);
  b(P.wood[1], 0, 9, 16, 2);
  b(P.wood[1], 3, 7, 5, 1);
  b(P.wood[3], 10, 7, 3, 1);
}

// --- Atlas -------------------------------------------------------------------
const ATLAS_W = 512;
const ATLAS_H = 384;
const atlases = new Map();

/** Tile atlas for a palette: `{ canvas, cells: { name: { x, y, w, h } }, palette }`. */
export function getTileAtlas(P = PALETTES.surface) {
  if (atlases.has(P.name)) return atlases.get(P.name);
  const { canvas, ctx } = createSurface(ATLAS_W, ATLAS_H);
  const cells = {};
  const put = (name, x, y, w, h, paint) => {
    const cellSurf = createSurface(w, h);
    paint(cellSurf.ctx);
    ctx.drawImage(cellSurf.canvas, x, y);
    cells[name] = { x, y, w, h };
  };

  // Row 0 (y = 0..63): 64x64 macro floors & water
  put('paving', 0, 0, 64, 64, (c) => paintPaving(c, P));
  put('porch', 64, 0, 64, 64, (c) => paintPorch(c, P));
  put('garden', 128, 0, 64, 64, (c) => paintGarden(c, P));
  for (let f = 0; f < 4; f++) put(`water${f}`, 192 + f * 64, 0, 64, 64, (c) => paintWater(c, P, f));

  // Row 1 (y = 64..127): walls, parapets, steps, pots, rosette
  for (let v = 0; v < 4; v++) {
    put(`wall_front${v}`, v * 16, 64, 16, WALL_H, (c) => paintWallFront(c, 0, P, v));
    put(`wall_side${v}`, 64 + v * 16, 64, 16, 16, (c) => paintWallSide(c, 0, P, v));
  }
  put('parapet', 128, 64, 16, 64, (c) => paintParapet(c, 0, P));
  put('parapet_east', 320, 64, 16, 64, (c) => paintParapetEast(c, 0, P));
  ['l', 'm', 'r'].forEach((e, i) => put(`steps_${e}`, 144 + i * 16, 64, 16, 16, (c) => paintSteps(c, 0, P, e)));
  ['t', 'm', 'b'].forEach((e, i) => put(`steps_ew_${e}`, 144 + i * 16, 84, 16, 16, (c) => paintStepsEW(c, P, e)));
  for (let v = 0; v < 3; v++) put(`pot${v}`, 192 + v * 18, 64, 18, 24, (c) => paintPot(c, P, v));
  put('rosette', 256, 64, 56, 56, (c) => paintRosette(c, P));
  for (let v = 0; v < 4; v++) {
    put(`retain_top${v}`, 336 + v * 16, 64, 16, 16, (c) => paintRetaining(c, P, false, v));
    put(`retain_bot${v}`, 336 + v * 16, 84, 16, 19, (c) => paintRetaining(c, P, true, v));
  }
  put('door_recess', 400, 64, 16, 16, (c) => paintDoorRecess(c, P));
  put('bridge_planks', 416, 64, 16, 16, (c) => paintBridge(c, P));
  put('mosaic_tile', 432, 64, 16, 16, (c) => paintMosaicTile(c, P));
  put('barnacle_rock', 448, 64, 16, 16, (c) => paintBarnacleRock(c, P));
  put('pier_piling', 464, 64, 16, 16, (c) => paintPierPiling(c, P));
  for (let f = 0; f < 4; f++) put(`outfall${f}`, 400 + f * 16, 84, 16, 16, (c) => paintOutfall(c, P, f));

  // Row 2 (y = 128..159): pipes, trellis
  for (let mask = 1; mask < 16; mask++) put(`pipe${mask}`, (mask - 1) * 16, 128, 16, 16, (c) => paintPipe(c, 0, 0, P, mask));
  put('pipe_end', 240, 128, 16, 16, (c) => paintPipeEnd(c, 0, 0, P));
  put('trellis_beam', 256, 128, 16, 16, (c) => paintBeam(c, 0, 0, P));
  for (let v = 0; v < 4; v++) put(`trellis_leaves${v}`, 272 + v * 24, 128, 24, 20, (c) => foliage(c, 1, 1, 22, 18, P, v + 3));

  // Row 3 (y = 160..223): Calavero 64x64 macro tiles
  put('quay_stone', 0, 160, 64, 64, (c) => paintQuay(c, P));
  put('courtyard_tile', 64, 160, 64, 64, (c) => paintCourtyard(c, P));
  put('pier_planks', 128, 160, 64, 64, (c) => paintPier(c, P));
  put('harbor_silt', 192, 160, 64, 64, (c) => paintSilt(c, P));

  // Row 4 (y = 224..287): Selenostat 64x64 macro tiles
  put('basalt_floor', 0, 224, 64, 64, (c) => paintBasaltFloor(c, P));
  put('mezzanine_deck', 64, 224, 64, 64, (c) => paintMezzanine(c, P));
  for (let v = 0; v < 4; v++) {
    put(`basalt_front${v}`, 128 + v * 16, 224, 16, WALL_H, (c) => paintBasaltWallFront(c, P, v));
    put(`basalt_top${v}`, 192 + v * 16, 224, 16, 16, (c) => paintBasaltWallTop(c, P, v));
  }
  for (let f = 0; f < 3; f++) put(`iron_grating${f}`, 256 + f * 16, 224, 16, 16, (c) => paintIronGrating(c, P, f));
  put('catwalk_rail_h', 304, 224, 16, 16, (c) => paintCatwalkRail(c, P, false));
  put('catwalk_rail_v', 320, 224, 16, 16, (c) => paintCatwalkRail(c, P, true));
  put('ladder_well', 336, 224, 16, 16, (c) => paintLadderWell(c, P));
  put('door_recess_dark', 352, 224, 16, 16, (c) => paintDoorDark(c, P));
  put('deep_shaft0', 368, 224, 16, 16, (c) => paintDeepShaft(c, P, 0));
  put('deep_shaft1', 384, 224, 16, 16, (c) => paintDeepShaft(c, P, 1));
  put('baffle_track', 400, 224, 16, 16, (c) => paintBaffleTrack(c, P));

  const atlas = { canvas, cells, palette: P };
  atlases.set(P.name, atlas);
  return atlas;
}

/** Copy the 16x16 part of a macro tile that belongs at (col, row). */
function macroTile(ctx, atlas, name, col, row, dx, dy) {
  const c = atlas.cells[name];
  ctx.drawImage(atlas.canvas, c.x + ((col * TILE) % c.w), c.y + ((row * TILE) % c.h), TILE, TILE, dx, dy, TILE, TILE);
}

function cell(ctx, atlas, name, dx, dy) {
  const c = atlas.cells[name];
  ctx.drawImage(atlas.canvas, c.x, c.y, c.w, c.h, dx, dy, c.w, c.h);
}

// --- Decoration & Landmarks --------------------------------------------------
/** Flowerpots that stand on walls: geranium, rosemary, succulent. */
function paintPot(ctx, P, v) {
  const b = brush(ctx);
  const [r0, r1, r2, r3] = P.roof;
  b(P.ink, 4, 13, 10, 10);
  b(r2, 5, 14, 8, 8);
  b(r3, 5, 14, 8, 1);
  b(r3, 5, 15, 2, 4);
  b(r1, 10, 15, 3, 7);
  b(r0, 5, 16, 8, 1);
  if (v === 2) {
    foliage(ctx, 4, 7, 10, 7, P, 9);
    return;
  }
  foliage(ctx, 2, 2, 14, 12, P, v + 20);
  if (v === 0) for (const [x, y] of [[4, 4], [9, 3], [12, 7], [6, 8]]) {
    b('#7a1f1b', x, y, 3, 3);
    b('#d94130', x, y, 2, 2);
    b('#f6a08a', x, y, 1, 1);
  }
}

/** Glazed sunburst set into R00's court: Calavero puts a compass on everything. */
function paintRosette(ctx, P) {
  const [d, m, l, h] = P.sea;
  disc(ctx, 28, 28, 27, 27, P.paving[0]);
  disc(ctx, 28, 28, 26, 26, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const a = ((Math.atan2(y + 0.5, x + 0.5) / Math.PI) * 4 + 8) % 1;
    const spoke = Math.abs(a - 0.5) * 2;
    if (r > 24.5) return P.paving[1];
    if (r > 21.5) return Math.floor(((Math.atan2(y + 0.5, x + 0.5) + Math.PI) / Math.PI) * 16) % 2 ? P.stone[2] : l;
    if (r > 20.5) return P.paving[0];
    if (r < 4.5) return r < 2.5 ? P.roof[3] : P.roof[2];
    if (r < 5.8) return P.paving[0];
    const ray = spoke > (r - 5) / 16;
    if (ray) return x * 0.4 + y < 0 ? P.paving[3] : P.stone[2];
    return hash(Math.floor((x + 30) / 4), Math.floor((y + 30) / 4), 7) > 0.6 ? m : hash(x >> 1, y >> 1, 8) > 0.93 ? h : l;
  });
  const b = brush(ctx);
  for (let i = 0; i < 34; i++) {
    const x = 6 + Math.floor(hash(i, 91) * 44);
    const y = 6 + Math.floor(hash(i, 92) * 44);
    if (Math.hypot(x - 28, y - 28) < 22) b(i % 5 ? P.paving[1] : d, x, y, 1 + (i % 3), 1);
  }
}

/** Grand 9x9 (144x144) Mosaic Sun-Dial Compass Rose with optical quartz center. */
function drawMosaicPlaza(ctx, x0, y0, w, h, P) {
  const cx = x0 + (w >> 1);
  const cy = y0 + (h >> 1);
  const R = Math.min(w, h) >> 1;
  const b = brush(ctx);
  const [d, m, l, hi] = P.sea;
  const [g0, g1, g2, g3] = P.brass;
  // Base square frame with glazed ceramic border
  b(P.stone[0], x0, y0, w, h);
  b(P.paving[2], x0 + 2, y0 + 2, w - 4, h - 4);
  for (let i = 0; i < w; i += 8) {
    const c = (i >> 3) & 1 ? m : P.stone[3];
    b(c, x0 + i + 1, y0 + 1, 6, 4);
    b(c, x0 + i + 1, y0 + h - 5, 6, 4);
  }
  for (let i = 0; i < h; i += 8) {
    const c = (i >> 3) & 1 ? P.stone[3] : m;
    b(c, x0 + 1, y0 + i + 1, 4, 6);
    b(c, x0 + w - 5, y0 + i + 1, 4, 6);
  }
  // Circular compass rose
  disc(ctx, cx, cy, R - 4, R - 4, P.ink);
  disc(ctx, cx, cy, R - 5, R - 5, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const sector8 = (((ang / Math.PI) * 4) + 8) % 1;
    const spoke = Math.abs(sector8 - 0.5) * 2;
    const sub16 = (((ang / Math.PI) * 8) + 16) % 1;
    const minorSpoke = Math.abs(sub16 - 0.5) * 2;
    // Outer stone & cobalt bezel ring
    if (r > R - 9) return P.stone[3];
    if (r > R - 11) return P.ink;
    if (r > R - 17) {
      const seg = Math.floor(((ang + Math.PI) / Math.PI) * 24) % 2;
      return seg ? d : g2;
    }
    if (r > R - 18.5) return P.ink;
    // Center 3x3 (radius ~24 px): optical-grade faceted clear quartz lens!
    if (r < 24) {
      if (r > 22.5) return g2;
      if (r > 21) return P.ink;
      if (r < 5) return r < 2.5 ? '#ffffff' : g3;
      if (r < 6.5) return g0;
      const wedge = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8);
      if (Math.abs(sector8 - 0.5) < 0.03) return g1; // brass lens dividers
      const diag = (x + y) * 0.06;
      const gl = (wedge & 1) ? 0.15 : -0.15;
      if (diag + gl < -0.55) return '#efffff';
      if (diag + gl < 0.1) return P.lunar[3];
      if (diag + gl < 0.75) return P.glass[2];
      return P.glass[1];
    }
    // 8 main compass rays (gold/ivory split)
    const rayWidth = (r - 23) / (R - 41);
    if (spoke > rayWidth) {
      const half = sector8 < 0.5;
      return half ? g3 : g1;
    }
    // 8 minor teal rays between the main ones
    if (minorSpoke > (r - 23) / (R - 48) + 0.25) return hi;
    // Deep cobalt glazed background mosaic
    const tileHash = hash(Math.floor((x + 90) / 5), Math.floor((y + 90) / 5), 31);
    return tileHash > 0.65 ? d : tileHash < 0.18 ? l : m;
  });
  // Crisp quartz highlights in center
  b('#ffffff', cx - 14, cy - 11, 5, 2);
  b('#ffffff', cx - 11, cy - 14, 2, 5);
  b(P.lunar[2], cx + 8, cy + 9, 4, 2);
}

function drawTuft(ctx, x, y, P, seed) {
  const b = brush(ctx, x, y);
  b(P.leaf[1], 0, 2, 5, 1);
  b(P.leaf[2], 0, 1, 1, 1);
  b(P.leaf[2], 2, 0, 1, 2);
  b(P.leaf[1], 4, 1, 1, 1);
  if (seed > 0.6) b('#fbf0d2', 3, -1, 1, 1);
}

/** The cottage in R00 as one building, filling a w-by-h block and rising above it. */
export function drawCottage(ctx, x, y, w, h, P) {
  const top = y - 13;
  const height = h + 13;
  const wallH = 28;
  const eave = height - wallH;
  const b = brush(ctx, x, top);
  const [t0, t1, t2, t3] = P.stucco;

  b(P.ink, 0, eave - 2, w, wallH + 2);
  b(t2, 1, eave - 2, w - 2, wallH + 1);
  for (let i = 0; i < w * 0.9; i++) {
    const px = 2 + Math.floor(hash(i, 101) * (w - 6));
    const py = eave + 5 + Math.floor(hash(i, 102) * (wallH - 12));
    b(i % 3 ? t3 : t1, px, py, 1 + (i % 3), 1);
  }
  b(t1, w - 7, eave, 6, wallH - 1);
  b(t0, 1, eave - 2, w - 2, 4);
  b(t1, 1, eave + 2, w - 2, 2);
  for (let px = 1, i = 0; px < w - 1; i++) {
    const pw = Math.min(w - 1 - px, 7 + Math.floor(hash(i, 103) * 7));
    b(P.stone[1], px, height - 6, pw, 5);
    b(P.stone[2], px, height - 6, pw - 1, 3);
    b(P.stone[0], px + pw - 1, height - 6, 1, 5);
    px += pw;
  }
  for (let i = 0; i < 3; i++) {
    const qw = i & 1 ? 5 : 8;
    b(P.stone[3], 1, eave + 4 + i * 6, qw, 5);
    b(P.stone[1], 1, eave + 9 + i * 6, qw, 1);
    b(P.stone[2], w - 1 - qw, eave + 4 + i * 6, qw, 5);
    b(P.stone[1], w - 1 - qw, eave + 9 + i * 6, qw, 1);
  }

  const [r0, r1, r2, r3] = P.roof;
  const course = 6;
  for (let ry = 2; ry < eave; ry++) {
    const inset = Math.round((eave - ry) * 0.34) - 4;
    const rowInTile = (eave - 1 - ry) % course;
    b(P.ink, inset - 1, ry, w - inset * 2 + 2, 1);
    for (let px = inset; px < w - inset; px++) {
      const u = (px + 600) % 6;
      let c = [r0, r1, r2, r2, r1, r1][u];
      if (rowInTile === 0) c = u === 0 ? P.ink : r0;
      else if (rowInTile === 1) c = u === 0 ? r0 : r1;
      else if (rowInTile === course - 1 && (u === 2 || u === 3)) c = r3;
      else if (u === 2 && hash(px / 6 | 0, ry / course | 0, 5) > 0.45) c = r3;
      const odd = hash(px / 6 | 0, (eave - 1 - ry) / course | 0, 6);
      if (odd > 0.93 && c === r2) c = r3;
      if (odd < 0.08 && c === r2) c = r1;
      b(c, px, ry);
    }
  }
  const ridge = Math.round((eave - 2) * 0.34) - 4;
  b(P.ink, ridge - 1, 0, w - ridge * 2 + 2, 5);
  b(r2, ridge, 1, w - ridge * 2, 3);
  b(r3, ridge, 1, w - ridge * 2, 1);
  for (let px = ridge + 7; px < w - ridge; px += 8) b(r0, px, 1, 1, 3);
  b(P.ink, -5, eave, w + 10, 1);
  for (let px = -4; px < w + 4; px += 6) b(r0, px + 1, eave, 4, 1);

  drawChimney(ctx, x + w - 44, top - 1, P);
  drawDoor(ctx, x + 32, top + height - 25, P);
  drawWindow(ctx, x + 72, top + height - 23, P, 14, false);
  drawWindow(ctx, x + 126, top + height - 23, P, 20, true);
  drawPlaque(ctx, x + 53, top + height - 20, P);
  drawLantern(ctx, x + 25, top + height - 22, P);
  foliage(ctx, x + w - 15, top + height - 24, 13, 23, P, 14);
  foliage(ctx, x + 3, top + height - 13, 17, 12, P, 15);
  for (const [px, py] of [[5, 10], [10, 8], [15, 11], [8, 4]]) {
    b('#7a4a86', px + 1, height - 14 + py, 2, 2);
    b('#c58ad0', px + 1, height - 14 + py, 1, 1);
  }
}

function drawChimney(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 0, 15, 20);
  b(P.stucco[2], 1, 4, 13, 15);
  b(P.stucco[3], 1, 4, 4, 14);
  b(P.stucco[0], 10, 4, 4, 15);
  b(P.roof[2], 1, 1, 13, 2);
  b(P.roof[3], 1, 1, 9, 1);
  b(P.ink, 0, 3, 15, 1);
  b(P.stone[1], 4, 9, 4, 2);
}

function drawDoor(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  const [d, m, l, h] = P.sea;
  b(P.ink, -1, 2, 18, 23);
  b(P.ink, 1, 0, 14, 2);
  b(P.stone[3], 0, 2, 16, 22);
  b(P.stone[3], 2, 1, 12, 1);
  b(P.stone[1], 14, 3, 2, 21);
  b(P.ink, 2, 4, 12, 20);
  b(P.ink, 3, 3, 10, 1);
  b(m, 3, 5, 10, 19);
  b(m, 4, 4, 8, 1);
  for (const px of [3, 7, 11]) b(l, px, 5, 1, 19);
  for (const px of [6, 10]) b(d, px, 5, 1, 19);
  b(d, 3, 14, 10, 1);
  b(P.ink, 5, 6, 6, 6);
  b(P.glass[1], 6, 7, 4, 4);
  b(P.glass[3], 6, 7, 2, 1);
  b(h, 6, 8, 1, 1);
  b(P.brass[3], 11, 16, 1, 2);
  b(P.brass[1], 12, 17, 1, 1);
  b(P.stone[2], -1, 24, 18, 1);
}

/** Shuttered window. */
function drawWindow(ctx, x, y, P, w, kitchen, shutterRamp = P.sea) {
  const b = brush(ctx, x, y);
  const [d, m, l] = shutterRamp;
  b(P.ink, 0, 0, w, 15);
  b(P.stone[3], 1, 1, w - 2, 1);
  b(P.glass[0], 1, 2, w - 2, 12);
  b(P.glass[1], 2, 3, w - 4, 10);
  for (let i = 0; i < 5; i++) b(P.glass[2], 3 + i, 8 - i, 2, 1);
  b(P.glass[3], 4, 4, 2, 1);
  if (kitchen) {
    b('#fbf0d2', 2, 2, w - 4, 3);
    for (let px = 2; px < w - 2; px += 3) b(P.roof[2], px, 4, 2, 1);
  }
  b(P.stucco[3], w >> 1, 2, 1, 12);
  b(P.stucco[3], 1, 8, w - 2, 1);
  for (const sx of [-8, w]) {
    b(P.ink, sx, 0, 8, 16);
    b(m, sx + 1, 1, 6, 14);
    b(l, sx + 1, 1, 6, 1);
    b(l, sx + 1, 1, 1, 14);
    for (let i = 3; i < 14; i += 2) b(d, sx + 2, i, 4, 1);
  }
  const over = kitchen ? 6 : 2;
  b(P.ink, -over, 15, w + over * 2, 5);
  b(P.stone[3], 1 - over, 16, w + over * 2 - 2, 2);
  b(P.stone[1], 1 - over, 18, w + over * 2 - 2, 1);
  b(P.shadow, 1 - over, 20, w + over * 2 - 2, 1);
}

function drawPlaque(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 0, 9, 10);
  b('#fbf6e0', 1, 1, 7, 8);
  b(P.sea[1], 1, 1, 7, 1);
  b(P.sea[1], 1, 8, 7, 1);
  stamp(ctx, ['4.4', '4.4', '444', '..4', '..4'], { 4: P.sea[0] }, x + 3, y + 3);
}

function drawLantern(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 0, 5, 9);
  b(P.brass[2], 1, 1, 3, 1);
  b('#ffe9a8', 1, 3, 3, 4);
  b('#f5c76b', 3, 3, 1, 4);
  b(P.brass[1], 1, 7, 3, 1);
}

// --- Calavero City Buildings, Bell-Tower, Conservatory & Gardens -------------

/** Barrel-tiled roof texture over one 16x16 cell, with edge eaves & ridge lines. */
function drawRoofTile(ctx, x, y, P, c, r, at, tintIdx) {
  const b = brush(ctx, x, y);
  const [r0, r1, r2, r3] = tintIdx === 2 && P.name === 'surface'
    ? ['#6c3424', '#9c4b2e', '#c96f44', '#e3a25c']
    : P.roof;
  const isB = (cc, rr) => at(cc, rr) === 'town_building';
  const topEdge = !isB(c, r - 1);
  const leftEdge = !isB(c - 1, r);
  const rightEdge = !isB(c + 1, r);
  const botEdge = !isB(c, r + 1);

  for (let py = 0; py < 16; py++) {
    const rowInTile = (15 - py) % 6;
    for (let px = 0; px < 16; px++) {
      const u = (c * 16 + px) % 6;
      let col = [r0, r1, r2, r2, r1, r1][u];
      if (rowInTile === 0) col = u === 0 ? P.ink : r0;
      else if (rowInTile === 1) col = u === 0 ? r0 : r1;
      else if (rowInTile === 5 && (u === 2 || u === 3)) col = r3;
      else if (u === 2 && hash((c * 16 + px) / 6 | 0, (r * 16 + py) / 6 | 0, 5) > 0.5) col = r3;
      b(col, px, py);
    }
  }
  if (topEdge) {
    b(P.ink, 0, 0, 16, 1);
    b(r3, 0, 1, 16, 2);
    b(r1, 0, 3, 16, 1);
  }
  if (leftEdge) {
    b(P.ink, 0, 0, 1, 16);
    b(r3, 1, 0, 1, 16);
  }
  if (rightEdge) {
    b(r0, 14, 0, 1, 16);
    b(P.ink, 15, 0, 1, 16);
  }
  if (botEdge) {
    b(P.ink, 0, 15, 16, 1);
    b(r0, 0, 14, 16, 1);
  }
  // Occasional rooftop chimney pot
  if (!topEdge && !botEdge && !leftEdge && !rightEdge && hash(c, r, 611) > 0.94) {
    b(P.ink, 4, 3, 8, 10);
    b(P.stucco[2], 5, 5, 6, 7);
    b(P.stucco[3], 5, 5, 2, 7);
    b(P.roof[2], 4, 3, 8, 2);
    b(P.roof[3], 5, 3, 5, 1);
  }
}

/** Draw Mediterranean facades for every town_building block (ACT-1 2.4 facade rule). */
function bakeCityBuildings(ctx, at, room, P) {
  const isCity = room.id === 'calavero.city';
  const isWalk = (k) => k === 'paving' || k === 'quay_stone' || k === 'courtyard_tile'
    || k === 'steps' || k === 'plaza_mosaic' || k === 'bridge_planks' || k === 'door_recess';
  const isTowerCell = (c, r) => isCity && c >= 84 && c <= 89 && r >= 2 && r <= 9;

  // Map each (c, r) of town_building to role: 'front1' (bottom facade), 'front2' (upper facade), or 'roof'
  const role = new Map();
  const key = (c, r) => r * 200 + c;
  forEachCell(at, (k, c, r) => {
    if (k !== 'town_building' || isTowerCell(c, r)) return;
    const south = at(c, r + 1);
    if (isWalk(south)) role.set(key(c, r), 'front1');
    else if (south === 'town_building' && isWalk(at(c, r + 2))) role.set(key(c, r), 'front2');
    else if (south === 'door_recess') role.set(key(c, r), 'front2');
    else role.set(key(c, r), 'roof');
  });

  // Group contiguous horizontal house segments (4-7 columns wide) so stucco & shutters stay coherent!
  const houseMeta = new Map();
  const ramps = [P.stucco, P.ochre, P.terracottaWall, P.seaGlass];
  const shutterRamps = [P.sea, P.roof, P.leaf];
  for (let r = 0; r < at.rows; r++) {
    let c = 0;
    while (c < at.cols) {
      if (role.get(key(c, r)) !== 'front1' && !(at(c, r) === 'door_recess' && role.get(key(c, r - 1)) === 'front2')) {
        c++;
        continue;
      }
      const runStart = c;
      while (c < at.cols && (role.get(key(c, r)) === 'front1' || (at(c, r) === 'door_recess' && role.get(key(c, r - 1)) === 'front2'))) c++;
      let x = runStart;
      while (x < c) {
        let w = 4 + Math.floor(hash(x, r, 501) * 4);
        if (c - (x + w) < 3) w = c - x;
        const ramp = ramps[Math.floor(hash(x, r, 502) * ramps.length)];
        const shutter = shutterRamps[Math.floor(hash(x, r, 503) * shutterRamps.length)];
        const hasBalcony = hash(x, r, 504) > 0.45;
        const hasDoor = hash(x, r, 505) > 0.35;
        const meta = { c0: x, c1: x + w - 1, ramp, shutter, hasBalcony, hasDoor, seed: x * 31 + r };
        for (let cx = x; cx < x + w; cx++) {
          houseMeta.set(key(cx, r), meta);
          if (role.get(key(cx, r - 1)) === 'front2') houseMeta.set(key(cx, r - 1), meta);
        }
        x += w;
      }
    }
  }

  // Pass 1: roofs
  forEachCell(at, (k, c, r) => {
    if (k !== 'town_building' || isTowerCell(c, r)) return;
    if (role.get(key(c, r)) !== 'roof') return;
    const tint = Math.floor(hash(c >> 2, r >> 2, 511) * 3);
    drawRoofTile(ctx, c * TILE, r * TILE, P, c, r, at, tint);
  });

  // Pass 2: upper & lower facade plaster + stone footings + eaves
  forEachCell(at, (k, c, r) => {
    if (k !== 'town_building' || isTowerCell(c, r)) return;
    const rl = role.get(key(c, r));
    if (rl !== 'front1' && rl !== 'front2') return;
    const meta = houseMeta.get(key(c, r)) ?? { c0: c, c1: c, ramp: P.stucco, shutter: P.sea, seed: c };
    const [t0, t1, t2, t3] = meta.ramp;
    const b = brush(ctx, c * TILE, r * TILE);
    b(t2, 0, 0, 16, 16);
    // Subtle plaster variation
    for (let i = 0; i < 5; i++) {
      const px = Math.floor(hash(c, r, 520 + i) * 14);
      const py = 2 + Math.floor(hash(c, r, 530 + i) * 11);
      b(i & 1 ? t3 : t1, px, py, 2, 1);
    }
    // Party-wall borders between neighboring houses
    if (c === meta.c0) {
      b(P.ink, 0, 0, 1, 16);
      b(t3, 1, 0, 1, 16);
    }
    if (c === meta.c1) {
      b(t1, 14, 0, 1, 16);
      b(P.ink, 15, 0, 1, 16);
    }
    if (rl === 'front2') {
      // Terracotta eave overhang at top of upper facade
      b(P.roof[0], 0, 0, 16, 4);
      b(P.roof[2], 0, 0, 16, 2);
      b(P.roof[3], 0, 0, 16, 1);
      for (let px = 0; px < 16; px += 4) b(P.ink, px, 2, 1, 2);
      b(P.ink, 0, 4, 16, 1);
      b(t0, 0, 5, 16, 2); // eave cast shadow
      // Moulded cornice strip between floors
      b(t3, 0, 15, 16, 1);
    } else {
      // Ground floor: stone footing & drop shadow onto street
      if (role.get(key(c, r - 1)) !== 'front2') {
        b(P.roof[0], 0, 0, 16, 3);
        b(P.roof[2], 0, 0, 16, 1);
        b(P.ink, 0, 3, 16, 1);
        b(t0, 0, 4, 16, 2);
      } else {
        b(t1, 0, 0, 16, 1);
      }
      // Dressed limestone plinth at base
      b(P.stone[0], 0, 11, 16, 5);
      b(P.stone[2], 0, 12, 15, 3);
      b(P.stone[3], 0, 12, 15, 1);
      b(P.ink, 0, 15, 16, 1);
      b(P.shadow, 0, 16, 16, 3);
    }
  });

  // Pass 3: Architectural details per house (windows, balconies, doors, flower boxes)
  const visited = new Set();
  for (const [k, meta] of houseMeta.entries()) {
    const r = Math.floor(k / 200);
    const c = k % 200;
    const rl = role.get(k);
    if (rl !== 'front1') continue;
    const hKey = `${meta.c0},${r}`;
    if (visited.has(hKey)) continue;
    visited.add(hKey);
    const cols = meta.c1 - meta.c0 + 1;
    const hasUpper = role.get(key(meta.c0, r - 1)) === 'front2';
    const x0 = meta.c0 * TILE;
    const y1 = r * TILE;
    const b = brush(ctx);
    const doorCol = meta.c0 + Math.floor(cols / 2);

    // Upper storey windows & wrought-iron Juliet balconies
    if (hasUpper) {
      const y2 = (r - 1) * TILE;
      for (let cx = meta.c0; cx <= meta.c1; cx++) {
        if ((cx - meta.c0) % 2 !== (cols > 4 ? 1 : 0)) continue;
        if (cx === meta.c1 && cols % 2 === 0) continue;
        const wx = cx * TILE + 3;
        const wy = y2 + 6;
        // Compact crisp shuttered window (10x9)
        b(P.ink, wx, wy, 10, 9);
        b(P.glass[0], wx + 1, wy + 1, 8, 7);
        b(P.glass[1], wx + 2, wy + 2, 6, 5);
        b(P.glass[3], wx + 2, wy + 2, 2, 1);
        b(P.stucco[3], wx + 5, wy + 1, 1, 7);
        // Shutters
        const [sd, sm, sl] = meta.shutter;
        for (const sx of [wx - 3, wx + 10]) {
          b(P.ink, sx, wy, 3, 9);
          b(sm, sx + 1, wy + 1, 1, 7);
          b(sl, sx + 1, wy + 1, 1, 1);
          b(sd, sx + 1, wy + 7, 1, 1);
        }
        if (meta.hasBalcony) {
          // Wrought-iron balcony railing
          b(P.ink, wx - 2, wy + 8, 14, 4);
          b(P.stone[2], wx - 2, wy + 11, 14, 2);
          for (let px = wx - 1; px < wx + 11; px += 2) b(P.iron[2], px, wy + 8, 1, 3);
        } else {
          // Terracotta windowsill & flower box
          b(P.stone[3], wx - 1, wy + 9, 12, 2);
          if (hash(cx, r, 555) > 0.5) {
            b(P.roof[1], wx + 1, wy + 7, 8, 2);
            b(P.leaf[2], wx + 2, wy + 6, 6, 2);
            b(P.vermilion[1], wx + 3, wy + 5, 2, 1);
            b(P.vermilion[2], wx + 6, wy + 6, 1, 1);
          }
        }
      }
    }

    // Ground floor arched wooden door or shopfront window
    for (let cx = meta.c0; cx <= meta.c1; cx++) {
      if (at(cx, r) === 'door_recess') continue;
      if (at(cx - 1, r) === 'door_recess' || at(cx + 1, r) === 'door_recess') continue;
      const gx = cx * TILE;
      if (meta.hasDoor && cx === doorCol && cols >= 3) {
        // Arched wooden Mediterranean door
        b(P.ink, gx + 2, y1 + 1, 12, 14);
        b(P.stone[3], gx + 3, y1 + 2, 10, 13);
        b(P.ink, gx + 4, y1 + 3, 8, 12);
        b(P.wood[1], gx + 5, y1 + 4, 6, 11);
        b(P.wood[2], gx + 5, y1 + 4, 2, 11);
        b(P.brass[3], gx + 9, y1 + 9, 1, 2);
        drawLantern(ctx, gx + 12, y1 + 3, P);
      } else if ((cx - meta.c0) % 2 === 0 && cx !== doorCol) {
        // Ground-floor window with sill
        b(P.ink, gx + 4, y1 + 3, 8, 7);
        b(P.glass[1], gx + 5, y1 + 4, 6, 5);
        b(P.glass[3], gx + 5, y1 + 4, 2, 1);
        b(P.stone[3], gx + 3, y1 + 10, 10, 2);
      }
    }

    // Warm awning valence over Tommaso's Bakery (R02 rows 24-25 cols 36-41)
    if (isCity && r === 25 && meta.c0 <= 41 && meta.c1 >= 36) {
      for (let px = Math.max(x0, 36 * TILE); px < Math.min((meta.c1 + 1) * TILE, 42 * TILE); px += 4) {
        const stripe = ((px >> 2) & 1) ? P.roof[2] : '#fbf0d2';
        b(stripe, px, y1 - 2, 4, 4);
        b(P.ink, px, y1 + 2, 4, 1);
      }
    }
  }

  // Sea-Beacon Bell-Tower (calavero.city cols 84-89, rows 2-9)
  if (isCity) drawBellTower(ctx, 84 * TILE, 2 * TILE, 6 * TILE, 8 * TILE, P);
}

/** Red-and-cream striped Sea-Beacon Bell-Tower (96x128 px, visible from afar!). */
function drawBellTower(ctx, x, y, w, h, P) {
  const b = brush(ctx, x, y);
  const cream = P.stucco[3];
  const creamShade = P.stucco[1];
  const red = P.roof[1];
  const redLit = P.roof[2];
  const redDark = P.roof[0];
  // Cast drop shadow to east & south
  b(P.shadow, 2, h, w - 2, 4);
  // Conical cupola roof & brass lightning spire rising into row 0-2
  const spireX = w >> 1;
  b(P.ink, spireX - 1, -24, 3, 18);
  b(P.brass[3], spireX, -23, 1, 16);
  disc(ctx, x + spireX, y - 16, 3, 3, P.brass[2]);
  for (let ry = -12; ry < 14; ry++) {
    const half = Math.round(4 + ((ry + 12) / 26) * (w / 2 - 4));
    b(P.ink, spireX - half - 1, ry, half * 2 + 2, 1);
    b(ry % 3 === 0 ? redDark : redLit, spireX - half, ry, half * 2, 1);
    b(P.roof[3], spireX - half + 2, ry, Math.max(2, half - 4), 1);
  }
  // Tower shaft: alternating red terracotta & warm limestone cream stripes!
  b(P.ink, 3, 14, w - 6, h - 14);
  for (let sy = 15; sy < h - 1; sy++) {
    const band = Math.floor((sy - 15) / 10) % 2;
    const base = band === 0 ? cream : redLit;
    const hi = band === 0 ? '#fffbe8' : P.roof[3];
    const sh = band === 0 ? creamShade : red;
    b(base, 4, sy, w - 8, 1);
    b(hi, 4, sy, 14, 1);
    b(sh, w - 18, sy, 14, 1);
  }
  // Stone cornice bands
  for (const cy of [14, 52, 92, h - 18]) {
    b(P.ink, 1, cy, w - 2, 5);
    b(P.stone[3], 2, cy + 1, w - 4, 2);
    b(P.stone[1], 2, cy + 3, w - 4, 1);
  }
  // Arched belfry lantern openings (with giant bronze bell silhouette inside!)
  for (const bx of [16, 42, 68]) {
    b(P.ink, bx - 1, 22, 14, 26);
    b('#15131c', bx, 23, 12, 24);
    b(P.stone[3], bx - 1, 21, 14, 2);
    b(P.stone[2], bx - 2, 47, 16, 3);
  }
  // Bronze harbor bell hanging in central arch
  b(P.brass[1], 44, 29, 8, 11);
  b(P.brass[2], 45, 29, 5, 10);
  b(P.brass[3], 45, 30, 2, 8);
  b(P.brass[3], 43, 39, 10, 2);
  b(P.brass[0], 47, 41, 2, 2);
  // Sealed brass oculus shutter on mid tower (M3/M4 foreshadowing!)
  disc(ctx, x + spireX, y + 73, 11, 11, P.ink);
  disc(ctx, x + spireX, y + 73, 10, 10, P.brass[1]);
  disc(ctx, x + spireX, y + 73, 8, 8, P.brass[2]);
  for (let i = 0; i < 6; i++) {
    b(P.brass[0], spireX - 7, 66 + i * 3, 14, 1);
  }
  b(P.brass[3], spireX - 6, 67, 4, 2);
  // Stone base plinth framing the tower door recess at cols 86-87 row 9
  b(P.stone[2], 4, h - 13, 28, 12);
  b(P.stone[2], w - 32, h - 13, 28, 12);
  b(P.stone[3], 4, h - 13, 28, 2);
  b(P.stone[3], w - 32, h - 13, 28, 2);
}

/** Victorian wrought-iron & gleaming sea-glass Conservatory dome and walls! */
function bakeConservatory(ctx, at, P) {
  const boxes = regions(at, 'conservatory_frame');
  for (const box of boxes) {
    const x0 = box.c0 * TILE;
    const y0 = box.r0 * TILE;
    const w = (box.c1 - box.c0 + 1) * TILE;
    const b = brush(ctx);
    // Paint every conservatory_frame tile as wrought-iron & glass panes
    forEachCell(at, (k, c, r) => {
      if (k !== 'conservatory_frame') return;
      if (c < box.c0 || c > box.c1 || r < box.r0 || r > box.r1) return;
      const tx = c * TILE;
      const ty = r * TILE;
      const isNorthRoof = r <= box.r0 + 2;
      const isSouthWall = r === box.r1;
      if (isNorthRoof) {
        // Arched Victorian glasshouse roof panes
        b(P.iron[0], tx, ty, 16, 16);
        b(P.glass[1], tx + 1, ty + 1, 14, 14);
        b(P.glass[2], tx + 2, ty + 1, 11, 11);
        b(P.glass[3], tx + 3, ty + 2, 5, 4);
        // Diagonal sunbeam glint across glass
        b('#fffdf2', tx + 3, ty + 3, 2, 1);
        b('#fffdf2', tx + 4, ty + 4, 2, 1);
        // Wrought-iron structural ribs
        b(P.iron[1], tx, ty, 2, 16);
        b(P.iron[2], tx + 1, ty, 1, 16);
        b(P.iron[0], tx, ty + 15, 16, 1);
        if (r === box.r0) {
          b(P.ink, tx, ty, 16, 2);
          b(P.brass[2], tx + 6, ty + 1, 4, 2);
        }
      } else {
        // Side & front iron-and-glass walls over low limestone plinth
        b(P.iron[0], tx, ty, 16, 16);
        b(P.glass[1], tx + 2, ty + 1, 12, 11);
        b(P.glass[2], tx + 3, ty + 2, 9, 8);
        b(P.glass[3], tx + 3, ty + 2, 3, 3);
        b(P.iron[1], tx + 7, ty + 1, 2, 11);
        b(P.stone[2], tx, ty + 12, 16, 4);
        b(P.stone[3], tx, ty + 12, 16, 1);
        if (isSouthWall) b(P.shadow, tx, ty + 16, 16, 3);
      }
    });
    // Crowning octagonal Victorian lantern cupola rising over the north dome!
    if (w >= 96) {
      const cx = x0 + (w >> 1);
      const cy = y0 + 20;
      disc(ctx, cx, cy, 46, 20, P.iron[0]);
      disc(ctx, cx, cy, 44, 18, P.glass[1]);
      disc(ctx, cx - 4, cy - 3, 38, 14, P.glass[2]);
      disc(ctx, cx - 10, cy - 6, 24, 8, P.glass[3]);
      // Curved wrought-iron dome ribs
      for (const rx of [-32, -16, 0, 16, 32]) {
        b(P.iron[0], cx + rx - 1, cy - 18, 2, 36);
        b(P.iron[2], cx + rx, cy - 17, 1, 34);
      }
      // Brass cupola crest & finial
      b(P.ink, cx - 10, cy - 23, 20, 7);
      b(P.brass[2], cx - 9, cy - 22, 18, 5);
      b(P.brass[3], cx - 8, cy - 22, 14, 2);
      b(P.ink, cx - 1, cy - 30, 3, 8);
      b(P.brass[3], cx, cy - 29, 1, 7);
    }
  }
}

/** Planting beds: small kerbed flower/herb beds vs lush hillside tree groves. */
function bakePlantingBeds(ctx, at, P) {
  for (const box of regions(at, 'planting_bed')) {
    const cols = box.c1 - box.c0 + 1;
    const rows = box.r1 - box.r0 + 1;
    const x0 = box.c0 * TILE;
    const y0 = box.r0 * TILE;
    const w = cols * TILE;
    const h = rows * TILE;
    const b = brush(ctx);

    if (cols <= 3 && rows <= 3) {
      // Stone-kerbed Mediterranean flower & rosemary planter bed
      b(P.shadow, x0 + 1, y0 + h, w, 3);
      b(P.ink, x0, y0, w, h);
      b(P.stone[2], x0 + 1, y0 + 1, w - 2, h - 2);
      b(P.stone[3], x0 + 1, y0 + 1, w - 2, 2);
      b(P.wood[0], x0 + 3, y0 + 3, w - 6, h - 6);
      foliage(ctx, x0 + 2, y0 - 2, w - 4, h - 2, P, box.c0 * 17 + box.r0);
      // Geranium / lavender blossoms
      for (let i = 0; i < cols * rows * 3; i++) {
        const fx = x0 + 4 + Math.floor(hash(box.c0, box.r0, 700 + i) * Math.max(2, w - 8));
        const fy = y0 + Math.floor(hash(box.c0, box.r0, 740 + i) * Math.max(2, h - 4));
        const flower = i % 3 === 0 ? '#d94130' : i % 3 === 1 ? '#c58ad0' : '#f5c76b';
        b(flower, fx, fy, 2, 2);
        b('#fffbe8', fx, fy, 1, 1);
      }
    } else {
      // Rich layered Mediterranean fig & olive hillside grove
      forEachCell(at, (k, c, r) => {
        if (k !== 'planting_bed') return;
        if (c < box.c0 || c > box.c1 || r < box.r0 || r > box.r1) return;
        b(P.leaf[0], c * TILE, r * TILE, 16, 16);
        if (at(c, r + 1) !== 'planting_bed') b(P.shadow, c * TILE, (r + 1) * TILE, 16, 3);
      });
      // Overlapping leafy tree crowns
      forEachCell(at, (k, c, r) => {
        if (k !== 'planting_bed') return;
        if (c < box.c0 || c > box.c1 || r < box.r0 || r > box.r1) return;
        if ((c + r) % 2 !== 0 && hash(c, r, 780) < 0.45) return;
        const jitterX = Math.floor(hash(c, r, 781) * 6) - 3;
        const jitterY = Math.floor(hash(c, r, 782) * 6) - 3;
        foliage(ctx, c * TILE - 4 + jitterX, r * TILE - 5 + jitterY, 24, 20, P, c * 31 + r, P.leaf[0]);
      });
    }
  }
}

/** Recessed brass conduit lines & optical cyan floor strips in Selenostat halls. */
function decorateSelenostat(ctx, at, P) {
  const b = brush(ctx);
  forEachCell(at, (k, c, r) => {
    const x = c * TILE;
    const y = r * TILE;
    // Recessed brass conduit channel running beside grating & along corridors
    if (k === 'basalt_floor') {
      const nearGrate = at(c - 1, r) === 'iron_grating' || at(c + 1, r) === 'iron_grating'
        || at(c, r - 1) === 'iron_grating' || at(c, r + 1) === 'iron_grating';
      if (nearGrate) {
        b(P.brass[0], x + 2, y + 7, 12, 2);
        b(P.brass[2], x + 2, y + 7, 12, 1);
      }
      // Subtle cyan optical floor guide strip leading to doorways
      if (at(c + 1, r) === 'door_recess_dark' || at(c - 1, r) === 'door_recess_dark'
        || at(c, r - 1) === 'door_recess_dark' || at(c, r + 1) === 'door_recess_dark') {
        b(P.lunar[1], x + 4, y + 6, 8, 4);
        b(P.lunar[2], x + 5, y + 7, 6, 2);
      }
    }
    // Mezzanine brass edge trim where mezzanine meets rail or air
    if (k === 'mezzanine_deck') {
      if (at(c - 1, r) === 'catwalk_rail') b(P.brass[2], x, y, 2, 16);
      if (at(c, r + 1) === 'catwalk_rail') b(P.brass[2], x, y + 14, 16, 2);
    }
    // Numbered notch markers I, II, III, IV along each 7-tile baffle_track!
    if (k === 'baffle_track' && at(c - 1, r) !== 'baffle_track') {
      const notches = [0, 2, 4, 6];
      const numerals = ['I', 'II', 'III', 'IV'];
      notches.forEach((off, idx) => {
        if (at(c + off, r) !== 'baffle_track') return;
        const nx = (c + off) * TILE + 6;
        const ny = r * TILE + 12;
        b(P.ink, nx - 1, ny, 6, 4);
        b(P.brass[3], nx, ny + 1, 4, 2);
        if (idx === 1 || idx === 2) b(P.lunar[2], nx + 1, ny + 1, 2, 1);
        void numerals;
      });
    }
  });
}

/** Subtle copper conduit seam set into Calavero's paving (ACT-1 3.1). */
function decorateCityPipes(ctx, P) {
  const b = brush(ctx);
  const rim = P.paving[0];
  const pipe = P.copper[1];
  const glint = P.copper[2];
  const hSeg = (x0, x1, y) => {
    b(rim, x0, y, x1 - x0, 3);
    b(pipe, x0, y + 1, x1 - x0, 1);
    for (let x = x0 + 4; x < x1 - 4; x += 12) b(glint, x, y + 1, 4, 1);
  };
  const vSeg = (x, y0, y1) => {
    b(rim, x, y0, 3, y1 - y0);
    b(pipe, x + 1, y0, 1, y1 - y0);
    for (let y = y0 + 4; y < y1 - 4; y += 12) b(glint, x + 1, y, 1, 4);
  };
  // Clean inlaid conduit from Cistern (46,33) north to Bakery cellar (42,26)
  vSeg(42 * TILE + 7, 26 * TILE, 29 * TILE + 8);
  hSeg(42 * TILE + 7, 46 * TILE + 10, 29 * TILE + 6);
  vSeg(46 * TILE + 7, 29 * TILE + 6, 32 * TILE + 8);
  // Clean inlaid conduit from Cistern east through Arched Lane (61-65,35) to Mosaic Plaza (74,39)
  hSeg(48 * TILE + 8, 66 * TILE + 10, 35 * TILE + 6);
  vSeg(66 * TILE + 7, 35 * TILE + 6, 39 * TILE + 9);
  hSeg(66 * TILE + 7, 74 * TILE, 39 * TILE + 6);
}

// --- Rooms -------------------------------------------------------------------
// E7: Exact tile names checked BEFORE pattern matching!
const EXACT_KINDS = {
  // Calavero city tileset
  street_paving: 'paving',
  plaza_mosaic: 'plaza_mosaic',
  limestone_steps: 'steps',
  retaining_wall: 'retaining_wall',
  town_building: 'town_building',
  planting_bed: 'planting_bed',
  door_recess: 'door_recess',
  cliff_parapet_west: 'parapet',
  cliff_parapet_east: 'parapet_east',
  bay_water: 'water',
  outfall_water: 'outfall_water',
  bridge_planks: 'bridge_planks',
  quay_stone: 'quay_stone',
  pier_planks: 'pier_planks',
  conservatory_frame: 'conservatory_frame',
  courtyard_tile: 'courtyard_tile',
  harbor_silt: 'harbor_silt',
  barnacle_rock: 'barnacle_rock',
  pier_piling: 'pier_piling',
  // Selenostat underground tileset
  basalt_floor: 'basalt_floor',
  basalt_wall: 'basalt_wall',
  iron_grating: 'iron_grating',
  mezzanine_deck: 'mezzanine_deck',
  catwalk_rail: 'catwalk_rail',
  ladder_well: 'ladder_well',
  door_recess_dark: 'door_recess_dark',
  deep_shaft: 'deep_shaft',
  baffle_track: 'baffle_track',
};

const KINDS = [
  ['pipe', /pipe/], ['cottage', /cottage|house|roof|sill|stucco/], ['parapet', /parapet|sea_?wall/],
  ['water', /water|sea|bay/], ['gate', /gate/], ['steps', /step|stair|threshold/],
  ['trellis', /trellis|canopy|vine|leaves|beam/], ['garden', /garden/], ['porch', /porch|flagstone/],
  ['wall', /wall/], ['void', /void|empty|none/],
];

/** The art family that a tile name belongs to. Exact matches win over patterns. */
export function tileKind(name) {
  if (!name) return 'void';
  const text = String(name).toLowerCase();
  if (Object.hasOwn(EXACT_KINDS, text)) return EXACT_KINDS[text];
  return KINDS.find(([, re]) => re.test(text))?.[0] ?? 'paving';
}

/** Room layer as a function (col, row) -> kind. Out of bounds is null. */
function kindGrid(rows, legend = {}) {
  const grid = (rows ?? []).map((row) => [...row].map((ch) => {
    if (ch === ' ') return 'void';
    const entry = legend[ch];
    return tileKind(typeof entry === 'string' ? entry : entry?.tile ?? entry?.name ?? entry?.id);
  }));
  const at = (c, r) => grid[r]?.[c] ?? null;
  at.cols = grid[0]?.length ?? 0;
  at.rows = grid.length;
  return at;
}

function forEachCell(at, fn) {
  for (let r = 0; r < at.rows; r++) for (let c = 0; c < at.cols; c++) fn(at(c, r), c, r);
}

/** Bounding boxes, in tiles, of the connected areas of one kind. */
function regions(at, kind) {
  const seen = new Set();
  const found = [];
  forEachCell(at, (k, c, r) => {
    if (k !== kind || seen.has(r * 1000 + c)) return;
    const box = { c0: c, r0: r, c1: c, r1: r };
    const queue = [[c, r]];
    seen.add(r * 1000 + c);
    while (queue.length) {
      const [x, y] = queue.pop();
      box.c0 = Math.min(box.c0, x);
      box.c1 = Math.max(box.c1, x);
      box.r0 = Math.min(box.r0, y);
      box.r1 = Math.max(box.r1, y);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (at(nx, ny) !== kind || seen.has(ny * 1000 + nx)) continue;
        seen.add(ny * 1000 + nx);
        queue.push([nx, ny]);
      }
    }
    found.push(box);
  });
  return found;
}

/** A two-row band of pipe is one run: keep its upper row and any descender. */
function isPipe(at, c, r) {
  const p = (x, y) => at(x, y) === 'pipe';
  if (!p(c, r)) return false;
  const doubled = p(c, r - 1) && ((p(c - 1, r) && p(c - 1, r - 1)) || (p(c + 1, r) && p(c + 1, r - 1)));
  return !doubled || p(c, r + 1);
}

function pipeMask(at, c, r) {
  let mask = 0;
  if (isPipe(at, c, r - 1)) mask |= N;
  if (isPipe(at, c + 1, r)) mask |= E;
  if (isPipe(at, c, r + 1)) mask |= S;
  if (isPipe(at, c - 1, r)) mask |= W;
  if (mask === N || mask === S) return N | S;
  if (mask === E || mask === W) return E | W;
  return mask || (E | W);
}

/** Dappled shade under a canopy: soft leaf-shaped holes of sun. */
function drawDapple(ctx, x, y, w, h, P) {
  ctx.fillStyle = P.shadow;
  for (let py = 0; py < h; py += 2) {
    for (let px = 0; px < w; px += 2) {
      const v = Math.sin(px * 0.21 + Math.sin(py * 0.17) * 2) + Math.cos(py * 0.27 + px * 0.06) + hash(px >> 2, py >> 2, 77) * 0.9;
      const fade = Math.min(1, (h - py) / (h * 0.55));
      if (v * fade > 0.75) ctx.fillRect(x + px, y + py, 2, 2);
    }
  }
}

const roomCache = new Map();

/** Drop baked rooms and atlases, for tests and for changing the canvas factory. */
export function clearTileCaches() {
  roomCache.clear();
  atlases.clear();
}

/**
 * Bake a room's still layers. Returns `{ ground, overhead, live, cols, tileRows,
 * width, height }`, where `live` marks the cells that the renderer animates.
 * Drops cached bakes of other phases for the same room so memory stays lean (E8).
 */
export function bakeRoom(room, P = PALETTES.surface) {
  const key = `${room.id}|${P.name}`;
  const hit = roomCache.get(key);
  if (hit && hit.rows === room.ground && hit.over === room.overhead) return hit;

  // E8: drop other cached phase variants of this same room before baking a new phase.
  const prefix = `${room.id}|`;
  for (const existing of [...roomCache.keys()]) {
    if (existing.startsWith(prefix) && existing !== key) roomCache.delete(existing);
  }

  const atlas = getTileAtlas(P);
  const at = kindGrid(room.ground, room.legend);
  const width = at.cols * TILE;
  const height = at.rows * TILE;
  const ground = createSurface(width, height);
  const { ctx } = ground;
  // Live byte per tile:
  // 1 water, 2 west parapet, 3 east parapet, 4 outfall water, 5 iron grating, 6 deep shaft, 16+mask pipe.
  const live = new Uint8Array(at.cols * at.rows);
  const variant = (c, r, n) => Math.floor(hash(c, r, 17) * n);
  const solidWall = (k) => k === 'wall' || k === 'cottage';
  const isWalk = (k) => k === 'paving' || k === 'quay_stone' || k === 'courtyard_tile'
    || k === 'steps' || k === 'plaza_mosaic' || k === 'bridge_planks' || k === 'basalt_floor' || k === 'mezzanine_deck';

  // Floors first, so taller things can overlap the tiles around them.
  forEachCell(at, (k, c, r) => {
    const x = c * TILE;
    const y = r * TILE;
    if (k === 'void' || k === null) return;
    if (k === 'water' || k === 'parapet' || k === 'parapet_east') {
      live[r * at.cols + c] = k === 'parapet' ? 2 : k === 'parapet_east' ? 3 : 1;
      if (k === 'water') macroTile(ctx, atlas, 'water0', c, r, x, y);
      else macroTile(ctx, atlas, 'paving', c, r, x, y);
    } else if (k === 'outfall_water') {
      live[r * at.cols + c] = 4;
      cell(ctx, atlas, 'outfall0', x, y);
    } else if (k === 'steps' || k === 'gate') {
      const ew = (isWalk(at(c - 1, r)) || at(c - 1, r) === 'steps')
        && (isWalk(at(c + 1, r)) || at(c + 1, r) === 'steps')
        && !isWalk(at(c, r - 1)) && !isWalk(at(c, r + 1))
        && (at(c, r - 1) !== 'steps' || at(c, r + 1) !== 'steps');
      const ewForced = (at(c, r - 1) === 'town_building' || at(c, r + 1) === 'town_building')
        && (at(c - 1, r) === 'paving' || at(c + 1, r) === 'paving');
      if (ew || ewForced) {
        const up = at(c, r - 1) === 'steps';
        const dn = at(c, r + 1) === 'steps';
        cell(ctx, atlas, !up ? 'steps_ew_t' : !dn ? 'steps_ew_b' : 'steps_ew_m', x, y);
      } else {
        const l = at(c - 1, r) === k || at(c - 1, r) === 'steps';
        const rr = at(c + 1, r) === k || at(c + 1, r) === 'steps';
        cell(ctx, atlas, l && rr ? 'steps_m' : l ? 'steps_r' : rr ? 'steps_l' : 'steps_m', x, y);
      }
    } else if (k === 'quay_stone' || k === 'courtyard_tile' || k === 'pier_planks' || k === 'harbor_silt'
      || k === 'basalt_floor' || k === 'mezzanine_deck' || k === 'porch' || k === 'garden') {
      macroTile(ctx, atlas, k, c, r, x, y);
      // Pier edge stringers & sea posts over water
      if (k === 'pier_planks') {
        const b = brush(ctx, x, y);
        if (at(c - 1, r) === 'water' || at(c - 1, r) === 'pier_piling') {
          b(P.ink, 0, 0, 2, 16);
          b(P.wood[3], 1, 0, 1, 16);
          if (r % 3 === 0) { b(P.ink, 0, 4, 5, 6); b(P.wood[2], 1, 5, 3, 4); b(P.wood[3], 1, 5, 2, 1); }
        }
        if (at(c + 1, r) === 'water' || at(c + 1, r) === 'pier_piling') {
          b(P.ink, 14, 0, 2, 16);
          b(P.wood[1], 14, 0, 1, 16);
          if (r % 3 === 0) { b(P.ink, 11, 4, 5, 6); b(P.wood[2], 12, 5, 3, 4); b(P.wood[3], 12, 5, 2, 1); }
        }
        if (at(c, r + 1) === 'water' || at(c, r + 1) === 'pier_piling') {
          b(P.ink, 0, 14, 16, 2);
          b(P.wood[0], 0, 13, 16, 1);
        }
      }
    } else if (k === 'bridge_planks') {
      cell(ctx, atlas, 'bridge_planks', x, y);
      const b = brush(ctx, x, y);
      // Low footbridge rails on outer left/right edges
      if (at(c - 1, r) !== 'bridge_planks') {
        b(P.ink, 0, 0, 4, 16);
        b(P.stone[2], 1, 0, 2, 16);
        b(P.stone[3], 1, 0, 1, 16);
      }
      if (at(c + 1, r) !== 'bridge_planks') {
        b(P.ink, 12, 0, 4, 16);
        b(P.stone[2], 13, 0, 2, 16);
        b(P.stone[3], 13, 0, 1, 16);
      }
    } else if (k === 'plaza_mosaic') {
      cell(ctx, atlas, 'mosaic_tile', x, y);
    } else if (k === 'door_recess') {
      cell(ctx, atlas, 'door_recess', x, y);
    } else if (k === 'barnacle_rock' || k === 'pier_piling' || k === 'ladder_well' || k === 'door_recess_dark' || k === 'baffle_track') {
      cell(ctx, atlas, k, x, y);
    } else if (k === 'iron_grating') {
      live[r * at.cols + c] = 5;
      cell(ctx, atlas, 'iron_grating0', x, y);
    } else if (k === 'deep_shaft') {
      live[r * at.cols + c] = 6;
      cell(ctx, atlas, 'deep_shaft0', x, y);
    } else if (k === 'catwalk_rail') {
      const vert = at(c, r - 1) === 'catwalk_rail' || at(c, r + 1) === 'catwalk_rail';
      const horiz = at(c - 1, r) === 'catwalk_rail' || at(c + 1, r) === 'catwalk_rail';
      cell(ctx, atlas, vert && !horiz ? 'catwalk_rail_v' : 'catwalk_rail_h', x, y);
    } else if (k === 'basalt_wall') {
      macroTile(ctx, atlas, 'basalt_floor', c, r, x, y);
    } else {
      macroTile(ctx, atlas, 'paving', c, r, x, y);
    }
  });

  // Large Mosaic Sun-Dial Plaza compass rose
  for (const box of regions(at, 'plaza_mosaic')) {
    if (box.c1 - box.c0 >= 4 && box.r1 - box.r0 >= 4) {
      drawMosaicPlaza(ctx, box.c0 * TILE, box.r0 * TILE, (box.c1 - box.c0 + 1) * TILE, (box.r1 - box.r0 + 1) * TILE, P);
    }
  }

  // Edging where beds and porches meet the open court.
  forEachCell(at, (k, c, r) => {
    if (k !== 'garden' && k !== 'porch') return;
    const b = brush(ctx, c * TILE, r * TILE);
    const open = (kk) => kk === 'paving' || kk === 'pipe' || kk === 'steps';
    const [e0, e1, e2, e3] = k === 'garden' ? P.roof : [P.stone[0], P.stone[1], P.stone[2], P.stone[3]];
    if (open(at(c, r + 1))) {
      b(P.ink, 0, 11, 16, 5);
      for (const px of [0, 8]) {
        b(e2, px, 12, 7, 2);
        b(e3, px, 12, 7, 1);
        b(e1, px, 14, 7, 1);
        b(e0, px + 7, 12, 1, 3);
      }
    }
    if (open(at(c - 1, r))) {
      b(P.ink, 0, 0, 4, 16);
      b(e2, 1, 0, 2, 16);
      b(e3, 1, 0, 1, 16);
      b(e0, 1, 7, 2, 1);
      b(e0, 1, 15, 2, 1);
    }
    if (open(at(c + 1, r))) {
      b(P.ink, 12, 0, 4, 16);
      b(e2, 13, 0, 2, 16);
      b(e1, 14, 0, 1, 16);
      b(e0, 13, 7, 2, 1);
      b(e0, 13, 15, 2, 1);
    }
    if (open(at(c, r - 1))) {
      b(P.ink, 0, 0, 16, 3);
      b(e2, 0, 1, 16, 1);
      b(e0, 7, 1, 1, 1);
      b(e0, 15, 1, 1, 1);
    }
  });

  if (at.cols > 20) scatterCourt(ctx, atlas, at, room, P);
  if (room.id === 'calavero.city') decorateCityPipes(ctx, P);

  for (const box of regions(kindGrid(room.overhead, room.legend), 'trellis')) {
    drawDapple(ctx, box.c0 * TILE, box.r0 * TILE, (box.c1 - box.c0 + 1) * TILE, (box.r1 - box.r0 + 1) * TILE + 8, P);
  }

  // R00 Walls
  forEachCell(at, (k, c, r) => {
    if (k !== 'wall') return;
    if (solidWall(at(c, r + 1))) {
      if (at(c, r + 1) === 'wall') cell(ctx, atlas, `wall_side${variant(c, r, 4)}`, c * TILE, r * TILE);
      else cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE);
      return;
    }
    const last = r === at.rows - 1;
    cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE - (last ? 4 : 0));
  });
  forEachCell(at, (k, c, r) => {
    if (k === 'wall' && at(c - 1, r) && !solidWall(at(c - 1, r)) && at(c, r + 1) === 'wall') {
      brush(ctx, c * TILE, r * TILE)(P.shadow, -3, 0, 3, TILE);
    }
  });

  // Calavero Retaining Walls
  forEachCell(at, (k, c, r) => {
    if (k !== 'retaining_wall') return;
    const lower = at(c, r + 1) !== 'retaining_wall';
    cell(ctx, atlas, `${lower ? 'retain_bot' : 'retain_top'}${variant(c, r, 4)}`, c * TILE, r * TILE);
  });

  // Selenostat Basalt Walls
  forEachCell(at, (k, c, r) => {
    if (k !== 'basalt_wall') return;
    const south = at(c, r + 1);
    const isFront = south && south !== 'basalt_wall' && south !== 'deep_shaft';
    if (isFront) cell(ctx, atlas, `basalt_front${variant(c, r, 4)}`, c * TILE, r * TILE);
    else cell(ctx, atlas, `basalt_top${variant(c, r, 4)}`, c * TILE, r * TILE);
  });
  if (room.tileset === 'selenostat') decorateSelenostat(ctx, at, P);

  // R00 Copper Pipes
  forEachCell(at, (k, c, r) => {
    if (!isPipe(at, c, r)) return;
    const mask = pipeMask(at, c, r);
    live[r * at.cols + c] = 16 + mask;
    cell(ctx, atlas, `pipe${mask}`, c * TILE, r * TILE);
  });

  // R00 Cottage
  for (const { c0, r0, c1, r1 } of regions(at, 'cottage')) {
    const x = c0 * TILE;
    const y = r0 * TILE;
    const w = (c1 - c0 + 1) * TILE;
    const h = (r1 - r0 + 1) * TILE;
    brush(ctx)(P.shadow, x - 1, y + h, w + 4, 4);
    drawCottage(ctx, x, y, w, h, P);
  }

  // Calavero Buildings, Conservatory & Planting Beds
  bakeCityBuildings(ctx, at, room, P);
  bakeConservatory(ctx, at, P);
  bakePlantingBeds(ctx, at, P);

  decorateWalls(ctx, atlas, at, P);
  if (room.fringe) bakeSimple(ctx, atlas, kindGrid(room.fringe, room.legend));

  const over = createSurface(width, height);
  bakeOverhead(over.ctx, room, P);

  const baked = { ground: ground.canvas, overhead: over.canvas, live, cols: at.cols, tileRows: at.rows, width, height, rows: room.ground, over: room.overhead };
  roomCache.set(key, baked);
  return baked;
}

function bakeSimple(ctx, atlas, at) {
  forEachCell(at, (k, c, r) => {
    if (k === 'pipe') {
      if (isPipe(at, c, r)) cell(ctx, atlas, `pipe${pipeMask(at, c, r)}`, c * TILE, r * TILE);
    } else if (k === 'garden' || k === 'porch') macroTile(ctx, atlas, k, c, r, c * TILE, r * TILE);
  });
}

/** Flat dressing for open paving: weeds in the joints, fallen leaves, a mosaic. */
function scatterCourt(ctx, atlas, at, room, P) {
  if (/\.r00$/.test(room.id)) cell(ctx, atlas, 'rosette', 124, 178);
  forEachCell(at, (k, c, r) => {
    if (k !== 'paving') return;
    const n = hash(c, r, 201);
    const x = c * TILE + 3 + Math.floor(hash(c, r, 202) * 8);
    const y = r * TILE + 4 + Math.floor(hash(c, r, 203) * 9);
    const byWall = ['wall', 'parapet', 'parapet_east', 'garden', 'porch', 'steps', 'retaining_wall', 'town_building'].includes(at(c + 1, r) ?? '')
      || ['wall', 'parapet', 'parapet_east', 'garden', 'porch', 'steps', 'retaining_wall', 'town_building'].includes(at(c - 1, r) ?? '')
      || at(c, r + 1) === 'wall' || at(c, r + 1) === 'retaining_wall';
    if (n < (byWall ? 0.35 : 0.05)) drawTuft(ctx, x, y, P, hash(c, r, 204));
    else if (n > 0.96) {
      const b = brush(ctx, x, y);
      b(P.roof[3], 0, 0, 2, 1);
      b(P.roof[2], 1, 1, 2, 1);
    }
  });
}

/** Pots and creepers that live on solid wall tiles, out of Cheryl's way. */
function decorateWalls(ctx, atlas, at, P) {
  const nearCottage = (c) => [-1, 0, 1].some((d) => at(c + d, 1) === 'cottage');
  forEachCell(at, (k, c, r) => {
    if (k !== 'wall') return;
    const n = hash(c, r, 301);
    const side = at(c, r + 1) === 'wall';
    if (side && c === at.cols - 1 && r % 5 === 3) cell(ctx, atlas, `pot${r % 3}`, c * TILE - 1, r * TILE - 8);
    else if (!side && r === 0 && n > 0.6 && !nearCottage(c)) foliage(ctx, c * TILE + 1, 1, 15, 9 + Math.floor(n * 8), P, c + 30);
    else if (!side && r === at.rows - 1 && c % 5 === 2 && at(c + 1, r) === 'wall' && at(c - 1, r) === 'wall') {
      cell(ctx, atlas, `pot${c % 3}`, c * TILE - 1, r * TILE - 15);
    }
  });
}

/** Beams and fig canopy over each trellis area. */
export function drawTrellis(ctx, x, top, w, h, P) {
  const y = top - 10;
  const depth = Math.min(26, h);
  const b = brush(ctx, x, y);
  const beam = (bx, by, bw) => {
    b(P.ink, bx, by, bw, 6);
    b(P.wood[3], bx + 1, by + 1, bw - 2, 1);
    b(P.wood[2], bx + 1, by + 2, bw - 2, 2);
    b(P.wood[1], bx + 1, by + 4, bw - 2, 1);
    for (let i = 6; i < bw - 6; i += 11) b(P.wood[1], bx + i, by + 2, 4, 1);
  };
  beam(-4, -10, w + 8);
  for (let rx = 5; rx < w - 4; rx += 15) {
    b(P.ink, rx - 1, -12, 5, depth + 12);
    b(P.wood[3], rx, -11, 1, depth + 10);
    b(P.wood[2], rx + 1, -11, 1, depth + 10);
    b(P.wood[1], rx + 2, -11, 1, depth + 10);
  }
  beam(-5, depth - 9, w + 10);
  const clumps = Math.round(w / 9);
  for (let i = 0; i < clumps; i++) {
    const cw = 15 + Math.floor(hash(i, 402) * 11);
    const cx = x - 7 + Math.floor((i / clumps) * (w + 4));
    const cy = y - 15 + Math.floor(hash(i, 401) * 9);
    foliage(ctx, cx, cy, cw, 11 + Math.floor(hash(i, 403) * 6), P, i + 50);
  }
  for (const [fx, fy, fw, fh, s] of [[-7, 7, 20, 14, 1], [0.27, 11, 15, 10, 2], [0.55, 12, 18, 10, 3], [0.88, 8, 20, 15, 4]]) {
    foliage(ctx, x + Math.round(Math.abs(fx) < 1 ? fx * w : fx), y + fy, fw, fh, P, s + 90);
  }
  for (let i = 0; i < 6; i++) {
    const fx = Math.floor(((i + 0.4) / 6) * w);
    const fy = [2, 14, -4, 15, 4, 12][i];
    b(P.ink, fx, fy, 4, 5);
    b('#5e3859', fx + 1, fy + 1, 2, 3);
    b('#a06a94', fx + 1, fy + 1, 1, 1);
  }
}

/** Sunlit arched limestone passage spanning the Arched Lane (cols 61-65, row 34). */
function drawAlleyArch(ctx, x, y, w, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 0, w, 14);
  b(P.stone[2], 1, 1, w - 2, 11);
  b(P.stone[3], 1, 1, w - 2, 3);
  b(P.stone[0], 1, 11, w - 2, 2);
  // Vaulted keystone & voussoirs
  for (let px = 4; px < w - 4; px += 8) b(P.stone[1], px, 4, 1, 7);
  b(P.ink, (w >> 1) - 4, -1, 8, 13);
  b(P.stone[3], (w >> 1) - 3, 0, 6, 11);
  b(P.stone[1], (w >> 1) + 2, 1, 1, 10);
}

function bakeOverhead(ctx, room, P) {
  const at = kindGrid(room.overhead, room.legend);
  for (const { c0, r0, c1, r1 } of regions(at, 'trellis')) {
    drawTrellis(ctx, c0 * TILE, r0 * TILE, (c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE, P);
  }
  // Overhead stone archway framing the Arched Lane into Mosaic Plaza (calavero.city)
  if (room.id === 'calavero.city') {
    drawAlleyArch(ctx, 61 * TILE, 33 * TILE + 8, 5 * TILE, P);
  }
}

/** Animated bay, outfall, parapet, grating or deep shaft cell. Coordinates are screen pixels. */
export function drawWaterCell(ctx, atlas, kind, col, row, dx, dy, tick) {
  if (kind === 'outfall') {
    const frame = Math.floor(tick / 6) % 4;
    cell(ctx, atlas, `outfall${frame}`, dx, dy);
    return;
  }
  if (kind === 'grating') {
    const frame = [0, 1, 2, 1][Math.floor(tick / 28) % 4];
    cell(ctx, atlas, `iron_grating${frame}`, dx, dy);
    return;
  }
  if (kind === 'shaft') {
    const frame = Math.floor((tick + col * 11 + row * 17) / 48) % 2;
    cell(ctx, atlas, `deep_shaft${frame}`, dx, dy);
    return;
  }
  const frame = Math.floor(tick / 14) % 4;
  macroTile(ctx, atlas, `water${frame}`, col, row, dx, dy);
  if (kind === 'parapet') {
    const c = atlas.cells.parapet;
    ctx.drawImage(atlas.canvas, c.x, c.y + ((row * TILE) % c.h), 16, TILE, dx + 10, dy, 16, TILE);
  } else if (kind === 'parapet_east') {
    const c = atlas.cells.parapet_east;
    ctx.drawImage(atlas.canvas, c.x, c.y + ((row * TILE) % c.h), 16, TILE, dx - 10, dy, 16, TILE);
  }
}
