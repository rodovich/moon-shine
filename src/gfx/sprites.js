// Characters, props, underground machinery, ambient life and item icons,
// packed into one atlas per palette.
//
// A sprite is `{ w, h, ax, ay, frames, paint(ctx, P, frame) }`. (ax, ay) is the
// point drawn at an actor's (x, y): the feet of a character, or the centre of
// the anchor tile for a prop.
import { createSurface } from './surface.js';
import { PALETTES, RAMPS } from './palette.js';
import { brush, disc, dither, foliage, hash, stamp } from './tiles.js';

const GLINT = '#fffbe8';

// --- Cheryl ------------------------------------------------------------------
// k ink, H/h/g/G hair from shade to silver, S/s/L skin, T/t/u jacket,
// c blouse, p trousers, y shoes and hairpin, b satchel leather.
const CHERYL = {
  k: '#261e24', H: '#513229', h: '#85594a', g: '#b9aca6', G: '#ece6da',
  S: '#bd7857', s: '#e6ab82', L: '#fad6ac',
  T: '#183d56', t: '#286f82', u: '#4ea8a8',
  c: '#f4e4c1', p: '#524a5c', y: '#e6a84c', b: '#9f6c40',
};

const HEAD_DOWN = [
  '......kkkk......',
  '.....khGGhk.....',
  '....kkhghHkky...',
  '...khhGghghhk...',
  '..khhGghhhghhk..',
  '..khGghhhhhghk..',
  '..khgLLLLsshhk..',
  '..kHLLsssssSHk..',
  '..kHskssssksHk..',
  '..kSskssssksSk..',
  '...kLssssssSk...',
  '....kSsbbsSk....',
];
const BODY_DOWN = [
  '...kkTcsscTkk...',
  '..kutbccccttTk..',
  '.kuttubccctttTk.',
  '.kutTtcbccttTTk.',
  '.kutTtccbcttTTk.',
  '.kutTtcccbttTTk.',
  '.kLsTtccccbbbbk.',
  '..kkTTTccTbyHHk.',
];
const REACH_DOWN = [
  '...kkTcsscTkk...',
  '..kutbccccttTk..',
  '.kuttubccctttTk.',
  '.kuttucccctttTk.',
  '.kTuttuccttttTk.',
  '..kTutLssLttTk..',
  '..kkTkLssLkTbbk.',
  '...kTTkkkkTbyHk.',
];
const HIPS_DOWN = [
  '...kkTcsscTkk...',
  '..kutbccccttTk..',
  '.kuTtubccctTTTk.',
  'kuTktTcbcctTkTTk',
  'kTtkTTccbctTktTk',
  '.kTkTtcccbttTk..',
  '..kkTTccccbbkk..',
  '...kTTTccTbyHk..',
];
const LEGS_DOWN = [
  ['...kpppkkpppk...', '...kpppkkpppk...', '...kpyykkyypk...', '...kyyykkyyyk...'],
  ['...kpppkkpppk...', '...kpppkkyyyk...', '...kpyyk.kkk....', '...kyyyk........'],
  ['...kpppkkpppk...', '...kyyykkpppk...', '....kkk.kyypk...', '........kyyyk...'],
];

const HEAD_UP = [
  '......kkkk......',
  '....kkhghhkk....',
  '...khGghhghhk...',
  '..khGhkkkkhghky.',
  '..khgkhGGhkhyk..',
  '..khhkGghhkyhk..',
  '..kHhkhghHkhhk..',
  '..kHghkkkkhgHk..',
  '..kHhghhhhghHk..',
  '...kHhghhghHk...',
  '...kkHHhhHHkk...',
  '....kkSssSkk....',
];
const BODY_UP = [
  '...kkTcccctkk...',
  '..kutttttttbTk..',
  '.kuttutttubttTk.',
  '.kutTttttbttTTk.',
  '.kutTtttbtttTTk.',
  '.kutTttbttttTTk.',
  '.kkbbbbttttTsLk.',
  '..kHHybTTTTTkk..',
];

const HEAD_LEFT = [
  '.........kkkk...',
  '....kkkkkhGhHk..',
  '...khhGghkhhHk..',
  '..khhGghhhkkk...',
  '..khGghhghhhk...',
  '..kgghhhhghhHk..',
  '..kLLshhhghhHk..',
  '..kLsssshhhhHk..',
  '..kskssSshhHHk..',
  '.ksskssSshHHk...',
  '..kLsssssSHHk...',
  '..kkbsssSkkk....',
];
const BODY_LEFT = [
  '....kkccTtkk....',
  '....kccttuttk...',
  '...kcctuutbtTk..',
  '...kcttuttTbTk..',
  '...kcttuttTTbk..',
  '...kcttuttTbbbk.',
  '...kcttLsTTbybk.',
  '....kTTTTTkHHHk.',
];
const LEGS_LEFT = [
  ['.....kppppk.....', '.....kppppk.....', '....kkyyyyk.....', '....kyyyyyk.....'],
  ['....kppppppk....', '...kpppkkpppk...', '..kyypk..kppyk..', '..kyyyk...kyyk..'],
  ['.....kppppk.....', '....kppkppk.....', '...kyyykkyyk....', '...kkkkk.kkkk...'],
];

const HEAD_DOWN_LEFT = [
  '........kkkk....',
  '.....kkkGhhk....',
  '....khhkgHHkky..',
  '...khGghkkkhhk..',
  '..khGghhhghhHk..',
  '..kgGhhhhhghhHk.',
  '..kgLLLshhhghHk.',
  '..kLLssssshhhHk.',
  '..kLksskssShhHk.',
  '..kskssksSSshHk.',
  '..kLsssssSSkHk..',
  '...kkbbsSSkkk...',
];
const BODY_DOWN_LEFT = [
  '...kkcssTTkk....',
  '..kubccctttTk...',
  '..kutbccttuttTk.',
  '..kutcbcttuttTk.',
  '..kutccbctuttTk.',
  '..kuTcccbtuttTk.',
  '..kLkcccTtsbbbk.',
  '...kTTcTTTbybHk.',
];
const LEGS_DOWN_LEFT = [
  ['....kppkkpppk...', '....kppkkpppk...', '...kyyykkyyypk..', '...kyyyykyyyyk..'],
  ['...kpppkkpppk...', '..kpppk.kkpppk..', '.kyyypk...kyypk.', '.kyyyyk...kkkk..'],
  ['....kpppkppk....', '....kkppkpppk...', '.....kkkyyypk...', '.......kyyyyk...'],
];

const HEAD_UP_LEFT = [
  '......kkkkk.....',
  '....kkhghhhkk...',
  '...khGghkkkkhk..',
  '..khGhkhGghkhyk.',
  '..kgGhkgGhHkyhk.',
  '..kghhkhghHkhhk.',
  '..khhhHkHHkhhHk.',
  '..ksLhhhkkhghHk.',
  '..kssShhghhghHk.',
  '..kssSShhghhHk..',
  '...ksSkHhhhHkk..',
  '....kkSSssSkk...',
];
const BODY_UP_LEFT = [
  '....kkcccctkk...',
  '...kuttttttbtk..',
  '..kutTutttbttTk.',
  '..kutTttttbttTk.',
  '..kutTtttbtttTk.',
  '..kutTttbttttTk.',
  '..kLsbbbbtttTTk.',
  '...kkHybHTTTTkk.',
];
const LEGS_UP_LEFT = [
  ['....kpppkkppk...', '....kpppkkppk...', '...kyyypkyyypk..', '....kkkkkyyyyk..'],
  ['...kpppkkpppk...', '..kyypkk.kpppk..', '..kyyyk...kyypk.', '...kkk....kyyyk.'],
  ['....kppkpppk....', '....kppkkppk....', '...kyypk.kkk....', '...kyyyk........'],
];

const LEFT = { head: HEAD_LEFT, body: BODY_LEFT, legs: LEGS_LEFT, eyes: [4] };
const DOWN_LEFT = { head: HEAD_DOWN_LEFT, body: BODY_DOWN_LEFT, legs: LEGS_DOWN_LEFT, eyes: [4, 7] };
const UP_LEFT = { head: HEAD_UP_LEFT, body: BODY_UP_LEFT, legs: LEGS_UP_LEFT, eyes: [] };
const POSES = {
  down: { head: HEAD_DOWN, body: BODY_DOWN, reach: REACH_DOWN, hips: HIPS_DOWN, legs: LEGS_DOWN, eyes: [5, 10] },
  up: { head: HEAD_UP, body: BODY_UP, legs: LEGS_DOWN, eyes: [] },
  left: LEFT,
  right: { ...LEFT, flip: true },
  'down-left': DOWN_LEFT,
  'down-right': { ...DOWN_LEFT, flip: true },
  'up-left': UP_LEFT,
  'up-right': { ...UP_LEFT, flip: true },
};

/** Frame order: 0 stand, 1 stepA, 2 stepB, 3 breathe, 4 blink, 5 reach/hold_up, 6 hands_on_hips, 7 nod, 8 eyebrow. */
export const CHERYL_FRAMES = 9;

function paintCheryl({ head, body, reach = body, hips = body, legs, eyes, flip = false }) {
  return (ctx, P, frame) => {
    const step = frame === 1 || frame === 2;
    const sink = step ? 1 : 0;
    const headY = sink + (frame === 3 || frame === 5 || frame === 7 ? 1 : 0);
    stamp(ctx, legs[step ? frame : 0], CHERYL, 0, 20, flip);
    stamp(ctx, frame === 5 ? reach : frame === 6 ? hips : body, CHERYL, 0, 12 + sink, flip);
    stamp(ctx, head, CHERYL, 0, headY, flip);
    if (frame === 4) {
      const b = brush(ctx);
      for (const eye of eyes) {
        const x = flip ? 15 - eye : eye;
        b(CHERYL.s, x, 8 + headY);
        b(CHERYL.S, x, 9 + headY);
      }
    } else if (frame === 8 && eyes.length) {
      // Single raised eyebrow beat!
      const b = brush(ctx);
      const ex = flip ? 15 - eyes[eyes.length - 1] : eyes[eyes.length - 1];
      b(CHERYL.L, ex, 7 + headY);
      b(CHERYL.H, ex, 6 + headY, 2, 1);
    }
  };
}

// --- M1 Terrace Props --------------------------------------------------------
function paintTable(ctx, P, read) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  for (const x of [6, 19]) {
    b(P.ink, x - 1, 16, 5, 13);
    b(w1, x, 16, 3, 12);
    b(w2, x, 16, 1, 12);
  }
  b(P.ink, 9, 22, 10, 3);
  b(w1, 9, 23, 10, 1);
  disc(ctx, 14, 14, 14, 7, P.ink);
  disc(ctx, 14, 14, 13, 6, w1);
  disc(ctx, 14, 12, 14, 7, P.ink);
  disc(ctx, 14, 12, 13, 6, w3);
  disc(ctx, 14, 12, 12, 5, w2);
  for (const [x, y, n] of [[5, 10, 6], [14, 9, 5], [8, 14, 9], [18, 13, 4]]) b(w3, x, y, n);
  b(w0, 3, 12, 3);
  b(P.ink, 19, 6, 6, 7);
  b(P.sea[2], 20, 7, 4, 5);
  b(P.sea[3], 20, 7, 1, 4);
  foliage(ctx, 18, 0, 8, 7, P, 4);
  if (read) {
    b(P.ink, 5, 9, 13, 7);
    b('#fdf4dc', 6, 10, 11, 5);
    b('#dfc394', 11, 10, 1, 5);
    for (const [x, y, n] of [[7, 11, 3], [7, 13, 3], [13, 11, 3], [13, 13, 2]]) b('#927457', x, y, n);
  } else {
    b(P.ink, 6, 3, 11, 11);
    b('#fdf4dc', 7, 4, 9, 9);
    b('#fffdf2', 7, 4, 9, 1);
    b('#dfc394', 7, 12, 9, 1);
    b('#dfc394', 15, 5, 1, 8);
    for (const [y, n] of [[6, 6], [8, 5]]) b('#927457', 8, y, n);
    b('#a84228', 11, 10, 2, 2);
    b('#d96b43', 11, 10, 1, 1);
  }
}

function paintTrellisPost(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 6, 34);
  b(P.wood[2], 1, 0, 4, 33);
  b(P.wood[3], 1, 0, 1, 33);
  b(P.wood[1], 4, 0, 1, 33);
}

function paintJug(ctx, P, stopper) {
  const b = brush(ctx);
  b(P.ink, 2, 4, 10, 13);
  b(P.ink, 1, 7, 12, 8);
  b(P.ink, 4, 2, 6, 3);
  b('#9f6c40', 3, 5, 8, 4);
  b('#c8965c', 3, 5, 3, 3);
  b('#74492e', 9, 6, 2, 3);
  b('#f4e4c1', 2, 9, 10, 6);
  b('#fdf4dc', 3, 9, 2, 5);
  b('#c9a878', 10, 9, 2, 6);
  b('#dfc394', 3, 15, 8, 1);
  b('#a84228', 5, 11, 3, 1);
  b('#a84228', 6, 12, 3, 1);
  b('#c8965c', 5, 3, 4, 1);
  b('#74492e', 5, 4, 4, 1);
  b(P.ink, 11, 3, 3, 5);
  b('#c8965c', 11, 4, 2, 1);
  b('#9f6c40', 12, 5, 1, 2);
  if (stopper) {
    b(P.ink, 4, -1, 6, 4);
    b('#4d4856', 5, 0, 4, 2);
    b('#8d8794', 5, 0, 2, 1);
  } else b('#261e24', 6, 3, 2, 1);
}

function paintPlanter(ctx, P) {
  const b = brush(ctx);
  const [r0, r1, r2, r3] = P.roof;
  for (let y = 0; y < 38; y++) {
    const sway = Math.round(Math.sin(y / 6) * 2);
    const w = 3 + (y > 30 ? 1 : 0) + (y > 34 ? 1 : 0);
    b(P.ink, 12 + sway, y, w + 2);
    b(P.wood[2], 13 + sway, y, w);
    b(P.wood[3], 13 + sway, y, 1);
    b(P.wood[0], 12 + sway + w, y, 1);
    if (y < 30 && y > 5) {
      const s2 = Math.round(Math.cos(y / 5) * 2) - Math.round((30 - y) / 6);
      b(P.ink, 11 + s2, y, 3);
      b(P.wood[2], 12 + s2, y, 1);
    }
  }
  foliage(ctx, 2, 24, 10, 8, P, 5);
  foliage(ctx, 17, 20, 11, 9, P, 6);
  b(P.ink, 2, 36, 26, 18);
  b('#4a2f22', 4, 37, 22, 4);
  for (let i = 0; i < 9; i++) b(i & 1 ? '#74492e' : '#33201a', 5 + i * 2 + (i % 3), 38 + (i % 2), 2);
  b(P.ink, 1, 40, 28, 6);
  b(r2, 2, 41, 26, 4);
  b(r3, 2, 41, 26, 1);
  b(r1, 2, 44, 26, 1);
  b(r2, 3, 46, 24, 7);
  b(r3, 4, 47, 3, 5);
  b(r1, 21, 46, 6, 7);
  b(r0, 3, 46, 24, 1);
  for (let x = 9; x < 20; x += 5) {
    b(r1, x, 49, 4, 1);
    b(r3, x + 1, 50, 2, 1);
  }
}

function paintWheel(ctx, cx, cy, P) {
  disc(ctx, cx, cy, 5, 5, P.ink);
  disc(ctx, cx, cy, 4, 4, P.brass[2]);
  disc(ctx, cx, cy, 2, 2, P.ink);
  const b = brush(ctx, cx, cy);
  b(P.brass[3], -3, -3, 4, 1);
  b(P.brass[3], -4, -1, 1, 2);
  b(P.brass[1], 0, 3, 3, 1);
  b(P.brass[3], -1, -1, 1, 1);
}

function paintSnag(ctx, P, cut) {
  const b = brush(ctx);
  b(P.ink, 11, 0, 4, 9);
  b(P.brass[2], 12, 0, 1, 9);
  b(P.brass[1], 13, 0, 1, 9);
  paintWheel(ctx, 13, 12, P);
  if (cut) {
    b(P.ink, 3, 0, 4, 10);
    b(P.wood[2], 4, 0, 2, 9);
    b(P.wood[3], 4, 0, 1, 9);
    b('#f6efc4', 4, 8, 2, 1);
    b(P.leaf[2], 2, 4, 2, 1);
    for (const [x, y] of [[4, 26], [12, 28], [19, 25]]) {
      b(P.ink, x - 1, y, 7, 3);
      b(P.leaf[2], x, y, 4, 2);
      b(P.leaf[3], x, y, 2, 1);
    }
    return;
  }
  foliage(ctx, 1, 0, 11, 11, P, 11);
  foliage(ctx, 14, 8, 11, 10, P, 12);
  foliage(ctx, 4, 13, 9, 8, P, 13);
  const vine = [[6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 13], [14, 14], [15, 14], [16, 13], [17, 12], [17, 11], [16, 10], [15, 9], [13, 9], [11, 10], [10, 12], [9, 14], [9, 16]];
  for (const [x, y] of vine) b(P.ink, x - 1, y - 1, 4, 4);
  for (const [x, y] of vine) b('#8a9a4a', x, y, 2, 2);
  for (const [x, y] of vine) b('#c9d67e', x, y);
}

function paintPost(ctx, P) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.brass;
  b(P.stone[0], 2, 33, 13, 5);
  b(P.ink, 1, 33, 15, 1);
  b(P.ink, 1, 38, 15, 1);
  b(P.stone[2], 2, 34, 13, 2);
  b(P.stone[3], 2, 34, 11, 1);
  b(P.ink, 5, 6, 7, 28);
  b(b2, 6, 6, 5, 27);
  b(b3, 7, 6, 1, 27);
  b(b1, 9, 6, 1, 27);
  b(b0, 10, 6, 1, 27);
  for (const y of [16, 29]) {
    b(P.ink, 4, y - 1, 9, 4);
    b(b2, 5, y, 7, 2);
    b(b3, 5, y, 5, 1);
  }
  b(P.ink, 6, 0, 5, 3);
  b(b3, 7, 1, 2, 1);
  b(b2, 9, 1, 1, 1);
  paintWheel(ctx, 8, 7, P);
  b(P.ink, 11, 19, 6, 4);
  b(P.iron[2], 11, 20, 4, 1);
  b(P.ink, 14, 18, 4, 9);
  b(P.wood[2], 15, 19, 2, 7);
  b(P.wood[3], 15, 19, 1, 6);
}

const TOWEL_FRAMES = 6;

function paintWire(ctx, P, frame) {
  const b = brush(ctx);
  const sag = (x) => Math.round(2 * Math.sin((x / 92) * Math.PI));
  for (let x = 0; x < 92; x++) {
    b(P.iron[0], x, sag(x) + 1);
    b(x % 9 < 6 ? P.iron[3] : P.iron[2], x, sag(x));
  }
  // Pegged at the top, so each row swings a little farther than the one above it.
  const cloth = (x, w, h, base, shade, stripe, lag) => {
    const y = sag(x + (w >> 1));
    for (let r = 0; r <= h + 1; r++) {
      const at = x + Math.round(Math.sin((frame / TOWEL_FRAMES) * Math.PI * 2 - r * 0.22 - lag) * 2.4 * (r / h));
      if (r === h + 1) {
        b(P.ink, at, y + r, w - 2, 1);
        continue;
      }
      b(P.ink, at - 1, y + r, w + 2, 1);
      if (r === 0) continue;
      const lit = stripe && (r === h - 6 || r === h - 3) ? stripe : base;
      b(lit, at, y + r, r === h ? w - 3 : w, 1);
      if (r === h) continue;
      if (lit === base) b(shade, at + w - 3, y + r, 2, 1);
      if (r >= 4 && lit === base) b(shade, at + 3, y + r, 1, 1);
    }
    for (const px of [x + 1, x + w - 3]) {
      b(P.ink, px - 1, y - 2, 3, 5);
      b(P.wood[3], px, y - 1, 1, 3);
    }
  };
  cloth(15, 13, 15, '#fbf4e0', '#d8c9b4', P.sea[2], 0);
  cloth(31, 9, 11, P.roof[3], P.roof[2], null, 0.7);
}

function paintKey(ctx, P, frame) {
  const b = brush(ctx);
  const [, b1, b2, b3] = P.brass;
  b(P.iron[1], 5, 0, 1, 4);
  b(P.iron[3], 6, 0, 1, 1);
  b(P.ink, 2, 3, 8, 7);
  b(b3, 3, 4, 6, 5);
  b(b2, 7, 5, 2, 4);
  b(b2, 4, 8, 4, 1);
  b(P.ink, 5, 5, 2, 3);
  b(P.ink, 4, 9, 5, 9);
  b(b3, 5, 9, 1, 8);
  b(b1, 6, 9, 1, 8);
  b(P.ink, 7, 12, 4, 6);
  b(b2, 7, 13, 3, 1);
  b(b3, 7, 16, 2, 1);
  if (frame === 1 || frame === 3) {
    b(GLINT, 2, 4, 3);
    b(GLINT, 3, 3, 1, 3);
  }
  if (frame === 2) {
    b(GLINT, 0, 4, 7);
    b(GLINT, 3, 1, 1, 7);
    b('#ffe9a8', 2, 3, 3, 3);
    b('#ffffff', 3, 4);
  }
}

function paintHook(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 4, 0, 3, 7);
  b(P.iron[2], 5, 0, 1, 6);
  b(P.ink, 2, 6, 5, 3);
  b(P.iron[3], 3, 7, 3, 1);
  b(P.iron[3], 3, 6, 1, 1);
}

function paintCan(ctx, P, full) {
  const b = brush(ctx);
  const tin = ['#4b5563', '#7f8c96', '#b4bfc2', '#eef3ec'];
  b(P.ink, 5, 0, 8, 3);
  b(P.ink, 3, 2, 3, 6);
  b(tin[2], 6, 1, 6, 1);
  b(tin[1], 4, 3, 1, 5);
  b(tin[2], 5, 2, 1, 1);
  b(P.ink, 12, 1, 2, 5);
  b(P.ink, 5, 5, 11, 11);
  b(tin[1], 6, 6, 9, 9);
  b(tin[2], 6, 6, 5, 9);
  b(tin[3], 7, 7, 1, 7);
  b(tin[0], 13, 6, 2, 9);
  b(tin[0], 6, 11, 9, 1);
  b(tin[3], 6, 10, 6, 1);
  for (let i = 0; i < 5; i++) {
    b(P.ink, 15 + i, 11 - i * 2, 3, 4);
    b(tin[2], 15 + i, 12 - i * 2, 2, 2);
    b(tin[3], 15 + i, 12 - i * 2, 1, 1);
  }
  b(P.ink, 19, 0, 5, 5);
  b(tin[2], 20, 1, 3, 3);
  b(tin[3], 20, 1, 1, 2);
  b(tin[0], 22, 2, 1, 2);
  b(P.ink, 6, 4, 9, 2);
  b(full ? P.sea[2] : tin[0], 7, 5, 7, 1);
  if (full) {
    b(P.sea[3], 8, 5, 3, 1);
    b(GLINT, 9, 4, 2, 1);
    b(P.sea[3], 21, 5, 1, 2);
    b(P.sea[2], 22, 7, 1, 2);
  }
}

function paintTap(ctx, P, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, 2, 1, 16, 32);
  b(P.ink, 4, 0, 12, 1);
  b(s2, 3, 2, 14, 30);
  b(s3, 4, 1, 12, 2);
  b(s3, 3, 3, 2, 26);
  b(s1, 14, 3, 3, 29);
  b(s1, 5, 14, 6, 1);
  b(P.sea[1], 6, 4, 8, 7);
  b(P.sea[3], 7, 5, 6, 5);
  b(P.sea[1], 9, 5, 2, 5);
  b(P.sea[1], 7, 7, 6, 1);
  b(P.roof[3], 9, 7, 2, 1);
  b(P.ink, 6, 12, 8, 3);
  b(P.brass[3], 7, 13, 6, 1);
  b(P.ink, 7, 14, 6, 6);
  b(P.brass[2], 8, 14, 4, 4);
  b(P.brass[3], 8, 14, 2, 3);
  b(P.brass[1], 8, 18, 2, 1);
  b(P.ink, 0, 25, 20, 9);
  b(s3, 1, 26, 18, 2);
  b(P.sea[0], 3, 27, 14, 2);
  b(P.sea[2], 4, 28, 12, 1);
  b(s2, 1, 29, 18, 3);
  b(s1, 1, 31, 18, 2);
  b(s0, 6, 30, 1, 2);
  if (frame === 0) b(P.sea[3], 8, 20, 2, 1);
  if (frame === 1) { b(P.sea[3], 8, 20, 2, 2); b(GLINT, 8, 20); }
  if (frame === 2) { b(P.sea[2], 8, 23, 2, 2); b(GLINT, 8, 23); }
  if (frame === 3) { b(P.sea[3], 6, 27, 6, 1); b(GLINT, 5, 26); b(GLINT, 12, 26); }
}

function paintBasin(ctx, P, state, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const wet = state === 'filled' || state === 'uphill';
  b(P.ink, 0, 9, 30, 21);
  b(P.ink, 1, 8, 28, 23);
  b(s3, 1, 9, 28, 14);
  b(s2, 1, 21, 28, 2);
  b(s1, 1, 23, 28, 1);
  b(P.ink, 4, 11, 22, 10);
  b(s0, 5, 12, 20, 8);
  b(s1, 5, 12, 20, 4);
  b('#5a4230', 5, 12, 20, 1);
  b(s1, 7, 17, 16, 2);
  if (state === 'filled') {
    b(P.sea[0], 5, 13, 20, 7);
    b(P.sea[1], 5, 14, 20, 6);
    b(P.sea[2], 6, 15, 18, 4);
    // Rings spread from the float and fade at the rim.
    const r = 2 + frame * 2;
    const ring = frame === 3 ? P.sea[1] : P.sea[3];
    for (const s of [-1, 1]) {
      b(ring, 14 + s * r - (s > 0 ? 1 : 0), 16, 1, 2);
      b(ring, 14 + s * (r - 1) - (s > 0 ? 2 : 0), 18, 2, 1);
    }
    b(ring, 15 - r, 19, r * 2 - 2, 1);
    b(GLINT, [20, 21, 7, 8][frame], [15, 15, 17, 17][frame], 2, 1);
  } else if (wet) {
    b(P.sea[0], 5, 13, 20, 7);
    b(P.sea[1], 5, 14, 20, 6);
    b(P.sea[2], 6, 15, 18, 3);
    b(P.sea[3], 8 + frame * 3, 15, 5, 1);
    b(P.sea[3], 15 - frame * 2, 17, 4, 1);
    b(GLINT, 9 + frame * 3, 15, 2, 1);
  } else if (state === 'spill' || state === 'filling') {
    b(P.sea[1], 9, 16, 13, 3);
    b(P.sea[2], 10 + frame, 17, 9, 1);
    b(P.sea[3], 12 + frame, 17, 3, 1);
  } else {
    b(s2, 9, 18, 5, 1);
    b('#5a4230', 14, 17, 3, 2);
  }
  b('#d94130', 5, 13, 5, 1);
  b('#d94130', 20, 13, 5, 1);
  b(P.brass[3], 10, 12, 1, 3);
  b(s2, 1, 24, 28, 5);
  b(s1, 1, 27, 28, 3);
  b(s0, 8, 24, 1, 6);
  b(s0, 22, 24, 1, 6);
  b(P.ink, 11, 23, 9, 8);
  b(P.iron[2], 12, 24, 7, 6);
  b(P.iron[3], 12, 24, 6, 1);
  if (state === 'open' || state === 'spill') b('#0f0b12', 13, 25, 5, 4);
  else {
    b('#0f0b12', 12, 24, 7, 6);
    b('#4d4856', 13, 25, 5, 4);
    b('#a39daa', 13, 25, 3, 1);
    b('#6d6775', 13, 26, 1, 2);
  }
  if (state === 'spill') {
    b(P.sea[1], 13, 26, 5, 8);
    b(P.sea[2], 13 + frame, 26, 3, 8);
    b(P.sea[3], 14 + frame, 27, 1, 6);
    disc(ctx, 15, 34, 13, 3, P.sea[1]);
    disc(ctx, 15, 34, 10, 2, P.sea[2]);
    b(P.sea[3], 8 + frame * 4, 34, 6, 1);
    b(GLINT, 11 - frame, 33, 3, 1);
  }
  b(P.ink, 25, 1, 5, 13);
  b(P.brass[2], 26, 2, 3, 11);
  b(P.brass[3], 26, 2, 1, 11);
  const ball = wet ? [14, 13] : state === 'filling' ? [13, 8] : [12, 4];
  for (let i = 0; i <= 12; i++) {
    const x = 26 - i;
    const y = Math.round(wet ? 5 + i * 0.7 : state === 'filling' ? 4 + i * 0.35 : 4 - Math.sin(i / 5));
    b(P.ink, x, y - 1, 1, 3);
    b(P.brass[3], x, y);
  }
  disc(ctx, ball[0], ball[1], 4, 4, P.ink);
  disc(ctx, ball[0], ball[1], 3, 3, P.copper[1]);
  b(P.copper[2], ball[0] - 2, ball[1] - 2, 3, 2);
  b(P.copper[3], ball[0] - 2, ball[1] - 2, 2, 1);
  if (state === 'uphill') {
    for (let i = 0; i < 9; i++) {
      const x = 4 + Math.round(Math.sin(i / 2 + frame * 1.5) * 1.5);
      b(P.ink, x - 1, 14 - i, 5, 1);
      b(P.sea[2], x, 14 - i, 3, 1);
      b(P.sea[3], x, 14 - i, 1, 1);
    }
    b(GLINT, 5, 4, 2, 2);
  }
}

const MICRO = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
  I: ['###', '.#.', '.#.', '.#.', '###'], L: ['#..', '#..', '#..', '#..', '###'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  E: ['###', '#..', '##.', '#..', '###'], G: ['.##', '#..', '#.#', '#.#', '.##'],
  C: ['.##', '#..', '#..', '#..', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['##.', '#.#', '##.', '#..', '#..'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'], '3': ['###', '..#', '.##', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'], '.': ['...', '...', '...', '...', '.#.'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  '0': ['###', '#.#', '#.#', '#.#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'],
};

function micro(ctx, text, x, y, color) {
  [...text].forEach((ch, i) => MICRO[ch] && stamp(ctx, MICRO[ch], { '#': color }, x + i * 4, y));
}

function paintColdbox(ctx, P, state, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const open = state === 'open' || state === 'shaft' || state === 'shutter';
  const strap = (x, y, h) => {
    b(P.ink, x - 1, y, 6, h);
    b(P.iron[1], x, y + 1, 4, h - 2);
    b(P.iron[2], x, y + 1, 1, h - 2);
    b(P.iron[3], x + 1, y + 2, 1, 1);
    b(P.iron[3], x + 1, y + h - 3, 1, 1);
  };
  if (open) {
    b(P.ink, 0, 3, 40, 14);
    b(s3, 1, 4, 38, 11);
    b(s1, 36, 5, 3, 10);
    b(P.ink, 3, 5, 34, 9);
    if (state === 'open') {
      b('#143a30', 4, 6, 32, 7);
      b('#1f6b4c', 8, 6, 24, 7);
      b(P.ink, 9, 6, 21, 7);
      b('#2f8f57', 10, 7, 13, 5);
      b('#6fd68a', 10, 7, 13, 1);
      b('#c8ffd0', 12, 7, 4 + frame * 2, 1);
      b('#1a5c3c', 10, 11, 13, 1);
      b('#2f8f57', 23, 8, 4, 3);
      b('#6fd68a', 23, 8, 4, 1);
      b('#a84228', 27, 8, 2, 3);
      b('#fdf4dc', 14, 8, 6, 3);
      b('#927457', 15, 9, 4, 1);
    } else if (state === 'shaft') {
      b('#07090f', 4, 6, 32, 7);
      b('#0d1c2a', 7, 7, 26, 6);
      b('#144a5c', 11, 8, 18, 5);
      b('#1d7a91', 14, 9, 12, 4);
      b(frame ? '#4ed8e6' : '#c4fbff', 17, 10, 6, 3);
      b('#e8c568', 13 + frame * 9, 10, 3, 1);
    } else {
      b('#322c36', 4, 6, 32, 7);
      for (let x = 4; x < 36; x += 4) {
        b('#514a55', x, 6, 3, 7);
        b('#7b7480', x, 6, 1, 7);
      }
      b('#120d14', 4, 9, 32, 1);
      b(P.brass[2], 18, 8, 4, 3);
    }
    b(P.ink, 1, 16, 38, 14);
    b(s1, 2, 17, 36, 12);
    b(s2, 3, 18, 34, 9);
    b(s3, 2, 17, 36, 1);
    b(s0, 2, 28, 36, 1);
    strap(4, 13, 15);
    strap(32, 13, 15);
    return;
  }
  b(P.ink, 0, 4, 40, 13);
  b(P.ink, 2, 3, 36, 1);
  b(s3, 1, 5, 38, 7);
  b('#fffbe8', 3, 4, 27, 1);
  b(s3, 30, 4, 7, 1);
  b(s2, 1, 12, 38, 2);
  b(s1, 1, 14, 38, 2);
  for (const [x, y, n] of [[11, 7, 4], [21, 9, 6], [15, 6, 3], [25, 6, 3]]) b(s2, x, y, n);
  b(P.ink, 1, 17, 38, 13);
  b(s2, 2, 17, 36, 12);
  b(s0, 2, 17, 36, 1);
  b(s1, 2, 27, 36, 2);
  strap(4, 3, 14);
  strap(32, 3, 14);
  b(P.ink, 4, 18, 32, 9);
  if (state === 'locked') {
    b(P.brass[1], 5, 19, 30, 7);
    b(P.brass[2], 5, 19, 30, 1);
    b(P.brass[0], 8, 22, 13, 1);
    b(P.ink, 24, 8, 9, 9);
    b(P.iron[3], 25, 9, 7, 7);
    b(P.ink, 27, 11, 3, 5);
    b(P.ink, 22, 14, 13, 13);
    b(P.brass[2], 23, 15, 11, 11);
    b(P.brass[3], 23, 15, 11, 2);
    b(P.brass[3], 23, 15, 2, 9);
    b(P.brass[1], 32, 17, 2, 9);
    b(P.sea[2], 24, 23, 3, 2);
    b(P.ink, 28, 18, 2, 4);
    b(P.ink, 27, 19, 4, 1);
    return;
  }
  b(P.brass[3], 5, 19, 30, 7);
  b('#fff0c0', 5, 19, 30, 1);
  micro(ctx, 'BALLAST', 7, 20, P.brass[0]);
  const x = state === 'latched' ? 16 : 25;
  b(P.ink, 14, 11, 18, 5);
  b(P.iron[0], 15, 12, 16, 3);
  b(P.iron[2], 15, 12, 16, 1);
  b(P.ink, x - 1, 9, 9, 9);
  b(P.brass[2], x, 10, 7, 7);
  b(P.brass[3], x, 10, 7, 1);
  b(P.brass[3], x, 10, 1, 6);
  b(P.ink, x + 2, 12, 3, 3);
  b(state === 'latched' ? '#d94130' : '#6fd68a', x + 2, 12, 2, 2);
}

function paintGate(ctx, P, state) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const open = state === 'open';
  b(P.leaf[0], 9, 12, 34, 24);
  for (let i = 0; i < 40; i++) {
    b(P.leaf[1 + (i % 3 === 0)], 9 + ((i * 7) % 33), 14 + ((i * 5) % 21), 2, 1);
  }
  const treads = open
    ? [[s3, s2], [s3, s2], [s3, s1], [s2, s1], [s2, s1], [s1, s0]]
    : [[s2, s1], [s2, s1], [s1, s0], [s1, s0], [s1, s0], [s0, s0]];
  treads.forEach(([top, face], i) => {
    const inset = i;
    b(P.ink, 9 + inset, 12 + i * 4, 34 - inset * 2, 4);
    b(top, 10 + inset, 12 + i * 4, 32 - inset * 2, 2);
    b(face, 10 + inset, 14 + i * 4, 32 - inset * 2, 1);
  });
  if (open) b('#fff6d8', 12, 12, 28, 1);
  for (const x of [0, 42]) {
    b(P.ink, x, 7, 10, 29);
    b(s2, x + 1, 8, 8, 28);
    b(s3, x + 1, 8, 3, 28);
    b(s1, x + 7, 8, 2, 28);
    for (const y of [16, 26]) b(s1, x + 1, y, 8, 1);
    b(P.ink, x - 1, 6, 12, 4);
    b(s3, x, 7, 10, 2);
    disc(ctx, x + 5, 4, 4, 4, P.ink);
    disc(ctx, x + 5, 4, 3, 3, s2);
    b(s3, x + 3, 2, 3, 2);
  }
  if (open) {
    for (const [x, inner] of [[10, 3], [37, 1]]) {
      b(P.ink, x, 10, 5, 26);
      b(P.iron[1], x + 1, 11, 3, 24);
      b(P.iron[3], x + 1, 11, 1, 24);
      b(P.ink, x + inner, 15, 1, 6);
      b(P.ink, x + inner, 25, 1, 8);
      b(P.brass[2], x + 1, 9, 3, 2);
    }
    for (let i = 0; i < 7; i++) {
      const y = 19 + [0, 1, 1, 0, 1, 2, 1][i];
      b(P.ink, 18 + i * 2, y - 1, 3, 4);
      b(i & 1 ? '#a84228' : '#d98a55', 18 + i * 2, y, 2, 2);
    }
    return;
  }
  for (let x = 12; x < 42; x += 4) {
    const rise = Math.round(4 * Math.sin(((x - 9) / 34) * Math.PI));
    b(P.ink, x - 1, 12 - rise, 3, 24 + rise);
    b(P.iron[2], x, 13 - rise, 1, 23 + rise);
    b(P.ink, x - 1, 10 - rise, 3, 3);
    b(P.brass[3], x, 9 - rise, 1, 3);
  }
  for (const y of [14, 31]) {
    b(P.ink, 10, y - 1, 32, 4);
    b(P.iron[3], 10, y, 32, 1);
    b(P.iron[1], 10, y + 1, 32, 1);
  }
  const links = [];
  for (let i = 0; i < 10; i++) {
    for (const [y0, s] of [[18, 1], [25, -1]]) {
      links.push([15 + i * 2 + (i > 4 ? 1 : 0), y0 + s * Math.round(Math.sin((i / 9) * Math.PI) * 3), i & 1]);
    }
  }
  for (const [x, y] of links) b(P.ink, x - 1, y - 1, 4, 4);
  for (const [x, y, odd] of links) {
    b(odd ? '#a84228' : '#d98a55', x, y, 2, 2);
    if (!odd) b('#7e2f1e', x + 1, y + 1);
  }
  b(P.ink, 21, 20, 10, 10);
  b('#a84228', 22, 21, 8, 8);
  b('#d98a55', 22, 21, 7, 1);
  b('#d98a55', 22, 21, 1, 6);
  b('#7e2f1e', 28, 23, 2, 6);
  b(P.ink, 25, 24, 2, 3);
}

// --- Calavero City Landmarks & Props -----------------------------------------

/** Whispering Cistern: carved limestone dolphin-and-shell wishing fountain (64x52). */
function paintCistern(ctx, P, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const burp = frame === 3;
  // Wide octagonal limestone basin
  disc(ctx, 32, 34, 30, 16, P.ink);
  disc(ctx, 32, 33, 29, 15, s1);
  disc(ctx, 32, 29, 30, 15, P.ink);
  disc(ctx, 32, 29, 29, 14, s3);
  disc(ctx, 32, 29, 25, 11, P.ink);
  disc(ctx, 32, 29, 24, 10, P.sea[1]);
  disc(ctx, 32, 28, 22, 8, P.sea[2]);
  // Sparkling water ripples in basin
  const r = 6 + (frame % 3) * 5;
  disc(ctx, 32, 29, r, Math.max(2, r >> 1), P.sea[3]);
  disc(ctx, 32, 29, Math.max(1, r - 2), Math.max(1, (r - 2) >> 1), P.sea[2]);
  // Scalloped stone shell pedestal
  disc(ctx, 32, 24, 10, 6, P.ink);
  disc(ctx, 32, 23, 9, 5, s2);
  disc(ctx, 32, 22, 8, 4, s3);
  // Sculpted oxidized-bronze dolphin arching gracefully upright!
  const [c0, c1, c2, c3] = P.brass;
  b(P.ink, 29, 7, 9, 17);
  b(P.ink, 25, 11, 13, 10);
  b(c1, 30, 8, 7, 15);
  b(c2, 27, 12, 9, 9);
  b(c3, 29, 10, 4, 9);
  // Curved dorsal fin & flared tail fluke
  b(P.ink, 36, 11, 4, 6);
  b(c2, 36, 12, 3, 4);
  b(P.ink, 28, 2, 11, 6);
  b(c2, 29, 3, 9, 4);
  b(c3, 30, 3, 6, 2);
  // Verdigris patina accents on bronze dolphin
  b(P.sea[2], 32, 13, 3, 5);
  b(P.sea[3], 33, 14, 1, 3);
  // Dolphin snout & eye
  b(P.ink, 22, 14, 6, 4);
  b(c2, 23, 15, 4, 2);
  b(P.ink, 27, 13, 1, 1);
  void c0;
  // Animated arcing water spray (or cyan ozone burp on frame 3!)
  if (burp) {
    disc(ctx, 21, 13, 6, 5, P.lunar[2]);
    disc(ctx, 19, 10, 5, 4, P.lunar[3]);
    b('#ffffff', 18, 9, 2, 2);
    b(P.lunar[2], 24, 18, 3, 6);
  } else {
    const dy = frame % 2;
    b(P.sea[3], 20, 16 + dy, 4, 2);
    b(P.sea[3], 18, 18, 3, 4);
    b(GLINT, 18, 22 + dy, 3, 3);
    b(P.sea[3], 16, 26, 6, 2);
  }
}

/** Tommaso's Bakery warm sourdough oven counter with oversized rising loaves & steam. */
function paintFlourShelf(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 8, 34, 20);
  b(P.wood[1], 1, 9, 32, 18);
  b(P.wood[2], 1, 9, 32, 5);
  b(P.wood[3], 1, 9, 32, 1);
  // Flour dusting on counter
  b('#fffbe8', 3, 11, 10, 2);
  b('#f4e4c1', 18, 12, 9, 1);
  // Three comically huge golden sourdough loaves!
  for (const [lx, rx] of [[8, 6], [19, 7], [28, 4]]) {
    disc(ctx, lx, 11, rx, 5, P.ink);
    disc(ctx, lx, 10, rx - 1, 4, P.ochre[1]);
    disc(ctx, lx - 1, 9, rx - 2, 3, P.ochre[2]);
    b('#fffbe8', lx - 2, 7, 3, 1);
    b(P.roof[1], lx - 2, 9, 4, 1);
  }
  // Rising warm steam curls
  const sy = frame % 2;
  b('#fffbe8', 8, 2 + sy, 2, 3);
  b('#f4e4c1', 19, 1 - sy, 2, 4);
  b('#fffbe8', 27, 3 + sy, 1, 3);
}

/** Flour-dusted bakery cellar door (P1) with iron grate & padlock. */
function paintCellarDoor(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 32, 22);
  b(P.stone[2], 1, 1, 30, 20);
  b(P.ink, 3, 3, 26, 18);
  b(P.wood[1], 4, 4, 24, 16);
  for (let x = 8; x < 28; x += 4) b(P.wood[0], x, 4, 1, 16);
  b(P.wood[2], 5, 4, 2, 16);
  b(P.wood[2], 17, 4, 2, 16);
  // Flour handprints & dust
  b('#fffbe8', 6, 9, 4, 3);
  b('#f4e4c1', 20, 12, 5, 2);
  // Heavy iron cross-bar & padlock
  b(P.ink, 4, 10, 24, 4);
  b(P.iron[2], 5, 11, 22, 2);
  b(P.ink, 13, 9, 6, 7);
  b(P.brass[2], 14, 10, 4, 5);
  b(P.brass[3], 14, 10, 2, 2);
}

/** Market Square puddle with concentric geometric 14-second ripple rings! */
function paintPuddle(ctx, P, frame) {
  const b = brush(ctx);
  disc(ctx, 14, 8, 12, 6, P.sea[0]);
  disc(ctx, 14, 8, 11, 5, P.sea[1]);
  disc(ctx, 14, 8, 9, 4, P.sea[2]);
  if (frame > 0) {
    const rx = frame * 3 + 1;
    const ry = Math.max(1, Math.round(rx * 0.45));
    disc(ctx, 14, 8, rx, ry, P.sea[3]);
    if (rx > 2) disc(ctx, 14, 8, rx - 2, Math.max(1, ry - 1), P.sea[1]);
    b(GLINT, 14 - rx + 1, 8, 2, 1);
  } else {
    b(P.sea[3], 10, 7, 5, 1);
  }
}

/** Olive-Seller market stall with barrels, olives & brass balance scale! */
function paintOliveStall(ctx, P, hasBrassWeight) {
  const b = brush(ctx);
  // Striped Mediterranean stall canopy poles
  for (const x of [2, 46]) {
    b(P.ink, x, 0, 4, 34);
    b(P.wood[2], x + 1, 1, 2, 32);
  }
  // Wooden counter & crates
  b(P.ink, 1, 14, 50, 22);
  b(P.wood[1], 2, 15, 48, 20);
  b(P.wood[2], 2, 15, 48, 5);
  b(P.wood[3], 2, 15, 48, 1);
  // Three bowls of glistening green & black olives
  for (const [bx, col] of [[10, P.leaf[2]], [21, '#3b2434'], [31, P.leaf[3]]]) {
    disc(ctx, bx, 17, 5, 3, P.ink);
    disc(ctx, bx, 17, 4, 2, P.roof[2]);
    disc(ctx, bx, 16, 3, 2, col);
    b('#fffbe8', bx - 1, 15, 1, 1);
  }
  // Balance scale on right side of stall
  b(P.ink, 40, 8, 3, 11);
  b(P.brass[2], 41, 9, 1, 9);
  b(P.ink, 36, 9, 11, 2);
  b(P.brass[3], 37, 9, 9, 1);
  b(P.brass[2], 36, 14, 4, 2);
  b(P.brass[2], 43, 14, 4, 2);
  // The famous 1 kg weight on the right pan: gleaming gold Meridian brass vs dull grey lead!
  if (hasBrassWeight) {
    b(P.ink, 43, 10, 5, 5);
    b(P.brass[3], 44, 11, 3, 3);
    b('#ffffff', 44, 11, 1, 1);
  } else {
    b(P.ink, 43, 11, 4, 4);
    b(P.iron[2], 44, 12, 2, 2);
  }
  // Scalloped green-and-cream stall valance at top
  b(P.ink, 0, 0, 52, 8);
  for (let x = 1; x < 51; x += 6) {
    b(((x / 6) | 0) & 1 ? '#fbf0d2' : P.leaf[1], x, 1, 6, 6);
    b(((x / 6) | 0) & 1 ? P.stone[2] : P.leaf[2], x, 1, 6, 2);
  }
}

/** Municipal Notice / Bulletin Board. */
function paintBulletin(ctx, P) {
  const b = brush(ctx);
  for (const x of [3, 26]) { b(P.ink, x, 18, 4, 16); b(P.wood[1], x + 1, 18, 2, 15); }
  b(P.ink, 0, 2, 32, 20);
  b(P.wood[2], 1, 3, 30, 18);
  b(P.wood[0], 3, 5, 26, 14);
  // Three pinned paper notices!
  for (const [nx, ny, nw, nh] of [[4, 6, 7, 9], [13, 7, 7, 10], [21, 6, 6, 8]]) {
    b('#fdf4dc', nx, ny, nw, nh);
    b('#927457', nx + 1, ny + 2, nw - 2, 1);
    b('#927457', nx + 1, ny + 4, nw - 3, 1);
    b('#d94130', nx + (nw >> 1), ny, 1, 1);
  }
  b(P.roof[2], 0, 0, 32, 3);
  b(P.roof[3], 0, 0, 32, 1);
}

/** Vintage Municipal Postbox + bulging mailbag. */
function paintPostbox(ctx, P) {
  const b = brush(ctx);
  // Cast-iron red/brass postbox pillar
  b(P.ink, 3, 3, 12, 26);
  b(P.roof[1], 4, 4, 10, 24);
  b(P.roof[2], 4, 4, 6, 24);
  b(P.roof[3], 5, 4, 2, 22);
  disc(ctx, 9, 4, 6, 3, P.ink);
  disc(ctx, 9, 4, 5, 2, P.roof[2]);
  b(P.ink, 6, 9, 6, 2); // whistling mail slot!
  b(P.brass[3], 5, 12, 8, 4);
  b(P.brass[1], 6, 13, 6, 2);
  // Leather mailbag leaning beside it
  b(P.ink, 13, 18, 8, 10);
  b(P.wood[1], 14, 19, 6, 8);
  b(P.wood[2], 14, 19, 3, 7);
  b(P.brass[3], 16, 22, 2, 2);
}

/** Striped terracotta-and-cream Cafe Overhead Awning (144x48, high: true). */
function paintPlazaAwning(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 144, 42);
  for (let x = 1; x < 143; x += 8) {
    const red = ((x >> 3) & 1) === 0;
    const base = red ? P.roof[2] : '#fbf0d2';
    const hi = red ? P.roof[3] : '#fffdf2';
    const sh = red ? P.roof[1] : '#dfc394';
    b(base, x, 1, 8, 36);
    b(hi, x, 1, 8, 4);
    b(sh, x, 33, 8, 4);
    // Scalloped hanging valance along bottom edge
    b(P.ink, x, 38, 8, 6);
    b(base, x + 1, 38, 6, 4);
    b(sh, x + 2, 42, 4, 1);
  }
  // Brass ridge bar & wrought-iron corner support caps
  b(P.brass[2], 0, 0, 144, 2);
  b(P.brass[3], 2, 0, 140, 1);
  b(P.ink, 0, 0, 4, 46);
  b(P.iron[2], 1, 1, 2, 44);
  b(P.ink, 140, 0, 4, 46);
  b(P.iron[2], 141, 1, 2, 44);
}

function paintAwningShade(ctx) {
  ctx.fillStyle = 'rgba(26,20,42,0.22)';
  ctx.fillRect(0, 0, 144, 56);
}

/** Bistro cafe table with white tablecloth & espresso cup. */
function paintCafeTable(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 10, 12, 4, 11);
  b(P.iron[2], 11, 12, 2, 10);
  b(P.ink, 6, 21, 12, 3);
  disc(ctx, 12, 9, 11, 6, P.ink);
  disc(ctx, 12, 9, 10, 5, '#e8dcc0');
  disc(ctx, 12, 8, 10, 5, '#fffdf2');
  // Tiny espresso cup & saucer
  b(P.ink, 13, 5, 5, 4);
  b('#fffbe8', 14, 6, 3, 2);
  b(P.wood[0], 15, 6, 1, 1);
}

/** Mechanical crank (used for awning crank & skylight crank). */
function paintCrank(ctx, P, state, frame) {
  const b = brush(ctx);
  const oiled = state === 'oiled' || state === 'open';
  const [m0, m1, m2, m3] = oiled ? P.brass : P.iron;
  b(P.ink, 5, 10, 10, 16);
  b(m1, 6, 11, 8, 14);
  b(m2, 6, 11, 5, 14);
  b(m3, 7, 12, 2, 10);
  // Gear teeth & rotating crank arm
  disc(ctx, 10, 10, 6, 6, P.ink);
  disc(ctx, 10, 10, 5, 5, m2);
  disc(ctx, 10, 10, 2, 2, m0);
  const dx = frame ? 6 : -6;
  b(P.ink, Math.min(10, 10 + dx) - 1, 8, 8, 4);
  b(P.brass[3], Math.min(10, 10 + dx), 9, 6, 2);
  b(P.wood[2], 10 + dx, 6, 3, 5);
  if (state === 'rusty') {
    b('#a84228', 7, 13, 3, 3);
    b('#d96b43', 11, 8, 2, 2);
  }
  if (oiled) b(GLINT, 8, 6, 2, 1);
}

/** Wooden kiosk with sliding brass-polish wax tin! */
function paintWaxKiosk(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 2, 6, 20, 20);
  b(P.wood[1], 3, 7, 18, 18);
  b(P.wood[2], 3, 7, 18, 5);
  b(P.wood[3], 3, 7, 18, 1);
  // Sliding red-and-brass polish tin!
  const tx = 5 + frame * 3;
  b(P.ink, tx, 3, 6, 5);
  b(P.vermilion[1], tx + 1, 4, 4, 3);
  b(P.brass[3], tx + 1, 4, 4, 1);
}

/** Humming flagstone (vibrating gravel vs muffled with felt mat). */
function paintFlagstone(ctx, P, muffled, frame) {
  const b = brush(ctx);
  b(P.ink, 2, 2, 20, 16);
  b(P.stone[2], 3, 3, 18, 14);
  b(P.stone[3], 3, 3, 18, 2);
  if (muffled) {
    // Thick dark-rubber & sage-felt mat laid squarely over it!
    b(P.ink, 4, 4, 16, 12);
    b('#3b4c45', 5, 5, 14, 10);
    b('#5e756a', 5, 5, 14, 8);
    b('#8aa395', 6, 6, 10, 2);
    return;
  }
  // Etched meridian seam + jittering gravel grains + cyan hum shimmer!
  b(P.lunar[2], 6, 8, 12, 2);
  const j = frame ? 1 : 0;
  for (const [gx, gy] of [[6, 5], [14, 6], [9, 12], [16, 11]]) {
    b(P.stone[0], gx + j, gy - j, 2, 2);
    b('#fffbe8', gx + j, gy - j, 1, 1);
  }
}

/** Three tiny identical scruffy terriers! */
function paintTerriers(ctx, P, resting, frame) {
  const b = brush(ctx);
  const pups = resting ? [[6, 12], [16, 13], [25, 11]] : [[6, 14], [17, 10], [26, 15]];
  pups.forEach(([px, py], i) => {
    const hop = !resting && ((frame + i) % 2 === 0) ? -2 : 0;
    const y = py + hop;
    // Scruffy tan-and-charcoal terrier silhouette
    b(P.ink, px - 4, y - 4, 9, 7);
    b('#8a684a', px - 3, y - 3, 7, 5);
    b('#c9a67e', px - 2, y - 3, 4, 3);
    // Pointy ears & wagging tail
    b(P.ink, px - 4, y - 6, 2, 3);
    b(P.ink, px - 1, y - 6, 2, 3);
    b('#4a382c', px + 4, y - 5, 2, 3);
    // Snout
    b('#261e24', px - 3, y - 1, 1, 1);
    if (!resting && (frame + i) % 3 === 0) {
      // Bark exclamation tick!
      b('#fffbe8', px - 5, y - 8, 2, 2);
    }
  });
}

/** Bell-Tower heavy door (closed with DANGER WHALE sign vs open P2 brass chute). */
function paintTowerDoor(ctx, P, open) {
  const b = brush(ctx);
  b(P.ink, 2, 2, 32, 30);
  b(P.stone[2], 3, 3, 30, 28);
  b(P.ink, 6, 6, 24, 26);
  if (!open) {
    b(P.wood[1], 7, 7, 22, 24);
    for (let x = 11; x < 29; x += 4) b(P.wood[0], x, 7, 1, 24);
    b(P.iron[1], 7, 13, 22, 2);
    b(P.iron[1], 7, 24, 22, 2);
    // Hand-lettered wooden sign: DANGER WHALE
    b(P.ink, 10, 14, 16, 9);
    b('#fdf4dc', 11, 15, 14, 7);
    b('#d94130', 12, 16, 12, 2);
    b('#261e24', 13, 19, 10, 1);
    return;
  }
  // Open vestibule revealing gleaming greased brass weight chute!
  b('#141824', 7, 7, 22, 24);
  b(P.brass[0], 10, 10, 16, 21);
  b(P.brass[2], 12, 11, 12, 20);
  b(P.brass[3], 14, 11, 4, 20);
  b('#fffbe8', 15, 13, 2, 14);
}

/** Aldo's wall of 42 clocks all reading 3:14 and stuttering together! */
function paintClockWall(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 2, 52, 30);
  b(P.wood[0], 1, 3, 50, 28);
  b(P.wood[1], 2, 4, 48, 26);
  const swing = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  // Nine visible ornate brass clock faces & swinging pendulums
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = 6 + col * 10;
      const cy = 9 + row * 12;
      disc(ctx, cx, cy, 4, 4, P.brass[2]);
      disc(ctx, cx, cy, 3, 3, '#fffdf2');
      // Hands reading 3:14!
      b(P.ink, cx, cy, 3, 1);
      b(P.ink, cx, cy - 2, 1, 2);
      // Pendulum bob beneath
      b(P.brass[3], cx + swing, cy + 5, 2, 2);
    }
  }
}

/** Barber's striped pole + shelf with scissors straining east toward copper coil! */
function paintBarberMirror(ctx, P, calm, frame) {
  const b = brush(ctx);
  // Classic red-and-white striped barber pole on left
  b(P.ink, 1, 2, 8, 30);
  for (let y = 4; y < 30; y++) {
    const stripe = Math.floor((y + frame * 2) / 3) % 2;
    b(stripe ? '#d94130' : '#fffdf2', 2, y, 6, 1);
  }
  b(P.brass[3], 2, 2, 6, 2);
  b(P.brass[3], 2, 30, 6, 2);
  // Mirror & tool shelf on right
  b(P.ink, 11, 3, 18, 20);
  b(P.glass[2], 12, 4, 16, 16);
  b(P.glass[3], 13, 5, 4, 10);
  b(P.wood[2], 11, 22, 18, 4);
  // Silver shears pointing aggressively east (jittering!) until coil is taken
  const sx = calm ? 14 : 18 + (frame % 2);
  b(P.iron[3], sx, 19, 6, 2);
  b(P.iron[1], sx, 20, 4, 1);
  if (!calm) {
    // Glowing copper coil in barber's radio on the east end!
    b(P.ink, 23, 15, 6, 7);
    b(P.copper[2], 24, 16, 4, 5);
    b(P.copper[3], 24, 17, 4, 1);
    b(P.copper[3], 24, 19, 4, 1);
  }
}

/** Conservatory P5 Glass & Iron Floor Grate (glittering cyan/brass catwalks below!). */
function paintP5Grate(ctx, P, mode, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 36, 34);
  b(P.stone[2], 1, 1, 34, 32);
  b(P.ink, 3, 3, 30, 28);
  if (mode === 'sealed') {
    // A cover plate, sucked down onto its gasket and dogged at eight points.
    b(P.vermilion[0], 3, 3, 30, 28);
    b(P.ink, 4, 4, 28, 26);
    b(P.iron[1], 5, 5, 26, 24);
    b(P.iron[2], 5, 5, 26, 2);
    b(P.iron[2], 5, 5, 2, 24);
    b(P.iron[0], 29, 7, 2, 22);
    b(P.iron[0], 7, 27, 24, 2);
    for (const [x, y] of [[7, 7], [17, 6], [27, 7], [6, 16], [28, 16], [7, 25], [17, 26], [27, 25]]) {
      b(P.ink, x - 1, y - 1, 4, 4);
      b(P.iron[3], x, y, 2, 2);
      b(GLINT, x, y);
    }
    // The locking wheel, spokes and all.
    disc(ctx, 18, 17, 9, 8, P.ink);
    disc(ctx, 18, 17, 8, 7, P.brass[2]);
    disc(ctx, 18, 16, 7, 6, P.brass[3]);
    disc(ctx, 18, 17, 6, 5, P.ink);
    disc(ctx, 18, 17, 5, 4, P.iron[0]);
    b(P.brass[2], 12, 16, 12, 2);
    b(P.brass[2], 17, 11, 2, 12);
    disc(ctx, 18, 17, 3, 3, P.ink);
    disc(ctx, 18, 17, 2, 2, P.vermilion[1]);
    b(P.vermilion[3], 17, 16);
    // Frost creeping in from the seam.
    for (let i = 0; i < 34; i++) {
      const edge = i % 4;
      const t = Math.floor(hash(i, 631) * 26);
      const d = Math.floor(hash(i, 632) * 4);
      b(i % 3 ? P.lunar[3] : P.lunar[2], edge === 0 ? 5 + t : edge === 1 ? 5 + d : edge === 2 ? 5 + t : 30 - d, edge === 0 ? 5 + d : edge === 2 ? 28 - d : 5 + Math.min(23, t));
    }
    return;
  }
  // Deep glowing subterranean preview beneath the glass!
  b('#0d1624', 4, 4, 28, 26);
  b(P.lunar[1], 6, 6, 24, 22);
  b(frame ? P.lunar[2] : P.lunar[3], 10, 10, 16, 14);
  b(P.brass[2], 8, 16, 20, 3);
  if (mode === 'open') {
    // Open grate leaves folded back, revealing iron ladder rungs!
    b(P.iron[2], 4, 4, 5, 26);
    b(P.iron[2], 27, 4, 5, 26);
    for (let y = 7; y < 28; y += 5) b(P.brass[3], 12, y, 12, 2);
  } else {
    // Closed wrought-iron lattice over glass
    for (let x = 8; x < 30; x += 6) b(P.iron[0], x, 4, 2, 26);
    for (let y = 8; y < 28; y += 6) b(P.iron[0], 4, y, 28, 2);
    b(P.brass[3], 16, 15, 4, 4);
  }
}

/** Heirloom Potted Lemon Tree bursting with sunlit golden lemons! */
function paintLemonTree(ctx, P) {
  const b = brush(ctx);
  // Terracotta planter pot
  b(P.ink, 7, 28, 14, 13);
  b(P.roof[2], 8, 29, 12, 11);
  b(P.roof[3], 8, 29, 12, 2);
  b(P.roof[1], 16, 30, 4, 10);
  // Trunk & dense foliage crown
  b(P.ink, 12, 18, 4, 12);
  b(P.wood[2], 13, 18, 2, 11);
  foliage(ctx, 2, 2, 24, 22, P, 33);
  // Bright Meyer lemons!
  for (const [lx, ly] of [[7, 8], [16, 6], [12, 14], [19, 15], [6, 17]]) {
    b(P.ink, lx - 1, ly - 1, 5, 4);
    b('#f5c76b', lx, ly, 3, 2);
    b('#fff6a8', lx, ly, 2, 1);
  }
}

/** Bobbing wooden harbor skiff on the sparkling bay. */
function paintSkiff(ctx, P, frame) {
  const b = brush(ctx);
  const dy = frame % 2;
  // Water wake ring
  disc(ctx, 22, 19, 20, 6, P.sea[3]);
  disc(ctx, 22, 19, 18, 5, P.sea[1]);
  // Painted wooden hull
  disc(ctx, 22, 15 + dy, 17, 7, P.ink);
  disc(ctx, 22, 14 + dy, 16, 6, '#fbf0d2');
  disc(ctx, 22, 13 + dy, 15, 5, P.roof[2]);
  disc(ctx, 22, 12 + dy, 12, 4, P.wood[1]);
  // Thwart benches & coiled fishing net
  b(P.wood[3], 14, 10 + dy, 3, 6);
  b(P.wood[3], 24, 10 + dy, 3, 6);
  b(P.sea[2], 29, 11 + dy, 5, 4);
}

/** Washing on a line of any width. The hems swing out and back over four frames. */
function paintLaundryLine(ctx, P, w, frame) {
  const b = brush(ctx);
  const sag = (x) => Math.round(3 * Math.sin((x / w) * Math.PI));
  for (let x = 0; x < w; x++) {
    b(P.iron[0], x, sag(x) + 1);
    b(P.iron[3], x, sag(x));
  }
  const cloth = [
    ['#fffdf2', '#d8cbb4', '#ffffff'],
    [P.roof[2], P.roof[1], P.roof[3]],
    [P.sea[2], P.sea[1], P.sea[3]],
    [P.citrus[2], P.citrus[1], P.citrus[3]],
    [P.rose[2], P.rose[1], P.rose[3]],
  ];
  const step = 18;
  const count = Math.max(2, Math.floor((w - 16) / step));
  const start = Math.floor((w - count * step) / 2) + 3;
  for (let i = 0; i < count; i++) {
    const ix = start + i * step;
    const kind = (i * 7 + w) % 4; // sheet, shirt, towel, stockings
    const iw = [13, 12, 9, 10][kind];
    const ih = [13, 12, 14, 13][kind];
    const [c1, c2, c3] = cloth[(i * 3 + 1) % cloth.length];
    const top = sag(ix + (iw >> 1)) + 1;
    const swing = [0, 1, 2, 1][(frame + i) % 4];
    for (let y = 0; y < ih; y++) {
      const dx = Math.round((swing * y) / ih);
      const spans = kind === 1 && y > 4 ? [[2, iw - 4]] : kind === 3 ? (y < 3 ? [[0, iw]] : [[0, 4], [6, 4]]) : [[0, iw]];
      for (const [sx, sw] of spans) {
        const last = y === ih - 1;
        b(P.ink, ix + sx + dx - 1, top + y, sw + 2, 1);
        if (last) continue;
        b(c1, ix + sx + dx, top + y, sw, 1);
        b(c2, ix + sx + dx + sw - (kind === 3 ? 1 : 3), top + y, kind === 3 ? 1 : 3, 1);
        if (y < 2) b(c3, ix + sx + dx, top + y, sw - 1, 1);
      }
      if (kind === 0 && y === ih - 4) b(c2, ix + dx, top + y, iw, 1);
      if (kind === 2 && y % 4 === 2 && y < ih - 1) b(c3, ix + dx, top + y, iw, 1);
    }
    b(P.wood[3], ix + 1, top - 2, 1, 3);
    b(P.wood[3], ix + iw - 2, top - 2, 1, 3);
  }
}

/** Festival flags between two poles. A ripple runs along them; the colours stay put. */
function paintBunting(ctx, P, frame) {
  const b = brush(ctx);
  for (const x of [0, 81]) {
    b(P.ink, x, 0, 3, 45);
    b(P.wood[2], x + 1, 1, 1, 43);
    b(P.brass[3], x, 0, 3, 2);
    b(P.shadow, x - 1, 44, 6, 2);
  }
  const line = (x) => 3 + Math.round(4 * Math.sin((x / 80) * Math.PI));
  for (let x = 0; x < 80; x++) b(P.ink, x + 2, line(x));
  const cols = [[P.vermilion[1], P.vermilion[0]], [P.citrus[2], P.citrus[1]], [P.sea[2], P.sea[1]], ['#fffdf2', '#d8cbb4']];
  for (let i = 0; i < 10; i++) {
    const fx = 3 + i * 8;
    const fy = line(fx + 1) + 1;
    const [lit, dark] = cols[i % 4];
    const lean = [0, 1, 0, -1][(frame + i) % 4];
    for (let y = 0; y < 8; y++) {
      const half = Math.ceil((8 - y) * 0.42);
      const cx = fx + 3 + Math.round((lean * y) / 6);
      b(lit, cx - half, fy + y, half * 2, 1);
      b(dark, cx + half - 1, fy + y, 1, 1);
    }
  }
}

/** Wall-mounted warm brick sourdough bakery oven (1 tile, 20x24). */
function paintBakeryOven(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 1, 2, 18, 21);
  b(P.stone[2], 2, 3, 16, 19);
  b(P.stone[3], 2, 3, 16, 3);
  b(P.roof[1], 3, 6, 14, 15);
  // Arched brick oven mouth with glowing embers!
  b(P.ink, 5, 10, 10, 10);
  b('#4a1610', 6, 11, 8, 8);
  b(P.vermilion[1], 7, 13, 6, 5);
  b(frame ? P.vermilion[3] : P.vermilion[2], 8, 14, 4, 3);
  b(P.stone[3], 4, 19, 12, 2);
  // Chimney flue at top
  b(P.ink, 6, 0, 8, 4);
  b(P.iron[2], 7, 1, 6, 2);
}

/** 1-tile wooden bakery bread display table (22x22). */
function paintBakeryDisplay(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 1, 6, 20, 15);
  b(P.wood[1], 2, 7, 18, 13);
  b(P.wood[2], 2, 7, 18, 5);
  b(P.wood[3], 2, 7, 18, 1);
  // Crisp white cloth & golden sourdough loaves!
  b('#fffdf2', 3, 8, 16, 4);
  for (const [lx, ly] of [[7, 8], [14, 9]]) {
    disc(ctx, lx, ly, 4, 3, P.ink);
    disc(ctx, lx, ly - 1, 3, 2, P.ochre[2]);
    b('#fffbe8', lx - 1, ly - 2, 2, 1);
  }
}

/** Tall Sea-Beacon Bell-Tower landmark sprite (96x144, >= 80 px tall, base anchored!). */
function paintBellTowerSprite(ctx, P) {
  const w = 96;
  const h = 144;
  const b = brush(ctx);
  const cream = P.stucco[3];
  const creamShade = P.stucco[1];
  const red = P.roof[1];
  const redLit = P.roof[2];
  const redDark = P.roof[0];
  const spireX = w >> 1;
  // Brass spire & finial at top
  b(P.ink, spireX - 1, 0, 3, 18);
  b(P.brass[3], spireX, 1, 1, 16);
  disc(ctx, spireX, 8, 3, 3, P.brass[2]);
  // Conical terracotta cupola
  for (let ry = 12; ry < 36; ry++) {
    const half = Math.round(4 + ((ry - 12) / 24) * (w / 2 - 4));
    b(P.ink, spireX - half - 1, ry, half * 2 + 2, 1);
    b(ry % 3 === 0 ? redDark : redLit, spireX - half, ry, half * 2, 1);
    b(P.roof[3], spireX - half + 2, ry, Math.max(2, half - 4), 1);
  }
  // Striped red-and-cream shaft
  b(P.ink, 3, 36, w - 6, h - 36);
  for (let sy = 37; sy < h - 1; sy++) {
    const band = Math.floor((sy - 37) / 10) % 2;
    const base = band === 0 ? cream : redLit;
    const hi = band === 0 ? '#fffbe8' : P.roof[3];
    const sh = band === 0 ? creamShade : red;
    b(base, 4, sy, w - 8, 1);
    b(hi, 4, sy, 14, 1);
    b(sh, w - 18, sy, 14, 1);
  }
  // Cornice bands
  for (const cy of [36, 74, 114, h - 22]) {
    b(P.ink, 1, cy, w - 2, 5);
    b(P.stone[3], 2, cy + 1, w - 4, 2);
    b(P.stone[1], 2, cy + 3, w - 4, 1);
  }
  // Belfry arches & hanging bronze harbor bell
  for (const bx of [16, 42, 68]) {
    b(P.ink, bx - 1, 44, 14, 26);
    b('#15131c', bx, 45, 12, 24);
    b(P.stone[3], bx - 1, 43, 14, 2);
    b(P.stone[2], bx - 2, 69, 16, 3);
  }
  b(P.brass[1], 44, 51, 8, 11);
  b(P.brass[2], 45, 51, 5, 10);
  b(P.brass[3], 45, 52, 2, 8);
  b(P.brass[3], 43, 61, 10, 2);
  b(P.brass[0], 47, 63, 2, 2);
  // Sealed brass oculus shutter
  disc(ctx, spireX, 95, 11, 11, P.ink);
  disc(ctx, spireX, 95, 10, 10, P.brass[1]);
  disc(ctx, spireX, 95, 8, 8, P.brass[2]);
  for (let i = 0; i < 6; i++) b(P.brass[0], spireX - 7, 88 + i * 3, 14, 1);
  b(P.brass[3], spireX - 6, 89, 4, 2);
  // Clear lower center doorway recess so tower_door / p2_chute shows cleanly!
  ctx.clearRect(30, h - 26, 36, 26);
}

/**
 * The conservatory's cupola: a ribbed iron-and-glass dome on a glazed drum (144x92).
 * Every pixel is placed on the hemisphere it belongs to, so ribs, hoops, panes and
 * reflections all bend together. Frames 0 to 3 slide the front skylight open.
 */
function paintConservatoryDome(ctx, P, frame) {
  const b = brush(ctx);
  const cx = 72;
  const spring = 72; // where the dome meets its iron collar
  const Rx = 59;
  const Ry = 51;
  const RIBS = 12; // around the visible half
  const bright = P.name === 'surface' ? '#fffdf2' : P.glass[3];
  const [g0, g1, g2, g3] = P.glass;
  const [i0, i1, i2, i3] = P.iron;
  const open = [0, 0.34, 0.68, 1][frame];

  // Drum: arched lights between iron posts, turning away at both ends.
  for (let y = spring - 2; y < 91; y++) {
    for (let x = cx - Rx - 2; x < cx + Rx + 2; x++) {
      const u = (x + 0.5 - cx) / (Rx + 2);
      const bend = Math.round(5 * Math.sqrt(1 - u * u));
      const v = y - bend - (spring - 3); // 0 at the collar
      if (v < 0 || v > 15) continue;
      const a = Math.asin(u) / Math.PI + 0.5;
      const bay = (a * 12) % 1;
      const off = Math.abs(bay - 0.5);
      let c;
      if (off > 0.4) c = off > 0.46 ? i0 : u < 0 ? i3 : i1;
      else if (v < 4 && off > 0.4 - Math.max(0, v - 1) * 0.11) c = i1;
      else if (v > 11) c = v === 12 ? P.stone[3] : v < 15 ? P.stone[2] : P.stone[0];
      else c = v < 6 ? (u < 0.2 ? g3 : g2) : u < -0.3 ? g2 : u > 0.55 ? g0 : g1;
      if (v > 11 && off > 0.44) c = P.stone[1];
      b(c, x, y);
    }
  }

  // The glass itself.
  for (let y = spring - Ry - 4; y < spring + 8; y++) {
    for (let x = cx - Rx; x < cx + Rx; x++) {
      const dx = x + 0.5 - cx;
      // Seen from a little above, so hoops sag towards the viewer: solve for height.
      let t = (spring - y) / Ry;
      let half = 0;
      let theta = 0;
      for (let pass = 0; pass < 5; pass++) {
        half = Rx * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.max(0, t)) ** 2));
        if (Math.abs(dx) >= half) break;
        theta = Math.asin(dx / half);
        t = (spring - y + 7 * Math.cos(theta) * (half / Rx)) / Ry;
      }
      if (t < 0 || t > 1 || Math.abs(dx) >= half) continue;
      const phi = Math.asin(Math.min(1, t));
      // Light from the upper left, a little in front.
      const n = [Math.sin(theta) * Math.cos(phi), Math.sin(phi), Math.cos(theta) * Math.cos(phi)];
      const lit = n[0] * -0.52 + n[1] * 0.62 + n[2] * 0.42;
      const d = (dither(x, y) - 0.5) * 0.14;
      let c = lit + d > 0.8 ? g3 : lit + d > 0.42 ? g2 : lit + d > 0.02 ? g1 : g0;

      // Palms and lemon trees, dim behind the lower panes.
      if (t < 0.3 + 0.1 * Math.sin(theta * 9) && hash(x >> 1, y >> 1, 961) > 0.42) c = lit > 0.35 ? P.leaf[2] : P.leaf[1];

      // Curved reflections: a tall window on the west, its echo on the east.
      const inPane = Math.abs((((theta / Math.PI + 0.5) * RIBS) % 1) - 0.5) < 0.34;
      if (inPane && theta > -0.98 && theta < -0.42 && t > 0.36 && t < 0.86 - Math.abs(theta + 0.7) * 0.4) c = t > 0.52 ? bright : g3;
      if (inPane && theta > 0.8 && theta < 1.1 && t > 0.24 && t < 0.62) c = g2;

      // The front skylight, sliding up under the lantern.
      if (open && Math.abs(theta) < Math.PI / 4 && t > 0.42 && t < 0.42 + 0.42 * open) {
        const edge = 0.42 + 0.42 * open - t;
        c = edge < 0.035 ? P.brass[3] : edge < 0.06 ? P.brass[1]
          : Math.abs(theta) > Math.PI / 4 - 0.05 ? P.brass[2]
            : edge < 0.15 ? P.citrus[2] : (x + y * 2) % 11 < 4 ? P.citrus[3] : '#fff3c4';
      } else {
        // Iron: hoops first, then the meridians, thinning as they climb.
        const pos = (theta / Math.PI + 0.5) * RIBS;
        const gap = Math.abs(pos - Math.round(pos)) * (Math.PI / RIBS) * half * Math.cos(theta);
        const main = Math.round(pos) % 2 === 0;
        const thick = (main ? 1.25 : 0.62) * (0.62 + 0.5 * (half / Rx));
        for (const hoop of [0.4, 0.7, 0.87]) if (Math.abs(t - hoop) * Ry * Math.max(0.5, Math.cos(phi)) < 0.62) c = theta < 0.1 ? i2 : i0;
        if (gap < thick) c = main ? (Math.round(pos) * (Math.PI / RIBS) * half > 0 && pos < Math.round(pos) && theta < 0.4 ? i2 : i0) : i1;
        if (main && gap < 0.55 && theta < 0.55 && t < 0.9) c = i3;
      }
      // Silhouette.
      if (half - Math.abs(dx) < 1.1) c = P.ink;
      b(c, x, y);
    }
  }

  // Iron collar with brass bosses, wrapping round the front.
  for (let x = cx - Rx - 4; x < cx + Rx + 4; x++) {
    const u = (x + 0.5 - cx) / (Rx + 4);
    const y = spring - 3 + Math.round(8 * Math.sqrt(1 - u * u));
    b(P.ink, x, y - 1, 1, 7);
    b(i2, x, y, 1, 1);
    b(u < -0.1 ? i3 : i2, x, y + 1, 1, 1);
    b(i1, x, y + 2, 1, 2);
    b(P.brass[u < 0.2 ? 3 : 2], x, y + 4, 1, 1);
    const pos = (Math.asin(u) / Math.PI + 0.5) * RIBS;
    if (Math.abs(pos - Math.round(pos)) < 0.045) b(P.brass[3], x, y, 1, 3);
  }

  // Lantern crown: a little glazed drum, its own cupola, and the finial.
  b(P.ink, cx - 13, 21, 26, 5);
  b(P.brass[1], cx - 12, 22, 24, 3);
  b(P.brass[3], cx - 12, 22, 16, 1);
  b(P.ink, cx - 10, 12, 20, 10);
  for (let i = 0; i < 6; i++) {
    b(i < 2 ? g3 : i < 4 ? g2 : g1, cx - 9 + i * 3, 13, 3, 8);
    b(i2, cx - 9 + i * 3, 13, 1, 8);
  }
  if (frame) b(P.citrus[3], cx - 6, 15, 11, 5);
  disc(ctx, cx, 13, 12, 6, P.ink);
  disc(ctx, cx, 12, 11, 5, (x, y) => (x + y * 1.4 < -7 ? P.brass[3] : x + y < 2 ? P.brass[2] : P.brass[1]));
  b(P.ink, cx - 13, 12, 26, 3);
  b(P.brass[3], cx - 12, 13, 14, 1);
  b(P.brass[1], cx + 2, 13, 10, 1);
  ctx.clearRect(cx - 14, 15, 1, 6);
  // Finial: a spike through a ball, drawn on the dome's centre line.
  b(P.ink, cx - 2, 0, 4, 8);
  b(P.brass[3], cx - 1, 1, 1, 7);
  b(P.brass[1], cx, 1, 1, 7);
  disc(ctx, cx, 5, 3, 3, P.ink);
  disc(ctx, cx, 5, 2, 2, P.brass[2]);
  b('#fffbe8', cx - 1, 4, 1, 1);
}

// --- Street dressing -------------------------------------------------------------

/** Terracotta pot on a foot: belly shaded round, rolled rim. */
function drawUrn(ctx, x, y, w, h, ramp, ink) {
  const b = brush(ctx, x, y);
  const [d, m, l, hi] = ramp;
  for (let r = 0; r < h; r++) {
    const t = r / (h - 1);
    const half = r < 3 ? w / 2 : r > h - 3 ? w * 0.3 : Math.round(w * (0.36 + 0.12 * Math.sin(t * Math.PI * 0.9)));
    const x0 = Math.round(w / 2 - half);
    const fw = Math.round(half * 2);
    b(ink, x0 - 1, r, fw + 2, 1);
    if (r === h - 1) continue;
    b(m, x0, r, fw, 1);
    b(l, x0, r, Math.round(fw * 0.62), 1);
    b(hi, x0 + 1, r, Math.max(1, Math.round(fw * 0.2)), 1);
    b(d, x0 + fw - 2, r, 2, 1);
  }
  b(ink, 0, 3, w, 1);
  b(hi, 0, 0, w - 3, 1);
}

function paintLemonUrn(ctx, P) {
  drawUrn(ctx, 5, 18, 14, 14, P.roof, P.ink);
  const b = brush(ctx);
  b(P.wood[0], 11, 13, 2, 6);
  foliage(ctx, 2, 2, 20, 16, P, 44);
  for (const [x, y] of [[4, 8], [9, 4], [15, 6], [12, 11], [17, 12], [7, 13]]) {
    b(P.ink, x - 1, y, 5, 3);
    b(P.ink, x, y - 1, 3, 5);
    b(P.citrus[1], x, y, 3, 3);
    b(P.citrus[2], x, y, 2, 2);
    b(P.citrus[3], x, y, 1, 1);
  }
}

function paintOliveUrn(ctx, P) {
  drawUrn(ctx, 5, 22, 14, 14, [P.stone[0], P.stone[1], P.stone[2], P.stone[3]], P.ink);
  const b = brush(ctx);
  // A carved swag round the belly.
  for (const [x, y] of [[7, 28], [9, 29], [11, 30], [13, 29], [15, 28]]) b(P.stone[0], x, y, 2, 1);
  b(P.ink, 10, 13, 4, 10);
  b(P.wood[1], 11, 13, 2, 10);
  b(P.wood[3], 11, 14, 1, 8);
  const leaf = { ...P, leaf: P.olive };
  foliage(ctx, 2, 5, 11, 10, leaf, 61);
  foliage(ctx, 11, 6, 11, 9, leaf, 67);
  foliage(ctx, 6, 1, 13, 10, leaf, 64);
  for (const [x, y] of [[6, 11], [15, 11], [12, 7]]) { b(P.lavender[0], x, y, 2, 2); b(P.lavender[2], x, y, 1, 1); }
}

function paintFlowerPlanter(ctx, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, 0, 11, 24, 12);
  b(s2, 1, 12, 22, 10);
  b(s3, 1, 12, 22, 2);
  b('#fffbe8', 1, 12, 18, 1);
  b(s1, 1, 14, 22, 1);
  b(s1, 17, 15, 6, 7);
  b(s0, 1, 21, 22, 1);
  // Sunk panel.
  b(s1, 4, 16, 12, 4);
  b(s3, 5, 17, 11, 3);
  b(s2, 5, 17, 10, 2);
  foliage(ctx, 1, 2, 22, 11, P, 72);
  const blooms = [P.bloom, P.citrus, P.lavender, [P.vermilion[0], P.vermilion[1], P.vermilion[2], '#ffe6c8']];
  for (const [i, [x, y]] of [[2, 6], [6, 3], [10, 5], [14, 2], [18, 5], [4, 9], [12, 9], [16, 8], [20, 9], [8, 8]].entries()) {
    const [d, m, l, h] = blooms[i % 4];
    b(d, x - 1, y, 4, 2);
    b(m, x, y - 1, 2, 4);
    b(m, x - 1, y, 3, 1);
    b(l, x, y - 1, 2, 2);
    b(h, x, y, 1, 1);
  }
}

function paintStoneBench(ctx, P) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  for (const x of [3, 21]) {
    b(P.ink, x, 7, 7, 10);
    b(s2, x + 1, 8, 5, 8);
    b(s3, x + 1, 8, 2, 7);
    b(s1, x + 5, 8, 1, 8);
    b(s0, x + 1, 15, 5, 1);
  }
  b('#3c2c2c', 10, 9, 11, 5);
  b(P.ink, 0, 2, 30, 8);
  b(s3, 1, 3, 28, 4);
  b('#fffbe8', 1, 3, 26, 1);
  b(s2, 1, 6, 28, 1);
  b(s1, 1, 7, 28, 2);
  b(s0, 1, 8, 28, 1);
  b(s1, 14, 3, 1, 5);
  for (const x of [5, 19, 24]) b(s2, x, 4 + (x % 2), 3, 1);
}

/** Bentwood bistro chair, seen a little from the side. */
function paintCafeChair(ctx, P) {
  const b = brush(ctx);
  const [i0, i1, i2, i3] = P.iron;
  // Curled back.
  b(i0, 3, 1, 10, 1);
  b(i0, 2, 2, 2, 12);
  b(i0, 12, 2, 2, 12);
  b(i2, 4, 2, 8, 1);
  b(i2, 3, 3, 1, 10);
  b(i0, 6, 4, 4, 1);
  b(i0, 5, 5, 1, 4);
  b(i0, 10, 5, 1, 4);
  b(i0, 6, 9, 4, 1);
  b(P.sea[2], 6, 5, 4, 4);
  b(P.sea[3], 6, 5, 2, 2);
  // Cushion.
  b(P.ink, 1, 12, 14, 5);
  b(P.roof[2], 2, 13, 12, 2);
  b(P.roof[3], 2, 13, 9, 1);
  b(P.roof[1], 2, 15, 12, 1);
  for (const x of [2, 12]) { b(P.ink, x, 17, 2, 6); b(i1, x, 17, 1, 5); }
  b(i0, 5, 17, 1, 4);
  b(i0, 10, 17, 1, 4);
  b(i3, 3, 19, 9, 1);
}

/** Café parasol: a shallow cone of eight gores, scalloped, over a slim pole. */
function paintParasol(ctx, P) {
  const b = brush(ctx);
  // Short in the pole, so that it shades its table without hiding it.
  b(P.ink, 22, 16, 4, 15);
  b(P.wood[3], 23, 16, 1, 13);
  b(P.wood[1], 24, 16, 1, 13);
  disc(ctx, 24, 30, 7, 3, P.ink);
  disc(ctx, 24, 29, 6, 2, P.stone[2]);
  b(P.stone[3], 20, 28, 5, 1);
  b(P.wood[1], 23, 26, 2, 4);
  const cream = P.name === 'surface' ? ['#d9c49c', '#f3e4c2', '#fffaf0'] : [P.stone[1], P.stone[2], P.stone[3]];
  for (let y = 3; y < 24; y++) {
    for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - 24;
      // The hem is an ellipse; the cone's edge runs straight up from it to the tip.
      const k = Math.abs(dx) / 23;
      if (k >= 1) continue;
      const crown = 3 + 10 * k;
      const hem = 13 + 6 * Math.sqrt(1 - k * k);
      const a = Math.asin(Math.max(-1, Math.min(1, dx / Math.max(1.5, 23 * Math.min(1, (y - 2) / 11))))) / Math.PI + 0.5;
      const gore = Math.min(7, Math.floor(a * 8));
      const scallop = Math.round(2 * Math.sin(((Math.asin(dx / 23) / Math.PI + 0.5) * 8 % 1) * Math.PI));
      if (y < crown || y > hem + scallop) continue;
      const red = gore % 2 === 0;
      const ramp = red ? [P.roof[1], P.roof[2], P.roof[3]] : cream;
      let c = a < 0.42 ? ramp[y < hem - 5 ? 2 : 1] : a < 0.72 ? ramp[1] : ramp[0];
      if (red && a < 0.42) c = y < 11 ? ramp[2] : ramp[1];
      if (y > hem - 2) c = ramp[a < 0.42 ? 1 : 0];
      if (y < crown + 1 || y > hem + scallop - 1) c = P.ink;
      b(c, x, y);
    }
  }
  b(P.ink, 22, 0, 4, 5);
  b(P.brass[3], 23, 1, 2, 3);
}

/** Iron lantern on a scrolled post. The flame leans and the halo breathes. */
function paintWallLantern(ctx, P, frame) {
  const b = brush(ctx);
  const [i0, , i2] = P.iron;
  const [, , warm, core] = RAMPS.lantern;
  const r = [9, 10, 11, 10][frame];
  disc(ctx, 12, 11, r, r, (x, y) => {
    const k = 1 - Math.hypot(x + 0.5, y + 0.5) / r;
    return k > dither(x + 32, y + 32) * 0.9 ? 'rgba(255,214,120,0.34)' : 'rgba(255,214,120,0.1)';
  });
  // Post and foot.
  b(P.ink, 10, 18, 4, 21);
  b(i2, 11, 18, 1, 20);
  b(i0, 12, 18, 1, 20);
  b(P.ink, 8, 36, 8, 4);
  b(i2, 9, 37, 6, 1);
  b(P.brass[2], 10, 26, 4, 2);
  b(P.brass[3], 10, 26, 2, 1);
  for (const [x, y] of [[8, 20], [7, 21], [7, 22], [8, 23], [15, 20], [16, 21], [16, 22], [15, 23]]) b(i0, x, y);
  // Cage.
  b(P.ink, 10, 2, 4, 2);
  b(P.brass[3], 11, 1, 2, 2);
  b(P.ink, 8, 4, 8, 2);
  b(P.ink, 7, 6, 10, 11);
  b(i2, 8, 5, 7, 1);
  b(warm, 8, 7, 8, 9);
  b(core, 9, 8 + (frame & 1), 5, 7 - (frame & 1));
  b('#ffffff', [11, 11, 12, 11][frame], 9 + (frame >> 1), 2, 4);
  b(i0, 8, 7, 1, 9);
  b(i0, 15, 7, 1, 9);
  b(i0, 12, 7, 1, 1);
  b(P.ink, 8, 16, 8, 2);
  b(P.brass[2], 9, 16, 6, 1);
}

/** Compass medallion set flush in the paving, foreshortened like the ground. */
function paintFloorMedallion(ctx, P) {
  const [s0, s1, s2, s3] = P.sea;
  disc(ctx, 24, 19, 24, 19, P.paving[0]);
  disc(ctx, 24, 19, 23, 18, (x, y) => {
    const dx = (x + 0.5) / 23;
    const dy = (y + 0.5) / 18;
    const r = Math.hypot(dx, dy);
    const a = (Math.atan2(dy, dx) / Math.PI + 1) * 4; // eight points round
    const f = Math.abs(a - Math.round(a));
    const chip = hash((x + 40) >> 1, (y + 40) >> 1, 971);
    if (r > 0.93) return P.stone[3];
    if (r > 0.88) return P.stone[0];
    if (r > 0.74) return Math.floor(a * 3) % 2 ? s1 : P.ochre[2];
    if (r > 0.69) return P.stone[0];
    if (r < 0.13) return P.ochre[3];
    if (r < 0.18) return P.stone[0];
    const cardinal = Math.round(a) % 2 === 0;
    const reach = cardinal ? 0.68 : 0.5;
    if (r < reach && f < (1 - r / reach) * 0.62) return a > Math.round(a) ? P.ochre[cardinal ? 1 : 2] : P.ochre[3];
    return chip > 0.8 ? s3 : chip < 0.22 ? s1 : s2;
  });
  void s0;
}

/** One upright barrel, 14x17: bulged staves, two hoops, a lid seen from above. */
function drawBarrel(ctx, x, y, P) {
  const b = brush(ctx, x, y);
  const [w0, w1, w2, w3] = P.wood;
  for (let r = 2; r < 17; r++) {
    const pinch = r < 4 || r > 14 ? 1 : 0;
    b(P.ink, pinch, r, 14 - pinch * 2, 1);
    if (r === 16) continue;
    for (let i = 1 + pinch; i < 13 - pinch; i++) b(i < 3 ? w2 : i < 6 ? w3 : i < 10 ? w2 : w1, i, r);
    b(w0, 5, r);
    b(w0, 9, r);
  }
  for (const r of [6, 12]) {
    b(P.iron[0], 1, r, 12, 2);
    b(P.iron[2], 1, r, 8, 1);
    b(P.iron[3], 3, r, 2, 1);
  }
  disc(ctx, x + 7, y + 3, 6, 3, P.ink);
  disc(ctx, x + 7, y + 3, 5, 2, w3);
  b(w1, 4, 3, 6, 1);
}

function paintBarrels(ctx, P) {
  drawBarrel(ctx, 9, 1, P);
  drawBarrel(ctx, 1, 14, P);
  drawBarrel(ctx, 17, 15, P);
}

function drawCrate(ctx, x, y, w, h, P) {
  const b = brush(ctx, x, y);
  const [w0, w1, w2, w3] = P.wood;
  b(P.ink, 0, 0, w, h);
  b(w3, 1, 1, w - 2, 4);
  b(P.citrus[3], 1, 1, w - 4, 1);
  b(w1, 1, 5, w - 2, 1);
  b(w2, 1, 6, w - 2, h - 7);
  for (let r = 9; r < h - 1; r += 4) b(w0, 1, r, w - 2, 1);
  b(w3, 1, 6, 2, h - 7);
  b(w1, w - 3, 6, 2, h - 7);
  b(P.iron[0], 2, 7);
  b(P.iron[0], w - 3, 7);
}

/** The morning's catch: silver fish on ice in two open crates, an empty one behind. */
function paintFishCrates(ctx, P) {
  drawCrate(ctx, 10, 0, 17, 14, P);
  for (const x of [1, 18]) {
    drawCrate(ctx, x, 12, 17, 17, P);
    const b = brush(ctx, x, 12);
    b(P.ink, 1, 1, 15, 6);
    b(P.sea[3], 2, 2, 13, 4);
    b('#ffffff', 3, 5, 3, 1);
    b('#ffffff', 10, 2, 3, 1);
    for (const [fx, fy] of [[3, 2], [8, 4], [9, 2]]) {
      b(P.iron[1], fx, fy + 1, 5, 1);
      b(P.iron[3], fx, fy, 5, 1);
      b(P.iron[2], fx + 5, fy, 1, 2);
      b(P.ink, fx + 1, fy, 1, 1);
    }
  }
}

/** Crates, a lobster pot on top, and a coil of hemp at their feet. */
function paintRopeCrates(ctx, P) {
  const b = brush(ctx);
  drawCrate(ctx, 1, 11, 18, 17, P);
  drawCrate(ctx, 18, 9, 17, 16, P);
  // Lobster pot: a net over three hoops.
  b(P.ink, 4, 2, 13, 11);
  b(P.ink, 6, 0, 9, 3);
  b('#2c241f', 5, 3, 11, 8);
  for (let y = 1; y < 11; y++) for (let x = 5; x < 16; x++) if ((x + y) % 3 === 0 && (y > 2 || (x > 6 && x < 14))) b(P.olive[2], x, y);
  for (const x of [5, 10, 15]) b(P.wood[3], x, 2, 1, 10);
  b(P.wood[3], 6, 1, 9, 1);
  b(P.wood[2], 4, 11, 13, 1);
  // Coil.
  const [r0, r1, r2, r3] = P.stucco;
  for (let i = 0; i < 3; i++) {
    disc(ctx, 26, 27 - i * 2, 10, 4, P.ink);
    disc(ctx, 26, 26 - i * 2, 9, 3, (x) => (((x + i) % 3 + 3) % 3 === 0 ? r0 : x < -2 ? r3 : r2));
  }
  disc(ctx, 26, 22, 5, 2, P.ink);
  disc(ctx, 26, 22, 4, 1, P.wood[0]);
  b(P.ink, 33, 27, 5, 3);
  b(r2, 33, 28, 4, 1);
  void r1;
}

// --- Underground Selenostat Machinery & Props --------------------------------

/** SHOWSTOPPER: Hatch #0 Pressurized Glass Manifold WITH AUNT MARGO'S BOTTLE INSIDE! */
function paintHatchZero(ctx, P, frame) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.brass;
  const [d0, d1, d2, d3] = P.basalt;
  // Monumental riveted basalt & brass housing (80x48)
  b(P.ink, 2, 2, 76, 44);
  b(d1, 3, 3, 74, 42);
  b(d2, 3, 3, 74, 6);
  b(b2, 3, 8, 74, 3);
  b(b3, 4, 8, 72, 1);
  b(b1, 3, 41, 74, 4);
  // Twin vertical brass pneumatic feed pipes flanking the glass chamber
  for (const px of [7, 65]) {
    b(P.ink, px, 0, 8, 46);
    b(b1, px + 1, 0, 6, 45);
    b(b2, px + 1, 0, 4, 45);
    b(b3, px + 2, 0, 2, 45);
    for (const cy of [12, 26, 38]) {
      b(P.ink, px - 1, cy, 10, 4);
      b(b3, px, cy + 1, 8, 2);
    }
  }
  // Pressure gauges on left & right shoulders
  for (const gx of [21, 59]) {
    disc(ctx, gx, 16, 5, 5, P.ink);
    disc(ctx, gx, 16, 4, 4, b3);
    disc(ctx, gx, 16, 3, 3, '#fffbe8');
    b(P.vermilion[1], gx, 14, 1, 3);
    b(P.ink, gx - 1, 16, 2, 1);
  }
  // Central Pressurized Plate Glass Chamber (x=28..52, y=8..39)!
  b(P.ink, 27, 7, 26, 34);
  b(b2, 28, 8, 24, 32);
  b(P.ink, 30, 10, 20, 28);
  // Cold optical cyan backlit interior
  b('#0b2836', 31, 11, 18, 26);
  b(P.lunar[0], 32, 12, 16, 24);
  b(frame % 2 ? P.lunar[1] : P.lunar[2], 34, 13, 12, 22);
  // Brass pedestal carrier inside chamber
  b(b1, 33, 33, 14, 4);
  b(b3, 34, 33, 12, 1);
  // AUNT MARGO'S GLEAMING GREEN 1974 MOONSHINE BOTTLE UPRIGHT INSIDE!
  b(P.ink, 38, 13, 4, 6);
  b(P.ink, 36, 18, 8, 16);
  b('#d96b43', 39, 14, 2, 2); // terracotta wax cap!
  b('#2f8f57', 39, 16, 2, 3); // green glass neck
  b('#2f8f57', 37, 19, 6, 14); // emerald bottle body
  b('#6fd68a', 37, 19, 2, 13); // bright green highlight
  b('#c8ffd0', 38, 20, 1, 8);
  b('#1a5c3c', 42, 19, 1, 14);
  b('#fdf4dc', 37, 23, 6, 6); // cream '74 label!
  b('#a84228', 38, 25, 4, 1);
  b('#43302f', 38, 27, 4, 1);
  // Diagonal plate-glass specular reflections & animated condensation glint!
  b('rgba(196,251,255,0.55)', 32, 13, 2, 18);
  b('rgba(255,255,255,0.75)', 33, 14, 1, 9);
  if (frame === 1 || frame === 3) b('#ffffff', 45, 16 + frame * 2, 2, 2);
  // Engraved "#0" brass plaque below chamber
  b(P.ink, 33, 40, 14, 6);
  b(b3, 34, 41, 12, 4);
  micro(ctx, '0', 38, 41, P.ink);
}

/** Pneumatic dispatch tube bank (0-40) mounted against the basalt wall. */
function paintTubeBank(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 40, 38);
  b(P.basalt[1], 1, 1, 38, 36);
  for (let i = 0; i < 6; i++) {
    const tx = 3 + i * 6;
    b(P.ink, tx, 0, 5, 36);
    b(P.brass[1], tx + 1, 0, 3, 35);
    b(P.brass[3], tx + 1, 0, 1, 35);
    if (i === (frame % 6)) b(P.lunar[2], tx + 1, 14, 3, 4);
  }
  b(P.ink, 0, 10, 40, 4);
  b(P.brass[2], 1, 11, 38, 2);
  b(P.ink, 0, 28, 40, 4);
  b(P.brass[2], 1, 29, 38, 2);
}

/** Selenostat Diagnostic Status Board with 3 glowing red/amber lamps & U04 arrow! */
function paintStatusBoard(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 1, 1, 34, 42);
  b(P.brass[1], 2, 2, 32, 40);
  b(P.brass[3], 2, 2, 32, 2);
  b(P.ink, 4, 4, 28, 36);
  b('#090e18', 5, 5, 26, 34);
  // Three glowing vermilion/amber diagnostic interlock lamps!
  const lit = frame === 0;
  for (let i = 0; i < 3; i++) {
    const ly = 8 + i * 7;
    disc(ctx, 10, ly + 2, 3, 3, lit ? P.vermilion[1] : P.vermilion[0]);
    b(lit ? P.vermilion[3] : P.vermilion[1], 9, ly + 1, 2, 2);
    // Label bar beside each lamp (AUX / TEL / BAL)
    b(P.brass[2], 15, ly + 1, 13, 2);
    b(P.lunar[1], 15, ly + 4, 9, 1);
  }
  // Glowing directional arrow pointing toward U04
  b(P.vermilion[2], 8, 30, 14, 3);
  b(P.vermilion[3], 22, 29, 2, 5);
  b(P.vermilion[3], 24, 30, 2, 3);
  b(P.vermilion[3], 26, 31, 1, 1);
  micro(ctx, 'U04', 9, 34, P.lunar[3]);
}

/** Industrial shift Maintenance Desk with green-shaded brass lamp & mug ring. */
function paintMaintenanceDesk(ctx, P) {
  const b = brush(ctx);
  for (const x of [3, 30]) { b(P.ink, x, 14, 4, 13); b(P.basalt[3], x + 1, 14, 2, 12); }
  b(P.ink, 1, 6, 34, 13);
  b(P.wood[1], 2, 7, 32, 11);
  b(P.wood[2], 2, 7, 32, 4);
  b(P.brass[2], 2, 16, 32, 2);
  // Green-shaded brass banker's lamp on left!
  b(P.ink, 5, 1, 9, 9);
  b(P.brass[2], 8, 6, 3, 4);
  b('#2f8f57', 6, 2, 7, 4);
  b('#6fd68a', 7, 2, 5, 2);
  // Open brass logbook & mug ring
  b('#fdf4dc', 16, 8, 8, 6);
  b('#927457', 17, 10, 6, 1);
  disc(ctx, 28, 12, 2, 2, P.wood[0]);
}

/** Towering 12-ft Bronze Resonance Tuning-Fork Baffle (32x56, 4 frames) in U02! */
function paintBaffle(ctx, P, idx, frame) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.brass;
  const vib = (frame + idx) % 2 === 0 ? 1 : -1;
  // Heavy riveted brass rail carriage base
  b(P.ink, 3, 42, 26, 12);
  b(P.basalt[2], 4, 43, 24, 10);
  b(b2, 5, 44, 22, 6);
  b(b3, 6, 44, 20, 2);
  for (const wx of [7, 23]) disc(ctx, wx, 52, 3, 3, P.ink), disc(ctx, wx, 52, 2, 2, b2);
  // Central pedestal stem
  b(P.ink, 12, 32, 8, 12);
  b(b1, 13, 32, 6, 11);
  b(b3, 14, 32, 2, 11);
  // Twin towering 12-ft bronze tuning-fork tines!
  b(P.ink, 5, 29, 22, 6);
  b(b2, 6, 30, 20, 4);
  b(b3, 7, 30, 18, 1);
  for (const tx of [6 + vib, 21 - vib]) {
    b(P.ink, tx - 1, 4, 7, 27);
    b(b1, tx, 5, 5, 25);
    b(b2, tx, 5, 3, 25);
    b(b3, tx + 1, 5, 1, 24);
    b('#fff0c0', tx + 1, 6, 1, 5);
  }
  // Out-of-phase crimson/amber harmonic vibration arcs (visible with sound OFF!)
  const arcCol = frame % 2 === 0 ? P.vermilion[1] : P.vermilion[2];
  b(arcCol, 1, 10, 2, 14);
  b(arcCol, 29, 10, 2, 14);
  b(P.vermilion[3], 2, 13, 1, 8);
  b(P.vermilion[3], 29, 13, 1, 8);
  // Engraved Roman numeral plate (I, II, or III) on carriage!
  const label = ['I', 'II', 'III'][idx];
  b(P.ink, 10, 45, 12, 7);
  b('#090e18', 11, 46, 10, 5);
  micro(ctx, label, 16 - label.length * 2, 46, P.vermilion[3]);
}

/** Massive circular riveted bronze bulkhead wheel door (U03) & bulkhead (U04). */
function paintWheelDoor(ctx, P, wheel) {
  const b = brush(ctx);
  b(P.ink, 1, 1, 36, 36);
  b(P.basalt[2], 2, 2, 34, 34);
  b(P.brass[1], 4, 4, 30, 30);
  b(P.brass[2], 5, 5, 28, 28);
  b(P.brass[0], 6, 6, 26, 26);
  b(P.basalt[1], 7, 7, 24, 24);
  if (wheel) {
    disc(ctx, 19, 19, 11, 11, P.ink);
    disc(ctx, 19, 19, 10, 10, P.brass[2]);
    disc(ctx, 19, 19, 7, 7, P.basalt[0]);
    b(P.brass[3], 18, 9, 2, 20);
    b(P.brass[3], 9, 18, 20, 2);
    disc(ctx, 19, 19, 3, 3, P.brass[3]);
  } else {
    // Heavy bolted U04 double bulkhead with glowing amber lock bar
    b(P.brass[2], 18, 5, 2, 28);
    for (const y of [10, 18, 26]) {
      b(P.ink, 7, y, 24, 4);
      b(P.brass[2], 8, y + 1, 22, 2);
      b(P.brass[3], 8, y + 1, 12, 1);
    }
    b(P.vermilion[2], 16, 17, 6, 4);
  }
}

/** Twin hammered-bronze ceiling/wall acoustic stethoscope horns in U02. */
function paintHornCluster(ctx, P, frame) {
  const b = brush(ctx);
  for (const hx of [12, 34]) {
    b(P.ink, hx - 3, 0, 6, 18);
    b(P.brass[1], hx - 2, 0, 4, 17);
    b(P.brass[3], hx - 1, 0, 2, 16);
    disc(ctx, hx, 22, 10, 7, P.ink);
    disc(ctx, hx, 21, 9, 6, P.brass[2]);
    disc(ctx, hx, 21, 7, 4, P.brass[0]);
    disc(ctx, hx, 21, 5, 3, '#07090f');
    if (frame === 1) disc(ctx, hx, 28, 7, 2, P.lunar[2]);
  }
}

// --- U03 Optical Prism Vault & U04 Counterweight Shaft ------------------------

/** An ellipse outline turned by `rot`, inked and lit from the upper left. */
function tiltRing(ctx, cx, cy, rx, ry, rot, ramp, ink, thick = 2) {
  const dots = [];
  const n = Math.ceil((rx + ry) * 5);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const u = Math.cos(t) * rx;
    const v = Math.sin(t) * ry;
    dots.push([Math.round(cx + u * Math.cos(rot) - v * Math.sin(rot)), Math.round(cy + u * Math.sin(rot) + v * Math.cos(rot))]);
  }
  const b = brush(ctx);
  for (const [x, y] of dots) b(ink, x - 1, y - 1, thick + 2, thick + 2);
  for (const [x, y] of dots) {
    const lit = (cx - x + cy - y) / (rx + ry);
    b(lit > 0.35 ? ramp[3] : lit > -0.3 ? ramp[2] : ramp[1], x, y, thick, thick);
  }
}

/** A faceted quartz mirror: an ellipse turned by `rot`, cut into eight facets. */
function facetedMirror(ctx, cx, cy, rx, ry, rot, shades, ink) {
  const b = brush(ctx);
  const R = Math.ceil(Math.max(rx, ry)) + 1;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const u = (x * Math.cos(rot) + y * Math.sin(rot)) / rx;
      const v = (-x * Math.sin(rot) + y * Math.cos(rot)) / ry;
      const d = Math.hypot(u, v);
      if (d > 1.08) continue;
      const facet = Math.floor(((Math.atan2(v, u) + Math.PI) / (Math.PI * 2)) * 8) % 8;
      const tone = d < 0.42 ? 3 : [2, 1, 3, 2, 1, 0, 1, 0][facet];
      b(d > 0.92 ? ink : shades[tone], cx + x, cy + y);
    }
  }
}

const GLASS_DARK = ['#1a2b3d', '#28425a', '#3d617c', '#6f97ad'];
const GLASS_MOON = ['#1d7a91', '#3ab2c6', '#7fe6ee', '#e4ffff'];
const GLASS_SUN = ['#b88a3e', '#f2c45c', '#ffe9a0', '#fffdf0'];
// How the inner ring and mirror sit at each stop: [squash, turn].
const GIMBAL_POSE = { off: [0.24, 0], aux: [0.55, -Math.PI / 4], lunar: [0.86, 0] };

/** Brass gimbal reflector on a graduated pedestal. */
function paintGimbal(ctx, P, { w, h, r, pose, glass }) {
  const b = brush(ctx);
  const cx = w >> 1;
  const cy = r + 3;
  const foot = h - 6;
  const wide = cx - 2;
  disc(ctx, cx, foot, wide + 1, 6, P.ink);
  disc(ctx, cx, foot, wide, 5, P.brass[1]);
  disc(ctx, cx, foot - 1, wide - 1, 4, P.brass[2]);
  disc(ctx, cx, foot - 1, wide - 3, 3, P.basalt[1]);
  // Degree marks on the graduated base.
  for (let i = -wide + 3; i < wide - 2; i += 4) b(P.brass[3], cx + i, foot + 2, 1, 2);
  b(P.ink, cx - 4, cy + r - 1, 8, foot - cy - r + 2);
  b(P.brass[1], cx - 3, cy + r - 1, 6, foot - cy - r + 1);
  b(P.brass[3], cx - 2, cy + r - 1, 2, foot - cy - r + 1);
  tiltRing(ctx, cx - 1, cy - 1, r, r, 0, P.brass, P.ink);
  disc(ctx, cx, cy, r - 2, r - 2, '#0b1220');
  const [squash, turn] = GIMBAL_POSE[pose];
  tiltRing(ctx, cx - 1, cy - 1, r - 3, Math.max(2, (r - 3) * squash), turn, P.brass, P.ink, 1);
  facetedMirror(ctx, cx, cy, r - 4, Math.max(2, (r - 4) * squash), turn, glass, P.ink);
  // Trunnions and the clamp at the crown.
  for (const x of [cx - r - 2, cx + r - 2]) {
    b(P.ink, x, cy - 3, 5, 6);
    b(P.brass[2], x + 1, cy - 2, 3, 4);
    b(P.brass[3], x + 1, cy - 2, 2, 1);
  }
  b(P.ink, cx - 3, 0, 6, 5);
  b(P.brass[3], cx - 2, 1, 4, 2);
  b(P.brass[1], cx - 2, 3, 4, 1);
  if (glass !== GLASS_DARK) b('#ffffff', cx - 2, cy - 1, 3, 1);
}

/** 1866 photoelectric bank: selenium cells under a glass bell, between two coils. */
function paintAuxRelay(ctx, P, live, frame) {
  const b = brush(ctx);
  b(P.ink, 1, 25, 28, 13);
  b(P.basalt[2], 2, 26, 26, 11);
  b(P.basalt[3], 2, 26, 26, 1);
  b(P.brass[2], 2, 28, 26, 2);
  b(P.brass[3], 2, 28, 16, 1);
  b(P.ink, 5, 31, 14, 6);
  b(P.brass[3], 5, 31, 14, 1);
  micro(ctx, 'AUX', 6, 32, P.brass[3]);
  disc(ctx, 24, 34, 3, 3, P.ink);
  disc(ctx, 24, 34, 2, 2, live ? '#6fd68a' : P.vermilion[0]);
  if (live) b('#e2ffe4', 23, 33, 1, 1);
  for (const x of [1, 23]) {
    b(P.ink, x, 9, 6, 17);
    for (let y = 10; y < 25; y += 2) {
      b(P.brass[3], x + 1, y, 3, 1);
      b(P.brass[2], x + 4, y, 1, 1);
      b(P.brass[0], x + 1, y + 1, 4, 1);
    }
    b(P.ink, x + 1, 6, 4, 3);
    b(live ? P.lunar[3] : P.brass[2], x + 2, 6, 2, 2);
  }
  // The bell.
  disc(ctx, 15, 11, 8, 10, P.ink);
  b(P.ink, 7, 11, 16, 15);
  const air = live ? (frame ? '#1d8ea6' : '#1d7a91') : '#0e1826';
  disc(ctx, 15, 11, 7, 9, air);
  b(air, 8, 11, 14, 14);
  for (const [i, y] of [6, 12, 18].entries()) {
    b(P.brass[1], 9, y + 4, 12, 1);
    for (const x of [10, 14, 18]) {
      b(P.ink, x - 1, y - 1, 4, 5);
      b(live ? ((x + i + frame) % 3 ? P.lunar[2] : P.lunar[3]) : '#4a3a4a', x - 1, y, 3, 4);
      b(live ? '#ffffff' : '#76616e', x - 1, y, 1, 2);
    }
  }
  b('rgba(196,251,255,0.5)', 9, 7, 1, 14);
  b('rgba(255,255,255,0.7)', 10, 4, 2, 3);
  b(P.brass[3], 13, 0, 4, 2);
  if (live && frame) for (const [x, y] of [[6, 7], [23, 7]]) b('#ffffff', x, y - 2, 1, 3);
}

/** Brass plaque on a stanchion, with a pilot lamp for its shaft. */
function paintShaftPlaque(ctx, P, clear) {
  const b = brush(ctx);
  disc(ctx, 10, 23, 7, 3, P.ink);
  disc(ctx, 10, 22, 6, 2, P.brass[1]);
  b(P.ink, 8, 12, 4, 11);
  b(P.brass[2], 9, 12, 2, 10);
  b(P.ink, 0, 1, 20, 13);
  b(P.brass[1], 1, 2, 18, 11);
  b(P.brass[2], 1, 2, 18, 9);
  b(P.brass[3], 1, 2, 18, 1);
  micro(ctx, 'A', 3, 5, P.ink);
  b(P.brass[0], 8, 5, 5, 1);
  b(P.brass[0], 8, 7, 4, 1);
  b(P.brass[0], 8, 9, 5, 1);
  b(P.ink, 14, 4, 4, 5);
  b(clear ? '#6fd68a' : P.vermilion[1], 15, 5, 2, 3);
  b(clear ? '#e2ffe4' : P.vermilion[3], 15, 5, 1, 1);
}

/** Twin-weight diagram on the shaft rail. */
function paintWeightsPlaque(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 26, 15);
  b(P.brass[1], 1, 1, 24, 13);
  b(P.brass[2], 1, 1, 24, 11);
  b(P.brass[3], 1, 1, 24, 1);
  for (const x of [3, 17]) {
    b(P.brass[0], x + 2, 3, 1, 3);
    b(P.ink, x, 6, 6, 5);
    b(P.basalt[3], x + 1, 6, 3, 1);
  }
  for (const y of [5, 7, 9]) b(P.brass[0], 11, y, y === 7 ? 3 : 4, 1);
  for (const [x, y] of [[2, 2], [23, 2], [2, 12], [23, 12]]) b(P.brass[0], x, y, 1, 1);
}

/** The central tri-beam drum. `amber` is the lamp beat, or null when they are dark. */
function paintComparator(ctx, P, amber) {
  const b = brush(ctx);
  const cx = 26;
  disc(ctx, cx, 47, 25, 8, P.ink);
  disc(ctx, cx, 46, 24, 7, P.basalt[2]);
  disc(ctx, cx, 45, 22, 6, P.basalt[1]);
  // Drum wall, shaded round its curve.
  for (let x = -20; x < 20; x++) {
    const sag = Math.round(5 * Math.sqrt(1 - ((x + 0.5) / 20.5) ** 2));
    const t = (x + 0.5) / 20;
    const tone = t < -0.8 ? 1 : t < -0.35 ? 3 : t < 0.3 ? 2 : t < 0.75 ? 1 : 0;
    b(P.brass[tone], cx + x, 24, 1, 18 + sag);
    b(P.ink, cx + x, 42 + sag, 1, 1);
    b(P.brass[0], cx + x, 28 + sag, 1, 1);
  }
  b(P.ink, cx - 21, 24, 1, 18);
  b(P.ink, cx + 20, 24, 1, 18);
  // Optical table with its quartz lens ring.
  disc(ctx, cx, 24, 21, 7, P.ink);
  disc(ctx, cx, 24, 20, 6, P.brass[3]);
  disc(ctx, cx, 24, 18, 5, P.brass[1]);
  disc(ctx, cx, 24, 16, 4, '#0b1a2a');
  for (const [x, y] of [[-12, 0], [11, 0], [-7, -3], [6, -3], [-7, 2], [6, 2]]) b(amber === null ? P.lunar[1] : P.lunar[2], cx + x, 24 + y, 2, 1);
  // Collimator barrels to the east and west; the spire takes the third beam.
  for (const s of [-1, 1]) {
    const x = s < 0 ? 1 : cx + 15;
    b(P.ink, x, 17, 10, 9);
    b(P.brass[2], x + 1, 18, 8, 7);
    b(P.brass[3], x + 1, 19, 8, 1);
    b(P.brass[0], x + 1, 24, 8, 1);
    const lens = s < 0 ? x : x + 7;
    b(P.ink, lens, 15, 3, 13);
    b(P.lunar[2], lens + 1, 17, 1, 9);
    b(P.lunar[3], lens + 1, 18, 1, 3);
  }
  // The quartz spire that splits and compares the beams.
  for (let y = 0; y < 22; y++) {
    const half = Math.min(5, 1 + Math.floor(y / 2.6));
    b(P.ink, cx - half - 1, 2 + y, half * 2 + 2, 1);
    b(P.lunar[1], cx - half, 2 + y, half, 1);
    b(P.lunar[2], cx, 2 + y, Math.ceil(half / 2), 1);
    b(P.lunar[0], cx + Math.ceil(half / 2), 2 + y, half - Math.ceil(half / 2), 1);
    b(P.lunar[3], cx - 1, 2 + y, 1, 1);
  }
  b('#ffffff', cx - 1, 6, 1, 5);
  b(P.ink, cx - 7, 23, 14, 4);
  b(P.brass[3], cx - 6, 24, 12, 1);
  b(P.brass[1], cx - 6, 25, 12, 1);
  // Lamps A, B, C.
  ['A', 'B', 'C'].forEach((ch, i) => {
    const x = cx - 12 + i * 12;
    const y = 34 + (i === 1 ? 2 : 0);
    disc(ctx, x, y, 4, 4, P.ink);
    disc(ctx, x, y, 3, 3, amber === null ? '#33291f' : (amber + i) % 3 ? P.vermilion[2] : '#7a4a1c');
    b(amber === null ? '#5c4a34' : P.vermilion[3], x - 2, y - 2, 2, 1);
    b(P.brass[3], x - 2, y + 4, 5, 6);
    micro(ctx, ch, x - 1, y + 4, P.ink);
  });
}

/** Dr. Vane's third plate: three lenses under a crescent. */
function paintVaneLog3(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 1, 1, 20, 24);
  b(P.brass[1], 2, 2, 18, 22);
  b(P.brass[2], 3, 3, 16, 20);
  b(P.brass[3], 3, 3, 16, 1);
  b(P.brass[3], 3, 3, 1, 20);
  disc(ctx, 11, 8, 4, 4, P.ink);
  disc(ctx, 11, 8, 3, 3, P.lunar[3]);
  disc(ctx, 13, 7, 3, 3, P.brass[2]);
  for (const x of [5, 10, 15]) {
    b(P.ink, x, 13, 3, 3);
    b(P.lunar[2], x + 1, 14, 1, 1);
  }
  for (const [y, w] of [[18, 12], [20, 9]]) b(P.brass[0], 5, y, w, 1);
  for (const [x, y] of [[4, 4], [17, 4], [4, 21], [17, 21]]) b(P.brass[0], x, y, 1, 1);
}

/** Passage P4: a quartz-rimmed hatch, sealed or standing open to the dusk. */
function paintP4Hatch(ctx, P, open, frame) {
  const b = brush(ctx);
  const cx = 20;
  const cy = 22;
  const [d0, d1, d2, d3] = RAMPS.copperDusk;
  disc(ctx, cx, cy, 19, 17, P.ink);
  disc(ctx, cx, cy, 18, 16, (x, y) => (-x - y > 8 ? P.brass[3] : -x - y > -10 ? P.brass[2] : P.brass[1]));
  disc(ctx, cx, cy, 16, 14, P.ink);
  // Quartz rim, cut in wedges.
  disc(ctx, cx, cy, 15, 13, (x, y) => (
    Math.floor(((Math.atan2(y, x) + Math.PI) / Math.PI) * 6) % 2 ? P.lunar[open ? 2 : 1] : P.lunar[open ? 3 : 2]));
  disc(ctx, cx, cy, 12, 10, P.ink);
  if (open) {
    disc(ctx, cx, cy, 11, 9, (x, y) => {
      const v = (9 - y) / 18 + (dither(x + 32, y + 32) - 0.5) * 0.3;
      return v > 0.8 ? d0 : v > 0.55 ? d1 : v > 0.25 ? d2 : d3;
    });
    b('#fff0c0', 14, 17, 1, 1);
    b('#fff0c0', 25, 15, 1, 1);
    // The leaf, swung up against the wall.
    disc(ctx, cx, 5, 13, 4, P.ink);
    disc(ctx, cx, 5, 12, 3, P.brass[1]);
    b(P.brass[3], 11, 3, 14, 1);
    for (const x of [13, 25]) {
      b(P.ink, x - 1, 15, 4, 34);
      b(P.brass[2], x, 15, 2, 33);
      b(P.brass[3], x, 15, 1, 33);
    }
    for (let y = 18; y < 47; y += 5) {
      b(P.ink, 15, y - 1, 10, 4);
      b(P.brass[3], 15, y, 10, 1);
      b(P.brass[1], 15, y + 1, 10, 1);
    }
    for (let i = 0; i < 6; i++) {
      const x = 5 + Math.floor(hash(i, 81) * 24) + (frame ? 2 : 0);
      b('rgba(224,154,107,0.45)', x, 32 + i * 2, 6, 1);
      b('rgba(196,251,255,0.35)', x + 2, 33 + i * 2, 5, 1);
    }
  } else {
    disc(ctx, cx, cy, 11, 9, P.basalt[2]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      for (let r = 4; r < 11; r++) b(P.basalt[0], cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.82);
    }
    b(P.basalt[3], 13, 16, 8, 1);
    tiltRing(ctx, cx - 1, cy - 1, 4, 4, 0, P.brass, P.ink, 1);
    b(P.vermilion[1], cx - 1, cy - 1, 2, 2);
    b(P.ink, 13, 37, 14, 10);
    b(P.brass[2], 14, 38, 12, 8);
    b(P.brass[3], 14, 38, 12, 1);
    micro(ctx, 'P4', 17, 40, P.ink);
  }
}

/** The monumental iris to the Core. `glow` is the lock lamps: null dark, 0 dim, 1 bright. */
function paintIrisDoor(ctx, P, glow) {
  const b = brush(ctx);
  const cx = 42;
  const cy = 27;
  // Flanking pylons.
  for (const x of [0, 70]) {
    b(P.ink, x, 7, 14, 38);
    b(P.basalt[1], x + 1, 8, 12, 37);
    b(P.basalt[2], x + 1, 8, 4, 37);
    b(P.basalt[3], x + 1, 8, 1, 37);
    for (const y of [12, 26, 40]) {
      b(P.brass[2], x + 1, y, 12, 2);
      b(P.brass[3], x + 1, y, 7, 1);
    }
    b(P.lunar[1], x + 6, 17, 2, 6);
    b(P.lunar[1], x + 6, 31, 2, 6);
  }
  // Ring, then eight overlapping petals that spiral into the boss.
  disc(ctx, cx, cy, 30, 18, P.ink);
  disc(ctx, cx, cy, 29, 17, (x, y) => (-x - y > 12 ? P.brass[3] : -x - y > -14 ? P.brass[2] : P.brass[1]));
  disc(ctx, cx, cy, 25, 15, P.ink);
  disc(ctx, cx, cy, 24, 14, (x, y) => {
    const u = (x + 0.5) / 24;
    const v = (y + 0.5) / 14;
    const d = Math.hypot(u, v);
    if (d < 0.2) return P.brass[3];
    if (d < 0.28) return P.ink;
    const turn = (Math.atan2(v, u) / (Math.PI * 2) + 1 + d * 0.3) * 8;
    const f = turn % 1;
    if (f < 0.09 / d ** 0.5) return P.ink;
    return f < 0.3 ? P.brass[3] : f < 0.62 ? P.brass[2] : f < 0.85 ? P.brass[1] : P.brass[0];
  });
  b(P.ink, cx - 2, cy - 1, 4, 2);
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2;
    b(P.brass[0], cx + Math.cos(a) * 27, cy + Math.sin(a) * 16, 2, 1);
  }
  // Lintel with the three master lock lamps: Optical, Acoustic, Hydraulic.
  b(P.ink, 9, 0, 66, 12);
  b(P.basalt[2], 10, 1, 64, 10);
  b(P.brass[3], 10, 1, 64, 1);
  b(P.brass[1], 10, 10, 64, 1);
  ['O', 'A', 'H'].forEach((ch, i) => {
    const x = 20 + i * 21;
    disc(ctx, x, 6, 4, 4, P.ink);
    disc(ctx, x, 6, 3, 3, glow === null ? '#2b1418' : glow ? P.vermilion[1] : P.vermilion[0]);
    b(glow === null ? '#57262a' : glow ? P.vermilion[3] : P.vermilion[1], x - 2, 4, 2, 1);
    micro(ctx, ch, x + 6, 4, P.brass[3]);
  });
  b(P.ink, 34, 36, 16, 9);
  b(P.brass[3], 35, 37, 14, 7);
  micro(ctx, 'U07', 37, 38, P.ink);
}

const DROP_FRAMES = 6;

/** A cast-iron counterweight on its chains, from frame 0 (hung high) to the bottom stops. */
function paintCounterweight(ctx, P, frame) {
  const b = brush(ctx);
  const k = frame / (DROP_FRAMES - 1);
  const top = Math.round(27 + k * 36);
  const w = Math.round(46 - k * 8);
  const h = Math.round(54 - k * 12);
  const x = 28 - (w >> 1);
  // Head-frame beam and sheaves.
  b(P.ink, 0, 1, 56, 8);
  b(P.basalt[2], 1, 2, 54, 6);
  b(P.basalt[3], 1, 2, 54, 1);
  for (let i = 4; i < 54; i += 8) b(P.brass[2], i, 5, 2, 1);
  for (const cx of [16, 40]) {
    disc(ctx, cx, 11, 7, 7, P.ink);
    disc(ctx, cx, 11, 6, 6, P.brass[2]);
    disc(ctx, cx, 11, 4, 4, P.brass[0]);
    disc(ctx, cx, 11, 2, 2, P.brass[3]);
    // Heavy brass links.
    for (let y = 16; y < top + 3; y += 4) {
      const flat = ((y - 16) >> 2) % 2;
      b(P.ink, cx - (flat ? 2 : 3), y, flat ? 4 : 6, 5);
      b(P.brass[flat ? 1 : 2], cx - (flat ? 1 : 2), y, flat ? 2 : 4, 4);
      b(P.brass[3], cx - (flat ? 1 : 2), y, 1, 3);
      if (!flat) b(P.ink, cx - 1, y + 1, 2, 2);
    }
  }
  // Darker the deeper it hangs.
  const [i0, i1, i2, i3] = k > 0.6 ? ['#0a0e16', '#141c2a', '#212d41', '#374962'] : ['#111827', '#243044', '#3a4a64', '#647b9a'];
  b(P.ink, x - 1, top, w + 2, h + 2);
  b(i1, x, top + 1, w, h);
  b(i2, x, top + 1, w - 8, h);
  b(i3, x, top + 1, w, 3);
  b(i3, x, top + 1, 2, h);
  b(i0, x + w - 4, top + 4, 4, h - 3);
  for (let y = top + 13; y < top + h - 2; y += 13) {
    b(P.ink, x, y, w, 1);
    b(i3, x, y + 1, w - 4, 1);
  }
  for (let y = top + 7; y < top + h; y += 13) {
    for (const rx of [x + 4, x + w - 7]) {
      b(i0, rx, y, 3, 3);
      b(i3, rx, y, 2, 1);
    }
  }
  // Foundry plate.
  const py = top + (h >> 1) - 5;
  b(P.ink, 16, py, 24, 11);
  b(P.brass[k > 0.6 ? 1 : 2], 17, py + 1, 22, 9);
  b(P.brass[k > 0.6 ? 2 : 3], 17, py + 1, 22, 1);
  micro(ctx, '1866', 20, py + 3, P.ink);
  if (frame === DROP_FRAMES - 1) {
    // Resting on the stops, in a skirt of settled dust.
    b(P.ink, x - 5, top + h, w + 10, 6);
    b(P.basalt[2], x - 4, top + h + 1, w + 8, 3);
    b(P.vermilion[2], x - 4, top + h + 1, w + 8, 1);
    for (let i = 0; i < 9; i++) b('rgba(111,151,173,0.35)', 2 + i * 6, top + h - 1 - (i % 3) * 2, 5, 2);
  } else if (frame) {
    for (const sx of [x + 5, x + 20, x + w - 8]) b('rgba(196,251,255,0.3)', sx, top - 10, 1, 9);
  }
}

/** Precision balance. The empty Meridian pan rides high until its weight is set. */
function paintTrimPan(ctx, P, placed) {
  const b = brush(ctx);
  b(P.ink, 3, 25, 34, 12);
  b(P.wood[1], 4, 26, 32, 10);
  b(P.wood[2], 4, 26, 32, 1);
  b(P.ink, 6, 28, 28, 8);
  b(P.brass[2], 7, 28, 26, 7);
  b(P.brass[3], 7, 28, 26, 1);
  micro(ctx, '1.00KG', 9, 29, P.ink);
  b(P.ink, 17, 3, 6, 23);
  b(P.brass[1], 18, 4, 4, 21);
  b(P.brass[3], 19, 4, 1, 21);
  const [ly, ry] = placed ? [8, 8] : [5, 11];
  for (let x = 6; x < 35; x++) {
    const y = Math.round(ly + ((ry - ly) * (x - 6)) / 28);
    b(P.ink, x, y - 1, 1, 4);
    b(P.brass[3], x, y, 1, 1);
    b(P.brass[1], x, y + 1, 1, 1);
  }
  disc(ctx, 20, 7, 3, 3, P.ink);
  disc(ctx, 20, 7, 2, 2, P.brass[3]);
  for (const [cx, y0] of [[7, ly], [33, ry]]) {
    const y = y0 + 12;
    for (let i = 1; i < 11; i++) {
      b(P.brass[1], cx - Math.round(i / 2), y0 + 1 + i);
      b(P.brass[1], cx + Math.round(i / 2), y0 + 1 + i);
    }
    disc(ctx, cx, y, 7, 3, P.ink);
    disc(ctx, cx, y, 6, 2, P.brass[2]);
    b(P.brass[3], cx - 5, y - 1, 7, 1);
  }
  // Iron reference weight, always on the far pan.
  b(P.ink, 29, ry + 4, 8, 8);
  b(P.basalt[3], 30, ry + 5, 5, 6);
  b(P.basalt[2], 34, ry + 5, 2, 6);
  if (placed) {
    // The Meridian weight, polished, with its knob.
    b(P.ink, 2, ly + 3, 10, 9);
    b(P.ink, 4, ly, 6, 4);
    b('#fff0c0', 5, ly + 1, 4, 2);
    b(P.brass[3], 3, ly + 4, 8, 7);
    b('#fff6d0', 4, ly + 4, 2, 6);
    b(P.brass[2], 9, ly + 4, 2, 7);
    b('#ffffff', 4, ly + 4, 1, 2);
  } else tiltRing(ctx, 6, ly + 11, 3, 1, 0, P.brass, P.ink, 1);
}

/** Clutch pressure dial: red is engaged (locked), green is free. */
function paintClutchGauge(ctx, P, free, frame) {
  const b = brush(ctx);
  b(P.ink, 11, 24, 8, 14);
  b(P.brass[1], 12, 24, 6, 13);
  b(P.brass[3], 13, 24, 2, 13);
  b(P.ink, 7, 34, 16, 5);
  b(P.brass[2], 8, 35, 14, 3);
  disc(ctx, 15, 14, 14, 14, P.ink);
  disc(ctx, 15, 14, 13, 13, (x, y) => (-x - y > 6 ? P.brass[3] : -x - y > -9 ? P.brass[2] : P.brass[1]));
  disc(ctx, 15, 14, 11, 11, P.ink);
  disc(ctx, 15, 14, 10, 10, (x, y) => {
    const d = Math.hypot(x + 0.5, y + 0.5);
    if (d > 6.5 && y < 3) return x < -2 ? P.vermilion[1] : x > 1 ? '#3fa35f' : P.vermilion[2];
    return '#fdf4dc';
  });
  const a = free ? -0.6 : -Math.PI + 0.55 + (frame ? 0.12 : 0);
  for (let r = -3; r < 9; r += 0.5) b(P.ink, 14.5 + Math.cos(a) * r, 13.5 + Math.sin(a) * r);
  b(P.ink, 14, 13, 2, 2);
  b(P.ink, 10, 18, 10, 4);
  b(free ? '#6fd68a' : P.vermilion[1], 11, 19, 8, 2);
  b(free ? '#e2ffe4' : P.vermilion[3], 11, 19, 3, 1);
  b('rgba(255,255,255,0.8)', 9, 7, 3, 1);
}

/** The Control Gallery console. Its three lamps and the card are drawn over it. */
function paintConsole(ctx, P, alert) {
  const b = brush(ctx);
  // Back panel.
  b(P.ink, 0, 0, 68, 26);
  b(P.basalt[2], 1, 1, 66, 24);
  b(P.brass[3], 1, 1, 66, 1);
  b(P.brass[1], 1, 2, 66, 1);
  b(P.basalt[1], 3, 4, 62, 18);
  ['AUX', 'TEL', 'BAL'].forEach((label, i) => {
    const x = 14 + i * 20;
    b(P.ink, x - 8, 4, 16, 19);
    b(P.basalt[2], x - 7, 5, 14, 17);
    b(P.brass[2], x - 7, 16, 14, 7);
    micro(ctx, label, x - 5, 17, P.ink);
  });
  // Sloping desk.
  b(P.ink, 2, 25, 64, 17);
  b(P.basalt[3], 3, 25, 62, 1);
  b(P.basalt[2], 3, 26, 62, 8);
  b(P.brass[2], 3, 34, 62, 2);
  b(P.brass[3], 3, 34, 40, 1);
  b(P.basalt[1], 3, 36, 62, 5);
  for (const x of [10, 19, 49, 58]) {
    disc(ctx, x, 30, 4, 4, P.ink);
    disc(ctx, x, 30, 3, 3, alert ? P.vermilion[2] : '#fdf4dc');
    b(P.ink, x, 28, 1, 3);
  }
  // Card slot.
  b(P.ink, 25, 26, 18, 7);
  b(P.brass[1], 26, 27, 16, 5);
  b('#05070c', 28, 29, 12, 2);
  for (let x = 8; x < 62; x += 9) b(P.lunar[1], x, 38, 4, 1);
}

function paintInterlockLamp(ctx, P, green, frame) {
  disc(ctx, 6, 6, 6, 6, P.ink);
  disc(ctx, 6, 6, 5, 5, P.brass[2]);
  const [edge, core, hot] = green ? ['#2f8f57', '#6fd68a', '#e2ffe4'] : [P.vermilion[0], frame ? P.vermilion[1] : '#a8302a', P.vermilion[3]];
  disc(ctx, 6, 6, 4, 4, edge);
  disc(ctx, 6, 6, 3, 3, core);
  brush(ctx)(hot, 4, 3, 2, 2);
}

/** Emergency ticker under a glass bell. When it has news the tape runs to the floor. */
function paintPrinter(ctx, P, printing, frame) {
  const b = brush(ctx);
  b(P.ink, 3, 17, 24, 20);
  b(P.basalt[2], 4, 18, 22, 18);
  b(P.basalt[3], 4, 18, 22, 1);
  b(P.brass[2], 4, 20, 22, 2);
  b(P.brass[1], 4, 33, 22, 2);
  b(P.brass[3], 4, 20, 12, 1);
  disc(ctx, 15, 9, 10, 9, P.ink);
  b(P.ink, 5, 9, 20, 10);
  disc(ctx, 15, 9, 9, 8, '#14283a');
  b('#14283a', 6, 9, 18, 9);
  // Type wheel and paper drum.
  disc(ctx, 11, 11, 4, 4, P.brass[1]);
  disc(ctx, 11, 11, 3, 3, P.brass[3]);
  b(P.ink, 11 - (frame % 2), 9 + (frame % 2), 1 + (frame % 2) * 2, 4 - (frame % 2) * 2);
  disc(ctx, 19, 11, 4, 5, P.brass[0]);
  disc(ctx, 19, 11, 3, 4, '#f4e4c1');
  b('rgba(196,251,255,0.6)', 7, 6, 1, 9);
  b('#ffffff', 9, 3, 3, 1);
  b(P.brass[3], 13, 0, 4, 2);
  b(P.ink, 9, 23, 12, 4);
  disc(ctx, 23, 28, 2, 2, printing ? P.vermilion[2] : '#33291f');
  if (!printing) {
    b('#f4e4c1', 11, 24, 8, 3);
    b('#dfc394', 11, 26, 8, 1);
    return;
  }
  b(P.ink, 9, 24, 12, 16);
  b('#fdf4dc', 10, 24, 10, 16);
  b('#dfc394', 18, 24, 2, 16);
  for (let i = 0; i < 6; i++) {
    const y = 24 + ((i * 3 + frame) % 16);
    b(i % 3 ? '#43302f' : P.vermilion[1], 11, y, [6, 4, 7][i % 3], 1);
  }
  // It pools in loops on the deck.
  disc(ctx, 14, 41, 13, 4, P.ink);
  disc(ctx, 14, 41, 12, 3, '#fdf4dc');
  disc(ctx, 14, 41, 7, 2, '#dfc394');
  b('#43302f', 5, 41, 4, 1);
  b('#43302f', 19, 40, 5, 1);
}

/** The big red lever, on a hazard-striped quadrant. */
function paintEmergencyLever(ctx, P, down) {
  const b = brush(ctx);
  b(P.ink, 3, 25, 26, 16);
  b(P.basalt[2], 4, 26, 24, 14);
  b(P.basalt[3], 4, 26, 24, 1);
  for (let x = 0; x < 24; x++) for (let y = 0; y < 4; y++) b((x + y) % 8 < 4 ? P.vermilion[2] : P.ink, 4 + x, 36 + y);
  // Slotted brass quadrant.
  disc(ctx, 16, 27, 10, 8, P.ink);
  disc(ctx, 16, 27, 9, 7, P.brass[2]);
  b(P.brass[3], 10, 22, 8, 1);
  b(P.ink, 14, 20, 4, 14);
  const [r0, r1, r2, r3] = P.vermilion;
  if (down) {
    b(P.ink, 13, 24, 6, 11);
    b(P.basalt[3], 14, 24, 4, 10);
    b(P.ink, 5, 31, 22, 7);
    b(r1, 6, 32, 20, 5);
    b(r2, 6, 32, 20, 1);
    b(r3, 8, 32, 5, 1);
    b(r0, 6, 36, 20, 1);
  } else {
    b(P.ink, 13, 6, 6, 22);
    b(P.basalt[3], 14, 7, 4, 20);
    b('#aebfd2', 14, 7, 1, 20);
    b(P.ink, 5, 0, 22, 9);
    b(r1, 6, 1, 20, 7);
    b(r2, 6, 1, 20, 2);
    b(r3, 8, 1, 6, 1);
    b(r0, 6, 7, 20, 1);
    b(P.brass[3], 14, 8, 4, 2);
    b(P.brass[1], 14, 10, 4, 1);
  }
  disc(ctx, 16, 28, 3, 3, P.ink);
  disc(ctx, 16, 28, 2, 2, P.brass[3]);
}

/** Bronze release wheel for the hatch to U03. */
function paintHatchWheel(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 8, 18, 8, 13);
  b(P.basalt[2], 9, 18, 6, 12);
  b(P.basalt[3], 9, 18, 2, 12);
  b(P.ink, 4, 27, 16, 5);
  b(P.brass[1], 5, 28, 14, 3);
  tiltRing(ctx, 11, 11, 10, 10, 0, P.brass, P.ink);
  for (const [dx, dy] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) {
    for (let r = -8; r <= 8; r++) b(P.brass[r < 0 ? 3 : 2], 11 + dx * r, 11 + dy * r, 2, 2);
  }
  disc(ctx, 12, 12, 4, 4, P.ink);
  disc(ctx, 12, 12, 3, 3, P.lunar[1]);
  b(P.lunar[3], 10, 10, 2, 1);
}

/** Sliding brass bolt on its post, shot or drawn. */
function paintDeadbolt(ctx, P, drawn) {
  const b = brush(ctx);
  b(P.ink, 6, 3, 18, 25);
  b(P.basalt[2], 7, 4, 16, 23);
  b(P.basalt[3], 7, 4, 16, 1);
  b(P.basalt[0], 7, 22, 16, 1);
  for (const [x, y] of [[8, 5], [21, 5], [8, 25], [21, 25]]) b(P.brass[3], x, y, 1, 1);
  const x = drawn ? 6 : 0;
  b(P.ink, x, 9, 22, 9);
  b(P.brass[2], x + 1, 10, 20, 7);
  b(P.brass[3], x + 1, 10, 20, 2);
  b(P.brass[0], x + 1, 16, 20, 1);
  for (const kx of [9, 18]) {
    b(P.ink, kx, 7, 4, 13);
    b(P.basalt[3], kx + 1, 8, 2, 11);
  }
  b(P.ink, x + 13, 16, 5, 7);
  b(P.brass[3], x + 14, 17, 3, 5);
  b(drawn ? '#6fd68a' : P.vermilion[1], 10, 23, 3, 2);
}

/** Pipefitter's door in the west wall, standing open on its stairs once unbolted. */
function paintP3Door(ctx, P, open) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 22, 44);
  b(P.brass[1], 0, 1, 21, 42);
  b(P.brass[3], 0, 1, 21, 1);
  b(P.ink, 0, 3, 19, 40);
  if (open) {
    b('#0b1220', 0, 4, 18, 38);
    for (let i = 0; i < 5; i++) {
      b(P.basalt[2], 4, 38 - i * 5, 14 - i * 2, 3);
      b(P.basalt[3], 4, 38 - i * 5, 14 - i * 2, 1);
    }
    b(P.ink, 0, 3, 4, 40);
    b(P.basalt[3], 0, 4, 3, 38);
  } else {
    b(P.basalt[2], 0, 4, 18, 38);
    b(P.basalt[3], 0, 4, 18, 1);
    b(P.basalt[1], 15, 5, 3, 37);
    for (const y of [15, 30]) {
      b(P.ink, 0, y, 18, 4);
      b(P.brass[2], 0, y + 1, 18, 2);
      for (const x of [2, 8, 14]) b(P.brass[3], x, y + 1, 1, 1);
    }
    b(P.ink, 13, 22, 4, 6);
    b(P.brass[3], 14, 23, 2, 4);
  }
  b(P.ink, 4, 5, 11, 9);
  b(P.brass[2], 5, 6, 9, 7);
  micro(ctx, 'P3', 6, 7, P.ink);
}

/** Service ladder to U05: awash in brine, or dry and hung with kelp. */
function paintU05Ladder(ctx, P, dry, frame) {
  const b = brush(ctx);
  const wet = 24; // where the brine begins
  for (let y = 12; y < 56; y += 6) {
    if (y > wet && !dry) {
      b('rgba(95,196,174,0.28)', 10, y, 16, 2);
      continue;
    }
    const far = dry && y > 42;
    b(P.ink, 9, y - 1, 18, 4);
    b(far ? P.basalt[2] : P.basalt[3], 10, y, 16, 1);
    b(far ? P.basalt[1] : P.brass[1], 10, y + 1, 16, 1);
  }
  for (const x of [6, 26]) {
    b(P.ink, x - 1, 1, 6, dry ? 57 : wet);
    b(P.brass[2], x, 2, 4, dry ? 40 : wet - 2);
    b(P.brass[3], x, 2, 1, dry ? 40 : wet - 2);
    if (dry) b(P.brass[0], x, 42, 4, 15);
    else b('rgba(95,196,174,0.3)', x, wet, 4, 32);
  }
  // Hazard-striped sill at the lip.
  b(P.ink, 5, 0, 26, 5);
  b(P.vermilion[1], 6, 1, 24, 3);
  for (let x = 6; x < 30; x += 6) b(P.vermilion[3], x, 1, 3, 3);
  if (dry) {
    for (const [x, y, n] of [[8, 28, 9], [28, 22, 12], [15, 37, 7], [21, 31, 6]]) {
      for (let i = 0; i < n; i++) b(i % 3 ? '#2f6b4a' : '#58a070', x + ((i >> 1) % 2), y + i, 2, 1);
    }
    return;
  }
  const s = frame ? 1 : 0;
  for (const x of [2, 22]) {
    b('#5fc4ae', x + s, wet - 1, 12 - s * 2, 1);
    b('#2d8a80', x - 1 + s * 2, wet + 1, 12, 1);
    b('#c4fbff', x + 4 + s, wet - 1, 3, 1);
  }
}

// --- Act 2: the changed city ---------------------------------------------------

/** Fill a w x h cell from `colorAt(x, y)` and ink whatever the shape touches. */
function outlined(ctx, w, h, ink, colorAt) {
  const b = brush(ctx);
  const cells = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => colorAt(x, y)));
  const full = (x, y) => Boolean(cells[y]?.[x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cells[y][x]) b(cells[y][x], x, y);
      else if (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1)) b(ink, x, y);
    }
  }
}

/** An inked bar from one point to another, lit along its upper left. */
function strut(ctx, x0, y0, x1, y1, thick, ramp, ink) {
  const b = brush(ctx);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const dots = Array.from({ length: n + 1 }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)]);
  for (const [x, y] of dots) b(ink, x - 1, y - 1, thick + 2, thick + 2);
  for (const [x, y] of dots) b(ramp[1], x, y, thick, thick);
  for (const [x, y] of dots) b(ramp[3], x, y);
}

const KELP = ['#1f4a3c', '#2f6b4a', '#58a070'];
const VERDIGRIS = ['#23453f', '#3b7466', '#6aa88c', '#a8d6b0'];

/** Two municipal sawhorses, roped together, and a sign somebody painted in a hurry. */
function paintBarricade(ctx, P) {
  const b = brush(ctx);
  const red = P.vermilion[1];
  const redDark = P.vermilion[0];
  const white = '#fdf4dc';
  for (const x0 of [2, 46]) {
    // Splayed legs, then two striped boards across them.
    for (const [a, c] of [[x0 + 4, x0], [x0 + 5, x0 + 8], [x0 + 18, x0 + 15], [x0 + 19, x0 + 23]]) strut(ctx, a, 11, c, 36, 2, P.wood, P.ink);
    for (const y of [12, 23]) {
      b(P.ink, x0 - 2, y - 1, 28, 8);
      for (let y1 = 0; y1 < 6; y1++) {
        for (let x = 0; x < 26; x++) {
          const stripe = Math.floor((x + y1) / 5) % 2;
          b(y1 === 5 ? (stripe ? redDark : '#c9a98c') : stripe ? red : white, x0 - 1 + x, y + y1);
        }
      }
      b('#fffdf2', x0 - 1, y, 26, 1);
      for (const x of [x0 + 4, x0 + 19]) { b(P.ink, x, y + 2, 2, 2); b(P.iron[3], x, y + 2, 1, 1); }
    }
  }
  // Rope in yellow and red, tied from rail to rail and sagging between.
  const rope = (x0, x1, y, sag) => {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const ry = y + Math.round(4 * sag * t * (1 - t));
      b(P.ink, x, ry - 1, 1, 4);
      b(Math.floor(x / 3) % 2 ? '#f5c76b' : red, x, ry, 1, 2);
    }
  };
  rope(0, 36, 19, 9);
  rope(36, 71, 19, 9);
  // The sign hangs a pixel out of true, which is how you know it is official.
  strut(ctx, 35, 26, 35, 37, 2, P.wood, P.ink);
  for (let x = 0; x < 33; x++) {
    const y = 9 + Math.floor(x / 17);
    b(P.ink, 20 + x, y - 1, 1, 21);
    if (x === 0 || x === 32) continue;
    b(P.wood[2], 20 + x, y, 1, 19);
    if (x > 1 && x < 31) b(x < 28 ? white : '#dfc394', 20 + x, y + 1, 1, 17);
  }
  micro(ctx, 'BRIDGE', 25, 12, '#43302f');
  micro(ctx, 'CLOSED', 25, 19, red);
  b(red, 25, 26, 17, 1);
  b(red, 45, 25, 1, 3); // a drip that got away
  // A watchman's lamp on the left-hand horse.
  b(P.ink, 5, 2, 7, 10);
  b(P.brass[2], 6, 3, 5, 1);
  b('#f5c76b', 7, 5, 3, 5);
  b('#fff6d0', 8, 6, 1, 3);
  b(P.brass[1], 6, 10, 5, 1);
}

/**
 * The middle of the sun-dial, three feet up on brass rams. The disc matches the lens baked into
 * the mosaic, slid 20 px north, so every column below it is the side of a true cylinder.
 */
function paintPlinth(ctx, P, frame) {
  const b = brush(ctx);
  const cx = 32;
  const top = 36;
  const R = 24;
  const lift = 20;
  const pulse = [0, 1, 2, 1][frame];
  // The torn socket it came out of, and the shade it throws east.
  disc(ctx, cx + 5, top + lift + 3, R + 3, R + 2, P.shadow);
  disc(ctx, cx, top + lift + 1, R + 3, R + 3, P.ink);
  for (let i = 0; i < 26; i++) {
    const a = 0.12 + (i / 25) * (Math.PI - 0.24);
    const x = Math.round(cx + Math.cos(a) * (R + 2.5));
    const y = Math.round(top + lift + 1 + Math.sin(a) * (R + 2.5));
    const chip = hash(i, 611);
    b(P.ink, x - 1, y - 1, 5, 4);
    b(chip > 0.6 ? P.sea[1] : chip > 0.35 ? P.brass[2] : P.stone[2], x, y, 3, 2);
    b(chip > 0.35 ? P.stone[3] : '#fffbe8', x, y, 2, 1);
  }
  // Side wall, one column at a time: brass lip, marble slab, then the rams in the gap.
  const RAMS = [-17, -4, 10];
  for (let dx = -R; dx < R; dx++) {
    const y0 = top + Math.round(Math.sqrt(R * R - (dx + 0.5) ** 2));
    const x = cx + dx;
    const t = (dx + 0.5) / R;
    const shade = t < -0.5 ? 3 : t < 0.15 ? 2 : t < 0.65 ? 1 : 0;
    const ram = RAMS.find((at) => dx >= at && dx < at + 8);
    b(P.ink, x, y0, 1, lift + 2);
    b(P.brass[Math.max(1, shade)], x, y0, 1, 2);
    b(P.stone[shade], x, y0 + 3, 1, 5);
    b(P.stone[Math.min(3, shade + 1)], x, y0 + 3, 1, 1);
    if ((dx + 48) % 9 === 0) b(P.stone[0], x, y0 + 3, 1, 5);
    if (ram === undefined) {
      const glow = pulse > 1 ? P.lunar[2] : P.lunar[1];
      b(P.lunar[0], x, y0 + 10, 1, 9);
      b(dither(x, frame) > 0.45 ? glow : P.lunar[0], x, y0 + 13, 1, 5);
      continue;
    }
    const k = dx - ram; // 0..7 across the ram
    const metal = [P.ink, P.brass[1], P.brass[3], P.brass[3], P.brass[2], P.brass[2], P.brass[1], P.ink][k];
    if (k > 1 && k < 6) b(['#dfe6e2', '#f7fbf4', '#a9b4b8', '#6d7880'][k - 2], x, y0 + 9, 1, 5);
    b(metal, x, y0 + 13, 1, 7);
    if (k > 0 && k < 7) {
      b(P.brass[3], x, y0 + 13, 1, 1);
      b(P.brass[0], x, y0 + 15, 1, 1);
      if (k === 2 || k === 5) b('#fff0c0', x, y0 + 17, 1, 1);
    }
  }
  // The dial itself.
  disc(ctx, cx, top, R + 1, R + 1, P.ink);
  disc(ctx, cx, top, R, R, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const a = Math.atan2(y + 0.5, x + 0.5);
    if (r > 22) return x + y < 4 ? '#fff0c0' : P.brass[3];
    if (r > 21) return P.ink;
    if (r > 16) {
      const hour = (((a + Math.PI) / (Math.PI * 2)) * 24) % 1;
      if (hour < 0.16) return '#fffbe8';
      return Math.floor(((a + Math.PI) / Math.PI) * 12) % 2 ? P.sea[0] : P.brass[2];
    }
    if (r > 15) return P.ink;
    const petal = Math.abs(((((a / Math.PI) * 4) + 8) % 1) - 0.5) * 2;
    if (petal > r / 20) return x + y < 0 ? P.brass[3] : P.brass[1];
    // Light spilling out of the prism.
    return 1.15 - r / 16 + pulse * 0.08 > dither(x + 32, y + 32) ? P.lunar[2] : P.lunar[0];
  });
  // Cracks in the glaze, running out from the mount.
  for (const [x, y, sx, n] of [[8, -9, 1, 9], [-9, 8, -1, 8], [7, 9, 1, 7]]) {
    for (let i = 0; i < n; i++) b(P.ink, cx + x + i * sx, top + y + Math.round((i * (y > 0 ? 0.7 : -0.6)) + (i % 3 === 1 ? 1 : 0)));
  }
  // The brass mount, and the quartz standing in it.
  disc(ctx, cx, top + 5, 11, 5, P.ink);
  disc(ctx, cx, top + 4, 10, 4, P.brass[2]);
  disc(ctx, cx, top + 3, 9, 3, P.brass[0]);
  const lit = [P.lunar[2], P.lunar[3], '#ffffff', P.lunar[3]][frame];
  for (let y = 0; y < 32; y++) {
    const half = y < 10 ? 1 + Math.floor(y * 0.7) : y < 26 ? 8 : 8 - Math.floor((y - 25) / 2);
    const chipped = y < 9 ? 2 : 0; // the east shoulder has broken away
    b(P.ink, cx - half - 1, top - 26 + y, half * 2 + 2 - chipped);
    b(P.lunar[3], cx - half, top - 26 + y, Math.ceil(half * 0.7));
    b(P.lunar[2], cx - half + Math.ceil(half * 0.7), top - 26 + y, Math.ceil(half * 0.7));
    b(P.lunar[1], cx - half + Math.ceil(half * 0.7) * 2, top - 26 + y, Math.max(0, half * 2 - Math.ceil(half * 0.7) * 2 - chipped));
  }
  b('#ffffff', cx - 6, top - 14, 1, 12);
  b('#ffffff', cx - 3, top - 21, 1, 4);
  // One long crack, dark at the edges and lit from inside.
  [[3, -24], [2, -23], [2, -22], [1, -21], [2, -20], [3, -19], [2, -18], [1, -17], [0, -16], [-1, -15], [0, -14], [1, -13], [2, -12], [1, -11],
    [0, -10], [-1, -9], [-2, -8], [-1, -7], [0, -6], [1, -5], [0, -4], [-1, -3], [-2, -2], [-1, -1], [0, 0]].forEach(([x, y]) => {
    b(P.ink, cx + x, top + y, 2, 1);
    b(lit, cx + x + 2, top + y);
  });
  for (const [x, y, s] of [[3, -12, 1], [4, -13, 1], [5, -13, 1], [6, -14, 1], [-3, -8, 1], [-4, -7, 1], [-5, -7, 1], [-6, -6, 1]]) b(P.ink, cx + x, top + y, s, 1);
  // Claws hold what is left.
  for (const x of [-9, -2, 6]) {
    b(P.ink, cx + x - 1, top - 1, 5, 8);
    b(P.brass[3], cx + x, top, 2, 6);
    b(P.brass[1], cx + x + 2, top, 1, 6);
  }

  // P4: a riveted hood on the west face, with its hatch folded back against the paving.
  b(P.ink, 5, 45, 20, 23);
  disc(ctx, 15, 46, 10, 7, P.ink);
  disc(ctx, 15, 46, 9, 6, P.brass[2]);
  b(P.brass[2], 6, 46, 18, 21);
  b(P.brass[3], 6, 45, 2, 22);
  b(P.brass[1], 21, 46, 3, 21);
  b(P.brass[3], 9, 41, 9, 1);
  disc(ctx, 15, 51, 7, 6, P.ink);
  b(P.ink, 8, 51, 14, 16);
  disc(ctx, 15, 52, 6, 5, '#0b1220');
  b('#0b1220', 9, 52, 12, 15);
  // Rungs going down into the vault's own light.
  for (let y = 0; y < 6; y++) for (let x = 9; x < 21; x++) if (dither(x, y + frame) < (y + 1 + pulse) / 8) b(y > 3 ? P.lunar[2] : P.lunar[1], x, 61 + y);
  for (const y of [55, 59, 63]) { b(P.brass[1], 11, y + 1, 8, 1); b(P.brass[3], 11, y, 8, 1); }
  for (const [x, y] of [[7, 47], [7, 53], [7, 59], [7, 65], [22, 47], [22, 53], [22, 59], [22, 65], [11, 42], [18, 42]]) { b(P.brass[0], x, y + 1); b('#fff0c0', x, y); }
  b(P.ink, 0, 47, 6, 22);
  b(P.brass[1], 1, 48, 4, 19);
  b(P.brass[3], 1, 48, 1, 19);
  b(P.brass[0], 4, 50, 1, 15);
  b(P.lunar[2], 2, 56, 2, 3); // its porthole
  for (const y of [49, 65]) b(P.ink, 5, y, 3, 2);
}

/** The belfry's middle arch, cranked wide: folded iron, and the collimator for beam B. */
function paintTowerShutter(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 36, 33);
  b(P.stone[3], 1, 1, 34, 3);
  b(P.stone[1], 1, 3, 34, 1);
  b('#0d1020', 2, 5, 32, 26);
  for (let y = 0; y < 26; y++) for (let x = 8; x < 28; x++) if (dither(x, y) < (y - 8) / 34) b('#2a2348', x, 5 + y);
  // Slats rolled up under the lintel.
  for (let y = 0; y < 3; y++) { b(P.iron[1 + (y % 2)], 3, 5 + y * 2, 30, 1); b(P.iron[0], 3, 6 + y * 2, 30, 1); }
  b(P.iron[3], 3, 5, 30, 1);
  // Two heavy leaves folded back.
  for (const x of [2, 28]) {
    b(P.ink, x, 5, 6, 26);
    b(P.iron[1], x + 1, 6, 4, 24);
    b(P.iron[3], x + 1, 6, 1, 24);
    for (const y of [9, 17, 25]) { b(P.iron[0], x + 1, y + 1, 4, 2); b(P.iron[2], x + 1, y, 4, 1); b(P.vermilion[2], x + 3, y); }
  }
  // Yoke and mirror.
  b(P.ink, 15, 26, 6, 6);
  b(P.brass[2], 16, 27, 4, 4);
  b(P.ink, 11, 29, 14, 3);
  b(P.brass[3], 12, 30, 12, 1);
  disc(ctx, 18, 19, 10, 10, P.ink);
  tiltRing(ctx, 17, 18, 8, 8, 0, P.brass, P.ink);
  disc(ctx, 18, 19, 7, 7, P.ink);
  facetedMirror(ctx, 18, 19, 7, 6, -0.7, GLASS_MOON, P.ink);
  for (const x of [8, 26]) { b(P.ink, x - 1, 17, 4, 5); b(P.brass[3], x, 18, 2, 3); }
  // Dusk slides across the glass, and catches once a round.
  for (let i = -4; i < 5; i++) b('#e4ffff', 15 + frame * 2 - Math.round(i / 2), 19 + i, 1, 1);
  if (frame === 2) {
    b(P.lunar[3], 14, 14, 9, 1);
    b(P.lunar[3], 18, 10, 1, 9);
    b('#ffffff', 16, 14, 5, 1);
    b('#ffffff', 18, 12, 1, 5);
  } else b('#ffffff', 15, 14, 2, 2);
}

/** P6, the tidal intake of 1866: a riveted bronze ring with its gate a hand open. */
function paintSluiceArch(ctx, P, frame) {
  const b = brush(ctx);
  const cx = 24;
  const cy = 24;
  const bronze = ['#4a2c1c', '#8a5528', '#c98a3e', '#f2c873'];
  // Tunnel, gate and the light behind it.
  b('#070a12', 11, 12, 26, 28);
  disc(ctx, cx, cy, 14, 14, '#070a12');
  for (let y = 26; y < 40; y++) for (let x = 11; x < 37; x++) if (dither(x, y + frame) < (y - 27) / 15) b(y > 35 ? P.lunar[2] : P.lunar[0], x, y);
  for (let x = 12; x < 36; x += 4) {
    const crown = Math.round(cy - Math.sqrt(Math.max(0, 196 - (x + 1.5 - cx) ** 2)));
    b(P.ink, x - 1, crown, 4, 34 - crown);
    b(bronze[1], x, crown, 2, 33 - crown);
    b(bronze[2], x, crown, 1, 33 - crown);
    b(bronze[3], x, 32, 1, 2); // the teeth
  }
  for (const y of [19, 27]) { b(P.ink, 11, y - 1, 26, 4); b(bronze[1], 11, y, 26, 2); b(bronze[3], 11, y, 26, 1); }
  // The ring: wedges, each with its rivet.
  disc(ctx, cx, cy, 22, 22, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    if (y >= 0 || r < 13.5) return null;
    if (r > 20.8 || r < 14.4) return P.ink;
    const a = (Math.atan2(y + 0.5, x + 0.5) + Math.PI) / Math.PI;
    const u = (a * 9) % 1;
    if (u < 0.07) return P.ink;
    if (r > 19.4) return bronze[3];
    if (r < 15.6) return bronze[0];
    if (Math.abs(u - 0.5) < 0.12 && Math.abs(r - 17.4) < 1.1) return y + x < -2 ? '#fff0c0' : bronze[3];
    return x < -3 ? bronze[2] : x < 9 ? bronze[1] : bronze[0];
  });
  for (const x of [2, 37]) {
    b(P.ink, x, cy, 9, 17);
    b(bronze[x < 9 ? 2 : 1], x + 1, cy, 7, 15);
    b(bronze[3], x + 1, cy, 1, 15);
    b(bronze[0], x + 6, cy, 2, 15);
    for (const y of [cy + 1, cy + 8]) { b(P.ink, x + 1, y + 5, 7, 1); b(bronze[0], x + 3, y + 2, 3, 2); b('#fff0c0', x + 3, y + 1, 2, 2); }
  }
  // Verdigris where the sea used to stand, barnacles, and weed off the crown.
  for (const [x, y, n] of [[5, 20, 7], [9, 12, 5], [39, 25, 9], [42, 19, 6], [3, 31, 5], [33, 7, 4]]) {
    b(VERDIGRIS[1], x, y, 2, n);
    b(VERDIGRIS[2], x, y, 1, n - 2);
  }
  for (const [x, y] of [[3, 37], [6, 36], [39, 37], [43, 35], [42, 38], [4, 33]]) { b('#e8dcc8', x, y, 2, 2); b(P.ink, x + 1, y + 1); }
  for (const [x, y, n] of [[12, 9, 9], [34, 10, 11], [38, 14, 7]]) for (let i = 0; i < n; i++) b(KELP[i % 3 ? 1 : 2], x + ((i >> 1) % 2), y + i, 2, 1);
  // Keystone plate.
  b(P.ink, 16, 0, 16, 11);
  b(bronze[2], 17, 1, 14, 9);
  b(bronze[3], 17, 1, 14, 1);
  micro(ctx, 'P6', 20, 3, '#2a1710');
  for (const x of [18, 29]) b(bronze[0], x, 8);
  // Drips, and the trickle out over the sill.
  b(P.lunar[1], 11, 40, 26, 2);
  b(P.lunar[3], 13 + frame * 5, 40, 5, 1);
  for (const [x, at] of [[15, 0], [23, 2], [31, 1]]) b(P.lunar[3], x, 33 + ((frame + at) % 4) * 2, 1, 2);
}

/**
 * A fishing skiff the tide has left behind, stern down and heeled right over. The boat is drawn
 * upright in its own frame (u along the keel, v down) and then laid over by `heel`.
 */
function paintAgroundSkiff(ctx, P, { hull, trim, heel, flip = false, sail = null, seed = 1 }) {
  const w = 68;
  const h = 66;
  const b = brush(ctx);
  const cos = Math.cos(heel);
  const sin = Math.sin(heel);
  const [cx, cy] = [34, 41];
  const at = (x) => (flip ? w - 1 - x : x);
  // A wet hollow scoured in the silt round it.
  disc(ctx, at(32), 54, 31, 9, P.silt[1]);
  disc(ctx, at(30), 55, 25, 6, '#2e2f26');
  disc(ctx, at(29), 56, 20, 4, P.sea[1]);
  for (const [x, y, n] of [[14, 55, 9], [30, 58, 12], [22, 53, 6], [44, 56, 5]]) b(P.sea[3], flip ? w - x - n : x, y, n, 1);
  const colorAt = (px, py) => {
    const dx = at(px) - cx;
    const dy = py - cy;
    const u = dx * cos - dy * sin;
    const v = dx * sin + dy * cos;
    // Mast, with the sail furled along it.
    if (v < -2 && v > -31 && Math.abs(u - 3) < 1.2) return u < 3 ? P.wood[3] : P.wood[1];
    if (sail && v < -8 && v > -27 && u > 3 && u < 7 + Math.sin(v * 0.9)) return Math.floor(v) % 6 === 0 ? P.wood[0] : u < 5 ? sail[1] : sail[0];
    const t = u / 24;
    if (Math.abs(t) > 1) return null;
    const body = t > 0 ? 1 - t ** 2.4 : 1 - Math.abs(t) ** 7 * 0.55;
    const sheer = -3 * t * t;
    const rim = 6 * body;
    const inner = (v - sheer) / rim;
    if (inner < -1) return null;
    if (inner < 1) {
      // Looking down into her: gunwale, ribs, thwarts and bilge water.
      if (Math.abs(inner) > 0.74) return inner < 0 ? hull[3] : trim[1];
      if (Math.abs(u + 9) < 2 || Math.abs(u - 9) < 2) return inner < 0 ? P.wood[3] : P.wood[2];
      if (inner > 0.3 && u < 2) return P.sea[0];
      return Math.round(u + 48) % 6 === 0 ? P.wood[2] : P.wood[0];
    }
    const deep = v - sheer - rim;
    const draft = 9 * body + 1;
    if (deep > draft) return deep < draft + 2 && t < 0.8 ? P.wood[0] : null; // keel
    if (deep < 2) return trim[0];
    if (deep > draft - 3) return Math.round(u * 1.7 + v) % 5 === 0 ? '#e8dcc8' : KELP[0]; // weed and barnacles below the waterline
    return Math.floor(deep) % 3 === 2 ? hull[0] : deep < 5 ? hull[2] : hull[1];
  };
  outlined(ctx, w, h, P.ink, colorAt);
  // Silt banked over the quarter she is lying on.
  for (let x = 0; x < 30; x++) {
    const y = 57 - Math.round(6 * Math.sin((x / 30) * Math.PI) + hash(x >> 1, seed, 621) * 1.6);
    b(x % 7 < 2 ? '#3d3b2a' : '#4b4834', at(6 + x), y, 1, 61 - y);
    b(x % 5 < 2 ? '#c9b98a' : P.silt[3], at(6 + x), y, 1, 1);
  }
  // Oars folded beside her, and kelp over the side.
  strut(ctx, at(24), 61, at(54), 57, 1, P.wood, P.ink);
  b(P.ink, at(56) - 3, 54, 7, 4);
  b(P.wood[3], at(56) - 2, 55, 5, 2);
  for (const [x, y, n] of [[24, 40, 11], [27, 41, 7], [41, 32, 12]]) {
    for (let i = 0; i < n; i++) b(KELP[(i >> 1) % 2 ? 1 : 2], at(x + ((i >> 1) % 2)), y + i, 2, 1);
  }
}

/** Three years under the bay have turned it green. The clasps still shut. */
function paintTackleBox(ctx, P) {
  const b = brush(ctx);
  const [v0, v1, v2, v3] = VERDIGRIS;
  disc(ctx, 12, 16, 12, 4, P.silt[1]);
  disc(ctx, 12, 16, 10, 3, '#2e2f26');
  b(P.sea[3], 3, 17, 4, 1);
  b(P.ink, 8, 0, 9, 4);
  b(P.brass[3], 9, 1, 7, 1);
  b('#2e2f26', 10, 2, 5, 2);
  b(P.ink, 2, 3, 21, 14);
  b(v2, 3, 4, 19, 4);
  b(v3, 3, 4, 19, 1);
  b(P.ink, 3, 8, 19, 1);
  b(v1, 3, 9, 19, 7);
  b(v0, 3, 14, 19, 2);
  for (const x of [3, 20]) { b(P.brass[2], x, 4, 2, 12); b(P.brass[3], x, 4, 1, 12); }
  for (const x of [7, 15]) { b(P.ink, x - 1, 6, 5, 6); b(P.brass[3], x, 7, 3, 4); b('#fff6d0', x, 7, 2, 1); b(P.brass[0], x + 1, 9); }
  for (const [x, y] of [[5, 11], [12, 12], [18, 11]]) b('#e8dcc8', x, y, 1, 1);
  // His old float, still tied on.
  b(P.iron[3], 22, 13, 2, 1);
  disc(ctx, 25, 15, 3, 3, P.ink);
  b('#fdf4dc', 23, 15, 4, 2);
  b(P.vermilion[1], 23, 13, 4, 2);
  b(KELP[1], 2, 13, 2, 4);
  b(KELP[2], 1, 15, 2, 2);
}

/** The Records Annex's blueprint cabinet, in the doorway where the gate was. */
function paintArchiveCabinet(ctx, P, open) {
  const b = brush(ctx);
  b(P.ink, 1, 1, 38, 38);
  b(P.stone[2], 2, 2, 36, 36);
  b(P.stone[3], 2, 2, 36, 3);
  b(P.ink, 4, 5, 32, 34);
  const [s0, s1, s2, s3] = ['#2b3540', '#4c5b68', '#768794', '#b4c2c8'];
  b(s2, 5, 6, 30, 32);
  b(s3, 5, 6, 30, 1);
  b(s3, 5, 6, 1, 32);
  b(s1, 33, 7, 2, 31);
  // Maker's plate.
  b(P.ink, 11, 7, 18, 7);
  b(P.brass[3], 12, 8, 16, 5);
  micro(ctx, '1866', 13, 8, '#43302f');
  if (open) {
    b(P.ink, 6, 15, 28, 22);
    b('#12101c', 7, 16, 26, 20);
    for (const y of [22, 29, 35]) b(s1, 7, y, 26, 1);
    // Rolled drawings, and the gap where three things were.
    for (const [x, y] of [[9, 18], [13, 18], [11, 25], [15, 25], [24, 25], [9, 31], [20, 31], [24, 31]]) {
      b(P.ink, x - 1, y - 1, 5, 5);
      b('#3a6ea8', x, y, 3, 4);
      b('#cfe4f4', x, y, 1, 4);
    }
    for (const x of [1, 33]) { b(P.ink, x, 14, 6, 25); b(s2, x + 1, 15, 4, 23); b(s3, x + 1, 15, 1, 23); b(P.brass[3], x + 2, 25, 2, 3); }
    return;
  }
  // Three combination dials: a knurled ring, a white face and a pointer each.
  [[10, 0], [20, 2], [30, 1]].forEach(([x, turn]) => {
    disc(ctx, x, 21, 5, 5, P.ink);
    disc(ctx, x, 21, 4, 4, (dx, dy) => (Math.hypot(dx + 0.5, dy + 0.5) > 3 ? ((dx + dy) & 1 ? P.brass[1] : P.brass[3]) : '#fdf4dc'));
    const [px, py] = [[0, -2], [1, -1], [-2, 0]][turn];
    b(P.vermilion[1], x + Math.min(0, px), 21 + Math.min(0, py), Math.max(1, Math.abs(px)), Math.max(1, Math.abs(py)));
    b(P.ink, x - 1, 20, 2, 2);
    b(P.vermilion[1], x, 15, 1, 1); // index mark
  });
  // Drawers below, with a bar handle, and rivets all round.
  b(P.ink, 7, 28, 26, 1);
  b(s1, 7, 29, 26, 8);
  b(s2, 7, 29, 26, 2);
  b(P.ink, 13, 31, 14, 4);
  b(P.brass[3], 14, 32, 12, 1);
  b(P.brass[1], 14, 33, 12, 1);
  for (const [x, y] of [[7, 8], [32, 8], [7, 13], [32, 13], [7, 26], [15, 26], [24, 26], [32, 26], [8, 35], [31, 35]]) { b(s0, x, y + 1); b('#f2f7f4', x, y); }
}

const AWNING_ROLL = [0.72, 0.46, 0.2, 0];

/** The plaza canopy on its way back to the roller. Its last frame is the bare bar, neatly rolled. */
function paintAwningRoll(ctx, P, frame) {
  const b = brush(ctx);
  const reach = Math.round(36 * AWNING_ROLL[frame]);
  const roll = 7 + frame;
  const stripe = (x) => (((x >> 3) & 1) === 0 ? [P.roof[1], P.roof[2], P.roof[3]] : ['#dfc394', '#fbf0d2', '#fffdf2']);
  for (const x of [0, 140]) { b(P.ink, x, 0, 4, 46); b(P.iron[2], x + 1, 1, 2, 44); b(P.iron[3], x + 1, 1, 1, 44); }
  b(P.ink, 2, 1, 140, roll + 2 + reach + 5);
  for (let x = 3; x < 141; x++) {
    const [dark, mid, light] = stripe(x);
    if (reach) {
      b(mid, x, roll + 2, 1, reach);
      b(dark, x, roll + 1 + reach, 1, 1);
    }
    b((x & 7) > 0 && (x & 7) < 7 ? mid : P.ink, x, roll + 3 + reach, 1, 3);
    b(dark, x, 2, 1, roll);
    b(mid, x, 2, 1, roll - 2);
    b(light, x, 3, 1, 2);
  }
  // Tapes tie it, and brass caps the bar.
  if (!reach) for (const x of [34, 70, 106]) { b(P.ink, x, 1, 5, roll + 4); b(P.brass[2], x + 1, 2, 3, roll + 1); b(P.brass[3], x + 1, 2, 1, roll + 1); }
  for (const x of [0, 139]) {
    b(P.ink, x, 0, 5, roll + 4);
    b(P.brass[2], x + 1, 1, 3, roll + 2);
    b(P.brass[3], x + 1, 1, 1, roll + 2);
  }
}

const CRANK_FRAMES = 8;

/** Cast post, toothed wheel and a long handle. Frame 0 is at rest; the rest are one turn. */
function paintAwningCrank(ctx, P, frame) {
  const b = brush(ctx);
  const a = (frame / CRANK_FRAMES) * Math.PI * 2 - 0.6;
  b(P.ink, 7, 28, 16, 5);
  b(P.iron[1], 8, 29, 14, 3);
  b(P.iron[3], 8, 29, 14, 1);
  b(P.ink, 10, 13, 10, 17);
  b(P.brass[1], 11, 14, 8, 15);
  b(P.brass[2], 11, 14, 5, 15);
  b(P.brass[3], 12, 14, 2, 15);
  for (let i = 0; i < 10; i++) {
    const t = a + (i / 10) * Math.PI * 2;
    b(P.ink, 14 + Math.round(Math.cos(t) * 8), 11 + Math.round(Math.sin(t) * 8), 3, 3);
    b(P.brass[2], 14 + Math.round(Math.cos(t) * 7), 11 + Math.round(Math.sin(t) * 7), 2, 2);
  }
  disc(ctx, 15, 12, 7, 7, P.ink);
  disc(ctx, 15, 12, 6, 6, (x, y) => (x + y < -3 ? P.brass[3] : x + y < 4 ? P.brass[2] : P.brass[1]));
  const hx = 14 + Math.round(Math.cos(a) * 10);
  const hy = 11 + Math.round(Math.sin(a) * 9);
  strut(ctx, 14, 11, hx, hy, 2, P.iron, P.ink);
  b(P.ink, hx - 1, hy - 2, 5, 7);
  b(P.wood[2], hx, hy - 1, 3, 5);
  b(P.wood[3], hx, hy - 1, 1, 5);
  disc(ctx, 15, 12, 2, 2, P.brass[0]);
  b(GLINT, 14, 11);
}

// Swing in pixels at the lip of the bell. Frame 0 hangs still, then five each way.
const BELL_SWING = [0, 1, 2, 3, 4, 5, -1, -2, -3, -4, -5];

/** The pier bell on its gallows. `fitted` hangs the clapper, which lags behind the swing. */
function paintSwingBell(ctx, P, fitted, frame) {
  const b = brush(ctx);
  const swing = BELL_SWING[frame];
  b(P.ink, 3, 2, 5, 31);
  b(P.wood[2], 4, 3, 3, 29);
  b(P.wood[3], 4, 3, 1, 29);
  b(P.ink, 3, 2, 21, 5);
  b(P.wood[3], 4, 3, 19, 1);
  b(P.wood[2], 4, 4, 19, 2);
  strut(ctx, 8, 13, 13, 7, 1, P.wood, P.ink);
  b(P.ink, 14, 6, 4, 3);
  b(P.iron[3], 15, 6, 2, 2);
  if (fitted) {
    const x = 15 - Math.round(swing * 0.4);
    b(P.ink, x - 1, 20, 4, 6);
    b(P.brass[1], x, 20, 2, 4);
    b(P.brass[3], x, 23, 2, 2);
  } else b('#0d0b10', 13, 20, 6, 2);
  const half = [2, 3, 4, 4, 4, 5, 5, 5, 5, 5, 6, 7, 7];
  half.forEach((n, i) => {
    const x = 16 + Math.round((swing * i) / 12);
    const y = 8 + i;
    b(P.ink, x - n - 1, y, n * 2 + 2, 1);
    b(P.brass[1], x - n, y, n * 2, 1);
    b(P.brass[2], x - n, y, Math.ceil(n * 1.3), 1);
    b(P.brass[3], x - n + 1, y, i === 11 ? n * 2 - 2 : 2, 1);
  });
  b(P.ink, 16 + swing - 8, 21, 16, 1);
  b(P.ink, 15, 7, 3, 1);
}

const CAPSTAN_FRAMES = 8;

/** Harbor-blue over cast bronze. The bar and the whelps on the drum go round together. */
function paintTurningCapstan(ctx, P, frame) {
  const b = brush(ctx);
  const cx = 20;
  const a = (frame / CAPSTAN_FRAMES) * Math.PI * 2;
  disc(ctx, cx, 29, 13, 5, P.ink);
  disc(ctx, cx, 28, 12, 4, P.iron[1]);
  disc(ctx, cx, 27, 10, 3, P.iron[2]);
  for (const x of [-10, -4, 3, 9]) b(P.iron[3], cx + x, 30 - (Math.abs(x) > 8 ? 1 : 0));
  const bar = (front) => {
    if (Math.sin(a) >= 0 !== front) return;
    const x = cx - 1 + Math.round(Math.cos(a) * 16);
    const y = 9 + Math.round(Math.sin(a) * 6);
    strut(ctx, cx - 1, 9, x, y, 2, P.brass, P.ink);
    b(P.ink, x - 1, y - 1, 4, 4);
    b(P.vermilion[1], x, y, 2, 2);
  };
  bar(false);
  b(P.ink, cx - 7, 11, 14, 17);
  b(P.sea[1], cx - 6, 12, 12, 15);
  b(P.sea[2], cx - 6, 12, 5, 15);
  for (let i = 0; i < 6; i++) {
    const t = a + (i / 6) * Math.PI * 2;
    if (Math.sin(t) < 0.15) continue;
    const x = cx + Math.round(Math.cos(t) * 5);
    b(P.sea[0], x, 12, 1, 15);
    b(P.sea[3], x - 1, 13, 1, 12);
    if (i === 1) { b(P.brass[2], x - 2, 16, 3, 6); b(P.brass[3], x - 2, 17, 1, 3); } // where the paint has gone
  }
  disc(ctx, cx, 11, 10, 5, P.ink);
  disc(ctx, cx, 10, 9, 4, P.brass[2]);
  disc(ctx, cx, 9, 7, 3, P.brass[3]);
  disc(ctx, cx, 9, 2, 1, P.brass[0]);
  bar(true);
}

// --- Item Icons (16x16) ------------------------------------------------------
const ICON_KEY = {
  k: '#261e24', w: '#e6ece6', m: '#9aa4a8', d: '#5a636c', r: '#d94130', R: '#8e2a22', q: '#f6a08a',
  y: '#f6dc8a', Y: '#d0a04a', b: '#8a6430', n: '#a86a4a', c: '#d98a55', C: '#a85a34',
  g: '#6f9954', G: '#3f6338', s: '#4ea8a8', S: '#286f82', p: '#fdf4dc', P: '#dfc394',
};
const SHEARS = [
  '................', '..........kkk...', '.........kwwwk..', '........kwwmdk..',
  '.......kwwmdk...', '......kwnmdkkk..', '.....kwwmdkwwk..', '.....kwmdkwwmk..',
  '....kkkYkwnmk...', '...kqrkkkmmk....', '..kqrRkkkkk.....', '.kqrRkkqrRk.....',
  '.krrkkqrRk......', '.krrkkrrk.......', '..kRRRRk........', '...kkkk.........',
];
const KEY = [
  '................', '..kkkkk.........', '.kyyyYYk........', 'kyYkkkYYk.......',
  'kyk...kYk.......', 'kyk...kYk.......', 'kYYkkkYYk.......', '.kYYYYYyyk......',
  '..kkkkkYyyk.....', '......kkYyyk....', '........kYyykk..', '.........kYyybk.',
  '........kykYyyk.', '.........kbkYYbk', '..........kbkbk.', '...........k.k..',
];
const ICON_ANISE_CRUMBS = [
  '....kkkkkkk.....', '...kbbbbbbbk....', '....kbbnbbk.....', '...kkssssskk....',
  '..kswpppppwsk...', '..kswpyyYpwsk...', '..kswpyyYpwsk...', '..kswpYYypwsk...',
  '..kswpYyyYwsk...', '..kswpYYypwsk...', '..kswpyYYpwsk...', '..kswpYyyYwsk...',
  '..kswppYYpwsk...', '...ksssssssk....', '....kkkkkkk.....', '................',
];
const ICON_LEAD_SINKER = [
  '......kkkk......', '.....kYkkYk.....', '.....kY..Yk.....', '......kkkk......',
  '.....kmwwmk.....', '....kmwwmmmk....', '...kmwwmmmmmk...', '...kmwmmmmddk...',
  '..kmwwmmmmdddk..', '..kmwmmmmmdddk..', '..kmwmmmmmdddk..', '..kmmmmmmddddk..',
  '...kmmmmddddk...', '....kddddddk....', '.....kkkkkk.....', '................',
];
const ICON_MERIDIAN_WEIGHT = [
  '.....kkkkkk.....', '....kkyyyykk....', '.....kkYYkk.....', '...kkkkkkkkkk...',
  '..kkyyyyyyYYkk..', '..kyywwwwwwYYk..', '..kyyYYmmdYYbk..', '..kyyYYYYYYYbk..',
  '..kyyYYbbYYYbk..', '..kyyYYYYYYYbk..', '..kyyYYYYYYbbk..', '..kyyYYYYYYbbk..',
  '..kYYYYYYYYbbk..', '...kbbbbbbbbk...', '....kkkkkkkk....', '................',
];
const ICON_BAKERY_KEY = [
  '................', '..kkkkk.........', '.kwwwmmk........', 'kwmkkkmmk.......',
  'kwk...kmk.......', 'kwk...kmk.......', 'kmmkkkmmk.......', '.kmmmmmYYk......',
  '..kkkkkmmwk.....', '......kkmdwk....', '........kmdwkk..', '.........kmdwdk.',
  '........kwkmddk.', '.........kdkmddk', '..........kdkdk.', '...........k.k..',
];
const ICON_OIL_CAN = [
  '.............kk.', '............kyk.', '...........kyYk.', '..........kyYk..',
  '.........kyYk...', '........kyYk....', '....kkkkyYk.....', '...kccccYkk.....',
  '..kccyccccCk....', '..kcyyccccCk....', '..kcyccccCCk....', '..kccccccCCk....',
  '..kccCCCCCCCk...', '..kCCCCCCCCCk...', '...kkkkkkkkk....', '................',
];
const ICON_POSTCARD = [
  '................', '................', '.kkkkkkkkkkkkkk.', 'kppppppppppppppk',
  'kpSSSSpppppprrpk', 'kpSssSpppppprrpk', 'kpSggSpppppkkkkk', 'kpppppppkppppppk',
  'kppkkkppkppkkkpk', 'kpppppppkppppppk', 'kppkkkkpkppkkkpk', 'kpppppppkppppppk',
  'kPPPPPPPPPPPPPPk', '.kkkkkkkkkkkkkk.', '................', '................',
];
const ICON_FELT_MAT = [
  '................', '................', '.....kkkkkkkkk..', '...kkggggggggkk.',
  '..kggggggggggggk', '.kggGGGGGGGGgggk', '.kgGGGGGGGGGGggk', 'kggGGGGGGGGGGggk',
  'kggggggggggggggk', 'kddddddddddddddk', 'kddkkkkkkkkkkddk', '.kddddddddddddk.',
  '..kkkkkkkkkkkk..', '................', '................', '................',
];
const ICON_COPPER_COIL = [
  '....kkkkkkkk....', '...kddddddddk...', '...kmmkkkkmmk...', '....kcccccck....',
  '...kcCCCCCCck...', '...kccyccycck...', '...kcCCCCCCck...', '...kccyccycck...',
  '...kcCCCCCCck...', '...kccyccycck...', '...kcCCCCCCck...', '...kmmkkkkmmk...',
  '...kddddddddk...', '....kkkkkkkk....', '................', '................',
];
const ICON_ENVELOPE = [
  '................', '................', '.kkkkkkkkkkkkkk.', 'kyyyyyyyyyyyyyyk',
  'kykppppppppppkyk', 'kypkppppppppkpyk', 'kyppkppppppkppyk', 'kypppkrrrkpppyk.',
  'kyppppkrkpppppyk', 'kypppkpppkppppyk', 'kyppkpppppkpppyk', 'kyppppppppppPPyk',
  'kbbbbbbbbbbbbbbk', '.kkkkkkkkkkkkkk.', '................', '................',
];
const ICON_GEAR_TOOTH = [
  '................', '.....kkkkkk.....', '....kyyyyyyk....', '....kyyYYyyk....',
  '...kyyyYYYyyk...', '...kyyYYYYYbk...', '..kyyYYYYYYbbk..', '..kyyYYYYYYbbk..',
  '.kkyyYYkkYYbbkk.', '.kyyYYk..kYYbbk.', '.kYYYYk..kYbbbk.', '.kbbbbk..kbbbbk.',
  '..kkkk....kkkk..', '................', '................', '................',
];
const ICON_TELEMETRY_CARD = [
  '................', '..kkkkkkkkkkkk..', '.kyyyyyyyyyyyYk.', '.kyykkYYkkYYyYk.',
  '.kyyYYYYkkYYyYk.', '.kyykkYYkkYYyYk.', '.kyyYYYYYYYYYbk.', '.kyykkYYkkYYbbk.',
  '.kyykkYYYYkkbbk.', '.kyyYYYYkkYYbbk.', '.kyykkYYYYYYbbk.', '.kyyYYYYkkYYbbk.',
  '.kYbbbbbbbbbbbk.', '..kkkkkkkkkkkk..', '................', '................',
];

// Act 2's six items.
const K = '#261e24';

/** Mint brass, upright, with a wide bow and a red records ribbon: unlike the two older keys. */
function iconArchiveKey(ctx) {
  const b = brush(ctx);
  b(K, 6, 7, 4, 9);
  b('#d0a04a', 7, 7, 2, 8);
  b('#fffbe8', 7, 8, 1, 6);
  b(K, 9, 9, 4, 6);
  b('#f6dc8a', 9, 10, 3, 1);
  b('#d0a04a', 9, 11, 2, 1);
  b('#f6dc8a', 9, 13, 3, 1);
  disc(ctx, 8, 4, 6, 4, K);
  disc(ctx, 8, 4, 5, 3, (x, y) => (x + y < -1 ? '#f6dc8a' : '#d0a04a'));
  disc(ctx, 8, 4, 3, 1, K);
  b('#fffbe8', 5, 1, 4, 1);
  // Ribbon through the bow, both ends hanging.
  b(K, 1, 6, 5, 9);
  b('#d94130', 2, 6, 3, 8);
  b('#f6a08a', 2, 6, 1, 5);
  b(K, 3, 12, 1, 2);
}

/** Three folds of the town, and three stars at the top of it. */
function iconPhotoMap(ctx) {
  const b = brush(ctx);
  for (const [x, dy, face, dim] of [[1, 1, '#fdf4dc', '#dfc394'], [5, 2, '#dfc394', '#c4a474'], [10, 1, '#fdf4dc', '#dfc394']]) {
    b(K, x - 1, 1 + dy, 7, 13);
    b(face, x, 2 + dy, 5, 11);
    b(dim, x, 12 + dy, 5, 1);
  }
  b('#4ea8a8', 10, 9, 5, 5);
  b('#9bd9d2', 11, 10, 3, 1);
  b('#6f9954', 1, 9, 4, 4);
  b('#6f9954', 5, 11, 4, 3);
  for (const [x, y] of [[2, 11], [4, 10], [6, 9], [7, 7], [9, 6]]) b('#d94130', x, y);
  b('#d94130', 11, 5, 3, 1);
  b('#d94130', 12, 4, 1, 3);
  for (const x of [2, 5, 8]) { b('#a86a4a', x, 4, 2, 2); b('#f0ae26', x, 4, 1, 1); }
  b(K, 5, 3, 1, 12);
  b(K, 9, 3, 1, 12);
}

/** A parchment roll with the sun on it and a ribboned seal. */
function iconSunlightCovenant(ctx) {
  const b = brush(ctx);
  b(K, 2, 2, 12, 11);
  b('#fdf4dc', 3, 3, 10, 9);
  b('#dfc394', 11, 3, 2, 9);
  for (const y of [0, 11]) {
    b(K, 0, y, 16, 4);
    b('#f4e4c1', 1, y + 1, 14, 2);
    b('#c4a474', 1, y + 2, 14, 1);
    b('#8a6430', 1, y + 1, 1, 2);
    b('#8a6430', 14, y + 1, 1, 2);
  }
  b('#f0ae26', 6, 5, 4, 4);
  b('#fff7b8', 7, 6, 2, 2);
  for (const [x, y] of [[7, 4], [8, 9], [5, 7], [10, 6], [5, 4], [10, 4], [5, 9]]) b('#d98a2c', x, y);
  b('#927457', 4, 10, 4, 1);
  b(K, 10, 8, 6, 6);
  b('#d94130', 11, 9, 4, 4);
  b('#f6a08a', 11, 9, 2, 1);
  b('#8e2a22', 13, 11, 2, 2);
  b('#d94130', 11, 13, 1, 3);
  b('#8e2a22', 14, 13, 1, 3);
}

/** The stamp itself, and the green seal it has just left behind. */
function iconSafetyExemption(ctx) {
  const b = brush(ctx);
  b(K, 0, 9, 16, 7);
  b('#fdf4dc', 1, 10, 14, 5);
  b('#dfc394', 1, 14, 14, 1);
  b('#927457', 2, 11, 4, 1);
  b('#927457', 2, 13, 3, 1);
  b('#3f6338', 8, 11, 6, 3);
  b('#6f9954', 9, 11, 4, 1);
  b('#fdf4dc', 10, 12, 2, 1);
  b(K, 4, 0, 6, 5);
  b('#a86a4a', 5, 1, 4, 3);
  b('#e0a878', 5, 1, 2, 2);
  b(K, 5, 4, 4, 4);
  b('#8a6430', 6, 4, 2, 3);
  b(K, 2, 6, 10, 4);
  b('#d0a04a', 3, 7, 8, 1);
  b('#8a6430', 3, 8, 8, 1);
  b('#f6dc8a', 3, 7, 4, 1);
}

/** A stack of three neat rounds, with a fourth leaning on it. */
function iconCorkPads(ctx) {
  const b = brush(ctx);
  // Each pad is a band of edge; only the top one shows its face.
  b(K, 0, 5, 11, 10);
  for (const y of [6, 9, 12]) {
    b('#b07c48', 1, y, 9, 2);
    b('#d2a068', 1, y, 6, 1);
    b('#8a5938', 8, y, 2, 2);
    b('#8a5938', 2 + (y % 4), y + 1, 1, 1);
  }
  disc(ctx, 5, 5, 6, 3, K);
  disc(ctx, 5, 5, 5, 2, '#d2a068');
  b('#f0cc98', 2, 3, 5, 1);
  b('#8a5938', 4, 5);
  b('#8a5938', 7, 4);
  disc(ctx, 11, 10, 5, 6, K);
  disc(ctx, 11, 10, 4, 5, '#d2a068');
  b('#f0cc98', 9, 6, 3, 1);
  b('#f0cc98', 8, 7, 1, 5);
  b('#b07c48', 13, 9, 2, 4);
  for (const [x, y] of [[10, 9], [12, 7], [11, 12], [13, 11], [9, 13]]) b('#8a5938', x, y);
}

/** Bronze eye, thick rod and a heavy ball. */
function iconBellClapper(ctx) {
  const b = brush(ctx);
  b(K, 0, 0, 6, 6);
  b('#d98a55', 1, 1, 4, 4);
  b('#f6dc8a', 1, 1, 3, 1);
  b(K, 2, 2, 2, 2);
  for (let i = 0; i < 6; i++) b(K, 3 + i, 3 + i, 4, 4);
  for (let i = 0; i < 6; i++) { b('#a86a34', 4 + i, 4 + i, 2, 2); b('#f6dc8a', 4 + i, 4 + i); }
  disc(ctx, 11, 11, 5, 5, K);
  disc(ctx, 11, 11, 4, 4, (x, y) => (x + y < -3 ? '#f6dc8a' : x + y < 2 ? '#d08a44' : '#8a5530'));
  b('#fffbe8', 9, 9, 2, 1);
}

function iconStopper(ctx) {
  const b = brush(ctx);
  b('#261e24', 3, 3, 10, 4);
  b('#261e24', 4, 7, 8, 5);
  b('#261e24', 5, 12, 6, 2);
  b('#5d5768', 4, 4, 8, 2);
  b('#a39daa', 4, 4, 5, 1);
  b('#4d4856', 5, 7, 6, 5);
  b('#8d8794', 5, 7, 1, 4);
  b('#6d6775', 6, 7, 1, 5);
  b('#38323f', 9, 7, 2, 5);
  b('#4d4856', 6, 12, 4, 1);
  b('#261e24', 6, 0, 4, 3);
  b('#e8c568', 7, 1, 2, 1);
}

function iconCan(ctx, P, full) {
  const cell = createSurface(24, 17);
  paintCan(cell.ctx, P, full);
  ctx.drawImage(cell.canvas, 3, 0, 13, 17, 0, 0, 13, 16);
  const b = brush(ctx);
  const tin = ['#4b5563', '#b4bfc2', '#eef3ec'];
  b('#261e24', 11, 6, 4, 5);
  b(tin[1], 12, 7, 2, 3);
  b('#261e24', 12, 2, 4, 5);
  b(tin[1], 13, 3, 2, 3);
  b(tin[2], 13, 3, 1, 1);
  if (full) {
    b('#9bd9d2', 15, 7, 1, 2);
    b('#4ea8a8', 14, 11, 1, 2);
    b('#fffbe8', 6, 4, 2, 1);
  }
}

function iconBottle(ctx) {
  const b = brush(ctx);
  b('#261e24', 6, 0, 4, 6);
  b('#261e24', 4, 5, 8, 11);
  b('#261e24', 5, 4, 6, 2);
  b('#d96b43', 7, 1, 2, 2);
  b('#2f8f57', 7, 3, 2, 3);
  b('#2f8f57', 5, 6, 6, 9);
  b('#6fd68a', 5, 6, 1, 8);
  b('#c8ffd0', 7, 3, 1, 2);
  b('#1a5c3c', 10, 6, 1, 9);
  b('#fdf4dc', 5, 8, 6, 5);
  b('#927457', 6, 9, 4, 1);
  b('#a84228', 6, 11, 4, 1);
}

// --- HUD icons, 14x14 ---------------------------------------------------------
const HUD_KEY = {
  k: '#120d20', b: '#9f6c40', B: '#6b4229', l: '#d9a56a', y: '#f2d48a', Y: '#c8964a',
  c: '#fdf4dc', C: '#cdb488', r: '#d94130', t: '#4ea8a8', T: '#286f82', w: '#fffbe8',
};
const HUD_ICONS = {
  hud_bag: [
    '....kkkkkk....', '...kllllllk...', '..klk....kbk..', '..kbk....kBk..',
    '.kkkkkkkkkkkk.', 'klllllllllbbBk', 'klbbbbbbbbbbBk', 'kBBBBkyykBBBBk',
    'klbbbkYYkbbbBk', 'klbbbbkkbbbbBk', 'klbbbbbbbbbbBk', 'klbbbbbbbbbBBk',
    '.kBBBBBBBBBBk.', '..kkkkkkkkkk..',
  ],
  hud_notebook: [
    '..kkkkkkkkkk..', '.kTttttttttyk.', '.kTtttttttttk.', 'kykTcccccccck.',
    '.kTtcCCCCCctk.', 'kykTcccccccck.', '.kTtcCCCCcctk.', '.kTttttttttrk.',
    'kykTttttttkrk.', '.kTttttttttrk.', '.kTttttttttkk.', '.kkkkkkkkkkck.',
    '.kccccccccccck', '..kkkkkkkkkkk.',
  ],
  hud_help: [
    '....kkkkkk....', '..kkyyyyyykk..', '.kyyYYYYYYyYk.', '.kyYkkkkYYYYk.',
    'kyYkwwwwkYYYYk', 'kyYkkkkwwkYYYk', 'kyYYYkwwkYYYYk', 'kyYYkwwkYYYYYk',
    'kyYYkkkkYYYYbk', 'kyYYkwwkYYYYbk', '.kYYkkkkYYYbk.', '.kYYYYYYYYbbk.',
    '..kkbbbbbbkk..', '....kkkkkk....',
  ],
  hud_sound: [
    '..............', '......kk......', '.....kwk..k...', '....kwwk.kyk..',
    'kkkkwwwk..kyk.', 'kccwwwwkkk.kyk', 'kccwwwwkyyk.kk', 'kccwwwwkyyk.kk',
    'kCCwwwwkkk.kyk', 'kkkkCwwk..kyk.', '....kCwk.kyk..', '.....kCk..k...',
    '......kk......', '..............',
  ],
  hud_mute: [
    '..............', '......kk......', '.....kwk......', '....kwwk.kk.kk',
    'kkkkwwwkkrkkrk', 'kccwwwwk.krrk.', 'kccwwwwk.krrk.', 'kccwwwwk.krrk.',
    'kCCwwwwkkrkkrk', 'kkkkCwwk.kk.kk', '....kCwk......', '.....kCk......',
    '......kk......', '..............',
  ],
};

// --- 17 NPCs + 6 Walkers + 3 Cats (4 facings x 4 frames each) ----------------
const SKIN_LIGHT = ['#c4825e', '#ebaf88', '#fde0bc'];
const SKIN_TAN = ['#a46543', '#d49065', '#f2bd94'];
const SKIN_SUNBURN = ['#b8584a', '#e88272', '#ffb09e'];

/**
 * Modular 16x24 SNES character painter with 4 directional facings (right mirrors left)
 * and 4 frames (0 stand, 1 stepA, 2 stepB, 3 bespoke idle gesture!).
 */
function paintHumanoid(ctx, cfg, dir, frame) {
  const flip = dir === 'right';
  const facing = flip ? 'left' : dir;
  const k = '#261e24';
  const [sk0, sk1, sk2] = cfg.skin ?? SKIN_LIGHT;
  const [h0, h1, h2] = cfg.hair;
  const [t0, t1, t2] = cfg.top;
  const [a0, a1] = cfg.accent ?? [t2, t1];
  const [p0, p1] = cfg.pants ?? ['#3d3848', '#5c556a'];
  const shoe = cfg.shoe ?? '#4a2f22';
  const child = Boolean(cfg.child);
  const yOff = (child ? 2 : 0) + (frame === 1 || frame === 2 ? 1 : 0);
  const idle = frame === 3;
  const lean = cfg.lean && facing === 'left' ? -1 : 0;

  const px = (color, x, y, w = 1, h = 1) => {
    ctx.fillStyle = color;
    const rx = flip ? 16 - x - w : x;
    ctx.fillRect(Math.round(rx), Math.round(y), Math.round(w), Math.round(h));
  };

  // Legs & shoes (y = 19..23)
  if (facing === 'left') {
    const spread = frame === 1 ? 2 : frame === 2 ? -1 : 0;
    px(k, 5 - spread, 19, 6 + Math.abs(spread), 4);
    px(p0, 6 - spread, 19, 4, 3);
    px(p1, 6, 19, 3, 3);
    px(k, 4 - spread, 21, 5, 3);
    px(shoe, 5 - spread, 22, 3, 2);
    if (frame === 1 || frame === 2) {
      px(k, 8 + spread, 21, 4, 3);
      px(shoe, 9 + spread, 22, 2, 2);
    }
  } else {
    const lY = frame === 1 ? -1 : 0;
    const rY = frame === 2 ? -1 : 0;
    if (cfg.skirt) {
      px(k, 3, 18, 10, 5);
      px(p0, 4, 18, 8, 4);
      px(p1, 5, 18, 5, 3);
    } else {
      px(k, 4, 19 + lY, 4, 4);
      px(p0, 5, 19 + lY, 2, 3);
      px(k, 8, 19 + rY, 4, 4);
      px(p1, 9, 19 + rY, 2, 3);
    }
    px(k, 4, 21 + lY, 4, 3);
    px(shoe, 5, 22 + lY, 2, 1);
    px(k, 8, 21 + rY, 4, 3);
    px(shoe, 9, 22 + rY, 2, 1);
  }

  // Torso & outfit (y = 11..19)
  const ty = 11 + yOff;
  if (facing === 'left') {
    px(k, 4 + lean, ty, 8, 9);
    px(t0, 5 + lean, ty + 1, 6, 7);
    px(t1, 5 + lean, ty + 1, 4, 7);
    px(t2, 6 + lean, ty + 1, 2, 5);
    if (cfg.apron) { px(a0, 5 + lean, ty + 3, 4, 5); px(a1, 5 + lean, ty + 3, 2, 5); }
    if (cfg.stripes) {
      for (let sy = ty + 2; sy < ty + 8; sy += 2) px(a0, 5 + lean, sy, 6, 1);
    }
    // Arm
    const armY = idle ? ty + 1 : ty + 3;
    px(k, 4 + lean, armY, 4, 5);
    px(t2, 5 + lean, armY + 1, 2, 3);
    px(sk1, 5 + lean, armY + 3, 2, 1);
  } else {
    px(k, 2, ty, 12, 9);
    px(t0, 3, ty + 1, 10, 7);
    px(t1, 3, ty + 1, 8, 7);
    px(t2, 4, ty + 1, 4, 6);
    if (cfg.apron && facing === 'down') {
      px(a0, 5, ty + 2, 6, 6);
      px(a1, 6, ty + 2, 4, 5);
    }
    if (cfg.stripes) {
      for (let sy = ty + 2; sy < ty + 8; sy += 2) px(a0, 3, sy, 10, 1);
    }
    if (cfg.bowtie && facing === 'down') {
      px('#d94130', 6, ty + 1, 4, 2);
      px('#fffbe8', 7, ty + 2, 2, 4);
    }
    // Arms & hands
    const lArm = idle ? -1 : 0;
    px(k, 2, ty + 2 + lArm, 2, 5);
    px(sk1, 2, ty + 6 + lArm, 2, 1);
    px(k, 12, ty + 2, 2, 5);
    px(sk1, 12, ty + 6, 2, 1);
  }

  // Head & Face (y = 2..12)
  const hy = 2 + yOff + (idle && cfg.nod ? 1 : 0);
  px(k, 3 + lean, hy + 1, 10, 10);
  px(k, 4 + lean, hy, 8, 11);
  if (facing === 'up') {
    px(h0, 4 + lean, hy + 1, 8, 9);
    px(h1, 5 + lean, hy + 1, 6, 7);
    px(h2, 6 + lean, hy + 2, 3, 4);
  } else if (facing === 'left') {
    px(sk1, 4 + lean, hy + 4, 5, 6);
    px(sk2, 4 + lean, hy + 5, 3, 4);
    px(sk0, 7 + lean, hy + 8, 2, 2);
    // Hair back & top
    px(h0, 4 + lean, hy + 1, 8, 4);
    px(h1, 8 + lean, hy + 2, 4, 7);
    px(h2, 6 + lean, hy + 1, 4, 2);
    // Eye
    px(cfg.asleep ? sk0 : k, 5 + lean, hy + 6, 1, cfg.asleep ? 1 : 2);
    if (cfg.mustache) px(h0, 3 + lean, hy + 8, 4, 2);
    if (cfg.glasses) px('#e8c568', 4 + lean, hy + 6, 3, 2);
  } else {
    // Facing down
    px(sk1, 4, hy + 4, 8, 6);
    px(sk2, 5, hy + 4, 5, 4);
    px(sk0, 4, hy + 9, 8, 1);
    // Hair fringe
    px(h0, 4, hy + 1, 8, 4);
    px(h1, 5, hy + 1, 6, 3);
    px(h2, 6, hy + 1, 3, 2);
    // Eyes
    if (cfg.asleep) {
      px(k, 5, hy + 7, 2, 1);
      px(k, 9, hy + 7, 2, 1);
    } else {
      if (cfg.wideAwake) for (const x of [4, 9]) { px('#fffdf2', x, hy + 6, 3, 2); px(h1, x, hy + 5, 3, 1); }
      px(k, 5, hy + 6, 1, 2);
      px(k, 10, hy + 6, 1, 2);
    }
    if (cfg.glasses) {
      px('#e8c568', 4, hy + 6, 3, 2);
      px('#e8c568', 9, hy + 6, 3, 2);
      px(k, 5, hy + 6, 1, 1);
      px(k, 10, hy + 6, 1, 1);
    }
    if (cfg.mustache) {
      px(h0, 4, hy + 8, 8, 2);
      px(h1, 5, hy + 8, 6, 1);
    }
    if (cfg.sunburnNose) px('#d94130', 7, hy + 7, 2, 2);
  }

  // Signature Hats & Props!
  if (cfg.hat === 'sunhat_pigeons') {
    // Widow's enormous straw sun-hat + TWO perched grey pigeons!
    px(k, 0, hy + 1, 16, 4);
    px('#e6a84c', 1, hy + 2, 14, 2);
    px('#f6dc8a', 2, hy + 1, 12, 1);
    px(k, 3, hy - 1, 10, 3);
    px('#dfc394', 4, hy, 8, 2);
    // Two tiny perched pigeons on brim!
    px('#7b8594', 2, hy - 2, 3, 3);
    px('#d0d8e0', 3, hy - 2, 1, 1);
    px('#7b8594', 11, hy - 2 + (idle ? -1 : 0), 3, 3);
    px('#d0d8e0', 12, hy - 2 + (idle ? -1 : 0), 1, 1);
  } else if (cfg.hat === 'baker') {
    px(k, 3, hy - 2, 10, 5);
    px('#fffdf2', 4, hy - 1, 8, 3);
    px('#dfc394', 4, hy + 1, 8, 1);
  } else if (cfg.hat === 'cap') {
    const capCol = cfg.capColor ?? '#2e4466';
    px(k, 3 + lean, hy - 1, 10, 4);
    px(capCol, 4 + lean, hy, 8, 2);
    px('#e8c568', 7 + lean, hy, 2, 1);
    px(k, 2 + lean, hy + 2, 12, 1);
  } else if (cfg.hat === 'knit') {
    px(k, 3, hy - 1, 10, 5);
    px('#c94e38', 4, hy, 8, 3);
    px('#e6825a', 5, hy, 4, 2);
    px('#f4e4c1', 4, hy + 2, 8, 1);
  } else if (cfg.hat === 'kerchief') {
    px(k, 3, hy, 10, 5);
    px('#d94130', 4, hy + 1, 8, 3);
    px('#f6a08a', 5, hy + 1, 4, 1);
  } else if (cfg.hat === 'souwester') {
    px(k, 2, hy - 1, 12, 5);
    px('#e6a84c', 3, hy, 10, 3);
    px('#f6dc8a', 4, hy, 6, 1);
    if (idle) px('#9bd9d2', 12, hy + 5, 1, 2); // water drip off cap!
  } else if (cfg.hat === 'loupe') {
    // Aldo's jeweler's magnifying visor flipped up onto forehead!
    px(k, 4 + lean, hy + 1, 8, 3);
    px('#e8c568', 5 + lean, hy + 2, 6, 1);
    px('#9bd9d2', 6 + lean, hy + 1, 2, 2);
  } else if (cfg.hat === 'botanist') {
    px(k, 1, hy, 14, 3);
    px('#dfc394', 2, hy + 1, 12, 2);
    px('#6f9954', 4, hy, 8, 1);
    // Brass loupe on neck
    if (facing === 'down') px('#e8c568', 7, ty + 3, 2, 2);
  } else if (cfg.hat === 'beret') {
    px(k, 3, hy - 1, 11, 4);
    px('#7e2f1e', 4, hy, 9, 2);
    px('#a84228', 5, hy, 5, 1);
  } else if (cfg.hat === 'priest') {
    px(k, 1, hy + 1, 14, 3);
    px('#1e1c26', 2, hy + 1, 12, 2);
    px('#322e3d', 4, hy, 8, 2);
  }

  // Signature handheld props!
  if (cfg.prop === 'clipboard') {
    px(k, 10, ty + 2, 5, 6);
    px('#c8965c', 11, ty + 3, 3, 4);
    px('#fffdf2', 11, ty + 4, 3, 2);
  } else if (cfg.prop === 'antenna') {
    // Nina's tin-can & copper listening wand!
    px(k, 12, ty - 2, 3, 10);
    px('#d98a55', 13, ty - 1, 1, 8);
    px('#9aa4a8', 11, ty + 4, 4, 3);
    if (idle) px('#4ed8e6', 12, ty - 3, 3, 1);
  } else if (cfg.prop === 'scoop') {
    px(k, 12, ty - 1 + (idle ? -1 : 0), 3, 7);
    px('#c8965c', 13, ty + (idle ? -1 : 0), 1, 5);
  } else if (cfg.prop === 'satchel') {
    px(k, 10, ty + 2, 5, 7);
    px('#74492e', 11, ty + 3, 3, 5);
    px('#e8c568', 12, ty + 4, 1, 1);
  } else if (cfg.prop === 'fan') {
    const fx = idle ? 12 : 11;
    px(k, fx, ty + 1, 4, 5);
    px('#fffdf2', fx + 1, ty + 2, 2, 3);
  } else if (cfg.prop === 'scissors') {
    px('#eef3ec', 12 + (idle ? 1 : 0), ty + 2, 3, 3);
  } else if (cfg.prop === 'glass') {
    px('#9bd9d2', 11, ty + 3, 3, 3);
    px('#fffdf2', 12, ty + 3, 1, 1);
  } else if (cfg.prop === 'snore' && idle) {
    px('#fffdf2', 12, hy + 2, 3, 3);
    px('#9bd9d2', 13, hy + 3, 1, 1);
  } else if (cfg.prop === 'watch') {
    // Checking the 6:15 on a chain across his coat.
    if (facing === 'down') { px('#e8c568', 5, ty + 4, 6, 1); px('#fff0c0', 7, ty + 5, 2, 1); }
    if (facing !== 'up') {
      const [wx, wy] = facing === 'left' ? [2, idle ? ty : ty + 4] : [11, idle ? ty : ty + 5];
      px(k, wx, wy, 4, 4);
      px('#e8c568', wx + 1, wy + 1, 2, 2);
      px('#fffdf2', wx + 1, wy + 1, 1, 1);
    }
  } else if (cfg.prop === 'basket') {
    px(k, 11, ty + 2, 5, 6);
    px('#c8965c', 12, ty + 3, 3, 4);
    px('#f5c76b', 12, ty + 2, 3, 1);
  } else if (cfg.prop === 'crate') {
    px(k, 9, ty - 3, 7, 7);
    px('#9f6c40', 10, ty - 2, 5, 5);
    px('#c8965c', 10, ty - 2, 5, 1);
  } else if (cfg.prop === 'hoop') {
    // Hollow rolling wooden hoop
    const hx = flip ? 1 : 11;
    px('#4a2f22', hx, 16, 5, 1);
    px('#4a2f22', hx, 21, 5, 1);
    px('#4a2f22', hx, 16, 1, 6);
    px('#4a2f22', hx + 4, 16, 1, 6);
    px('#c8965c', hx + 1, 16, 3, 1);
    px('#c8965c', hx + 1, 21, 3, 1);
    px('#c8965c', hx, 17, 1, 4);
    px('#c8965c', hx + 4, 17, 1, 4);
  }
}

/** 16x16 Coastal Cat sprite (4 facings x 4 frames: walk + idle sit/wash!). */
function paintCat(ctx, fur, dir, frame) {
  const flip = dir === 'right';
  const facing = flip ? 'left' : dir;
  const k = '#261e24';
  const [c0, c1, c2] = fur;
  const px = (color, x, y, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(flip ? 16 - x - w : x), Math.round(y), Math.round(w), Math.round(h));
  };
  const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const wash = frame === 3;
  if (facing === 'left') {
    // Sleek side-profile cat with raised curved tail
    px(k, 4, 8, 9, 6);
    px(c1, 5, 9, 7, 4);
    px(c2, 6, 9, 5, 2);
    // Head & pointy ears
    px(k, 2, 5, 6, 5);
    px(c1, 3, 6, 4, 3);
    px(c2, 3, 6, 2, 2);
    px(k, 3, 4, 2, 2);
    px(k, 6, 4, 2, 2);
    px('#6f9954', 3, 7, 1, 1);
    // Tail curled high
    px(k, 12, 4, 3, 6);
    px(c0, 13, 5, 1, 4);
    // Paws
    px(k, 4 + step, 13, 2, 3);
    px(c2, 4 + step, 14, 1, 2);
    px(k, 10 - step, 13, 2, 3);
    px(c2, 10 - step, 14, 1, 2);
  } else {
    // Front/back seated or strolling cat
    px(k, 4, 7, 8, 7);
    px(c1, 5, 8, 6, 5);
    px(c2, 6, 9, 4, 3);
    px(k, 4, 3, 8, 5);
    px(c1, 5, 4, 6, 4);
    px(k, 4, 2, 2, 2);
    px(k, 10, 2, 2, 2);
    if (facing === 'down') {
      px('#6f9954', 6, 5, 1, 1);
      px('#6f9954', 9, 5, 1, 1);
      if (wash) px(c2, 7, 6, 2, 2); // licking paw!
    } else {
      px(k, 7, 9, 2, 5);
      px(c0, 7, 10, 2, 3);
    }
    px(k, 5, 13 + (step > 0 ? 1 : 0), 2, 2);
    px(k, 9, 13 + (step < 0 ? 1 : 0), 2, 2);
  }
}

const NPC_CONFIGS = {
  // 5 Named Supporting Characters
  npc_tommaso: {
    hair: ['#3a2620', '#5c3c30', '#7a5244'], top: ['#d8cbb4', '#f4e4c1', '#fffdf2'],
    accent: ['#fffdf2', '#e8dcc0'], apron: true, mustache: true, hat: 'baker', pants: ['#3b3642', '#554e5e'],
  },
  npc_bellini: {
    hair: ['#241e26', '#403846', '#62586b'], top: ['#9e7d50', '#c9a673', '#e6c896'],
    pants: ['#785d3c', '#9e7d50'], hat: 'cap', capColor: '#5c4b3a', prop: 'clipboard',
  },
  npc_vera: {
    hair: ['#8d868c', '#c2bcb8', '#ece6dc'], top: ['#3f6338', '#6f9954', '#a9c46c'],
    accent: ['#dfc394', '#f4e4c1'], apron: true, skirt: true, glasses: true, hat: 'botanist', pants: ['#2b4629', '#3f6338'],
  },
  npc_aldo: {
    hair: ['#9c9494', '#cfc8c4', '#f4f0ec'], top: ['#5e3a24', '#8a5938', '#b87d52'],
    accent: ['#4a2f22', '#74492e'], apron: true, glasses: true, hat: 'loupe', pants: ['#36323e', '#524b5c'],
  },
  npc_nina: {
    child: true, hair: ['#3f2620', '#6b4232', '#946248'], top: ['#183d56', '#286f82', '#4ea8a8'],
    accent: ['#f4e4c1', '#dfc394'], stripes: true, hat: 'knit', prop: 'antenna', pants: ['#3a3c52', '#565872'],
  },
  // 12 Unnamed Quirky Locals
  npc_widow: {
    hair: ['#6e6870', '#a6a0a8', '#dcd6dc'], top: ['#2c2234', '#463852', '#645274'],
    skirt: true, pants: ['#261e2c', '#3c3044'], hat: 'sunhat_pigeons',
  },
  npc_laundry_auntie: {
    hair: ['#3b2420', '#623e34', '#8a5c4c'], top: ['#286f82', '#4ea8a8', '#9bd9d2'],
    accent: ['#f4e4c1', '#e2bd80'], apron: true, skirt: true, hat: 'kerchief', pants: ['#3b3648', '#564e66'],
  },
  npc_olive_seller: {
    skin: SKIN_TAN, hair: ['#261e24', '#463a40', '#685a60'], top: ['#2b4629', '#3f6338', '#6f9954'],
    mustache: true, prop: 'scoop', pants: ['#4a3a2e', '#6e5846'],
  },
  npc_postman: {
    hair: ['#463830', '#705a4c', '#987c6a'], top: ['#1d3252', '#2f4e78', '#4c72a4'],
    hat: 'cap', capColor: '#1d3252', lean: true, prop: 'satchel', pants: ['#182842', '#263e64'],
  },
  npc_waiter: {
    hair: ['#241e24', '#3f3640', '#5e5260'], top: ['#2c2834', '#464050', '#665e72'],
    bowtie: true, prop: 'fan', pants: ['#1e1b24', '#34303e'],
  },
  npc_tile_polisher: {
    skin: SKIN_TAN, hair: ['#3a2822', '#5e4238', '#846052'], top: ['#b8966a', '#dfc394', '#f4e4c1'],
    hat: 'kerchief', pants: ['#284c66', '#3c6e8e'],
  },
  npc_tourist: {
    skin: SKIN_SUNBURN, sunburnNose: true, hair: ['#a87436', '#d9a04e', '#f2c874'],
    top: ['#d94130', '#f29f38', '#4ea8a8'], stripes: true, accent: ['#4ea8a8', '#fffbe8'],
    hat: 'botanist', pants: ['#9e8660', '#c4ab82'],
  },
  npc_dog_walker: {
    hair: ['#5c3828', '#8a5840', '#b88062'], top: ['#8a6428', '#b88a3e', '#e6b862'],
    skirt: true, hat: 'beret', pants: ['#4a3a2e', '#6e5846'],
  },
  npc_barber: {
    hair: ['#241e24', '#423842', '#645864'], top: ['#d94130', '#fffdf2', '#fffdf2'],
    accent: ['#d94130', '#a84228'], stripes: true, mustache: true, prop: 'scissors', pants: ['#2c2a38', '#464256'],
  },
  npc_fisherman: {
    skin: SKIN_TAN, hair: ['#4a3c36', '#726058', '#9c887e'], top: ['#a87624', '#d9a038', '#f5c76b'],
    hat: 'souwester', pants: ['#183d56', '#286f82'],
  },
  npc_tavern_keeper: {
    hair: ['#3a2824', '#60443c', '#88665a'], top: ['#5e1f2c', '#8e3242', '#b84e5e'],
    accent: ['#fffdf2', '#dfc394'], apron: true, mustache: true, prop: 'glass', pants: ['#26222c', '#3c3646'],
  },
  npc_ferryman: {
    skin: SKIN_TAN, hair: ['#7a7880', '#a8a6ae', '#d8d6dc'], top: ['#182c48', '#28466e', '#3e6698'],
    asleep: true, hat: 'cap', capColor: '#182c48', prop: 'snore', pants: ['#142034', '#223452'],
  },
  npc_ferryman_awake: {
    skin: SKIN_TAN, hair: ['#7a7880', '#a8a6ae', '#d8d6dc'], top: ['#182c48', '#28466e', '#3e6698'],
    hat: 'cap', capColor: '#182c48', prop: 'watch', wideAwake: true, pants: ['#142034', '#223452'],
  },
  // 6 Strolling Ambient Townsfolk
  walker_basket: {
    hair: ['#3f2822', '#66443a', '#8c6254'], top: ['#a84228', '#d96b43', '#f2a072'],
    skirt: true, prop: 'basket', pants: ['#463644', '#665064'],
  },
  walker_porter: {
    skin: SKIN_TAN, hair: ['#2c2426', '#4c4044', '#6c5e62'], top: ['#8a7c66', '#b8a88e', '#ded0b6'],
    prop: 'crate', pants: ['#2e3c54', '#445878'],
  },
  walker_couple: {
    hair: ['#4c3428', '#785442', '#a47862'], top: ['#4ea8a8', '#86c8c2', '#c0e6e0'],
    skirt: true, hat: 'botanist', pants: ['#385866', '#527c8c'],
  },
  walker_child: {
    child: true, hair: ['#6a4224', '#9a6438', '#c88c52'], top: ['#d96b43', '#e6a84c', '#f6dc8a'],
    prop: 'hoop', pants: ['#284c66', '#3c6e8e'],
  },
  walker_maid: {
    hair: ['#2c2224', '#4e3c40', '#70585e'], top: ['#286f82', '#3c8e9e', '#68b4c0'],
    apron: true, accent: ['#fffdf2', '#e8dcc0'], skirt: true, hat: 'kerchief', pants: ['#1c4a58', '#286f82'],
  },
  walker_priest: {
    hair: ['#7a767c', '#a8a4aa', '#d8d4da'], top: ['#1c1a24', '#2e2b3a', '#444054'],
    skirt: true, hat: 'priest', pants: ['#16141c', '#24212e'],
  },
};

const CAT_CONFIGS = {
  cat_ginger: ['#a84e24', '#d97a38', '#f6b86a'],
  cat_grey: ['#4a505c', '#7c8492', '#b8c0cc'],
  cat_white: ['#b8aa98', '#e6dcc8', '#fffdf6'],
};

const CARDINAL_DIRS = ['down', 'up', 'left', 'right'];

function buildActorSprites() {
  const out = {};
  for (const [name, cfg] of Object.entries(NPC_CONFIGS)) {
    for (const dir of CARDINAL_DIRS) {
      out[`${name}_${dir}`] = prop(16, 24, 8, 23, (ctx, P, f) => paintHumanoid(ctx, cfg, dir, f), 4);
    }
    out[name] = out[`${name}_down`];
  }
  for (const [name, fur] of Object.entries(CAT_CONFIGS)) {
    for (const dir of CARDINAL_DIRS) {
      out[`${name}_${dir}`] = prop(16, 16, 8, 15, (ctx, P, f) => paintCat(ctx, fur, dir, f), 4);
    }
    out[name] = out[`${name}_down`];
  }
  return out;
}

// --- Life on No. 4 Terrace -------------------------------------------------------
/**
 * The next-door neighbor, elbows on a rug thrown over the garden wall.
 * Frames: 0 facing us, 1 looking left, 2 looking right, 3 and 4 waving.
 */
function paintNeighbor(ctx, P, frame) {
  const b = brush(ctx);
  const k = '#261e24';
  const [sk0, sk1, sk2] = SKIN_LIGHT;
  const { top, hair } = NPC_CONFIGS.npc_laundry_auntie;
  const turn = [0, -2, 2, 0, 0][frame];
  const waving = frame >= 3;

  // Shoulders, then the face, then the kerchief with its knot at the back.
  b(k, 6, 13, 22, 5);
  b(k, 5, 14, 24, 5);
  b(top[1], 6, 14, 22, 5);
  b(top[2], 7, 14, 20, 1);
  b(k, 11, 4, 12, 10);
  b(k, 12, 3, 10, 12);
  b(sk1, 12, 5, 10, 9);
  b(sk2, 13 + (turn >> 1), 6, 7, 6);
  b(sk0, 13, 13, 8, 1);
  if (turn >= 0) b(hair[1], 12, 6, turn ? 3 : 1, 5);
  if (turn <= 0) b(hair[1], turn ? 19 : 21, 6, turn ? 3 : 1, 5);
  b(hair[1], 13, 6, 3, 1);
  b(hair[1], 18, 6, 3, 1);
  b(k, 14 + turn, 8, 1, 2);
  b(k, 19 + turn, 8, 1, 2);
  b('#e88272', 13 + turn, 10, 2, 1);
  b('#e88272', 19 + turn, 10, 2, 1);
  if (turn) b('#a84228', turn < 0 ? 14 : 18, 12, 2, 1);
  else {
    b('#7e2f1e', 15, 11, 4, 1);
    b(waving ? '#fffdf2' : '#7e2f1e', 16, waving ? 11 : 12, 2, 1);
    if (waving) b('#7e2f1e', 16, 12, 2, 1);
  }
  b(k, 11, 1, 12, 5);
  b(k, 12, 0, 10, 1);
  const knot = turn > 0 ? 8 : 22;
  b(k, knot, 4, 4, 4);
  b('#d94130', knot + 1, 5, 2, 2);
  b('#d94130', 12, 1, 10, 4);
  b('#f6a08a', 13, 1, 5, 1);
  for (const [x, y] of [[14, 3], [17, 2], [20, 3]]) b('#fff3d6', x, y);

  // The rug hides her from the elbows down, and the wall below them.
  b(k, 3, 18, 28, 8);
  b(P.roof[1], 4, 18, 26, 7);
  b(P.roof[2], 4, 18, 26, 2);
  b('#f4e4c1', 4, 21, 26, 1);
  for (let x = 5; x < 29; x += 4) b(P.sea[2], x, 22, 2, 1);
  b('#f4e4c1', 4, 23, 26, 1);
  for (let x = 4; x < 30; x += 2) b('#f4e4c1', x, 25, 1, 1);

  // Forearms along the top of it, hands folded.
  b(k, 6, 16, 22, 4);
  b(top[1], 7, 17, 20, 2);
  b(top[0], 7, 18, 20, 1);
  b(k, 13, 15, 8, 5);
  b(sk1, 14, 16, 6, 3);
  b(sk2, 14, 16, 4, 1);
  b(k, 17, 17, 1, 2);
  if (!waving) return;
  const swing = frame === 3 ? 0 : 2;
  b(k, 25, 7, 6, 9);
  b(top[1], 26, 8, 4, 8);
  b(top[2], 26, 8, 1, 7);
  b(k, 25 + swing, 1, 6, 7);
  b(sk1, 26 + swing, 2, 4, 5);
  b(sk2, 26 + swing, 2, 3, 3);
}

/** A gull on the parapet, facing the sea. Frames: 0 still, 1 bob, 2 looking back, 3 ruffle. */
function paintParapetGull(ctx, P, frame) {
  const b = brush(ctx);
  const [white, shade, grey, tip, bill] = ['#fffdf2', '#d3dbe0', '#8a98a8', '#3b4252', '#e6a84c'];
  b('#a86a2c', 8, 14, 1, 4);
  b('#a86a2c', 11, 14, 1, 4);
  b(bill, 7, 17, 2, 1);
  b(bill, 10, 17, 2, 1);
  b(P.ink, 13, 8, 6, 4);
  b(P.ink, 5, 7, 11, 8);
  b(white, 6, 8, 9, 6);
  b(shade, 7, 13, 7, 1);
  if (frame === 3) {
    b(P.ink, 8, 3, 9, 8);
    b(grey, 9, 4, 7, 6);
    b(shade, 9, 9, 6, 1);
    b(tip, 14, 4, 2, 3);
  } else {
    b(grey, 9, 8, 6, 4);
    b(shade, 9, 11, 5, 1);
    b(tip, 14, 9, 4, 2);
  }
  const back = frame === 2;
  const x = 3;
  const y = frame === 1 ? 4 : 1;
  b(P.ink, x, y, 7, 8);
  b(white, x + 1, y + 1, 5, 7);
  b(P.ink, back ? x + 4 : x + 2, y + 2, 1, 2);
  b(P.ink, back ? x + 6 : x - 3, y + 3, 4, 4);
  b(bill, back ? x + 6 : x - 2, y + 4, 3, 2);
  b('#d94130', back ? x + 7 : x - 1, y + 5, 1, 1);
}

/** A fishing skiff seen from above, slim enough for the strip of bay in view. It rolls a little. */
function paintBaySkiff(ctx, P, [dark, mid, light], frame) {
  const b = brush(ctx);
  const roll = [0, 1, 0, -1][frame];
  const half = (y) => (y < 7 ? Math.min(3, 1 + (y >> 1)) : y > 20 ? 3 : 4);
  for (let y = 0; y < 23; y++) {
    const h = half(y);
    b(P.ink, 5 - h - 1, y + 1, h * 2 + 3);
    b(roll < 0 ? mid : light, 5 - h, y + 1);
    b(roll > 0 ? dark : mid, 5 + h, y + 1);
    b(P.wood[1], 6 - h, y + 1, h * 2 - 1);
  }
  b(P.ink, 4, 0, 3);
  b(P.ink, 2, 24, 7);
  b(light, 2, 23, 7);
  for (const y of [8, 15]) {
    b(P.wood[3], 2, y, 7, 2);
    b(P.wood[0], 2, y + 2, 7);
  }
  // A heap of net and a float.
  b(P.sea[2], 3, 19, 4, 3);
  b(P.sea[3], 4 + roll, 19, 2);
  b('#d94130', 7, 20, 1, 2);
  // Foam along whichever side is dipping.
  b(P.sea[3], roll < 0 ? 0 : 10, 11, 1, 4);
  b(P.sea[3], roll < 0 ? 10 : 0, 17, 1, 3);
}

/** Wings open, half closed, shut. */
function paintButterfly(ctx, [lit, shade], frame) {
  const b = brush(ctx);
  const span = [3, 2, 1][frame];
  for (const s of [-1, 1]) {
    const at = (w) => (s < 0 ? 4 - w : 5);
    b('#4a3040', s < 0 ? 3 - span : 5, 0, span + 1, 4);
    b(lit, at(span), 1, span, 2);
    b(shade, at(Math.min(span, 2)), 4, Math.min(span, 2), 2);
  }
  b('#261e24', 4, 1, 1, 5);
}

/** Chimney smoke: a puff that swells, then frays at the edge. The renderer fades it. */
function paintPuff(ctx, frame) {
  const r = [2, 3, 4, 5, 6][frame];
  disc(ctx, 7, 7, r, r, (x, y) => {
    if (frame > 2 && Math.hypot(x, y) > r - 2 && dither(x + 32, y + 32) < 0.4) return null;
    return x + y > r * 0.6 ? '#d3c4c2' : '#fffaf0';
  });
}

// --- Sprite table --------------------------------------------------------------
const prop = (w, h, ax, ay, paint, frames = 1) => ({ w, h, ax, ay, paint, frames });

export const SPRITES = {
  ...Object.fromEntries(Object.entries(POSES).map(([f, pose]) => [`cheryl_${f}`, prop(16, 24, 8, 23, paintCheryl(pose), CHERYL_FRAMES)])),
  shadow_small: prop(16, 6, 8, 3, (ctx, P) => { disc(ctx, 8, 3, 7, 3, P.shadow); }),
  shadow_large: prop(34, 8, 17, 4, (ctx, P) => { disc(ctx, 17, 4, 17, 4, P.shadow); }),

  // M1 Terrace Props
  porch_table: prop(28, 30, 14, 22, (ctx, P) => paintTable(ctx, P, false)),
  porch_table_read: prop(28, 30, 14, 22, (ctx, P) => paintTable(ctx, P, true)),
  cider_jug: prop(14, 18, 7, 15, (ctx, P) => { ctx.translate(0, 1); paintJug(ctx, P, true); }),
  cider_jug_open: prop(14, 18, 7, 15, (ctx, P) => { ctx.translate(0, 1); paintJug(ctx, P, false); }),
  fig_planter: prop(30, 55, 15, 47, paintPlanter),
  trellis_post: prop(6, 34, 2, 32, paintTrellisPost),
  shears_on_lip: prop(16, 16, 8, 12, (ctx) => stamp(ctx, SHEARS, ICON_KEY, 0, 0)),
  vine_snag: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, false)),
  vine_cut: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, true)),
  pulley_post: prop(18, 39, 8, 31, paintPost),
  laundry_wire: prop(92, 22, 0, 0, (ctx, P, f) => { ctx.translate(0, 2); paintWire(ctx, P, f); }, TOWEL_FRAMES),
  hanging_key: prop(12, 18, 5, 0, paintKey, 4),
  empty_hook: prop(8, 10, 5, 0, paintHook),
  watering_can: prop(24, 17, 12, 12, (ctx, P) => paintCan(ctx, P, false)),
  watering_can_full: prop(24, 17, 12, 12, (ctx, P) => paintCan(ctx, P, true)),
  terrace_tap: prop(20, 34, 10, 26, paintTap, 4),
  ...Object.fromEntries(['open', 'plugged', 'spill', 'filling', 'filled', 'uphill'].map((s) => (
    [`basin_${s}`, prop(30, 38, 15, 23, (ctx, P, f) => paintBasin(ctx, P, s, f), s === 'filled' ? 4 : 2)]))),
  ...Object.fromEntries(['locked', 'latched', 'unlatched', 'open', 'shaft', 'shutter'].map((s) => (
    [`coldbox_${s}`, prop(40, 30, 20, 22, (ctx, P, f) => paintColdbox(ctx, P, s, f), 2)]))),
  gate_chained: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'chained')),
  gate_open: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'open')),

  neighbor_wall: prop(34, 26, 17, 8, paintNeighbor, 5),
  parapet_gull: prop(19, 18, 9, 17, paintParapetGull, 4),
  bay_skiff_red: prop(11, 25, 5, 12, (ctx, P, f) => paintBaySkiff(ctx, P, [P.roof[0], P.roof[2], P.roof[3]], f), 4),
  bay_skiff_cream: prop(11, 25, 5, 12, (ctx, P, f) => paintBaySkiff(ctx, P, [P.stone[1], '#f4e4c1', '#fffbe8'], f), 4),
  butterfly_white: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#fffdf2', '#e4e0c4'], f), 3),
  butterfly_yellow: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#ffe082', '#f29f38'], f), 3),
  butterfly_blue: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#c4e4fb', '#7ba6dc'], f), 3),
  chimney_puff: prop(15, 15, 7, 7, (ctx, P, f) => paintPuff(ctx, f), 5),

  // M2 Calavero City Landmarks & Props
  // Multi-tile props use footprint center (ax=w/2, ay=center) except whispering_cistern,
  // bell_tower, conservatory_dome and plaza_awning which anchor at the bottom edge (base).
  widow_branch: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, false)),
  widow_branch_cut: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, true)),
  basket_pulley: prop(20, 44, 10, 14, (ctx, P, f) => {
    const b = brush(ctx);
    const dy = f * 5;
    b(P.iron[2], 9, 0, 2, 10 + dy);
    b(P.ink, 3, 10 + dy, 14, 10);
    b(P.wood[2], 4, 11 + dy, 12, 8);
    b(P.wood[3], 4, 11 + dy, 12, 2);
    for (let x = 6; x < 15; x += 3) b(P.wood[1], x, 13 + dy, 1, 5);
  }, 5),
  rain_culvert: prop(24, 24, 12, 14, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 5, 4, 14, 14);
    b(P.brass[1], 6, 5, 12, 12);
    b(P.brass[2], 7, 6, 10, 10);
    b('#0e121a', 8, 8, 8, 7);
    for (let x = 9; x < 16; x += 2) b(P.brass[3], x, 8, 1, 7);
    if (f > 0) {
      disc(ctx, 12, 12, 6 + f * 2, 4 + f, P.lunar[2]);
      disc(ctx, 12, 12, 5 + f * 2, 3 + f, P.brass[1]);
    }
  }, 3),
  promenade_bench: prop(32, 20, 16, 14, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 1, 2, 30, 14);
    b(P.wood[2], 2, 3, 28, 4);
    b(P.wood[3], 2, 3, 28, 1);
    b(P.wood[2], 2, 9, 28, 4);
    b(P.iron[1], 4, 13, 3, 6);
    b(P.iron[1], 25, 13, 3, 6);
  }),
  laundry_post: prop(18, 39, 8, 31, paintPost),
  cellar_door: prop(32, 22, 16, 14, paintCellarDoor),
  flour_shelf: prop(34, 28, 17, 20, paintFlourShelf, 2),
  bakery_oven: prop(20, 24, 10, 18, paintBakeryOven, 2),
  bakery_display: prop(22, 22, 11, 16, paintBakeryDisplay),
  whispering_cistern: prop(64, 52, 32, 50, paintCistern, 4),
  market_puddle: prop(28, 16, 14, 8, paintPuddle, 4),
  olive_stall: prop(52, 38, 26, 30, (ctx, P) => paintOliveStall(ctx, P, true)),
  olive_stall_lead: prop(52, 38, 26, 30, (ctx, P) => paintOliveStall(ctx, P, false)),
  olive_stall_plain: prop(52, 38, 26, 30, (ctx, P) => paintOliveStall(ctx, P, false)),
  bulletin_board: prop(32, 34, 16, 26, paintBulletin),
  postbox: prop(22, 30, 9, 24, paintPostbox),
  quartz_medallion: prop(36, 36, 18, 18, (ctx, P, f) => {
    const b = brush(ctx);
    b('rgba(196,251,255,0.45)', 14, 14, 8, 8);
    if (f) {
      b('#ffffff', 17, 10, 2, 16);
      b('#ffffff', 10, 17, 16, 2);
    }
  }, 2),
  plaza_awning: prop(144, 46, 72, 44, paintPlazaAwning),
  plaza_awning_shade: prop(144, 56, 72, 8, paintAwningShade),
  plaza_awning_roll: prop(144, 46, 72, 44, paintAwningRoll, AWNING_ROLL.length),
  awning_crank: prop(30, 34, 15, 26, paintAwningCrank, CRANK_FRAMES),
  cafe_table: prop(24, 24, 12, 18, paintCafeTable),
  cafe_table_a: prop(24, 24, 12, 18, paintCafeTable),
  cafe_table_b: prop(24, 24, 12, 18, paintCafeTable),
  tourist_bench: prop(32, 20, 16, 14, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 1, 4, 30, 12);
    b(P.wood[2], 2, 5, 28, 6);
    b(P.wood[3], 2, 5, 28, 2);
    b(P.iron[2], 4, 12, 3, 6);
    b(P.iron[2], 25, 12, 3, 6);
  }),
  wax_kiosk: prop(24, 28, 12, 20, paintWaxKiosk, 4),
  plaza_rail: prop(16, 36, 8, 18, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 4, 0, 8, 36);
    b(P.stone[2], 5, 1, 6, 34);
    b(P.stone[3], 5, 1, 3, 34);
    for (let y = 6; y < 32; y += 8) b(P.stone[0], 5, y, 6, 2);
  }),
  bell_tower: prop(96, 144, 48, 144, paintBellTowerSprite),
  conservatory_dome: prop(144, 92, 72, 92, paintConservatoryDome, 4),
  humming_flagstone: prop(24, 20, 12, 10, (ctx, P, f) => paintFlagstone(ctx, P, false, f), 2),
  humming_flagstone_muffled: prop(24, 20, 12, 10, (ctx, P, f) => paintFlagstone(ctx, P, true, f), 1),
  humming_flagstone_matted: prop(24, 20, 12, 10, (ctx, P, f) => paintFlagstone(ctx, P, true, f), 1),
  terriers: prop(34, 24, 17, 16, (ctx, P, f) => paintTerriers(ctx, P, false, f), 4),
  terriers_resting: prop(34, 20, 17, 14, (ctx, P, f) => paintTerriers(ctx, P, true, f), 2),
  tower_door: prop(36, 34, 18, 26, (ctx, P) => paintTowerDoor(ctx, P, false)),
  p2_chute: prop(36, 34, 18, 26, (ctx, P) => paintTowerDoor(ctx, P, true)),
  tower_plaque: prop(18, 20, 9, 12, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 2, 14, 16);
    b(P.brass[2], 3, 3, 12, 14);
    b(P.brass[3], 4, 4, 10, 2);
    b(P.brass[0], 5, 8, 8, 1);
    b(P.brass[0], 5, 11, 8, 1);
    b(P.brass[0], 5, 14, 6, 1);
  }),
  clock_wall: prop(52, 34, 26, 24, paintClockWall, 4),
  clock_bench: prop(36, 24, 18, 16, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 1, 4, 34, 16);
    b(P.wood[1], 2, 5, 32, 14);
    b(P.wood[2], 2, 5, 32, 5);
    b(P.brass[3], 6, 6, 4, 3);
    b(P.brass[2], 14, 7, 5, 2);
    b(P.iron[3], 24, 6, 6, 2);
  }),
  barber_mirror: prop(30, 34, 15, 24, (ctx, P, f) => paintBarberMirror(ctx, P, false, f), 2),
  barber_mirror_calm: prop(30, 34, 15, 24, (ctx, P, f) => paintBarberMirror(ctx, P, true, f), 2),
  barber_pole: prop(14, 34, 7, 26, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 3, 2, 8, 30);
    for (let y = 4; y < 30; y++) b(Math.floor((y + f * 2) / 3) % 2 ? '#d94130' : '#fffdf2', 4, y, 6, 1);
    b(P.brass[3], 4, 2, 6, 2);
    b(P.brass[3], 4, 30, 6, 2);
  }, 2),
  archive_door: prop(38, 36, 19, 28, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 1, 1, 36, 34);
    b(P.stone[2], 2, 2, 34, 32);
    b(P.stone[3], 2, 2, 34, 4);
    b(P.ink, 6, 8, 26, 26);
    b('#181620', 7, 9, 24, 24);
    for (let x = 10; x < 30; x += 4) { b(P.iron[2], x, 9, 2, 24); b(P.iron[3], x, 9, 1, 24); }
    b(P.brass[3], 16, 19, 6, 5);
  }),
  drain_arch: prop(24, 32, 12, 20, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 2, 20, 28);
    b(P.stone[1], 3, 3, 18, 26);
    b(P.brass[1], 5, 6, 14, 22);
    b('#12151e', 7, 8, 10, 20);
    b(P.leaf[1], 3, 3, 6, 6);
    b(P.leaf[2], 14, 5, 6, 5);
  }),
  skylight_crank: prop(20, 28, 10, 20, (ctx, P, f) => paintCrank(ctx, P, 'rusty', f), 2),
  skylight_crank_oiled: prop(20, 28, 10, 20, (ctx, P, f) => paintCrank(ctx, P, 'oiled', f), 2),
  conservatory_vines: prop(26, 26, 13, 16, (ctx, P) => {
    foliage(ctx, 2, 2, 22, 20, P, 41);
    const b = brush(ctx);
    for (const [x, y] of [[6, 7], [15, 6], [10, 15], [18, 13]]) { b('#8a5aa0', x, y, 2, 2); b('#d8a6ee', x, y, 1, 1); }
  }),
  p5_grate: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'closed', f), 2),
  p5_grate_open: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'open', f), 2),
  p5_grate_sealed: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'sealed', f), 1),
  lemon_tree: prop(28, 42, 14, 34, paintLemonTree),
  sea_walk_rail: prop(16, 36, 8, 18, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 4, 0, 8, 36);
    b(P.stone[2], 5, 1, 6, 34);
    b(P.stone[3], 5, 1, 3, 34);
  }),
  tavern_bar: prop(64, 28, 32, 20, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 0, 4, 64, 22);
    b(P.wood[1], 1, 5, 62, 20);
    b(P.wood[2], 1, 5, 62, 5);
    b(P.wood[3], 1, 5, 62, 1);
    b(P.ink, 44, 1, 12, 4);
    b(P.brass[3], 45, 2, 10, 2);
    for (const bx of [8, 14, 28]) { b('#2f8f57', bx, 1, 3, 6); b('#fffdf2', bx, 3, 3, 2); }
  }),
  bar_stools: prop(24, 20, 12, 12, (ctx, P, f) => {
    const b = brush(ctx);
    const creep = f % 2;
    b(P.slate[3], 4, 14, 4, 1);
    b(P.slate[3], 14, 15, 4, 1);
    for (const sx of [6, 16]) {
      b(P.ink, sx - 2, 6 + creep, 7, 10);
      b(P.wood[2], sx - 1, 7 + creep, 5, 3);
      b(P.wood[1], sx, 10 + creep, 3, 5);
    }
  }, 2),
  pier_bell: prop(30, 34, 12, 26, (ctx, P) => paintSwingBell(ctx, P, false, 0)),
  pier_bell_fitted: prop(30, 34, 12, 26, (ctx, P, f) => paintSwingBell(ctx, P, true, f), BELL_SWING.length),
  harbor_capstan: prop(40, 35, 20, 27, paintTurningCapstan, CAPSTAN_FRAMES),
  seawall_steps: prop(32, 20, 16, 10, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.sea[2], 2, 4, 28, 12);
    b(P.stone[2], 4, 2, 24, 4);
    b(P.stone[1], 4, 7, 24, 4);
    b(P.sea[3], 3 + f * 3, 12, 22, 2);
  }, 2),
  fish_crates: prop(36, 30, 18, 22, paintFishCrates),

  // Street dressing
  lemon_urn: prop(24, 34, 12, 27, paintLemonUrn),
  olive_urn: prop(24, 38, 12, 31, paintOliveUrn),
  flower_planter: prop(24, 24, 12, 17, paintFlowerPlanter),
  stone_bench: prop(30, 18, 15, 12, paintStoneBench),
  cafe_chair: prop(16, 24, 8, 18, paintCafeChair),
  striped_parasol: prop(48, 34, 24, 28, paintParasol),
  wall_lantern: prop(24, 42, 12, 37, paintWallLantern, 4),
  mosaic_floor_medallion: prop(48, 38, 24, 19, paintFloorMedallion),
  harbor_barrel_stack: prop(32, 34, 16, 27, paintBarrels),
  mooring_rope_crates: prop(38, 32, 19, 25, paintRopeCrates),

  // Act 2: what the Change brings up, lays bare or shuts
  footbridge_barricade: prop(72, 40, 36, 32, paintBarricade),
  mosaic_plinth: prop(64, 88, 40, 56, paintPlinth, 4),
  tower_shutter: prop(36, 33, 18, 17, paintTowerShutter, 4),
  sluice_arch: prop(48, 42, 24, 32, paintSluiceArch, 4),
  skiff_aground_bella: prop(68, 66, 34, 50, (ctx, P) => paintAgroundSkiff(ctx, P, {
    hull: [P.vermilion[0], '#a83a30', P.vermilion[1], '#fdf4dc'], trim: ['#fdf4dc', P.brass[3]], heel: 0.66, sail: ['#d9c4a4', '#fdf4dc'], seed: 1,
  })),
  skiff_aground_teal: prop(68, 66, 34, 50, (ctx, P) => paintAgroundSkiff(ctx, P, {
    hull: ['#1b4a56', '#2a7080', '#4ea8a8', '#c4e6da'], trim: ['#f5c76b', '#c8965c'], heel: 0.72, flip: true, seed: 2,
  })),
  skiff_aground_ochre: prop(68, 66, 34, 50, (ctx, P) => paintAgroundSkiff(ctx, P, {
    hull: ['#7a4a2c', '#b0702e', '#e0a040', '#fff0c0'], trim: ['#286f82', '#c8965c'], heel: 0.62, sail: ['#7e3b3a', '#a8524a'], seed: 3,
  })),
  tackle_box: prop(30, 20, 13, 14, paintTackleBox),
  archive_cabinet: prop(40, 40, 20, 32, (ctx, P) => paintArchiveCabinet(ctx, P, false)),
  archive_cabinet_open: prop(40, 40, 20, 32, (ctx, P) => paintArchiveCabinet(ctx, P, true)),

  // Fixed Animated Ambient City Props (centered anchors + City East/West exact aliases!)
  laundry_line: prop(112, 26, 56, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 112, f), 4),
  laundry_line_208: prop(208, 28, 104, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 208, f), 4),
  laundry_line_192: prop(192, 28, 96, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 192, f), 4),
  laundry_line_64: prop(64, 24, 32, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 64, f), 4),
  laundry_line_short: prop(64, 24, 32, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 64, f), 4),
  harbor_skiff: prop(44, 28, 22, 16, paintSkiff, 2),
  skiff: prop(44, 28, 22, 16, paintSkiff, 2),
  pigeon: prop(16, 14, 8, 12, (ctx, P, f) => {
    const b = brush(ctx);
    const peck = f === 1 ? 2 : 0;
    b(P.ink, 4, 5, 8, 6);
    b('#7b8594', 5, 6, 6, 4);
    b('#c8d2dc', 6, 6, 3, 2);
    b(P.ink, 2, 4 + peck, 4, 4);
    b('#9aa4b2', 3, 5 + peck, 2, 2);
    b('#e6a84c', 1, 6 + peck, 2, 1);
    b('#a84228', 6, 11, 1, 2);
    b('#a84228', 9, 11, 1, 2);
  }, 4),
  pigeons: prop(22, 14, 11, 12, (ctx, P, f) => {
    const b = brush(ctx);
    for (const [ox, ph] of [[1, 0], [11, 2]]) {
      const peck = ((f + ph) % 4) === 1 ? 2 : 0;
      b(P.ink, ox + 2, 5, 7, 5);
      b('#7b8594', ox + 3, 6, 5, 3);
      b('#d4dce4', ox + 4, 6, 3, 2);
      b('#4c5868', ox + 7, 7, 3, 2);
      b(P.ink, ox + 1, 3 + peck, 4, 4);
      b('#9aa4b2', ox + 2, 4 + peck, 2, 2);
      b('#e6a84c', ox, 5 + peck, 2, 1);
      b('#a84228', ox + 4, 10, 1, 2);
      b('#a84228', ox + 6, 10, 1, 2);
    }
  }, 4),
  cistern_pigeons: prop(22, 14, 11, 12, (ctx, P, f) => {
    const b = brush(ctx);
    for (const [ox, ph] of [[1, 0], [11, 2]]) {
      const peck = ((f + ph) % 4) === 1 ? 2 : 0;
      b(P.ink, ox + 2, 5, 7, 5);
      b('#7b8594', ox + 3, 6, 5, 3);
      b('#d4dce4', ox + 4, 6, 3, 2);
      b('#4c5868', ox + 7, 7, 3, 2);
      b(P.ink, ox + 1, 3 + peck, 4, 4);
      b('#9aa4b2', ox + 2, 4 + peck, 2, 2);
      b('#e6a84c', ox, 5 + peck, 2, 1);
      b('#a84228', ox + 4, 10, 1, 2);
      b('#a84228', ox + 6, 10, 1, 2);
    }
  }, 4),
  tower_pigeons: prop(22, 14, 11, 12, (ctx, P, f) => {
    const b = brush(ctx);
    for (const [ox, ph] of [[1, 1], [11, 3]]) {
      const peck = ((f + ph) % 4) === 1 ? 2 : 0;
      b(P.ink, ox + 2, 5, 7, 5);
      b('#7b8594', ox + 3, 6, 5, 3);
      b('#d4dce4', ox + 4, 6, 3, 2);
      b('#4c5868', ox + 7, 7, 3, 2);
      b(P.ink, ox + 1, 3 + peck, 4, 4);
      b('#9aa4b2', ox + 2, 4 + peck, 2, 2);
      b('#e6a84c', ox, 5 + peck, 2, 1);
      b('#a84228', ox + 4, 10, 1, 2);
      b('#a84228', ox + 6, 10, 1, 2);
    }
  }, 4),
  gull: prop(18, 16, 9, 13, (ctx, P, f) => {
    const b = brush(ctx);
    const dy = f % 2;
    b(P.ink, 4, 5 + dy, 10, 6);
    b('#fffdf2', 5, 6 + dy, 8, 4);
    b('#8a98a8', 7, 7 + dy, 5, 2);
    b('#e6a84c', 2, 7 + dy, 3, 1);
    b('#e6a84c', 8, 11, 1, 3);
  }, 2),
  gulls: prop(26, 16, 13, 13, (ctx, P, f) => {
    const b = brush(ctx);
    for (const [ox, dy] of [[0, f % 2], [11, (f + 1) % 2]]) {
      b(P.ink, ox + 3, 5 + dy, 9, 5);
      b('#fffdf2', ox + 4, 6 + dy, 7, 3);
      b('#8a98a8', ox + 6, 7 + dy, 4, 2);
      b('#e6a84c', ox + 1, 7 + dy, 3, 1);
    }
  }, 2),
  bunting: prop(84, 46, 42, 8, paintBunting, 4),
  market_bunting: prop(84, 46, 42, 8, paintBunting, 4),
  bakery_steam: prop(16, 24, 8, 22, (ctx, P, f) => {
    const b = brush(ctx);
    const y = (f * 3) % 12;
    b('rgba(255,251,232,0.65)', 5 + (f % 2), 14 - y, 4, 4);
    b('rgba(255,251,232,0.45)', 7 - (f % 2), 8 - (y >> 1), 5, 4);
  }, 4),
  windsock: prop(26, 20, 4, 16, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 2, 0, 3, 18);
    b(P.iron[2], 3, 1, 1, 16);
    const wave = f % 2;
    for (let i = 0; i < 4; i++) {
      b(i % 2 ? '#fffdf2' : '#d94130', 5 + i * 4, 2 + (i > 1 ? wave : 0), 4, 6 - i);
    }
  }, 2),
  tower_windsock: prop(26, 20, 4, 16, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 2, 0, 3, 18);
    b(P.iron[2], 3, 1, 1, 16);
    const wave = f % 2;
    for (let i = 0; i < 4; i++) {
      b(i % 2 ? '#fffdf2' : '#d94130', 5 + i * 4, 2 + (i > 1 ? wave : 0), 4, 6 - i);
    }
  }, 2),

  // M2 Selenostat Underground Machinery & Props
  crash_bar: prop(24, 26, 12, 18, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 8, 20, 10);
    b(P.basalt[2], 3, 9, 18, 8);
    b(P.ink, 3, 10, 18, 6);
    b(P.vermilion[1], 4, 11, 16, 4);
    b(P.vermilion[3], 5, 11, 14, 1);
    b(P.brass[3], 4, 11, 2, 4);
    b(P.brass[3], 18, 11, 2, 4);
  }),
  hatch_zero: prop(80, 48, 40, 34, paintHatchZero, 4),
  tube_bank: prop(40, 38, 20, 26, paintTubeBank, 6),
  status_board: prop(36, 44, 10, 28, paintStatusBoard, 2),
  maintenance_desk: prop(36, 28, 10, 18, paintMaintenanceDesk),
  gear_tooth: prop(16, 16, 8, 10, (ctx, P, f) => {
    stamp(ctx, ICON_GEAR_TOOTH, ICON_KEY, 0, 0);
    if (f) brush(ctx)('#ffffff', 6, 3, 2, 2);
  }, 2),
  ladder_foot: prop(32, 34, 8, 22, (ctx, P) => {
    const b = brush(ctx);
    // Folded iron ladder high up out of reach
    b(P.ink, 5, 2, 22, 16);
    b(P.basalt[3], 6, 3, 3, 14);
    b(P.basalt[3], 23, 3, 3, 14);
    for (let y = 5; y < 16; y += 4) b(P.brass[2], 9, y, 14, 2);
    b(P.vermilion[2], 14, 14, 4, 3);
  }),
  mezz_ladder: prop(32, 22, 8, 12, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 4, 4, 24, 12);
    b(P.brass[2], 5, 5, 22, 10);
    b(P.brass[3], 6, 5, 20, 2);
    b(P.vermilion[1], 12, 7, 8, 6);
    b(P.vermilion[3], 13, 8, 6, 2);
  }),
  ladder_down: prop(32, 38, 8, 22, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 5, 0, 5, 38);
    b(P.ink, 22, 0, 5, 38);
    b(P.brass[2], 6, 0, 3, 38);
    b(P.brass[3], 6, 0, 1, 38);
    b(P.brass[2], 23, 0, 3, 38);
    b(P.brass[3], 23, 0, 1, 38);
    for (let y = 3; y < 36; y += 5) {
      b(P.ink, 9, y, 14, 3);
      b(P.basalt[3], 10, y + 1, 12, 1);
    }
  }),
  relay_lectern: prop(24, 32, 12, 24, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 8, 12, 8, 18);
    b(P.basalt[2], 9, 13, 6, 16);
    b(P.brass[2], 11, 13, 2, 16);
    b(P.ink, 2, 4, 20, 12);
    b(P.brass[1], 3, 5, 18, 10);
    b(P.brass[3], 4, 5, 16, 2);
    b(P.basalt[1], 5, 7, 14, 6);
  }),
  telemetry_card: prop(16, 16, 8, 14, (ctx, P, f) => {
    stamp(ctx, ICON_TELEMETRY_CARD, ICON_KEY, 0, 0);
    if (f === 1) {
      const b = brush(ctx);
      b('#ffffff', 5, 5, 5, 1);
      b('#ffffff', 7, 3, 1, 5);
    }
  }, 4),
  vane_log_1: prop(22, 26, 11, 16, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 2, 18, 22);
    b(P.brass[1], 3, 3, 16, 20);
    b(P.brass[2], 4, 4, 14, 18);
    b(P.brass[3], 4, 4, 14, 2);
    for (const y of [8, 12, 16, 19]) b(P.brass[0], 6, y, 10, 1);
    b(P.lunar[2], 9, 5, 4, 2);
  }),
  vane_log_2: prop(22, 26, 11, 16, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 2, 18, 22);
    b(P.brass[1], 3, 3, 16, 20);
    b(P.brass[2], 4, 4, 14, 18);
    b(P.brass[3], 4, 4, 14, 2);
    for (const y of [8, 12, 16, 19]) b(P.brass[0], 6, y, 10, 1);
    b(P.vermilion[2], 9, 5, 4, 2);
  }),
  u03_wheel: prop(38, 38, 11, 20, (ctx, P) => paintWheelDoor(ctx, P, true)),
  u04_bulkhead: prop(38, 38, 11, 20, (ctx, P) => paintWheelDoor(ctx, P, false)),
  bulkhead_lever: prop(24, 32, 12, 22, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 6, 12, 12, 16);
    b(P.basalt[2], 7, 13, 10, 14);
    b(P.brass[2], 8, 14, 8, 10);
    // Tall red emergency lever handle
    b(P.ink, 10, 2, 4, 14);
    b(P.brass[3], 11, 3, 2, 12);
    disc(ctx, 12, 4, 3, 3, P.ink);
    disc(ctx, 12, 4, 2, 2, f ? P.vermilion[3] : P.vermilion[1]);
  }, 2),
  bulkhead_lever_open: prop(24, 32, 12, 22, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 6, 12, 12, 16);
    b(P.basalt[2], 7, 13, 10, 14);
    b(P.brass[2], 8, 14, 8, 10);
    b(P.ink, 10, 16, 4, 12);
    b(P.brass[3], 11, 17, 2, 10);
    disc(ctx, 12, 26, 3, 3, '#6fd68a');
  }),
  alcove_bulkhead: prop(22, 36, 11, 12, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 0, 18, 36);
    b(P.brass[1], 3, 1, 16, 34);
    b(P.brass[2], 4, 2, 10, 32);
    for (let y = 6; y < 32; y += 8) { b(P.brass[0], 3, y, 16, 2); b(P.brass[3], 5, y - 2, 2, 2); }
  }),
  chute_mouth: prop(32, 36, 16, 22, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 4, 2, 24, 30);
    b(P.brass[1], 5, 3, 22, 28);
    b(P.brass[2], 7, 4, 18, 26);
    b(P.brass[3], 9, 4, 6, 25);
    disc(ctx, 16, 25, 10, 6, P.ink);
    disc(ctx, 16, 25, 8, 4, '#090e18');
    b('#e6d294', 10, 29, 12, 3); // gleaming tallow grease!
  }),
  baffle_low: prop(32, 56, 16, 48, (ctx, P, f) => paintBaffle(ctx, P, 0, f), 4),
  baffle_mid: prop(32, 56, 16, 48, (ctx, P, f) => paintBaffle(ctx, P, 1, f), 4),
  baffle_high: prop(32, 56, 16, 48, (ctx, P, f) => paintBaffle(ctx, P, 2, f), 4),
  horn_cluster: prop(48, 34, 24, 22, paintHornCluster, 2),

  // M3 Underground: U03 Optical Prism Vault
  ...Object.fromEntries([
    ['gimbal_mirror_a', 'off', GLASS_DARK], ['gimbal_mirror_a_aux', 'aux', GLASS_DARK],
    ['gimbal_mirror_a_aux_lit', 'aux', GLASS_SUN], ['gimbal_mirror_a_lunar', 'lunar', GLASS_MOON],
  ].map(([name, pose, glass]) => [name, prop(40, 44, 20, 31, (ctx, P) => paintGimbal(ctx, P, { w: 40, h: 44, r: 14, pose, glass }))])),
  ...Object.fromEntries(['b', 'c'].flatMap((side) => [
    [`gimbal_mirror_${side}`, 'off', GLASS_DARK], [`gimbal_mirror_${side}_moonlit`, 'lunar', GLASS_MOON],
  ].map(([name, pose, glass]) => [name, prop(28, 36, 14, 27, (ctx, P) => paintGimbal(ctx, P, { w: 28, h: 36, r: 10, pose, glass }))]))),
  aux_power_relay: prop(30, 38, 15, 30, (ctx, P) => paintAuxRelay(ctx, P, false, 0)),
  aux_power_relay_live: prop(30, 38, 15, 30, (ctx, P, f) => paintAuxRelay(ctx, P, true, f), 2),
  shaft_plaque: prop(20, 26, 10, 18, (ctx, P) => paintShaftPlaque(ctx, P, false)),
  shaft_plaque_clear: prop(20, 26, 10, 18, (ctx, P) => paintShaftPlaque(ctx, P, true)),
  phase_comparator: prop(52, 56, 26, 38, (ctx, P) => paintComparator(ctx, P, null)),
  phase_comparator_amber: prop(52, 56, 26, 38, paintComparator, 3),
  vane_log_3: prop(22, 26, 11, 16, paintVaneLog3),
  p4_ceiling_hatch: prop(40, 50, 20, 33, (ctx, P) => paintP4Hatch(ctx, P, false, 0)),
  p4_ceiling_hatch_open: prop(40, 50, 20, 33, (ctx, P, f) => paintP4Hatch(ctx, P, true, f), 2),
  iris_door: prop(84, 45, 42, 21, (ctx, P) => paintIrisDoor(ctx, P, null)),
  iris_door_locked: prop(84, 45, 42, 21, paintIrisDoor, 2),

  // M3 Underground: U04 Counterweight Shaft & Control Gallery
  counterweight: prop(56, 112, 28, 56, paintCounterweight, DROP_FRAMES),
  weights_plaque: prop(26, 15, 12, 8, paintWeightsPlaque),
  trim_pan: prop(40, 37, 20, 29, (ctx, P) => paintTrimPan(ctx, P, false)),
  trim_pan_level: prop(40, 37, 20, 29, (ctx, P) => paintTrimPan(ctx, P, true)),
  clutch_gauge: prop(30, 39, 15, 31, (ctx, P, f) => paintClutchGauge(ctx, P, false, f), 2),
  clutch_gauge_free: prop(30, 39, 15, 31, (ctx, P) => paintClutchGauge(ctx, P, true, 0)),
  interlock_console: prop(68, 42, 34, 34, (ctx, P) => paintConsole(ctx, P, false)),
  interlock_console_amber: prop(68, 42, 34, 34, (ctx, P) => paintConsole(ctx, P, true)),
  interlock_lamp_red: prop(12, 12, 6, 6, (ctx, P, f) => paintInterlockLamp(ctx, P, false, f), 2),
  interlock_lamp_green: prop(12, 12, 6, 6, (ctx, P) => paintInterlockLamp(ctx, P, true, 0)),
  console_card: prop(12, 10, 6, 8, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 0, 0, 12, 10);
    b(P.brass[3], 1, 1, 10, 8);
    b('#fff0c0', 1, 1, 10, 1);
    for (const [x, y] of [[3, 3], [6, 3], [8, 5], [3, 6], [5, 6]]) b(P.ink, x, y, 1, 1);
  }),
  diagnostic_printer: prop(30, 46, 15, 29, (ctx, P) => paintPrinter(ctx, P, false, 0)),
  diagnostic_printer_tape: prop(30, 46, 15, 29, (ctx, P, f) => paintPrinter(ctx, P, true, f), 4),
  emergency_lever: prop(32, 42, 16, 33, (ctx, P) => paintEmergencyLever(ctx, P, false)),
  emergency_lever_down: prop(32, 42, 16, 33, (ctx, P) => paintEmergencyLever(ctx, P, true)),
  u03_hatch: prop(24, 33, 12, 24, paintHatchWheel),
  p3_deadbolt: prop(28, 30, 15, 21, (ctx, P) => paintDeadbolt(ctx, P, false)),
  p3_deadbolt_drawn: prop(28, 30, 15, 21, (ctx, P) => paintDeadbolt(ctx, P, true)),
  p3_stair_door: prop(22, 44, 8, 28, (ctx, P) => paintP3Door(ctx, P, false)),
  p3_stair_door_open: prop(22, 44, 8, 28, (ctx, P) => paintP3Door(ctx, P, true)),
  u05_ladder: prop(36, 58, 18, 16, (ctx, P, f) => paintU05Ladder(ctx, P, false, f), 2),
  u05_ladder_dry: prop(36, 58, 18, 16, (ctx, P) => paintU05Ladder(ctx, P, true, 0)),

  // All 17 NPCs + 6 Walkers + 3 Cats
  ...buildActorSprites(),

  // Item icons (M1 + all 11 M2 items + convenience aliases)
  icon_pruning_shears: prop(16, 16, 0, 0, (ctx) => stamp(ctx, SHEARS, ICON_KEY, 0, 0)),
  icon_rubber_stopper: prop(16, 16, 0, 0, iconStopper),
  icon_watering_can: prop(16, 16, 0, 0, (ctx, P) => iconCan(ctx, P, false)),
  icon_watering_can_full: prop(16, 16, 0, 0, (ctx, P) => iconCan(ctx, P, true)),
  icon_coldbox_key: prop(16, 16, 0, 0, (ctx) => stamp(ctx, KEY, ICON_KEY, 0, 0)),
  icon_margo_bottle: prop(16, 16, 0, 0, iconBottle),
  icon_anise_breadcrumbs: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_ANISE_CRUMBS, ICON_KEY, 0, 0)),
  icon_lead_sinker: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_LEAD_SINKER, ICON_KEY, 0, 0)),
  icon_meridian_brass_weight: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_MERIDIAN_WEIGHT, ICON_KEY, 0, 0)),
  icon_meridian_weight: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_MERIDIAN_WEIGHT, ICON_KEY, 0, 0)),
  icon_bakery_cellar_key: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_BAKERY_KEY, ICON_KEY, 0, 0)),
  icon_bakery_key: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_BAKERY_KEY, ICON_KEY, 0, 0)),
  icon_oil_can: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_OIL_CAN, ICON_KEY, 0, 0)),
  icon_auntie_postcard: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_POSTCARD, ICON_KEY, 0, 0)),
  icon_postcard: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_POSTCARD, ICON_KEY, 0, 0)),
  icon_felt_mat: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_FELT_MAT, ICON_KEY, 0, 0)),
  icon_copper_coil: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_COPPER_COIL, ICON_KEY, 0, 0)),
  icon_meridian_envelope: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_ENVELOPE, ICON_KEY, 0, 0)),
  icon_gear_tooth: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_GEAR_TOOTH, ICON_KEY, 0, 0)),
  icon_telemetry_card: prop(16, 16, 0, 0, (ctx) => stamp(ctx, ICON_TELEMETRY_CARD, ICON_KEY, 0, 0)),
  icon_archive_key: prop(16, 16, 0, 0, iconArchiveKey),
  icon_photo_map: prop(16, 16, 0, 0, iconPhotoMap),
  icon_sunlight_covenant: prop(16, 16, 0, 0, iconSunlightCovenant),
  icon_safety_exemption: prop(16, 16, 0, 0, iconSafetyExemption),
  icon_cork_pads: prop(16, 16, 0, 0, iconCorkPads),
  icon_bell_clapper: prop(16, 16, 0, 0, iconBellClapper),
  icon_unknown: prop(16, 16, 0, 0, (ctx) => {
    const b = brush(ctx);
    b('#261e24', 2, 3, 12, 11);
    b('#c8965c', 3, 4, 10, 9);
    b('#74492e', 3, 7, 10, 1);
    b('#f4e4c1', 7, 4, 2, 9);
  }),
  ...Object.fromEntries(Object.entries(HUD_ICONS).map(([name, rows]) => (
    [name, prop(14, 14, 0, 0, (ctx) => stamp(ctx, rows, HUD_KEY, 0, 0))]))),
};

const ATLAS_W = 1024;
const atlases = new Map();

/** Sprite atlas for a palette: `{ canvas, cells: { name: [{ x, y }] } }`. */
export function getSpriteAtlas(P = PALETTES.surface) {
  if (atlases.has(P.name)) return atlases.get(P.name);
  const cells = {};
  const seenDef = new Map();
  const order = Object.entries(SPRITES).sort((a, b) => b[1].h - a[1].h);
  let x = 0;
  let y = 0;
  let shelf = 0;
  const jobs = [];
  for (const [name, s] of order) {
    // Aliased sprite definitions reuse identical atlas cells so packing stays tight & fast!
    if (seenDef.has(s)) {
      cells[name] = seenDef.get(s);
      continue;
    }
    const list = [];
    cells[name] = list;
    seenDef.set(s, list);
    for (let f = 0; f < s.frames; f++) {
      if (x + s.w > ATLAS_W) {
        x = 0;
        y += shelf + 1;
        shelf = 0;
      }
      list.push({ x, y });
      jobs.push([s, f, x, y]);
      x += s.w + 1;
      shelf = Math.max(shelf, s.h);
    }
  }
  const { canvas, ctx } = createSurface(ATLAS_W, y + shelf);
  for (const [s, f, cx, cy] of jobs) {
    const cell = createSurface(s.w, s.h);
    s.paint(cell.ctx, P, f);
    ctx.drawImage(cell.canvas, cx, cy);
  }
  const atlas = { canvas, cells };
  atlases.set(P.name, atlas);
  return atlas;
}

export function clearSpriteCaches() {
  atlases.clear();
}

/** Copy one sprite frame with its anchor at (x, y). Returns its rectangle. */
export function drawSprite(ctx, atlas, name, x, y, frame = 0) {
  const s = SPRITES[name];
  const c = atlas.cells[name][frame % s.frames];
  const dx = Math.round(x) - s.ax;
  const dy = Math.round(y) - s.ay;
  ctx.drawImage(atlas.canvas, c.x, c.y, s.w, s.h, dx, dy, s.w, s.h);
  return { x: dx, y: dy, w: s.w, h: s.h };
}

/** Icon sprite for an item, by its `icon` name or its id. */
export function iconName(item, id = '', flags = {}) {
  const slug = String(item?.icon ?? id).split('.').pop();
  if (slug === 'watering_can' && flags['terrace.watering_can_full']) return 'icon_watering_can_full';
  return SPRITES[`icon_${slug}`] ? `icon_${slug}` : 'icon_unknown';
}

/** Cheryl's frame for this tick: walk cycle, silent beats, or idle breathing with a blink. */
export function cherylFrame(tick, moving, anim) {
  if (anim === 'reach' || anim === 'hold_up') return 5;
  if (anim === 'hands_on_hips') return 6;
  if (anim === 'nod') return Math.floor(tick / 10) % 2 ? 7 : 0;
  if (anim === 'eyebrow') return 8;
  if (moving) return [1, 0, 2, 0][Math.floor(tick / 8) % 4];
  const t = tick % 260;
  if (t > 200 && t < 208) return 4;
  return Math.floor(tick / 36) % 2 ? 3 : 0;
}

/** Walk or idle frame for an NPC, ambient walker, or cat (E6). */
export function actorFrame(tick, moving, moveTicks = 0, isCat = false) {
  if (moving) return [1, 0, 2, 0][Math.floor((moveTicks || tick) / 8) % 4];
  if (isCat) return (tick % 240) > 150 ? 3 : 0;
  return Math.floor(tick / 42) % 3 === 0 ? 3 : 0;
}
