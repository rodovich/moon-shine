// Tileset atlas and room baking.
//
// Every tile is drawn once per palette into an atlas, and a room's still layers
// are assembled once from that atlas into room-sized canvases. Per frame the
// renderer only copies: one ground image, the visible water cells, one overhead image.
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
  ctx.fillRect(ox + x, oy + y, w, h);
};

/** Draw rows of characters, one per pixel. Characters missing from `key` stay clear. */
export function stamp(ctx, rows, key, ox, oy, flip = false) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = key[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + (flip ? row.length - 1 - x : x), oy + y, 1, 1);
    }
  });
}

/** Filled ellipse from horizontal runs. `color` may be a function of (x, y) offsets. */
export function disc(ctx, cx, cy, rx, ry, color) {
  for (let y = -ry; y < ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - ((y + 0.5) / ry) ** 2));
    if (half < 1) continue;
    if (typeof color === 'string') {
      ctx.fillStyle = color;
      ctx.fillRect(cx - half, cy + y, half * 2, 1);
    } else {
      for (let x = -half; x < half; x++) {
        const c = color(x, y);
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
}

const LEAF = ['.hh..', 'hmmh.', '.mmms', '..ms.'];
const LEAF_B = ['..hh', '.hmm', 'hmms', '.ss.'];

/** A leafy mass: dark silhouette, then lit leaves biased to the upper left. */
export function foliage(ctx, x, y, w, h, P, seed = 1, outline = P.ink) {
  const cx = x + (w >> 1);
  const cy = y + (h >> 1);
  const inside = (px, py) => {
    const wob = 0.8 + 0.34 * hash((px / 3) | 0, (py / 3) | 0, seed);
    return ((px - cx + 0.5) / (w / 2)) ** 2 + ((py - cy + 0.5) / (h / 2)) ** 2 < wob;
  };
  for (let py = y - 1; py <= y + h; py++) {
    for (let px = x - 1; px <= x + w; px++) {
      if (inside(px, py)) {
        ctx.fillStyle = P.leaf[0];
        ctx.fillRect(px, py, 1, 1);
      } else if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py - 1) || inside(px, py + 1)) {
        ctx.fillStyle = outline;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
  const n = Math.round((w * h) / 13);
  for (let i = 0; i < n; i++) {
    const lx = x + Math.floor(hash(i, seed, 1) * w) - 2;
    const ly = y + Math.floor(hash(i, seed, 2) * h) - 2;
    if (!inside(lx + 1, ly + 1) || !inside(lx + 3, ly + 2)) continue;
    const light = (lx - cx) / w + ((ly - cy) / h) * 1.5;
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
      // Stones wrap round the macro tile's edge.
      for (const wrap of [0, -MACRO]) {
        const sx = x + wrap;
        b(face, sx, y, w - 1, h - 1);
        b(light, sx + 1, y, w - 3, 1);
        b(light, sx, y + 1, 1, h - 4);
        if (tone > 0.8) b(light, sx + 1, y + 1, w - 4, h - 4);
        b(shade, sx + 1, y + h - 2, w - 2, 1);
        b(shade, sx + w - 2, y + 2, 1, h - 3);
        // Knock the corners off so the stones look worn.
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

const WALL_H = 23; // cap, face, and the face's cast shadow
/** Wall seen from the front: sunny coping above a rendered stone face. */
function paintWallFront(ctx, x, P, variant) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, 0, 0, 16, 1);
  b(s3, 0, 1, 16, 4);
  b(s2, 0, 5, 16, 1);
  b(s1, 0, 6, 16, 1);
  // Coping joint, staggered between variants.
  b(s2, (variant * 5 + 3) & 15, 1, 1, 4);
  b(s2, (variant * 7 + 9) & 15, 3, 2, 1);
  b(s0, 0, 7, 16, 1);
  b(s2, 0, 8, 16, 11);
  b(s1, 0, 8, 16, 1);
  // Patches where the render has fallen and stonework shows.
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

/** Low sea parapet, 9 px wide. The bay shows to its left. */
function paintParapet(ctx, x, P) {
  const b = brush(ctx, x, 0);
  const [s0, s1, s2, s3] = P.stone;
  b(P.sea[0], 0, 0, 2, MACRO); // the drop beyond the coping, in shade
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

/** Two broad treads per tile. `edge` is 'l', 'm' or 'r'. */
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
    // Elbow or tee: a rounded brass joint.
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
const ATLAS_W = 448;
const ATLAS_H = 208;
const atlases = new Map();

/** Tile atlas for a palette: `{ canvas, cells: { name: { x, y, w, h } }, palette }`. */
export function getTileAtlas(P = PALETTES.surface) {
  if (atlases.has(P.name)) return atlases.get(P.name);
  const { canvas, ctx } = createSurface(ATLAS_W, ATLAS_H);
  const cells = {};
  /** Paint into a scratch cell so that nothing bleeds into its neighbours. */
  const put = (name, x, y, w, h, paint) => {
    const cell = createSurface(w, h);
    paint(cell.ctx);
    ctx.drawImage(cell.canvas, x, y);
    cells[name] = { x, y, w, h };
  };

  put('paving', 0, 0, 64, 64, (c) => paintPaving(c, P));
  put('porch', 64, 0, 64, 64, (c) => paintPorch(c, P));
  put('garden', 128, 0, 64, 64, (c) => paintGarden(c, P));
  for (let f = 0; f < 4; f++) put(`water${f}`, 192 + f * 64, 0, 64, 64, (c) => paintWater(c, P, f));
  for (let v = 0; v < 4; v++) {
    put(`wall_front${v}`, v * 16, 64, 16, WALL_H, (c) => paintWallFront(c, 0, P, v));
    put(`wall_side${v}`, 64 + v * 16, 64, 16, 16, (c) => paintWallSide(c, 0, P, v));
  }
  put('parapet', 128, 64, 16, 64, (c) => paintParapet(c, 0, P));
  ['l', 'm', 'r'].forEach((e, i) => put(`steps_${e}`, 144 + i * 16, 64, 16, 16, (c) => paintSteps(c, 0, P, e)));
  for (let mask = 1; mask < 16; mask++) put(`pipe${mask}`, (mask - 1) * 16, 128, 16, 16, (c) => paintPipe(c, 0, 0, P, mask));
  put('pipe_end', 240, 128, 16, 16, (c) => paintPipeEnd(c, 0, 0, P));
  put('trellis_beam', 256, 128, 16, 16, (c) => paintBeam(c, 0, 0, P));
  for (let v = 0; v < 4; v++) put(`trellis_leaves${v}`, 272 + v * 24, 128, 24, 20, (c) => foliage(c, 1, 1, 22, 18, P, v + 3));
  for (let v = 0; v < 3; v++) put(`pot${v}`, 192 + v * 18, 64, 18, 24, (c) => paintPot(c, P, v));
  put('rosette', 256, 64, 56, 56, (c) => paintRosette(c, P));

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

// --- Decoration --------------------------------------------------------------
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

/** Glazed sunburst set into the court: Calavero puts a compass on everything. */
function paintRosette(ctx, P) {
  const [d, m, l, h] = P.sea;
  disc(ctx, 28, 28, 27, 27, P.paving[0]);
  disc(ctx, 28, 28, 26, 26, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const a = ((Math.atan2(y + 0.5, x + 0.5) / Math.PI) * 4 + 8) % 1; // eight sectors
    const spoke = Math.abs(a - 0.5) * 2; // 1 on a point, 0 between
    if (r > 24.5) return P.paving[1];
    if (r > 21.5) return Math.floor(((Math.atan2(y + 0.5, x + 0.5) + Math.PI) / Math.PI) * 16) % 2 ? P.stone[2] : l;
    if (r > 20.5) return P.paving[0];
    if (r < 4.5) return r < 2.5 ? P.roof[3] : P.roof[2];
    if (r < 5.8) return P.paving[0];
    const ray = spoke > (r - 5) / 16;
    if (ray) return x * 0.4 + y < 0 ? P.paving[3] : P.stone[2];
    return hash(Math.floor((x + 30) / 4), Math.floor((y + 30) / 4), 7) > 0.6 ? m : hash(x >> 1, y >> 1, 8) > 0.93 ? h : l;
  });
  // Grout lines age the glaze.
  const b = brush(ctx);
  for (let i = 0; i < 34; i++) {
    const x = 6 + Math.floor(hash(i, 91) * 44);
    const y = 6 + Math.floor(hash(i, 92) * 44);
    if (Math.hypot(x - 28, y - 28) < 22) b(i % 5 ? P.paving[1] : d, x, y, 1 + (i % 3), 1);
  }
}

function drawTuft(ctx, x, y, P, seed) {
  const b = brush(ctx, x, y);
  b(P.leaf[1], 0, 2, 5, 1);
  b(P.leaf[2], 0, 1, 1, 1);
  b(P.leaf[2], 2, 0, 1, 2);
  b(P.leaf[1], 4, 1, 1, 1);
  if (seed > 0.6) b('#fbf0d2', 3, -1, 1, 1);
}

/** The cottage as one building, filling a w-by-h block and rising above it. */
export function drawCottage(ctx, x, y, w, h, P) {
  const top = y - 13;
  const height = h + 13;
  const wallH = 28;
  const eave = height - wallH;
  const b = brush(ctx, x, top);
  const [t0, t1, t2, t3] = P.stucco;

  // Stucco front.
  b(P.ink, 0, eave - 2, w, wallH + 2);
  b(t2, 1, eave - 2, w - 2, wallH + 1);
  for (let i = 0; i < w * 0.9; i++) {
    const px = 2 + Math.floor(hash(i, 101) * (w - 6));
    const py = eave + 5 + Math.floor(hash(i, 102) * (wallH - 12));
    b(i % 3 ? t3 : t1, px, py, 1 + (i % 3), 1);
  }
  b(t1, w - 7, eave, 6, wallH - 1);
  b(t0, 1, eave - 2, w - 2, 4); // shade under the eave
  b(t1, 1, eave + 2, w - 2, 2);
  // Rough stone footing.
  for (let px = 1, i = 0; px < w - 1; i++) {
    const pw = Math.min(w - 1 - px, 7 + Math.floor(hash(i, 103) * 7));
    b(P.stone[1], px, height - 6, pw, 5);
    b(P.stone[2], px, height - 6, pw - 1, 3);
    b(P.stone[0], px + pw - 1, height - 6, 1, 5);
    px += pw;
  }
  // Corner quoins.
  for (let i = 0; i < 3; i++) {
    const qw = i & 1 ? 5 : 8;
    b(P.stone[3], 1, eave + 4 + i * 6, qw, 5);
    b(P.stone[1], 1, eave + 9 + i * 6, qw, 1);
    b(P.stone[2], w - 1 - qw, eave + 4 + i * 6, qw, 5);
    b(P.stone[1], w - 1 - qw, eave + 9 + i * 6, qw, 1);
  }

  // Barrel-tiled roof, hipped at both ends.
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
      // The odd replaced tile.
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
  // Eave ends cast a scalloped shadow.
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
  // Small light with one pane catching the sun.
  b(P.ink, 5, 6, 6, 6);
  b(P.glass[1], 6, 7, 4, 4);
  b(P.glass[3], 6, 7, 2, 1);
  b(h, 6, 8, 1, 1);
  b(P.brass[3], 11, 16, 1, 2);
  b(P.brass[1], 12, 17, 1, 1);
  b(P.stone[2], -1, 24, 18, 1);
}

/** Shuttered window. The kitchen one has a deep sill and a half curtain. */
function drawWindow(ctx, x, y, P, w, kitchen) {
  const b = brush(ctx, x, y);
  const [d, m, l] = P.sea;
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

// --- Rooms -------------------------------------------------------------------
// Room legends may use any descriptive name; the first pattern that matches wins.
const KINDS = [
  ['pipe', /pipe/], ['cottage', /cottage|house|roof|sill|stucco/], ['parapet', /parapet|sea_?wall/],
  ['water', /water|sea|bay/], ['gate', /gate/], ['steps', /step|stair|threshold/],
  ['trellis', /trellis|canopy|vine|leaves|beam/], ['garden', /garden/], ['porch', /porch|flagstone/],
  ['wall', /wall/], ['void', /void|empty|none/],
];

/** The art family that a tile name belongs to. Unknown names fall back to paving. */
export function tileKind(name) {
  if (!name) return 'void';
  const text = String(name).toLowerCase();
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
  // A free end runs on straight, into whatever it feeds.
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
 */
export function bakeRoom(room, P = PALETTES.surface) {
  const key = `${room.id}|${P.name}`;
  const hit = roomCache.get(key);
  if (hit && hit.rows === room.ground && hit.over === room.overhead) return hit;
  const atlas = getTileAtlas(P);
  const at = kindGrid(room.ground, room.legend);
  const width = at.cols * TILE;
  const height = at.rows * TILE;
  const ground = createSurface(width, height);
  const { ctx } = ground;
  // One byte per tile: 1 water, 2 parapet, 16 + mask for pipe.
  const live = new Uint8Array(at.cols * at.rows);
  const variant = (c, r, n) => Math.floor(hash(c, r, 17) * n);
  const solidWall = (k) => k === 'wall' || k === 'cottage';

  // Floors first, so that taller things can overlap the tiles around them.
  forEachCell(at, (k, c, r) => {
    const x = c * TILE;
    const y = r * TILE;
    if (k === 'void' || k === null) return;
    if (k === 'water' || k === 'parapet') {
      live[r * at.cols + c] = k === 'parapet' ? 2 : 1;
      if (k === 'parapet') macroTile(ctx, atlas, 'paving', c, r, x, y);
      else macroTile(ctx, atlas, 'water0', c, r, x, y);
    } else if (k === 'steps' || k === 'gate') {
      const l = at(c - 1, r) === k || at(c - 1, r) === 'steps';
      const rr = at(c + 1, r) === k || at(c + 1, r) === 'steps';
      cell(ctx, atlas, l && rr ? 'steps_m' : l ? 'steps_r' : rr ? 'steps_l' : 'steps_m', x, y);
    } else {
      macroTile(ctx, atlas, k === 'porch' || k === 'garden' ? k : 'paving', c, r, x, y);
    }
  });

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

  for (const box of regions(kindGrid(room.overhead, room.legend), 'trellis')) {
    drawDapple(ctx, box.c0 * TILE, box.r0 * TILE, (box.c1 - box.c0 + 1) * TILE, (box.r1 - box.r0 + 1) * TILE + 8, P);
  }

  // Walls. A cell with open ground to its south shows a face; others show coping.
  forEachCell(at, (k, c, r) => {
    if (k !== 'wall') return;
    if (solidWall(at(c, r + 1))) {
      if (at(c, r + 1) === 'wall') cell(ctx, atlas, `wall_side${variant(c, r, 4)}`, c * TILE, r * TILE);
      else cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE);
      return;
    }
    // Along the southern edge the wall sits low, so its foot stays in view.
    const last = r === at.rows - 1;
    cell(ctx, atlas, `wall_front${variant(c, r, 4)}`, c * TILE, r * TILE - (last ? 4 : 0));
  });
  // Contact shade beside walls that run away from the viewer.
  forEachCell(at, (k, c, r) => {
    if (k === 'wall' && at(c - 1, r) && !solidWall(at(c - 1, r)) && at(c, r + 1) === 'wall') {
      brush(ctx, c * TILE, r * TILE)(P.shadow, -3, 0, 3, TILE);
    }
  });

  forEachCell(at, (k, c, r) => {
    if (!isPipe(at, c, r)) return;
    const mask = pipeMask(at, c, r);
    live[r * at.cols + c] = 16 + mask;
    cell(ctx, atlas, `pipe${mask}`, c * TILE, r * TILE);
  });

  for (const { c0, r0, c1, r1 } of regions(at, 'cottage')) {
    const x = c0 * TILE;
    const y = r0 * TILE;
    const w = (c1 - c0 + 1) * TILE;
    const h = (r1 - r0 + 1) * TILE;
    brush(ctx)(P.shadow, x - 1, y + h, w + 4, 4);
    drawCottage(ctx, x, y, w, h, P);
  }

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
    const byWall = ['wall', 'parapet', 'garden', 'porch', 'steps'].includes(at(c + 1, r) ?? '')
      || ['wall', 'parapet', 'garden', 'porch', 'steps'].includes(at(c - 1, r) ?? '') || at(c, r + 1) === 'wall';
    if (n < (byWall ? 0.4 : 0.06)) drawTuft(ctx, x, y, P, hash(c, r, 204));
    else if (n > 0.95) {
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

/** Timber frame and fig canopy over each trellis area. */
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
  // Corner posts reach the ground behind the front beam.
  for (const px of [2, w - 8]) {
    b(P.ink, px, depth - 4, 6, 34);
    b(P.wood[2], px + 1, depth - 4, 4, 33);
    b(P.wood[3], px + 1, depth - 4, 1, 33);
    b(P.wood[1], px + 4, depth - 4, 1, 33);
  }
  beam(-4, -10, w + 8);
  for (let rx = 5; rx < w - 4; rx += 15) {
    b(P.ink, rx - 1, -12, 5, depth + 12);
    b(P.wood[3], rx, -11, 1, depth + 10);
    b(P.wood[2], rx + 1, -11, 1, depth + 10);
    b(P.wood[1], rx + 2, -11, 1, depth + 10);
  }
  beam(-5, depth - 9, w + 10);
  // Leaves: dense at the back, ragged at the front, sky between.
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
  // Ripe figs.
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

/** Animated bay for one cell, with the parapet's coping over it. Coordinates are screen pixels. */
export function drawWaterCell(ctx, atlas, kind, col, row, dx, dy, tick) {
  const frame = Math.floor(tick / 14) % 4;
  macroTile(ctx, atlas, `water${frame}`, col, row, dx, dy);
  if (kind !== 'parapet') return;
  // The coping laps over the next column so that more of the bay shows.
  const c = atlas.cells.parapet;
  ctx.drawImage(atlas.canvas, c.x, c.y + ((row * TILE) % c.h), 16, TILE, dx + 10, dy, 16, TILE);
}
