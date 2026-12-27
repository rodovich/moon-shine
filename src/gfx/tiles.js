// Tileset atlas and room baking.
//
// Every tile is drawn once per palette into an atlas, and a room's still layers
// are assembled once from that atlas into room-sized canvases. Per frame the
// renderer only copies: one ground image, the visible animated cells, one overhead image.
import { createSurface } from './surface.js';
import { PALETTES, glasshouseFor } from './palette.js';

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

/** A hex colour `t` of the way from one to another. */
const tint = (from, to, t) => `#${[1, 3, 5].map((i) => {
  const [a, b] = [from, to].map((color) => parseInt(color.slice(i, i + 2), 16));
  return Math.round(a + (b - a) * t).toString(16).padStart(2, '0');
}).join('')}`;

// Row, start and length of each swell, staggered so that no two neighbours line up.
const SWELLS = [
  [2, 5, 27], [5, 41, 14], [10, 24, 35], [14, 3, 12], [18, 46, 24], [22, 14, 18], [27, 33, 30],
  [31, 6, 15], [35, 52, 26], [39, 22, 20], [44, 40, 33], [47, 12, 11], [52, 58, 28], [56, 29, 16], [60, 48, 13],
];
// Row, start, length and brightest frame of each glint.
const GLINTS = [[3, 14, 3, 0], [11, 49, 2, 2], [19, 58, 4, 1], [28, 40, 2, 3], [36, 1, 3, 2], [45, 60, 2, 0], [53, 10, 4, 3], [57, 36, 2, 1]];

/** Bay water, one of four frames. Long low swells rock a pixel or two each way, and a few catch the light. */
function paintWater(ctx, P, frame) {
  const b = brush(ctx);
  const [deep, mid, lit, foam] = P.sea;
  // The copper sea of the Change has colours further apart than the others, so it is held closer to its middle.
  const calm = P.name === 'changed' ? 0.5 : 1;
  const trough = tint(mid, deep, 0.5 * calm);
  const crest = tint(mid, lit, 0.5 * calm);
  const glint = tint(mid, foam, 0.75 * calm);
  // Whatever runs off the east edge of the macro tile comes back on the west, so that no seam shows.
  const run = (color, x, y, w) => {
    const left = x % MACRO;
    const first = Math.min(w, MACRO - left);
    b(color, left, y % MACRO, first);
    if (w > first) b(color, 0, y % MACRO, w - first);
  };
  b(mid, 0, 0, MACRO, MACRO);
  SWELLS.forEach(([y, x, w], i) => {
    const left = x + [0, 1, 2, 1][(frame + i) % 4];
    const third = Math.floor(w / 3);
    if (w < 17) {
      run(crest, left, y + 1, w);
      run(trough, left + 3, y + 2, w - 4);
      return;
    }
    run(crest, left, y + 1, third);
    run(crest, left + third, y, w - third * 2);
    run(crest, left + w - third, y + 1, third);
    run(trough, left + third - 1, y + 2, w - third);
    if (w > 22) run(trough, left + third + 4, y + 3, third);
  });
  for (const [y, x, w, on] of GLINTS) {
    if (frame === on) run(glint, x, y, w);
    else if (frame === (on + 1) % 4) run(glint, x + 1, y, 1);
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
  const [groutCorner, grout, face, lip] = P.paving;
  const [g0, g1, g2] = P.seaGlass;
  b(grout, 0, 0, MACRO, MACRO);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const x = tx * 16;
      const y = ty * 16;
      b(groutCorner, x, y, 1, 1);
      b(face, x + 1, y + 1, 14, 14);
      b(lip, x + 1, y + 1, 13, 1);
      b(lip, x + 1, y + 1, 1, 13);
      b(grout, x + 2, y + 14, 13, 1);
      b(grout, x + 14, y + 2, 1, 13);
      // Restrained glazed diamond motif so characters and props read cleanly over the floor.
      if ((tx + ty) % 2 === 0) {
        b(g1, x + 7, y + 5, 2, 6);
        b(g1, x + 5, y + 7, 6, 2);
        b(g2, x + 7, y + 7, 2, 2);
      } else {
        b(g0, x + 7, y + 7, 2, 2);
        b(lip, x + 7, y + 6, 2, 1);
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

const WET_SILT = ['#2e2f26', '#45432f', '#565139', '#6b6547'];
const SHALLOWS = [['#3f3636', '#574842', '#6a564a', '#84695a'], ['#4a3344', '#58394c', '#643f50', '#724a56']];
const KELP = ['#1f4a3c', '#2f6b4a', '#58a070'];

/** Which of the four WET_SILT tones the sea-bed has at a room pixel. It repeats every MACRO. */
function siltTone(x, y) {
  const a = (Math.PI * 2) / MACRO; // whole turns only, so the pattern meets itself
  const bend = Math.sin(x * a) * 2.2 + Math.sin(x * a * 2 + 1.3) * 1.1;
  const ripple = Math.sin((y + bend) * a * 8);
  const patch = Math.sin(x * a + Math.cos(y * a) * 1.4) + Math.cos(y * a * 2 + Math.sin(x * a) * 1.2);
  const d = (dither(x, y) - 0.5) * 0.5;
  const tone = patch + d > 0.55 ? 2 : 1;
  return patch + d > -0.35 ? tone + (ripple > 0.72 ? 1 : ripple < -0.7 ? -1 : 0) : tone;
}

/** Wet olive harbor silt: broken ripples the tide left, each with a glint on its crest. */
function paintSilt(ctx, P) {
  const b = brush(ctx);
  for (let y = 0; y < MACRO; y++) for (let x = 0; x < MACRO; x++) b(WET_SILT[siltTone(x, y)], x, y);
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(hash(i, 301) * 56);
    const y = Math.floor(hash(i, 302) * MACRO);
    b(P.silt[3], x, y, 3 + (i % 4), 1);
    if (i % 3 === 0) b(P.sea[3], x + 1, y, 2, 1);
    if (i % 5 === 0) b('#fff0c0', x + 1, y, 1, 1);
  }
  // Worm casts.
  for (let i = 0; i < 7; i++) {
    const x = 2 + Math.floor(hash(i, 303) * 58);
    const y = 2 + Math.floor(hash(i, 304) * 58);
    b(WET_SILT[0], x, y + 1, 3, 1);
    b(P.silt[3], x, y, 2, 1);
  }
}

/** Barnacle-crusted boulder with weed on its shoulder. It stands on whatever is under it. */
function paintBarnacleRock(ctx, P, v = 0) {
  const b = brush(ctx);
  const cx = v ? 8 : 7;
  disc(ctx, 8, 12, 8, 4, WET_SILT[0]);
  disc(ctx, cx + 1, 8, 7, 7, P.ink);
  disc(ctx, cx + 1, 8, 6, 6, (x, y) => (x + y * 1.4 < -4 ? P.slate[3] : x + y * 1.4 < 1 ? P.slate[2] : x + y < 6 ? P.slate[1] : P.slate[0]));
  b(P.ink, cx + (v ? 3 : -1), 6, 1, 5);
  b(P.slate[0], cx + (v ? 4 : 0), 9, 1, 3);
  for (let i = 0; i < 6; i++) b(KELP[i % 2 ? 1 : 2], v ? 3 + i : 13 - i, 3 + ((i * 5) % 4), 1, 2 + (i % 3));
  for (const [x, y] of v ? [[4, 9], [6, 11], [10, 10], [12, 8]] : [[4, 5], [8, 10], [10, 11], [5, 11]]) {
    b('#e8dcc8', x, y, 2, 2);
    b(P.ink, x + 1, y + 1);
  }
  b(P.sea[3], 3, 14, 4, 1);
}

/** Tarred pier post, bared to its foot: weed at the old waterline and barnacles below it. */
function paintPierPiling(ctx, P) {
  const b = brush(ctx);
  disc(ctx, 8, 14, 7, 2, WET_SILT[0]);
  b(P.ink, 2, 0, 12, 15);
  b(P.wood[1], 3, 0, 10, 14);
  b(P.wood[2], 4, 0, 4, 14);
  b(P.wood[3], 5, 0, 1, 14);
  b(P.wood[0], 10, 0, 3, 14);
  b(P.iron[0], 3, 1, 10, 2);
  b(P.iron[3], 4, 1, 4, 1);
  for (let i = 0; i < 10; i++) {
    const n = 2 + ((i * 7) % 5);
    b(KELP[i % 3], 3 + i, 5, 1, n);
  }
  for (const [x, y] of [[3, 9], [5, 11], [8, 9], [10, 11], [11, 8], [7, 12]]) {
    b('#e8dcc8', x, y, 2, 2);
    b(P.ink, x + 1, y + 1);
  }
}

/**
 * Context-aware pier substructure over exposed harbor silt: spaced structural pilings,
 * heavy timber deck fascia, dark under-pier shadow cavity, and diagonal cross-bracing,
 * with no protruding pilings north of the T-head shoulders.
 */
function paintPierUnder(ctx, atlas, at, c, r, P) {
  void atlas;
  const x0 = c * TILE;
  const y0 = r * TILE;
  const b = brush(ctx, x0, y0);
  const deckN = at(c, r - 1) === 'pier_planks';
  const deckS = at(c, r + 1) === 'pier_planks';
  const deckE = at(c + 1, r) === 'pier_planks';
  const deckW = at(c - 1, r) === 'pier_planks';

  const drawSlimPost = (px, py, ph) => {
    disc(ctx, x0 + px + 4, y0 + py + ph, 5, 2, WET_SILT[0]);
    b(P.ink, px, py, 8, ph + 1);
    b(P.wood[1], px + 1, py, 6, ph);
    b(P.wood[2], px + 2, py, 3, ph);
    b(P.wood[3], px + 2, py, 1, ph);
    b(P.wood[0], px + 5, py, 2, ph);
    // Iron tie-strap near deck beam
    b(P.iron[0], px + 1, py + 2, 6, 2);
    b(P.iron[3], px + 2, py + 2, 2, 1);
    // Trailing tide-line kelp & barnacles
    for (let i = 0; i < 6; i++) {
      const len = 2 + ((c * 3 + r + i * 5) % 4);
      b(KELP[(i + c) % 3], px + 1 + i, py + 5, 1, Math.min(len, Math.max(1, ph - 6)));
    }
    for (const [bx, by] of [[1, ph - 5], [4, ph - 4], [2, ph - 3]]) {
      if (by > 4 && by + 2 < ph + 1) {
        b('#e8dcc8', px + bx, py + by, 2, 2);
        b(P.ink, px + bx + 1, py + by + 1);
      }
    }
  };

  // North of the T-head shoulders: never draw protruding pilings; tuck a subtle fender & shadow along the deck edge.
  if (deckS) {
    b(P.shadow, 0, 12, 16, 4);
    b(P.ink, 0, 14, 16, 2);
    b(P.wood[0], 0, 15, 16, 1);
    if (deckE) {
      // Inner elbow west of pier stem: dark shadow hugging stem & knee brace
      b(P.shadow, 10, 0, 6, 14);
      b(P.ink, 13, 0, 3, 15);
      b(P.wood[1], 14, 0, 2, 14);
      for (let i = 0; i < 5; i++) {
        b(P.ink, 13 - i, 9 + i, 2, 2);
        b(P.wood[1], 13 - i, 10 + i, 1, 1);
      }
    } else if (deckW) {
      // Inner elbow east of pier stem
      b(P.shadow, 0, 0, 6, 14);
      b(P.ink, 0, 0, 3, 15);
      b(P.wood[1], 0, 0, 2, 14);
      for (let i = 0; i < 5; i++) {
        b(P.ink, 1 + i, 9 + i, 2, 2);
        b(P.wood[1], 2 + i, 10 + i, 1, 1);
      }
    }
    return;
  }

  // South front of T-head: dark under-pier shadow bay, deck fascia, X cross-bracing, and spaced structural pilings.
  if (deckN) {
    // Deep under-pier shadow cavity & horizontal deck skirt beam
    b('#0e141a', 0, 2, 16, 6);
    b(P.shadow, 0, 8, 16, 4);
    b(WET_SILT[0], 0, 11, 16, 2);
    b(P.ink, 0, 0, 16, 3);
    b(P.wood[1], 0, 0, 16, 2);
    b(P.wood[2], 0, 0, 16, 1);
    // Diagonal timber X cross-bracing inside the shadowed bay
    for (let i = 0; i < 10; i++) {
      const y = 3 + i;
      const x1 = 1 + Math.round((i * 12) / 9);
      const x2 = 13 - Math.round((i * 12) / 9);
      b(P.ink, x1 - 1, y, 3, 1);
      b(P.wood[0], x1, y, 2, 1);
      b(P.ink, x2 - 1, y, 3, 1);
      b(P.wood[1], x2, y, 1, 1);
    }
    // Spaced structural pilings at key bays (cols 60, 62, 65, 67)
    if (c === 60 || c === 62 || c === 65 || c === 67) {
      drawSlimPost(4, 1, 13);
    }
    return;
  }

  // West flank of pier stem or T-head
  if (deckE) {
    b(P.shadow, 8, 0, 8, 16);
    b('#0e141a', 12, 0, 4, 16);
    b(P.ink, 13, 0, 3, 16);
    b(P.wood[1], 14, 0, 2, 16);
    if (r % 2 === 0) {
      drawSlimPost(6, 1, 13);
    } else {
      // Diagonal side brace between spaced pilings
      for (let i = 0; i < 7; i++) {
        b(P.ink, 13 - i, 3 + i, 2, 2);
        b(P.wood[1], 13 - i, 4 + i, 1, 1);
      }
    }
    return;
  }

  // East flank of pier stem or T-head
  if (deckW) {
    b(P.shadow, 0, 0, 8, 16);
    b('#0e141a', 0, 0, 4, 16);
    b(P.ink, 0, 0, 3, 16);
    b(P.wood[1], 0, 0, 2, 16);
    if (r % 2 === 0) {
      drawSlimPost(2, 1, 13);
    } else {
      for (let i = 0; i < 7; i++) {
        b(P.ink, 1 + i, 3 + i, 2, 2);
        b(P.wood[1], 2 + i, 4 + i, 1, 1);
      }
    }
    return;
  }

  // Outer SW / SE corners of the T-head: keep silt open with a tidy corner brace & shadow tucked to the pier.
  if (at(c + 1, r - 1) === 'pier_planks') {
    b(P.shadow, 10, 0, 6, 11);
    b(P.ink, 12, 0, 4, 4);
    b(P.wood[1], 13, 0, 3, 2);
    for (let i = 0; i < 5; i++) {
      b(P.ink, 14 - i, 2 + i, 2, 2);
      b(P.wood[0], 14 - i, 3 + i, 1, 1);
    }
  } else if (at(c - 1, r - 1) === 'pier_planks') {
    b(P.shadow, 0, 0, 6, 11);
    b(P.ink, 0, 0, 4, 4);
    b(P.wood[1], 0, 0, 3, 2);
    for (let i = 0; i < 5; i++) {
      b(P.ink, i, 2 + i, 2, 2);
      b(P.wood[0], i + 1, 3 + i, 1, 1);
    }
  }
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

/** Heavy riveted iron & brass industrial catwalk railing (4-bit mask: N=1, E=2, S=4, W=8). */
function paintCatwalkRail(ctx, P, mask) {
  const m = typeof mask === 'boolean' ? (mask ? 5 : 10) : (mask & 15);
  const b = brush(ctx);
  b(P.basalt[0], 0, 0, 16, 16);
  if (m === 10) {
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
    return;
  }
  if (m === 5) {
    b(P.ink, 5, 0, 6, 16);
    b(P.basalt[2], 6, 0, 4, 16);
    b(P.brass[2], 7, 0, 2, 16);
    b(P.brass[3], 7, 0, 1, 16);
    for (const y of [2, 10]) {
      b(P.ink, 4, y, 8, 3);
      b(P.basalt[3], 5, y + 1, 6, 1);
    }
    return;
  }
  const [n, e, s, w] = [Boolean(m & 1), Boolean(m & 2), Boolean(m & 4), Boolean(m & 8)];
  // Connected vertical arms (stopping flush at the center post).
  if (n) {
    b(P.ink, 5, 0, 6, 11);
    b(P.basalt[2], 6, 0, 4, 10);
    b(P.brass[2], 7, 0, 2, 10);
    b(P.brass[3], 7, 0, 1, 10);
  }
  if (s) {
    b(P.ink, 5, 5, 6, 11);
    b(P.basalt[2], 6, 6, 4, 10);
    b(P.brass[2], 7, 6, 2, 10);
    b(P.brass[3], 7, 6, 1, 10);
  }
  // Connected horizontal arms (stopping flush at the center post -- never overshooting!).
  if (w) {
    b(P.ink, 0, 2, 11, 5);
    b(P.brass[3], 0, 3, 10, 1);
    b(P.brass[2], 0, 4, 10, 2);
    b(P.ink, 0, 10, 11, 3);
    b(P.basalt[3], 0, 11, 10, 1);
  }
  if (e) {
    b(P.ink, 5, 2, 11, 5);
    b(P.brass[3], 6, 3, 10, 1);
    b(P.brass[2], 6, 4, 10, 2);
    b(P.ink, 5, 10, 11, 3);
    b(P.basalt[3], 6, 11, 10, 1);
  }
  // Center riveted newel post / stanchion joining any corner, T-junction, or terminal end.
  b(P.ink, 5, 2, 6, s ? 14 : 12);
  b(P.basalt[2], 6, 6, 4, s ? 10 : 7);
  b(P.basalt[3], 7, 6, 2, s ? 10 : 6);
  if (s) {
    b(P.brass[2], 7, 6, 2, 10);
    b(P.brass[3], 7, 6, 1, 10);
  }
  // Brass corner/end cap on the stanchion crown, merging cleanly into horizontal & north rails.
  b(P.brass[3], 6, 3, 4, 1);
  b(P.brass[2], 6, 4, 4, 2);
  if (n) { b(P.brass[2], 7, 0, 2, 6); b(P.brass[3], 7, 0, 1, 5); }
  if (w) { b(P.brass[3], 0, 3, 8, 1); b(P.brass[2], 0, 4, 8, 2); }
  if (e) { b(P.brass[3], 8, 3, 8, 1); b(P.brass[2], 8, 4, 8, 2); }
  b(P.brass[3], 7, 3, 1, 1);
  b(P.brass[0], 8, 5, 1, 1);
  // Lower bracket collar where a horizontal bar meets the stanchion.
  if (w || e) {
    b(P.ink, 4, 10, 8, 3);
    b(P.basalt[3], 5, 11, 6, 1);
  }
}

/** Empty recessed ladder well in mezzanine lip (no pre-baked rungs; outer caution lips added per-room). */
function paintLadderWell(ctx, P) {
  const b = brush(ctx);
  b(P.basalt[0], 0, 0, 16, 16);
  b('#090e18', 0, 2, 16, 14);
  // Top deck threshold lip & recessed drop shadow inside the empty well.
  b(P.basalt[2], 0, 0, 16, 2);
  b(P.basalt[3], 0, 0, 16, 1);
  b('#05070c', 0, 3, 16, 13);
  b('#0c121e', 1, 4, 14, 10);
  // Recessed wall-bracket sockets on the back face waiting for the folded ladder to drop.
  for (const bx of [3, 11]) {
    b(P.basalt[1], bx, 5, 2, 3);
    b(P.basalt[2], bx, 5, 1, 2);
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

/** The pit under U02's forks, in room pixels. */
export const ORGAN_PIT = { x: 96, y: 192, w: 224, h: 64 };
/** Bell mouths in front of the pipes: [centre x, centre y, half-width, half-height]. */
const ORGAN_BELLS = [[29, 50, 14, 6], [77, 51, 12, 5], [120, 52, 10, 5], [158, 54, 9, 4], [192, 55, 7, 3]];

/**
 * The gallery's resonators, sunk in its pit: a rank of bronze pipes, long in the west and short in the
 * east, behind five bell mouths. `lit` paints only the cyan that the true chord raises on their lips.
 */
export function paintOrganPit(ctx, lit = false) {
  const { w: pitW, h: pitH } = ORGAN_PIT;
  const b = brush(ctx);
  const [deep, dark, mid, bright, lip] = ['#140f0e', '#241a12', '#3a2a18', '#553f22', '#745730'];
  if (!lit) {
    b('#05070c', 0, 0, pitW, pitH);
    b('#0c121e', 0, 0, pitW, 4); // the far wall of the pit, under its rail
    b('#090e18', 0, 4, pitW, 2);
    for (const y of [22, 44]) b('#0b121e', 0, y, pitW, 2);
  }
  for (let x = 5; x < pitW - 8;) {
    const k = x / pitW;
    const w = 2 * Math.round(8 - 4 * k);
    const top = Math.round(9 + 27 * k);
    const mouth = top + 11 + Math.round(5 * (1 - k));
    if (lit) {
      b('#4ed8e6', x + 2, top - 2, w - 4, 1);
      b('#1d7a91', x + 1, top - 1, 1, 2);
      b('#1d7a91', x + w - 2, top - 1, 1, 2);
      for (let y = top + 3; y < pitH - 14; y++) if (dither(x, y) > (y - top) / 40) b('#1d7a91', x + 2, y);
      b('#1d7a91', x + 3, mouth + 3, w - 6, 1);
    } else {
      for (let y = top; y < pitH; y++) {
        for (let i = 0; i < w; i++) {
          // Round in section, and lost in the dark on the way down.
          const u = (i + 0.5) / w;
          const tone = 3.4 - Math.abs(u - 0.3) * 5 - ((y - top) / (pitH - top)) * 1.7 + (dither(x + i, y) - 0.5) * 0.7;
          b(tone > 2.6 ? bright : tone > 1.5 ? mid : tone > 0.3 ? dark : deep, x + i, y);
        }
      }
      disc(ctx, x + w / 2, top, w / 2, 3, lip);
      disc(ctx, x + w / 2, top, w / 2 - 1, 2, '#05070c');
      b('#05070c', x + 2, mouth, w - 4, 3); // the speaking mouth, with its lower lip
      b(lip, x + 3, mouth + 3, w - 6, 1);
    }
    x += w + 3;
  }
  for (const [cx, cy, rx, ry] of ORGAN_BELLS) {
    if (lit) {
      disc(ctx, cx, cy, rx, ry, (x, y) => ((x / rx) ** 2 + (y / ry) ** 2 > 0.72 && y < 0 ? '#4ed8e6' : null));
      continue;
    }
    for (let y = cy; y < pitH; y++) {
      const half = Math.max(3, Math.round(rx - (y - cy) * 1.4));
      b('#05070c', cx - half - 1, y, half * 2 + 2, 1);
      b(dark, cx - half, y, half * 2, 1);
      b(mid, cx - half + 1, y, Math.round(half * 0.7), 1);
    }
    disc(ctx, cx, cy, rx + 1, ry + 1, '#05070c');
    disc(ctx, cx, cy, rx, ry, (x, y) => (x + y * 2 < 0 ? lip : bright));
    disc(ctx, cx, cy, rx - 2, ry - 1, dark);
    disc(ctx, cx, cy + 1, rx - 4, Math.max(1, ry - 3), '#05070c');
  }
}

/** Lay the resonators in U02's pit, and take its cells off the live list so that they stay in view. */
function bakeOrganPit(ctx, at, live) {
  const { x, y, w, h } = ORGAN_PIT;
  const pit = createSurface(w, h);
  paintOrganPit(pit.ctx);
  ctx.drawImage(pit.canvas, x, y);
  forEachCell(at, (k, c, r) => { if (k === 'deep_shaft') live[r * at.cols + c] = 0; });
}

/** Polished basalt rotunda floor. The brass rings are laid over it once the room is known. */
function paintOpticalFloor(ctx, P) {
  const b = brush(ctx);
  const [b0, , b2] = P.basalt;
  b(b0, 0, 0, MACRO, MACRO);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const x = c * 32;
      const y = r * 32;
      b((r + c) & 1 ? '#121a29' : '#162033', x, y, 31, 31);
      // A soft diagonal sheen: the slabs are polished, unlike the corridors.
      for (let py = 1; py < 30; py++) {
        for (let px = 1; px < 30; px++) {
          const v = 1 - Math.abs(px + py - 24 - c * 6) / 9;
          if (v > dither(px, py) + 0.25) b('#1f2c42', x + px, y + py);
        }
      }
      b('#25334a', x, y, 31, 1);
      b('#25334a', x, y, 1, 31);
      b(P.brass[1], x + 31, y + 31, 1, 1);
      b(b2, x + 2, y + 2, 1, 1);
    }
  }
}

/** Industrial basalt treads with riveted brass nosing. `ew` treads climb eastward. */
function paintBasaltSteps(ctx, P, ew) {
  const b = brush(ctx);
  // Paint along one axis; the other orientation only swaps the coordinates.
  const t = (color, along, across, len, wide) => (ew ? b(color, along, across, len, wide) : b(color, across, along, wide, len));
  const [b0, b1, b2, b3] = P.basalt;
  for (const [i, at] of [0, 8].entries()) {
    t(P.ink, at, 0, 1, 16);
    t(P.brass[3], at + 1, 0, 1, 16);
    t(P.brass[1], at + 2, 0, 1, 16);
    t(b3, at + 3, 0, 1, 16);
    t(b2, at + 4, 0, 2, 16);
    t(b1, at + 6, 0, 1, 16);
    t(b0, at + 7, 0, 1, 16);
    for (const across of [2, 7, 12]) t(P.brass[0], at + 1, across + i, 1, 1);
    t(b1, at + 4, 4 + i * 5, 1, 3);
  }
}

/** Flooded sump: emerald-indigo brine with slow ripples that catch the lamps. */
function paintBrine(ctx, P, frame) {
  const b = brush(ctx);
  const phase = (frame / 4) * Math.PI * 2;
  for (let y = 0; y < MACRO; y++) {
    for (let x = 0; x < MACRO; x++) {
      const u = (x / MACRO) * Math.PI * 2;
      const v = (y / MACRO) * Math.PI * 2;
      const w = Math.sin(v * 4 + Math.sin(u * 2) * 1.4 + phase) + 0.6 * Math.sin(u * 3 - v * 2 - phase);
      const d = (dither(x, y) - 0.5) * 0.5;
      b(w + d > 1.25 ? '#1c6a64' : w + d > 0.45 ? '#12464f' : w + d > -0.7 ? '#0f2f42' : '#121f3a', x, y);
    }
  }
  for (let i = 0; i < 14; i++) {
    const beat = (Math.floor(hash(i, 71) * 4) + frame) % 4;
    if (beat === 3) continue;
    const x = Math.floor(hash(i, 72) * (MACRO - 9));
    const y = Math.floor(hash(i, 73) * MACRO);
    const len = [3, 8, 5][beat];
    b(beat === 1 ? '#5fc4ae' : '#2d8a80', x, y, len, 1);
    if (beat === 1 && i % 3 === 0) b(P.lunar[3], x + 3, y, 2, 1);
  }
}

/** U05: basalt slabs the tide has only just let go of, streaked with olive silt and kelp. */
function paintKelpSilt(ctx, P) {
  paintBasaltFloor(ctx, P);
  const b = brush(ctx);
  const a = (Math.PI * 2) / MACRO;
  for (let y = 0; y < MACRO; y++) {
    for (let x = 0; x < MACRO; x++) {
      // Whole turns only, so the drifts meet themselves at the edge of the macro tile.
      const v = Math.sin(y * a * 2 + Math.sin(x * a) * 1.6) + 0.7 * Math.sin(x * a * 2 - y * a + 1.1);
      const d = (dither(x, y) - 0.5) * 0.6;
      if (v + d > 0.85) b(WET_SILT[2], x, y);
      else if (v + d > 0.25) b(WET_SILT[1], x, y);
      else if (v + d > -0.15) b(WET_SILT[0], x, y);
    }
  }
  // Wet sheen along the crest of each drift.
  for (let i = 0; i < 22; i++) {
    const x = Math.floor(hash(i, 711) * 56);
    const y = Math.floor(hash(i, 712) * MACRO);
    b(i % 3 ? P.silt[3] : '#5fc4ae', x, y, 2 + (i % 4), 1);
    if (i % 4 === 0) b(P.lunar[3], x + 1, y);
  }
  // Strands combed one way by the ebb.
  for (let i = 0; i < 11; i++) {
    const x0 = Math.floor(hash(i, 713) * 44);
    const y0 = 3 + Math.floor(hash(i, 714) * 56);
    const n = 9 + Math.floor(hash(i, 715) * 10);
    for (let j = 0; j < n; j++) {
      const y = y0 + Math.round(Math.sin(j / 2.6 + i) * 1.5);
      b('#0d1a16', x0 + j, y + 1);
      b(KELP[j % 5 === 2 ? 2 : i % 2], x0 + j, y);
      if (j % 4 === 1) b(KELP[1], x0 + j, y - 1);
    }
  }
}

// Honey limestone as lamplight finds it underground, shadow to highlight.
const HONEY = ['#2c2430', '#574438', '#8a6a48', '#c09a66', '#e6c890'];
const SLATE_BED = ['#1a2130', '#2b3546', '#455268', '#66758a'];

/** Bedded limestone: honey courses with slate seams, continuous across the whole macro tile. */
function cavernTone(x, y) {
  const a = (Math.PI * 2) / MACRO;
  const bend = Math.sin(x * a) * 3 + Math.sin(x * a * 3 + 1.7) * 1.3;
  const bed = (((y + bend) % 16) + 16) % 16;
  const course = Math.floor((((y + bend) % MACRO) + MACRO) % MACRO / 16);
  const v = bed / 16 + (dither(x, y) - 0.5) * 0.3 + Math.sin(x * a * 4 + course * 2) * 0.12;
  const ramp = course === 2 ? SLATE_BED : HONEY;
  if (bed < 1.1) return ramp[0];
  return v < 0.28 ? ramp[3] : v < 0.62 ? ramp[2] : ramp[1];
}

/** U06: the raw rock over your head, kept dark so that the vault reads as the lit place. */
function paintCavernTop(ctx) {
  const b = brush(ctx);
  const dim = { [HONEY[3]]: '#5e4b3e', [HONEY[2]]: '#453a38', [HONEY[1]]: '#332c33', [SLATE_BED[3]]: '#3b475a', [SLATE_BED[2]]: '#2b3546', [SLATE_BED[1]]: '#202837' };
  for (let y = 0; y < MACRO; y++) for (let x = 0; x < MACRO; x++) { const c = cavernTone(x, y); b(dim[c] ?? c, x, y); }
  // Chisel marks, where the 1866 crew squared off what the sea had started.
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(hash(i, 721) * 58);
    const y = Math.floor(hash(i, 722) * 60);
    for (let j = 0; j < 4; j++) b(j ? '#241f2a' : '#7a6248', x + j, y + 3 - j);
  }
}

/** The carved face under that rock, with a rounded sea-worn lip and a shadow at its foot. */
function paintCavernFront(ctx, P, v) {
  const b = brush(ctx);
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 16; x++) {
      const c = cavernTone(x + v * 16, y + v * 13);
      b(y < 2 ? HONEY[4] : y === 2 ? HONEY[3] : c, x, y);
    }
  }
  // Flutes run by water, each lit on its west side.
  for (let i = 0; i < 3; i++) {
    const x = 1 + i * 5 + Math.floor(hash(v, i, 723) * 3);
    const h = 9 + Math.floor(hash(v, i, 724) * 7);
    b(HONEY[0], x + 1, 4, 1, h);
    b(HONEY[4], x, 4, 1, h - 3);
  }
  b(P.ink, 0, 0, 16, 1);
  if (v === 1) b(SLATE_BED[3], 5, 12, 6, 1);
  if (v === 2) { b('#5fc4ae', 11, 6, 1, 8); b(P.lunar[3], 11, 6); } // a seep
  b(HONEY[0], 0, 18, 16, 2);
  b(P.shadow, 0, 20, 16, 3);
}

/** U06: the arch's own floor, dished and polished by ten thousand years of sea. */
function paintArchStone(ctx, P) {
  const b = brush(ctx);
  const a = (Math.PI * 2) / MACRO;
  for (let y = 0; y < MACRO; y++) {
    for (let x = 0; x < MACRO; x++) {
      const v = Math.sin(x * a + Math.sin(y * a * 2) * 1.2) + Math.sin(y * a * 2 + Math.cos(x * a * 2) * 0.9);
      const d = (dither(x, y) - 0.5) * 0.7;
      b(v + d > 0.95 ? '#a5865e' : v + d > -0.5 ? '#8d714f' : '#775e45', x, y);
    }
  }
  // Scallops the current left, bright at the lip.
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(hash(i, 731) * 52);
    const y = Math.floor(hash(i, 732) * 60);
    const n = 5 + (i % 5);
    b('#5f4b3c', x + 1, y + 1, n - 1, 1);
    b('#c9a878', x, y, n, 1);
    b('#775e45', x + n, y + 1, 1, 2);
  }
  // Little fossils, for whoever looks down.
  for (const [x, y] of [[9, 40], [47, 13]]) {
    b('#d9bd8c', x, y, 3, 1);
    b('#d9bd8c', x - 1, y + 1, 1, 2);
    b('#d9bd8c', x, y + 3, 4, 1);
    b('#d9bd8c', x + 4, y + 1, 1, 2);
    b('#5f4b3c', x + 1, y + 2, 2, 1);
  }
  void P;
}

/** U07: polished basalt for the ephemeris. Its rings are inlaid once the room is known. */
function paintCoreCompass(ctx, P) {
  const b = brush(ctx);
  b('#101828', 0, 0, MACRO, MACRO);
  for (let y = 0; y < MACRO; y++) {
    for (let x = 0; x < MACRO; x++) {
      const v = Math.sin(((x + y) / MACRO) * Math.PI * 4);
      if (v > dither(x, y) + 0.35) b('#1a2740', x, y);
    }
  }
  for (let i = 0; i < 16; i++) b(i % 4 ? P.brass[0] : P.lunar[1], Math.floor(hash(i, 741) * 62), Math.floor(hash(i, 742) * 62));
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
const ATLAS_H = 480;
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
  put('bridge_planks', 416, 64, 16, 16, (c) => paintBridge(c, P));
  put('mosaic_tile', 432, 64, 16, 16, (c) => paintMosaicTile(c, P));
  put('barnacle_rock', 448, 64, 16, 16, (c) => paintBarnacleRock(c, P));
  put('barnacle_rock_b', 480, 64, 16, 16, (c) => paintBarnacleRock(c, P, 1));
  put('pier_piling', 464, 64, 16, 16, (c) => paintPierPiling(c, P));
  for (let f = 0; f < 4; f++) put(`outfall${f}`, 400 + f * 16, 84, 16, 16, (c) => paintOutfall(c, P, f));

  // Row 2 (y = 128..159): trellis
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

  put('basalt_steps_ns', 416, 224, 16, 16, (c) => paintBasaltSteps(c, P, false));
  put('basalt_steps_ew', 432, 224, 16, 16, (c) => paintBasaltSteps(c, P, true));
  for (let f = 0; f < 4; f++) put(`brine${f}`, f * 64, 320, 64, 64, (c) => paintBrine(c, P, f));
  put('optical_floor', 256, 320, 64, 64, (c) => paintOpticalFloor(c, P));

  // Row 5 (y = 384..447): the tidal deep, U05 to U07
  put('kelp_silt', 0, 384, 64, 64, (c) => paintKelpSilt(c, P));
  put('cavern_wall', 64, 384, 64, 64, (c) => paintCavernTop(c));
  put('arch_stone', 128, 384, 64, 64, (c) => paintArchStone(c, P));
  put('core_compass', 192, 384, 64, 64, (c) => paintCoreCompass(c, P));
  for (let v = 0; v < 4; v++) put(`cavern_front${v}`, 256 + v * 16, 384, 16, WALL_H, (c) => paintCavernFront(c, P, v));
  for (let m = 0; m < 16; m++) put(`catwalk_rail_${m}`, 320 + (m & 7) * 16, 384 + (m >> 3) * 16, 16, 16, (c) => paintCatwalkRail(c, P, m));

  // Calavero's terraces, walls and stairs
  put('scrub', 256, 160, 64, 64, (c) => paintScrub(c, P));
  put('cobble_court', 320, 160, 64, 64, (c) => paintCobble(c, P));
  for (let v = 0; v < 4; v++) {
    put(`terrace_face${v}`, v * 16, 288, 16, 19, (c) => paintTerraceFace(c, P, v));
    put(`garden_wall${v}`, 64 + v * 16, 288, 16, 19, (c) => paintGardenWall(c, P, v));
  }
  for (let v = 0; v < 6; v++) put(`cliff${v}`, 128 + v * 16, 288, 16, 16, (c) => paintCliff(c, P, v));
  put('treads', 224, 288, 16, 16, (c) => paintTreads(c, P));
  put('treads_ew_l', 240, 288, 16, 16, (c) => paintTreadsEW(c, P, 'l'));
  put('treads_ew_r', 256, 288, 16, 16, (c) => paintTreadsEW(c, P, 'r'));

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

// --- Calavero ----------------------------------------------------------------
// The city is drawn from neighbouring tiles rather than one cell at a time, so a
// house has corners, a stair has kerbs and a flowerbed has one continuous edge.

const ROOFS = new Set(['town_building', 'roof_hip', 'roof_deck']);
const FACADES = new Set(['facade_honey', 'facade_ochre', 'facade_rose', 'facade_blue', 'facade_shop']);
const CITY_WALK = new Set([
  'paving', 'plaza_mosaic', 'steps', 'steps_ew', 'door_recess', 'bridge_planks', 'quay_stone',
  'pier_planks', 'courtyard_tile', 'cobble_court', 'glasshouse_portal',
]);
const CREAM = '#fffbe8';

/** Curved pantiles. `up` counts rows from the eave, `px` is a world column. */
function pantile(px, up, [r0, r1, r2, r3], ink) {
  const u = ((px % 6) + 6) % 6;
  const row = up % 6;
  const odd = hash(Math.floor(px / 6), Math.floor(up / 6), 6);
  if (row === 0) return u === 0 ? ink : r0;
  if (row === 1) return u === 0 ? r0 : r1;
  if (u === 0) return r0;
  if (u === 2 || u === 3) return row === 5 || odd > 0.86 ? r3 : r2;
  return u === 1 && odd > 0.3 ? r2 : r1;
}

/** Hillside between terraces: sage scrub, dry grass and limestone poking through. */
function paintScrub(ctx, P) {
  const b = brush(ctx);
  const [g0, g1, g2, g3] = P.scrub;
  for (let y = 0; y < MACRO; y++) {
    for (let x = 0; x < MACRO; x++) {
      const a = Math.PI / 32;
      const v = Math.sin(x * a * 2 + Math.sin(y * a) * 1.7) + Math.cos(y * a * 3 + Math.sin(x * a * 2));
      b(v + (dither(x, y) - 0.5) * 0.7 > 0.35 ? g2 : g1, x, y);
    }
  }
  for (let i = 0; i < 52; i++) {
    const x = Math.floor(hash(i, 801) * 60);
    const y = 2 + Math.floor(hash(i, 802) * 58);
    if (i % 4 === 0) {
      b(P.paving[0], x, y + 1, 4, 2);
      b(P.paving[3], x, y, 3, 2);
      b(CREAM, x, y, 1, 1);
    } else {
      b(g0, x, y + 2, 3, 1);
      b(g3, x, y, 1, 2);
      b(g3, x + 2, y + 1, 1, 1);
      if (i % 7 === 0) b(i % 2 ? P.citrus[2] : P.lavender[2], x + 1, y - 1, 1, 1);
    }
  }
}

/** Dressed terrace wall: sunny coping over two courses of honey stone. */
function paintTerraceFace(ctx, P, v) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  b(s2, 0, 0, 16, 16);
  b(s3, 0, 0, 16, 3);
  b(CREAM, 0, 0, 16, 1);
  b(s1, (v * 5 + 6) & 15, 1, 1, 2);
  b(s0, 0, 3, 16, 1);
  b(s1, 0, 4, 16, 1);
  b(s1, 0, 9, 16, 1);
  b(s1, (v * 7 + 4) & 15, 5, 1, 4);
  b(s1, (v * 7 + 12) & 15, 10, 1, 4);
  b(s3, (v * 7 + 5) & 15, 5, 5, 1);
  b(s3, (v * 7 + 1) & 15, 10, 6, 1);
  b(P.paving[1], (v * 5 + 9) & 15, 6, 4, 2);
  b(s1, 0, 14, 16, 1);
  b(s0, 0, 15, 16, 1);
  b(P.shadow, 0, 16, 16, 3);
}

/** Living cliff: broken strata, upright courses and the odd fissure. */
function paintCliff(ctx, P, v) {
  const b = brush(ctx);
  const [p0, p1, , p3] = P.paving;
  const s0 = P.stone[0];
  b(p1, 0, 0, 16, 16);
  // Strata, each one stepping up or down where a fissure crosses it.
  [[0, 5], [5, 6], [11, 5]].forEach(([y, h], i) => {
    const split = 4 + Math.floor(hash(v, i, 821) * 8);
    const jog = hash(v, i, 822) > 0.5 ? 1 : 0;
    b(p3, 1, y, split - 2, 1);
    b(p3, split + 1, y + jog, 14 - split, 1);
    b(p0, 0, y + h - 1, split, 1);
    b(p0, split, y + h - 1 + (jog && i < 2 ? 1 : 0), 16 - split, 1);
    b(s0, split, y + jog, 1, h - 1);
    b(p3, split + 1, y + jog + 1, 1, h - 3);
    if (hash(v, i, 823) > 0.4) b(p0, (split + 5) & 15, y + 2, 3, 1);
    if (hash(v, i, 824) > 0.5) b(P.stone[2], (split + 9) & 15, y + 1, 3, 2);
  });
}

/** Broad sunlit treads that descend south. Kerbs go on the open sides. */
function paintTreads(ctx, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  for (const y of [0, 8]) {
    b(CREAM, 0, y, 16, 1);
    b(s3, 0, y + 1, 16, 2);
    b(s2, 0, y + 3, 16, 2);
    b(s0, 0, y + 5, 16, 1);
    b(s1, 0, y + 6, 16, 2);
    b(s2, y ? 3 : 10, y + 1, 3, 1);
    b(s0, y ? 11 : 4, y + 6, 1, 2);
  }
}

/** The same stair turned sideways. `rise` says which end is the higher one. */
function paintTreadsEW(ctx, P, rise) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  for (const x of [0, 8]) {
    const at = (i, w) => (rise === 'l' ? x + i : x + 8 - i - w);
    b(CREAM, at(0, 1), 0, 1, 16);
    b(s3, at(1, 2), 0, 2, 16);
    b(s2, at(3, 2), 0, 2, 16);
    b(s0, at(5, 1), 0, 1, 16);
    b(s1, at(6, 2), 0, 2, 16);
    b(s2, at(1, 1), x ? 4 : 10, 1, 3);
    b(s0, at(6, 2), x ? 11 : 3, 2, 1);
  }
}

/** Pebbles in a herringbone, with moss in the joints. */
function paintCobble(ctx, P) {
  const b = brush(ctx);
  const [p0, p1, p2, p3] = P.paving;
  b(p0, 0, 0, MACRO, MACRO);
  const tones = [[p1, p2], [p2, p3], [P.stone[2], P.stone[3]], [P.rose[2], P.rose[3]]];
  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      // Along each diagonal: a flat sett, then an upright one, two cells each.
      const turn = (gx - gy + 16) & 3;
      const x = gx * 4;
      const y = gy * 4;
      if (turn === 0 || turn === 3) {
        const n = hash(gx, gy, 831);
        const [face, lit] = tones[n > 0.92 ? 3 : Math.floor(n * 3.2)];
        // Drawn twice so that setts crossing the edge of the macro tile carry on.
        for (const wrap of [0, MACRO]) {
          if (turn === 0) { b(face, x - wrap, y, 7, 3); b(lit, x - wrap, y, 6, 1); }
          else { b(face, x, y - wrap, 3, 7); b(lit, x, y - wrap, 1, 6); }
        }
      }
      if (hash(gx, gy, 832) > 0.93) {
        b(P.leaf[1], x + 3, y + 1, 1, 3);
        b(P.leaf[2], x + 2, y + 3, 2, 1);
      }
    }
  }
}

/** Honey garden wall under a row of rounded terracotta coping stones. */
function paintGardenWall(ctx, P, v) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const [r0, r1, r2, r3] = P.roof;
  b(P.shadow, 0, 16, 16, 3);
  b(s2, 0, 6, 16, 10);
  b(s1, 0, 6, 16, 1);
  b(s3, 1, 7, 6, 1);
  b(s3, 9, 7, 5, 1);
  b(s1, 7 - (v & 1) * 2, 7, 1, 4);
  b(s1, 15, 7, 1, 4);
  b(s1, 0, 11, 16, 1);
  b(s3, 3, 12, 6, 1);
  b(s1, 2 + (v & 1) * 3, 12, 1, 3);
  b(s1, 11 + (v >> 1), 12, 1, 3);
  b(s0, 0, 15, 16, 1);
  for (const x of [0, 8]) {
    b(P.ink, x, 1, 8, 5);
    b(P.ink, x + 1, 0, 6, 1);
    b(r1, x, 2, 7, 3);
    b(r2, x, 1, 7, 3);
    b(r3, x + 1, 1, 5, 1);
    b(r3, x + 1, 2, 1, 1);
    b(r0, x, 4, 7, 1);
  }
}

/** A few trailing ivy strands, hung from the top of a wall cell. */
function drawIvy(ctx, x, y, P, seed, reach = 14) {
  const b = brush(ctx, x, y);
  const [l0, l1, l2, l3] = P.leaf;
  for (let i = 0; i < 4; i++) {
    const sx = 1 + i * 4 + Math.floor(hash(seed, i, 841) * 3);
    const len = 3 + Math.floor(hash(seed, i, 842) * (reach - 3));
    for (let k = 0; k < len; k += 2) {
      const wob = Math.round(Math.sin(k * 0.8 + i));
      b(l0, sx + wob, k + 1, 3, 2);
      b(l1, sx + wob, k, 3, 2);
      b(k % 4 ? l2 : l3, sx + wob, k, 1 + (k % 4 ? 1 : 0), 1);
    }
  }
}

/** Dark, slim cypress: the exclamation mark of every coastal hillside. */
function drawCypress(ctx, x, y, h, P, seed) {
  const b = brush(ctx, x, y);
  const [l0, l1, l2] = P.leaf;
  b(P.shadow, -2, h - 2, 12, 3);
  b(P.wood[0], 3, h - 4, 2, 4);
  for (let i = 0; i < h - 3; i++) {
    const t = i / (h - 4);
    const half = Math.max(1, Math.round(4.4 * Math.sin(Math.min(1, t * 1.25 + 0.08) * Math.PI * 0.62) - (t > 0.88 ? 1 : 0)));
    b(P.ink, 3 - half, i, half * 2 + 2, 1);
    b(l0, 4 - half, i, half * 2, 1);
    b(l1, 4 - half, i, half, 1);
    if (hash(seed, i, 851) > 0.35) b(l2, 4 - half + Math.floor(hash(seed, i, 852) * half), i, 1, 1);
  }
}

// --- Houses ----------------------------------------------------------------------

/** Shuttered window with a sill, 22 px wide in all. (x, y) is the glass's top left. */
function drawCityWindow(ctx, x, y, P, { shutter, trim, box = false, balcony = false }) {
  const b = brush(ctx, x, y);
  const [d, m, l] = shutter;
  b(trim, -1, -2, 12, 2);
  b(P.ink, 0, 0, 10, 13);
  b(P.glass[0], 1, 1, 8, 11);
  b(P.glass[1], 1, 1, 8, 6);
  for (let i = 0; i < 4; i++) b(P.glass[2], 2 + i, 6 - i, 2, 1);
  b(P.glass[3], 2, 2, 2, 2);
  b(trim, 4, 1, 2, 11);
  b(trim, 1, 6, 8, 1);
  for (const sx of [-6, 10]) {
    b(P.ink, sx, -1, 6, 15);
    b(m, sx + 1, 0, 4, 13);
    b(l, sx + 1, 0, 4, 1);
    b(l, sx + 1, 0, 1, 13);
    for (let i = 2; i < 12; i += 2) b(d, sx + 2, i, 3, 1);
  }
  if (balcony) {
    b(P.ink, -5, 7, 20, 1);
    for (let i = -5; i < 15; i += 3) b(P.ink, i, 7, 1, 7);
    for (let i = -4; i < 14; i += 3) b(P.iron[2], i, 10, 1, 1);
    b(P.stone[3], -6, 14, 22, 2);
    b(P.stone[0], -6, 16, 22, 1);
    b(P.shadow, -5, 17, 20, 1);
    return;
  }
  b(trim, -2, 13, 14, 2);
  b(P.stone[0], -2, 15, 14, 1);
  if (!box) return;
  b(P.ink, -2, 11, 14, 6);
  b(P.roof[2], -1, 13, 12, 3);
  b(P.roof[3], -1, 13, 12, 1);
  b(P.leaf[1], -2, 10, 14, 3);
  for (let i = 0; i < 7; i++) {
    b(P.leaf[2], -2 + i * 2, 9 + (i % 2), 1, 2);
    b([P.bloom[1], P.bloom[2], P.citrus[2]][i % 3], -1 + i * 2, 9 + ((i * 5) % 3), 2, 2);
    b(CREAM, -1 + i * 2, 9 + ((i * 5) % 3), 1, 1);
  }
}

/** Plank door in a stone surround, 16x21 with its foot at y + 21. */
function drawCityDoor(ctx, x, y, P, colour, trim) {
  const b = brush(ctx, x, y);
  const [d, m, l] = colour;
  b(P.ink, 2, 0, 12, 1);
  b(P.ink, 0, 1, 16, 20);
  b(trim, 3, 1, 10, 1);
  b(trim, 1, 2, 14, 19);
  b(P.stone[1], 13, 3, 2, 18);
  b(P.ink, 4, 3, 8, 1);
  b(P.ink, 3, 4, 10, 17);
  b(m, 5, 4, 6, 1);
  b(m, 4, 5, 8, 15);
  b(l, 4, 5, 1, 15);
  b(l, 8, 5, 1, 15);
  b(d, 7, 5, 1, 15);
  b(d, 11, 5, 1, 15);
  b(P.ink, 6, 6, 4, 4);
  b(P.glass[2], 6, 6, 3, 3);
  b(P.glass[3], 6, 6, 1, 1);
  b(P.brass[3], 10, 13, 1, 2);
  b(P.stone[3], 1, 20, 14, 1);
}

/** One arched shop bay, 22x24: striped lintel, dressed window, timber shutters. */
function drawShopBay(ctx, x, y, P, seed) {
  const b = brush(ctx, x, y);
  const [w0, w1, w2, w3] = P.wood;
  // Voussoirs round a dark opening.
  for (let i = 0; i < 24; i++) {
    const cut = i < 6 ? [7, 4, 3, 2, 1, 1][i] : 0;
    b(P.stone[0], cut, i, 22 - cut * 2, 1);
    b(i % 4 === 3 ? P.stone[1] : P.stone[3], cut + 1, i, 20 - cut * 2, 1);
  }
  for (let i = 2; i < 24; i++) {
    const cut = 3 + (i < 8 ? [6, 4, 2, 1, 1, 0][i - 2] : 0);
    b(P.ink, cut, i, 22 - cut * 2, 1);
    if (i > 2) b(i < 14 ? P.glass[1] : P.glass[0], cut + 1, i, 20 - cut * 2, 1);
  }
  b(P.glass[2], 6, 8, 3, 7);
  b(P.glass[3], 6, 8, 1, 5);
  // Goods on the sill.
  const goods = [[P.citrus[2], P.roof[2]], [P.bloom[2], P.sea[2]], [P.ochre[2], P.leaf[2]]][seed % 3];
  for (let i = 0; i < 4; i++) {
    b(goods[i % 2], 5 + i * 3, 15, 2, 2);
    b(CREAM, 5 + i * 3, 15, 1, 1);
  }
  b(P.ink, 3, 17, 16, 7);
  b(w1, 4, 18, 14, 6);
  b(w2, 4, 18, 14, 1);
  b(w0, 10, 18, 2, 6);
  // Folded shutters, then the little striped lintel over them.
  for (const sx of [-1, 20]) {
    b(P.ink, sx - 1, 8, 5, 16);
    b(w2, sx, 9, 3, 14);
    b(w3, sx, 9, 1, 14);
    for (let i = 11; i < 22; i += 3) b(w0, sx, i, 3, 1);
  }
  b(P.ink, 0, 6, 22, 5);
  for (let i = 0; i < 20; i += 4) {
    const red = (i >> 2) % 2 === 0;
    b(red ? P.roof[2] : CREAM, 1 + i, 6, 4, 4);
    b(red ? P.roof[3] : '#ffffff', 1 + i, 6, 4, 1);
    b(red ? P.roof[2] : CREAM, 2 + i, 10, 2, 1);
  }
}

const FACADE_STYLE = {
  facade_honey: (P) => ({ wall: [P.stone[1], P.paving[2], P.stone[2], P.stone[3]], blocks: true, shutter: P.leaf, trim: P.stone[3], door: P.sea }),
  facade_ochre: (P) => ({ wall: P.ochre, shutter: P.sea, trim: '#fff6dc', balcony: true, door: P.leaf }),
  facade_rose: (P) => ({ wall: P.rose, shutter: P.seaGlass, trim: '#fff6dc', box: true, door: P.wood }),
  facade_blue: (P) => ({ wall: P.seaGlass, shutter: P.sea, trim: '#fff6dc', door: P.roof }),
  facade_shop: (P) => ({ wall: P.stucco, shutter: P.wood, trim: P.stone[3], shop: true, door: P.wood }),
};

/** The street front: plaster, quoins, plinth, then doors and windows by bay. */
function drawFacade(ctx, P, house, lamps = []) {
  const { x, w, wallTop, foot, kind, seed, doorOk } = house;
  const style = FACADE_STYLE[kind](P);
  // Night and dusk palettes tint the trim too.
  if (P.name !== 'surface') style.trim = P.stone[3];
  const [t0, t1, t2, t3] = style.wall;
  const h = foot - wallTop;
  const b = brush(ctx, x, wallTop);
  b(P.shadow, 1, h, w, 3);
  b(P.ink, 0, 0, w, h);
  b(t2, 1, 0, w - 2, h - 1);
  if (style.blocks) {
    for (let y = 4, row = 0; y < h - 5; y += 5, row++) {
      b(t1, 1, y + 4, w - 2, 1);
      for (let bx = 4 + (row & 1) * 6; bx < w - 2; bx += 12) {
        b(t1, bx, y, 1, 4);
        b(t3, bx + 1, y, 5, 1);
      }
    }
  } else {
    for (let i = 0; i < w * 0.7; i++) {
      b(i % 3 ? t3 : t1, 3 + Math.floor(hash(i, seed, 861) * (w - 8)), 5 + Math.floor(hash(i, seed, 862) * (h - 11)), 1 + (i % 3), 1);
    }
  }
  // Shade under the eaves and down the east side, so that every house turns a corner.
  b(t0, 1, 0, w - 2, 2);
  b(t1, 1, 2, w - 2, 1);
  b(t1, w - 9, 3, 2, h - 7);
  // Stone plinth.
  for (let px = 1, i = 0; px < w - 1; i++) {
    const pw = Math.min(w - 1 - px, 6 + Math.floor(hash(i, seed, 863) * 5));
    b(P.stone[2], px, h - 5, pw, 4);
    b(P.stone[3], px, h - 5, pw - 1, 1);
    b(P.stone[0], px + pw - 1, h - 5, 1, 4);
    px += pw;
  }
  b(P.stone[0], 1, h - 2, w - 2, 1);
  // Corner quoins, long and short.
  for (let y = 3, i = 0; y < h - 5; y += 5, i++) {
    const qw = i & 1 ? 4 : 6;
    const qh = Math.min(4, h - 5 - y);
    b(P.stone[3], 1, y, qw, qh);
    b(P.stone[1], 1, y + qh, qw, 1);
    b(P.stone[1], 1 + qw, y, 1, qh);
    b(P.stone[2], w - 1 - qw, y, qw, qh);
    b(P.stone[0], w - 1 - qw, y + qh, qw, 1);
    b(P.stone[1], w - 2 - qw, y, 1, qh);
  }

  const inner = w - 14;
  if (style.shop && h >= 24) {
    const bays = Math.max(1, Math.floor((w - 6) / 28));
    const door = bays === 1 && w >= 48 ? 16 : 0;
    const gap = Math.floor((w - bays * 22 - door) / (bays + 1 + (door ? 1 : 0)));
    for (let i = 0; i < bays; i++) {
      drawShopBay(ctx, x + gap + i * (22 + gap), foot - 25, P, seed + i);
      lamps.push({ x: x + gap + i * (22 + gap) + 11, y: foot - 14, foot, shop: true });
    }
    if (door) drawCityDoor(ctx, x + w - gap - 16, foot - 22, P, style.door, style.trim);
    return;
  }
  const small = h < 24;
  const winY = small ? wallTop + 2 : wallTop + Math.max(4, h - 25);
  const parts = [];
  if (inner >= 58) parts.push('w', doorOk && !small ? 'd' : 'w', ...(inner >= 64 && !(doorOk && !small) ? [] : ['w']));
  else if (inner >= 34) parts.push(...(doorOk && !small ? (seed & 1 ? ['d', 'w'] : ['w', 'd']) : ['w']));
  else parts.push('w');
  const widths = parts.map((p) => (p === 'w' ? 22 : 16));
  const free = Math.max(0, w - 4 - widths.reduce((a, n) => a + n, 0));
  const gap = free / (parts.length + 1);
  let px = 2;
  parts.forEach((part, i) => {
    px += gap;
    const at = x + Math.round(px);
    if (part === 'd') drawCityDoor(ctx, at, foot - 22, P, style.door, style.trim);
    else {
      drawCityWindow(ctx, at + 6, winY, P, { ...style, box: style.box && !small, balcony: style.balcony && !small });
      lamps.push({ x: at + 11, y: winY + 6, foot, covered: (style.box || style.balcony) && !small });
    }
    px += widths[i];
  });
}

function drawCityChimney(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  b(P.ink, 0, 0, 10, 15);
  b(P.stucco[2], 1, 4, 8, 10);
  b(P.stucco[3], 1, 4, 3, 10);
  b(P.stucco[0], 7, 4, 2, 10);
  b(P.roof[2], 1, 1, 8, 2);
  b(P.roof[3], 1, 1, 5, 1);
  b(P.ink, 3, 1, 1, 1);
  b(P.ink, 6, 1, 1, 1);
  b(P.shadow, 10, 5, 2, 11);
}

/** Side-gabled terracotta roof: a rolled ridge, pale verge tiles, a deep eave. */
function drawGableRoof(ctx, P, { x, w, top, wallTop, seed }) {
  const b = brush(ctx);
  const h = wallTop - top;
  b(P.ink, x - 2, top, w + 4, h + 2);
  for (let y = top + 1; y < wallTop + 1; y++) {
    for (let px = x - 1; px < x + w + 1; px++) b(pantile(px, wallTop - y, P.roof, P.ink), px, y);
  }
  b(P.roof[3], x - 1, top + 5, 1, h - 5);
  b(P.roof[2], x, top + 5, 1, h - 5);
  b(P.roof[0], x + w - 1, top + 5, 2, h - 5);
  // Ridge cap.
  b(P.ink, x - 2, top, w + 4, 6);
  b(P.roof[2], x - 1, top + 1, w + 2, 4);
  b(P.roof[3], x - 1, top + 1, w + 2, 2);
  b(P.citrus[3], x + 3, top + 1, w >> 1, 1);
  for (let px = x + 5; px < x + w; px += 8) b(P.roof[0], px, top + 1, 1, 4);
  void seed;
}

/** Hipped roof in ochre or slate: the ends lean in and catch the light differently. */
function drawHipRoof(ctx, P, { x, w, top, wallTop, seed }) {
  const b = brush(ctx);
  const ramp = seed % 5 < 3 ? P.roofOchre : P.roofSlate;
  const h = wallTop - top;
  const lean = Math.min(0.62, (w * 0.3) / h);
  for (let y = 0; y <= h; y++) {
    const inset = Math.round((h - y) * lean) - 2;
    const hip = Math.min(5, y >> 1);
    const x0 = x + inset;
    const x1 = x + w - inset;
    b(P.ink, x0 - 1, top + y, x1 - x0 + 2, 1);
    for (let px = x0; px < x1; px++) {
      const from = Math.min(px - x0, x1 - 1 - px);
      let c;
      if (from < hip) {
        // End slopes: plain courses, west in the sun and east in shade.
        const west = px - x0 < x1 - 1 - px;
        const course = (h - y) % 5 === 0;
        c = west ? (course ? ramp[1] : ramp[3]) : (course ? ramp[0] : ramp[1]);
      } else if (from === hip) c = px - x0 < x1 - 1 - px ? CREAM : ramp[0];
      else {
        const row = (h - y) % 5;
        const u = (px + (Math.floor((h - y) / 5) & 1) * 3) % 6;
        c = row === 0 ? ramp[0] : u === 0 ? ramp[1] : row === 4 ? ramp[3] : ramp[2];
      }
      if (P.name !== 'surface' && c === CREAM) c = ramp[3];
      b(c, px, top + y);
    }
  }
  const ridge = Math.round(h * lean) - 2;
  b(P.ink, x + ridge - 1, top, w - ridge * 2 + 2, 4);
  b(ramp[3], x + ridge, top + 1, w - ridge * 2, 2);
  b(ramp[1], x + ridge, top + 3, w - ridge * 2, 1);
}

/** Flat limestone roof terrace: parapet, paving, pots and a scrap of pergola. */
function drawDeckRoof(ctx, P, { x, w, top, wallTop, seed }) {
  const b = brush(ctx, x, top);
  const h = wallTop - top;
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, -1, 0, w + 2, h + 1);
  b(s2, 0, 1, w, h - 1);
  // Floor, sunk behind the parapet.
  b(P.paving[2], 4, 5, w - 8, h - 9);
  for (let y = 5; y < h - 4; y += 7) b(P.paving[1], 4, y + 6, w - 8, 1);
  for (let px = 12; px < w - 4; px += 9) b(P.paving[1], px, 5, 1, h - 9);
  b(P.paving[3], 5, 10, w - 14, 1);
  b(P.shadow, 4, 5, w - 8, 3);
  b(P.shadow, 4, 8, 3, h - 12);
  // Parapet: bright coping, a dark inner lip, a lit front face.
  b(s3, 0, 1, w, 3);
  b(s3, 0, 1, 3, h - 2);
  b(s3, w - 3, 1, 3, h - 2);
  b(s1, 3, 4, w - 6, 1);
  b(s1, 3, 4, 1, h - 8);
  b(s1, w - 4, 4, 1, h - 8);
  b(s0, 0, h - 5, w, 1);
  b(s3, 0, h - 4, w, 2);
  b(s2, 0, h - 2, w, 2);
  b(s0, 0, h, w, 1);
  for (let px = 9; px < w; px += 13) b(s1, px, 1, 1, 3);
  for (let px = 6; px < w; px += 13) b(s1, px, h - 4, 1, 4);
  if (h < 14) return;
  // Pergola over one end.
  const left = seed & 1;
  const bw = Math.min(30, w - 22);
  const bx = left ? 5 : w - 5 - bw;
  b(P.shadow, bx, 12, bw, Math.min(8, h - 18));
  for (const y of [4, Math.min(13, h - 9)]) {
    b(P.ink, bx - 1, y, bw + 2, 4);
    b(P.wood[3], bx, y + 1, bw, 1);
    b(P.wood[2], bx, y + 2, bw, 1);
  }
  for (let px = bx + 2; px < bx + bw - 1; px += 6) {
    b(P.wood[0], px, 3, 3, Math.min(15, h - 7));
    b(P.wood[3], px, 3, 1, Math.min(15, h - 7));
  }
  foliage(ctx, x + bx + (left ? 0 : bw - 14), top + 2, 14, 8, P, seed + 7);
  b(P.bloom[2], bx + (left ? 5 : bw - 9), 4, 2, 2);
  b(P.bloom[1], bx + (left ? 9 : bw - 4), 6, 2, 1);
  // Terracotta pots along the sunny side.
  for (let i = 0; i < Math.floor((w - bw - 10) / 9) + 1; i++) {
    const px = (left ? bx + bw + 4 : 6) + i * 9;
    if (px > w - 11) break;
    const py = h - 12;
    b(P.ink, px, py, 7, 6);
    b(P.roof[2], px + 1, py + 1, 5, 4);
    b(P.roof[3], px + 1, py + 1, 5, 1);
    b(P.roof[1], px + 4, py + 2, 2, 3);
    b(P.leaf[1], px, py - 3, 7, 3);
    b(P.leaf[2], px + 1, py - 4, 4, 2);
    b([P.citrus[2], P.bloom[2], P.vermilion[1]][(seed + i) % 3], px + 1 + (i % 3), py - 4, 2, 2);
  }
}

/** After the ending every window is lit: gold on the glass, on the plaster round it, and on the street below. */
function bakeNightLamps(ctx, at, P, life) {
  if (P.name !== 'saved') return;
  const warm = (cx, cy, rx, ry, strength) => disc(ctx, cx, cy, rx, ry, (x, y) => {
    const k = (1 - Math.hypot((x + 0.5) / rx, (y + 0.5) / ry)) * strength;
    const level = Math.min(3, Math.floor(k * 4 + dither(x + 64, y + 64)));
    return level > 0 ? `rgba(255,190,92,${(level * 0.12).toFixed(2)})` : null;
  });
  for (const [i, { x, y, foot, shop, covered }] of life.lamps.entries()) {
    const b = brush(ctx, x, y);
    if (at(Math.floor(x / TILE), Math.floor(foot / TILE)) !== null) warm(x, foot + 5, shop ? 22 : 18, shop ? 9 : 7, 1.1);
    warm(x, y, 21, 17, 1);
    if (shop) {
      b('#f5b95a', -7, -3, 14, 4);
      b('#ffe39a', -5, -3, 9, 3);
      b('#fff6d0', -3, -2, 4, 2);
      continue;
    }
    // Four panes with the lamp standing behind one of them, never the same one twice running.
    const tall = covered ? 4 : 5;
    for (const [px, py, pw, ph] of [[-4, -5, 3, 4], [1, -5, 3, 4], [-4, 1, 3, tall], [1, 1, 3, tall]]) {
      b('#f5b95a', px, py, pw, ph);
      b('#ffdc8c', px, py, pw, ph - 2);
    }
    b('#fff6d0', i % 2 ? 1 : -3, i % 3 ? -4 : 1, 2, 3);
    // A little lantern on a bracket, for whoever is still out.
    if (i % 2) continue;
    b(P.ink, 11, -7, 5, 1);
    b(P.ink, 13, -6, 5, 8);
    b(P.brass[3], 14, -6, 3, 1);
    b('#ffb84a', 14, -5, 3, 6);
    b('#fff6d0', 15, -4, 1, 3);
  }
}

/** Every house: a run of one facade tile, and the roof tiles stacked above it. */
function findHouses(at) {
  const houses = [];
  const claimed = new Set();
  forEachCell(at, (k, c, r) => {
    if (!FACADES.has(k) || at(c - 1, r) === k) return;
    let c1 = c;
    while (at(c1 + 1, r) === k) c1++;
    const roof = at(c, r - 1);
    let r0 = r;
    const covered = (row) => {
      for (let x = c; x <= c1; x++) if (at(x, row) !== roof) return false;
      return ROOFS.has(roof);
    };
    while (covered(r0 - 1)) r0--;
    for (let y = r0; y <= r; y++) for (let x = c; x <= c1; x++) claimed.add(y * 1000 + x);
    const h = (r - r0 + 1) * TILE;
    const foot = (r + 1) * TILE;
    const wallH = h <= 16 ? 16 : h <= 32 ? 22 : h <= 48 ? 28 : 31;
    houses.push({
      kind: k, roof, x: c * TILE, w: (c1 - c + 1) * TILE, top: r0 * TILE, foot, wallTop: foot - wallH,
      seed: c * 7 + r * 13, doorOk: CITY_WALK.has(at((c + c1) >> 1, r + 1)),
    });
  });
  return { houses, claimed };
}

const DRAW_ROOF = { town_building: drawGableRoof, roof_hip: drawHipRoof, roof_deck: drawDeckRoof };

function bakeHouses(ctx, at, P, life) {
  const { houses, claimed } = findHouses(at);
  // A roof with no front below it (behind another house, or at the map's edge).
  forEachCell(at, (k, c, r) => {
    if (!ROOFS.has(k) || claimed.has(r * 1000 + c)) return;
    const b = brush(ctx);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) b(pantile(c * TILE + x, TILE * 60 - (r * TILE + y), k === 'roof_hip' ? P.roofOchre : P.roof, P.ink), c * TILE + x, r * TILE + y);
    }
    if (at(c, r - 1) !== k) {
      b(P.ink, c * TILE, r * TILE, 16, 6);
      b(P.roof[3], c * TILE, r * TILE + 1, 16, 2);
      b(P.roof[2], c * TILE, r * TILE + 3, 16, 2);
    }
    if (at(c - 1, r) !== k) b(P.ink, c * TILE - 1, r * TILE, 1, 16);
  });
  for (const house of houses) {
    const { x, w, top, wallTop, foot, roof, seed } = house;
    brush(ctx)(P.shadow, x + w, top + 6, 5, foot - top - 6);
    drawFacade(ctx, P, house, life.lamps);
    if (!ROOFS.has(roof)) continue;
    if (wallTop > top) DRAW_ROOF[roof](ctx, P, house);
    if (roof !== 'roof_deck' && w >= 48 && wallTop - top >= 18 && seed % 3 !== 0) {
      const cx = x + (seed & 1 ? w - 24 : 14);
      const cy = top + 3;
      drawCityChimney(ctx, cx, cy, P);
      life.chimneys.push({ x: cx + 5, y: cy });
    }
  }
}

// --- Gardens ---------------------------------------------------------------------

const SPECIES = ['bougainvillea', 'marigold', 'rosemary'];

/** Kerbed bed, planted in drifts of one flower at a time and spilling over the front. */
function bakeFlowerbeds(ctx, at, P, life) {
  for (const box of regions(at, 'flowerbed')) {
    for (let r = box.r0; r <= box.r1; r++) {
      for (let c = box.c0; c <= box.c1; c++) {
        if (at(c, r) !== 'flowerbed') continue;
        const bed = (cc, rr) => at(cc, rr) === 'flowerbed';
        const b = brush(ctx, c * TILE, r * TILE);
        const [s0, s1, s2, s3] = P.stone;
        b(P.wood[0], 0, 0, 16, 16);
        if (!bed(c, r - 1)) {
          b(P.ink, 0, 0, 16, 1);
          b(s3, 0, 1, 16, 2);
          b(s0, 0, 3, 16, 1);
        }
        if (!bed(c - 1, r)) { b(P.ink, 0, 0, 1, 16); b(s3, 1, 1, 2, 15); b(s0, 3, 3, 1, 13); }
        if (!bed(c + 1, r)) { b(s0, 12, 3, 1, 13); b(s2, 13, 1, 2, 15); b(P.ink, 15, 0, 1, 16); }
        if (!bed(c, r + 1)) {
          b(P.ink, 0, 10, 16, 1);
          b(s3, 0, 11, 16, 2);
          b(s2, 0, 13, 16, 2);
          b(s1, 7, 11, 1, 4);
          b(s1, 15, 11, 1, 4);
          b(s0, 0, 15, 16, 1);
          if (CITY_WALK.has(at(c, r + 1))) b(P.shadow, 0, 16, 16, 3);
        }
      }
    }
    // Drifts are planted after the kerbs so that they tumble over them.
    for (let r = box.r0; r <= box.r1; r++) {
      for (let c = box.c0; c <= box.c1; c++) {
        if (at(c, r) !== 'flowerbed') continue;
        plantDrift(ctx, c * TILE, r * TILE, P, SPECIES[Math.floor(hash(c >> 1, r, 871) * 3)], c * 31 + r);
      }
    }
    life.flowers.push({ x: ((box.c0 + box.c1 + 1) * TILE) >> 1, y: box.r0 * TILE + 4, seed: box.c0 * 13 + box.r0 });
  }
}

function plantDrift(ctx, x, y, P, species, seed) {
  const b = brush(ctx, x, y);
  const leaf = species === 'rosemary' ? P.olive : P.leaf;
  // Mound of leaf, lit from above.
  for (let px = 1; px < 15; px++) {
    const top = 2 + Math.round(Math.abs(px - 7.5) * 0.25 + hash(px, seed, 872) * 2);
    const bottom = 11 + Math.round(hash(px, seed, 873) * 3);
    b(leaf[0], px, top, 1, bottom - top);
    b(leaf[1], px, top, 1, 5);
    if (hash(px, seed, 874) > 0.4) b(leaf[2], px, top, 1, 2);
    if (hash(px, seed, 875) > 0.6) b(leaf[2], px, top + 5, 1, 1);
  }
  if (species === 'rosemary') {
    for (let i = 0; i < 6; i++) {
      const px = 2 + i * 2 + Math.floor(hash(i, seed, 876) * 2);
      const py = Math.floor(hash(i, seed, 877) * 5);
      b(P.lavender[1], px, py + 1, 1, 4);
      b(P.lavender[2], px, py, 1, 3);
      b(P.lavender[3], px, py, 1, 1);
      b(P.lavender[2], px + 1, py + 2, 1, 1);
    }
    return;
  }
  const [d, m, l, h] = species === 'marigold' ? P.citrus : P.bloom;
  const count = species === 'marigold' ? 6 : 9;
  for (let i = 0; i < count; i++) {
    const px = 1 + Math.floor(hash(i, seed, 878) * 11);
    const py = 1 + Math.floor(hash(i, seed, 879) * (species === 'marigold' ? 8 : 10));
    b(d, px, py + 1, 3, 2);
    b(m, px, py, 3, 2);
    b(l, px, py, 2, 1);
    b(species === 'marigold' ? P.roof[1] : h, px + 1, py + (species === 'marigold' ? 1 : 0), 1, 1);
  }
}

/** Low walls: the coping runs on, and a creeper takes hold here and there. */
function bakeGardenWalls(ctx, atlas, at, P) {
  forEachCell(at, (k, c, r) => {
    if (k !== 'garden_wall') return;
    cell(ctx, atlas, `garden_wall${Math.floor(hash(c, r, 881) * 4)}`, c * TILE, r * TILE);
    const b = brush(ctx, c * TILE, r * TILE);
    if (at(c - 1, r) !== 'garden_wall') b(P.ink, 0, 1, 1, 15);
    if (at(c + 1, r) !== 'garden_wall') b(P.ink, 15, 1, 1, 15);
    if (hash(c, r, 882) > 0.62) drawIvy(ctx, c * TILE, r * TILE + 4, P, c * 5 + r, 9);
  });
}

/** Olive and lemon trees on dry earth: trunks first, then overlapping crowns. */
function bakeGroves(ctx, atlas, at, P) {
  for (const box of regions(at, 'planting_bed')) {
    const x0 = box.c0 * TILE;
    const y0 = box.r0 * TILE;
    const w = (box.c1 - box.c0 + 1) * TILE;
    const h = (box.r1 - box.r0 + 1) * TILE;
    const b = brush(ctx);
    forEachCell(at, (k, c, r) => {
      if (k !== 'planting_bed' || c < box.c0 || c > box.c1 || r < box.r0 || r > box.r1) return;
      const [x, y] = [c * TILE, r * TILE];
      macroTile(ctx, atlas, 'scrub', c, r, x, y);
      // Bare dry earth where the shade keeps the grass down.
      for (let i = 0; i < 12; i++) {
        b(i % 3 ? P.paving[0] : P.wood[3], x + Math.floor(hash(i, c, r + 891) * 12), y + 5 + Math.floor(hash(i, c, r + 892) * 9), 4, 2);
      }
      for (const [dc, edge] of [[-1, 0], [1, 13]]) {
        const side = at(c + dc, r);
        if (!CITY_WALK.has(side) && side !== 'water') continue;
        b(P.stone[3], x + edge, y, 3, 16);
        b(P.stone[0], x + (dc < 0 ? 3 : 12), y, 1, 16);
        b(P.stone[1], x + edge, y + ((r * 5) & 15), 3, 1);
      }
      for (let i = 0; i < 6; i++) b(P.shadow, x + Math.floor(hash(i, c, r + 893) * 12), y + 8 + Math.floor(hash(i, c, r + 894) * 7), 4, 2);
      if (CITY_WALK.has(at(c, r + 1))) {
        b(P.stone[3], x, y + 12, 16, 2);
        b(P.stone[1], x, y + 14, 16, 1);
        b(P.stone[0], x, y + 15, 16, 1);
        b(P.shadow, x, y + 16, 16, 3);
      }
    });
    let blockedWalkAbove = false;
    let blockedWallAbove = false;
    let gardenAbove = false;
    for (let c = box.c0; c <= box.c1; c++) {
      const above = at(c, box.r0 - 1);
      if (CITY_WALK.has(above) || FACADES.has(above) || ROOFS.has(above) || above === 'cliff_wall') blockedWalkAbove = true;
      else if (above === 'retaining_wall' && CITY_WALK.has(at(c, box.r0 - 2))) blockedWallAbove = true;
      if (above === 'garden_wall') gardenAbove = true;
    }
    const lift = blockedWalkAbove ? 1 : blockedWallAbove ? 4 : gardenAbove ? 5 : 6;
    const compact = (blockedWalkAbove || blockedWallAbove) && h <= TILE;
    const count = Math.max(1, Math.round(w / 18));
    const rows = Math.max(1, Math.round(h / 18));
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < count; i++) {
        const tw = Math.min(compact ? 18 : 24, w);
        const seed = box.c0 * 17 + box.r0 * 5 + i * 3 + row;
        const tx = x0 + Math.round(((w - tw) * (count > 1 ? i / (count - 1) : 0.5)));
        const foot = Math.min(y0 + h - 2, y0 + 14 + Math.round(((h - 16) * row) / Math.max(1, rows - 1)) + (i & 1) * 2);
        const crown = Math.max(y0 - lift, foot - (compact ? 17 : 22));
        const lemon = (seed & 3) === 0 || (count > 2 && i % 3 === 1);
        b(P.ink, tx + (tw >> 1) - 2, foot - 8, 5, 9);
        b(P.wood[0], tx + (tw >> 1) - 1, foot - 8, 3, 8);
        b(P.wood[2], tx + (tw >> 1) - 1, foot - 8, 1, 8);
        foliage(ctx, tx + 1, crown + 1, tw - 2, Math.max(10, foot - crown - 5), { ...P, leaf: lemon ? P.leaf : P.olive }, seed, P.leaf[0]);
        if (!lemon) continue;
        for (let n = 0; n < 6; n++) {
          const lx = tx + 4 + Math.floor(hash(n, seed, 895) * (tw - 10));
          const ly = crown + 4 + Math.floor(hash(n, seed, 896) * Math.max(1, foot - crown - 13));
          b(P.citrus[0], lx, ly + 1, 3, 2);
          b(P.citrus[1], lx, ly, 3, 2);
          b(P.citrus[2], lx, ly, 2, 2);
          b(P.citrus[3], lx, ly, 1, 1);
        }
      }
    }
  }
}

// --- Hillside, terraces and cliffs ---------------------------------------------------

/**
 * Where a retaining wall one tile thick turns a corner between two streets, as from Bell-Tower Alley
 * down to Market Square. In plain masonry that reads as more paving, so the whole run gets a railing,
 * a dark face and a shadow. Returns the way it drops, 'south', 'west' or 'east', or null for any other cell.
 */
export function ledgeDrop(at, c, r) {
  const hill = (x, y) => at(x, y) === 'retaining_wall';
  const street = (x, y) => CITY_WALK.has(at(x, y)) && !String(at(x, y)).startsWith('steps');
  const across = (x, y) => hill(x, y) && street(x - 1, y) && street(x + 1, y) && hill(x, y + 1) && street(x, y + 2);
  if (!hill(c, r)) return null;
  // The end of the wall stands on the run under the upper street, so it drops on its other side.
  if (across(c, r)) return hill(c + 1, r + 1) ? 'west' : hill(c - 1, r + 1) ? 'east' : null;
  if (across(c, r - 1)) return 'south'; // the corner
  if (!street(c, r - 1)) return null;
  for (const dir of [-1, 1]) {
    let x = c;
    while (hill(x, r) && street(x, r - 1)) x += dir;
    if (hill(x, r) && across(x, r - 1)) return 'south';
  }
  return null;
}

function drawLedge(ctx, x, y, P, drop, seed, { endW = false, endE = false, endN = false, turnN = false } = {}) {
  const b = brush(ctx, x, y);
  const [s0, s1, s2, s3] = P.stone;
  const [, i1, i2] = P.iron;
  if (drop === 'south') {
    b(s3, 0, 0, 16, 7);
    b(P.shadow, 0, 4, 16, 2);
    if (endW && turnN) {
      // Corner where a west-facing drop turns east: wrap drop face & coping cleanly and turn the iron rail at x=12.
      b(s0, 0, 0, 8, 8);
      b(s1, 1, 2, 5, 3);
      b(P.ink, 0, 0, 1, 16);
      b(P.ink, 8, 0, 1, 7);
      b(CREAM, 9, 0, 2, 7);
      b(s3, 11, 0, 5, 7);
      b(P.ink, 11, 1, 5, 2);
      b(i2, 12, 1, 4, 1);
      b(P.ink, 11, 0, 3, 6);
      b(i1, 12, 0, 1, 5);
    } else {
      const rx0 = endW ? 5 : 0;
      const rx1 = endE ? 11 : 16;
      // Railing, coping, then the face in shade down to the street below.
      b(P.ink, rx0, 1, rx1 - rx0, 2);
      b(i2, rx0, 1, rx1 - rx0, 1);
      for (const px of [2, 7, 12]) {
        if (px < rx0 || px + 1 > rx1) continue;
        b(P.ink, px, 0, 2, 6);
        b(i1, px, 1, 1, 4);
      }
      if (endW) {
        // West bolted iron end-post & dressed stone newel pier.
        b(P.ink, 4, 0, 2, 6);
        b(i1, 5, 1, 1, 4);
      }
      if (endE) {
        // East bolted iron end-post anchored into a dressed stone end-pier.
        b(P.ink, 9, 0, 2, 6);
        b(i1, 10, 1, 1, 4);
      }
    }
    b(CREAM, 0, 6, 16, 1);
    b(P.ink, 0, 7, 16, 1);
    b(s0, 0, 8, 16, 7);
    for (const [row, shift] of [[8, 0], [12, 5]]) for (const px of [0, 9]) b(s1, (px + shift + seed * 3) % 16 & 14, row, 5, 2);
    b(P.ink, 0, 11, 16, 1);
    b(P.ink, 0, 15, 16, 1);
    b(P.shadow, 0, 16, 16, 5);
    if (endW && !turnN) {
      b(P.ink, 0, 0, 5, 16);
      b(s2, 1, 1, 3, 14);
      b(s3, 1, 1, 3, 5);
      b(CREAM, 1, 1, 3, 1);
      b(s1, 1, 6, 3, 1);
      b(s1, 1, 11, 3, 1);
    }
    if (endE) {
      b(P.ink, 11, 0, 5, 16);
      b(s2, 12, 1, 3, 14);
      b(s3, 12, 1, 3, 5);
      b(CREAM, 12, 1, 3, 1);
      b(s1, 12, 6, 3, 1);
      b(s1, 12, 11, 3, 1);
      b(P.shadow, 16, 2, 3, 16);
    }
    return;
  }
  // Seen from above, edge on. Columns count from the foot of the wall to the street on top.
  const col = (color, i, w = 1, top = 0, h = 16) => b(color, drop === 'west' ? i : 16 - i - w, top, w, h);
  col(s0, 0, 8);
  for (const top of [1, 6, 11]) col(s1, 1 + (top + seed) % 3, 4, top, 3);
  for (const top of [4, 9, 14]) col(P.ink, 0, 8, top, 1);
  col(P.ink, 0);
  col(P.ink, 8);
  col(CREAM, 9, 2);
  col(s3, 11, 5);
  col(P.shadow, 14, 2);
  const ry0 = endN ? 2 : 0;
  col(P.ink, 12, 2, ry0, 16 - ry0);
  col(i2, 12, 1, ry0, 16 - ry0);
  for (const top of [2, 10]) { col(P.ink, 11, 4, top, 3); col(i1, 12, 2, top + 1, 1); }
  if (endN) { col(P.ink, 9, 7, 0, 2); col(CREAM, 10, 5, 1, 1); }
  b(P.shadow, drop === 'west' ? -5 : 16, 0, 5, 16);
}

/** Retaining walls: a dressed face where the ground drops, dry hillside behind it. */
function bakeHillside(ctx, atlas, at, P) {
  const hill = (k) => k === 'retaining_wall';
  forEachCell(at, (k, c, r) => {
    if (!hill(k)) return;
    const ledge = ledgeDrop(at, c, r);
    if (ledge) {
      drawLedge(ctx, c * TILE, r * TILE, P, ledge, c * 5 + r, {
        endW: !ledgeDrop(at, c - 1, r),
        endE: !ledgeDrop(at, c + 1, r),
        endN: !ledgeDrop(at, c, r - 1),
        turnN: ledgeDrop(at, c, r - 1) === 'west',
      });
      return;
    }
    const x = c * TILE;
    const y = r * TILE;
    const south = at(c, r + 1);
    const drops = south === null || CITY_WALK.has(south) || south === 'water';
    if (drops) {
      cell(ctx, atlas, `terrace_face${Math.floor(hash(c, r, 17) * 4)}`, x, y);
      const b = brush(ctx, x, y);
      if (south === 'water') { b(P.sea[0], 0, 13, 16, 3); b(P.leaf[1], 0, 12, 16, 1); b(P.sea[3], (c * 5) & 7, 15, 6, 1); }
      else if (hash(c, r, 901) > 0.86) drawIvy(ctx, x, y, P, c * 3 + r, 12);
      if (CITY_WALK.has(at(c - 1, r)) && at(c - 1, r) !== 'steps') b(P.stone[0], 0, 1, 1, 15);
      if (CITY_WALK.has(at(c + 1, r)) && at(c + 1, r) !== 'steps') b(P.stone[0], 15, 1, 1, 15);
      return;
    }
    macroTile(ctx, atlas, 'scrub', c, r, x, y);
    const b = brush(ctx, x, y);
    const [s0, s1, , s3] = P.stone;
    const north = at(c, r - 1);
    if (CITY_WALK.has(north)) {
      b(s3, 0, 0, 16, 3);
      b(CREAM, 0, 0, 16, 1);
      b(s1, (c * 7) & 15, 0, 1, 3);
      b(s0, 0, 3, 16, 1);
      b(P.shadow, 0, 4, 16, 3);
    }
    if (CITY_WALK.has(at(c - 1, r)) && at(c - 1, r) !== 'steps') { b(s3, 0, 0, 3, 16); b(s0, 3, 0, 1, 16); b(s1, 0, (r * 5) & 15, 3, 1); }
    if (CITY_WALK.has(at(c + 1, r)) && at(c + 1, r) !== 'steps') { b(s0, 12, 0, 1, 16); b(s3, 13, 0, 3, 16); b(s1, 13, (r * 5) & 15, 3, 1); }
  });
  // Shrubs and cypresses, on hillside that has hillside all round it (never on seawalls or clipped by ledges).
  forEachCell(at, (k, c, r) => {
    if (!hill(k) || !hill(at(c, r + 1))) return;
    if (SEA_BED.has(at(c, r + 2)) || ledgeDrop(at, c, r) || ledgeDrop(at, c, r - 1)) return;
    const n = hash(c, r, 902);
    const roomy = hill(at(c, r - 1)) && hill(at(c - 1, r)) && hill(at(c + 1, r))
      && !CITY_WALK.has(at(c, r - 2));
    if (roomy && n > 0.74) drawCypress(ctx, c * TILE + 4, r * TILE - 14, 30, P, c * 9 + r);
    else if (n > 0.5 && !CITY_WALK.has(at(c, r - 1))) {
      const w = 9 + Math.floor(hash(c, r, 903) * 5);
      foliage(ctx, c * TILE + 1, r * TILE + 4, w, 9, { ...P, leaf: n > 0.62 ? P.olive : P.leaf }, c * 5 + r, P.scrub[0]);
    }
  });
}

/** Rock between the houses, in one piece from its weathered crown to its foot. */
function bakeCliffs(ctx, atlas, at, P) {
  const rock = (k) => k === 'cliff_wall';
  forEachCell(at, (k, c, r) => {
    if (!rock(k) && !ROOFS.has(k)) return;
    // Rock also stands behind roofs, whose corners it shows past.
    cell(ctx, atlas, `cliff${Math.floor(hash(c, r, 911) * 6)}`, c * TILE, r * TILE);
  });
  forEachCell(at, (k, c, r) => {
    if (!rock(k)) return;
    const x = c * TILE;
    const y = r * TILE;
    const b = brush(ctx, x, y);
    const [s0, s1, , s3] = P.stone;
    if (!rock(at(c, r - 1))) {
      b(s3, 0, 0, 16, 2);
      b(CREAM, 2, 0, 9, 1);
      b(s1, 0, 2, 16, 1);
      b(P.scrub[1], 0, 0, 3, 1);
      if (hash(c, r, 912) > 0.35) drawIvy(ctx, x, y, P, c * 7 + r, 15);
    }
    if (!rock(at(c, r + 1))) {
      b(s0, 0, 15, 16, 1);
      b(P.paving[0], 0, 13, 16, 2);
      if (CITY_WALK.has(at(c, r + 1))) b(P.shadow, 0, 16, 16, 3);
    }
    if (CITY_WALK.has(at(c - 1, r))) b(s0, 0, 0, 1, 16);
    if (CITY_WALK.has(at(c + 1, r))) b(s0, 15, 0, 1, 16);
  });
}

/**
 * What makes a flight read as a climb and not as striped paving: a stone cheek wall down each
 * side with a post at either end, a bright nosing on the top tread, and a last dark riser that
 * throws its shadow on the ground below.
 */
function edgeStairs(ctx, at, P, rises) {
  const [s0, s1, s2, s3] = P.stone;
  forEachCell(at, (k, c, r) => {
    if (k !== 'steps' && k !== 'steps_ew') return;
    const b = brush(ctx, c * TILE, r * TILE);
    const isEnd = (dc, dr) => at(c + dc, r + dr) !== k;
    if (k === 'steps') {
      const [top, bottom] = [isEnd(0, -1), isEnd(0, 1)];
      if (top) {
        b(s1, 0, 0, 16, 1);
        b(CREAM, 0, 1, 16, 2);
        b(s0, 0, 3, 16, 1);
      }
      if (bottom) {
        b(s0, 0, 12, 16, 2);
        b(P.ink, 0, 14, 16, 2);
        b(P.shadow, 0, 16, 16, 4);
      }
      for (const [side, x, dir] of [[-1, 0, 1], [1, 15, -1]]) {
        if (!isEnd(side, 0)) continue;
        // `dir` points from the outside of the wall in towards the treads.
        const col = (color, i, y = 0, h = 16) => b(color, x + i * dir, y, 1, h);
        col(P.ink, 0);
        col(s3, 1);
        col(CREAM, 2);
        col(s2, 3);
        col(s1, 4);
        col(P.ink, 5);
        for (const i of [6, 7]) col(P.shadow, i);
        for (const i of [1, 2, 3]) col(s1, i, (r * 7) % 13 + 1, 1); // a joint between coping stones
        for (const y of [top ? 0 : null, bottom ? 9 : null]) {
          if (y === null) continue;
          for (let i = 0; i < 7; i++) col(P.ink, i, y, 7);
          for (let i = 1; i < 6; i++) { col(s3, i, y + 1, 3); col(s1, i, y + 4, 2); }
          for (let i = 1; i < 6; i++) col(CREAM, i, y + 1, 1);
        }
      }
      return;
    }
    const high = rises(c, r) === 'l' ? -1 : 1;
    const [top, bottom] = [isEnd(high, 0), isEnd(-high, 0)];
    // Columns counted from the upper end of the tile.
    const col = (color, i, w = 1, y = 0, h = 16) => b(color, high < 0 ? i : 16 - i - w, y, w, h);
    if (top) {
      col(s1, 0);
      col(CREAM, 1, 2);
      col(s0, 3);
    }
    if (bottom) {
      col(s0, 12, 2);
      col(P.ink, 14, 2);
      col(P.shadow, 16, 4);
    }
    for (const [side, y0] of [[-1, 0], [1, 9]]) {
      if (!isEnd(0, side)) continue;
      // Seen from the south: the lit top of the wall, then its face.
      b(P.ink, 0, y0, 16, 7);
      b(CREAM, 0, y0 + 1, 16, 1);
      b(s3, 0, y0 + 2, 16, 2);
      b(s1, 0, y0 + 4, 16, 2);
      b(s1, (c * 7) % 13 + 1, y0 + 1, 1, 3);
      if (side < 0) b(P.shadow, 0, 7, 16, 2);
      for (const i of [top ? 0 : null, bottom ? 9 : null]) {
        if (i === null) continue;
        col(P.ink, i, 7, y0, 7);
        col(s3, i + 1, 5, y0 + 1, 3);
        col(CREAM, i + 1, 5, y0 + 1, 1);
        col(s1, i + 1, 5, y0 + 4, 2);
      }
    }
  });
}

/** A sideways stair climbs towards the end whose landing has the next flight up above it. */
function stairRises(at) {
  const rise = new Map();
  for (const box of regions(at, 'steps_ew')) {
    const leadsUp = (c, dir) => [0, 1, 2, 3].some((i) => at(c + i * dir, box.r0 - 1) === 'steps');
    // With no other flight to go by, as at the tower forecourt, the ground rises inland.
    const side = leadsUp(box.c0 - 1, -1) ? 'l' : 'r';
    for (let r = box.r0; r <= box.r1; r++) for (let c = box.c0; c <= box.c1; c++) rise.set(r * 1000 + c, side);
  }
  return (c, r) => rise.get(r * 1000 + c) ?? 'l';
}

// --- The Glass Conservatory --------------------------------------------------------

/** One tall lancet of the south front, 16 px wide, with the citrus showing through. */
function drawLancet(ctx, x, y, h, P, seed) {
  const b = brush(ctx, x, y);
  const [i0, i1, i2] = P.iron;
  const [g0, g1, g2, g3] = glasshouseFor(P);
  b(i0, 0, 0, 16, h);
  // Spandrels above the arch are small panes too.
  b(g1, 2, 1, 3, 3);
  b(g1, 12, 1, 3, 3);
  for (let r = 1; r < h - 1; r++) {
    const cut = r < 8 ? [7, 5, 4, 3, 2, 2, 1][r - 1] ?? 0 : 0;
    b(i1, 1 + cut, r, 14 - cut * 2, 1);
    if (r < 2) continue;
    const pw = 12 - cut * 2;
    if (pw > 0) b(r < h * 0.45 ? g2 : g1, 2 + cut, r, pw, 1);
  }
  // Leaves crowd the lower panes.
  for (let px = 2; px < 14; px++) {
    const top = Math.round(h * 0.42 + Math.sin(px * 0.9 + seed) * 3 + hash(px, seed, 921) * 5);
    b(P.leaf[0], px, top, 1, h - 1 - top);
    if (hash(px, seed, 922) > 0.25) b(P.leaf[1], px, top, 1, 5);
    if (hash(px, seed, 923) > 0.5) b(P.leaf[2], px, top + Math.floor(hash(px, seed, 924) * 8), 1, 2);
  }
  for (let i = 0; i < 3; i++) {
    const lx = 3 + Math.floor(hash(i, seed, 925) * 9);
    const ly = Math.round(h * 0.55) + Math.floor(hash(i, seed, 926) * h * 0.3);
    b(P.citrus[1], lx, ly, 2, 2);
    b(P.citrus[2], lx, ly, 1, 1);
  }
  // Glazing bars, then the sky sliding across the panes.
  b(i0, 7, 2, 2, h - 3);
  b(i2, 7, 2, 1, h - 3);
  for (const gy of [Math.round(h * 0.36), Math.round(h * 0.68)]) { b(i0, 2, gy, 12, 1); b(i2, 2, gy - 1, 12, 1); }
  for (let i = 0; i < 6; i++) b(g3, 3 + (i >> 1), 13 - i, 2, 1);
  b(P.name === 'saved' ? g3 : '#ffffff', 4, 9, 1, 3);
  for (let i = 0; i < 5; i++) b(g3, 10 + (i >> 1), h - 8 - i, 1, 1);
  // Subtle restrained warm interior lantern glint behind lower panes on the saved night.
  if (P.name === 'saved' && seed % 2 === 0) {
    b(P.glass[1], 9, h - 10, 3, 4);
    b(P.glass[2], 10, h - 9, 1, 2);
  }
  b(i2, 0, 0, 1, h);
  b(P.ink, 15, 0, 1, h);
  void g0;
}

/** Sloping roof glass over the north range, darker towards the gutter. */
function drawGlassRoof(ctx, x, y, w, h, P) {
  const b = brush(ctx, x, y);
  const [i0, i1, i2] = P.iron;
  const [, g1, g2, g3] = glasshouseFor(P);
  b(P.ink, 0, 0, w, h);
  for (let r = 1; r < h - 5; r++) {
    for (let px = 1; px < w - 1; px++) {
      const v = 1 - r / h + (dither(px, r) - 0.5) * 0.24 + ((px + r * 0.6) % 48 < 9 ? 0.24 : 0);
      b(v > 0.86 ? g3 : v > 0.42 ? g2 : g1, px, r);
    }
  }
  for (let r = 11; r < h - 5; r += 12) { b(i1, 1, r, w - 2, 1); b(g3, 1, r + 1, w - 2, 1); }
  for (let px = 0; px < w; px += 16) { b(i0, px, 0, 2, h - 4); b(i2, px, 0, 1, h - 4); }
  // Ridge with a row of finials, and a lead gutter.
  b(P.ink, 0, 0, w, 4);
  b(P.brass[2], 1, 1, w - 2, 2);
  b(P.brass[3], 1, 1, w - 2, 1);
  b(i0, 0, h - 5, w, 5);
  b(i2, 0, h - 4, w, 1);
  b(P.shadow, 0, h, w, 5);
}

function bakeGlasshouse(ctx, at, P) {
  const glazed = (k) => k === 'conservatory_frame' || k === 'glasshouse_front';
  const b = brush(ctx);
  const front = regions(at, 'glasshouse_front').sort((p, q) => p.c0 - q.c0);
  if (!front.length) return;
  const row = front[0].r0;
  let top = row;
  while (at(front[0].c0, top - 1) === 'conservatory_frame' && at(front[0].c1, top - 1) === 'conservatory_frame') top--;
  // Side ranges, seen along their roofs.
  forEachCell(at, (k, c, r) => {
    if (k !== 'conservatory_frame' || r >= top) return;
    const x = c * TILE;
    const y = r * TILE;
    const [i0, , i2] = P.iron;
    const [, g1, g2, g3] = glasshouseFor(P);
    b(i0, x, y, 16, 16);
    b(g1, x + 2, y + 1, 12, 14);
    b(g2, x + 2, y + 1, 7, 14);
    b(g3, x + 3, y + 2, 2, 10);
    b(P.leaf[1], x + 10, y + 5 + (r % 3) * 2, 3, 5);
    b(P.leaf[2], x + 10, y + 5 + (r % 3) * 2, 1, 3);
    b(i2, x, y, 1, 16);
    b(i2, x + 1, y, 14, 1);
    if (!glazed(at(c + 1, r))) { b(P.stone[3], x + 14, y, 2, 16); b(P.shadow, x + 16, y, 3, 16); }
    if (!glazed(at(c - 1, r))) { b(P.ink, x, y, 1, 16); b(P.stone[2], x + 1, y, 2, 16); }
  });
  // North range: the largest full block of roof at the top.
  const frame = regions(at, 'conservatory_frame').sort((p, q) => p.r0 - q.r0)[0];
  if (frame && frame.r0 < top) {
    let r1 = frame.r0;
    const full = (r) => { for (let c = frame.c0; c <= frame.c1; c++) if (at(c, r) !== 'conservatory_frame') return false; return true; };
    while (full(r1 + 1)) r1++;
    drawGlassRoof(ctx, frame.c0 * TILE, frame.r0 * TILE, (frame.c1 - frame.c0 + 1) * TILE, (r1 - frame.r0 + 1) * TILE, P);
  }
  // South front: lancets the full height of the wall, on a limestone plinth.
  const y0 = top * TILE;
  const h = (row - top + 1) * TILE;
  for (const { c0, c1 } of front) {
    const x0 = c0 * TILE;
    const w = (c1 - c0 + 1) * TILE;
    for (let c = c0; c <= c1; c++) drawLancet(ctx, c * TILE, y0 + 7, h - 14, P, c * 3 + 1);
    // Cornice and cresting.
    b(P.ink, x0, y0, w, 8);
    b(P.iron[1], x0, y0 + 3, w, 4);
    b(P.iron[3], x0, y0 + 3, w, 1);
    b(P.brass[2], x0, y0 + 6, w, 1);
    for (let px = x0 + 3; px < x0 + w - 2; px += 8) {
      b(P.brass[3], px, y0 + 1, 2, 2);
      b(P.iron[2], px - 2, y0 + 2, 6, 1);
    }
    const foot = y0 + h;
    b(P.ink, x0, foot - 7, w, 7);
    b(P.stone[3], x0, foot - 6, w, 2);
    b(P.stone[2], x0, foot - 4, w, 3);
    for (let px = x0 + 11; px < x0 + w; px += 16) b(P.stone[0], px, foot - 6, 1, 5);
    b(P.shadow, x0, foot, w, 4);
  }
  // Portal: iron jambs beside the tiled way in. The fanlight is an overhead span.
  for (const { c0, c1 } of regions(at, 'glasshouse_portal')) {
    for (const [x, lit] of [[c0 * TILE, true], [(c1 + 1) * TILE - 5, false]]) {
      b(P.ink, x, y0, 5, h);
      b(P.iron[1], x + 1, y0, 3, h);
      b(P.iron[lit ? 3 : 2], x + 1, y0, 1, h);
      for (let y = y0 + 10; y < y0 + h - 4; y += 12) { b(P.brass[2], x + 1, y, 3, 2); b(P.brass[3], x + 1, y, 2, 1); }
      b(P.stone[0], x, y0 + h - 6, 5, 6);
      b(P.stone[3], x + 1, y0 + h - 6, 3, 4);
    }
    b(P.brass[2], c0 * TILE + 5, y0 + h - 2, (c1 - c0 + 1) * TILE - 10, 1);
    b(P.brass[3], c0 * TILE + 5, y0 + h - 3, (c1 - c0 + 1) * TILE - 10, 1);
  }
}

/** Arched fanlight over the conservatory's way in. */
function paintFanlight(ctx, w, h, P) {
  const b = brush(ctx);
  const [, g1, g2, g3] = glasshouseFor(P);
  const cx = w >> 1;
  const R = cx - 1;
  const base = h - 3;
  for (let y = 4; y < base; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx;
      const dy = (base - y - 0.5) * (R / (base - 5));
      const r = Math.hypot(dx, dy);
      if (r > R) continue;
      const a = Math.atan2(dy, dx) / Math.PI;
      const bar = Math.abs(((a * 7) % 1) - 0.5) > 0.5 - 5 / (r + 4) * 0.28;
      let c;
      if (r > R - 1.2) c = P.ink;
      else if (r > R - 3) c = dx < 0 ? P.iron[3] : P.iron[1];
      else if (r > R - 4) c = P.brass[2];
      else if (r < 6) c = r < 4 ? P.brass[3] : P.iron[0];
      else if (bar || Math.abs(r - R * 0.58) < 0.8) c = P.iron[0];
      else c = dx + dy * 0.4 < -4 ? g3 : dx < 6 ? g2 : g1;
      b(c, x, y);
    }
  }
  b(P.ink, 0, base - 1, w, 4);
  b(P.iron[2], 1, base, w - 2, 1);
  b(P.brass[2], 1, base + 1, w - 2, 1);
  b(P.ink, cx - 2, 0, 4, 7);
  b(P.brass[3], cx - 1, 1, 2, 5);
}

// --- Overhead spans ----------------------------------------------------------------
// Each arch, pergola and bridge is its own picture with the line where it meets the
// ground. The renderer sorts it with the actors: it covers someone underneath or
// behind it, and never someone who has come out on its south side.

/** Carved voussoir arch over a lane, springing from the walls on either side. */
function paintStoneArch(ctx, w, h, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const cx = w / 2;
  const rx = cx - 9;
  const spring = h;
  const ry = h - 13;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (spring - y - 0.5) / ry;
      const r = Math.hypot(dx, dy);
      if (r < 1) continue;
      const ring = r < 1 + 8 / ry * 0.9;
      const a = Math.atan2(dy, dx) / Math.PI;
      const joint = Math.abs(((a * 11) % 1) - 0.5) > 0.44;
      let c;
      if (r < 1.1) c = s0;
      else if (ring) c = joint ? s1 : a > 0.5 ? s3 : s2;
      else if (y < 5) c = y < 1 ? P.ink : y < 3 ? s3 : y < 4 ? s2 : s0;
      else c = (y - 5) % 5 === 4 ? s1 : (x + ((y - 5) / 5 | 0) * 5) % 11 === 0 ? s1 : s2;
      b(c, x, y);
    }
  }
  b(CREAM, 1, 1, w - 2, 1);
  // Keystone.
  const k = Math.round(cx);
  b(P.ink, k - 5, 2, 10, 13);
  b(s3, k - 4, 3, 8, 11);
  b(CREAM, k - 4, 3, 8, 1);
  b(s1, k + 2, 4, 2, 10);
  b(P.brass[2], k - 1, 6, 3, 4);
  b(P.brass[3], k - 1, 6, 1, 3);
  b(P.ink, 0, 0, 1, h);
  b(P.ink, w - 1, 0, 1, h);
  drawIvy(ctx, w - 17, 1, P, w, 12);
}

/** Timber rafters under a vine in flower. Gaps let the street show through. */
function paintPergola(ctx, w, h, P, seed) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  // Posts at the front corners.
  for (const x of [1, w - 5]) {
    b(P.ink, x, 8, 4, h - 8);
    b(w2, x + 1, 8, 2, h - 9);
    b(w3, x + 1, 8, 1, h - 9);
  }
  const deep = h - 14;
  for (let x = 6; x < w - 6; x += 9) {
    b(P.ink, x - 1, 1, 4, deep + 4);
    b(w3, x, 1, 1, deep + 3);
    b(w2, x + 1, 1, 1, deep + 3);
  }
  for (const y of [4, deep]) {
    b(P.ink, 0, y, w, 5);
    b(w3, 0, y + 1, w, 1);
    b(w2, 0, y + 2, w, 1);
    b(w1, 0, y + 3, w, 1);
  }
  b(w0, 0, deep + 5, w, 1);
  const clumps = Math.round(w / 11);
  for (let i = 0; i < clumps; i++) {
    const cw = 13 + Math.floor(hash(i, seed, 931) * 6);
    const cx = Math.min(w - cw - 1, Math.max(1, Math.round((i / Math.max(1, clumps - 1)) * (w - cw))));
    foliage(ctx, cx, 2 + (i % 2) * Math.max(3, deep - 9), cw, 9 + Math.floor(hash(i, seed, 932) * 4), P, seed + i);
  }
  for (let i = 0; i < clumps * 3; i++) {
    const x = 2 + Math.floor(hash(i, seed, 933) * (w - 7));
    const y = 3 + Math.floor(hash(i, seed, 934) * (deep + 3));
    b(P.bloom[0], x, y + 1, 3, 2);
    b(P.bloom[1], x, y, 3, 2);
    b(P.bloom[2], x, y, 2, 1);
    if (i % 3 === 0) b(P.bloom[3], x, y, 1, 1);
  }
}

/** Stone gallery from house to house: iron rail, flower box, arched underside. */
function paintBalconyBridge(ctx, w, h, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const deck = 10;
  // Walkway floor glimpsed behind the rail.
  b(P.ink, 0, 2, w, deck + 1);
  b(P.paving[1], 1, 6, w - 2, deck - 5);
  b(P.paving[2], 1, 8, w - 2, 2);
  b(P.ink, 0, 2, w, 2);
  b(P.iron[3], 1, 2, w - 2, 1);
  for (let x = 2; x < w - 1; x += 4) { b(P.iron[0], x, 3, 1, deck - 2); b(P.iron[2], x, 5, 1, 1); }
  // Deck edge and arched soffit.
  b(P.ink, 0, deck, w, 1);
  b(s3, 0, deck + 1, w, 3);
  b(CREAM, 1, deck + 1, w - 2, 1);
  b(s0, 0, deck + 4, w, 1);
  const cx = w / 2;
  for (let y = deck + 5; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x + 0.5 - cx) / (cx - 5);
      const dy = (h - y - 0.5) / (h - deck - 7);
      const r = Math.hypot(dx, dy);
      if (r < 1) continue;
      b(r < 1.14 ? s0 : (x + y * 2) % 9 === 0 ? s1 : s2, x, y);
    }
  }
  for (const x of [5, w - 19]) {
    b(P.ink, x, 5, 14, 5);
    b(P.roof[2], x + 1, 6, 12, 3);
    b(P.roof[3], x + 1, 6, 12, 1);
    b(P.leaf[1], x, 3, 14, 3);
    for (let i = 0; i < 6; i++) { b(P.leaf[2], x + i * 2, 2 + (i % 2), 1, 2); b(i % 2 ? P.bloom[2] : P.citrus[2], x + 1 + i * 2, 3 + (i % 3), 2, 1); }
  }
  b(P.ink, 0, 2, 1, h - 2);
  b(P.ink, w - 1, 2, 1, h - 2);
}

// kind: [painter, px over each side, px above the span]
const SPANS = {
  stone_arch: [paintStoneArch, 8, 12],
  pergola: [paintPergola, 0, 6],
  balcony_bridge: [paintBalconyBridge, 6, 10],
};

/** Pictures of the overhead spans, and soft shade on the ground below them. */
function bakeSpans(ctx, room, at, P) {
  const over = kindGrid(room.overhead, room.legend);
  const spans = [];
  const add = (x, y, w, h, paint, base = y + h) => {
    const s = createSurface(w, h);
    paint(s.ctx);
    spans.push({ canvas: s.canvas, x, y, w, h, base });
  };
  for (const [kind, [paint, side, rise]] of Object.entries(SPANS)) {
    for (const { c0, r0, c1, r1 } of regions(over, kind)) {
      const x = c0 * TILE;
      const y = r0 * TILE;
      const w = (c1 - c0 + 1) * TILE;
      const h = (r1 - r0 + 1) * TILE;
      if (kind === 'pergola') drawDapple(ctx, x, y + 4, w, h, P);
      else brush(ctx)(P.shadow, x, y + 5, w, h - 1);
      add(x - side, y - rise, w + side * 2, h + rise, (c) => paint(c, w + side * 2, h + rise, P, c0 * 5 + r0));
    }
  }
  // The fanlight belongs to the front wall, so it hides whoever is still inside.
  for (const { c0, r0, c1, r1 } of regions(at, 'glasshouse_portal')) {
    let top = r0;
    while (at(c0 - 1, top - 1) === 'conservatory_frame') top--;
    const w = (c1 - c0 + 1) * TILE;
    add(c0 * TILE, top * TILE - 14, w, 27, (c) => paintFanlight(c, w, 27, P), (r1 + 1) * TILE);
  }
  return spans;
}

/** Doorway in a stone surround, as wide as its run of tiles. */
function bakeDoorRecesses(ctx, at, P) {
  for (const { c0, r0, c1, r1 } of regions(at, 'door_recess')) {
    const w = (c1 - c0 + 1) * TILE;
    const h = (r1 - r0 + 1) * TILE;
    const b = brush(ctx, c0 * TILE, r0 * TILE);
    const [s0, s1, s2, s3] = P.stone;
    b(P.ink, 0, 0, w, h);
    b(s3, 1, 0, w - 2, 4);
    b(CREAM, 1, 0, w - 2, 1);
    for (let x = 6; x < w - 3; x += 6) b(s1, x, 0, 1, 4);
    b(s2, 1, 4, 3, h - 4);
    b(s1, w - 4, 4, 3, h - 4);
    b('#161118', 5, 5, w - 10, h - 5);
    b(P.wood[0], 6, 6, w - 12, h - 9);
    for (let x = 9; x < w - 7; x += 4) b(P.wood[1], x, 6, 2, h - 9);
    b(s0, 5, h - 3, w - 10, 1);
    b(s2, 5, h - 2, w - 10, 2);
  }
}

/**
 * Concentric brass alignment rings, bearing lines and cyan degree ticks, inlaid
 * across a whole rotunda. Rings are centred on the floor and clipped to it.
 */
function inlayRotunda(ctx, at, P) {
  if (regions(at, 'core_compass').length) return; // U07 has a dial of its own
  const b = brush(ctx);
  for (const { c0, r0, c1, r1 } of regions(at, 'optical_floor')) {
    const cx = ((c0 + c1 + 1) * TILE) / 2;
    const cy = ((r0 + r1 + 1) * TILE) / 2;
    const reach = Math.max(c1 - c0, r1 - r0) * TILE;
    const rings = [36, 68, 100, 132, 156].filter((R) => R < reach);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (at(c, r) !== 'optical_floor') continue;
        for (let py = 0; py < TILE; py++) {
          for (let px = 0; px < TILE; px++) {
            const x = c * TILE + px;
            const y = r * TILE + py;
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            const d = Math.hypot(dx, dy);
            const lit = -dx - dy > 0;
            const near = rings.find((R) => d - R > -2 && d - R < 8);
            if (near !== undefined) {
              const e = d - near;
              if (Math.abs(e) < 1) { b(e < 0 === lit ? P.brass[2] : P.brass[1], x, y); continue; }
              if (e >= 1 && e < 2) { b(P.basalt[0], x, y); continue; }
              // Degree ticks stand outside each ring: long cyan every 30, short brass every 10.
              const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
              const off = (step) => (Math.abs(deg - Math.round(deg / step) * step) * Math.PI * d) / 180;
              if (e >= 2 && e < 7 && off(30) < 1) { b(e < 5 ? P.lunar[2] : P.lunar[1], x, y); continue; }
              if (e >= 2 && e < 4 && off(10) < 0.5) { b(P.brass[1], x, y); continue; }
            }
            // Hairline bearings run out to the three wells and the great door.
            if (d > 38 && (Math.abs(dx) < 1 || Math.abs(dy) < 1)) {
              const dash = Math.floor(d) % 16;
              b(dash < 2 ? P.lunar[2] : P.brass[0], x, y);
            }
          }
        }
        // A brass kerb closes the inlay where it meets plain slabs.
        const x = c * TILE;
        const y = r * TILE;
        const open = (cc, rr) => at(cc, rr) !== 'optical_floor';
        if (open(c, r - 1)) b(P.brass[1], x, y, 16, 1);
        if (open(c, r + 1)) b(P.brass[0], x, y + 15, 16, 1);
        if (open(c - 1, r)) b(P.brass[1], x, y, 1, 16);
        if (open(c + 1, r)) b(P.brass[0], x + 15, y, 1, 16);
      }
    }
  }
}

/**
 * The lunar ephemeris: one engraved dial across the whole floor under the pendulum, with
 * cyan index marks, the Moon's eight phases, and a 16-point rose.
 */
function inlayCoreCompass(ctx, at, P) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.brass;
  // The dial runs out over the ring of polished slabs round the core as well.
  const dial = (k) => k === 'core_compass' || k === 'optical_floor';
  for (const box of regions(at, 'core_compass')) {
    const [c0, r0, c1, r1] = [box.c0 - 1, box.r0 - 1, box.c1 + 1, box.r1 + 1];
    const cx = ((c0 + c1 + 1) * TILE) / 2;
    const cy = ((r0 + r1 + 1) * TILE) / 2;
    const R = ((Math.min(c1 - c0, r1 - r0) + 1) * TILE) / 2;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!dial(at(c, r))) continue;
        for (let py = 0; py < TILE; py++) {
          for (let px = 0; px < TILE; px++) {
            const x = c * TILE + px;
            const y = r * TILE + py;
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            const d = Math.hypot(dx, dy);
            const a = Math.atan2(dy, dx);
            const deg = ((a * 180) / Math.PI + 360) % 360;
            const lit = -dx - dy > 0;
            const near = (step) => (Math.abs(deg - Math.round(deg / step) * step) * Math.PI * d) / 180;
            // Every third degree on the rim, every thirtieth in cyan.
            if (Math.abs(d - (R - 4)) < 1.5) b(lit ? b3 : b2, x, y);
            else if (Math.abs(d - (R - 18)) < 1) b(lit ? b2 : b1, x, y);
            else if (d < R - 5 && d > R - 17) {
              if (near(30) < 1.2) b(P.lunar[3], x, y);
              else if (near(10) < 0.8) b(P.lunar[2], x, y);
              else if (d > R - 10 && near(5) < 0.6) b(b2, x, y);
            } else if (Math.abs(d - (R - 38)) < 1) b(lit ? b2 : b1, x, y);
            else if (d < R - 18 && d > R - 38) {
              // Seven visible lunar-phase medallions (6:00, k === 2, is cleared cleanly under Vernier Console).
              const k = Math.round(deg / 45) % 8;
              const mx = Math.cos((k * Math.PI) / 4) * (R - 28);
              const my = Math.sin((k * Math.PI) / 4) * (R - 28);
              const mr = Math.hypot(dx - mx, dy - my);
              if (k !== 2 && mr < 7) {
                const shadow = ((k - 4) / 4) * 13;
                const inLight = k === 0 ? false : Math.hypot(dx - mx - shadow, dy - my) > 6.4 || k === 4;
                b(mr > 6 ? b3 : (k === 4 || inLight) ? P.lunar[3] : P.lunar[0], x, y);
              } else if (near(15) < 0.6) b(b0, x, y);
            } else if (d < R - 38 && d > 20) {
              // Rose: long points on the quarters, short between, each half lit.
              const span = (R - 40);
              const turn = ((deg / 45) % 1 + 1) % 1;
              const side = Math.min(turn, 1 - turn) * 45;
              const long = Math.round(deg / 45) % 2 === 0;
              const reach = long ? span : span * 0.72;
              const wide = (long ? 15 : 11) * (1 - d / reach);
              if (d < reach && side < wide) b(turn > 0.5 ? (side < 0.8 ? '#fff0c0' : b3) : b1, x, y);
            }
          }
        }
        const open = (cc, rr) => at(cc, rr) === 'basalt_floor';
        const x = c * TILE;
        const y = r * TILE;
        if (open(c, r - 1)) b(b1, x, y, 16, 1);
        if (open(c, r + 1)) b(b0, x, y + 15, 16, 1);
        if (open(c - 1, r)) b(b1, x, y, 1, 16);
        if (open(c + 1, r)) b(b0, x + 15, y, 1, 16);
      }
    }
  }
}

const CORE_GEAR = { x: 288, y: 208, inner: 176, outer: 206, tooth: 8, teeth: 52, spokes: 8 };

/** The great wheel under U07 at a point `dx, dy` from its hub, or null where there is only the dark. */
function coreGearTone(dx, dy, x, y) {
  const { inner, outer, tooth, teeth, spokes } = CORE_GEAR;
  const [dark, mid, bright, lip] = ['#241a12', '#3a2a18', '#5c4424', '#7d6034'];
  const d = Math.hypot(dx, dy);
  const turn = Math.atan2(dy, dx) / (Math.PI * 2) + 1;
  const lit = -dx - dy > 0; // the light is from the north-west, as on the dial
  if (d >= outer + tooth) return null;
  if (d >= outer) {
    const u = (turn * teeth) % 1;
    if (u > 0.56) return null;
    return u < 0.05 || u > 0.51 || d > outer + tooth - 1 ? lip : d > outer + 2 ? bright : mid;
  }
  if (d >= outer - 2) return lit ? lip : bright;
  if (d >= outer - 7) return mid;
  if (d >= outer - 9) return '#090c13';
  if (d >= inner + 6) {
    // The iron web, riveted through every five degrees.
    const off = Math.abs(((turn * 72) % 1) - 0.5) * (Math.PI * 2 * d) / 72;
    const rivet = Math.hypot(off, d - 189);
    if (rivet < 2) return rivet < 1 ? lip : bright;
    if (rivet < 3) return '#090c13';
    return dither(x, y) > 0.75 ? '#222b3b' : '#1a2130';
  }
  if (d >= inner + 4) return '#090c13';
  if (d >= inner + 1) return mid;
  if (d >= inner) return lit ? bright : lip;
  const arm = Math.abs((((turn * spokes) % 1) - 0.5) * Math.PI * 2 * d) / spokes; // px from the middle of a spoke
  if (arm < 9) return arm > 7.6 ? bright : arm > 5 ? mid : arm > 4 ? '#090c13' : dark;
  return null;
}

/**
 * One gear wider than the room, seen through U07's four outer pits. Their cells come off the live list
 * so that it stays in view. Returns its rim as light for each pit, for the renderer to lay on at the lock.
 */
function bakeCoreGear(ctx, at, live) {
  const { x: gx, y: gy, inner, outer } = CORE_GEAR;
  const b = brush(ctx);
  const rims = [];
  for (const { c0, r0, c1, r1 } of regions(at, 'deep_shaft')) {
    if (c0 * TILE <= gx && (c1 + 1) * TILE >= gx) continue; // the pendulum's own well
    const [left, top] = [c0 * TILE, r0 * TILE];
    const rim = createSurface((c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE);
    const shine = brush(rim.ctx, -left, -top);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (at(c, r) !== 'deep_shaft') continue;
        live[r * at.cols + c] = 0;
        const [x0, y0] = [c * TILE, r * TILE];
        const under = at(c, r - 1) !== 'deep_shaft';
        b('#070a12', x0, y0, TILE, TILE);
        for (let y = y0; y < y0 + TILE; y++) {
          for (let x = x0; x < x0 + TILE; x++) {
            if (under && y < y0 + 4) continue; // in the shade of the kerb
            const [dx, dy] = [x + 0.5 - gx, y + 0.5 - gy];
            const tone = coreGearTone(dx, dy, x, y);
            if (tone) b(tone, x, y);
            const d = Math.hypot(dx, dy);
            if (Math.abs(d - outer + 0.6) < 0.55) shine('#d6f4fa', x, y);
            else if (Math.abs(d - inner - 0.5) < 0.55) shine('#1d7a91', x, y);
          }
        }
      }
    }
    rims.push({ canvas: rim.canvas, x: left, y: top });
  }
  return rims;
}

/** The lift's landing: a basalt slab with a brass border, let in flush round its foot. */
function inlayLiftLanding(ctx, P) {
  const b = brush(ctx, 368, 353);
  const [b0, b1, b2, b3] = P.brass;
  b(P.ink, 0, 0, 64, 30);
  b(b1, 1, 1, 62, 28);
  b(b2, 1, 1, 62, 1);
  b(b0, 1, 28, 62, 1);
  b(P.ink, 3, 3, 58, 24);
  b('#1c2537', 4, 4, 56, 22);
  b('#26324a', 4, 4, 56, 1);
  for (const x of [22, 41]) b(P.basalt[0], x, 4, 1, 22); // three slabs
  b(b0, 7, 22, 50, 1);
  for (const x of [2, 61]) for (const y of [2, 14, 27]) b(b3, x, y);
}

/** Limestone faces over the vault floor, a ragged ledge down the sides, and tide-worn thresholds. */
function bakeCavern(ctx, atlas, at, P) {
  forEachCell(at, (k, c, r) => {
    if (k !== 'cavern_wall') {
      if (k !== 'arch_stone') return;
      // Where the arch's own rock meets cut slabs, it wears down in a rounded lip.
      const b = brush(ctx, c * TILE, r * TILE);
      const cut = (cc, rr) => at(cc, rr) === 'basalt_floor';
      for (let i = 0; i < TILE; i++) {
        const n = 1 + Math.floor(hash(c * 16 + i, r, 751) * 2);
        if (cut(c, r - 1)) { b('#0f1520', i, 0, 1, n); b('#c9a878', i, n); }
        if (cut(c, r + 1)) { b('#0f1520', i, 16 - n, 1, n); b('#5f4b3c', i, 15 - n); }
        if (cut(c - 1, r)) { b('#0f1520', 0, i, n, 1); b('#c9a878', n, i); }
        if (cut(c + 1, r)) { b('#0f1520', 16 - n, i, n, 1); b('#5f4b3c', 15 - n, i); }
      }
      return;
    }
    const wall = (kk) => kk === null || kk === 'cavern_wall' || kk === 'basalt_wall';
    const x = c * TILE;
    const y = r * TILE;
    if (!wall(at(c, r + 1))) { cell(ctx, atlas, `cavern_front${Math.floor(hash(c, r, 752) * 4)}`, x, y); return; }
    const b = brush(ctx, x, y);
    for (let i = 0; i < TILE; i++) {
      const n = 2 + Math.floor(hash((c * 16 + i) >> 1, r, 753) * 3);
      const m = 2 + Math.floor(hash(c, (r * 16 + i) >> 1, 754) * 3);
      if (!wall(at(c, r - 1))) { b(P.ink, i, 0, 1, 1); b(HONEY[3], i, 1, 1, n - 1); b(HONEY[1], i, n); }
      if (!wall(at(c + 1, r))) { b(P.ink, 15, i); b(HONEY[2], 15 - m, i, m, 1); b(HONEY[4], 15 - m, i); }
      if (!wall(at(c - 1, r))) { b(P.ink, 0, i); b(HONEY[2], 1, i, m, 1); b(HONEY[0], 1 + m, i); }
    }
  });
}

/** U01: a runner let into the floor, starting cleanly below the ladder threshold markers and leading to Hatch #0. */
function inlayRelayRunner(ctx, P) {
  const b = brush(ctx);
  const [b0, b1, b2] = P.brass;
  // Starts cleanly at y = 62 below the ladder threshold beacons, then turns east to Hatch #0.
  const layer = (color, inset) => {
    b(color, 50 + inset, 62 + inset, 28 - inset * 2, 27 - inset * 2);
    b(color, 50 + inset, 68 + inset, 158 - inset * 2, 21 - inset * 2);
  };
  layer(P.ink, 0);
  layer(b1, 1);
  layer('#2a191d', 2);
  layer(b0, 4);
  layer('#2a191d', 5);
  b(b2, 51, 63, 26, 1);
  b(b2, 77, 69, 130, 1);
  for (let x = 88; x < 200; x += 16) {
    for (let i = 0; i < 3; i++) b(i ? b0 : b1, x - 2 + i, 78 - i, 5 - i * 2, 1 + i * 2);
  }
}

/** U01: copper dispatch tubes along the north wall, terminating cleanly at a bolted flange left of the HUD mute button. */
function bakeRelayTubes(ctx, P) {
  const b = brush(ctx);
  const [dark, mid, light, shine] = ['#4a2418', '#8a4a2c', '#b86c40', '#e0a070'];
  const across = (x0, x1, y) => {
    b(P.shadow, x0, y + 7, x1 - x0, 2);
    b(P.ink, x0, y, x1 - x0, 7);
    b(mid, x0, y + 1, x1 - x0, 5);
    b(light, x0, y + 2, x1 - x0, 2);
    b(shine, x0, y + 2, x1 - x0, 1);
    b(dark, x0, y + 5, x1 - x0, 1);
  };
  const down = (x, y0, y1) => {
    b(P.ink, x - 3, y0, 7, y1 - y0);
    b(mid, x - 2, y0, 5, y1 - y0);
    b(light, x - 1, y0, 2, y1 - y0);
    b(shine, x - 1, y0, 1, y1 - y0);
    b(dark, x + 2, y0, 1, y1 - y0);
  };
  const collar = (x, y, wide) => {
    const [w, h] = wide ? [11, 4] : [4, 9];
    b(P.ink, x - (w >> 1), y, w, h);
    b(P.brass[2], x - (w >> 1) + 1, y + 1, w - 2, h - 2);
    b(P.brass[3], x - (w >> 1) + 1, y + 1, wide ? w - 2 : 1, wide ? 1 : h - 2);
  };
  const [high, low] = [5, 14];
  // Drops first, so that each run closes over the top of its own.
  for (const [x, y0, y1] of [[40, high + 2, 45], [56, low + 2, 31], [312, low + 2, 45], [155, low + 2, 24], [213, low + 2, 24]]) down(x, y0, y1);
  // Top pipe ends cleanly at x = 342 (16 px left of the HUD mute button at x = 358) in a riveted wall flange.
  across(37, 342, high);
  across(53, 316, low);
  // Riveted brass wall flange terminating the right end of the top pipe.
  b(P.ink, 340, high - 2, 9, 11);
  b(P.brass[1], 341, high - 1, 7, 9);
  b(P.brass[2], 341, high - 1, 5, 8);
  b(P.brass[3], 342, high, 2, 6);
  for (const fy of [high, high + 6]) {
    b(P.brass[3], 346, fy);
    b(P.brass[0], 347, fy);
  }
  // Rounded shoulders where a run turns down.
  for (const [x, y] of [[37, high], [53, low], [315, low]]) b(P.basalt[1], x, y, 1, 1);
  for (const x of [112, 184, 272, 318]) collar(x, high - 1, false);
  for (const x of [84, 128, 184, 264]) collar(x, low - 1, false);
  for (const x of [40, 312]) collar(x, 42, true);
  collar(56, 28, true);
  for (const x of [155, 213]) collar(x, 21, true);
}

/** Recessed brass conduit lines & optical cyan floor strips in Selenostat halls. */
function decorateSelenostat(ctx, at, P) {
  const b = brush(ctx);
  const isWallFront = (cc, rr) => {
    if (at(cc, rr) !== 'basalt_wall') return false;
    const south = at(cc, rr + 1);
    return Boolean(south && south !== 'basalt_wall' && south !== 'deep_shaft' && south !== 'cavern_wall');
  };
  forEachCell(at, (k, c, r) => {
    const x = c * TILE;
    const y = r * TILE;
    // Directional recessed brass conduit channels running strictly parallel to adjacent iron_grating borders.
    if (k === 'basalt_floor') {
      if (at(c, r - 1) === 'iron_grating') {
        b(P.brass[0], x + 2, y + 2, 12, 2);
        b(P.brass[2], x + 2, y + 2, 12, 1);
      }
      if (at(c, r + 1) === 'iron_grating') {
        b(P.brass[0], x + 2, y + 12, 12, 2);
        b(P.brass[2], x + 2, y + 12, 12, 1);
      }
      if (at(c - 1, r) === 'iron_grating') {
        b(P.brass[0], x + 2, y + 2, 2, 12);
        b(P.brass[2], x + 2, y + 2, 1, 12);
      }
      if (at(c + 1, r) === 'iron_grating') {
        b(P.brass[0], x + 12, y + 2, 2, 12);
        b(P.brass[2], x + 12, y + 2, 1, 12);
      }
      // Recessed cyan optical floor guide strip set neatly into a riveted dark-brass bezel
      if (at(c + 1, r) === 'door_recess_dark' || at(c - 1, r) === 'door_recess_dark'
        || at(c, r - 1) === 'door_recess_dark' || at(c, r + 1) === 'door_recess_dark') {
        b(P.ink, x + 3, y + 5, 10, 6);
        b(P.brass[1], x + 4, y + 6, 8, 4);
        b(P.brass[2], x + 4, y + 6, 8, 1);
        b(P.lunar[1], x + 5, y + 7, 6, 2);
        b(P.lunar[2], x + 6, y + 7, 4, 2);
      }
    }
    // Outer brass caution jambs on ladder_well spans (never splitting a 2-tile well down the center).
    if (k === 'ladder_well') {
      if (at(c - 1, r) !== 'ladder_well') {
        b(P.ink, x, y, 3, 16);
        b(P.brass[2], x + 1, y, 2, 16);
        b(P.brass[3], x + 1, y, 1, 16);
      }
      if (at(c + 1, r) !== 'ladder_well') {
        b(P.ink, x + 13, y, 3, 16);
        b(P.brass[2], x + 13, y, 2, 16);
        b(P.brass[1], x + 14, y, 1, 16);
      }
    }
    // Clean riveted corner pilaster trim where a basalt wall cap meets an adjacent exposed basalt wall face.
    if (k === 'basalt_wall' && !isWallFront(c, r)) {
      if (isWallFront(c + 1, r)) {
        b(P.ink, x + 13, y, 3, 16);
        b(P.basalt[2], x + 14, y, 2, 16);
        b(P.brass[2], x + 14, y + 2, 2, 12);
        b(P.brass[3], x + 14, y + 2, 1, 12);
      }
      if (isWallFront(c - 1, r)) {
        b(P.ink, x, y, 3, 16);
        b(P.basalt[2], x, y, 2, 16);
        b(P.brass[2], x, y + 2, 2, 12);
        b(P.brass[3], x, y + 2, 1, 12);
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
      const numeralGlyphs = [
        ['###', '.#.', '.#.', '.#.', '###'], // I
        ['#####', '.#.#.', '.#.#.', '.#.#.', '#####'], // II
        ['#######', '.#.#.#.', '.#.#.#.', '.#.#.#.', '#######'], // III
        ['###.#.#', '.#..#.#', '.#..#.#', '.#..#.#', '###..#.'], // IV
      ];
      notches.forEach((off, idx) => {
        if (at(c + off, r) !== 'baffle_track') return;
        const cx = (c + off) * TILE + 8;
        const ny = r * TILE + 12;
        b(P.ink, cx - 3, ny, 6, 4);
        b(P.brass[3], cx - 2, ny + 1, 4, 2);
        if (idx === 1 || idx === 2) b(P.lunar[2], cx - 1, ny + 1, 2, 1);
        // Crisp brass-rimmed micro-numeral floor plate I-IV directly beneath each notch pip.
        const glyph = numeralGlyphs[idx];
        const gw = glyph[0].length;
        const pw = gw + 4;
        const px = cx - (pw >> 1);
        const py = r * TILE + 16;
        b(P.ink, px, py, pw, 7);
        b('#0b1220', px + 1, py + 1, pw - 2, 5);
        b(P.brass[1], px + 1, py, pw - 2, 1);
        stamp(ctx, glyph, { '#': P.brass[3] }, px + 2, py + 1);
      });
    }
  });
}

const KELP_REACH = 2;
const kelpWeights = Float64Array.from(
  { length: KELP_REACH * TILE + TILE + 1 },
  (_, d) => Math.exp(-(d * d) / 144),
);

/** Feather kelp_silt organically into adjacent basalt_floor via a continuous density field (zero dotted tile seams). */
function blendKelpSiltEdges(ctx, atlas, at, P) {
  const isK = (c, r) => at(c, r) === 'kelp_silt';
  const isB = (c, r) => at(c, r) === 'basalt_floor';
  const srcB = atlas.cells.basalt_floor;
  const srcK = atlas.cells.kelp_silt;
  const copyPx = (src, x, y) => ctx.drawImage(atlas.canvas, src.x + (x % src.w), src.y + (y % src.h), 1, 1, x, y, 1, 1);

  forEachCell(at, (k, c, r) => {
    if (k !== 'kelp_silt' && k !== 'basalt_floor') return;
    let hasK = k === 'kelp_silt';
    let hasB = k === 'basalt_floor';
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (isK(c + dc, r + dr)) hasK = true;
        if (isB(c + dc, r + dr)) hasB = true;
      }
    }
    if (!hasK || !hasB) return;
    const near = [];
    for (let dr = -KELP_REACH; dr <= KELP_REACH; dr++) {
      for (let dc = -KELP_REACH; dc <= KELP_REACH; dc++) {
        const nk = at(c + dc, r + dr);
        if (nk === 'kelp_silt' || nk === 'basalt_floor') {
          near.push([(c + dc) * TILE + 8, (r + dr) * TILE + 8, nk === 'kelp_silt']);
        }
      }
    }
    const [x0, y0] = [c * TILE, r * TILE];
    for (let py = 0; py < TILE; py++) {
      const y = y0 + py;
      for (let px = 0; px < TILE; px++) {
        const x = x0 + px;
        let [siltW, totalW] = [0, 0];
        for (const [nx, ny, silt] of near) {
          const w = kelpWeights[Math.abs(x - nx)] * kelpWeights[Math.abs(y - ny)];
          totalW += w;
          if (silt) siltW += w;
        }
        const frac = totalW > 0 ? siltW / totalW : 0;
        const amp = Math.min(1, frac * 3);
        const wave = 0.14 * Math.sin(x / 9 + Math.sin(y / 11) * 1.4) + 0.08 * Math.sin(y / 7 - x / 17);
        const v = frac + wave * amp;
        const keepSilt = v >= 0.62 || (v > 0.34 && (v - 0.34) / 0.28 > dither(x, y));
        if (k === 'kelp_silt' && !keepSilt) copyPx(srcB, x, y);
        else if (k === 'basalt_floor' && keepSilt) copyPx(srcK, x, y);
      }
    }
  });
  void P;
}

/** U07 north-wall 1866 brass optical collimator housings at the left and right cyan beam origins (118,34) and (458,34). */
function paintCoreEmitters(ctx, P) {
  const b = brush(ctx);
  for (const [ex, ey, dir] of [[118, 34, 1], [458, 34, -1]]) {
    // Vertical brass optical feed conduit descending from the upper vault into the wall turret.
    const pipeX = ex - dir * 6;
    b(P.ink, pipeX - 4, 0, 9, ey - 10);
    b(P.brass[1], pipeX - 3, 0, 7, ey - 10);
    b(P.brass[2], pipeX - 2, 0, 4, ey - 10);
    b(P.brass[3], pipeX - 2, 0, 2, ey - 10);
    for (let cy = 6; cy < ey - 12; cy += 10) {
      b(P.ink, pipeX - 5, cy, 11, 3);
      b(P.brass[3], pipeX - 4, cy + 1, 9, 1);
    }
    // Riveted octagonal brass wall mounting flange bolted onto U07's north masonry wall.
    const fx = ex - dir * 5 - 12;
    const fy = ey - 15;
    b(P.ink, fx, fy + 2, 24, 20);
    b(P.ink, fx + 2, fy, 20, 24);
    b(P.basalt[1], fx + 1, fy + 2, 22, 20);
    b(P.brass[0], fx + 2, fy + 1, 20, 22);
    b(P.brass[1], fx + 3, fy + 2, 18, 20);
    b(P.brass[2], fx + 4, fy + 3, 16, 17);
    b(P.brass[3], fx + 4, fy + 3, 16, 2);
    b('#101726', fx + 6, fy + 6, 12, 12);
    // Corner flange bolts.
    for (const [rx, ry] of [[fx + 4, fy + 4], [fx + 18, fy + 4], [fx + 4, fy + 18], [fx + 18, fy + 18]]) {
      b(P.ink, rx, ry, 2, 2);
      b(P.brass[3], rx, ry, 1, 1);
    }
    // Diagonal stepped brass collimator barrel aimed toward the Foucault pendulum core.
    for (let s = -6; s <= 1; s++) {
      const bx = ex + dir * s;
      const by = ey + s;
      const r = s < -2 ? 6 : 5;
      disc(ctx, bx, by, r + 1, r + 1, P.ink);
      disc(ctx, bx, by, r, r, (dx, dy) => (dx * dir + dy < -2 ? P.brass[3] : dx * dir + dy > 2 ? P.brass[0] : P.brass[2]));
    }
    // Focusing collar ring near the lens mouth.
    disc(ctx, ex - dir * 2, ey - 2, 6, 6, P.ink);
    disc(ctx, ex - dir * 2, ey - 2, 5, 5, (dx, dy) => (dy < 0 ? P.brass[3] : P.brass[1]));
    // Recessed brass bezel & glowing cyan condenser lens right at the beam origin (ex, ey).
    disc(ctx, ex, ey, 5, 5, P.ink);
    disc(ctx, ex, ey, 4, 4, P.brass[2]);
    disc(ctx, ex, ey, 3, 3, P.lunar[1]);
    disc(ctx, ex, ey, 2, 2, P.lunar[2]);
    b('#ffffff', ex - 1, ey - 1, 2, 2);
  }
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

// --- After the Great City Change ----------------------------------------------------

/** Small iron grates in the paving, by tile. Vapor comes up through them once the city changes. */
export const STREET_GRATES = [[47, 31], [57, 33], [12, 41], [10, 32],[72, 37], [88, 35], [84, 13], [73, 12]];

function bakeStreetGrates(ctx, at, P) {
  for (const [c, r] of STREET_GRATES) {
    if (at(c, r) !== 'paving') continue;
    const b = brush(ctx, c * TILE, r * TILE);
    b(P.stone[0], 0, 2, 16, 12);
    b(P.stone[3], 0, 2, 16, 1);
    b(P.ink, 1, 3, 14, 10);
    b('#0d1624', 2, 4, 12, 8);
    for (let x = 2; x < 14; x += 3) { b(P.iron[1], x, 4, 2, 8); b(P.iron[3], x, 4, 1, 8); }
    b(P.iron[2], 2, 7, 12, 1);
  }
}

const SEA_BED = new Set(['harbor_silt', 'barnacle_rock', 'pier_piling', 'water']);
/** Solid rock with neither sea-bed above nor below it is masonry that has come down on a street. */
const isRubble = (at, c, r) => at(c, r) === 'barnacle_rock' && !SEA_BED.has(at(c, r - 1)) && !SEA_BED.has(at(c, r + 1));

/** The harbor wall down to its footings, tide-marked, and what the bay has left on its floor. */
function bakeSeaBed(ctx, at, P) {
  let top = null;
  forEachCell(at, (k, c, r) => { if (k === 'harbor_silt' && top === null) top = r; });
  if (top === null) return;
  const wall = (k) => k === 'retaining_wall' || k === 'door_recess';
  const [d0, d1, d2, d3] = P.slate;
  for (let c = 0; c < at.cols; c++) {
    let foot = top;
    if (at(c, foot - 1) === 'pier_piling') foot--;
    if (!SEA_BED.has(at(c, foot)) || !wall(at(c, foot - 1))) continue;
    let head = foot;
    while (wall(at(c, head - 1)) && foot - head < 2) head--;
    const x = c * TILE;
    const b = brush(ctx, x, head * TILE);
    const h = (foot - head) * TILE;
    // Great blocks, dry at the top, black with wet at the foot.
    b(P.ink, 0, 0, 16, h);
    for (let y = 5, row = 0; y < h; y += 9, row++) {
      const damp = y > 14;
      const [lo, mid, hi] = damp ? [P.ink, d0, d1] : [d0, d1, d2];
      const seam = (c + row) % 2 ? 15 : -1; // two tiles to a block, staggered
      const tall = Math.min(8, h - y);
      b(hash(c + row, y, 651) > 0.7 ? hi : mid, 0, y, 16, tall);
      b(hi, 0, y, 16, 1);
      b(lo, 0, y + tall - 1, 16, 1);
      if (seam > 0) b(P.ink, seam, y, 1, tall);
      if (damp) {
        b(P.sea[2], 2 + Math.floor(hash(c, row, 652) * 9), y + 2, 1, 4); // running wet
        b(P.sea[3], 2 + Math.floor(hash(c, row, 652) * 9), y + 2, 1, 1);
      }
    }
    // Coping.
    b(P.stone[3], 0, 0, 16, 3);
    b(CREAM, 0, 0, 16, 1);
    b(P.stone[1], (c * 7) & 15, 0, 1, 3);
    b(P.stone[0], 0, 3, 16, 1);
    b(d3, 0, 5, 16, 1);
    // High-water mark, then weed hanging from it.
    for (let i = 0; i < 16; i++) {
      const n = 2 + Math.floor(hash(x + i, 653) * 5) + (hash((x + i) >> 2, 654) > 0.72 ? 7 : 0);
      b(KELP[Math.floor(hash(x + i, 655) * 3)], i, 13, 1, Math.min(n, h - 13));
    }
    for (let i = 0; i < 5; i++) {
      const bx = Math.floor(hash(c, i, 656) * 14);
      const by = Math.min(h - 3, 20 + Math.floor(hash(c, i, 657) * 9));
      if (by < 14) continue;
      b('#e8dcc8', bx, by, 2, 2);
      b(P.ink, bx + 1, by + 1);
    }
    b(P.ink, 0, h - 1, 16, 1);
    if (at(c, foot) === 'harbor_silt') { b(WET_SILT[0], 0, h, 16, 3); b(P.shadow, 0, h + 3, 16, 3); }
  }

  forEachCell(at, (k, c, r) => {
    if (k !== 'harbor_silt') return;
    const x = c * TILE;
    const y = r * TILE;
    const b = brush(ctx, x, y);
    const n = hash(c, r, 661);
    const dry = (dc, dr) => at(c + dc, r + dr) === 'harbor_silt';
    const roomy = dry(1, 0) && dry(-1, 0) && dry(0, 1) && dry(0, -1) && dry(1, 1) && dry(-1, 1);
    if (n > 0.87 && roomy) {
      // A pool, holding a piece of the copper sky.
      const rx = 9 + Math.floor(hash(c, r, 662) * 7);
      const arm = hash(c, r, 665) > 0.5 ? 1 : -1;
      const lobes = [[8, 8, rx, 4 + (c % 2)], [8 + arm * (rx - 2), 8 + (r % 2 ? 3 : -3), 7, 3]];
      for (const [px, py, lx, ly] of lobes) disc(ctx, x + px, y + py, lx + 1, ly + 1, WET_SILT[0]);
      for (const [px, py, lx, ly] of lobes) disc(ctx, x + px, y + py, lx, ly, (_, dy) => (dy < -1 ? P.sea[1] : (dy + 8) % 3 === 0 ? P.sea[2] : P.sea[1]));
      b(P.sea[3], 8 - rx + 5, 5, rx - 2, 1);
      b(P.sea[3], 9, 10, 5, 1);
      b(CREAM, 8 - rx + 7, 5, 4, 1);
    } else if (n > 0.7 && roomy) {
      // Eelgrass and kelp, combed over by the water as it left.
      const tuft = 3 + Math.floor(hash(c, r, 663) * 4);
      disc(ctx, x + 8, y + 12, 6, 2, WET_SILT[0]);
      for (let i = 0; i < tuft; i++) {
        const tall = 5 + Math.floor(hash(c, r, 670 + i) * 6);
        for (let j = 0; j < tall; j++) b(KELP[j > tall - 3 ? 2 : i % 2], 4 + i * 2 + Math.round((j * j) / 26) + (j % 4 === 2 ? 1 : 0), 12 - j, j < 2 ? 2 : 1, 1);
      }
    } else if (n > 0.64 && roomy) {
      const star = hash(c, r, 664) > 0.6;
      if (star) for (const [sx, sy, w, h] of [[7, 5, 1, 3], [4, 8, 7, 1], [5, 9, 5, 1], [5, 10, 2, 2], [8, 10, 2, 2], [4, 12, 1, 1], [10, 12, 1, 1]]) b(sy < 9 ? '#e8965c' : '#b8583c', sx, sy, w, h);
      else { b(P.ink, 5, 7, 6, 4); b('#e8dcc8', 6, 7, 4, 3); b(P.stone[1], 7, 8, 1, 2); b(P.stone[1], 9, 8, 1, 2); }
    }
  });
}

const SHORE_REACH = 4; // tiles either side of a cell that bend the waterline through it
export const SHORE_FRAMES = 3;
const SHORE_SLOPE_OFFSET = 4;
const shoreWeights = Float64Array.from(
  { length: SHORE_REACH * TILE + TILE / 2 + SHORE_SLOPE_OFFSET + 1 },
  (_, d) => Math.exp(-(d * d) / 512),
);

/**
 * Where the last of the bay still laps. The map puts water and silt side by side in whole tiles; this
 * is the shore that is drawn over the join: dry silt, a wet dark band, foam, and shallows with the bed
 * showing through, along a line that ignores the tiles. It is art only, and what is solid stays solid.
 * Returns `{ x, y, frames }`, to be laid over the animated water, or null where nothing has drained.
 */
function bakeShore(at, P) {
  const isBed = (k) => k === 'harbor_silt' || k === 'barnacle_rock' || k === 'pier_piling';
  const cells = [];
  forEachCell(at, (k, c, r) => {
    if (k !== 'water' && k !== 'harbor_silt') return;
    const near = [];
    for (let dr = -SHORE_REACH; dr <= SHORE_REACH; dr++) {
      for (let dc = -SHORE_REACH; dc <= SHORE_REACH; dc++) {
        const n = at(c + dc, r + dr);
        if (n === 'water' || isBed(n)) near.push([(c + dc) * TILE + 8, (r + dr) * TILE + 8, isBed(n)]);
      }
    }
    if (near.some(([, , bed]) => bed) && near.some(([, , bed]) => !bed)) cells.push({ k, c, r, near });
  });
  if (!cells.some(({ k }) => k === 'harbor_silt')) return null;
  const [c0, r0] = [Math.min(...cells.map(({ c }) => c)), Math.min(...cells.map(({ r }) => r))];
  const [c1, r1] = [Math.max(...cells.map(({ c }) => c)), Math.max(...cells.map(({ r }) => r))];
  const surfaces = Array.from({ length: SHORE_FRAMES }, () => createSurface((c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE));
  // The bed under a few inches of water, and under a foot of it.
  const [ankle, knee] = SHALLOWS;
  /** How far out to sea a room pixel is: 0 at the waterline, about a third in open water, and negative ashore. */
  const depthAt = (near, x, y) => {
    let [bed, all] = [0, 0];
    for (const [nx, ny, isDry] of near) {
      const w = shoreWeights[Math.abs(x - nx)] * shoreWeights[Math.abs(y - ny)];
      all += w;
      if (isDry) bed += w;
    }
    // The line stands a little out to sea of the tiles, so that nobody has to walk on water.
    // Attenuate wave wobble in deep water so shallows fade smoothly to transparent before SHORE_REACH ends.
    const bedFrac = bed / all;
    const waveAmp = Math.min(1, bedFrac * 3.5);
    const ragged = 0.075 * Math.sin(x / 13 + Math.sin(y / 17) * 1.6) + 0.05 * Math.sin(y / 8 + x / 27) + (hash(x >> 1, y >> 1, 803) - 0.5) * 0.02;
    return 0.3 + ragged * waveAmp - bedFrac;
  };
  const colorAt = (k, x, y, depth, frame, isSloping) => {
    const lap = depth + (frame - 1) * 0.022;
    const d = dither(x, y);
    if (depth < -0.17) return k === 'water' ? WET_SILT[siltTone(x, y)] : null;
    if (lap < 0) {
      const dry = -depth / 0.17;
      if (k !== 'water' && dry > d + 0.25) return null;
      return dry > d + 0.35 ? WET_SILT[siltTone(x, y)] : d > 0.8 && lap > -0.06 ? WET_SILT[1] : '#23221f';
    }
    if (lap < 0.05) return hash(x >> 2, y >> 2, 801) > 0.16 ? (lap < 0.032 ? '#fff3e0' : P.sea[3]) : ankle[1];
    const tone = siltTone(x, y);
    if (depth < 0.15) return ankle[tone];
    // A second, thinner line where the last lap is running back.
    const back = 0.17 - (frame - 1) * 0.012;
    if (isSloping && Math.abs(depth - back) < 0.013 && hash(x >> 3, y >> 3, 802) > 0.45) return P.sea[3];
    if (depth < 0.21) return (depth - 0.15) / 0.06 > d ? knee[tone] : ankle[tone];
    return (depth - 0.21) / 0.075 > d ? null : knee[tone];
  };
  const depths = new Float32Array(TILE * TILE);
  for (const { k, c, r, near } of cells) {
    const x0 = c * TILE;
    const y0 = r * TILE;
    for (let py = 0; py < TILE; py++) {
      for (let px = 0; px < TILE; px++) depths[py * TILE + px] = depthAt(near, x0 + px, y0 + py);
    }
    // Samples beyond the tile still use this tile's shore stencil.
    const sample = (px, py) => px >= 0 && px < TILE && py >= 0 && py < TILE
      ? depths[py * TILE + px] : depthAt(near, x0 + px, y0 + py);
    const offset = SHORE_SLOPE_OFFSET;
    for (let py = 0; py < TILE; py++) {
      for (let px = 0; px < TILE; px++) {
        const x = x0 + px;
        const y = y0 + py;
        const depth = depths[py * TILE + px];
        if (depth > 0.285) continue;
        // Where the bottom is level the back-wash has no edge to draw.
        const isSloping = depth > 0.12 && depth < 0.22 &&
          Math.hypot(sample(px + offset, py) - sample(px - offset, py),
            sample(px, py + offset) - sample(px, py - offset)) > 0.09;
        surfaces.forEach(({ ctx }, frame) => {
          const color = colorAt(k, x, y, depth, frame, isSloping);
          if (!color) return;
          ctx.fillStyle = color;
          ctx.fillRect(x - c0 * TILE, y - r0 * TILE, 1, 1);
        });
      }
    }
  }
  return { x: c0 * TILE, y: r0 * TILE, frames: surfaces.map(({ canvas }) => canvas) };
}

/** A slab lying as it fell: tipped by `angle`, with a lit top face, a broken end and a vein. */
function drawSlab(ctx, cx, cy, half, thick, angle, ramp, P, seed) {
  const [s0, s1, s2, s3] = ramp;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = half + thick + 2;
  const shade = (x, y) => {
    const u = (x + 0.5) * cos + (y + 0.5) * sin;
    const v = (y + 0.5) * cos - (x + 0.5) * sin;
    const ragged = half - hash(Math.floor(v + 32), seed, 686) * 3;
    if (Math.abs(u) > (u > 0 ? ragged : half) || Math.abs(v) > thick) return null;
    if (v < -thick + 1.1) return CREAM;
    if (v < -thick * 0.1) return Math.abs(v + u * 0.3 + (seed % 5) - 2) < 0.5 ? P.sea[2] : s3;
    if (v < 0.6) return s2;
    return u > half - 4 ? s0 : s1;
  };
  const b = brush(ctx, cx, cy);
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      const color = shade(x, y);
      if (color) b(color, x, y);
      else if (shade(x - 1, y) || shade(x + 1, y) || shade(x, y - 1) || shade(x, y + 1)) b(P.ink, x, y);
    }
  }
}

/** Stairs sheared off across their whole width, and lying where they fell. */
function bakeRubble(ctx, at, P) {
  for (const { c0, c1, r0 } of regions(at, 'barnacle_rock')) {
    if (!isRubble(at, c0, r0)) continue;
    const w = (c1 - c0 + 1) * TILE;
    const x0 = c0 * TILE;
    const y0 = r0 * TILE;
    const b = brush(ctx, x0, y0);
    // The break: a ragged drop with cold light a long way down it.
    for (let x = 0; x < w; x++) {
      const up = Math.round(hash(x >> 2, 682) * 4);
      const down = Math.round(hash(x >> 2, 683) * 3);
      b(P.stone[3], x, -up - 1, 1, 1);
      b(P.ink, x, -up, 1, 16 + up + down);
      b(P.stone[0], x, -up + 1, 1, 3);
      for (let y = 9; y < 14; y++) if (dither(x, y) < (y - 8) / 12) b(P.lunar[0], x, y);
    }
    // Honey stone, and here and there the marble that faced it.
    const ramps = [P.stone, P.stucco, P.stone, P.ochre];
    const layer = (n, y, seed) => {
      for (let i = 0; i < n; i++) {
        const half = 5 + Math.floor(hash(i, seed, 1) * 8);
        const angle = (hash(i, seed, 2) - 0.5) * 1.5;
        const cx = Math.round(Math.min(w - half - 1, Math.max(half + 1, ((i + 0.5) / n) * w + (hash(i, seed, 3) - 0.5) * 8)));
        const drop = Math.round((hash(i, seed, 4) - 0.5) * 7);
        drawSlab(ctx, x0 + cx, y0 + y + drop, half, 3 + Math.floor(hash(i, seed, 5) * 3), angle, ramps[Math.floor(hash(i, seed, 6) * 4)], P, i * 7 + seed);
      }
    };
    layer(7, 2, 691);
    layer(9, 10, 698);
    // Chips and dust thrown clear, north and south.
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(hash(i, 684) * (w - 4));
      const y = i % 2 ? 17 + Math.floor(hash(i, 685) * 6) : -8 + Math.floor(hash(i, 685) * 5);
      b(P.ink, x, y + 1, 3, 2);
      b(P.stone[2], x, y, 3, 2);
      b(CREAM, x, y, 1 + (i % 2), 1);
    }
  }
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
  ochre_hipped_roof: 'roof_hip',
  limestone_roof_terrace: 'roof_deck',
  honey_limestone_facade: 'facade_honey',
  ochre_stucco_facade: 'facade_ochre',
  rose_plaster_facade: 'facade_rose',
  blue_plaster_facade: 'facade_blue',
  arched_shopfront_facade: 'facade_shop',
  low_garden_wall: 'garden_wall',
  cobbled_garden_court: 'cobble_court',
  terraced_flowerbed: 'flowerbed',
  stone_cliff_wall: 'cliff_wall',
  limestone_steps_east_west: 'steps_ew',
  conservatory_south_glazing: 'glasshouse_front',
  conservatory_arched_glass_portal: 'glasshouse_portal',
  vaulted_stone_arch: 'stone_arch',
  vine_pergola: 'pergola',
  high_balcony_bridge: 'balcony_bridge',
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
  optical_floor: 'optical_floor',
  basalt_steps: 'basalt_steps',
  brine_water: 'brine_water',
  kelp_silt: 'kelp_silt',
  cavern_wall: 'cavern_wall',
  arch_stone: 'arch_stone',
  core_compass: 'core_compass',
};

const KINDS = [
  ['cottage', /cottage|house|roof|sill|stucco/], ['parapet', /parapet|sea_?wall/],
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
 * Bake a room's still layers. Returns `{ ground, overhead, spans, shore, life, live, cols,
 * tileRows, width, height }`. `live` marks the cells that the renderer animates, `shore` is
 * the edge of a drained bay (see bakeShore),
 * `spans` are arches and pergolas to sort with the actors by `base`, and `life` is
 * where chimneys and flowers are.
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
  // 1 water, 2 west parapet, 3 east parapet, 4 outfall water, 5 iron grating, 6 deep shaft, 7 brine.
  const live = new Uint8Array(at.cols * at.rows);
  const variant = (c, r, n) => Math.floor(hash(c, r, 17) * n);
  const inCity = room.id === 'calavero.city';
  const rises = inCity ? stairRises(at) : null;
  const life = { chimneys: [], flowers: [], lamps: [] }; // where the renderer may add smoke and butterflies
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
    } else if (k === 'steps' && inCity) cell(ctx, atlas, 'treads', x, y);
    else if (k === 'steps_ew') cell(ctx, atlas, rises ? `treads_ew_${rises(c, r)}` : 'treads_ew_l', x, y);
    else if (k === 'glasshouse_portal') macroTile(ctx, atlas, 'courtyard_tile', c, r, x, y);
    else if (k === 'steps' || k === 'gate') {
      const ew = (isWalk(at(c - 1, r)) || at(c - 1, r) === 'steps')
        && (isWalk(at(c + 1, r)) || at(c + 1, r) === 'steps')
        && !isWalk(at(c, r - 1)) && !isWalk(at(c, r + 1))
        && (at(c, r - 1) !== 'steps' || at(c, r + 1) !== 'steps');
      if (ew) {
        const up = at(c, r - 1) === 'steps';
        const dn = at(c, r + 1) === 'steps';
        cell(ctx, atlas, !up ? 'steps_ew_t' : !dn ? 'steps_ew_b' : 'steps_ew_m', x, y);
      } else {
        const l = at(c - 1, r) === k || at(c - 1, r) === 'steps';
        const rr = at(c + 1, r) === k || at(c + 1, r) === 'steps';
        cell(ctx, atlas, l && rr ? 'steps_m' : l ? 'steps_r' : rr ? 'steps_l' : 'steps_m', x, y);
      }
    } else if (k === 'quay_stone' || k === 'courtyard_tile' || k === 'pier_planks' || k === 'harbor_silt'
      || k === 'basalt_floor' || k === 'mezzanine_deck' || k === 'optical_floor'
      || k === 'kelp_silt' || k === 'arch_stone' || k === 'core_compass' || k === 'cavern_wall' || k === 'porch' || k === 'garden' || k === 'cobble_court') {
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
    } else if (k === 'barnacle_rock' || k === 'pier_piling') {
      // Both stand in the silt. Rubble on dry stairs is laid later, over the stairs.
      if (isRubble(at, c, r)) cell(ctx, atlas, 'treads', x, y);
      else {
        macroTile(ctx, atlas, 'harbor_silt', c, r, x, y);
        if (k === 'barnacle_rock') cell(ctx, atlas, hash(c, r, 641) > 0.5 ? 'barnacle_rock_b' : k, x, y);
        else paintPierUnder(ctx, atlas, at, c, r, P);
      }
    } else if (k === 'ladder_well' || k === 'door_recess_dark' || k === 'baffle_track') {
      cell(ctx, atlas, k, x, y);
    } else if (k === 'iron_grating') {
      live[r * at.cols + c] = 5;
      cell(ctx, atlas, 'iron_grating0', x, y);
    } else if (k === 'deep_shaft') {
      live[r * at.cols + c] = 6;
      cell(ctx, atlas, 'deep_shaft0', x, y);
    } else if (k === 'brine_water') {
      live[r * at.cols + c] = 7;
      macroTile(ctx, atlas, 'brine0', c, r, x, y);
    } else if (k === 'basalt_steps') {
      // Steps climb toward the deck they serve.
      const ew = at(c - 1, r) === 'mezzanine_deck' || at(c + 1, r) === 'mezzanine_deck';
      cell(ctx, atlas, ew ? 'basalt_steps_ew' : 'basalt_steps_ns', x, y);
    } else if (k === 'catwalk_rail') {
      const isRail = (cc, rr) => at(cc, rr) === 'catwalk_rail';
      const isWall = (cc, rr) => at(cc, rr) === 'basalt_wall' || at(cc, rr) === 'cavern_wall';
      const [rN, rE, rS, rW] = [isRail(c, r - 1), isRail(c + 1, r), isRail(c, r + 1), isRail(c - 1, r)];
      const n = rN || (isWall(c, r - 1) && (rS || (!rE && !rW)));
      const s = rS || (isWall(c, r + 1) && (rN || (!rE && !rW)));
      const e = rE || (isWall(c + 1, r) && (rW || (!rN && !rS)));
      const w = rW || (isWall(c - 1, r) && (rE || (!rN && !rS)));
      const mask = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
      cell(ctx, atlas, `catwalk_rail_${mask}`, x, y);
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
    const open = (kk) => kk === 'paving' || kk === 'steps';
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
  if (inCity) blendCobbleEdges(ctx, atlas, at, P);
  if (room.id === 'calavero.city') decorateCityPipes(ctx, P);
  if (room.id === 'selenostat.u01') inlayRelayRunner(ctx, P);

  for (const box of regions(kindGrid(room.overhead, room.legend), 'trellis')) {
    drawDapple(ctx, box.c0 * TILE, box.r0 * TILE, (box.c1 - box.c0 + 1) * TILE, (box.r1 - box.r0 + 1) * TILE + 8, P);
  }

  // R00 Walls (and stone masonry perimeter walls for the Sea-Beacon Belfry)
  const isBelfry = room.id === 'calavero.belfry';
  const isWallCell = (k) => k === 'wall' || (isBelfry && (k === 'retaining_wall' || k === 'conservatory_frame'));
  const isSolidRoomWall = (k) => solidWall(k) || (isBelfry && (k === 'retaining_wall' || k === 'conservatory_frame'));
  forEachCell(at, (k, c, r) => {
    if (!isWallCell(k)) return;
    if (isSolidRoomWall(at(c, r + 1))) {
      if (isWallCell(at(c, r + 1))) cell(ctx, atlas, `wall_side${variant(c, r, 4)}`, c * TILE, r * TILE);
      else cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE);
      return;
    }
    const last = r === at.rows - 1;
    cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE - (last ? 4 : 0));
  });
  forEachCell(at, (k, c, r) => {
    if (isWallCell(k) && at(c - 1, r) && !isSolidRoomWall(at(c - 1, r)) && isWallCell(at(c, r + 1))) {
      brush(ctx, c * TILE, r * TILE)(P.shadow, -3, 0, 3, TILE);
    }
  });
  if (isBelfry) bakeDoorRecesses(ctx, at, P);

  if (inCity) {
    edgeStairs(ctx, at, P, rises);
    bakeHillside(ctx, atlas, at, P);
    bakeCliffs(ctx, atlas, at, P);
  }

  let rims = []; // light on U07's great gear, for the renderer to lay on
  // Selenostat Basalt Walls
  forEachCell(at, (k, c, r) => {
    if (k !== 'basalt_wall') return;
    const south = at(c, r + 1);
    const isFront = south && south !== 'basalt_wall' && south !== 'deep_shaft' && south !== 'cavern_wall';
    if (isFront) cell(ctx, atlas, `basalt_front${variant(c, r, 4)}`, c * TILE, r * TILE);
    else cell(ctx, atlas, `basalt_top${variant(c, r, 4)}`, c * TILE, r * TILE);
  });
  if (room.tileset === 'selenostat') {
    blendKelpSiltEdges(ctx, atlas, at, P);
    decorateSelenostat(ctx, at, P);
    if (room.id === 'selenostat.u02') bakeOrganPit(ctx, at, live);
    inlayRotunda(ctx, at, P);
    inlayCoreCompass(ctx, at, P);
    if (room.id === 'selenostat.u07') {
      rims = bakeCoreGear(ctx, at, live);
      inlayLiftLanding(ctx, P);
      paintCoreEmitters(ctx, P);
    }
    bakeCavern(ctx, atlas, at, P);
    if (room.id === 'selenostat.u01') bakeRelayTubes(ctx, P);
  }

  // R00 Cottage
  for (const { c0, r0, c1, r1 } of regions(at, 'cottage')) {
    const x = c0 * TILE;
    const y = r0 * TILE;
    const w = (c1 - c0 + 1) * TILE;
    const h = (r1 - r0 + 1) * TILE;
    brush(ctx)(P.shadow, x - 1, y + h, w + 4, 4);
    drawCottage(ctx, x, y, w, h, P);
  }

  if (inCity) {
    bakeGardenWalls(ctx, atlas, at, P);
    bakeGroves(ctx, atlas, at, P);
    bakeFlowerbeds(ctx, at, P, life);
    bakeHouses(ctx, at, P, life);
    bakeGlasshouse(ctx, at, P);
    bakeDoorRecesses(ctx, at, P);
    bakeNightLamps(ctx, at, P, life);
    bakeStreetGrates(ctx, at, P);
    bakeSeaBed(ctx, at, P);
    bakeRubble(ctx, at, P);
  }

  decorateWalls(ctx, atlas, at, room, P);
  if (room.fringe) bakeSimple(ctx, atlas, kindGrid(room.fringe, room.legend));

  const spans = inCity ? bakeSpans(ctx, room, at, P) : [];
  const shore = inCity ? bakeShore(at, P) : null;
  const over = createSurface(width, height);
  bakeOverhead(over.ctx, room, P);

  const baked = { ground: ground.canvas, overhead: over.canvas, spans, shore, life, live, rims, cols: at.cols, tileRows: at.rows, width, height, rows: room.ground, over: room.overhead };
  roomCache.set(key, baked);
  return baked;
}

function bakeSimple(ctx, atlas, at) {
  forEachCell(at, (k, c, r) => {
    if (k === 'garden' || k === 'porch') macroTile(ctx, atlas, k, c, r, c * TILE, r * TILE);
  });
}

// Weeds gather at the foot of these.
const WEEDY = new Set([
  'wall', 'parapet', 'parapet_east', 'garden', 'porch', 'steps', 'retaining_wall',
  'garden_wall', 'flowerbed', 'cliff_wall', 'planting_bed',
]);

/** Flat dressing for open paving: weeds in the joints, fallen leaves, a mosaic. */
function scatterCourt(ctx, atlas, at, room, P) {
  if (/\.r00$/.test(room.id)) {
    paintRosetteKerb(ctx, P);
    cell(ctx, atlas, 'rosette', ROSETTE.x - 28, ROSETTE.y - 28);
  }

  forEachCell(at, (k, c, r) => {
    if (k !== 'paving') return;
    const n = hash(c, r, 201);
    const x = c * TILE + 3 + Math.floor(hash(c, r, 202) * 8);
    const y = r * TILE + 4 + Math.floor(hash(c, r, 203) * 9);
    const byWall = [at(c - 1, r), at(c + 1, r), at(c, r + 1)].some((n) => WEEDY.has(n));
    if (n < (byWall ? 0.35 : 0.05)) drawTuft(ctx, x, y, P, hash(c, r, 204));
    else if (n > 0.96) {
      const b = brush(ctx, x, y);
      b(P.roof[3], 0, 0, 2, 1);
      b(P.roof[2], 1, 1, 2, 1);
    }
  });
}

/** Feather cobbled-lane edges and diagonal corners organically into adjacent brick paving. */
function blendCobbleEdges(ctx, atlas, at, P) {
  const b = brush(ctx);
  const [p0, p1, p2, p3] = P.paving;
  const stones = [[p1, p2], [p2, p3], [P.stone[2], P.stone[3]]];
  const isC = (c, r) => at(c, r) === 'cobble_court';
  const isP = (c, r) => at(c, r) === 'paving';
  const paveCopy = (c, r, sx, sy, w, h) => {
    const src = atlas.cells.paving;
    ctx.drawImage(atlas.canvas, src.x + ((c * TILE) % src.w) + sx, src.y + ((r * TILE) % src.h) + sy, w, h, c * TILE + sx, r * TILE + sy, w, h);
  };
  forEachCell(at, (k, c, r) => {
    if (k !== 'cobble_court') return;
    const [x0, y0] = [c * TILE, r * TILE];
    const [nP, sP, wP, eP] = [isP(c, r - 1), isP(c, r + 1), isP(c - 1, r), isP(c + 1, r)];
    // Round convex corners so diagonal lane steps taper organically instead of stair-stepping.
    for (const [vx, vy, cond] of [
      [0, 0, nP && wP], [1, 0, nP && eP], [0, 1, sP && wP], [1, 1, sP && eP],
    ]) {
      if (!cond) continue;
      for (let i = 0; i < 6; i++) {
        const w = 6 - i;
        const sx = vx ? TILE - w : 0;
        const sy = vy ? TILE - 1 - i : i;
        paveCopy(c, r, sx, sy, w, 1);
      }
      // One small border cobble stepping neatly along the bevel.
      const bx = x0 + (vx ? TILE - 6 : 3);
      const by = y0 + (vy ? TILE - 5 : 3);
      b(p0, bx, by, 4, 3);
      b(p2, bx + 1, by, 2, 2);
      b(p3, bx + 1, by, 2, 1);
    }
    // Irregular stepping stones along straight edges so cobbles feather into the brick paving.
    if (eP) {
      for (let row = 0; row < 4; row++) {
        const n = hash(c, r * 4 + row, 861);
        const y = y0 + row * 4;
        if (n < 0.45) paveCopy(c, r, 13, row * 4, 3, 4);
        else if (n > 0.72) {
          const [face, lit] = stones[Math.floor(hash(c, r, 862 + row) * 3)];
          b(p0, x0 + 15, y, 4, 4);
          b(face, x0 + 15, y + 1, 3, 2);
          b(lit, x0 + 15, y + 1, 2, 1);
        }
      }
    }
    if (wP) {
      for (let row = 0; row < 4; row++) {
        const n = hash(c, r * 4 + row, 863);
        const y = y0 + row * 4;
        if (n < 0.45) paveCopy(c, r, 0, row * 4, 3, 4);
        else if (n > 0.72) {
          const [face, lit] = stones[Math.floor(hash(c, r, 864 + row) * 3)];
          b(p0, x0 - 3, y, 4, 4);
          b(face, x0 - 2, y + 1, 3, 2);
          b(lit, x0 - 2, y + 1, 2, 1);
        }
      }
    }
    if (sP) {
      for (let col = 0; col < 4; col++) {
        const n = hash(c * 4 + col, r, 865);
        const x = x0 + col * 4;
        if (n < 0.45) paveCopy(c, r, col * 4, 13, 4, 3);
        else if (n > 0.72) {
          const [face, lit] = stones[Math.floor(hash(c, r, 866 + col) * 3)];
          b(p0, x, y0 + 15, 4, 4);
          b(face, x + 1, y0 + 15, 2, 3);
          b(lit, x + 1, y0 + 15, 1, 2);
        }
      }
    }
    if (nP) {
      for (let col = 0; col < 4; col++) {
        const n = hash(c * 4 + col, r, 867);
        if (n < 0.45) paveCopy(c, r, col * 4, 0, 4, 3);
      }
    }
  });
  // Soften inner concave corners where two orthogonal cobble tiles meet a paving tile.
  forEachCell(at, (k, c, r) => {
    if (k !== 'paving') return;
    const [x0, y0] = [c * TILE, r * TILE];
    for (const [vx, vy, cond] of [
      [0, 0, isC(c, r - 1) && isC(c - 1, r)],
      [1, 0, isC(c, r - 1) && isC(c + 1, r)],
      [0, 1, isC(c, r + 1) && isC(c - 1, r)],
      [1, 1, isC(c, r + 1) && isC(c + 1, r)],
    ]) {
      if (!cond) continue;
      const sx = x0 + (vx ? TILE - 5 : 1);
      const sy = y0 + (vy ? TILE - 5 : 1);
      b(p0, sx, sy, 4, 4);
      b(p2, sx + 1, sy + 1, 2, 2);
      b(p3, sx + 1, sy + 1, 2, 1);
    }
  });
}

const ROSETTE = { x: 152, y: 206 }; // its middle, in R00

/** A soft kerb round the mosaic, flush with the paving, and low herbs at its four corners. All of it can be walked on. */
function paintRosetteKerb(ctx, P) {
  const { x: cx, y: cy } = ROSETTE;
  disc(ctx, cx, cy, 32, 32, P.paving[0]);
  disc(ctx, cx, cy, 31, 31, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const u = (((Math.atan2(y + 0.5, x + 0.5) / Math.PI) * 14) + 28) % 1; // 28 stones
    if (u < 0.09) return P.paving[0];
    if (r > 30) return P.stone[1];
    return x * 0.4 + y < 0 ? P.stone[3] : P.stone[2];
  });
  const b = brush(ctx);
  for (let corner = 0; corner < 4; corner++) {
    // Nudge the top-right (corner 3) tuft clear of the orange cat's paws at (184, 176).
    const ne = corner === 3;
    const middle = (corner + 0.5) * (Math.PI / 2) + (ne ? 0.12 : 0);
    for (let i = 0; i < 9; i++) {
      const a = middle + (i - 4) * (ne ? 0.088 : 0.095);
      const out = (ne ? 33 : 35) + (i % 2) * (ne ? 2 : 3) - Math.abs(i - 4) * 0.5;
      const [x, y] = [Math.round(cx + Math.cos(a) * out), Math.round(cy + Math.sin(a) * out)];
      const green = corner % 2 ? P.leaf : P.olive; // thyme, and lavender across from it
      b(P.shadow, x - 2, y + 2, 5, 1);
      b(green[0], x - 2, y, 5, 2);
      b(green[1], x - 2, y - 1, 4, 2);
      b(green[2], x - 1, y - 2, 2, 2);
      b(green[3], x - 1, y - 2);
      if (i % 2 === 0) {
        const bloom = corner % 2 ? P.bloom[3] : P.lavender[2];
        b(bloom, x, y - (ne ? 3 : 4), 1, ne ? 1 : 2);
        b(bloom, x + 2, y - 2);
      }
    }
  }
}

/** A bench let into the south wall of R00: the seat on the court side, the coping for its back. (x, y) is its top left. */
function paintWallBench(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  const [s0, s1, s2, s3] = P.stone;
  const w = 50;
  b(P.shadow, 1, -2, w - 1, 2);
  // The back, a little prouder than the wall it is part of, then the seat in front of that.
  b(P.ink, 2, 8, w - 4, 9);
  b(s3, 3, 9, w - 6, 3);
  b(s2, 3, 12, w - 6, 1);
  b(s1, 3, 13, w - 6, 2);
  b(s0, 3, 15, w - 6, 1);
  b(P.ink, 2, 0, w - 4, 9);
  b(s2, 3, 1, w - 6, 7);
  b(s3, 3, 1, w - 6, 2);
  b(s1, 3, 7, w - 6, 1);
  for (const jx of [17, 32]) { b(s1, jx, 1, 1, 7); b(s1, jx + 2, 9, 1, 4); }
  // Stone arms.
  for (const ax of [0, w - 7]) {
    b(P.ink, ax, -1, 7, 19);
    b(s3, ax + 1, 0, 5, 12);
    b(s2, ax + 4, 1, 2, 11);
    b(s1, ax + 1, 12, 5, 5);
    b(s2, ax + 1, 12, 4, 1);
  }
  // Two cushions, one of them properly plumped.
  for (const [cx, [dark, mid, light]] of [[8, [P.sea[1], P.sea[2], P.sea[3]]], [29, [P.roof[1], P.roof[2], P.roof[3]]]]) {
    b(P.ink, cx, 0, 13, 8);
    b(mid, cx + 1, 1, 11, 6);
    b(light, cx + 1, 1, 10, 1);
    b(light, cx + 1, 2, 1, 4);
    b(dark, cx + 1, 6, 11, 1);
    b(light, cx + 4, 3, 1, 3);
    b(light, cx + 8, 3, 1, 3);
  }
}

/** The lemon at the end of the bench, in the biggest pot on the wall. (x, y) is the top left of its leaves. */
function paintLemonPot(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  const [r0, r1, r2, r3] = P.roof;
  b(P.ink, 3, 14, 18, 4);
  b(P.ink, 4, 17, 16, 11);
  b(r2, 5, 17, 14, 10);
  b(r3, 5, 18, 3, 7);
  b(r1, 15, 17, 4, 10);
  b(r0, 5, 17, 14, 1);
  b(r3, 4, 15, 16, 1);
  b(r2, 4, 16, 16, 1);
  b(P.stone[3], 9, 21, 6, 1); // a band of glaze
  b(P.sea[2], 9, 22, 6, 2);
  foliage(ctx, x, y, 24, 17, P, 31);
  const [c0, c1, c2, c3] = P.citrus;
  for (const [lx, ly] of [[5, 5], [12, 3], [17, 8], [9, 11], [15, 13]]) {
    b(c0, lx, ly, 4, 4);
    b(c1, lx, ly, 3, 4);
    b(c2, lx, ly, 3, 3);
    b(c3, lx, ly);
  }
}

/** Pots and creepers that live on solid wall tiles, out of Cheryl's way. */
function decorateWalls(ctx, atlas, at, room, P) {
  const isR00 = /\.r00$/.test(room.id);
  const nearCottage = (c) => [-1, 0, 1].some((d) => at(c + d, 1) === 'cottage');
  forEachCell(at, (k, c, r) => {
    if (k !== 'wall') return;
    const n = hash(c, r, 301);
    const side = at(c, r + 1) === 'wall';
    if (side && c === at.cols - 1 && r % 5 === 3) cell(ctx, atlas, `pot${r % 3}`, c * TILE - 1, r * TILE - 8);
    else if (!side && r === 0 && n > 0.6 && !nearCottage(c)) foliage(ctx, c * TILE + 1, 1, 15, 9 + Math.floor(n * 8), P, c + 30);
    else if (!side && r === at.rows - 1 && c % 5 === 2 && at(c + 1, r) === 'wall' && at(c - 1, r) === 'wall') {
      if (isR00 && c === 7) paintLemonPot(ctx, c * TILE - 4, r * TILE - 19, P);
      else cell(ctx, atlas, `pot${c % 3}`, c * TILE - 1, r * TILE - 15);
    }
  });
  if (isR00) paintWallBench(ctx, 54, 19 * TILE - 13, P);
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

function bakeOverhead(ctx, room, P) {
  const at = kindGrid(room.overhead, room.legend);
  for (const { c0, r0, c1, r1 } of regions(at, 'trellis')) {
    drawTrellis(ctx, c0 * TILE, r0 * TILE, (c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE, P);
  }
}

/** Animated bay, outfall, parapet, grating, deep shaft or brine cell. Coordinates are screen pixels. */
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
  if (kind === 'brine') {
    macroTile(ctx, atlas, `brine${Math.floor(tick / 20) % 4}`, col, row, dx, dy);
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
