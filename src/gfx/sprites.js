// Characters, props, underground machinery, ambient life and item icons,
// packed into one atlas per palette.
//
// A sprite is `{ w, h, ax, ay, frames, paint(ctx, P, frame) }`. (ax, ay) is the
// point drawn at an actor's (x, y): the feet of a character, or the centre of
// the anchor tile for a prop.
import { createSurface } from './surface.js';
import { PALETTES, RAMPS, glasshouseFor } from './palette.js';
import { brush, disc, dither, foliage, hash, stamp } from './tiles.js';
import { drawText, measureText } from './font.js';

const GLINT = '#fffbe8';

/**
 * Where each phase's frames begin in the props that show the machine's symptoms: the pulse by day,
 * how the Change leaves them, and the saved night, when they are only a puddle, a fountain and so on.
 */
export const SYMPTOMS = {
  cistern: { day: 0, burp: 3, changed: 4, saved: 5 },
  puddle: { day: 0, changed: 4, saved: 5 },
  clocks: { stuck: 0, unison: 4, reach: 3, night: 11 },
  stools: { rest: 0, jitter: 1, corked: 3 },
  oven: { shimmer: 0, cold: 3, lit: 4 },
  bread: { day: 0, puffed: 1 },
};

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

const CHERYL_STANDING = [...HEAD_DOWN, ...BODY_DOWN, ...LEGS_DOWN[0]];
const SPLAYED = ['..kpppkkkkpppk..', '.kyyykk..kkyyyk.', '.kkkkk....kkkkk.'];
const quarterTurn = (rows) => [...rows[0]].map((_, x) => rows.map((row) => row[x]).reverse().join(''));
/** Out of the brass chute: 0 feet first, 1 to 3 head over heels by quarters, 4 sat on the floor. Feet or lowest edge at the anchor. */
const TUMBLE = [
  [...HEAD_DOWN, ...REACH_DOWN, ...SPLAYED], quarterTurn(CHERYL_STANDING), quarterTurn(quarterTurn(CHERYL_STANDING)),
  quarterTurn(quarterTurn(quarterTurn(CHERYL_STANDING))), [...HEAD_DOWN, ...BODY_DOWN, ...SPLAYED],
];

function paintTumble(ctx, P, frame) {
  const rows = TUMBLE[frame];
  stamp(ctx, rows, CHERYL, (24 - rows[0].length) / 2, 24 - rows.length);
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
    // Black-edged, and under the big glass.
    b(P.ink, 3, 8, 16, 9);
    b('#fdf4dc', 5, 9, 12, 6);
    b('#fffdf2', 5, 9, 12, 1);
    for (const [x, y, n] of [[5, 11, 3], [5, 13, 4], [15, 11, 2], [14, 13, 2]]) b('#927457', x, y, n);
    b(P.ink, 7, 0, 9, 13);
    b('#8fb4b8', 8, 1, 7, 11);
    b('#d6ecea', 8, 1, 5, 8);
    b('#ffffff', 8, 1, 7, 1);
    b('#ffffff', 9, 2, 1, 6);
    for (const [x, y] of [[11, 4], [13, 4], [12, 6], [10, 6]]) b('#6d98a0', x, y);
    b('#5f8790', 8, 10, 7, 2);
  }
}

function paintTrellisPost(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 6, 34);
  b(P.wood[2], 1, 0, 4, 33);
  b(P.wood[3], 1, 0, 1, 33);
  b(P.wood[1], 4, 0, 1, 33);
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

/** The basket on the wire, with something in it that catches the sun. (7, 0) is where it hangs. */
function paintWireBasket(ctx, P, frame, isEmpty) {
  const b = brush(ctx);
  b(P.ink, 6, 0, 3, 5);
  b(P.iron[3], 7, 0, 1, 4);
  for (const [x, y] of [[2, 7], [3, 5], [5, 4], [9, 4], [11, 5], [12, 7]]) b(P.ink, x - 1, y, 3, 3);
  for (const [x, y] of [[2, 7], [3, 6], [4, 5], [6, 4], [8, 4], [10, 5], [11, 6], [12, 7]]) b(P.wood[3], x, y);
  if (!isEmpty) {
    b(P.ink, 4, 4, 7, 7);
    b('#b9dcdc', 5, 5, 5, 6);
    b('#f2fffb', 5, 5, 2, 5);
  }
  b(P.ink, 0, 9, 15, 9);
  b(P.wood[2], 1, 10, 13, 6);
  b(P.wood[3], 1, 10, 13, 1);
  for (let y = 11; y < 16; y++) for (let x = 1 + (y % 2) * 2; x < 14; x += 4) b(y % 2 ? P.wood[3] : P.wood[1], x, y, 2, 1);
  b(P.wood[1], 2, 16, 11, 1);
  if (isEmpty) return;
  if (frame === 1 || frame === 3) b(GLINT, 5, 5, 3, 1);
  if (frame === 2) { b('#ffffff', 3, 5, 7, 1); b('#ffffff', 6, 2, 1, 7); }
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

/** West-facing brass wall tap mounted flush against the east limestone wall, with catch dish below. */
function paintTap(ctx, P, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  // Limestone wall pilaster mounted flush against the east stone wall (right edge).
  b(P.ink, 13, 2, 7, 29);
  b(s2, 14, 3, 5, 27);
  b(s3, 14, 3, 2, 26);
  b(s1, 17, 4, 2, 26);
  b(s3, 14, 3, 5, 1);
  // Blue-and-cream ceramic splashback strip facing west on the wall plate.
  b(P.sea[1], 14, 6, 4, 12);
  b(P.sea[3], 15, 7, 2, 10);
  b(P.sea[1], 15, 11, 2, 2);
  b(P.roof[3], 15, 11, 1, 1);
  // Brass mounting flange & west-facing curved spigot pipe.
  b(P.ink, 12, 11, 4, 7);
  b(P.brass[2], 13, 12, 2, 5);
  b(P.brass[3], 13, 12, 1, 4);
  // Cross-valve handle above the pipe.
  b(P.ink, 8, 8, 6, 3);
  b(P.brass[3], 9, 9, 4, 1);
  b(P.ink, 10, 10, 3, 3);
  b(P.brass[2], 11, 11, 1, 2);
  // Horizontal pipe body running west, turning down to nozzle.
  b(P.ink, 5, 12, 9, 4);
  b(P.brass[3], 6, 13, 7, 1);
  b(P.brass[2], 6, 14, 7, 1);
  b(P.ink, 4, 14, 4, 5);
  b(P.brass[2], 5, 14, 2, 4);
  b(P.brass[3], 5, 14, 1, 3);
  b(P.brass[1], 6, 16, 1, 2);
  // Low limestone catch trough & polished wet dish set on the paving against the wall foot.
  b(P.ink, 1, 24, 18, 9);
  b(s3, 2, 25, 16, 2);
  b(P.sea[0], 3, 26, 12, 3);
  b(P.sea[2], 4, 27, 10, 1);
  b(s2, 2, 28, 16, 3);
  b(s1, 2, 30, 16, 2);
  b(s0, 6, 29, 1, 2);
  b(s1, 15, 25, 3, 7);
  // Dripping water bead straight down from the west-facing spout into the dish.
  if (frame === 0) b(P.sea[3], 5, 19, 2, 1);
  if (frame === 1) { b(P.sea[3], 5, 20, 2, 2); b(GLINT, 5, 20); }
  if (frame === 2) { b(P.sea[2], 5, 23, 2, 2); b(GLINT, 5, 23); }
  if (frame === 3) { b(P.sea[3], 4, 27, 5, 1); b(GLINT, 3, 26); b(GLINT, 9, 26); }
}

/** A stone bowl on a stone foot, with water in it, and generally somebody small. */
function paintBasin(ctx, P, state, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  b(P.ink, 6, 25, 18, 6);
  b(s2, 7, 26, 16, 4);
  b(s3, 7, 26, 16, 1);
  b(s1, 7, 29, 16, 1);
  b(P.ink, 10, 15, 10, 11);
  b(s2, 11, 15, 8, 11);
  b(s3, 12, 16, 2, 10);
  b(s1, 16, 16, 3, 10);
  b(s0, 11, 25, 8, 1);
  disc(ctx, 15, 14, 14, 6, P.ink);
  disc(ctx, 15, 14, 13, 5, s1);
  b(s2, 6, 16, 9, 1);
  disc(ctx, 15, 11, 15, 7, P.ink);
  disc(ctx, 15, 11, 14, 6, s3);
  disc(ctx, 15, 12, 12, 4, s1);
  disc(ctx, 15, 11, 12, 4, P.ink);
  disc(ctx, 15, 11, 11, 3, P.sea[1]);
  disc(ctx, 15, 12, 9, 2, P.sea[2]);
  b(s1, 3, 12, 2, 1); // a chip, and some moss
  b(P.leaf[1], 5, 16, 3, 1);
  b(P.leaf[2], 21, 17, 3, 1);
  if (state === 'filled') {
    const r = 2 + frame * 2;
    const ring = frame === 3 ? P.sea[2] : P.sea[3];
    for (const s of [-1, 1]) b(ring, 14 + s * r - (s > 0 ? 0 : 1), 10, 1, 3);
    b(ring, 15 - (r >> 1), 9, r, 1);
    b(ring, 15 - (r >> 1), 13, r, 1);
    b(GLINT, [20, 21, 8, 9][frame], [10, 10, 12, 12][frame], 2, 1);
    // A sparrow on the rim, thinking about it.
    const dip = frame === 2 ? 1 : 0;
    b(P.ink, 21, 2 + dip, 6, 6);
    b(P.ink, 26, 4, 4, 3);
    b('#8a5a3a', 22, 3 + dip, 4, 4);
    b('#b98a5c', 22, 5 + dip, 3, 2);
    b('#5a3a28', 25, 5, 4, 1);
    b('#f4e4c1', 22, 4 + dip, 1, 1);
    b('#e8a13c', 20, 4 + dip, 1, 1);
    return;
  }
  // Up it goes, with nothing pulling it.
  for (let i = 0; i < 11; i++) {
    const w = i < 3 ? 9 - i * 2 : i > 8 ? 2 : 4;
    const x = 15 - (w >> 1) + Math.round(Math.sin(i / 2 + frame * 2.4) * Math.min(2, i / 3));
    b(P.ink, x - 1, 11 - i, w + 2, 1);
    b(P.sea[2], x, 11 - i, w, 1);
    b(P.sea[3], x, 11 - i, Math.max(1, w >> 1), 1);
  }
  for (const [x, y] of [[7, 4], [22, 3], [10, 1]]) b(frame ? GLINT : P.sea[3], x, y + frame, 2, 2);
}

/** Two hands wide, polished by nobody, and going down a great deal farther than a porch needs. */
function paintBrassPipe(ctx, P) {
  const b = brush(ctx);
  const [c0, c1, c2, c3] = P.brass;
  // Out of the box, round, and down.
  b(P.ink, 0, 3, 12, 11);
  b(P.ink, 3, 3, 10, 24);
  b(c2, 0, 4, 11, 9);
  b(c3, 0, 5, 8, 2);
  b(c1, 0, 11, 5, 2);
  b(c1, 4, 13, 8, 12);
  b(c2, 4, 13, 6, 12);
  b(c3, 5, 8, 2, 17);
  b(c0, 11, 6, 1, 19);
  for (const y of [14, 20]) { // collars
    b(P.ink, 2, y - 1, 12, 5);
    b(c2, 3, y, 10, 3);
    b(c3, 3, y, 10, 1);
    b(c1, 11, y + 1, 2, 2);
  }
  // A bolted flange, where it goes into the rock.
  disc(ctx, 8, 27, 8, 4, P.ink);
  disc(ctx, 8, 27, 7, 3, c1);
  disc(ctx, 8, 26, 7, 3, c2);
  b(P.ink, 3, 24, 10, 3);
  b(c2, 4, 23, 8, 3);
  b(c3, 5, 23, 2, 3);
  for (const x of [2, 13]) b(c3, x, 26, 1, 1);
}

/** Shoulders, neck and cap of an upright bottle, seen down through the top of the box. */
function paintCradled(b, ink, x, y, frame) {
  b(ink, x + 4, y, 6, 6);
  b(ink, x + 1, y + 5, 12, 8);
  b('#e8743e', x + 5, y + 1, 4, 2);
  b('#ffb070', x + 5, y + 1, 2, 1);
  b('#2fb068', x + 5, y + 3, 4, 3);
  b('#2fb068', x + 2, y + 6, 10, 7);
  b('#17794a', x + 10, y + 6, 2, 7);
  b('#8df5b4', x + 2, y + 6, 2, 7);
  b('#c8ffd0', x + 5, y + 3, 1, 3);
  b('#fdf4dc', x + 2, y + 9, 10, 4);
  b('#a84228', x + 4, y + 10, 6, 1);
  b('#43302f', x + 5, y + 11, 4, 1);
  if (frame === 1) b('#ffffff', x + 3, y + 7, 2, 1);
  if (frame === 2) { b('#ffffff', x + 1, y + 7, 5, 1); b('#ffffff', x + 3, y + 5, 1, 5); }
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
  '2': ['##.', '..#', '.#.', '#..', '###'], M: ['#.#', '###', '###', '#.#', '#.#'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  '0': ['###', '#.#', '#.#', '#.#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
};

function micro(ctx, text, x, y, color) {
  [...text].forEach((ch, i) => MICRO[ch] && stamp(ctx, MICRO[ch], { '#': color }, x + i * 4, y));
}

function paintColdbox(ctx, P, state, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const strap = (x, y, h) => {
    b(P.ink, x - 1, y, 6, h);
    b(P.iron[1], x, y + 1, 4, h - 2);
    b(P.iron[2], x, y + 1, 1, h - 2);
    b(P.iron[3], x + 1, y + 2, 1, 1);
    b(P.iron[3], x + 1, y + h - 3, 1, 1);
  };
  if (state !== 'glass') {
    b(P.ink, 0, 3, 40, 14);
    b(s3, 1, 4, 38, 11);
    b(s1, 36, 5, 3, 10);
    b(P.ink, 3, 5, 34, 9);
    if (state === 'open') {
      b('#174558', 4, 6, 32, 7);
      b('#205f70', 10, 6, 20, 7);
      paintCradled(b, P.ink, 13, 0, frame);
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
  // The lid: a clear pane in a brass rim, with nothing whatever between it and the bottle.
  b(P.ink, 0, 0, 40, 17);
  b(s3, 1, 1, 38, 15);
  b(s1, 1, 14, 38, 2);
  b(P.ink, 3, 0, 34, 16);
  b(P.brass[2], 4, 1, 32, 14);
  b(P.brass[3], 4, 1, 32, 1);
  b(P.brass[3], 4, 1, 1, 14);
  b(P.brass[0], 5, 2, 30, 12);
  b('#174558', 6, 2, 28, 12);
  b('#2a7484', 11, 2, 18, 12);
  paintCradled(b, P.ink, 13, 1, [0, 0, 0, 1, 2, 1][frame]);
  for (let i = 0; i < 11; i++) {
    b('rgba(255,255,255,0.45)', 11 - (i >> 1), 2 + i, 2, 1);
    b('rgba(255,255,255,0.3)', 33 - (i >> 1), 2 + i, 1, 1);
  }
  b(P.ink, 1, 17, 38, 13);
  b(s2, 2, 17, 36, 12);
  b(s0, 2, 17, 36, 1);
  b(s1, 2, 27, 36, 2);
  b(P.ink, 4, 18, 32, 9);
  b(P.brass[3], 5, 19, 30, 7);
  b('#fff0c0', 5, 19, 30, 1);
  micro(ctx, 'BALLAST', 7, 20, P.brass[0]);
}

function paintGate(ctx, P, state) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const open = state === 'open' || state === 'ajar';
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
    if (state === 'ajar') { // on their way: the bars still show, bunched up
      for (const x of [15, 18, 21, 30, 33, 36]) {
        b(P.ink, x - 1, 10, 3, 25);
        b(P.iron[2], x, 11, 1, 23);
      }
      for (const x of [14, 29]) for (const y of [14, 31]) b(P.ink, x, y, 9, 2);
      return;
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
  if (state === 'burst') { // two loose ends, and nothing between them
    for (const [x, s] of [[14, 1], [36, -1]]) {
      for (let i = 0; i < 6; i++) {
        b(P.ink, x + s * (i >> 1) - 1, 17 + i * 2, 4, 4);
        b(i & 1 ? '#a84228' : '#d98a55', x + s * (i >> 1), 18 + i * 2, 2, 2);
      }
    }
    return;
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
  const { burp: BURP, changed, saved } = SYMPTOMS.cistern;
  const burp = frame === BURP;
  const holding = frame === changed;
  const quiet = frame >= saved;
  // Wide octagonal limestone basin
  disc(ctx, 32, 34, 30, 16, P.ink);
  disc(ctx, 32, 33, 29, 15, s1);
  disc(ctx, 32, 29, 30, 15, P.ink);
  disc(ctx, 32, 29, 29, 14, s3);
  disc(ctx, 32, 29, 25, 11, P.ink);
  disc(ctx, 32, 29, 24, 10, P.sea[1]);
  disc(ctx, 32, 28, 22, 8, P.sea[2]);
  // Sparkling water ripples in basin
  if (holding) {
    // One held note: rings that stand where they are.
    for (const [r, h] of [[20, 7], [15, 5]]) {
      disc(ctx, 32, 28, r, h, P.sea[3]);
      disc(ctx, 32, 28, r - 1, h - 1, P.sea[1]);
    }
  } else if (quiet) {
    // The Moon is in there with the coins.
    disc(ctx, 45, 31, 4, 2, '#eef6ff');
    b('#b8d8f0', 42, 33, 6, 1);
    b('#ffe39a', 25, 34, 1, 1);
    b('#ffe39a', 36, 35, 1, 1);
  } else {
    const r = 6 + (frame % 3) * 5;
    disc(ctx, 32, 29, r, Math.max(2, r >> 1), P.sea[3]);
    disc(ctx, 32, 29, Math.max(1, r - 2), Math.max(1, (r - 2) >> 1), P.sea[2]);
  }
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
  } else if (quiet) {
    // A thread of plain water, straight down from the snout.
    const drip = frame - saved;
    b(P.sea[3], 21, 18, 1, 9);
    b('#ffffff', 21, 19 + drip * 4, 1, 2);
    b(P.sea[3], 19 - drip, 27, 5 + drip * 2, 1);
  } else if (!holding) {
    const dy = frame % 2;
    b(P.sea[3], 20, 16 + dy, 4, 2);
    b(P.sea[3], 18, 18, 3, 4);
    b(GLINT, 18, 22 + dy, 3, 3);
    b(P.sea[3], 16, 26, 6, 2);
  }
}

/** The hatch art, from the cold-box's own corner. The box is drawn at (HATCH.x, HATCH.y) in the sprite. */
const HATCH = { x: 18, y: 30, w: 76, h: 60, frames: 20 };
const RISEN = 16; // frames of travel; the rest are the tray at the top, smoking gently

/** Dispatch Hatch No. 0 bringing the bottle back: shutter, brass lid, cold mist, and up she comes. */
function paintHatchRise(ctx, P, frame, bottle) {
  const { x: ox, y: oy } = HATCH;
  const b = brush(ctx, ox, oy);
  const t = Math.min(1, frame / (RISEN - 1));
  const ease = (from, to) => { const k = Math.max(0, Math.min(1, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
  const [b0, b1, b2, b3] = P.brass;
  const cx = 24;
  const cy = 10;
  ctx.save();
  ctx.translate(ox, oy);
  paintColdbox(ctx, P, 'shutter', 0);
  ctx.restore();

  // The slats run back to the left and leave the brass collar in its recess.
  const slid = Math.round(ease(0, 0.22) * 32);
  b('#0b1420', 36 - slid, 6, slid, 7);
  if (slid > 26) {
    disc(ctx, ox + cx, oy + cy, 14, 5, P.ink);
    disc(ctx, ox + cx, oy + cy, 13, 4, (x, y) => (y < -2 || x < -9 ? b3 : x > 8 ? b1 : b2));
    disc(ctx, ox + cx, oy + cy, 11, 3, '#07131c');
    disc(ctx, ox + cx, oy + cy, 8, 2, '#1d7a91');
    // The lid parts down the middle, a 0 on it.
    const gap = Math.round(ease(0.2, 0.42) * 11);
    disc(ctx, ox + cx, oy + cy, 11, 3, (x, y) => (Math.abs(x + 0.5) < gap ? null : y < -1 ? b3 : y > 1 ? b1 : b2));
    if (gap < 3) { b(b0, cx - 2, cy - 2, 4, 4); b(b3, cx - 1, cy - 1, 2, 2); }
  }

  const mist = (list, alpha) => {
    for (const [dx, dy, r] of list) {
      disc(ctx, ox + cx + dx, oy + cy + dy, r + 1, Math.max(1, Math.round(r * 0.7)), (x, y) => (dither(x + 32, y + 32) < 0.55 ? `rgba(150,226,240,${alpha * 0.7})` : null));
      disc(ctx, ox + cx + dx - 1, oy + cy + dy - 1, r, Math.max(1, Math.round(r * 0.55)), `rgba(214,250,255,${alpha})`);
      disc(ctx, ox + cx + dx - 1, oy + cy + dy - 2, Math.max(1, r - 2), Math.max(1, Math.round(r * 0.3)), `rgba(255,255,255,${alpha})`);
    }
  };
  // Puffs leave the rim in turn, roll outward and curl up at the ends.
  const puffs = (front) => Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const age = frame < RISEN ? (frame - 4 - i * 0.8) / 11 : ((frame - RISEN) / 4 + i * 0.3) % 1;
    if (age <= 0 || age > 1 || (i % 4 < 2) !== front) return null;
    const out = side * (6 + age * (front ? 22 : 17) + (i % 3));
    const lift = front ? 3 - age * age * 7 : -2 - age * 12 - (i % 3) * 2;
    return [Math.round(out), Math.round(lift), Math.max(1, Math.round((frame < RISEN ? 5 : 3) * Math.sin(Math.PI * (0.2 + age * 0.75))))];
  }).filter(Boolean);
  mist(puffs(false), 0.55);

  // The tray on its piston, cut off by the collar until it clears it.
  const up = Math.round(ease(0.32, 0.95) * 37);
  if (up > 0) {
    const tray = cy + 24 - up;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + cx - 14, 0, 28, oy + cy + 2);
    ctx.clip();
    b(P.ink, cx - 4, tray, 8, 40); b(b1, cx - 3, tray, 6, 40); b(b3, cx - 2, tray, 1, 40);
    disc(ctx, ox + cx, oy + tray + 1, 10, 4, P.ink);
    disc(ctx, ox + cx, oy + tray + 1, 9, 3, b1);
    disc(ctx, ox + cx, oy + tray, 9, 3, (x, y) => (y < -1 || x < -5 ? b3 : b2));
    if (bottle) paintRisingBottle(brush(ctx, ox + cx, oy + tray), P.ink, frame);
    ctx.restore();
    // The front of the collar, over whatever is still inside it.
    if (tray > cy - 4) disc(ctx, ox + cx, oy + cy, 13, 4, (x, y) => (y > 1 ? (x < -4 ? b3 : x > 6 ? b1 : b2) : null));
  }
  mist(puffs(true), 0.6);
}

/** Margo's 1974, furred with frost, a brass tag on its neck. (0, 0) is the middle of its foot. */
function paintRisingBottle(b, ink, frame) {
  b(ink, -5, -14, 11, 15);
  b(ink, -4, -16, 9, 3);
  b(ink, -3, -23, 6, 9);
  b('#d96b43', -2, -24, 4, 3);
  b('#f6a878', -2, -24, 2, 1);
  b('#3fb873', -2, -21, 4, 6);
  b('#3fb873', -3, -15, 7, 2);
  b('#3fb873', -4, -13, 9, 13);
  b('#1f7a4c', 3, -13, 2, 13);
  b('#c8ffd8', -1, -21, 1, 6);
  b('#a2f2c0', -4, -13, 2, 13);
  b('#f4fffa', -4, -13, 1, 5);
  for (const [x, y] of [[-2, -14], [1, -15], [3, -13], [-3, -1], [0, -2], [2, -1], [4, -3]]) b('#e6fff4', x, y); // frost
  b('#fdf4dc', -4, -10, 9, 7);
  b('#dfc394', 4, -10, 1, 7);
  b('#a84228', -2, -8, 5, 1);
  b('#43302f', 0, -6, 1, 2);
  b('#f0962a', -3, -6, 2, 2); // the quince
  b('#3f8a38', 2, -6, 2, 1); // and the rosemary
  b('#3f8a38', 3, -7, 1, 3);
  // A small glass, standing by it as if it had never been anywhere else.
  b(ink, 5, -9, 6, 10);
  b('#cfeeec', 6, -8, 4, 8);
  b('#ffffff', 6, -8, 1, 6);
  b('#c0392b', 8, -5, 1, 2);
  // The tag of 1866, on its string, turning a little as it comes.
  b('#f0cc98', -2, -18, 5, 1);
  b(ink, 4, -19, 8, 7);
  b('#e6b24a', 5, -18, 6, 5);
  b('#ffe9a0', 5, -18, 6, 1);
  b('#8a5a22', 7, -16, 3, 1);
  b('#8a5a22', 7, -14, 2, 1);
  const glint = frame % 4;
  if (glint === 1 || glint === 2) {
    b('#ffffff', 10, -20, 1, 5);
    b('#ffffff', 8, -18, 5, 1);
    if (glint === 2) { b('#fff6d0', 10, -21, 1, 7); b('#fff6d0', 7, -18, 7, 1); }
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
  if (frame === SYMPTOMS.puddle.changed) {
    // Flat and copper, like a dropped coin.
    b(P.sea[3], 8, 6, 9, 1);
    b(P.sea[3], 11, 5, 4, 1);
  } else if (frame >= SYMPTOMS.puddle.saved) {
    // Not a ring on it: just the Moon, and now and then a glint off its edge.
    const wink = frame - SYMPTOMS.puddle.saved;
    disc(ctx, 17, 7, 3, 2, '#d6ecff');
    b('#ffffff', 16, 6, 2, 1);
    b(wink ? '#ffffff' : '#8fb4dc', 14, 10, 5, 1);
  } else if (frame > 0) {
    const rx = frame * 3 + 1;
    const ry = Math.max(1, Math.round(rx * 0.45));
    disc(ctx, 14, 8, rx, ry, P.sea[3]);
    if (rx > 2) disc(ctx, 14, 8, rx - 2, Math.max(1, ry - 1), P.sea[1]);
    b(GLINT, 14 - rx + 1, 8, 2, 1);
  } else {
    b(P.sea[3], 10, 7, 5, 1);
  }
}

/** Olive-Seller market stall with raised canopy, olive bowls & brass balance scale. */
function paintOliveStall(ctx, P, hasBrassWeight) {
  const b = brush(ctx);
  // Subtle ground shadow beneath stall counter & poles
  b(P.shadow, 2, 46, 48, 2);
  // Tall wooden canopy poles on outer left/right (frames clearly around the seller)
  for (const x of [2, 46]) {
    b(P.ink, x, 7, 4, 39);
    b(P.wood[2], x + 1, 7, 2, 38);
    b(P.wood[3], x + 1, 7, 1, 38);
  }
  // Scalloped green-and-cream stall canopy valance high at top (clears seller's head)
  b(P.ink, 0, 0, 52, 7);
  for (let x = 1; x < 51; x += 6) {
    const cream = ((x / 6) | 0) & 1;
    b(cream ? '#fbf0d2' : P.leaf[1], x, 1, 6, 5);
    b(cream ? P.stone[2] : P.leaf[2], x, 1, 6, 2);
    b(P.ink, x + 1, 7, 4, 1);
    b(cream ? P.stone[2] : P.leaf[0], x + 2, 6, 2, 1);
  }
  // Wooden counter & paneled front (starts below seller's boots at y=31)
  b(P.ink, 1, 31, 50, 16);
  b(P.wood[1], 2, 32, 48, 14);
  b(P.wood[2], 2, 32, 48, 4);
  b(P.wood[3], 2, 32, 48, 1);
  // Recessed wooden slats on counter apron
  for (const sx of [5, 19, 33]) {
    b(P.wood[0], sx, 38, 12, 6);
    b(P.wood[1], sx + 1, 39, 10, 4);
    b(P.wood[2], sx + 1, 39, 10, 1);
  }
  // Three bowls of glistening green & black olives nestled along the counter top (y>=31)
  for (const [bx, col] of [[10, P.leaf[2]], [21, '#3b2434'], [31, P.leaf[3]]]) {
    disc(ctx, bx, 34, 5, 2, P.ink);
    disc(ctx, bx, 34, 4, 2, P.roof[2]);
    disc(ctx, bx, 33, 3, 1, col);
    b('#fffbe8', bx - 1, 32, 1, 1);
  }
  // Brass balance scale on right end of counter (clear of seller center)
  b(P.ink, 40, 22, 3, 11);
  b(P.brass[2], 41, 23, 1, 9);
  b(P.ink, 36, 23, 11, 2);
  b(P.brass[3], 37, 23, 9, 1);
  b(P.brass[1], 37, 25, 1, 3);
  b(P.brass[1], 45, 25, 1, 3);
  b(P.brass[2], 36, 28, 4, 2);
  b(P.brass[2], 43, 28, 4, 2);
  // The famous 1 kg weight on the right pan: gleaming gold Meridian brass vs dull grey lead!
  if (hasBrassWeight) {
    b(P.ink, 43, 24, 5, 5);
    b(P.brass[3], 44, 25, 3, 3);
    b('#ffffff', 44, 25, 1, 1);
  } else {
    b(P.ink, 43, 25, 4, 4);
    b(P.iron[2], 44, 26, 2, 2);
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
  ctx.fillStyle = 'rgba(26,20,42,0.28)';
  ctx.fillRect(0, 0, 144, 108);
  // Scalloped south shadow edge echoing the awning valance over the quartz compass.
  for (let x = 1; x < 143; x += 8) {
    ctx.fillRect(x + 1, 108, 6, 3);
    ctx.fillRect(x + 2, 111, 4, 1);
  }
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

/** Wooden polish kiosk with sliding brass-polish wax tin, front paneling, lower shelf & legs. */
function paintWaxKioskBody(ctx, P) {
  const b = brush(ctx);
  // Ground shadow under legs & shelf
  b(P.shadow, 2, 25, 20, 3);
  // Four sturdy wooden legs & lower shelf
  for (const lx of [2, 18]) {
    b(P.ink, lx, 20, 4, 7);
    b(P.wood[1], lx + 1, 20, 2, 6);
    b(P.wood[2], lx + 1, 20, 1, 5);
  }
  b(P.ink, 5, 22, 14, 3);
  b(P.wood[1], 5, 23, 14, 1);
  // Folded rag & spare polish pot on lower shelf
  b(P.stucco[3], 7, 21, 5, 2);
  b(P.brass[2], 14, 20, 3, 2);
  // Main paneled counter cabinet
  b(P.ink, 1, 6, 22, 16);
  b(P.wood[1], 2, 7, 20, 14);
  b(P.wood[2], 2, 7, 20, 4);
  b(P.wood[3], 2, 7, 20, 1);
  // Recessed front panel with molding & brass corner studs
  b(P.wood[0], 4, 12, 16, 8);
  b(P.wood[1], 5, 13, 14, 6);
  b(P.wood[2], 5, 13, 14, 1);
  b(P.brass[3], 5, 13, 1, 1);
  b(P.brass[3], 18, 13, 1, 1);
  b(P.brass[3], 5, 18, 1, 1);
  b(P.brass[3], 18, 18, 1, 1);
}

function paintWaxKiosk(ctx, P, frame) {
  paintWaxKioskBody(ctx, P);
  const b = brush(ctx);
  // Sliding red-and-brass polish tin on top!
  const tx = 5 + frame * 3;
  b(P.ink, tx, 3, 6, 5);
  b(P.vermilion[1], tx + 1, 4, 4, 3);
  b(P.brass[3], tx + 1, 4, 4, 1);
}

/** Changed-phase polish kiosk: empty counter top with the red-and-gold polish tin fallen on the paving beside it. */
function paintWaxKioskFallen(ctx, P) {
  paintWaxKioskBody(ctx, P);
  const b = brush(ctx);
  b(P.shadow, 23, 25, 8, 3);
  // Tipped red-and-gold polish tin lying on its side beside the east leg.
  b(P.ink, 24, 21, 7, 5);
  b(P.vermilion[1], 25, 22, 4, 3);
  b(P.vermilion[2], 25, 22, 4, 1);
  b(P.brass[3], 29, 22, 1, 3);
  b('#fff0c0', 29, 22, 1, 1);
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

// --- Terriers ----------------------------------------------------------------------
// k ink, m coat, l light coat, d ears and saddle, w beard and socks, n nose, e eye, t tongue.
// All of them look left, at the flagstone; the tail and the legs are drawn over these.
const TERRIER_SIDE = [
  '..kk.kk...........',
  '.kddkddk..........',
  '.kddmddmk.........',
  '.kmmllmmmk........',
  'kklemmmmmk........',
  'nnllmmmddkkkkkkk..',
  'kwllwmmddmdddddmk.',
  '.kwwwlmmmmddddmmk.',
  '..kwwkmmmmmdmmmmk.',
  '...kkkwmmmmmmmmk..',
  '.....kwwmmmmmmmmk.',
  '.....kwlkllklmmmk.',
];
// The same dog with his ears folded over.
const TERRIER_FLOPPY = [
  '..................',
  '...kkkkkk.........',
  '..kmmmmddk........',
  '.kmlmmmdddk.......',
  'kklemmmdddk.......',
  'nnllmmmkddkkkkkk..',
  ...TERRIER_SIDE.slice(6),
];
const TERRIER_FRONT = [
  '..kk.....kk..',
  '.kddk...kddk.',
  '.kddkkkkkddk.',
  '.kdmmmlmmmdk.',
  '..kmmmlmmmk..',
  '..kmemlmemk..',
  '.kmllnnnllmk.',
  '.kwllnnnllwk.',
  '..kwwwkwwwk..',
  '..kkwtttwkk..',
  '...kkwtwkk...',
  '..kmmwwwmmk..',
  '.kdmmwwwmmdk.',
  '.kdmmlwlmmdk.',
  '.kmmlklklmmk.',
  '.kmlwkwkwlmk.',
  '..kkkk.kkkk..',
];
const TERRIER_ASLEEP = [
  '..kk.kk...........',
  '.kddkddkkkkkkkk...',
  '.kdmmmmdmmdddddk..',
  'kklmmmmmddddddmmk.',
  'nnlkkmmmkmmmdmmmmk',
  'kwllwmmkmmmmmmmdmk',
  '.kwwwwkwwkmmmkddmk',
  '..kkkkkkkkkkkkkkk.',
];
const COATS = [
  { m: '#a8683a', l: '#d69a5e', d: '#6e3e22', w: '#f2d6a4' }, // warm brown
  { m: '#d8b27a', l: '#f2d8a4', d: '#a87a46', w: '#fff3d6' }, // tan
  { m: '#8c7f74', l: '#b8aa9a', d: '#544a46', w: '#e6dccc' }, // grey-brown
].map((coat) => ({ ...coat, k: '#261e24', n: '#1a1418', e: '#1a1418', t: '#e0705e' }));

/** One terrier on his feet, with (x, y) his ground line's left end. */
function paintTerrier(ctx, rows, coat, x, y, { step = 0, wag = 0 } = {}) {
  const b = brush(ctx, x, y);
  // Far legs, tail, body, near legs.
  for (const lx of [8 - step, 12 + step]) { b(coat.k, lx - 1, -4, 4, 4); b(coat.d, lx, -4, 2, 3); }
  const tip = [16, 18][wag];
  b(coat.k, 14, -12, 4, 4);
  b(coat.k, tip - 1, -15, 4, 5);
  b(coat.m, 15, -11, 2, 3);
  b(coat.m, tip, -14, 2, 4);
  b(coat.l, tip, -14, 1, 2);
  stamp(ctx, rows, coat, x, y - 15);
  for (const lx of [6 + step, 14 - step]) { b(coat.k, lx - 1, -4, 4, 4); b(coat.m, lx, -4, 2, 2); b(coat.w, lx, -2, 2, 1); }
}

// Compact daytime standing terriers (14x11) so all three fit on the Bell-Tower steps with zero overlap.
const TERRIER_DAY = [
  '.kk.kk........',
  'kddkddk.......',
  'kdmllmdk......',
  'klemmmmk......',
  'nnllmmddkkkkk.',
  'kwlwmmdmddddmk',
  '.kwwlmmmdddmmk',
  '..kwkmmmdmmmmk',
  '...kkmmmmmmmmk',
  '....kwlklklmmk',
  '....kkkkkkkkkk',
];
const TERRIER_DAY_FLOPPY = [
  '..............',
  '..kkkkk.......',
  '.kmmmddk......',
  'klemmdddk.....',
  'nnllmkddkkkkk.',
  ...TERRIER_DAY.slice(5),
];

/** Compact standing terrier on the steps, with (x, y) his ground line's left end (17x14 total incl. tail & 4 paws). */
function paintDayTerrier(ctx, rows, coat, x, y, { step = 0, wag = 0 } = {}) {
  const b = brush(ctx, x, y);
  // Far paws (dark), wagging tail, body stamp, near paws (light socks) -- all 4 feet clearly separated on the stone.
  for (const lx of [6 - step, 10 + step]) { b(coat.k, lx - 1, -3, 3, 3); b(coat.d, lx, -3, 1, 2); }
  const tip = wag ? 15 : 14;
  b(coat.k, 12, -10, 3, 4);
  b(coat.k, tip - 1, -12, 3, 4);
  b(coat.m, 13, -9, 1, 2);
  b(coat.l, tip, -11, 1, 3);
  stamp(ctx, rows, coat, x, y - 13);
  for (const lx of [4 + step, 12 - step]) { b(coat.k, lx - 1, -3, 3, 3); b(coat.m, lx, -3, 1, 1); b(coat.w, lx, -2, 1, 1); }
}

/** Three scruffy little terriers: on the stairs all three face west toward the flagstone; later, two sleep and one keeps watch. */
function paintTerriers(ctx, P, resting, frame) {
  const b = brush(ctx);
  const shade = (x, y, r) => disc(ctx, x, y, r, 2, P.shadow);
  const [brown, tan, grey] = COATS;
  const sitting = (coat, x, y, wag) => {
    b(coat.k, x + (wag ? 11 : 10), y - 7, 5, 4);
    b(coat.k, x + (wag ? 13 : 12), y - 9, 4, 4);
    b(coat.m, x + 10, y - 6, wag ? 5 : 4, 2);
    b(coat.l, x + (wag ? 14 : 13), y - 8, 2, 3);
    stamp(ctx, TERRIER_FRONT, coat, x, y - 17);
  };
  if (resting) {
    const breath = frame ? 1 : 0;
    shade(13, 25, 9); shade(35, 26, 9);
    sitting(tan, 17, 18, frame);
    for (const [coat, x, y, flip] of [[grey, 4, 25, false], [brown, 26, 26, true]]) {
      stamp(ctx, TERRIER_ASLEEP, coat, x, y - 8, flip);
      b(coat.l, x + (flip ? 5 : 10), y - 7 + breath, 3, 1); // the ribs rise and fall
    }
    return;
  }
  const beat = [0, 1, 0, 1][frame];
  const hop = [0, 1, 1, 0][frame];
  // Three clearly separated silhouettes across the stair landing with open step cobble between every pair.
  shade(10, 15, 7); shade(34, 22, 7); shade(12, 32, 7);
  paintDayTerrier(ctx, TERRIER_DAY, brown, 2, 15, { step: beat, wag: frame < 2 ? 0 : 1 });
  paintDayTerrier(ctx, TERRIER_DAY, tan, 26, 22, { step: 1 - beat, wag: 1 - beat });
  paintDayTerrier(ctx, TERRIER_DAY_FLOPPY, grey, 4, 32 - hop, { step: frame === 2 ? 1 : 0, wag: beat });
  if (beat) for (const [x, y, n] of [[0, 4, 2], [23, 12, 2], [1, 21, 2]]) b('#fffbe8', x, y, n, 1); // crisp yaps
}

/** Bell-Tower heavy door (closed with DANGER WHALE sign, open P2 brass chute, or saved-night SHH. WHALE. sign). */
function paintTowerDoor(ctx, P, mode) {
  const b = brush(ctx);
  b(P.ink, 2, 2, 32, 30);
  b(P.stone[2], 3, 3, 30, 28);
  b(P.ink, 6, 6, 24, 26);
  if (mode !== true) {
    b(P.wood[1], 7, 7, 22, 24);
    for (let x = 11; x < 29; x += 4) b(P.wood[0], x, 7, 1, 24);
    b(P.iron[1], 7, 13, 22, 2);
    b(P.iron[1], 7, 24, 22, 2);
    if (mode === 'shh') {
      // Saved-night small white hand-lettered note pinned to the closed door: SHH. WHALE.
      b(P.ink, 10, 14, 16, 10);
      b('#fffdf2', 11, 15, 14, 8);
      b('#e6dec8', 11, 22, 14, 1);
      b(P.brass[3], 17, 14, 2, 1); // brass pin at top
      b('#2c3c5a', 13, 17, 9, 1);  // SHH.
      b('#261e24', 12, 20, 11, 1); // WHALE.
      return;
    }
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

/** What the clocks are doing in a frame: how far the pendulums are out, and where the hands point. */
function clockwork(frame) {
  const { unison, reach, night } = SYMPTOMS.clocks;
  // Degrees clockwise from twelve. By day and through the Change it is 3:14; on the saved night, 10:05.
  if (frame >= night) return { swing: frame - night - 1, hour: 302, minute: 30 };
  if (frame >= unison) return { swing: frame - unison - reach, hour: 97, minute: 84, isUnison: true };
  return { swing: [0, -1, 0, 1][frame], hour: 97, minute: 84 };
}

/** A clock hand from (x, y), `length` pixels long and `thick` across. */
function clockHand(b, color, x, y, degrees, length, thick = 1) {
  const a = (degrees * Math.PI) / 180;
  for (let i = 0; i <= length; i++) b(color, x + Math.round(Math.sin(a) * i), y - Math.round(Math.cos(a) * i), thick, thick);
}

/**
 * The clockmaker's frontage: a great enamel dial, off centre and geared to nothing in particular, over
 * his wall of clocks, with a smaller one hung out on an iron bracket. They all tell the same time.
 */
function paintClockFront(ctx, P, frame) {
  const b = brush(ctx);
  const cobalt = ['#16245c', '#2c4aa8', '#6f94e8'];
  const { swing: out, hour, minute } = clockwork(frame);
  const swing = Math.sign(out);
  // The eccentric: a brass wheel behind the dial, a tooth further on each frame.
  const [gx, gy] = [44, 32];
  for (let i = 0; i < 10; i++) {
    const a = ((i + frame / 4) / 10) * Math.PI * 2;
    const [tx, ty] = [gx - 1 + Math.round(Math.cos(a) * 9), gy - 1 + Math.round(Math.sin(a) * 9)];
    b(P.ink, tx - 1, ty - 1, 4, 4);
    b(P.brass[3], tx, ty, 2, 2);
  }
  disc(ctx, gx, gy, 9, 9, P.ink);
  disc(ctx, gx, gy, 8, 8, (x, y) => (Math.hypot(x, y) < 3.4 ? P.brass[0] : x + y < -3 ? P.brass[3] : P.brass[2]));
  // Wall-mounted iron anchor plate & bolted flange securing the bracket to the stone cliff wall behind.
  b(P.ink, 33, 1, 6, 14);
  b(P.iron[1], 34, 2, 4, 12);
  b(P.iron[3], 35, 3, 2, 2);
  b(P.iron[3], 35, 10, 2, 2);
  // The bracket, its scroll, and the clock that hangs from it.
  b(P.ink, 34, 3, 22, 4);
  b(P.iron[2], 35, 4, 20, 1);
  for (const [x, y] of [[41, 7], [42, 9], [40, 10], [38, 11]]) b(P.ink, x, y, 3, 2);
  b(P.iron[2], 39, 10, 2, 1);
  b(P.iron[2], 41, 8, 2, 1);
  b(P.ink, 48 + swing, 7, 3, 3);
  disc(ctx, 49 + swing, 15, 7, 7, P.ink);
  disc(ctx, 49 + swing, 15, 6, 6, P.brass[3]);
  disc(ctx, 49 + swing, 15, 4, 4, '#fffdf2');
  clockHand(b, P.ink, 49 + swing, 15, minute, 3);
  clockHand(b, P.ink, 49 + swing, 15, hour, 2);
  // The great dial.
  const [cx, cy] = [22, 22];
  disc(ctx, cx, cy, 22, 22, P.ink);
  disc(ctx, cx, cy, 21, 21, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    if (r > 18) return x + y < -8 ? '#fff0c0' : x + y < 12 ? P.brass[3] : P.brass[1];
    if (r > 17) return P.ink;
    if (r > 11.5) return x + y < -12 ? cobalt[2] : x + y < 14 ? cobalt[1] : cobalt[0];
    return r > 10.5 ? P.brass[2] : '#fffdf2';
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b(i % 3 ? '#fffdf2' : '#ffd86a', cx - 1 + Math.round(Math.cos(a) * 14), cy - 1 + Math.round(Math.sin(a) * 14), 2, 2);
  }
  // A small moon dial, well off centre.
  disc(ctx, cx - 3, cy + 5, 4, 4, cobalt[1]);
  disc(ctx, cx - 3, cy + 5, 2, 2, '#ffd86a');
  disc(ctx, cx - 2, cy + 4, 1, 1, cobalt[1]);
  clockHand(b, P.ink, cx, cy - 1, hour, 7, 2);
  clockHand(b, P.ink, cx, cy - 1, minute, 15);
  clockHand(b, P.ink, cx, cy - 1, minute, 10, 2);
  b('#d94130', cx - 1, cy - 2, 3, 3);
  ctx.save();
  ctx.translate(4, 42);
  paintClockWall(ctx, P, frame);
  ctx.restore();
}

/** What the great dial does to the paving: a run of smooth slabs, and its shadow across them. */
function paintClockShade(ctx, P, isNight) {
  const [cx, cy] = [42, 24];
  disc(ctx, cx, cy, 42, 24, (x, y) => {
    const r = Math.hypot((x + 0.5) / 42, (y + 0.5) / 24);
    return r > 0.86 && dither(x + 64, y + 64) < (r - 0.86) / 0.14 ? null : P.paving[2];
  });
  disc(ctx, cx, cy, 31, 18, P.paving[0]);
  disc(ctx, cx, cy, 28, 16, P.paving[1]);
  const b = brush(ctx);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b(P.paving[0], cx - 1 + Math.round(Math.cos(a) * 24), cy + Math.round(Math.sin(a) * 13), 3, 1);
  }
  const { hour, minute } = clockwork(isNight ? SYMPTOMS.clocks.night : 0);
  const hand = (degrees, n) => {
    const a = (degrees * Math.PI) / 180;
    for (let i = 0; i <= n; i++) b(P.paving[0], cx + Math.round(Math.sin(a) * i), cy - 1 - Math.round(Math.cos(a) * i * 0.58), 2, 2);
  };
  hand(hour, 11);
  hand(minute, 20);
}

/** A market pitch in striped canvas: two gables, a scalloped valance, and a pole at each front corner. */
function paintMarketPitch(ctx, P, [dark, mid, light]) {
  const b = brush(ctx);
  const [w, eave, foot] = [52, 27, 50];
  const cream = [P.stucco[1], P.stucco[3], '#fffdf2'];
  for (const x of [2, w - 6]) {
    b(P.ink, x, eave, 4, foot - eave);
    b(P.wood[2], x + 1, eave, 2, foot - eave - 1);
    b(P.wood[3], x + 1, eave, 1, foot - eave - 1);
  }
  b(P.shadow, 6, eave + 5, w - 12, 5);
  for (let x = 0; x < w; x++) {
    const gable = Math.abs((x % 26) - 12.5);
    const top = 2 + Math.floor(gable * 0.72);
    const [d, m, l] = Math.floor(x / 5.2) % 2 ? cream : [dark, mid, light];
    const isEdge = x === 0 || x === w - 1;
    b(P.ink, x, top - 1, 1, eave - top + 2);
    if (isEdge) continue;
    // Each gable is lit on its west side and shaded on its east.
    b((x % 26) < 13 ? m : d, x, top, 1, eave - top - 1);
    b(l, x, top, 1, 2);
    const scallop = Math.floor(x % 5.2) === 0 ? 3 : 6;
    b(P.ink, x, eave - 1, 1, scallop + 2);
    b(m, x, eave, 1, scallop);
    b(d, x, eave + scallop - 1, 1, 1);
  }
  for (const x of [12, 38]) { b(P.ink, x - 1, 0, 4, 3); b(P.brass[3], x, 0, 2, 2); }
  // The day's strings of garlic and peppers, hung clear of the counter.
  for (const [x, color] of [[12, '#fffdf2'], [25, '#d94130'], [38, '#ffc83c']]) {
    b(P.ink, x - 1, eave + 5, 4, 7);
    for (let i = 0; i < 3; i++) b(color, x + (i % 2), eave + 6 + i * 2, 1, 1);
    b(color, x, eave + 7, 2, 2);
  }
}

/** Aldo's wall of 42 clocks: stuttering by day, one great swing during the Change, and at peace after it. */
function paintClockWall(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 0, 2, 52, 30);
  b(P.wood[0], 1, 3, 50, 28);
  b(P.wood[1], 2, 4, 48, 26);
  const { swing, hour, minute, isUnison } = clockwork(frame);
  // Nine visible ornate brass clock faces & swinging pendulums
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = 6 + col * 10;
      const cy = 9 + row * 12;
      disc(ctx, cx, cy, 4, 4, P.brass[2]);
      disc(ctx, cx, cy, 3, 3, '#fffdf2');
      clockHand(b, P.ink, cx, cy, minute, 2);
      clockHand(b, P.ink, cx, cy + (hour < 180 ? 1 : 0), hour, 1);
      // Pendulum and bob beneath
      if (isUnison) for (const [k, y] of [[0.4, 4], [0.8, 5]]) b(P.brass[2], cx + Math.round(swing * k), cy + y);
      b(isUnison ? '#ffe9a0' : P.brass[3], cx + swing, cy + (isUnison && Math.abs(swing) < 3 ? 6 : 5), 2, 2);
    }
  }
}

/**
 * One pair of the barber's shears about its pivot. `turn` is the way the blades point, in degrees clockwise
 * from east, and `open` is how far apart they are at the tips.
 */
function paintShears(ctx, P, x, y, turn, open) {
  const b = brush(ctx);
  const [dx, dy] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const dots = [];
  const dot = (along, across, color) => {
    dots.push([Math.round(x + dx * along - dy * across), Math.round(y + dy * along + dx * across), color]);
  };
  for (const side of [-1, 1]) {
    for (const [along, across] of [[-1, 0.6], [-2, 1.5], [-3, 1.5]]) dot(along, across * side, P.vermilion[1]);
    for (let along = 1; along <= 6; along++) dot(along, side * (open * along) / 6, side < 0 ? GLINT : P.iron[3]);
  }
  dot(0, 0, P.brass[3]);
  for (const [px, py] of dots) {
    b(P.ink, px - 1, py, 3, 1);
    b(P.ink, px, py - 1, 1, 3);
  }
  for (const [px, py, color] of dots) b(color, px, py);
}

// Four pairs of shears, `[x, y, turn, open]`. The coil draws them through the air at the radio; without it they
// hang from their pegs, facing south.
const SHEARS_DRAWN = [[14, 11, 35, 2], [23, 8, 62, 1.5], [15, 20, 8, 2], [23, 17, 40, 1.5]];
const SHEARS_RACKED = [14, 19, 24, 29].map((x) => [x, 11, 90, 0.5]);
// Two pictures of the window at rest, then four of a tug, or three of the shears flying home.
const lerpShears = (t) => SHEARS_DRAWN.map((from, i) => from.map((v, k) => v + (SHEARS_RACKED[i][k] - v) * t));
const SHEARS_FRAMES = {
  drawn: [0, 1].map((f) => SHEARS_DRAWN.map(([x, y, turn, open], i) => [x + ((f + i) % 2), y, turn, open])),
  tug: [-1, 1, -1, 1].map((way, f) => SHEARS_DRAWN.map(([x, y, turn, open], i) => (
    [x + (f % 2), y + ((f + i) % 3) - 1, turn + way * (i % 2 ? 22 : -22), f % 2 ? 0.5 : 2.5]))),
  snap: [lerpShears(0.5), SHEARS_RACKED.map(([x, y, turn], i) => [x, y - 1, turn + (i % 2 ? 14 : -14), 1]), SHEARS_RACKED],
  racked: [SHEARS_RACKED, SHEARS_RACKED],
};

/** The barber's grounded cabinet, mirror, shears rack, radio, and bracketed striped pole on a plinth. */
function paintBarberWindow(ctx, P, pose, frame) {
  const b = brush(ctx);
  // Ground shadow beneath plinth & freestanding barber console
  b(P.shadow, 0, 40, 42, 2);
  // Wrought-iron brackets bolting the barber pole to the wooden cabinet & mirror frame
  for (const by of [13, 31]) {
    b(P.ink, 6, by, 5, 3);
    b(P.iron[2], 7, by + 1, 3, 1);
  }
  // Classic red-and-white striped barber pole on left with finial globe & stone/brass plinth base
  b(P.ink, 2, 4, 4, 4);
  b(P.brass[3], 3, 5, 2, 2);
  b('#fffdf2', 3, 5, 1, 1);
  b(P.ink, 1, 7, 6, 30);
  for (let y = 9; y < 35; y++) b(Math.floor((y + frame * 2) / 3) % 2 ? P.vermilion[1] : '#fffdf2', 2, y, 4, 1);
  b(P.brass[3], 2, 8, 4, 2);
  b(P.brass[3], 2, 35, 4, 2);
  // Flared stone & brass pedestal base grounding the pole squarely onto the cobbles
  b(P.ink, 0, 36, 8, 5);
  b(P.stone[2], 1, 37, 6, 3);
  b(P.stone[3], 1, 37, 6, 1);
  b(P.stone[1], 1, 39, 6, 1);
  // Solid freestanding wooden barber cabinet/console underneath the mirror shelf
  b(P.ink, 9, 31, 33, 10);
  b(P.wood[1], 10, 32, 31, 8);
  b(P.wood[0], 10, 39, 31, 1);
  // Two recessed cupboard doors with brass handles
  for (const dx of [12, 26]) {
    b(P.wood[0], dx, 33, 12, 5);
    b(P.wood[1], dx + 1, 34, 10, 3);
    b(P.wood[2], dx + 1, 34, 10, 1);
    b(P.brass[3], dx === 12 ? dx + 9 : dx + 2, 35, 1, 2);
  }
  // The mirror in its frame, over the tool shelf
  b(P.ink, 9, 0, 33, 33);
  b(P.wood[3], 10, 1, 31, 28);
  b(P.wood[1], 10, 28, 31, 1);
  b(P.ink, 11, 2, 29, 26);
  b(P.glass[1], 12, 3, 27, 25);
  for (let i = 0; i < 6; i++) b(P.glass[2], 34 - i, 9 + i, 3, 1);
  b(P.wood[2], 10, 29, 31, 3);
  b(P.wood[3], 10, 29, 31, 1);
  // The rack, with a peg for each pair
  b(P.ink, 12, 4, 21, 3);
  b(P.brass[2], 12, 5, 21, 1);
  for (const [x] of SHEARS_RACKED) b(P.brass[3], x, 5, 1, 2);
  // The radio
  const hasCoil = pose === 'drawn' || pose === 'tug';
  const jolt = pose === 'tug' ? frame % 2 : 0;
  b(P.ink, 28, 19 - jolt, 12, 10);
  b(P.brass[1], 29, 20 - jolt, 10, 8);
  b(P.brass[2], 29, 20 - jolt, 10, 1);
  b(P.brass[3], 37, 22 - jolt);
  b(P.brass[3], 37, 25 - jolt);
  b(P.ink, 30, 21 - jolt, 6, 6);
  if (hasCoil) {
    const out = pose === 'tug' ? 1 + (frame % 2) : 0;
    for (let i = 0; i < 3; i++) b(i === 1 ? P.copper[3] : P.copper[2], 31 - out, 22 + i * 2 - jolt, 4 + out, 1);
    b(P.copper[1], 31, 23 - jolt, 4, 1);
    b(P.copper[1], 31, 25 - jolt, 4, 1);
    // It hums.
    if (frame % 2) for (const [x, y] of [[29, 16], [33, 14], [37, 16]]) b(P.copper[3], x, y, 1, 2);
    else b(P.copper[3], 31, 16, 5, 1);
  }
  for (const shears of SHEARS_FRAMES[pose][frame]) paintShears(ctx, P, ...shears);
  if (pose === 'snap' && frame > 0) for (const [x] of SHEARS_RACKED) b(GLINT, x + (frame === 1 ? 2 : -2), 3, 1, 2);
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

/** Grounded terracotta fig tree beside the Widow's washing line (32x42), compact crown clear of pergola post & bench leg. */
function paintWidowFigTree(ctx, P) {
  const b = brush(ctx);
  const [r0, r1, r2, r3] = P.roof;
  // Grounded terracotta planter pot.
  b(P.ink, 8, 25, 16, 15);
  b('#4a2f22', 10, 26, 12, 3);
  b(P.ink, 7, 27, 18, 5);
  b(r2, 8, 28, 16, 3);
  b(r3, 8, 28, 14, 1);
  b(r1, 8, 30, 16, 1);
  b(r2, 9, 32, 14, 7);
  b(r3, 10, 32, 3, 6);
  b(r1, 19, 32, 4, 7);
  b(r0, 9, 32, 14, 1);
  // Gnarled woody fig trunk rising from the pot.
  for (let y = 19; y < 28; y++) {
    const sx = Math.round(Math.sin(y / 4) * 1);
    b(P.ink, 13 + sx, y, 6, 1);
    b(P.wood[2], 14 + sx, y, 4, 1);
    b(P.wood[3], 14 + sx, y, 1, 1);
    b(P.wood[0], 17 + sx, y, 1, 1);
  }
  // Compact lush Mediterranean fig canopy (top at local y=9 -> world y=143, clear of pergola post & bench leg).
  foliage(ctx, 5, 12, 11, 10, P, 41);
  foliage(ctx, 16, 11, 11, 10, P, 43);
  foliage(ctx, 8, 9, 16, 9, P, 45);
  for (const [fx, fy] of [[9, 17], [21, 16], [15, 13]]) {
    b(P.ink, fx - 1, fy - 1, 4, 4);
    b('#5c3d5e', fx, fy, 2, 2);
    b('#9a70a0', fx, fy, 1, 1);
  }
}

/** Fig branch reaching from the tree canopy onto the Widow's washing line (before cut) or clean snipped stub (after cut). */
function paintWidowBranch(ctx, P, cut) {
  const b = brush(ctx);
  if (cut) {
    // Clean short woody stub emerging from the right side of the fig canopy, well above the free washing line!
    for (const [x, y] of [[18, 4], [20, 5], [21, 6], [22, 8], [23, 9]]) {
      b(P.ink, x - 1, y - 1, 4, 3);
      b(P.wood[2], x, y, 2, 1);
      b(P.wood[3], x, y, 1, 1);
    }
    b('#f6efc4', 23, 10, 2, 1); // crisp diagonal fresh-cut wood tip
    b(P.ink, 19, 2, 5, 3);
    b(P.leaf[2], 20, 3, 3, 1);
    // Two tiny snipped fig leaves resting on the paving beside the planter base, clear of the wire.
    for (const [x, y] of [[24, 21], [28, 23]]) {
      b(P.ink, x - 1, y, 6, 3);
      b(P.leaf[2], x, y + 1, 4, 1);
      b(P.leaf[3], x, y + 1, 2, 1);
    }
    return;
  }
  // Vigorous leafy fig branch arching out of the right side of the fig canopy, down clear of the terracotta pot,
  // and curving directly onto the washing line wire (local y=28 -> world y=176) to snag the white pillowcase!
  const stem = [
    [18, 4], [20, 5], [22, 7], [24, 9], [25, 12], [26, 15], [26, 18], [25, 21],
    [24, 24], [22, 26], [20, 28], [18, 28], [16, 28], [18, 29], [21, 29], [23, 28],
  ];
  for (const [x, y] of stem) b(P.ink, x - 1, y - 1, 4, 4);
  for (const [x, y] of stem) {
    b(P.wood[2], x, y, 2, 2);
    b(P.wood[3], x, y, 1, 1);
  }
  // Clustered fig leaves along the arching branch, gripping the wire and clutching the pillowcase collar.
  foliage(ctx, 21, 13, 9, 8, P, 46);
  foliage(ctx, 18, 21, 11, 9, P, 47);
  foliage(ctx, 11, 24, 11, 9, P, 49);
  foliage(ctx, 20, 25, 10, 8, P, 51);
  // Highlight vine tendril looped tight around the washing wire at local y = 28 (world y = 176).
  for (const [x, y] of [[13, 28], [15, 27], [17, 28], [19, 29], [21, 28], [23, 27], [25, 28]]) {
    b('#8a9a4a', x, y, 2, 1);
    b('#c9d67e', x, y, 1, 1);
  }
}

/** One hanging piece of laundry pegged to a wire at (ix, top). */
function paintGarment(ctx, P, ix, top, kind, colors, swing, droop = 0) {
  const b = brush(ctx);
  const iw = [13, 12, 9, 10][kind];
  const ih = [13, 12, 14, 13][kind] + droop;
  const [c1, c2, c3] = colors;
  for (let y = 0; y < ih; y++) {
    const dx = Math.round((swing * y) / ih);
    const pinch = droop > 0 && y > ih - 4 ? 1 : 0;
    const spans = kind === 1 && y > 4
      ? [[2, iw - 4]]
      : kind === 3 ? (y < 3 ? [[0, iw]] : [[0, 4], [6, 4]]) : [[pinch, iw - pinch * 2]];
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

/** Phase-aware laundry behavior: leaning east by day, hanging limp/drooping in changed, dead straight vertical in saved. */
function laundryPhysics(P, frame, i) {
  if (P.name === 'changed') return { swing: 0, droop: 2, extraSag: 2 };
  if (P.name === 'saved') return { swing: 0, droop: 0, extraSag: 0 };
  return { swing: [2, 3, 4, 3][(frame + i) % 4], droop: 0, extraSag: 0 };
}

/** R01 West Widow washing line: grounded clothesline post on west, running straight into laundry_post's top brass wheel on east. */
function paintLaundryLineWest(ctx, P, frame) {
  const b = brush(ctx);
  // Grounded timber-and-brass west clothesline post standing firmly at the retaining wall foot (matching laundry_post height!).
  paintClotheslinePost(ctx, P, 6, 7, 34);
  paintWheel(ctx, 8, 10, P);
  const x0 = 10;
  const x1 = 162;
  const span = x1 - x0;
  const extraSag = P.name === 'changed' ? 2 : 0;
  const sag = (x) => Math.round((2 + extraSag) * Math.sin(((x - x0) / span) * Math.PI));
  // Continuous taut wire from west pulley wheel (world y=176) straight into laundry_post's top brass wheel (world x=744, y=176)!
  for (let x = x0; x <= x1; x++) {
    const wy = 10 + sag(x);
    b(P.iron[0], x, wy + 1);
    b(P.iron[3], x, wy);
  }
  const cloth = [
    [P.roof[2], P.roof[1], P.roof[3]],
    ['#fffdf2', '#d8cbb4', '#ffffff'],
    [P.sea[2], P.sea[1], P.sea[3]],
    [P.citrus[2], P.citrus[1], P.citrus[3]],
    ['#fffdf2', '#d8cbb4', '#ffffff'], // Widow's white pillowcase directly under the fig branch!
    [P.rose[2], P.rose[1], P.rose[3]],
  ];
  const specs = [
    [16, 2, 0], [34, 1, 1], [52, 0, 2], [70, 2, 3], [90, 0, 4], [106, 3, 5],
  ];
  specs.forEach(([ix, kind, ci], i) => {
    const iw = [13, 12, 9, 10][kind];
    const top = 10 + sag(ix + (iw >> 1)) + 1;
    const { swing, droop } = laundryPhysics(P, frame, i);
    paintGarment(ctx, P, ix, top, kind, cloth[ci], swing, droop);
  });
}

/** Grounded timber-and-iron clothesline post with cast-iron foot & brass cap. */
function paintClotheslinePost(ctx, P, x, topY, botY) {
  const b = brush(ctx);
  // Cast-iron / stone bolted base shoe.
  b(P.ink, x - 2, botY - 4, 9, 5);
  b(P.stone[2], x - 1, botY - 3, 7, 3);
  b(P.stone[3], x - 1, botY - 3, 5, 1);
  // Vertical timber/iron shaft.
  b(P.ink, x, topY, 5, botY - topY - 2);
  b(P.wood[2], x + 1, topY + 1, 3, botY - topY - 4);
  b(P.wood[3], x + 1, topY + 1, 1, botY - topY - 4);
  b(P.wood[1], x + 3, topY + 1, 1, botY - topY - 4);
  // Brass finial cap & pulley eyelet.
  b(P.ink, x, topY - 2, 5, 3);
  b(P.brass[3], x + 1, topY - 1, 2, 1);
  b(P.brass[2], x + 3, topY - 1, 1, 1);
  b(P.brass[2], x + 1, topY + 3, 3, 2);
}

/** R01 East washing line: grounded posts bolted on the south terrace retaining wall at BOTH ends. */
function paintLaundryLineEast(ctx, P, frame) {
  const b = brush(ctx);
  paintClotheslinePost(ctx, P, 2, 4, 34);
  paintClotheslinePost(ctx, P, 177, 4, 34);
  const x0 = 6;
  const x1 = 178;
  const extraSag = P.name === 'changed' ? 2 : 0;
  const sag = (x) => Math.round((3 + extraSag) * Math.sin(((x - x0) / (x1 - x0)) * Math.PI));
  for (let x = x0; x <= x1; x++) {
    const wy = 7 + sag(x);
    b(P.iron[0], x, wy + 1);
    b(P.iron[3], x, wy);
  }
  const cloth = [
    ['#fffdf2', '#d8cbb4', '#ffffff'],
    [P.roof[2], P.roof[1], P.roof[3]],
    [P.sea[2], P.sea[1], P.sea[3]],
    [P.citrus[2], P.citrus[1], P.citrus[3]],
    [P.rose[2], P.rose[1], P.rose[3]],
  ];
  for (let i = 0; i < 8; i++) {
    const ix = 14 + i * 20;
    const kind = (i * 7 + 3) % 4;
    const iw = [13, 12, 9, 10][kind];
    const top = 7 + sag(ix + (iw >> 1)) + 1;
    const { swing, droop } = laundryPhysics(P, frame, i);
    paintGarment(ctx, P, ix, top, kind, cloth[(i * 3 + 1) % cloth.length], swing, droop);
  }
}

/** Cistern Stair side washing line: grounded posts bolted along the retaining wall immediately east of the stairs, clear of the treads. */
function paintLaundryLineStair(ctx, P, frame) {
  const b = brush(ctx);
  paintClotheslinePost(ctx, P, 8, 4, 36);
  paintClotheslinePost(ctx, P, 49, 4, 36);
  const x0 = 12;
  const x1 = 50;
  const extraSag = P.name === 'changed' ? 2 : 0;
  const sag = (x) => Math.round((2 + extraSag) * Math.sin(((x - x0) / (x1 - x0)) * Math.PI));
  for (let x = x0; x <= x1; x++) {
    const wy = 7 + sag(x);
    b(P.iron[0], x, wy + 1);
    b(P.iron[3], x, wy);
  }
  const cloth = [
    [P.roof[2], P.roof[1], P.roof[3]],
    ['#fffdf2', '#d8cbb4', '#ffffff'],
  ];
  [[17, 0], [34, 1]].forEach(([ix, ci], i) => {
    const top = 7 + sag(ix + 4) + 1;
    const { swing, droop } = laundryPhysics(P, frame, i);
    paintGarment(ctx, P, ix, top, 2, cloth[ci], swing, droop);
  });
}

/** Grounded timber-and-brass davit hoist beside Laundry-Auntie with overhead pulley wheel & animated news basket (24x48). */
function paintBasketHoist(ctx, P, f, mode = 'normal') {
  const b = brush(ctx);
  const dy = mode === 'normal' ? f * 4 : 0;
  const dx = mode === 'sway' ? [0, 2, 0, -1][f % 4] : 0;
  // Grounded stone & iron base plinth bolted to paving on the right.
  b(P.shadow, 11, 39, 13, 2);
  b(P.ink, 12, 33, 11, 6);
  b(P.stone[2], 13, 34, 9, 4);
  b(P.stone[3], 13, 34, 7, 1);
  b(P.stone[1], 13, 37, 9, 1);
  // Sturdy vertical timber davit post & iron bands.
  b(P.ink, 15, 2, 6, 33);
  b(P.wood[2], 16, 3, 4, 31);
  b(P.wood[3], 16, 3, 1, 31);
  b(P.wood[1], 19, 3, 1, 31);
  for (const y of [16, 28]) {
    b(P.ink, 14, y, 8, 3);
    b(P.iron[2], 15, y + 1, 6, 1);
  }
  // Diagonal timber knee-brace supporting the overhead jib.
  for (let i = 0; i < 6; i++) {
    b(P.ink, 10 + i, 6 + i, 3, 3);
    b(P.wood[2], 11 + i, 7 + i, 1, 1);
  }
  // Horizontal overhead timber jib arm & brass end-cap.
  b(P.ink, 2, 2, 19, 5);
  b(P.wood[2], 3, 3, 17, 3);
  b(P.wood[3], 3, 3, 16, 1);
  b(P.brass[2], 3, 3, 3, 3);
  // Rope running along top jib and down the post to a brass cleat.
  b(P.stucco[2], 7, 6, 10, 1);
  b(P.stucco[1], 21, 7, 1, 16);
  b(P.ink, 20, 21, 4, 4);
  b(P.brass[3], 21, 22, 2, 2);
  // Overhead brass pulley wheel bolted under the jib tip.
  disc(ctx, 7, 8, 4, 4, P.ink);
  disc(ctx, 7, 8, 3, 3, P.brass[2]);
  b(P.brass[3], 5, 6, 2, 1);
  b(P.ink, 7, 8, 1, 1);
  // Taut hemp rope from pulley wheel to basket bail (angled during changed-phase autonomous sway).
  const by = 16 + dy;
  for (let y = 11; y < by; y++) {
    const t = (y - 11) / Math.max(1, by - 11);
    const rx = Math.round(7 + dx * t);
    b(P.ink, rx - 1, y, 3, 1);
    b(P.stucco[3], rx, y, 1, 1);
  }
  // Basket bail & woven wicker basket.
  b(P.ink, 3 + dx, by - 2, 9, 3);
  b(P.wood[3], 4 + dx, by - 1, 7, 1);
  if (mode === 'saved') {
    // Crisp folded white clean sheet resting visibly inside the basket on the saved night!
    b(P.ink, 2 + dx, by - 2, 11, 4);
    b('#fffdf2', 3 + dx, by - 1, 9, 3);
    b('#ffffff', 4 + dx, by - 1, 6, 1);
    b('#d8cbb4', 3 + dx, by + 1, 9, 1);
  } else {
    b(P.wood[0], 3 + dx, by, 9, 2);
  }
  b(P.ink, 1 + dx, by + 1, 13, 10);
  b(P.wood[2], 2 + dx, by + 2, 11, 8);
  b(P.wood[3], 2 + dx, by + 2, 11, 1);
  for (let y = by + 3; y < by + 9; y++) {
    for (let x = 2 + (y % 2) * 2; x < 12; x += 4) b(y % 2 ? P.wood[3] : P.wood[1], x + dx, y, 2, 1);
  }
  b(P.wood[1], 2 + dx, by + 9, 11, 1);
  if (mode === 'saved') {
    // Corner of the clean white sheet draped neatly over the front lip of the basket.
    b('#fffdf2', 5 + dx, by + 2, 5, 2);
    b('#d8cbb4', 6 + dx, by + 4, 3, 1);
  }
}

/** Conservatory skylight crank with grounded gearbox AND vertical brass drive shaft up into the glasshouse frame (24x52). */
function paintSkylightCrank(ctx, P, oiled, frame) {
  const b = brush(ctx);
  const [m0, m1, m2, m3] = oiled ? P.brass : P.iron;
  // Upper brass roof-sill mounting collar & vertical drive shaft linking up to the conservatory roof frame!
  b(P.ink, 8, 0, 8, 5);
  b(P.brass[2], 9, 1, 6, 3);
  b(P.brass[3], 9, 1, 4, 1);
  b(P.ink, 10, 4, 4, 28);
  b(P.brass[1], 11, 4, 2, 28);
  b(P.brass[3], 11, 4, 1, 28);
  // Mid-shaft brass coupling sleeve.
  b(P.ink, 9, 16, 6, 4);
  b(P.brass[2], 10, 17, 4, 2);
  b(P.brass[3], 10, 17, 2, 1);
  // Grounded cast pedestal & gearbox housing (clear south of the north flowerbed!).
  b(P.ink, 5, 46, 14, 5);
  b(P.stone[2], 6, 47, 12, 3);
  b(P.stone[3], 6, 47, 10, 1);
  b(P.ink, 7, 33, 10, 15);
  b(m1, 8, 34, 8, 13);
  b(m2, 8, 34, 5, 13);
  b(m3, 9, 35, 2, 10);
  // Exposed toothed gear wheel & rotating side crank handle (clear south of the north yellow flowerbed!).
  disc(ctx, 12, 34, 6, 6, P.ink);
  disc(ctx, 12, 34, 5, 5, m2);
  disc(ctx, 12, 34, 2, 2, m0);
  const dx = frame ? 6 : -6;
  b(P.ink, Math.min(12, 12 + dx) - 1, 32, 8, 4);
  b(P.brass[3], Math.min(12, 12 + dx), 33, 6, 2);
  b(P.ink, 11 + dx, 29, 5, 7);
  b(P.wood[2], 12 + dx, 30, 3, 5);
  b(P.wood[3], 12 + dx, 30, 1, 4);
  if (!oiled) {
    b('#a84228', 9, 37, 3, 3);
    b('#d96b43', 13, 32, 2, 2);
  } else {
    b(GLINT, 10, 30, 2, 1);
  }
}

/** Climbing rosemary tendrils visibly wrapped around the exposed conservatory crank gears (28x36). */
function paintConservatoryVines(ctx, P) {
  const b = brush(ctx);
  // Woody climbing stems descending from the north flowerbed and coiling around the crank gear & handle
  // while leaving the brass drive shaft and rusty gear teeth visible underneath!
  const coils = [
    [6, 8], [7, 10], [8, 12], [9, 14], [8, 17], [7, 20], [8, 23], [10, 25],
    [13, 26], [16, 26], [19, 24], [20, 21], [19, 18], [17, 16], [19, 13], [20, 10],
    [6, 22], [5, 25], [7, 28], [11, 30], [16, 30], [20, 28],
  ];
  for (const [x, y] of coils) b(P.ink, x - 1, y - 1, 4, 4);
  for (const [x, y] of coils) {
    b(P.leaf[0], x, y, 2, 2);
    b(P.leaf[2], x, y, 1, 1);
  }
  // Slender piney rosemary needle tufts around the outside of the gear & handle (center stays peekable!).
  const sprigs = [
    [5, 13], [6, 18], [4, 23], [6, 28], [10, 30], [17, 29], [20, 25], [21, 19], [19, 14], [16, 17],
  ];
  for (const [sx, sy] of sprigs) {
    b(P.ink, sx - 1, sy - 1, 5, 4);
    b(P.leaf[1], sx, sy, 3, 2);
    b(P.leaf[2], sx, sy, 2, 1);
    b(P.leaf[3], sx, sy, 1, 1);
  }
  // Delicate lavender-blue rosemary blossoms.
  for (const [x, y] of [[5, 17], [21, 20], [9, 29], [19, 15], [6, 24]]) {
    b('#8a5aa0', x, y, 2, 2);
    b('#e2bef6', x, y, 1, 1);
  }
}

/** Wrought-iron and brass overlook balustrade mounted cleanly ON the west cliff parapet (12x36). */
function paintSeaWalkRail(ctx, P) {
  const b = brush(ctx);
  // Stone coping anchor pads at top, middle, and bottom.
  for (const y of [1, 16, 31]) {
    b(P.ink, 3, y, 6, 4);
    b(P.stone[2], 4, y + 1, 4, 2);
    b(P.stone[3], 4, y + 1, 2, 1);
  }
  // Vertical dark-iron balustrade posts & gleaming brass handrail.
  b(P.ink, 4, 2, 4, 32);
  b(P.iron[1], 5, 3, 2, 30);
  b(P.brass[2], 5, 3, 2, 30);
  b(P.brass[3], 5, 3, 1, 30);
  // Decorative wrought-iron baluster finials & brackets along the rail.
  for (const y of [2, 17, 32]) {
    b(P.ink, 3, y, 6, 3);
    b(P.brass[3], 4, y + 1, 4, 1);
  }
  for (let y = 7; y < 30; y += 5) {
    b(P.iron[0], 4, y, 1, 2);
    b(P.iron[2], 7, y, 1, 2);
  }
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

/** Wall-mounted brick bakery oven (1 tile, 20x24). Its fire has been out for hours, and is lit at last on the saved night. */
function paintBakeryOven(ctx, P, frame) {
  const b = brush(ctx);
  const { cold, lit } = SYMPTOMS.oven;
  b(P.ink, 1, 2, 18, 21);
  b(P.stone[2], 2, 3, 16, 19);
  b(P.stone[3], 2, 3, 16, 3);
  b(P.roof[1], 3, 6, 14, 15);
  // Arched brick mouth.
  b(P.ink, 5, 10, 10, 10);
  b(P.ink, 6, 9, 8, 1);
  if (frame >= lit) {
    const flick = frame - lit;
    // Real fire, and its light on the bricks round it.
    b('#a8481c', 4, 9, 1, 10);
    b('#a8481c', 15, 9, 1, 10);
    b('#a8481c', 5, 8, 10, 1);
    b('#8a2c10', 6, 10, 8, 9);
    b('#d9541c', 6, 13, 8, 6);
    b('#ff9a2e', 7 + flick, 12 - flick, 2, 6);
    b('#ff9a2e', 11 - flick, 11 + flick, 2, 7);
    b('#ffd35a', 8, 14, 4, 4);
    b('#fff6c0', 9, 15 + flick, 2, 3 - flick);
    b('#5a2a18', 6, 18, 8, 1);
  } else {
    b('#17121c', 6, 10, 8, 9);
    b('#3a3038', 7, 17, 6, 1); // ash
    b('#574c52', 9, 17, 2, 1);
  }
  b(P.stone[3], 4, 19, 12, 2);
  // Chimney flue at top
  b(P.ink, 6, 0, 8, 4);
  b(P.iron[2], 7, 1, 6, 2);
  if (frame >= cold) return;
  // By day the bricks are still warm, and the air over them will not keep still.
  b('#4a2420', 6, 10, 1, 8);
  b('#4a2420', 13, 10, 1, 8);
  for (let i = 0; i < 7; i++) {
    const x = [6, 9, 12][i % 3] + ((i + frame) % 3 === 0 ? 1 : 0);
    b(i % 2 ? 'rgba(255,214,150,0.6)' : 'rgba(255,244,214,0.75)', x, 13 - ((i * 2 + frame) % 12), 2, 1);
  }
}

/** 1-tile bakery bread table. When the sea leaves, the dough pines, and three loaves take the table over. */
function paintBakeryDisplay(ctx, P, frame) {
  const b = brush(ctx, 9, 8);
  b(P.ink, 1, 6, 20, 15);
  b(P.wood[1], 2, 7, 18, 13);
  b(P.wood[2], 2, 7, 18, 5);
  b(P.wood[3], 2, 7, 18, 1);
  // Crisp white cloth & golden sourdough loaves!
  b('#fffdf2', 3, 8, 16, 4);
  if (frame !== SYMPTOMS.bread.puffed) {
    for (const [lx, ly] of [[7, 8], [14, 9]]) {
      disc(ctx, 9 + lx, 8 + ly, 4, 3, P.ink);
      disc(ctx, 9 + lx, 8 + ly - 1, 3, 2, P.ochre[2]);
      b('#fffbe8', lx - 1, ly - 2, 2, 1);
    }
    return;
  }
  const crust = ['#7a3f1c', '#b86a2a', '#e09a44', '#ffd488'];
  for (const [cx, cy, rx, ry] of [[10, 11, 10, 10], [29, 11, 10, 10], [20, 18, 12, 10]]) {
    disc(ctx, cx, cy, rx, ry, P.ink);
    disc(ctx, cx, cy, rx - 1, ry - 1, (x, y) => {
      const v = (x + y * 1.3) / rx + (dither(x + 32, y + 32) - 0.5) * 0.3;
      return v < -0.95 ? crust[3] : v < 0.35 ? crust[2] : v < 1.05 ? crust[1] : crust[0];
    });
    // The baker's cross, stretched until it shows the crumb.
    const slash = brush(ctx, cx, cy);
    for (let i = 4 - rx; i < rx - 3; i++) slash('#fff0cc', i, -2 + Math.round((i * i) / 26), 1, 2);
    for (let i = 3 - ry; i < 4; i++) slash('#fff0cc', Math.round(i / 5), i, 2, 1);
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
  const [g0, g1, g2, g3] = glasshouseFor(P);
  const bright = P.name === 'surface' ? '#fffdf2' : g3;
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
      else if (P.name === 'saved' && v >= 7 && v <= 10 && Math.abs(u) < 0.34 && off < 0.22) {
        // Restrained warm interior lantern accent inside the moonlit drum.
        c = v <= 8 && off < 0.1 ? P.glass[2] : P.glass[1];
      } else c = v < 6 ? (u < 0.2 ? g3 : g2) : u < -0.3 ? g2 : u > 0.55 ? g0 : g1;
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
        if (P.name === 'saved') {
          c = edge < 0.035 ? P.brass[3] : edge < 0.06 ? P.brass[1]
            : Math.abs(theta) > Math.PI / 4 - 0.05 ? P.brass[2]
              : edge < 0.14 ? g2 : (x + y * 2) % 11 < 3 ? '#2e4c78' : '#182b4d';
        } else {
          c = edge < 0.035 ? P.brass[3] : edge < 0.06 ? P.brass[1]
            : Math.abs(theta) > Math.PI / 4 - 0.05 ? P.brass[2]
              : edge < 0.15 ? P.citrus[2] : (x + y * 2) % 11 < 4 ? P.citrus[3] : '#fff3c4';
        }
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
  if (frame) {
    if (P.name === 'saved') {
      b(P.glass[1], cx - 5, 16, 9, 4);
      b(P.glass[2], cx - 2, 17, 3, 2);
    } else {
      b(P.citrus[3], cx - 6, 15, 11, 5);
    }
  }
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

/** Empty slatted wooden harbor crates before the bream return on the saved night. */
function paintFishCratesEmpty(ctx, P) {
  drawCrate(ctx, 10, 0, 17, 14, P);
  for (const x of [1, 18]) {
    drawCrate(ctx, x, 12, 17, 17, P);
    const b = brush(ctx, x, 12);
    b(P.ink, 1, 1, 15, 6);
    b(P.wood[0], 2, 2, 13, 4);
    b('#2a1d18', 3, 3, 11, 3);
    for (const sx of [5, 9, 12]) b(P.wood[1], sx, 2, 1, 4);
  }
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
  b(b1, 32, 33, 16, 4);
  b(b3, 33, 33, 14, 1);
  // AUNT MARGO'S GLEAMING GREEN 1974 MOONSHINE BOTTLE UPRIGHT ON LEFT SIDE OF CARRIER!
  b(P.ink, 35, 11, 4, 9);
  b(P.ink, 34, 19, 6, 1);
  b(P.ink, 33, 20, 8, 1);
  b(P.ink, 32, 21, 11, 13);
  b('#d96b43', 36, 12, 2, 2); // terracotta wax cap!
  b('#2f8f57', 36, 14, 2, 5);
  b('#c8ffd0', 36, 14, 1, 5);
  b('#2f8f57', 35, 19, 4, 1);
  b('#2f8f57', 34, 20, 6, 1);
  b('#2f8f57', 33, 21, 9, 12);
  b('#1a5c3c', 41, 21, 1, 12);
  b('#6fd68a', 33, 21, 2, 12);
  b('#c8ffd0', 34, 20, 2, 2);
  b('#c8ffd0', 33, 21, 1, 3);
  // Cream '74 label, a quince on the left of the year and a sprig of rosemary on the right.
  b('#fdf4dc', 33, 23, 9, 7);
  b('#a84228', 33, 23, 9, 1);
  b('#f0962a', 34, 25, 2, 2);
  b('#43302f', 37, 25, 2, 2);
  b('#3f8a38', 40, 24, 1, 3);
  b('#3f8a38', 39, 25, 1, 1);
  b('#a84228', 35, 28, 5, 1);
  // Cheryl's small 'C' glass standing right beside Margo's bottle inside the glass chamber!
  b(P.ink, 43, 25, 6, 9);
  b('#cfeeec', 44, 26, 4, 7);
  b('#ffffff', 44, 26, 1, 5);
  b('#7fa8b0', 44, 32, 4, 1);
  b('#c0392b', 45, 28, 2, 1);
  b('#c0392b', 45, 29, 1, 2);
  b('#c0392b', 45, 31, 2, 1);
  // Diagonal plate-glass specular reflections & animated condensation glint!
  b('rgba(196,251,255,0.55)', 32, 13, 2, 18);
  b('rgba(255,255,255,0.75)', 33, 14, 1, 9);
  if (frame === 1 || frame === 3) b('#ffffff', 45, 16 + frame * 2, 2, 2);
  // Engraved "#0" brass plaque below chamber
  b(P.ink, 33, 40, 14, 6);
  b(b3, 34, 41, 12, 4);
  micro(ctx, '0', 38, 41, P.ink);
}

/** Mahogany harbor tavern bar with front paneling, brass footrail, bottles, and optional brass clapper rod on the right. */
function paintTavernBar(ctx, P, hasClapper) {
  const b = brush(ctx);
  // Ground shadow beneath tavern bar
  b(P.shadow, 1, 24, 62, 2);
  // Main mahogany counter body & sunlit top slab (starts at y=4, clear below keeper's boots)
  b(P.ink, 0, 4, 64, 20);
  b(P.wood[1], 1, 5, 62, 18);
  b(P.wood[2], 1, 5, 62, 4);
  b(P.wood[3], 1, 5, 62, 1);
  b(P.wood[0], 1, 9, 62, 1);
  // Three recessed wooden front panels with molding
  for (const px of [4, 23, 44]) {
    const pw = px === 23 ? 18 : 16;
    b(P.wood[0], px, 11, pw, 8);
    b(P.wood[1], px + 1, 12, pw - 2, 6);
    b(P.wood[2], px + 1, 12, pw - 2, 1);
  }
  // Gleaming horizontal brass footrail & support brackets
  b(P.ink, 3, 20, 58, 3);
  b(P.brass[2], 4, 21, 56, 1);
  b(P.brass[3], 4, 21, 44, 1);
  for (const bx of [10, 31, 52]) b(P.iron[0], bx, 20, 2, 3);
  // Bottles on left (clear of keeper standing center-right)
  for (const bx of [7, 13, 21]) {
    b(P.ink, bx - 1, 0, 5, 6);
    b('#2f8f57', bx, 1, 3, 5);
    b('#fffdf2', bx, 3, 3, 2);
  }
  // Pier bell clapper rod resting on far right of counter until handed over!
  if (hasClapper) {
    b(P.ink, 50, 1, 11, 4);
    b(P.brass[3], 51, 2, 9, 2);
  }
}

/** Four tavern stools arranged in a tidy pair in front of the bar. `frame` is rest, two of jitter, or corked. */
function paintBarStools(ctx, P, frame) {
  const b = brush(ctx);
  const { jitter, corked } = SYMPTOMS.stools;
  const nudge = frame === jitter ? [[0, 1], [1, 0], [-1, 0], [0, 1]] : frame === jitter + 1 ? [[1, 0], [0, 1], [0, 1], [-1, 0]] : [];
  [[4, 1], [20, 1], [4, 14], [20, 14]].forEach(([sx, sy], i) => {
    const [dx, dy] = nudge[i] ?? [0, 0];
    const [x, y] = [sx + dx, sy + dy];
    // Subtle ground shadow under each stool
    disc(ctx, x + 6, y + 13, 6, 2, P.shadow);
    // Two stout front legs with the floor to be seen between them, a rung across, and the third leg behind.
    b(P.ink, x + 5, y + 5, 2, 6);
    b(P.wood[0], x + 2, y + 9, 8, 1);
    for (const [lx, side] of [[1, -1], [9, 1]]) {
      b(P.ink, x + lx - 1, y + 5, 4, 9);
      b(P.wood[side < 0 ? 2 : 1], x + lx, y + 5, 2, 8);
      b(P.wood[3], x + lx, y + 5, 1, 8);
      if (frame !== corked) continue;
      b(P.ink, x + lx - 2, y + 11, 6, 4);
      b('#ffe6b4', x + lx - 1, y + 12, 4, 2);
    }
    if (frame === corked) b('#ffe6b4', x + 5, y + 10, 2, 2);
    disc(ctx, x + 6, y + 3, 7, 3, P.ink);
    disc(ctx, x + 6, y + 3, 6, 2, P.wood[2]);
    disc(ctx, x + 6, y + 2, 5, 1, P.wood[3]);
    b(P.stucco[3], x + 3, y + 1, 4, 1);
  });
}

/** Subtle low-contrast stone scuff marks worn into the quay paving by creeping bar stools. */
function paintStoolScrapes(ctx, P) {
  const b = brush(ctx);
  for (const [x, n, seed] of [[8, 22, 1], [17, 26, 2], [25, 20, 3]]) {
    for (let i = 0; i < n; i++) {
      // Sparse, fading scuff ticks along the stone flagstones, strictly on the paving.
      if (hash(i, seed, 741) < 0.35 + (i / n) * 0.45) continue;
      const at = x + Math.round(Math.sin((i + seed * 9) / 7) * 1.1);
      b(P.shadow, at, i, 2, 1);
      if (i % 3 === 0) b(P.paving[0], at, i, 1, 1);
      if (i < n - 6 && hash(i, seed, 742) > 0.7) b(P.paving[1], at + 1, i, 1, 1);
    }
  }
}

/** A small caged oil lamp on a brass bracket, for the piers of U01. */
function paintPierLamp(ctx, P, frame) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = P.brass;
  b(P.ink, 3, 0, 6, 3);
  b(b2, 4, 1, 4, 1);
  b(P.ink, 1, 2, 10, 4);
  b(b1, 2, 3, 8, 2);
  b(b3, 2, 3, 6, 1);
  b(P.ink, 2, 6, 8, 7);
  // Out, the glass is only cold glass: no amber, which in lockdown is a lock's colour.
  if (frame) {
    b('#b9601f', 3, 6, 6, 6);
    b('#f5b04a', 4, 6, 4, 6);
    b('#fff0c0', 5, 8, 2, 3);
  } else {
    b('#26324a', 3, 6, 6, 6);
    b('#4f6482', 4, 7, 1, 4);
    b('#1a2233', 7, 6, 2, 6);
  }
  b(P.ink, 1, 12, 10, 4);
  b(b1, 2, 13, 8, 2);
  b(b0, 2, 14, 8, 1);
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

/**
 * Selenostat status board: AUX, TEL and BAL, one lamp for each bit of the frame, over the arrow to U04.
 * Whoever reads it stands in front of its right half, so everything that matters is in the left column.
 * A lamp that is out is a hollow ring; one that is made is a solid disc in a bright collar.
 */
function paintStatusBoard(ctx, P, frame) {
  const b = brush(ctx);
  const blink = frame & 1;
  const set = frame >> 1;
  b(P.ink, 1, 1, 34, 42);
  b(P.brass[1], 2, 2, 32, 40);
  b(P.brass[3], 2, 2, 32, 2);
  b(P.ink, 4, 4, 28, 36);
  b('#090e18', 5, 5, 26, 34);
  ['AUX', 'TEL', 'BAL'].forEach((label, i) => {
    const y = 10 + i * 9;
    if ((set >> i) & 1) {
      disc(ctx, 10, y, 5, 4, '#d8ffe0');
      disc(ctx, 10, y, 4, 3, '#35c274');
      b('#f4fffa', 8, y - 2, 3, 2);
      b('#1f7a4c', 16, y - 4, 14, 8);
      micro(ctx, label, 17, y - 3, '#eafff0');
    } else {
      disc(ctx, 10, y, 4, 4, blink ? P.vermilion[0] : P.vermilion[1]);
      disc(ctx, 10, y, 3, 3, '#16080c');
      micro(ctx, label, 17, y - 3, P.brass[1]);
    }
  });
  // The way to U04. It runs once all three are made.
  const go = set === 7;
  const x = go && blink ? 1 : 0;
  b(go ? '#35c274' : P.vermilion[2], 6 + x, 34, 5, 2);
  for (const [dx, n] of [[0, 6], [1, 4], [2, 2]]) b(go ? '#8ff0b0' : P.vermilion[3], 11 + x + dx, 35 - n / 2, 1, n);
  micro(ctx, 'U04', 18, 33, go ? '#eafff0' : P.lunar[3]);
}

// Optical, Acoustic, Hydraulic: hollow until the alignment is locked, and then solid.
const LOCK_SYMBOLS = [
  [['..#######..', '.#.......#.', '#...###...#', '#...#.#...#', '#...###...#', '.#.......#.', '..#######..'],
    ['..#######..', '.#########.', '####...####', '###..#..###', '####...####', '.#########.', '..#######..']],
  [['.#.......#.', '.#.......#.', '.#.......#.', '.#.......#.', '..#######..', '.....#.....', '.....#.....'],
    ['.###...###.', '.###...###.', '.###...###.', '.#########.', '..#######..', '....###....', '....###....']],
  [['.....#.....', '....#.#....', '...#...#...', '..#.....#..', '..#.....#..', '...#...#...', '....###....'],
    ['.....#.....', '....###....', '...#####...', '..#######..', '..#.#####..', '...#.###...', '....###....']],
];

/** The same board once the dry-dock lockdown has it: hazard bars, and an eye, a tuning fork and a drop. */
function paintLockdownBoard(ctx, P, frame) {
  const b = brush(ctx);
  const blink = frame & 1;
  const set = frame >> 1;
  const done = set === 7;
  b(P.ink, 1, 1, 34, 42);
  b(P.brass[1], 2, 2, 32, 40);
  b(P.brass[3], 2, 2, 32, 2);
  b(P.ink, 4, 4, 28, 36);
  b(done ? '#062a30' : '#241206', 5, 5, 26, 34);
  for (const y of [5, 36]) {
    for (let x = 0; x < 26; x++) for (let d = 0; d < 3; d++) b((x + d) % 6 < 3 ? (done ? P.lunar[2] : '#f29f38') : P.ink, 5 + x, y + d);
  }
  LOCK_SYMBOLS.forEach(([hollow, solid], i) => {
    const y = 9 + i * 9;
    if ((set >> i) & 1) {
      b(P.lunar[1], 5, y - 1, 13, 9);
      stamp(ctx, solid, { '#': '#e6ffff' }, 6, y);
      b(P.lunar[2], 20, y, 10, 7);
      b('#e6ffff', 20, y, 10, 1);
      for (const [x, dy] of [[22, 3], [23, 4], [24, 5], [25, 4], [26, 3], [27, 2]]) b(P.ink, x, y + dy - 1, 1, 2); // a tick
    } else {
      stamp(ctx, hollow, { '#': blink ? '#c9781e' : '#ffb84a' }, 6, y);
      b('#8a4e14', 20, y, 10, 7);
      b('#241206', 21, y + 1, 8, 5);
    }
  });
}

const BEACON_CALM = 4;

/** A lockdown beacon on its rail. Four amber frames turn the lamp; the fifth is the steady cyan of a lock that is set. */
function paintBeacon(ctx, P, frame) {
  const b = brush(ctx);
  b(P.ink, 2, 11, 10, 6);
  b(P.brass[1], 3, 12, 8, 4);
  b(P.brass[3], 3, 12, 8, 1);
  if (frame === BEACON_CALM) {
    // Shuttered down to a flat, level bar.
    b(P.ink, 1, 5, 12, 7);
    b('#2fa6bc', 2, 6, 10, 5);
    b('#8ff0fa', 2, 7, 10, 3);
    b('#ffffff', 3, 8, 8, 1);
    return;
  }
  b(P.ink, 3, 2, 8, 10);
  b(P.ink, 2, 4, 10, 8);
  b('#5a2608', 4, 3, 6, 8);
  b('#5a2608', 3, 5, 8, 6);
  if (frame % 2) {
    b('#f29f38', 4, 3, 6, 8);
    b('#fff0b0', 5, 4, 4, 6);
    return;
  }
  const at = frame ? 8 : 3; // the lamp is turned to one side
  b('#a8500e', 4, 5, 6, 6);
  b('#f29f38', at, 5, 3, 6);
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
  const still = frame === null;
  const vib = still ? 0 : (frame + idx) % 2 === 0 ? 1 : -1;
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
  if (still) return;
  // Out-of-phase crimson/amber harmonic vibration arcs (visible with sound OFF!)
  const arcCol = frame % 2 === 0 ? P.vermilion[1] : P.vermilion[2];
  b(arcCol, 1, 10, 2, 14);
  b(arcCol, 29, 10, 2, 14);
  b(P.vermilion[3], 2, 13, 1, 8);
  b(P.vermilion[3], 29, 13, 1, 8);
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

/** Twin hammered-bronze ceiling/wall acoustic stethoscope horns flanking U02's wall-mounted vibroscope. */
function paintHornCluster(ctx, P, frame) {
  const b = brush(ctx);
  const labels = [[11, 'CUL'], [137, 'CIS']];
  for (const [hx, tag] of labels) {
    b(P.ink, hx - 3, 0, 6, 18);
    b(P.brass[1], hx - 2, 0, 4, 17);
    b(P.brass[3], hx - 1, 0, 2, 16);
    disc(ctx, hx, 22, 10, 7, P.ink);
    disc(ctx, hx, 21, 9, 6, P.brass[2]);
    disc(ctx, hx, 21, 7, 4, P.brass[0]);
    disc(ctx, hx, 21, 5, 3, '#07090f');
    if (frame === 1) disc(ctx, hx, 28, 7, 2, P.lunar[2]);
    // Engraved brass collar plate directly below each acoustic horn (CUL / CIS).
    b(P.ink, hx - 8, 29, 16, 9);
    b(P.brass[1], hx - 7, 30, 14, 7);
    b(P.brass[2], hx - 7, 30, 14, 6);
    b(P.brass[3], hx - 7, 30, 14, 1);
    micro(ctx, tag, hx - 5, 31, P.ink);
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
const GIMBAL_POSE = { off: [0.24, 0], aux: [0.55, -Math.PI / 4], lunar: [0.86, 0], left: [0.5, 0.75], right: [0.5, -0.75] };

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

/** U05 Tidal Intake Siphon stanchion plaque: U05 + amber load lamp turning green once turbine is freed. */
function paintSiphonPlaque(ctx, P, free) {
  const b = brush(ctx);
  disc(ctx, 12, 23, 7, 3, P.ink);
  disc(ctx, 12, 22, 6, 2, P.brass[1]);
  b(P.ink, 10, 13, 4, 10);
  b(P.brass[2], 11, 13, 2, 9);
  b(P.ink, 0, 1, 24, 14);
  b(P.brass[1], 1, 2, 22, 12);
  b(P.brass[2], 1, 2, 22, 10);
  b(P.brass[3], 1, 2, 22, 1);
  micro(ctx, 'U05', 3, 5, P.ink);
  b(P.ink, 17, 4, 5, 6);
  b(free ? '#6fd68a' : '#f29f38', 18, 5, 3, 4);
  b(free ? '#e2ffe4' : '#ffe082', 18, 5, 2, 1);
}

/** U07 Optical Bus stanchion plaque: OPT + three steady cyan beam indicator dots. */
function paintOpticalBusPlaque(ctx, P) {
  const b = brush(ctx);
  disc(ctx, 12, 23, 7, 3, P.ink);
  disc(ctx, 12, 22, 6, 2, P.brass[1]);
  b(P.ink, 10, 13, 4, 10);
  b(P.brass[2], 11, 13, 2, 9);
  b(P.ink, 0, 1, 24, 14);
  b(P.brass[1], 1, 2, 22, 12);
  b(P.brass[2], 1, 2, 22, 10);
  b(P.brass[3], 1, 2, 22, 1);
  micro(ctx, 'OPT', 6, 4, P.ink);
  // Three steady cyan indicator dots for beams A, B, and C.
  for (const dx of [5, 11, 17]) {
    b(P.ink, dx - 1, 10, 4, 3);
    b(P.lunar[2], dx, 11, 2, 1);
    b(P.lunar[3], dx, 11, 1, 1);
  }
}

/** Twin-weight diagram on a riveted brass pedestal stanchion, standing cleanly on basalt floor. */
function paintWeightsPlaque(ctx, P) {
  const b = brush(ctx);
  // Grounded brass pedestal foot & stanchion column.
  disc(ctx, 13, 23, 8, 3, P.ink);
  disc(ctx, 13, 22, 7, 2, P.brass[1]);
  b(P.brass[3], 9, 21, 6, 1);
  b(P.ink, 11, 14, 4, 9);
  b(P.brass[2], 12, 14, 2, 8);
  b(P.brass[3], 12, 14, 1, 8);
  // Twin-weight diagram plaque mounted atop the stanchion.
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
  const top = Math.round(36 + k * 24);
  const w = Math.round(46 - k * 8);
  const h = Math.round(48 - k * 8);
  const x = 28 - (w >> 1);
  // Head-frame gantry beam seated strictly inside the shaft (visually clear below the row 5 pit handrail).
  b(P.ink, 0, 18, 56, 8);
  b(P.basalt[2], 1, 19, 54, 6);
  b(P.basalt[3], 1, 19, 54, 1);
  for (let i = 4; i < 54; i += 8) b(P.brass[2], i, 22, 2, 1);
  for (const cx of [16, 40]) {
    disc(ctx, cx, 27, 7, 7, P.ink);
    disc(ctx, cx, 27, 6, 6, P.brass[2]);
    disc(ctx, cx, 27, 4, 4, P.brass[0]);
    disc(ctx, cx, 27, 2, 2, P.brass[3]);
    // Heavy brass links.
    for (let y = 32; y < top + 3; y += 4) {
      const flat = ((y - 32) >> 2) % 2;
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
/** The King Tide gauge: high in the red until the sea calms, and then at rest in the cyan. */
function paintTideGauge(ctx, P, calm, frame) {
  paintClutchGauge(ctx, P, calm, frame);
  const b = brush(ctx);
  // The low end of its dial is water, not the green of a clutch.
  for (let y = -10; y < 3; y++) {
    for (let x = 2; x < 10; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 6.5 && d < 10) b(P.lunar[2], 15 + x, 14 + y);
    }
  }
  const a = calm ? -0.6 : -Math.PI + 0.55 + (frame ? 0.12 : 0);
  for (let r = -3; r < 9; r += 0.5) b(P.ink, 14.5 + Math.cos(a) * r, 13.5 + Math.sin(a) * r);
  if (calm) { b(P.lunar[2], 11, 19, 8, 2); b(P.lunar[3], 11, 19, 3, 1); }
}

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
function paintPlinth(ctx, P, frame, quartz = 'cracked') {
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
  const whole = quartz === 'whole';
  for (let y = 0; y < 32 && quartz !== 'empty'; y++) {
    const half = y < 10 ? 1 + Math.floor(y * 0.7) : y < 26 ? 8 : 8 - Math.floor((y - 25) / 2);
    const chipped = y < 9 && !whole ? 2 : 0; // the east shoulder has broken away
    b(P.ink, cx - half - 1, top - 26 + y, half * 2 + 2 - chipped);
    b(P.lunar[3], cx - half, top - 26 + y, Math.ceil(half * 0.7));
    b(P.lunar[2], cx - half + Math.ceil(half * 0.7), top - 26 + y, Math.ceil(half * 0.7));
    b(P.lunar[1], cx - half + Math.ceil(half * 0.7) * 2, top - 26 + y, Math.max(0, half * 2 - Math.ceil(half * 0.7) * 2 - chipped));
  }
  if (quartz !== 'empty') {
    b('#ffffff', cx - 6, top - 14, 1, 12);
    b('#ffffff', cx - 3, top - 21, 1, 4);
  } else {
    // An empty cradle, and the shaft going down under it.
    disc(ctx, cx, top + 3, 7, 3, P.ink);
    disc(ctx, cx, top + 4, 5, 2, lit);
  }
  if (whole) {
    // Aldo's collar, trued on his great-grandfather's lathe.
    b(P.ink, cx - 10, top - 7, 20, 6);
    b(P.brass[2], cx - 9, top - 6, 18, 4);
    b('#fff0c0', cx - 9, top - 6, 12, 1);
    b(lit, cx - 1, top - 24, 2, 16);
  }
  // One long crack, dark at the edges and lit from inside.
  if (quartz === 'cracked') [[3, -24], [2, -23], [2, -22], [1, -21], [2, -20], [3, -19], [2, -18], [1, -17], [0, -16], [-1, -15], [0, -14], [1, -13], [2, -12], [1, -11],
    [0, -10], [-1, -9], [-2, -8], [-1, -7], [0, -6], [1, -5], [0, -4], [-1, -3], [-2, -2], [-1, -1], [0, 0]].forEach(([x, y]) => {
    b(P.ink, cx + x, top + y, 2, 1);
    b(lit, cx + x + 2, top + y);
  });
  if (quartz === 'cracked') for (const [x, y, s] of [[3, -12, 1], [4, -13, 1], [5, -13, 1], [6, -14, 1], [-3, -8, 1], [-4, -7, 1], [-5, -7, 1], [-6, -6, 1]]) b(P.ink, cx + x, top + y, s, 1);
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

const FLOAT_LINE = 53; // where the sea meets an upright hull, in the skiff's cell: her stripe and paint stand clear of it
const SETTLING = [0.04, 0.24, 0.46]; // her heel: riding level, then touching, then going over

/** The three boats left in the bay, by the colour of their paint. */
const STRANDED = {
  bella: (P) => ({ hull: [P.vermilion[0], '#a83a30', P.vermilion[1], '#fdf4dc'], trim: ['#fdf4dc', P.brass[3]], heel: 0.66, sail: ['#d9c4a4', '#fdf4dc'], seed: 1 }),
  teal: () => ({ hull: ['#1b4a56', '#2a7080', '#4ea8a8', '#c4e6da'], trim: ['#f5c76b', '#c8965c'], heel: 0.72, flip: true, seed: 2 }),
  ochre: () => ({ hull: ['#7a4a2c', '#b0702e', '#e0a040', '#fff0c0'], trim: ['#286f82', '#c8965c'], heel: 0.62, sail: ['#7e3b3a', '#a8524a'], seed: 3 }),
};

/**
 * A fishing skiff the tide has left behind, stern down and heeled right over. The boat is drawn
 * upright in its own frame (u along the keel, v down) and then laid over by `heel`.
 */
function paintAgroundSkiff(ctx, P, { hull, trim, heel, flip = false, sail = null, seed = 1, afloat = false }) {
  const w = 68;
  const h = 66;
  const b = brush(ctx);
  const cos = Math.cos(heel);
  const sin = Math.sin(heel);
  const [cx, cy] = [34, 41];
  const at = (x) => (flip ? w - 1 - x : x);
  if (!afloat) {
    // A wet hollow scoured in the silt round it.
    disc(ctx, at(32), 54, 31, 9, P.silt[1]);
    disc(ctx, at(30), 55, 25, 6, '#2e2f26');
    disc(ctx, at(29), 56, 20, 4, P.sea[1]);
    for (const [x, y, n] of [[14, 55, 9], [30, 58, 12], [22, 53, 6], [44, 56, 5]]) b(P.sea[3], flip ? w - x - n : x, y, n, 1);
  }
  const colorAt = (px, py) => {
    if (afloat && py > FLOAT_LINE) return null;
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
  if (afloat) {
    // The water closes round her in a bright collar.
    for (let x = 0; x < w; x++) {
      if (!colorAt(x, FLOAT_LINE)) continue;
      b('#fff3e0', x - 1, FLOAT_LINE, 3, 1);
      b(P.sea[3], x - 2, FLOAT_LINE + 1, 5, 1);
      b(P.sea[0], x, FLOAT_LINE + 2, 1, 2);
    }
    return;
  }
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

/** One strand of the sea-bed that the Bella Fortuna brought home with her. Laid over her as she floats. */
function paintBellaKelp(ctx) {
  const b = brush(ctx);
  // Over the gunwale and down her side, a frond at each turn, with its tip trailing in the water.
  const strand = [0, 0, 1, 1, 2, 2, 1, 1, 2, 2].map((dx, i) => [20 + dx, 44 + i]);
  const fronds = [[17, 46], [23, 48], [18, 50], [24, 52]];
  b('#0e2a22', 16, 42, 9, 3);
  for (const [x, y] of strand) b('#0e2a22', x - 1, y, 4, 2);
  for (const [x, y] of fronds) b('#0e2a22', x - 1, y - 1, 5, 3);
  b('#58c070', 17, 43, 7, 1);
  strand.forEach(([x, y], i) => b(i % 3 === 2 ? '#9cf09a' : '#3fa45e', x, y, 2, 1));
  for (const [x, y] of fronds) b('#58c070', x, y, 3, 1);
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

/** Cast post, toothed wheel, handle, and horizontal brass drive shaft linking directly into the awning rail. */
function paintAwningCrank(ctx, P, frame) {
  const b = brush(ctx);
  const a = (frame / CRANK_FRAMES) * Math.PI * 2 - 0.6;
  const cx = 29;
  // Horizontal brass drive shaft from the awning's right roller post (x=0..4) into the crank gear hub (cx)
  b(P.ink, 0, 8, 5, 9);
  b(P.iron[1], 1, 9, 3, 7);
  b(P.iron[3], 1, 10, 2, 2);
  b(P.ink, 4, 10, cx - 8, 5);
  b(P.brass[1], 4, 11, cx - 8, 3);
  b(P.brass[3], 4, 11, cx - 8, 1);
  // Mid-shaft bearing collar & subtle rotating highlight mark
  b(P.ink, 14, 9, 4, 7);
  b(P.brass[2], 15, 10, 2, 5);
  b(P.brass[3], 15, 10, 2, 1);
  const glintX = 6 + ((frame * 3) % 14);
  if (glintX < 13 || glintX > 18) b(GLINT, glintX, 11, 2, 1);
  // Ground shadow under pedestal base
  b(P.shadow, cx - 9, 32, 18, 2);
  // Pedestal base & brass column
  b(P.ink, cx - 8, 28, 16, 5);
  b(P.iron[1], cx - 7, 29, 14, 3);
  b(P.iron[3], cx - 7, 29, 14, 1);
  b(P.ink, cx - 5, 13, 10, 17);
  b(P.brass[1], cx - 4, 14, 8, 15);
  b(P.brass[2], cx - 4, 14, 5, 15);
  b(P.brass[3], cx - 3, 14, 2, 15);
  for (let i = 0; i < 10; i++) {
    const t = a + (i / 10) * Math.PI * 2;
    b(P.ink, cx - 1 + Math.round(Math.cos(t) * 8), 11 + Math.round(Math.sin(t) * 8), 3, 3);
    b(P.brass[2], cx - 1 + Math.round(Math.cos(t) * 7), 11 + Math.round(Math.sin(t) * 7), 2, 2);
  }
  disc(ctx, cx, 12, 7, 7, P.ink);
  disc(ctx, cx, 12, 6, 6, (x, y) => (x + y < -3 ? P.brass[3] : x + y < 4 ? P.brass[2] : P.brass[1]));
  const hx = cx - 1 + Math.round(Math.cos(a) * 10);
  const hy = 11 + Math.round(Math.sin(a) * 9);
  strut(ctx, cx - 1, 11, hx, hy, 2, P.iron, P.ink);
  b(P.ink, hx - 1, hy - 2, 5, 7);
  b(P.wood[2], hx, hy - 1, 3, 5);
  b(P.wood[3], hx, hy - 1, 1, 5);
  disc(ctx, cx, 12, 2, 2, P.brass[0]);
  b(GLINT, cx - 1, 11);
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

// --- The saved night's small jokes -------------------------------------------------
// Laid over the day props, and lit warm whatever the palette, so that they show in the blue.
const NIGHT_INK = '#1a1838';

/** The tourist's guidebook, open at page nine. Two of the five stars fit. */
function paintGuidebook(ctx) {
  const b = brush(ctx);
  b(NIGHT_INK, 0, 2, 19, 11);
  b(NIGHT_INK, 2, 1, 6, 1);
  b(NIGHT_INK, 11, 1, 6, 1);
  b('#a84228', 1, 11, 17, 1);
  b('#fff6dc', 1, 3, 8, 8);
  b('#fffdf2', 10, 3, 8, 8);
  b('#fffdf2', 2, 2, 6, 1);
  b('#fffdf2', 11, 2, 6, 1);
  b('#c9a878', 9, 3, 1, 8);
  for (const x of [4, 13]) {
    b('#f0a020', x, 3);
    b('#f0a020', x - 2, 4, 5, 1);
    b('#f0a020', x - 1, 5, 3, 1);
    b('#e08a1c', x - 2, 6, 2, 1);
    b('#e08a1c', x + 1, 6, 2, 1);
    b('#ffd850', x, 4);
    b('#c9a878', x - 2, 9, 5, 1);
  }
}

/** A pennant for the loaf that is meant for the calm lady. Its foot is at the bottom left. */
function paintLoafPennant(ctx, frame) {
  const b = brush(ctx);
  const rows = frame ? [9, 8, 6, 4, 2] : [8, 9, 7, 4, 2];
  b(NIGHT_INK, 0, 0, 3, 14);
  rows.forEach((w, i) => b(NIGHT_INK, 2, i, w + 2, 3));
  rows.forEach((w, i) => b(i < 2 ? '#ff9a4a' : '#e2553a', 2, i + 1, w, 1));
  b('#fff0c0', 3, 2, 2, 2);
  b('#f5c76b', 1, 1, 1, 13);
}

/** The capstan's index, dropped into its latch: a red pointer docked on an anchor plate. */
function paintMooredLatch(ctx) {
  const b = brush(ctx);
  b(NIGHT_INK, 0, 4, 13, 14);
  b('#f5c76b', 1, 5, 11, 12);
  b('#fff0c0', 1, 5, 11, 1);
  b('#b9803f', 1, 16, 11, 1);
  b(NIGHT_INK, 2, 0, 9, 4);
  b(NIGHT_INK, 4, 4, 5, 2);
  b('#ff8a5a', 3, 1, 7, 1);
  b('#d94130', 3, 2, 7, 1);
  b('#d94130', 4, 3, 5, 1);
  b('#d94130', 5, 4, 3, 1);
  // The anchor.
  b(NIGHT_INK, 6, 7, 1, 8);
  b(NIGHT_INK, 4, 9, 5, 1);
  b(NIGHT_INK, 3, 12, 1, 2);
  b(NIGHT_INK, 9, 12, 1, 2);
  b(NIGHT_INK, 4, 14, 5, 1);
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

/** Margo's: wide, cut, and thick in the base. */
function iconBigGlass(ctx) {
  const b = brush(ctx);
  b(K, 1, 0, 14, 16);
  b('#8fb4b8', 2, 1, 12, 14);
  b('#d6ecea', 2, 1, 10, 10);
  b('#ffffff', 2, 1, 12, 1);
  b('#ffffff', 3, 3, 1, 7);
  for (const [x, y] of [[6, 4], [9, 4], [12, 4], [7, 7], [10, 7], [6, 10], [9, 10], [12, 10]]) {
    b('#6d98a0', x, y - 1); b('#6d98a0', x - 1, y); b('#6d98a0', x + 1, y); b('#6d98a0', x, y + 1);
  }
  b('#5f8790', 2, 12, 12, 3);
  b('#a9ccce', 3, 13, 6, 1);
}

/** Cheryl's: narrow and plain, with her initial in it. */
function iconSmallGlass(ctx, full) {
  const b = brush(ctx);
  b(K, 3, 2, 10, 13);
  b('#b9dcdc', 4, 3, 8, 11);
  b('#e4f6f2', 5, 3, 6, 9);
  if (full) {
    b('#4ea8a8', 5, 4, 6, 8);
    b('#9bd9d2', 5, 4, 6, 1);
    b('#ffffff', 6, 2, 3, 1);
  }
  b('#7fa8b0', 4, 12, 8, 2);
  b('#c0392b', 7, 6, 3, 1);
  b('#c0392b', 6, 7, 1, 3);
  b('#c0392b', 7, 10, 3, 1);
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

// Marks of a trade, for three residents who would otherwise be a hat and a coat. Each is drawn with the
// painter's own mirrored `px`, facing 'down', 'up' or 'left', and stays inside the 16x24 cell.
const TRADE_INK = '#261e24';

/** The Postman's cream satchel on its strap, with the morning's letters standing out of it. */
function paintMailbag(px, facing, ty) {
  const [k, strap, hide, flap, shade] = [TRADE_INK, '#fdf4dc', '#f7e2b8', '#dca868', '#a8703c'];
  const bag = (x, y) => {
    px(k, x + 1, y - 3, 5, 4);
    px('#ffffff', x + 2, y - 2, 3, 3);
    px('#d94130', x + 4, y - 2, 1, 1);
    px(k, x, y, 7, 8);
    px(hide, x + 1, y + 1, 5, 6);
    px(flap, x + 1, y + 1, 5, 2);
    px(shade, x + 1, y + 3, 5, 1);
    px('#a84228', x + 3, y + 3, 1, 2);
  };
  if (facing === 'left') {
    for (let i = 0; i < 4; i++) px(strap, 6 + i, ty + 1 + i, 2, 1);
    bag(9, ty + 3);
    // One for this door, held out in front.
    px(k, 0, ty + 3, 6, 5);
    px('#ffffff', 1, ty + 4, 4, 3);
    px('#d94130', 1, ty + 4, 1, 1);
    px(shade, 2, ty + 6, 3, 1);
    return;
  }
  const back = facing === 'up';
  for (let i = 0; i < 7; i++) px(strap, back ? 11 - i : 3 + i, ty + 1 + (i >> 1), 2, 2);
  bag(back ? 0 : 9, ty + 3);
}

/** The Ferryman's sailor collar, broader than his shoulders and square down the back. */
function paintSeaCollar(px, facing, ty) {
  const [k, linen, shade, band] = [TRADE_INK, '#fffdf2', '#c4d4e0', '#4c86c0'];
  if (facing === 'left') {
    px(k, 3, ty, 12, 6);
    px(linen, 4, ty + 1, 10, 4);
    px(shade, 11, ty + 1, 3, 4);
    px(band, 9, ty + 4, 5, 1);
    px(band, 13, ty + 1, 1, 4);
    return;
  }
  px(k, 0, ty, 16, 5);
  px(linen, 1, ty + 1, 14, 3);
  px(band, 1, ty + 3, 14, 1);
  if (facing === 'up') {
    px(k, 2, ty + 3, 12, 5);
    px(linen, 3, ty + 1, 10, 6);
    px(band, 3, ty + 5, 10, 1);
    px(band, 3, ty + 1, 1, 5);
    px(band, 12, ty + 1, 1, 5);
    return;
  }
  // The two points of it meet over a red neckerchief.
  px(linen, 3, ty + 4, 4, 2);
  px(linen, 9, ty + 4, 4, 2);
  px('#d94130', 7, ty + 4, 2, 4);
}

/** A beard in the wearer's hair colours: 'full' spreads to the chest, 'trim' keeps to the jaw. */
function paintBeard(px, facing, hy, [h0, h1, h2], cut) {
  if (facing === 'up') return;
  const long = cut === 'full' ? 2 : 0;
  if (facing === 'left') {
    const x = long ? 1 : 2; // a full one juts
    px(TRADE_INK, x, hy + 7, 8, 5 + long);
    px(h0, x + 1, hy + 8, 6, 3 + long);
    px(h1, x + 1, hy + 8, 4, 2 + long);
    px(h2, x + 1, hy + 8, 2, 2);
    px(h1, 8, hy + 5, 2, 4);
    return;
  }
  px(TRADE_INK, 3, hy + 7, 10, 4);
  px(TRADE_INK, 4, hy + 10, 8, 2 + long);
  px(h0, 4, hy + 8, 8, 3);
  px(h1, 4, hy + 8, 6, 3);
  px(h1, 5, hy + 10, 6, 1 + long);
  px(h2, 5, hy + 8, 3, 2 + long);
  px('#8a4a3c', 7, hy + 9, 2, 1);
}

/** The Tavern-Keeper's white shirt and red bowtie, between the two sides of his jacket and just clear of his chin. */
function paintShirtFront(px, facing, ty) {
  if (facing === 'up') return;
  if (facing === 'left') {
    px('#fffdf2', 4, ty + 2, 3, 2);
    px('#d94130', 4, ty + 2, 2, 2);
    return;
  }
  px('#4c1824', 5, ty + 2, 6, 6);
  px('#fffdf2', 6, ty + 2, 4, 6);
  px('#d94130', 5, ty + 2, 6, 2);
  px('#4c1824', 7, ty + 3, 2, 1);
}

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

  if (cfg.seaCollar) paintSeaCollar(px, facing, ty);
  if (cfg.shirtFront) paintShirtFront(px, facing, ty);

  // Head & Face (y = 2..12)
  const hy = 2 + yOff;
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
    if (cfg.mustache === 'thin') px(h0, 3 + lean, hy + 9, 4, 1);
    else if (cfg.mustache) px(h0, 3 + lean, hy + 8, 4, 2);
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
    if (cfg.mustache === 'thin') {
      px(h0, 6, hy + 9, 4, 1);
    } else if (cfg.mustache) {
      px(h0, 4, hy + 8, 8, 2);
      px(h1, 5, hy + 8, 6, 1);
    }
    if (cfg.sunburnNose) px('#d94130', 7, hy + 7, 2, 2);
  }
  if (cfg.beard) paintBeard(px, facing, hy, cfg.hair, cfg.beard);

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
  } else if (cfg.hat === 'cap') {
    const capCol = cfg.capColor ?? '#2e4466';
    px(k, 3 + lean, hy - 1, 10, 4);
    px(capCol, 4 + lean, hy, 8, 2);
    px('#e8c568', 7 + lean, hy, 2, 1);
    px(k, 2 + lean, hy + 2, 12, 1);
  } else if (cfg.hat === 'kerchief') {
    px(k, 3, hy, 10, 5);
    px('#d94130', 4, hy + 1, 8, 3);
    px('#f6a08a', 5, hy + 1, 4, 1);
  } else if (cfg.hat === 'souwester') {
    px(k, 2, hy - 1, 12, 5);
    px('#e6a84c', 3, hy, 10, 3);
    px('#f6dc8a', 4, hy, 6, 1);
    if (idle) px('#9bd9d2', 12, hy + 5, 1, 2); // water drip off cap!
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
  if (cfg.prop === 'scoop') {
    px(k, 12, ty - 1 + (idle ? -1 : 0), 3, 7);
    px('#c8965c', 13, ty + (idle ? -1 : 0), 1, 5);
  } else if (cfg.prop === 'satchel') {
    paintMailbag(px, facing, ty);
  } else if (cfg.prop === 'fan') {
    const fx = idle ? 12 : 11;
    px(k, fx, ty + 1, 4, 5);
    px('#fffdf2', fx + 1, ty + 2, 2, 3);
  } else if (cfg.prop === 'scissors') {
    px('#eef3ec', 12 + (idle ? 1 : 0), ty + 2, 3, 3);
  } else if (cfg.prop === 'wine_glass') {
    // Held up by the stem, and out of sight behind his back. He lifts it to the light when he is idle.
    if (facing !== 'up') {
      const [gx, gy] = [facing === 'left' ? 0 : 11, ty + (idle ? -1 : 1)];
      px(TRADE_INK, gx, gy, 5, 5);
      px('#9bd9d2', gx + 1, gy, 3, 4);
      px('#fffdf2', gx + 1, gy, 1, 3);
      px(TRADE_INK, gx + 1, gy + 5, 3, 3);
      px('#9bd9d2', gx + 2, gy + 4, 1, 3);
    }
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

/**
 * The Tile-Polisher, down on both knees and buffing: low and wide where every passer-by is tall and
 * narrow, in a violet apron that nobody else in town wears and the red bandana of his portrait. `dir` only picks the
 * side the cloth is on, because the work is always on the floor. The cloth moves each frame and leaves a gleam.
 */
function paintTilePolisher(ctx, dir, frame) {
  const flip = dir === 'right' || dir === 'up';
  const px = (color, x, y, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(flip ? 28 - x - w : x, y, w, h);
  };
  const k = '#261e24';
  const [sk0, sk1, sk2] = SKIN_TAN;
  const [v0, v1, v2] = ['#4c2f78', '#7648a8', '#a47ad2'];
  const [c0, c1, c2] = ['#a8302a', '#d94130', '#f6a08a'];
  const reach = [0, 2, 1, -1][frame];

  // Soles, shins and the seat resting on them.
  px(k, 15, 14, 12, 8);
  px('#284c66', 16, 15, 9, 6);
  px('#3c6e8e', 16, 15, 8, 3);
  px('#4a2f22', 23, 18, 3, 3);
  px(k, 16, 18, 7, 1);
  // A back bent low over the work, with the apron strings crossing it.
  px(k, 9, 8, 16, 9);
  px(k, 11, 7, 12, 1);
  px('#dfc394', 10, 9, 14, 7);
  px('#fff3d6', 12, 8, 10, 3);
  px(v0, 10, 12, 13, 5);
  px(v1, 10, 12, 12, 3);
  px(v2, 11, 12, 6, 1);
  px(v1, 19, 9, 2, 4);
  px(v2, 22, 12, 3, 2); // the bow
  // Head down, bandana first.
  px(k, 4, 3, 11, 10);
  px(sk1, 5, 8, 7, 4);
  px(sk2, 5, 8, 4, 2);
  px(sk0, 9, 11, 3, 1);
  px(k, 6, 9, 1, 2);
  px('#5e4238', 11, 8, 3, 3);
  px(k, 5, 2, 9, 1);
  px(c0, 5, 3, 9, 5);
  px(c1, 5, 3, 8, 4);
  px(c2, 6, 3, 4, 1);
  px(k, 2, 7, 10, 2); // the peak
  px(c1, 3, 7, 8, 1);
  // Both arms straight down on a folded cloth.
  const cloth = 4 - reach;
  px(k, cloth + 3, 13, 7, 7);
  px(sk1, cloth + 4, 14, 5, 4);
  px(sk2, cloth + 4, 14, 2, 4);
  px(k, cloth - 1, 17, 11, 5);
  px('#ffffff', cloth, 18, 9, 3);
  px('#9bd9d2', cloth, 20, 9, 1);
  px(sk1, cloth + 3, 17, 4, 2);
  // The tile it has just left.
  const [gx, gy] = [[1, 14], [15, 23], [12, 23], [1, 15]][frame];
  const glint = frame === 0 || frame === 3 ? '#ffffff' : '#c4fbff';
  px(glint, gx - 1, gy, 3, 1);
  px(glint, gx, gy - 1, 1, 3);
}

// --- Cats --------------------------------------------------------------------------
// k ink, m coat, l light coat, d markings, w bib and socks, e eye, i ear and nose.
// "l" on the back is a highlight and "d" the tabby bars, so a cat of one colour has quiet ones.
const CAT_SIDE = [
  '..k...k...............',
  '.kik.kmk..............',
  '.kmmkmmk..............',
  '.kmdmdmmk.............',
  'kmmmmmmdk.............',
  'kmemmmmmkkkkkkkkkk....',
  'kmkmmmddmlldlldlldk...',
  'iwwmmmmmmmdmmdmmdmmk..',
  'kwwwmmddmmdmmdmmdmmk..',
  '.kkwwmmmmmdmmdmmdmmk..',
  '...kkkwwmmmmmmmmmmmk..',
  '.....kwwllllllmmmmmk..',
  '.....kwwkkkkkkkmmmk...',
];
// Two tails, an S held high and the same one flicked over.
const CAT_TAILS = [
  ['...kkk', '..kmmk', '..kdkk', '..kmk.', '...kmk', '...kdk', '..kmmk', '.kmmk.'],
  ['.kkk..', '.kmmk.', '.kkdk.', '..kmk.', '.kmmk.', '.kdk..', '.kmmk.', '.kmmk.'],
];
const CAT_FACE = [
  '.k.......k.',
  'kmk.....kmk',
  'kimkkkkkmik',
  'kimdmdmdmik',
  'kmmdmdmdmmk',
  'kmmmmdmmmmk',
  'kmeemmmeemk',
  'kmekmmmkemk',
  'kdmwwiwwmdk',
  '.kmwkwkwmk.',
  '..kkwwwkk..',
];
const CAT_BLINK = [...CAT_FACE.slice(0, 6), 'kmmmmmmmmmk', 'kmkkmmmkkmk', ...CAT_FACE.slice(8)];
const CAT_NAPE = [
  '.k.......k.',
  'kmk.....kmk',
  'kmmkkkkkmmk',
  'kmmmdmdmmmk',
  'kmmmdmdmmmk',
  'kmmmmdmmmmk',
  'kddmmdmmddk',
  'kmmmmdmmmmk',
  'kddmmdmmddk',
  '.kmmmdmmmk.',
  '..kkkkkkk..',
];
const CAT_SIT_FRONT = [
  '..kmwwwmk..',
  '.kmmwwwmmk.',
  '.kdmwwwmdk.',
  'kmmmmwmmmmk',
  'kddmmkmmddk',
  'kmmmmkmmmmk',
  'kmkwwkwwkmk',
  '.kkkkkkkkk.',
];
const CAT_SIT_BACK = [
  '..kmmdmmk..',
  '.kmmmdmmmk.',
  '.kddmdmddk.',
  'kmmmmdmmmmk',
  'kdddmdmdddk',
  'kmmmmdmmmmk',
  'kmmmmmmmmmk',
  '.kkkkkkkkk.',
];
// The tail of a sitting cat, coming round from behind: at rest, and with the tip up.
const CAT_CURL = [
  ['.....', '.....', '..kk.', '.kmmk', 'kkdmk', 'mmmk.', 'dmkk.', 'kk...'],
  ['.kkk.', 'kmmdk', 'kkkmk', '..kdk', 'kkmmk', 'mdmk.', 'mkk..', 'k....'],
];

const CAT_BOX = { side: [26, 18, 12, 17], front: [17, 20, 7, 19] };

/** A coastal cat. Frames: 0 at ease, 1 and 2 walking, 3 a slow blink and a swish of the tail. */
function paintCat(ctx, key, dir, frame) {
  const b = brush(ctx);
  const { k, m, l, d, w } = key;
  const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const swish = frame === 3 || frame === 2 ? 1 : 0;
  if (dir === 'left' || dir === 'right') {
    const flip = dir === 'right';
    const px = (color, x, y, bw, bh) => b(color, flip ? 26 - x - bw : x, y, bw, bh);
    const put = (rows, x, y, using) => stamp(ctx, rows, using, flip ? 26 - x - rows[0].length : x, y, flip);
    const leg = (x, lean, fur, sock) => {
      px(k, x - 1, 13, 5, 2);
      px(fur, x, 13, 3, 2);
      px(k, x - 1 + lean, 15, 4, 3);
      px(fur, x + lean, 15, 2, 1);
      px(sock, x + lean, 16, 2, 1);
      if (lean <= 0) px(k, x - 2 + lean, 16, 1, 1); // toes point the way it is going
    };
    leg(8, -step * 2, d, m);
    leg(14, step * 2, d, m);
    put(CAT_TAILS[swish], 17, 0, key);
    put(CAT_SIDE, 1, 1, key);
    leg(6, step * 2, m, w);
    leg(17, -step * 2, m, w);
    if (frame === 3) { px(m, 3, 6, 1, 1); px(k, 2, 7, 2, 1); }
    return;
  }
  const back = dir === 'up';
  if (!step) {
    // Sitting up, paws together, tail round one side.
    stamp(ctx, CAT_CURL[swish], key, 11, 12);
    stamp(ctx, back ? CAT_SIT_BACK : CAT_SIT_FRONT, key, 2, 12);
    stamp(ctx, back ? CAT_NAPE : frame === 3 ? CAT_BLINK : CAT_FACE, key, 2, 1);
    return;
  }
  // Coming or going: tail up behind, one paw in front of the other.
  const tail = (x, y, h) => {
    b(k, x - 1, y + 1, 4, h); b(m, x, y + 1, 2, h); b(k, x + step, y - 1, 4, 3); b(m, x + 1 + step, y, 2, 1);
    for (let i = 3; i < h; i += 3) b(d, x, y + i, 2, 1);
  };
  const paw = (x, lift, tone) => { b(k, x - 1, 15, 4, 5 - lift); b(m, x, 15, 2, 4 - lift); b(tone, x, 17 - lift, 2, 2); };
  if (!back) tail(12, 2, 11);
  b(k, 3, 11, 9, 6);
  b(m, 4, 11, 7, 5);
  b(back ? d : w, back ? 7 : 6, 12, back ? 1 : 3, 4);
  if (back) for (const y of [12, 14]) { b(d, 4, y, 2, 1); b(d, 9, y, 2, 1); }
  else b(l, 4, 12, 1, 3);
  paw(4, step > 0 ? 1 : 0, w);
  paw(9, step > 0 ? 0 : 1, w);
  stamp(ctx, back ? CAT_NAPE : CAT_FACE, key, 2, 2);
  if (back) {
    // From the rump it bends out to one side and up past the ear.
    const bend = [[7, 14], [8, 14], [9, 13], [10, 12], [11, 11], [12, 10], [12, 8], [12, 6], [12 + step, 4], [12 + step, 2]];
    for (const [x, y] of bend) b(k, x - 1, y - 1, 4, 4);
    bend.forEach(([x, y], i) => b(i % 3 === 2 ? d : m, x, y, 2, 2));
  }
}

// --- The five principals -------------------------------------------------------
// Tommaso, Bellini, Vera, Aldo and Nina are drawn pixel by pixel like Cheryl, in the colors of their portraits,
// so that each has a build and an outline of their own. Rows run head, then body, then legs, and fill the
// 16x24 cell. `legs` holds stand, stepA and stepB. `extra` adds what they carry, and what they do when idle.

/** `frame`: 0 stand, 1 stepA, 2 stepB, 3 idle. The body sinks a pixel on a step, as Cheryl's does. */
function paintPrincipal(ctx, { key, poses, extra }, dir, frame) {
  const flip = dir === 'right';
  const facing = flip ? 'left' : dir;
  const { head, body, legs, idle = body } = poses[facing];
  const step = frame === 1 || frame === 2;
  const sink = step ? 1 : 0;
  const nod = frame === 3 ? 1 : 0;
  const b = brush(ctx);
  const px = (color, x, y, w = 1, h = 1) => b(color, flip ? 16 - x - w : x, y, w, h);
  stamp(ctx, legs[step ? frame : 0], key, 0, 20, flip);
  stamp(ctx, nod ? idle : body, key, 0, 20 - body.length + sink, flip);
  stamp(ctx, head, key, 0, 20 - body.length - head.length + sink + nod, flip);
  extra?.(px, facing, frame, sink);
}

// The widest body in town, inside its biggest apron. w/W/d apron and toque, b/B linen, r kerchief.
const TOMMASO = {
  key: {
    k: '#261e24', w: '#fffdf2', W: '#d8cbb4', b: '#dfc394', B: '#b99468', r: '#d94130',
    H: '#36221c', h: '#58382e', L: '#f6cda0', s: '#e6ab82', S: '#c98662', q: '#e88a78', p: '#554e5e',
  },
  poses: {
    down: {
      head: [
        '.....kkkkkkkk...',
        '....kwwwwwwwWk..',
        '...kwwwwwwwwWWk.',
        '...kwwwwWwwWWWk.',
        '....kwWwwWwWWk..',
        '...kwwwwwwwwWk..',
        '...khLLLLLLsHk..',
        '..ksLkLLLLkssSk.',
        '..ksLkLLLLksSSk.',
        '..kLqqLsssqqsSk.',
        '...khhHhhHhHHk..',
        '...kHssrrssSHk..',
      ],
      body: [
        '..kkbrrrrrrrBkk.',
        '.kbbbwwrrwwbBBk.',
        'kbbbwwwwwwwwBBBk',
        'kbbwwwwwwwwwWBBk',
        'kbbwwwwwwwwwWBBk',
        'kLskWWWWWWWWksSk',
        '.kkwwwwwwwwwWkk.',
        '..kwwwwwwwwwWk..',
      ],
      idle: [
        '..kkbrrrrrrrBkk.',
        '.kbbbwwrrwwbBBk.',
        'kbbbwwwwwwwwBBBk',
        'kbBkkwwwwwwkkBBk',
        'kbbbLskwwkLsBBBk',
        '.kkkLskWWkLskkk.',
        '..kwkkwwwwkkWk..',
        '..kwwwwwwwwwWk..',
      ],
      legs: [
        ['..kwwwwwwwwWWk..', '...kkkkkkkkkk...', '...kHHHkkHHHk...', '...kkkkkkkkkk...'],
        ['..kwwwwwwwwWWk..', '...kpppkkkkkk...', '...kHHHkkHHk....', '...kkkkk.kk.....'],
        ['..kwwwwwwwwWWk..', '...kkkkkkpppk...', '....kHHkkHHHk...', '.....kk.kkkkk...'],
      ],
    },
    up: {
      head: [
        '...kkkkkkkk.....',
        '..kwwwwwwwWk....',
        '.kwwwwwwwwWWk...',
        '.kwwwWwwWwWWk...',
        '..kwwWwWwWWk....',
        '..kwwwwwwwwWk...',
        '..khhhhhhhhHk...',
        '..kshhhhhhhHSk..',
        '..kshhhhhhHHSk..',
        '...khhhhhHHHk...',
        '...kHhhhHHHHk...',
        '....kssssSSk....',
      ],
      body: [
        '..kkrrrrrrrrkk..',
        '.kbwbbrrrbbbWBk.',
        'kbbbwbbbbbbWBBBk',
        'kbbbbwbbbbWbBBBk',
        'kbbbbbwWWWbbBBBk',
        'kLskwwwkkwwwksSk',
        '.kkwWkwkkwkwWkk.',
        '..kbbkwkkWkbBk..',
      ],
      legs: [
        ['..kwbbkkkkbBWk..', '...kkkkkkkkkk...', '...kHHHkkHHHk...', '...kkkkkkkkkk...'],
        ['..kwbbkkkkbBWk..', '...kpppkkkkkk...', '...kHHHkkHHk....', '...kkkkk.kk.....'],
        ['..kwbbkkkkbBWk..', '...kkkkkkpppk...', '....kHHkkHHHk...', '.....kk.kkkkk...'],
      ],
    },
    left: {
      head: [
        '.....kkkkkkkk...',
        '....kwwwwwwwWk..',
        '...kwwwwwwwwWWk.',
        '...kwwWwwWwWWWk.',
        '....kwwWwWwWWk..',
        '....kwwwwwwwWk..',
        '....kLLLhhhhHk..',
        '...kLLLLLshhHk..',
        '..kLLkLLLsLsHk..',
        '..kssLLqLsssHk..',
        '...khhhhHLssk...',
        '....kHrsssSk....',
      ],
      body: [
        '...kkrrrrrBkk...',
        '..kwwwrrbbbBBk..',
        '.kwwwwwbbbbbBBk.',
        'kwwwwwkbbbbbBBk.',
        'kwwwwwkbbbbBBBk.',
        'kwwwwwkbbbbBkwk.',
        'kwwwwwWkLskkwkk.',
        '.kwwwwWkkkBBkwk.',
      ],
      legs: [
        ['.kwwwwwwWppppk..', '..kkkkkkkkkkk...', '...kHHHHkHHk....', '...kkkkkkkk.....'],
        ['.kwwwwwwWppppk..', '..kkkkkkkppppk..', '..kHHHk..kkHHk..', '..kkkkk...kkkk..'],
        ['.kwwwwwwWppppk..', '..kkkkkkkkkkk...', '....kkHHHkHk....', '....kkkkkkkk....'],
      ],
    },
  },
  extra(px, facing, frame) {
    // Two claps, and out comes the flour.
    if (frame === 3 && facing === 'down') for (const [x, y] of [[7, 14], [5, 13], [10, 13]]) px('#fffdf2', x, y);
  },
};

// The narrowest, and the straightest. t/T/o coat, c/C cap, y brass, w paper, b board.
const BELLINI = {
  key: {
    k: '#261e24', c: '#6b5a45', C: '#9e8660', y: '#e8c568', H: '#383042', L: '#f6cda0', s: '#e6ab82', S: '#c98662',
    T: '#d4b282', t: '#a88658', o: '#785d3c', r: '#7a1f1b', w: '#fffdf2', b: '#b88a3e',
  },
  poses: {
    down: {
      head: [
        '....kkkkkkkk....',
        '...kCCCyycCck...',
        '..kCCCywwycCck..',
        '..kCCcyyyyccck..',
        '...kbbbyybbbk...',
        '...kkkkkkkkkk...',
        '....kHLLLsHk....',
        '...ksHHLLHHSk...',
        '...ksLkLskSSk...',
        '....kLLssSSk....',
        '....kLskkSSk....',
        '....kwsssSwk....',
      ],
      body: [
        '...kkwwrrwwkk...',
        '..kyTtwrrwtyok..',
        '..kTttkyykttok..',
        '..kTtkkyykkkok..',
        '..kTtkwwwwbkok..',
        '..kTLkooowbkLk..',
        '..kTskwwwwbkSk..',
        '..kkkkoowwbkkk..',
      ],
      idle: [
        '...kkwwrrwwkk...',
        '..kyTtwkkwtyok..',
        '..kTttkyykkkok..',
        '..kTLkwwwwbkok..',
        '..kTskooowbkLk..',
        '..kTtkwwwwbkSk..',
        '..kTtkoowwbkok..',
        '..kkkkkkkkkkkk..',
      ],
      legs: [
        ['...kttkkkkook...', '...ktokkkkook...', '...kookkkkook...', '...kkkkkkkkkk...'],
        ['...kttkkkkook...', '...ktok..kook...', '...kook..kkk....', '...kkkk.........'],
        ['...kttkkkkook...', '...ktok..kook...', '....kkk..kook...', '.........kkkk...'],
      ],
    },
    up: {
      head: [
        '....kkkkkkkk....',
        '...kCCCCcccck...',
        '..kCCCCCccccck..',
        '..kCCCccccccck..',
        '...kbbbbbbbbk...',
        '...kcccccccck...',
        '....kHHHHHHk....',
        '...ksHHHHHHSk...',
        '...ksHHHHHHSk...',
        '....kHHHHHHk....',
        '....kksssSkk....',
        '....kwwwwwwk....',
      ],
      body: [
        '...kkwwwwwwkk...',
        '..kyTttttttyok..',
        '..kTttttttttok..',
        '..kTtttkttttok..',
        '..kTtttkttttok..',
        '..kTtybbbbytok..',
        '..kLstttkttSSk..',
        '..kkkttokttkkk..',
      ],
      legs: [
        ['...kttokkkook...', '...ktokkkkook...', '...kookkkkook...', '...kkkkkkkkkk...'],
        ['...kttokkkook...', '...ktok..kook...', '...kook..kkk....', '...kkkk.........'],
        ['...kttokkkook...', '...ktok..kook...', '....kkk..kook...', '.........kkkk...'],
      ],
    },
    left: {
      head: [
        '....kkkkkkkk....',
        '...kyCCCCcccck..',
        '..kywCCCccccck..',
        '..kyyCcccccck...',
        '...kybbbbbbbk...',
        '.kkkkkkkkkkkk...',
        '....kLLLsHHHk...',
        '....kHHLssHHk...',
        '....kkLsLSHHk...',
        '...kLLLssSHk....',
        '....kkLssSk.....',
        '....kwwsswk.....',
      ],
      body: [
        '....krwwwwkk....',
        '....ktTTyottk...',
        '.kkkkkTTttoook..',
        '.kwwbkTTttoook..',
        '.kwobkkTttoook..',
        '.kwwbkskkttook..',
        '.kwobkssTTtook..',
        '.kwwbkkkkttook..',
      ],
      idle: [
        '....krwwwwkk....',
        '.kkkktTTyottk...',
        '.kwwbkTTttoook..',
        '.kwobkTTttoook..',
        '.kwwbkskkttook..',
        '.kwobkssTTtook..',
        '.kwwbkkkkttook..',
        '.kkkkkttttoook..',
      ],
      legs: [
        ['.kkkkkttttook...', '.....kttook.....', '....kkoook......', '....kkkkkk......'],
        ['.kkkkkttttook...', '....kttkkook....', '...kook..kook...', '...kkkk..kkkk...'],
        ['.kkkkkttttook...', '.....kttook.....', '.....kkokok.....', '.....kkkkkk.....'],
      ],
    },
  },
};

// A bell of green skirt under a cream shawl, and a round hat on the back of her head. e/E straw, G/g/d smock, y lemon.
const VERA = {
  key: {
    k: '#261e24', E: '#f4e4c1', e: '#c8a870', b: '#8f6c3a', i: '#e6e0da', h: '#8f888c', L: '#f6cda0', s: '#e6ab82', S: '#c47e58',
    w: '#fffbe8', W: '#dfc394', G: '#6f9954', g: '#3f6338', d: '#2b4629', y: '#f2d020', a: '#b88a3e',
  },
  poses: {
    down: {
      head: [
        '.....kkkkkk.....',
        '...kkEEEEEEkk...',
        '..kEEeeeeeeEEk..',
        '..kEbiihhhbeEk..',
        '..kEiiiiihhhek..',
        '..kEhLLLLLshbk..',
        '...khsLLLsShk...',
        '...kakLLkakhk...',
        '...kskLLkssSk...',
        '....kLsSSsSk....',
        '....kkSssSkk....',
      ],
      body: [
        '..kkwwkSSkWWkk..',
        '.kwGwGwwswwwWWk.',
        '.kwwyywwwwwwWWk.',
        '.kwGyyGwaawWWWk.',
        '.kkLkwwwwWWkskk.',
        '...kkkwwWkkkk...',
        '...kGGkkkGggk...',
        '..kGGGGgGGggdk..',
        '..kGGGGgGGggdk..',
      ],
      legs: [
        ['.kGGGGGgGGGggdk.', '.kGGGgGGGGgggdk.', 'kGGGGgGGGGgggddk', 'kkkkkkkkkkkkkkkk'],
        ['.kGGGGGgGGGggdk.', 'kGGGgGGGGgggddk.', 'kGGGgGGGGgggddk.', 'kkkkkkkkkkkkkk..'],
        ['.kGGGGGgGGGggdk.', '.kGGGgGGGGgggddk', '.kGGGgGGGGgggddk', '..kkkkkkkkkkkkkk'],
      ],
    },
    up: {
      head: [
        '.....kkkkkk.....',
        '...kkEEEEEEkk...',
        '..kEEEeeeeEEEk..',
        '.kEEeEEEEeeEEek.',
        '.kEeEEEEEeeeEek.',
        '.kEeGGGgggggEek.',
        '.kEEeeeeeeeEeek.',
        '..kEEEEEEEeeek..',
        '..kkkkkkkkkkkk..',
        '...kiihiihhhk...',
        '...kihiiihhhk...',
        '...kkhiihhhkk...',
      ],
      body: [
        '..kkwwkhhkWWkk..',
        '.kwwwwwkkwWWWWk.',
        '.kwwwwwwwwwWWWk.',
        '.kwwWwwwwwWWWWk.',
        '.kkwwWwwwWWWWkk.',
        '..kkkwwwWWWkkk..',
        '...kGkkWWkggk...',
        '..kGGGGkkGggdk..',
      ],
      legs: [
        ['.kGGGGGgGGGggdk.', '.kGGGgGGGGgggdk.', 'kGGGGgGGGGgggddk', 'kkkkkkkkkkkkkkkk'],
        ['.kGGGGGgGGGggdk.', 'kGGGgGGGGgggddk.', 'kGGGgGGGGgggddk.', 'kkkkkkkkkkkkkk..'],
        ['.kGGGGGgGGGggdk.', '.kGGGgGGGGgggddk', '.kGGGgGGGGgggddk', '..kkkkkkkkkkkkkk'],
      ],
    },
    left: {
      head: [
        '......kkkkk.....',
        '....kkEEEEEkk...',
        '....kEeeeeEEEk..',
        '....kiihhbeEEEk.',
        '...kiiihhhbeEEk.',
        '...kLLhihhbeEEk.',
        '...kLLLkihhhEek.',
        '..kLkaLkaihhek..',
        '..kLLkLsShhkk...',
        '...kSLssSkihhk..',
        '...kLsSsk.khhk..',
        '....kkSSsk.kk...',
      ],
      body: [
        '....kwkSSwWk....',
        '...kwwwsswWWk...',
        '..kwGywwwwWWWk..',
        '..kwyywwwwwWWk..',
        '..kkGwwwwwWWWk..',
        '..kLskwwwWWWk...',
        '...kkkkWWWgkk...',
        '...kGGGkkgggdk..',
      ],
      legs: [
        ['..kGGGGgGGgggdk.', '..kGGGgGGGgggdk.', '.kGGGGgGGGggggdk', '.kkkkkkkkkkkkkkk'],
        ['..kGGGGgGGgggdk.', '.kGGGgGGGGgggdk.', 'kGGGGgGGGggggdk.', 'kkkkkkkkkkkkkkk.'],
        ['..kGGGGgGGgggdk.', '..kGGGgGGGgggddk', '..kGGGgGGGggggdk', '..kkkkkkkkkkkkkk'],
      ],
    },
  },
  extra(px, facing, frame) {
    // Idle, she turns her glasses to the light.
    if (frame === 3 && facing === 'down') { px('#fffbe8', 4, 8); px('#fffbe8', 11, 8); }
    if (frame === 3 && facing === 'left') px('#fffbe8', 4, 8);
  },
};

// Stooped, so his back is as high as his chin. t/T/o coat, a apron straps, y brass, c glass.
const ALDO = {
  key: {
    k: '#261e24', i: '#f0ece8', h: '#c4beba', H: '#8c8686', L: '#f6cda0', s: '#e6ab82', y: '#e8c568', c: '#9bd9d2',
    T: '#9f6c40', t: '#74492e', o: '#4a2f22', a: '#f2a860', p: '#36323e', w: '#fff0c0',
  },
  poses: {
    down: {
      head: [
        '................',
        '......kkkkkk....',
        '..kkkkLLLssskk..',
        '.kwyykkLLssssk..',
        'kwycyykttttttk..',
        'kyccyykLLLsssk..',
        '.kyyykhLLLshHk..',
        '..kkkhhLLhhHHk..',
        '..khykyLLykyHk..',
        '..kiisLLsssHHk..',
        '..kiihhhhhhHHk..',
        '..kiiihsshhhHk..',
      ],
      body: [
        '..kiiihhhhhHHk..',
        '.kTkiihhhhHHkok.',
        '.kTtkiihhHHktok.',
        '.kTtkkihhHkktok.',
        '.kTtttkkkkttook.',
        '.kTkttttttttkok.',
        '.kLkttttttttksk.',
        '..kktttttttokk..',
      ],
      legs: [
        ['...kttttttook...', '...kppkkkppk....', '...kooskkoook...', '...kkkkkkkkkk...'],
        ['...kttttttook...', '...kppk.kkkk....', '...koookoook....', '...kkkkkkkk.....'],
        ['...kttttttook...', '...kkkkkkppk....', '....koookoook...', '.....kkkkkkkk...'],
      ],
    },
    up: {
      head: [
        '................',
        '....kkkkkk......',
        '..kksLLssskkkk..',
        '..ksLLLsskywyyk.',
        '..ktttttttyccyyk',
        '..kLLLssskyccyyk',
        '..khLLssshkyyyk.',
        '..kihhhhhhHkkk..',
        '..kiihhhhhHHk...',
        '...khihhhhHk....',
        '..kkaTThhttakk..',
        '..kTTattttatok..',
      ],
      body: [
        '.kTTtattttattok.',
        '.kTTttattatttok.',
        '.kTttttaattttok.',
        '.kTttttaatttook.',
        '.kTttttaatttook.',
        '.kTkttttttttkok.',
        '.kLkaaaaaaaaksk.',
        '..kkttttttttkk..',
      ],
      legs: [
        ['...kttttttook...', '....kppkkkppk...', '...koookkoook...', '...kkkkkkkkkk...'],
        ['...kttttttook...', '...kppk.kkkk....', '...koookoook....', '...kkkkkkkk.....'],
        ['...kttttttook...', '...kkkkkkppk....', '....koookoook...', '.....kkkkkkkk...'],
      ],
    },
    left: {
      head: [
        '................',
        '....kkkkkk......',
        '.kkkkLLLssskk...',
        'kwyykkLLssssk...',
        'kycyyktttttttk..',
        'kyccykLLsssshk..',
        '.kyykLLLsshhHk..',
        '..kLLLLLssHhHk..',
        '.kLyykyyyyshHk..',
        '.kLiLLsshhhHkkk.',
        'kiiiihhhhhHkTTok',
        'kiiiihhhhHkTttok',
      ],
      body: [
        'kiiihhhhHkTttttk',
        '.kiihhhHkTttttok',
        '.kkihhHkTtttttok',
        '..kkkkkTttttttok',
        '..kttkTttttttook',
        '..kttkTttttttok.',
        '..kttkkssktttok.',
        '...kttkkkttook..',
      ],
      legs: [
        ['...kttttttook...', '....kkppppk.....', '...koookook.....', '...kkkkkkkk.....'],
        ['...kttttttook...', '...kppkkkppk....', '..koook..koook..', '..kkkkk..kkkkk..'],
        ['...kttttttook...', '.....kpppk......', '....koookok.....', '....kkkkkkk.....'],
      ],
    },
  },
  extra(px, facing, frame, sink) {
    // The pouch of small tools on one hip: tweezers, a brass key, and a flap.
    const x = facing === 'up' ? 0 : 10;
    const y = 15 + sink;
    px('#261e24', x, y, 6, 8);
    px('#f0ece8', x + 1, y + 1, 1, 2);
    px('#e8c568', x + 3, y + 1, 2, 2);
    px('#c8703a', x + 1, y + 3, 4, 4);
    px('#f2a860', x + 1, y + 3, 4, 1);
    px('#fff0c0', x + 2, y + 5);
    if (frame === 3 && facing !== 'up') px('#fff0c0', 2, 5, 2, 2); // the lens catches the light
  },
};

// Eleven years old and mostly hair. r/R cap, w wool, t/T/o jersey.
const NINA = {
  key: {
    k: '#261e24', R: '#c94e38', r: '#e67e56', w: '#f4e4c1', H: '#3b241c', h: '#663e2e', L: '#f6cda0', s: '#e6ab82',
    q: '#e88a78', t: '#286f82', T: '#4ea8a8', o: '#183d56',
  },
  poses: {
    down: {
      head: [
        '................',
        '................',
        '....kkkkkk......',
        '..kkrrrrRRkk....',
        '..krrrrRRRRRk...',
        '.kwwRwwRwwRwwk..',
        '.kkwwwwwwwwwkk..',
        'khhkhLLLLshkhhk.',
        'khHhLLLLLsshHhk.',
        'kHhhLkLLLkshhHk.',
        '.khHqkLLskqHhk..',
        'khhhksLssskhhhk.',
        'kHhHkkssskkhHhk.',
      ],
      body: [
        '.kkkkTTtTtkkkk..',
        '..kTTTtTtTtok...',
        '.kwwwwwwwwwwwk..',
        '.kTTtTtTtTtook..',
        '.kwwwwwwwwwwkk..',
        '.kLskTtTttok....',
        '..kkwwwwwwwk....',
      ],
      legs: [
        ['...kook.kook....', '...kssk.kssk....', '...kHHk.kHHk....', '...kkkk.kkkk....'],
        ['...kook.kook....', '...kssk.kHHk....', '...kHHk.kkkk....', '...kkkk.........'],
        ['...kook.kook....', '...kHHk.kssk....', '...kkkk.kHHk....', '........kkkk....'],
      ],
    },
    up: {
      head: [
        '................',
        '................',
        '......kkkkkk....',
        '....kkrrrRRRkk..',
        '...krrrrRRRRRk..',
        '..kwwRwwRwwRwwk.',
        '..kkwwwwwwwwwkk.',
        '.khhkhhHhhHhkhhk',
        '.khHhhhhHhhhhHhk',
        '.kHhhHhhhhHhhhHk',
        '..khhhhHhhhhHhk.',
        '.khhHhhhhHhhhhhk',
        '.kHhkhHhhhHkhHhk',
      ],
      body: [
        '..kkkkhhHhkkkk..',
        '...kTTtTtTtok...',
        '..kwwwwwwwwwwwk.',
        '..kTTtTtTtTtook.',
        '..kkwwwwwwwwwwk.',
        '....kTtTttoksLk.',
        '....kwwwwwwwkk..',
      ],
      legs: [
        ['....kook.kook...', '....kssk.kssk...', '....kHHk.kHHk...', '....kkkk.kkkk...'],
        ['....kook.kook...', '....kssk.kHHk...', '....kHHk.kkkk...', '....kkkk........'],
        ['....kook.kook...', '....kHHk.kssk...', '....kkkk.kHHk...', '.........kkkk...'],
      ],
    },
    left: {
      head: [
        '................',
        '................',
        '......kkkkkk....',
        '....kkrrrRRRkk..',
        '...krrrrRRRRRRk.',
        '...kwwRwwRwwRwk.',
        '...kwwwwwwwwwkk.',
        '....kLLhhHhhHhhk',
        '...kLLLLshhhhHhk',
        '...kLkLLsshHhhHk',
        '..kLLLqLsskhhhk.',
        '...ksLLsskhhHhhk',
        '....kksssshHhhHk',
      ],
      body: [
        '....kkTTtTkkkkk.',
        '...kTTtTtTtok...',
        '...kwwwwwwwwwk..',
        '...kTTtTtTtook..',
        '...kkkwwwwwwwk..',
        '...kLsktTttok...',
        '....kkwwwwwwk...',
      ],
      legs: [
        ['.....kooook.....', '.....kssssk.....', '....kHHHHk......', '....kkkkkk......'],
        ['....kookkook....', '...kssk.kssk....', '..kHHk...kHHk...', '..kkkk...kkkk...'],
        ['.....kooook.....', '.....kskssk.....', '....kHHkHHk.....', '....kkkkkkk.....'],
      ],
    },
  },
  extra(px, facing, frame, sink) {
    // A whittled stick with a tin can on it, held out at a slant. Idle, it swings upright and finds something.
    const [k, wood, tin, spark] = ['#261e24', '#d98a55', '#9aa4a8', '#4ed8e6'];
    const hears = frame === 3;
    // From the hand to the tip, in the direction she carries it.
    const [hx, hy, dir] = facing === 'down' ? [8, 18, 1] : [6, 18, -1];
    const reach = 6;
    const dots = Array.from({ length: 11 }, (_, i) => [hx + dir * Math.round((i * (hears ? reach - 2 : reach)) / 10), hy + 1 + sink - i]);
    const [tx, ty] = dots[10];
    for (const [x, y] of dots) px(k, x - 1, y, 3, 1);
    px(k, tx - 1, ty - 3, 3, 3);
    for (const [x, y] of dots) px(wood, x, y);
    const [cx, cy] = dots[7];
    px(k, cx - 1, cy - 2, 3, 4);
    px(tin, cx - 1, cy - 1, 2, 2);
    px(spark, tx, ty - 2, 1, 2);
    if (hears) { px(spark, tx - 1, ty - 2, 3, 1); px(spark, tx, ty - 3); }
    px('#f6cda0', hx, hy - 1 + sink, 2, 2);
  },
};

// Top-heavy wide pigeon-trimmed straw hat & draped plum-purple cloak tapering to a slender skirt.
// Silhouette is a crisp wide-top T/inverted-triangle, opposite to Vera's bottom-heavy bell skirt.
const WIDOW = {
  key: {
    k: '#261e24', E: '#f6dc8a', e: '#e6a84c', b: '#a87434',
    g: '#dce4ec', G: '#8f9bb0', d: '#4c5868', o: '#f2a838',
    i: '#dcd6dc', h: '#9a94a0', H: '#6a6470',
    L: '#f6cda0', s: '#e6ab82', S: '#c47e58',
    P: '#7e6694', p: '#4e3c60', v: '#322440', D: '#20182a',
    w: '#fffdf2', W: '#dfc394', y: '#e8c568',
  },
  poses: {
    down: {
      head: [
        '.kkk........kkk.',
        'kGggk.kkkk.kggGk',
        'kGdoKEEEEEkoGdGk',
        'kkkpEEEEEEEkpkkk',
        'kEEEEeeeeeeEEEEk',
        'kkbbbbbbbbbbbbkk',
        '...khiiLLiihk...',
        '...kiLkLLkLhk...',
        '...kiLkLLkLhk...',
        '...kHLssssSHk...',
        '....kkLssSkk....',
        '....kkwyywkk....',
      ],
      body: [
        '..kkPPwWWwppkk..',
        '.kPPPPPwwppppvk.',
        '.kPPpPPwwppvpvk.',
        '.kPPpPppppvvpvk.',
        '.kPPpPppppvvpvk.',
        '..kkLkvvvvkskk..',
        '...kkvvvvvvkk...',
        '....kvpvvDvk....',
      ],
      legs: [
        ['....kvpvvDvk....', '....kvvvvDvk....', '....kDDkkDDk....', '....kkkkkkkk....'],
        ['....kvpvvDvk....', '....kvvvvDvk....', '...kDDk..kDDk...', '...kkkk..kkkk...'],
        ['....kvpvvDvk....', '....kvvvvDvk....', '....kDDkkDDk....', '....kkkk.kkk....'],
      ],
    },
    up: {
      head: [
        '.kkk........kkk.',
        'kGggk.kkkk.kggGk',
        'kGddKEEEEEkddGGk',
        'kkkpEEEEEEEkpkkk',
        'kEEEEeeeeeeEEEEk',
        'kkbbbbbbbbbbbbkk',
        '...kiiiiihhhk...',
        '...kiiiihhhHk...',
        '...khhiiihHHk...',
        '...kHhhhhHHHk...',
        '....kkhhHHkk....',
        '....kkppppkk....',
      ],
      body: [
        '..kkPPPppppvkk..',
        '.kPPPPPppppvvvk.',
        '.kPPpPPpppvvvvk.',
        '.kPPpPppppvvvvk.',
        '.kPPpPppppvvvvk.',
        '..kkPkvvvvkDkk..',
        '...kkvvvvvvkk...',
        '....kvpvvDvk....',
      ],
      legs: [
        ['....kvpvvDvk....', '....kvvvvDvk....', '....kDDkkDDk....', '....kkkkkkkk....'],
        ['....kvpvvDvk....', '....kvvvvDvk....', '...kDDk..kDDk...', '...kkkk..kkkk...'],
        ['....kvpvvDvk....', '....kvvvvDvk....', '....kDDkkDDk....', '....kkkk.kkk....'],
      ],
    },
    left: {
      head: [
        '..kkk......kkk..',
        '.kggGk.kk.kGggk.',
        'okGddKEEEkGdddGk',
        'kkkpEEEEEEEkpkkk',
        'kEEEEeeeeeeEEEEk',
        'kkbbbbbbbbbbbbkk',
        '....kLLiiihhk...',
        '...kLLkLiiihHk..',
        '...kLLkLiihhHk..',
        '...kssLLShhhk...',
        '....kkssSkhhk...',
        '....kwysskkpk...',
      ],
      body: [
        '...kkwwPPpppkk..',
        '..kwwPPPPPpppvk.',
        '..kWPPpPPpppvvk.',
        '...kPPpPpppvvk..',
        '...kPPpPpppvvk..',
        '...kLskvvvvvkk..',
        '....kkvvvvvvkk..',
        '.....kvpvvDvk...',
      ],
      legs: [
        ['.....kvpvvDvk...', '.....kvvvvDvk...', '....kDDkkDDk....', '....kkkkkkkk....'],
        ['.....kvpvvDvk...', '....kvvk.kDvk...', '...kDDk...kDDk..', '...kkkk...kkkk..'],
        ['.....kvpvvDvk...', '.....kvvvvDvk...', '.....kDDkDDk....', '.....kkkkkkk....'],
      ],
    },
  },
  extra(px, facing, frame) {
    // On idle, the right-hand pigeon ruffles its wing on the sunhat brim.
    if (frame === 3) {
      const rx = facing === 'left' ? 11 : 12;
      px('#261e24', rx - 1, 0, 4, 2);
      px('#dce4ec', rx, 0, 2, 1);
      px('#8f9bb0', rx, 1, 2, 1);
    }
  },
};

const PRINCIPALS = { npc_tommaso: TOMMASO, npc_bellini: BELLINI, npc_vera: VERA, npc_aldo: ALDO, npc_nina: NINA, npc_widow: WIDOW };

const NPC_CONFIGS = {
  // 11 Unnamed Quirky Locals (Widow is hand-crafted in PRINCIPALS above)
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
    // As in his portrait: a wine-red jacket open on a white shirt, a red bowtie, a pencil mustache, a glass.
    hair: ['#362420', '#5c4038', '#846054'], top: ['#4c1824', '#782838', '#a43e50'],
    wideAwake: true, shirtFront: true, mustache: 'thin', prop: 'wine_glass', pants: ['#26222c', '#3c3646'], shoe: '#362420',
  },
  npc_ferryman: {
    skin: SKIN_TAN, hair: ['#7a7880', '#a8a6ae', '#d8d6dc'], top: ['#182c48', '#28466e', '#3e6698'],
    asleep: true, beard: 'full', seaCollar: true, hat: 'cap', capColor: '#182c48', prop: 'snore', pants: ['#142034', '#223452'],
  },
  npc_ferryman_awake: {
    skin: SKIN_TAN, hair: ['#7a7880', '#a8a6ae', '#d8d6dc'], top: ['#182c48', '#28466e', '#3e6698'],
    beard: 'full', seaCollar: true, hat: 'cap', capColor: '#182c48', prop: 'watch', wideAwake: true, pants: ['#142034', '#223452'],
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
  cat_ginger: { m: '#e08a42', l: '#ffc67c', d: '#a84e24', w: '#fff0d2', e: '#8fd06a', i: '#f0a088' },
  cat_grey: { m: '#8b94a6', l: '#bcc6d4', d: '#606a7e', w: '#eef2f6', e: '#ffd25e', i: '#e8a09a' },
  cat_white: { m: '#f1e8d6', l: '#fffdf6', d: '#d6c4a6', w: '#fffdf6', e: '#6cb8e0', i: '#f0a8a0' },
  cat_black: { m: '#3d3a50', l: '#6a6886', d: '#2c293b', w: '#5a5774', e: '#ffd84a', i: '#b8788a' },
};
for (const cat of Object.values(CAT_CONFIGS)) cat.k = '#1e171d';

const CARDINAL_DIRS = ['down', 'up', 'left', 'right'];

function buildActorSprites() {
  const out = {};
  for (const [name, look] of Object.entries(PRINCIPALS)) {
    for (const dir of CARDINAL_DIRS) {
      out[`${name}_${dir}`] = prop(16, 24, 8, 23, (ctx, P, f) => paintPrincipal(ctx, look, dir, f), 4);
    }
    out[name] = out[`${name}_down`];
  }
  for (const [name, cfg] of Object.entries(NPC_CONFIGS)) {
    for (const dir of CARDINAL_DIRS) {
      out[`${name}_${dir}`] = prop(16, 24, 8, 23, (ctx, P, f) => paintHumanoid(ctx, cfg, dir, f), 4);
    }
    out[name] = out[`${name}_down`];
  }
  for (const dir of CARDINAL_DIRS) {
    out[`npc_tile_polisher_${dir}`] = prop(28, 25, 14, 22, (ctx, P, f) => paintTilePolisher(ctx, dir, f), 4);
  }
  out.npc_tile_polisher = out.npc_tile_polisher_down;
  for (const [name, fur] of Object.entries(CAT_CONFIGS)) {
    for (const dir of CARDINAL_DIRS) {
      const box = CAT_BOX[dir === 'left' || dir === 'right' ? 'side' : 'front'];
      out[`${name}_${dir}`] = prop(...box, (ctx, P, f) => paintCat(ctx, fur, dir, f), 4);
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
  // The colors of her portrait, and none of her sister's: see `neighbor` in portraits.js.
  const [sk0, sk1, sk2] = SKIN_TAN;
  const top = ['#8c5a14', '#cc922a', '#f2c864'];
  const [h0, h1] = ['#c8c2be', '#f6f0e8'];
  const [d0, d1, d2] = ['#4c2a66', '#75469a', '#a67ac6'];
  const turn = [0, -2, 2, 0, 0][frame];
  const waving = frame >= 3;

  // Shoulders, then the face, then the headscarf, down past her ears and tied under the chin.
  b(k, 6, 13, 22, 5);
  b(k, 5, 14, 24, 5);
  b(top[1], 6, 14, 22, 5);
  b(top[2], 7, 14, 20, 1);
  b(k, 11, 4, 12, 10);
  b(k, 12, 3, 10, 12);
  b(sk1, 12, 5, 10, 9);
  b(sk2, 13 + (turn >> 1), 6, 7, 6);
  b(sk0, 13, 13, 8, 1);
  b(h0, 13, 5, 8, 2);
  b(h1, 13, 5, 3, 1);
  b(h1, 18, 5, 2, 1);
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
  b(k, 10, 1, 14, 4);
  b(k, 12, 0, 10, 1);
  b(d1, 11, 1, 12, 4);
  b(d2, 13, 1, 5, 1);
  // Turned away, the side of the scarf hides more of her cheek.
  const [near, far] = [turn > 0 ? 3 : 1, turn < 0 ? 3 : 1];
  b(k, 9, 4, 3, 9);
  b(d2, 10, 4, 1 + near, 9);
  b(k, 22, 4, 3, 9);
  b(d0, 23 - far, 4, 1 + far, 9);
  b(k, 13, 13, 8, 3);
  b(d2, 14, 13, 3, 2);
  b(d1, 17, 13, 3, 2);
  for (const [x, y] of [[13, 3], [17, 2], [21, 3], [10, 7], [23, 9]]) b('#fff3d6', x, y);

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

/**
 * The same neighbor on the saved night: chin on her hand beside a candle, looking up and west to the Moon.
 * Nobody waves at that hour. Only the flame moves, over four frames.
 */
function paintNeighborAtNight(ctx, P, frame) {
  paintNeighbor(ctx, P, 1);
  const b = brush(ctx);
  const k = '#261e24';
  const [sk0, sk1, sk2] = SKIN_TAN;
  const top = ['#8c5a14', '#cc922a', '#f2c864'];
  // Eyes a row higher, on the Moon.
  for (const x of [12, 17]) { b(x === 12 ? sk1 : sk2, x, 9); b(k, x, 7, 1, 2); }
  // One arm still along the rug; the other stands on its elbow, with her chin in the palm.
  b(k, 13, 15, 8, 1);
  b(top[1], 13, 16, 8, 2);
  b(top[0], 13, 18, 8, 1);
  b(k, 13, 19, 8, 1);
  for (let i = 0; i < 4; i++) { // the forearm, up and in from the elbow
    b(k, 5 + i, 19 - i, 7, 1);
    b(top[2], 6 + i, 19 - i);
    b(top[1], 7 + i, 19 - i, 4, 1);
  }
  b(k, 9, 12, 8, 4); // an edge of ink between her chin and the hand it is in
  b(sk1, 10, 13, 6, 3);
  b(sk2, 10, 13, 5, 1);
  b(sk0, 12, 15, 4, 1);
  b(sk0, 12, 14); b(sk0, 14, 14);
  b('#a84228', 14, 11, 2, 1);
  // The rug runs on a little, under a brass dish and the candle.
  b(k, 30, 18, 11, 8);
  b(P.roof[1], 30, 18, 10, 7);
  b(P.roof[2], 30, 18, 10, 2);
  b('#f4e4c1', 30, 21, 10, 1);
  for (let x = 33; x < 39; x += 4) b(P.sea[2], x, 22, 2, 1);
  b('#f4e4c1', 30, 23, 10, 1);
  for (let x = 30; x < 40; x += 2) b('#f4e4c1', x, 25, 1, 1);
  b(k, 31, 16, 9, 4);
  b('#b88a3e', 32, 17, 7, 2);
  b('#ffe39a', 32, 17, 5, 1);
  b(k, 33, 9, 5, 8);
  b('#fff0c0', 34, 10, 3, 7);
  b('#e6b46a', 36, 11, 1, 6);
  const lean = [0, 0, 1, 0][frame];
  const tall = [0, 1, 0, -1][frame];
  b('#f29f38', 34, 6 - tall, 3, 3 + tall);
  b('#ffe082', 34 + lean, 5 - tall, 2, 4 + tall);
  b('#fffbe0', 35, 7, 1, 2);
  // It warms the edge of everything on her that is turned to it.
  b('#ffcf7a', 23, 5, 1, 6);
  b('#ffcf7a', 26, 14, 2, 1);
}

// --- Pigeons and gulls
// k ink, h head, e eye, o beak, g and p the sheen on the neck, l and m wing and breast, d bars and tail, r feet.
const PIGEON_KEY = {
  k: '#261e24', h: '#8f9bb0', e: '#ffb84a', o: '#e6a84c', g: '#5fa88c', p: '#9a78a8', l: '#d4dce4', m: '#97a3b4', d: '#4c5868', r: '#c8523a',
};
const PIGEON_UP = [
  '..kkk......',
  '.khhhk.....',
  'okehhk.....',
  '.khggkkk...',
  '.kpgplllkk.',
  '.kmplldlldk',
  '.kmmmldlddk',
  '..kmmmmkkk.',
  '...krkrk...',
  '..rr.rr....',
];
const PIGEON_PECK = [
  '...........',
  '...........',
  '....kkkkk..',
  '..kkplllkk.',
  '.kggplldldk',
  '.khgmmldldk',
  'kehhkmmkkk.',
  'okkkrkrk...',
  'o...r.r....',
  '...rr.rr...',
];
const paintPigeon = (ctx, x, peck) => stamp(ctx, peck ? PIGEON_PECK : PIGEON_UP, PIGEON_KEY, x, 3);
/** A pair that never pecks in step. */
function paintPigeons(ctx, frame) {
  paintPigeon(ctx, 0, frame % 4 === 1);
  paintPigeon(ctx, 11, frame % 4 === 3);
}

const GULL_KEY = { k: '#261e24', w: '#fffdf2', s: '#a4b2c4', S: '#7d8ca0', d: '#3f4654', o: '#f2a838', r: '#d94130', c: '#d6dfe6' };
const GULL_SITTING = [
  '..kkk........',
  '.kwwwk.......',
  'kwkwwwk......',
  'oowwwwk......',
  '.rkwwwkkkkk..',
  '..kwwwssssskk',
  '..kwwwwsssSdk',
  '..kcwwwwwSkk.',
  '...kccccck...',
  '....kkkkk....',
];

/** Saved-night parapet gull: plump round belly, head tucked into wing feathers, fast asleep on one leg. */
function paintParapetGullAsleep(ctx, P) {
  const b = brush(ctx);
  const [white, shade, grey, tip, bill] = ['#fffdf2', '#d3dbe0', '#8a98a8', '#3b4252', '#e6a84c'];
  // Standing on one leg!
  b('#a86a2c', 9, 14, 1, 4);
  b(bill, 8, 17, 3, 1);
  // Plump, round tucked body.
  b(P.ink, 14, 8, 4, 4);
  b(P.ink, 3, 6, 13, 8);
  b(P.ink, 4, 5, 11, 10);
  b(white, 4, 7, 11, 6);
  b(white, 5, 6, 9, 8);
  b(shade, 5, 13, 9, 1);
  // Folded grey wing & dark tail tip.
  b(grey, 8, 8, 7, 4);
  b(shade, 8, 11, 6, 1);
  b(tip, 14, 9, 3, 2);
  // Head tucked back onto shoulder with closed eye & bill nestled into feathers.
  b(P.ink, 4, 3, 7, 5);
  b(white, 5, 4, 5, 4);
  b(P.ink, 7, 5, 2, 1); // closed sleeping eye
  b(bill, 9, 6, 2, 1);  // tucked beak tip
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
  b(P.ink, 5, 7, 11, 6);
  b(P.ink, 6, 13, 9, 1);
  b(P.ink, 7, 14, 7, 1);
  b(white, 6, 8, 9, 5);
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
  b(P.ink, x + 1, y, 5, 8);
  b(P.ink, x, y + 1, 7, 7);
  b(white, x + 2, y + 1, 3, 1);
  b(white, x + 1, y + 2, 5, 6);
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

/** A pale moth: broader and blunter than a butterfly, edged dark enough to be seen against a lit wall. */
function paintMoth(ctx, frame) {
  const b = brush(ctx);
  const [edge, pale, shade] = ['#3f3552', '#fff6dc', '#c9bbd0'];
  const span = [3, 2, 1][frame];
  for (const s of [-1, 1]) {
    const at = (n) => (s < 0 ? 4 - n : 5);
    b(edge, at(span + 1), 1, span + 1, 4);
    b(edge, at(Math.min(span, 2) + 1), 5, Math.min(span, 2) + 1, 1);
    b(pale, at(span), 2, span, 2);
    b(shade, at(Math.min(span, 2)), 4, Math.min(span, 2), 1);
  }
  b(edge, 4, 0, 1, 6);
  b('#a08c84', 4, 2, 1, 2);
}

/** Chimney smoke: a puff that swells, then frays at the edge. The renderer fades it. */
function paintPuff(ctx, frame) {
  const r = [2, 3, 4, 5, 6][frame];
  disc(ctx, 7, 7, r, r, (x, y) => {
    if (frame > 2 && Math.hypot(x, y) > r - 2 && dither(x + 32, y + 32) < 0.4) return null;
    return x + y > r * 0.6 ? '#d3c4c2' : '#fffaf0';
  });
}

// --- Act 3: the belfry, the tidal deep and the Core ------------------------------

const BRONZE = ['#4a2c1c', '#8a5528', '#c98a3e', '#f2c873'];
const HONEY = ['#574438', '#8a6a48', '#c09a66', '#e6c890'];
const LAMP_GREEN = ['#2f8f57', '#6fd68a', '#e2ffe4'];
const LAMP_AMBER = ['#7a4a1c', '#f29f38', '#ffe082'];
const LAMP_CYAN = ['#1f7f96', '#4ed8e6', '#e6ffff'];
const NUMERALS = ['I', 'II', 'III', 'IV'];

/** A round pilot lamp with its bezel. */
function pilot(ctx, P, x, y, r, [edge, core, hot]) {
  disc(ctx, x, y, r + 2, r + 2, P.ink);
  disc(ctx, x, y, r + 1, r + 1, P.brass[2]);
  disc(ctx, x, y, r, r, edge);
  disc(ctx, x, y, r - 1, r - 1, core);
  brush(ctx)(hot, x - r + 1, y - r + 1, 2, 1);
}

/** Barnacles in twos and threes. */
function barnacles(b, P, spots) {
  for (const [x, y] of spots) { b('#e8dcc8', x, y, 2, 2); b(P.ink, x + 1, y + 1); }
}

/** A brass plate with ink lettering in the 5x7 font, `w` x 11. */
function plateText(ctx, P, text, x, y, w, ink = P.ink) {
  const b = brush(ctx);
  b(P.ink, x, y, w, 11);
  b(P.brass[2], x + 1, y + 1, w - 2, 9);
  b(P.brass[3], x + 1, y + 1, w - 2, 1);
  drawText(ctx, text, x + ((w - measureText(text)) >> 1), y + 2, ink);
}

// Mirror pose at each detent, landward to seaward: [squash, turn].
const AZIMUTH_POSE = [[0.34, -1.05], [0.62, -0.5], [0.86, 0.1], [0.46, 0.85]];

/** The belfry's azimuth mirror on its four-stop turntable. */
function paintAzimuth(ctx, P, stop, lit) {
  const b = brush(ctx);
  const cx = 24;
  disc(ctx, cx, 43, 22, 8, P.ink);
  disc(ctx, cx, 42, 21, 7, P.brass[1]);
  disc(ctx, cx, 41, 20, 6, P.brass[2]);
  disc(ctx, cx, 41, 16, 4, P.ink);
  disc(ctx, cx, 41, 15, 3, P.brass[0]);
  // Four stops cut in the rim. The one in use is lit.
  [[7, 44], [17, 47], [29, 47], [39, 44]].forEach(([x, y], i) => {
    b(P.ink, x - 1, y - 2, 4, 4);
    b(i === stop ? (lit ? P.lunar[3] : P.vermilion[2]) : P.brass[3], x, y - 1, 2, 2);
  });
  // Yoke.
  b(P.ink, cx - 5, 33, 10, 9);
  b(P.brass[1], cx - 4, 33, 8, 8);
  b(P.brass[3], cx - 3, 33, 2, 8);
  for (const s of [-1, 1]) {
    const x = s < 0 ? cx - 19 : cx + 15;
    b(P.ink, x, 14, 4, 21);
    b(P.brass[2], x + 1, 15, 2, 19);
    b(P.brass[3], x + 1, 15, 1, 19);
    b(P.ink, x - 1, 16, 6, 6);
    b(P.brass[3], x, 17, 4, 2);
    b(P.brass[1], x, 19, 4, 2);
  }
  b(P.ink, cx - 18, 32, 36, 4);
  b(P.brass[2], cx - 17, 33, 34, 2);
  b(P.brass[3], cx - 17, 33, 22, 1);
  // Horizontal machined-brass trunnion axles connecting both bearing blocks into the mirror rim
  b(P.ink, cx - 16, 16, 32, 5);
  b(P.brass[2], cx - 16, 17, 32, 3);
  b(P.brass[3], cx - 16, 17, 32, 1);
  b(P.brass[0], cx - 16, 19, 32, 1);
  for (const bx of [cx - 14, cx + 11]) {
    b(P.ink, bx, 15, 3, 7);
    b(P.brass[3], bx + 1, 16, 1, 2);
    b(P.brass[1], bx + 1, 18, 1, 3);
  }
  const [squash, turn] = AZIMUTH_POSE[stop];
  tiltRing(ctx, cx - 1, 17, 15, Math.max(5, 15 * squash), turn, P.brass, P.ink);
  facetedMirror(ctx, cx, 18, 13, Math.max(3, 13 * squash), turn, lit ? GLASS_MOON : ['#28425a', '#3d617c', '#6f97ad', '#b4d2dc'], P.ink);
  if (lit) {
    b('#ffffff', cx - 6, 17, 13, 1);
    b('#ffffff', cx, 11, 1, 13);
    b(P.lunar[3], cx - 2, 15, 5, 5);
    b('#ffffff', cx - 1, 16, 3, 3);
  } else b('#ffffff', cx - 4, 15, 3, 1);
}

/** Brass intercom to the alley: a pipe up from the floor with a flared mouth and a cork whistle. */
function paintSpeakingTube(ctx, P) {
  const b = brush(ctx);
  disc(ctx, 11, 36, 8, 4, P.ink);
  disc(ctx, 11, 35, 7, 3, P.brass[1]);
  b(P.brass[3], 6, 33, 8, 1);
  b(P.ink, 8, 12, 7, 23);
  b(P.brass[1], 9, 12, 5, 22);
  b(P.brass[2], 9, 12, 3, 22);
  b(P.brass[3], 10, 12, 1, 22);
  for (const y of [18, 27]) { b(P.ink, 7, y, 9, 4); b(P.brass[3], 8, y + 1, 7, 1); b(P.brass[1], 8, y + 2, 7, 1); }
  // The horn, turned toward whoever is asking.
  disc(ctx, 11, 8, 10, 8, P.ink);
  disc(ctx, 11, 8, 9, 7, (x, y) => (-x - y > 4 ? P.brass[3] : -x - y > -6 ? P.brass[2] : P.brass[1]));
  disc(ctx, 11, 8, 6, 5, P.ink);
  disc(ctx, 11, 9, 5, 3, '#0d1220');
  b(P.brass[0], 8, 6, 6, 1);
  b(GLINT, 4, 4, 3, 1);
  // Its stopper, on a chain.
  for (let i = 0; i < 5; i++) b(P.brass[3], 17 + (i % 2), 13 + i * 2);
  b(P.ink, 16, 22, 5, 6);
  b(P.wood[2], 17, 23, 3, 4);
  b(P.wood[3], 17, 23, 3, 1);
}

/** East-facing splayed stone wall embrasure flush with the east wall, with SEA-MARK III on its sill. */
function paintOculus(ctx, P) {
  const b = brush(ctx);
  const night = P.name === 'saved';
  const [d0, d1, d2, d3] = night ? RAMPS.night : RAMPS.copperDusk;
  // Outer stone embrasure surround flush with the east wall (x=2..33, y=5..61)
  b(P.ink, 1, 5, 33, 57);
  b(P.stone[2], 2, 6, 31, 55);
  b(P.stone[3], 2, 6, 3, 54); // inner west arris lit from room/moonlight
  b(P.stone[1], 5, 6, 28, 54);
  // Splayed upper lintel reveal sloping east-downward from inner wall (x=5,y=7) to outer aperture (x=14,y=14)
  for (let x = 5; x < 33; x++) {
    const topY = x < 14 ? 7 + Math.round(((x - 5) * 7) / 9) : 14;
    const botY = x < 14 ? 54 - Math.round(((x - 5) * 7) / 9) : 47;
    b(P.stone[0], x, 7, 1, topY - 7);
    if (x < 14) {
      b(P.stone[2], x, botY, 1, 55 - botY);
      b(P.stone[3], x, botY, 1, 2); // moonlit sloped stone sill
      // Deep inner stone wall cheek behind the shutter
      b(P.stone[1], x, topY, 1, botY - topY);
      if (x === 13) b(P.ink, x, topY, 1, botY - topY);
    }
  }
  // Recessed sea-facing aperture (x=14..31, y=14..47)
  b(P.ink, 13, 13, 20, 35);
  for (let y = 14; y < 47; y++) {
    for (let x = 14; x < 32; x++) {
      const v = (y - 12) / 24 + (dither(x, y) - 0.5) * 0.2;
      if (y < 32) b(v < 0.28 ? d0 : v < 0.6 ? d1 : v < 0.85 ? d2 : d3, x, y);
      else b(y === 32 ? '#fff0c0' : (y * 3 + (x >> 2)) % 7 === 0 ? d2 : d1, x, y);
    }
  }
  for (const [x, y] of [[16, 17], [28, 16], [18, 22], [30, 24]]) b('#fff6d0', x, y);
  // The Moon just clear of the eastern horizon and her shimmer road across the sea
  disc(ctx, 24, 24, 4, 4, '#fff6d0');
  disc(ctx, 25, 25, 1, 1, '#ecd49a');
  for (let y = 34; y < 46; y += 2) b('#fff0c0', 22 - (y % 3), y, 4 + (y % 3), 1);
  // Brass sighting crosshairs across the eastern horizon
  b(P.brass[3], 14, 32, 6, 1);
  b(P.brass[3], 28, 32, 4, 1);
  b(P.brass[3], 24, 36, 1, 10);
  // Folded wrought-iron shutter leaf tucked against the splayed inner reveal
  b(P.ink, 7, 13, 6, 35);
  b(P.iron[1], 8, 14, 4, 33);
  b(P.iron[2], 8, 14, 2, 33);
  b(P.iron[3], 8, 14, 1, 33);
  for (const hy of [19, 30, 41]) {
    b(P.iron[0], 7, hy, 6, 1);
    b(P.iron[3], 6, hy - 1, 2, 2);
  }
  // Pale moonlight spill onto the inner sill edge
  b('rgba(218,246,255,0.28)', 3, 47, 10, 6);
  // Engraved stone sill with SEA-MARK III brass plate
  b(P.ink, 1, 52, 33, 10);
  b(P.stone[2], 2, 53, 31, 8);
  b(P.stone[3], 2, 53, 31, 1);
  plateText(ctx, P, 'III', 7, 53, 21, '#7e2f1e');
}

/** A glazed drop shaft: brass coping round a disc of thick glass. */
function paintShaftWell(ctx, P, lit) {
  const b = brush(ctx);
  disc(ctx, 16, 25, 15, 8, P.ink);
  disc(ctx, 16, 24, 14, 7, P.stone[1]);
  b(P.ink, 1, 15, 30, 9);
  b(P.stone[2], 2, 15, 28, 9);
  for (const x of [8, 15, 22]) b(P.stone[0], x, 18, 1, 9);
  disc(ctx, 16, 15, 15, 8, P.ink);
  disc(ctx, 16, 15, 14, 7, (x, y) => (-x - y * 2 > 4 ? P.brass[3] : -x - y > -9 ? P.brass[2] : P.brass[1]));
  disc(ctx, 16, 15, 11, 5, P.ink);
  disc(ctx, 16, 15, 10, 4, (x, y) => {
    const v = 1 - Math.hypot(x / 10, y / 4);
    if (lit) return v > 0.45 ? '#ffffff' : v > 0.2 ? P.lunar[3] : P.lunar[2];
    return v > 0.5 ? '#0b1522' : v > 0.2 ? P.lunar[0] : P.lunar[1];
  });
  b(lit ? '#ffffff' : P.lunar[2], 9, 13, 4, 1);
  b(P.ink, 11, 24, 10, 8);
  b(P.brass[3], 12, 25, 8, 6);
  micro(ctx, 'B', 14, 25, P.ink);
  void HONEY;
}

/** The old warning bell in its oak frame, cast 1871. */
function paintBelfryBell(ctx, P) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  for (const x of [1, 33]) {
    b(P.ink, x, 4, 6, 44);
    b(w1, x + 1, 5, 4, 42);
    b(w2, x + 1, 5, 2, 42);
    b(w3, x + 1, 5, 1, 42);
  }
  b(P.ink, 0, 2, 40, 7);
  b(w2, 1, 3, 38, 5);
  b(w3, 1, 3, 38, 1);
  b(w0, 1, 7, 38, 1);
  b(P.ink, 0, 43, 40, 6);
  b(w1, 1, 44, 38, 4);
  b(w3, 1, 44, 38, 1);
  // Headstock, waist and lip.
  b(P.ink, 15, 7, 10, 5);
  b(P.iron[2], 16, 8, 8, 3);
  const half = (y) => (y < 4 ? 5 + y : y < 18 ? 9 + Math.floor((y - 4) / 5) : 12 + (y - 18));
  for (let y = 0; y < 23; y++) {
    const r = half(y);
    b(P.ink, 20 - r - 1, 11 + y, r * 2 + 2);
    for (let x = -r; x < r; x++) {
      const t = (x + 0.5) / r;
      b(t < -0.75 ? BRONZE[1] : t < -0.35 ? BRONZE[3] : t < 0.25 ? BRONZE[2] : t < 0.7 ? BRONZE[1] : BRONZE[0], 20 + x, 11 + y);
    }
  }
  b(P.ink, 3, 34, 34, 1);
  b(BRONZE[0], 11, 16, 18, 1);
  b(BRONZE[3], 7, 31, 18, 1);
  micro(ctx, '1871', 12, 21, BRONZE[0]);
  for (const [x, y] of [[24, 28], [12, 28], [28, 30]]) b(VERDIGRIS[2], x, y, 3, 1);
  disc(ctx, 20, 37, 3, 3, P.ink);
  disc(ctx, 20, 37, 2, 2, BRONZE[2]);
}

const ZENITH_TILT = [-0.42, 0, 0.42]; // 28, 34 and 40 degrees

/** Vera's zenith mirror: a dished brass reflector on a graduated quadrant. */
function paintZenith(ctx, P, stop, lit) {
  const b = brush(ctx);
  const cx = 20;
  disc(ctx, cx, 45, 15, 5, P.ink);
  disc(ctx, cx, 44, 14, 4, P.brass[1]);
  disc(ctx, cx, 43, 12, 3, P.brass[2]);
  b(P.ink, cx - 4, 26, 8, 18);
  b(P.brass[1], cx - 3, 26, 6, 17);
  b(P.brass[3], cx - 2, 26, 2, 17);
  // Quadrant and its pointer.
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 20);
    const x = Math.round(cx + Math.cos(a) * 15);
    const y = Math.round(20 + Math.sin(a) * 15);
    b(P.ink, x - 1, y - 1, 4, 4);
  }
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 20);
    b(i % 5 === 0 ? '#fff0c0' : P.brass[2], cx + Math.cos(a) * 15, 20 + Math.sin(a) * 15, 2, 2);
  }
  const tilt = ZENITH_TILT[stop];
  for (let r = 6; r < 17; r++) b(lit ? P.lunar[3] : P.vermilion[1], cx - Math.sin(tilt) * r, 20 + Math.cos(tilt) * r, 2, 1);
  tiltRing(ctx, cx - 1, 15, 16, 7, tilt, P.brass, P.ink);
  facetedMirror(ctx, cx, 16, 14, 5.4, tilt, lit ? GLASS_MOON : ['#28425a', '#3d617c', '#6f97ad', '#b4d2dc'], P.ink);
  if (lit) { b('#ffffff', cx - 4, 15, 9, 2); b('#ffffff', cx, 12, 1, 8); }
  else b('#ffffff', cx - 5, 14, 3, 1);
  // A fern has already made friends with it.
  foliage(ctx, 1, 37, 11, 8, P, 23);
}

/** Heavy ring spanner lying where it fell. A glint runs along it. */
function paintDroppedSpanner(ctx, P, frame) {
  const b = brush(ctx);
  b(P.shadow, 3, 11, 18, 2);
  for (let i = 0; i < 13; i++) b(P.ink, 5 + i, 9 - (i >> 1), 3, 4);
  for (let i = 0; i < 13; i++) { b(BRONZE[2], 5 + i, 10 - (i >> 1), 3, 2); b(BRONZE[3], 5 + i, 10 - (i >> 1), 2, 1); }
  disc(ctx, 5, 9, 5, 4, P.ink);
  disc(ctx, 5, 9, 4, 3, BRONZE[2]);
  disc(ctx, 5, 9, 2, 1, P.ink);
  disc(ctx, 19, 4, 5, 4, P.ink);
  disc(ctx, 19, 4, 4, 3, BRONZE[3]);
  b(P.ink, 19, 0, 5, 4);
  b(BRONZE[1], 16, 6, 6, 1);
  const [gx, gy] = [[6, 8], [11, 7], [17, 3], [0, 0]][frame];
  if (frame < 3) { b('#ffffff', gx - 1, gy, 3, 1); b('#ffffff', gx, gy - 1, 1, 3); }
}

/** The bronze crank pin, half out of the harbor's silt. */
function paintSluicePin(ctx, P, frame) {
  const b = brush(ctx);
  disc(ctx, 12, 12, 11, 3, '#2e2f26');
  disc(ctx, 12, 12, 9, 2, '#565139');
  for (let i = 0; i < 11; i++) b(P.ink, 7 + i, 10 - (i >> 1), 4, 5);
  for (let i = 0; i < 11; i++) { b(BRONZE[2], 8 + i, 11 - (i >> 1), 2, 3); b(BRONZE[3], 8 + i, 11 - (i >> 1), 2, 1); b(BRONZE[0], 8 + i, 13 - (i >> 1), 2, 1); }
  disc(ctx, 20, 5, 4, 5, P.ink);
  disc(ctx, 20, 5, 3, 4, BRONZE[2]);
  b(BRONZE[3], 18, 2, 2, 5);
  b(P.ink, 20, 4, 2, 2);
  b('#6b6547', 3, 11, 7, 2);
  b('#8d8462', 4, 11, 4, 1);
  b(KELP[2], 1, 9, 5, 1);
  b(KELP[1], 3, 10, 4, 1);
  const [gx, gy] = [[10, 9], [15, 6], [19, 3], [0, 0]][frame];
  if (frame < 3) { b('#ffffff', gx - 1, gy, 4, 1); b('#ffffff', gx, gy - 1, 1, 4); }
}

/** One ring of the surface chord, widening. Cyan and amber by turns, so that it reads on any paving. */
function paintChordRing(ctx, frame) {
  const k = (frame + 1) / 8;
  const rx = 10 + Math.round(k * 42);
  const ry = Math.round(rx * 0.56);
  const [hot, cool] = frame % 2 ? ['#ffd98a', '#f29f38'] : ['#c4fbff', '#4ed8e6'];
  disc(ctx, 54, 32, rx, ry, (x, y) => {
    const d = Math.hypot((x + 0.5) / rx, (y + 0.5) / ry);
    const edge = (1 - d) * rx;
    if (edge > 3) return null;
    // It breaks up as it goes, but never quite away.
    if (dither(x + 64, y + 64) < k * 0.55 - 0.15) return null;
    return edge < 1.2 ? cool : hot;
  });
}

/** A beat of the chord on a plaque: its register and its numeral. Lit while it sounds. */
function paintChordTag(ctx, beat, lit) {
  const b = brush(ctx);
  const text = ['III', 'I', 'IV'][beat];
  const [edge, face, ink] = lit
    ? (beat === 1 ? ['#ffd98a', '#7a4a1c', '#fff6d0'] : ['#c4fbff', '#144a5c', '#ffffff'])
    : ['#7a5828', '#1c1428', '#b9a9cf'];
  b('#0d0a18', 1, 0, 24, 21);
  b('#0d0a18', 0, 1, 26, 19);
  b(edge, 1, 1, 24, 19);
  b('#0d0a18', 2, 2, 22, 17);
  b(face, 3, 3, 20, 15);
  micro(ctx, ['LOW', 'MID', 'HIGH'][beat], [7, 7, 5][beat], 4, edge);
  drawText(ctx, text, 13 - (measureText(text) >> 1), 10, ink);
}

/** U02 once the chord is true: the fork stands still between two slow cyan waves. */
function paintBaffleCalm(ctx, P, idx, frame) {
  paintBaffle(ctx, P, idx, null);
  const b = brush(ctx);
  for (const x0 of [1, 28]) {
    for (let y = 5; y < 30; y++) {
      const x = x0 + 1 + Math.round(Math.sin((y / 25) * Math.PI * 2 * (idx + 1) * 0.75 + (frame / 4) * Math.PI * 2) * 1.4);
      b(P.lunar[1], x, y, 2, 1);
      b(P.lunar[3], x, y);
    }
  }
}

/** Which notch the carriage stands at. */
function paintNotchPlate(ctx, P, notch) {
  const b = brush(ctx);
  b(P.ink, 0, 0, 18, 11);
  b(P.brass[3], 1, 1, 16, 9);
  b('#090e18', 2, 2, 14, 7);
  const text = NUMERALS[notch];
  drawText(ctx, text, 9 - (measureText(text) >> 1), 2, P.vermilion[3]);
}

const IRIS_FRAMES = 6;

/** The Iris part way open, by frame: the petals turn as they draw back from a widening gap. */
function paintIrisOpening(ctx, P, frame) {
  const open = (frame + 1) / (IRIS_FRAMES + 1);
  paintIrisDoor(ctx, P, null);
  disc(ctx, 42, 27, 24, 14, (x, y) => {
    const u = (x + 0.5) / 24;
    const v = (y + 0.5) / 14;
    const d = Math.hypot(u, v);
    const turn = ((Math.atan2(v, u) / (Math.PI * 2) + 1 + d * 0.3 + open * 0.3) * 8) % 1;
    const gap = open * (0.72 + 0.1 * Math.abs(turn - 0.5));
    if (d > gap) return turn < 0.12 ? P.ink : turn < 0.35 ? P.brass[3] : turn < 0.65 ? P.brass[2] : P.brass[1];
    if (d > gap - 0.08) return P.ink;
    const glow = 1 - d + (dither(x + 32, y + 32) - 0.5) * 0.24;
    return glow > 0.72 ? P.lunar[3] : glow > 0.5 ? P.lunar[2] : P.lunar[1];
  });
  for (let i = 0; i < 3; i++) pilot(ctx, P, 20 + i * 21, 6, 3, LAMP_CYAN);
}

/** The Iris standing open: petals drawn back into the ring, and the Core's light beyond. */
function paintIrisOpen(ctx, P, frame) {
  paintIrisDoor(ctx, P, null);
  const b = brush(ctx);
  const [cx, cy] = [42, 27];
  disc(ctx, cx, cy, 24, 14, (x, y) => {
    const u = (x + 0.5) / 24;
    const v = (y + 0.5) / 14;
    const d = Math.hypot(u, v);
    // Eight folded petals leave a scalloped opening.
    const turn = ((Math.atan2(v, u) / (Math.PI * 2)) * 8 + 8.3) % 1;
    const reach = 0.72 + 0.1 * Math.abs(turn - 0.5);
    if (d > reach) return turn < 0.1 ? P.ink : turn < 0.4 ? P.brass[3] : turn < 0.7 ? P.brass[2] : P.brass[1];
    if (d > reach - 0.07) return P.ink;
    const glow = 1 - d + (frame ? 0.06 : 0) + (dither(x + 32, y + 32) - 0.5) * 0.24;
    return glow > 0.72 ? P.lunar[3] : glow > 0.5 ? P.lunar[2] : glow > 0.32 ? P.lunar[1] : P.lunar[0];
  });
  // Steps down into it.
  for (let i = 0; i < 3; i++) { b(P.basalt[0], 31 + i, 31 + i * 3, 22 - i * 2, 3); b(P.basalt[3], 31 + i, 31 + i * 3, 22 - i * 2, 1); }
  b(P.ink, 34, 41, 16, 4);
  b(P.brass[3], 35, 42, 14, 2);
  for (let i = 0; i < 3; i++) pilot(ctx, P, 20 + i * 21, 6, 3, LAMP_CYAN);
}

const TURBINE_FRAMES = 6;

/** The intake wheel, seen from above: eight bronze paddles round a hub, seized or running. */
function paintTurbine(ctx, P, frame, free) {
  const b = brush(ctx);
  const [cx, cy, rx, ry] = [88, 38, 86, 34];
  const spin = (frame / TURBINE_FRAMES) * (Math.PI / 4) + (free ? 0 : 0.2);
  const dark = '#070c14';
  // Depth first, so that the wheel stands proud of the pit.
  disc(ctx, cx, cy + 5, rx, ry, (x, y) => (dither(x + 128, y + 128) < 0.4 && free ? '#0f2f42' : dark));
  disc(ctx, cx, cy, rx, ry, (x, y) => {
    const u = (x + 0.5) / rx;
    const v = (y + 0.5) / ry;
    const d = Math.hypot(u, v);
    const a = Math.atan2(v, u);
    const lit = -u - v > 0;
    if (d > 0.985) return P.ink;
    if (d > 0.9) return Math.abs(((a / (Math.PI * 2)) * 32 + 32 + (spin * 32) / (Math.PI * 2)) % 1 - 0.5) < 0.12 ? '#fff0c0' : lit ? BRONZE[2] : BRONZE[1];
    if (d > 0.87) return P.ink;
    if (d < 0.17) return d < 0.07 ? BRONZE[3] : lit ? BRONZE[2] : BRONZE[1];
    if (d < 0.2) return P.ink;
    // Paddles sweep back as they run out.
    const turn = (((a - spin - d * 0.7) / (Math.PI / 4)) % 1 + 1) % 1;
    const wide = 0.5 + 0.12 * d;
    if (turn > wide) return free && dither(x + 128, y + 128) < 0.18 ? P.lunar[0] : dark;
    if (turn < 0.05 || turn > wide - 0.04) return P.ink;
    if (d > 0.5 && d < 0.54) return BRONZE[0];
    const across = turn / wide;
    if (across < 0.2) return BRONZE[3];
    return across < 0.6 ? BRONZE[2] : across < 0.85 ? BRONZE[1] : BRONZE[0];
  });
  disc(ctx, cx, cy - 2, 9, 5, P.ink);
  disc(ctx, cx, cy - 3, 8, 4, BRONZE[2]);
  disc(ctx, cx - 1, cy - 4, 4, 2, BRONZE[3]);
  // What thirty tides left on it. The seized wheel wears a good deal more.
  for (let i = 0; i < (free ? 26 : 74); i++) {
    const a = hash(i, 811) * Math.PI * 2 + (free ? spin : 0);
    const d = 0.3 + hash(i, 812) * 0.62;
    const x = Math.round(cx + Math.cos(a) * d * rx);
    const y = Math.round(cy + Math.sin(a) * d * ry);
    if (i % 3 === 0) b(VERDIGRIS[1 + (i % 2)], x, y, 4, 1);
    else barnacles(b, P, [[x, y]]);
  }
  if (free) return;
  for (let i = 0; i < 15; i++) {
    const x0 = Math.round(cx - 74 + hash(i, 813) * 140);
    const y0 = Math.round(cy - 20 + hash(i, 814) * 30);
    const n = 8 + Math.floor(hash(i, 815) * 12);
    for (let j = 0; j < n; j++) {
      const x = x0 + j;
      const y = y0 + Math.round(Math.sin(j / 2.4 + i) * 2) + (j >> 2);
      b('#0d1a16', x, y + 1, 1, 2);
      b(KELP[(i + (j >> 2)) % 3], x, y, 1, 2);
    }
  }
}

/** The intake's gear pedestal. Oil shines on the teeth; the pin fills the crank's empty eye. */
function paintIntakeGear(ctx, P, { oil, pin, free }, frame) {
  const b = brush(ctx);
  b(P.ink, 3, 32, 38, 16);
  b(P.basalt[2], 4, 33, 36, 14);
  b(P.basalt[3], 4, 33, 36, 1);
  b(P.brass[2], 4, 36, 36, 2);
  b(P.brass[3], 4, 36, 22, 1);
  for (const x of [7, 35]) { b(P.brass[3], x, 42, 2, 2); b(P.brass[0], x, 44, 2, 1); }
  const spin = free ? (frame / 4) * (Math.PI / 6) : 0;
  const dull = oil ? BRONZE : ['#4a2c1c', '#74492e', '#94603a', '#b07c4c'];
  disc(ctx, 22, 19, 19, 19, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const a = Math.atan2(y + 0.5, x + 0.5) - spin;
    const tooth = ((((a / (Math.PI * 2)) * 12) % 1) + 1) % 1;
    const rim = tooth < 0.55 ? 18.6 : 15.4;
    if (r > rim) return null;
    if (r > rim - 1.2) return P.ink;
    const lit = -x - y;
    if (r > 11) return oil && Math.abs(a + 2.3 + spin) < 0.35 && r < 14 ? '#ffffff' : lit > 7 ? dull[3] : lit > -9 ? dull[2] : dull[1];
    if (r > 10) return P.ink;
    const spoke = ((((a / (Math.PI * 2)) * 4) % 1) + 1) % 1;
    if (r > 6) return Math.abs(spoke - 0.5) < 0.16 ? dull[2] : '#0b1220';
    return r > 5 ? P.ink : lit > 1 ? dull[3] : dull[1];
  });
  if (!oil) for (const [x, y, n] of [[8, 14, 5], [26, 7, 6], [30, 24, 5], [12, 29, 6]]) { b('#a8522e', x, y, n, 2); b('#d98a55', x, y, 2, 1); }
  else for (const [x, y] of [[9, 10], [28, 31], [33, 14]]) { b('#e8b04a', x, y, 3, 1); b('#fff6d0', x, y); }
  // Crank eye.
  b(P.ink, 19, 14, 7, 11);
  if (pin) {
    b(BRONZE[2], 20, 11, 5, 13);
    b(BRONZE[3], 20, 11, 2, 13);
    b(P.ink, 17, 8, 11, 5);
    b(BRONZE[3], 18, 9, 9, 3);
    b('#ffffff', 19, 9, 3, 1);
  } else { b('#05070c', 20, 15, 5, 9); b(P.vermilion[1], 21, 18, 3, 3); }
  pilot(ctx, P, 22, 42, 3, free ? LAMP_GREEN : [P.vermilion[0], P.vermilion[1], P.vermilion[3]]);
}

/** A tide-swollen logbook, open on an iron stand. */
function paintSiphonLog(ctx, P) {
  const b = brush(ctx);
  disc(ctx, 14, 32, 9, 4, P.ink);
  disc(ctx, 14, 31, 8, 3, P.basalt[2]);
  b(P.ink, 11, 14, 6, 17);
  b(P.basalt[3], 12, 14, 2, 16);
  b(P.basalt[1], 14, 14, 2, 16);
  b(P.ink, 0, 5, 28, 13);
  b(P.brass[1], 1, 13, 26, 4);
  b('#fdf4dc', 2, 5, 11, 9);
  b('#e6d3a8', 15, 5, 11, 9);
  b('#b59264', 13, 5, 2, 10);
  b('#dfc394', 2, 12, 11, 2);
  for (const [x, y, n] of [[3, 6, 8], [3, 8, 6], [3, 10, 7], [16, 6, 7], [16, 8, 8]]) b('#75573b', x, y, n, 1);
  b('#8a5528', 17, 10, 6, 1); // a sketch of the missing pin
  b('#8a5528', 22, 9, 2, 3);
  b('rgba(47,107,74,0.55)', 21, 5, 5, 3);
  b(P.vermilion[1], 14, 13, 2, 8);
}

/** Kelp in a heap, and out of it a fisherman's left boot. */
function paintKelpDrift(ctx, P, hasBoot = true) {
  const b = brush(ctx);
  disc(ctx, 19, 23, 18, 5, P.shadow);
  disc(ctx, 19, 20, 17, 8, '#0d1a16');
  disc(ctx, 19, 19, 16, 7, (x, y) => KELP[Math.sin(x * 0.7 + Math.sin(y) * 2) + (dither(x + 32, y + 32) - 0.5) > 0.5 ? 2 : Math.sin(x * 0.7 + y) > -0.2 ? 1 : 0]);
  for (let i = 0; i < 9; i++) {
    const x0 = 2 + i * 4;
    for (let j = 0; j < 7 + (i % 3) * 2; j++) b(KELP[j > 4 ? 2 : 1], x0 + Math.round(Math.sin(j / 2 + i) * 1.6), 20 - j, 2, 1);
  }
  if (hasBoot) {
    b(P.ink, 17, 2, 10, 14);
    b(P.ink, 13, 10, 13, 7);
    b('#d9a93a', 18, 3, 8, 12);
    b('#f7d886', 18, 3, 3, 11);
    b('#d9a93a', 14, 11, 10, 4);
    b('#f7d886', 14, 11, 6, 1);
    b('#8a6430', 23, 4, 3, 11);
    b('#5a3a24', 18, 3, 8, 2);
    b('#4a2f22', 14, 15, 11, 1);
  }
  for (const [x, y] of [[8, 17], [28, 16], [21, 22]]) { b('#5fc4ae', x, y, 3, 1); b('#ffffff', x, y); }
  barnacles(b, P, [[31, 20], [6, 21]]);
}

// Where the live parts sit on a pressure pillar, from its anchor.
export const PILLAR = { bar: { x: -5, y: -57, w: 10, h: 42 }, digits: { y: 1 } };

/** A pneumatic pressure pillar: tall, narrow enough to stand behind, with a glass at its heart. */
function paintPillar(ctx, P) {
  const b = brush(ctx);
  const cx = 22;
  // Base.
  b(P.ink, 3, 70, 38, 16);
  b(P.basalt[2], 4, 71, 36, 14);
  b(P.basalt[3], 4, 71, 36, 1);
  b(P.brass[2], 5, 73, 34, 11);
  b(P.brass[3], 5, 73, 34, 1);
  b(P.brass[1], 5, 83, 34, 1);
  b(P.ink, 9, 74, 26, 9);
  b('#0a1018', 10, 75, 24, 7);
  // Column, shaded round.
  for (let x = -13; x < 13; x++) {
    const t = (x + 0.5) / 13;
    const tone = t < -0.85 ? 0 : t < -0.6 ? 2 : t < -0.35 ? 3 : t < 0.5 ? 2 : t < 0.8 ? 1 : 0;
    b(P.brass[tone], cx + x, 12, 1, 58);
  }
  b(P.ink, cx - 14, 12, 1, 58);
  b(P.ink, cx + 13, 12, 1, 58);
  for (const [y, r] of [[8, 17], [64, 18]]) {
    b(P.ink, cx - r, y, r * 2, 7);
    b(P.brass[2], cx - r + 1, y + 1, r * 2 - 2, 5);
    b(P.brass[3], cx - r + 1, y + 1, r * 2 - 2, 1);
    b(P.brass[0], cx - r + 1, y + 5, r * 2 - 2, 1);
    for (let x = cx - r + 3; x < cx + r - 2; x += 5) b('#fff0c0', x, y + 3);
  }
  // Domed cap and relief valve.
  disc(ctx, cx, 8, 11, 7, P.ink);
  disc(ctx, cx, 8, 10, 6, (x, y) => (y > 0 ? null : -x - y * 2 > 5 ? P.brass[3] : x > 4 ? P.brass[1] : P.brass[2]));
  b(P.ink, cx - 2, 0, 4, 4);
  b(P.vermilion[1], cx - 1, 1, 2, 2);
  // The gauge glass, its scale, and the mark everyone is after.
  b(P.ink, cx - 7, 17, 14, 46);
  b(P.brass[3], cx - 6, 18, 12, 44);
  b('#070c14', cx - 5, 19, 10, 42);
  for (let i = 0; i <= 12; i++) {
    const y = 60 - Math.round((i * 10) / 3);
    b(i % 4 ? P.brass[0] : P.ink, cx + 7, y, i % 4 ? 2 : 4, 1);
  }
  const goal = 60 - Math.round(40 / 3);
  b(P.ink, cx - 13, goal - 2, 6, 5);
  b('#6fd68a', cx - 12, goal - 1, 5, 3);
  b('#e2ffe4', cx - 12, goal - 1, 4, 1);
}

/** Mercury in the glass, one pixel to three bar. */
function paintPillarBar(ctx, P, frame, ok) {
  const b = brush(ctx);
  const [lo, mid, hi] = ok ? [P.lunar[1], P.lunar[2], P.lunar[3]] : ['#a8522e', '#f29f38', '#ffe082'];
  b('#0d1622', 0, 0, 10, 42);
  if (frame > 0) {
    b(lo, 0, 41 - frame, 10, frame + 1);
    b(mid, 1, 41 - frame, 7, frame + 1);
    b(hi, 2, 41 - frame, 2, frame + 1);
  }
  b(frame ? '#ffffff' : lo, 0, 41 - frame, 10, 1);
  b('rgba(196,251,255,0.35)', 7, 0, 1, 42);
}

function paintDigit(ctx, frame, color) {
  drawText(ctx, String(frame), frame === 1 ? 1 : 0, 0, color);
}

/** A cross-bleed valve: red wheel on a brass manifold, its letter on a tab. */
function paintPressureValve(ctx, P, turn, latched) {
  const b = brush(ctx);
  b(P.ink, 3, 30, 28, 11);
  b(P.brass[1], 4, 31, 26, 9);
  b(P.brass[2], 4, 31, 26, 5);
  b(P.brass[3], 4, 31, 26, 1);
  for (const x of [0, 29]) { b(P.ink, x, 29, 5, 13); b(P.brass[3], x + 1, 30, 1, 11); b(P.brass[1], x + 2, 30, 2, 11); }
  b(P.ink, 14, 20, 6, 12);
  b(P.basalt[3], 15, 20, 2, 11);
  b(P.basalt[2], 17, 20, 2, 11);
  const ramp = latched ? ['#1d5a4a', '#2f8f57', '#6fd68a', '#e2ffe4'] : [P.vermilion[0], '#a8302a', P.vermilion[1], '#f6a08a'];
  tiltRing(ctx, 16, 12, 12, 10, 0, ramp, P.ink);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI + (turn / 4) * (Math.PI / 3);
    for (let r = -10; r <= 10; r++) b(ramp[r < 0 ? 2 : 1], 16 + Math.cos(a) * r, 12 + Math.sin(a) * r * 0.82, 2, 2);
  }
  disc(ctx, 17, 13, 4, 4, P.ink);
  disc(ctx, 17, 13, 3, 3, P.brass[3]);
}

/** The reset: a chain over a west-facing cantilever pulley, staying strictly on basalt floor clear of arch_stone. */
function paintResetChain(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 18, 1, 5, 48);
  b(P.basalt[3], 19, 2, 1, 46);
  b(P.basalt[2], 20, 2, 2, 46);
  b(P.ink, 10, 46, 16, 5);
  b(P.basalt[2], 11, 47, 14, 3);
  b(P.ink, 2, 1, 21, 5);
  b(P.basalt[3], 3, 2, 19, 1);
  b(P.basalt[2], 3, 3, 19, 2);
  disc(ctx, 6, 7, 5, 5, P.ink);
  disc(ctx, 6, 7, 4, 4, P.brass[2]);
  disc(ctx, 6, 7, 2, 2, P.brass[0]);
  for (let y = 11; y < 32; y += 4) { b(P.ink, 3, y - 1, 5, 5); b(P.brass[3], 4, y, 1, 3); b(P.brass[2], 6, y, 1, 3); b(P.brass[1], 4, y + 2, 3, 1); }
  tiltRing(ctx, 5, 36, 5, 5, 0, [P.vermilion[0], '#a8302a', P.vermilion[1], '#f6a08a'], P.ink);
  b(P.ink, 0, 20, 23, 9);
  b(P.brass[3], 1, 21, 21, 7);
  micro(ctx, 'RESET', 2, 22, P.ink);
}

// The repeater strip let into the floor above the valves: one plate to a pillar, its tube lying on its
// side. Ten bar is one lamp of twelve, so a level can be counted as well as seen.
export const REPEATER = { w: 64, h: 15, tube: { x: 9, y: 3, step: 4, lamp: 3, h: 7 }, arrow: { x: 57, y: 3 } };

function paintRepeaterPlate(ctx, P, frame) {
  const b = brush(ctx);
  const { w, h, tube } = REPEATER;
  b(P.ink, 0, 0, w, h);
  b(P.basalt[1], 1, 1, w - 2, h - 2);
  b(P.basalt[3], 1, 1, w - 2, 1);
  b(P.ink, tube.x - 1, tube.y - 1, 12 * tube.step + 1, tube.h + 2);
  b(P.brass[2], 1, 2, 7, 11);
  b(P.brass[3], 1, 2, 7, 1);
  b(P.brass[1], 1, 12, 7, 1);
  drawText(ctx, 'ABC'[frame], 2, 4, P.ink);
}

/** The lamps lit for a level of `frame` times ten bar, with the notch that marks forty. */
function paintRepeaterBar(ctx, P, frame) {
  const b = brush(ctx);
  const { step, lamp, h } = REPEATER.tube;
  const good = frame === 4;
  const [lo, hi] = good ? [P.lunar[2], P.lunar[3]] : ['#f29f38', '#ffe082'];
  for (let i = 0; i < 12; i++) {
    b(i < frame ? lo : '#16202f', i * step, 3, lamp, h);
    if (i < frame) b(hi, i * step, 3, lamp, 2);
  }
  // The notch stands clear of the tube, above and below, and closes on the lamps when they are right.
  const x = 4 * step - 1;
  b('#6fd68a', x, 0, 1, h + 6);
  b('#6fd68a', x - 1, 0, 3, 2);
  b('#6fd68a', x - 1, h + 4, 3, 2);
  if (good) { b('#e2ffe4', 0, 1, x, 1); b('#e2ffe4', 0, h + 4, x, 1); }
}

/** Frames: 0 pressure leaving, 1 pressure arriving, 2 a refusal. */
function paintRepeaterArrow(ctx, frame) {
  const b = brush(ctx);
  if (frame === 2) {
    for (let i = 0; i < 6; i++) for (const x of [i, 5 - i]) b('#ff5a40', x, 1 + i, 2, 2);
    return;
  }
  const colour = frame ? '#8ff6ff' : '#ff8a50';
  for (const top of [0, 5]) {
    for (let i = 0; i < 4; i++) {
      const inset = frame ? 3 - i : i;
      b(colour, inset, top + i, 7 - inset * 2, 1);
    }
  }
}

/** Three small tubes and the figure they are all meant to agree on. Its levels are drawn live. */
function paintGaugeBoard(ctx, P) {
  const b = brush(ctx);
  for (const x of [7, 38]) { b(P.ink, x, 32, 5, 12); b(P.brass[1], x + 1, 32, 3, 11); b(P.brass[3], x + 1, 32, 1, 11); }
  b(P.ink, 0, 0, 50, 35);
  b(P.basalt[2], 1, 1, 48, 33);
  b(P.brass[3], 1, 1, 48, 1);
  b(P.brass[1], 1, 33, 48, 1);
  ['A', 'B', 'C'].forEach((ch, i) => {
    const x = 4 + i * 11;
    b(P.ink, x, 3, 9, 20);
    b(P.brass[2], x, 23, 9, 9);
    b(P.brass[3], x, 23, 9, 1);
    drawText(ctx, ch, x + 2, 24, P.ink);
    b('#6fd68a', x, 16, 1, 1);
    b('#6fd68a', x + 8, 16, 1, 1);
  });
  b(P.ink, 35, 3, 14, 20);
  b('#0a1018', 36, 4, 12, 18);
  micro(ctx, '40', 38, 7, '#6fd68a');
  micro(ctx, 'BAR', 37, 14, P.brass[3]);
  b(P.brass[2], 36, 25, 12, 1);
  b(P.brass[2], 36, 28, 8, 1);
}

/** Vane's last plate, set in a limestone pillow. A root has already grown round one corner. */
function paintVaneLog4(ctx, P) {
  const b = brush(ctx);
  disc(ctx, 16, 36, 15, 5, P.ink);
  disc(ctx, 16, 35, 14, 4, HONEY[0]);
  b(P.ink, 3, 4, 26, 32);
  b(HONEY[1], 4, 5, 24, 30);
  b(HONEY[2], 4, 5, 20, 27);
  b(HONEY[3], 4, 5, 24, 2);
  b(HONEY[3], 4, 5, 1, 28);
  b(P.ink, 7, 9, 18, 20);
  b(P.brass[1], 8, 10, 16, 18);
  b(P.brass[2], 8, 10, 15, 16);
  b(P.brass[3], 8, 10, 16, 1);
  // The arch, and the moon over it.
  disc(ctx, 16, 15, 3, 3, P.lunar[3]);
  disc(ctx, 18, 14, 2, 2, P.brass[2]);
  for (const [y, n] of [[20, 12], [22, 10], [24, 12], [26, 5]]) b(P.brass[0], 10, y, n, 1);
  for (let i = 0; i < 22; i++) {
    const x = Math.round(27 + Math.sin(i / 3.2) * 2.4 - i * 0.12);
    b(P.ink, x - 1, i, 4, 1);
    b('#d8cdb0', x, i, 2, 1);
    b('#fff6e0', x, i);
  }
  b('#d8cdb0', 24, 21, 3, 1);
  b('#d8cdb0', 22, 22, 3, 1);
  b('#6f9954', 21, 21, 2, 2); // one leaf, against all advice
  b('#a9c46c', 21, 21);
}

const ROOT_FRAMES = 3;
const ROOTS = [[18, 28, 4, 1], [40, 50, 5, 2], [64, 63, 7, 4], [92, 28, 4, 3], [120, 28, 5, 5], [142, 40, 4, 6], [160, 60, 5, 7], [204, 28, 4, 8]];

/** Living fig roots through the crown of the arch, pale as candles. */
function paintFigRoots(ctx, P, frame) {
  const b = brush(ctx);
  const root = (x0, len, thick, seed, ink = P.ink) => {
    const path = [];
    let x = x0;
    for (let y = 0; y < len; y++) {
      x += Math.sin(y / 7 + seed * 2.3) * 0.42 + (hash(y >> 2, seed, 831) - 0.5) * 0.5;
      const sway = Math.round((frame - 1) * (y / len) ** 2 * 2.2);
      const w = Math.max(1, Math.round(thick * (1 - (y / len) ** 1.5)));
      path.push([Math.round(x) + sway, y, w]);
    }
    for (const [px, y, w] of path) b(ink, px - 1, y, w + 2, 1);
    b(ink, path.at(-1)[0], len, 1, 1);
    for (const [px, y, w] of path) {
      b('#b8a888', px, y, w, 1);
      b('#e8dfc4', px, y, Math.max(1, w - 1), 1);
      if (w > 2) b('#fffaf0', px + 1, y);
      if (w > 1 && y % 9 === 4) b('#8a7a62', px, y, w, 1);
    }
    return path;
  };
  // Hair roots behind, then the great ones.
  for (let i = 0; i < 26; i++) root(6 + i * 8 + hash(i, 832) * 5, 12 + Math.floor(hash(i, 833) * 26), 1, i + 20);
  // Those over a pillar (x 9, 105 and 201 here) stop short of its cap; the long ones hang between.
  for (const [x, len, thick, seed] of ROOTS) {
    const path = root(x, len, thick, seed);
    // Side shoots, every one with a bead of water waiting at its tip.
    for (const at of [0.4, 0.66]) {
      const [px, y] = path[Math.floor(len * at)];
      const side = hash(seed, at * 100, 834) > 0.5 ? 1 : -1;
      for (let j = 0; j < 9; j++) { b(P.ink, px + side * j, y + j + 1, 2, 1); b('#d8cdb0', px + side * j, y + j); }
      b(P.lunar[3], px + side * 9, y + 10, 1, 2);
    }
  }
  foliage(ctx, 96, 0, 20, 8, { ...P, leaf: RAMPS.fig }, 9);
}

const FRACTURE_TREE = (() => {
  // One wandering main crack and its branches, as [x, y] runs.
  const runs = [];
  const walk = (x, y, dx, n, seed, depth) => {
    const run = [];
    let yy = y;
    for (let i = 0; i < n; i++) {
      yy += (hash(i >> 2, seed, 841) - 0.5) * 2.1;
      yy = Math.max(3, Math.min(42, yy));
      run.push([Math.round(x + dx * i), Math.round(yy)]);
      if (depth < 2 && hash(i, seed, 842) > 0.93) walk(x + dx * i, yy, hash(i, seed, 843) > 0.5 ? dx : -dx, 16 + Math.floor(hash(i, seed, 844) * 22), seed * 7 + i, depth + 1);
    }
    runs.push([run, depth]);
  };
  walk(150, 20, 1, 138, 3, 0);
  walk(150, 20, -1, 146, 5, 0);
  return runs;
})();

/** Stress in the crown of the arch: hairlines pulsing amber-red, or cooled to slate. */
function paintFractures(ctx, frame, calm) {
  const b = brush(ctx);
  const heat = [0, 1, 2, 1][frame];
  const [halo, line, core] = calm ? ['rgba(90,118,166,0.22)', '#5a76a6', '#8fa4c6']
    : [['rgba(217,65,48,0.20)', '#a8302a', '#f29f38'], ['rgba(230,90,48,0.30)', '#d94130', '#ffb84a'], ['rgba(242,159,56,0.42)', '#f29f38', '#fff0c0']][heat];
  for (const [run, depth] of FRACTURE_TREE) if (depth < 2) for (const [x, y] of run) b(halo, x - 2, y - 2, 5, 5);
  for (const [run, depth] of FRACTURE_TREE) {
    run.forEach(([x, y], i) => {
      b(line, x, y, 1, depth ? 1 : 2);
      if (!depth && (i + frame * 3) % 5 < 3) b(core, x, y);
    });
  }
}

/** The bob: a brass moon the height of a child, with a scribing point. */
function paintBob(ctx, P, bright) {
  const b = brush(ctx);
  b(P.ink, 15, 0, 6, 8);
  b(P.brass[3], 16, 0, 2, 8);
  b(P.brass[1], 18, 0, 2, 8);
  disc(ctx, 18, 22, 17, 16, P.ink);
  disc(ctx, 18, 22, 16, 15, (x, y) => {
    const u = (x + 0.5) / 16;
    const v = (y + 0.5) / 15;
    const l = -u * 0.62 - v * 0.7 + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.45 + (dither(x + 32, y + 32) - 0.5) * 0.16;
    if (Math.abs(v - 0.08) < 0.07) return P.ink;
    if (Math.abs(v - 0.2) < 0.04) return P.brass[0];
    if (bright) return l > 0.95 ? '#ffffff' : l > 0.5 ? '#e4f6ff' : l > 0.12 ? '#9fc6d8' : l > -0.3 ? '#5a86a0' : '#2f5068';
    return l > 0.98 ? '#fffbe8' : l > 0.55 ? P.brass[3] : l > 0.1 ? P.brass[2] : l > -0.35 ? P.brass[1] : P.brass[0];
  });
  // Moonlight coming back up off the dial, plus a subtle 1-px cyan rim along the upper edge where the beams converge.
  for (let x = -9; x < 10; x++) b(P.lunar[2], 18 + x, 22 + Math.round(Math.sqrt(1 - (x / 16) ** 2) * 14), 1, 1);
  for (let x = -11; x <= 11; x++) {
    if (Math.abs(x) < 3) continue; // clear of the brass suspension collar
    const ry = 22 - Math.round(Math.sqrt(1 - (x / 16) ** 2) * 14);
    b(Math.abs(x) > 7 ? P.lunar[2] : P.lunar[3], 18 + x, ry, 1, 1);
  }
  b(P.ink, 15, 36, 6, 4);
  b(P.brass[2], 16, 36, 4, 3);
  b(P.ink, 16, 39, 4, 5);
  b(P.lunar[3], 17, 39, 2, 4);
}

// Where the cracked glass readout sits inside its grounded 1866 brass cabinet frame.
export const READOUT = { x: -33, y: -46, w: 66, h: 37 };

/** Grounded 1866 brass-and-basalt instrument cabinet housing the cracked lunar readout. */
function paintEphemeris(ctx, P) {
  const b = brush(ctx);
  // Grounded basalt pedestal base with riveted brass mounting shoes.
  b(P.ink, 6, 50, 64, 11);
  b(P.basalt[1], 7, 51, 62, 9);
  b(P.basalt[2], 7, 51, 62, 3);
  b(P.basalt[3], 8, 51, 60, 1);
  b(P.brass[1], 7, 57, 62, 2);
  b(P.brass[2], 8, 57, 46, 1);
  // Twin sturdy brass-and-iron support legs.
  for (const lx of [12, 54]) {
    b(P.ink, lx, 44, 10, 9);
    b(P.brass[1], lx + 1, 45, 8, 7);
    b(P.brass[2], lx + 1, 45, 5, 7);
    b(P.brass[3], lx + 2, 45, 2, 6);
    b(P.brass[0], lx + 7, 46, 2, 6);
    b(P.brass[3], lx + 2, 50, 2, 1);
  }
  // Recessed center pressure conduit between legs.
  b(P.ink, 33, 45, 10, 8);
  b(P.basalt[2], 34, 46, 8, 6);
  b(P.brass[2], 36, 46, 4, 6);
  b(P.brass[3], 37, 46, 1, 6);
  // Decorative 1866 Meridian crest plate on the hood.
  b(P.ink, 24, 0, 28, 7);
  b(P.brass[1], 25, 1, 26, 5);
  b(P.brass[2], 26, 1, 24, 3);
  b(P.brass[3], 27, 1, 18, 1);
  b(P.brass[0], 35, 2, 6, 2);
  b(P.brass[3], 37, 2, 2, 1);
  // Main heavy riveted brass instrument casing (76x45).
  b(P.ink, 0, 4, 76, 45);
  b(P.brass[0], 1, 5, 74, 43);
  b(P.brass[1], 1, 5, 73, 42);
  b(P.brass[2], 2, 6, 71, 39);
  b(P.brass[3], 2, 6, 71, 2);
  b(P.brass[3], 2, 6, 2, 38);
  b(P.brass[0], 3, 45, 70, 2);
  b(P.brass[0], 72, 7, 2, 40);
  // Corner brass rivets on the casing bezel.
  for (const [rx, ry] of [[2, 6], [71, 6], [2, 43], [71, 43]]) {
    b(P.ink, rx, ry, 3, 3);
    b(P.brass[3], rx, ry, 2, 1);
    b(P.brass[1], rx + 1, ry + 1, 1, 1);
  }
  // Recessed dark instrument aperture behind the 66x37 readout glass.
  b(P.ink, 4, 7, 68, 39);
  b('#0c1520', 5, 8, 66, 37);
}

/**
 * The readout's glass, cracked and gone to fog inside its brass frame: three names, a lamp for
 * each, and no figures. Bits 0 to 2 of `frame` are the lamps that are steady, outer ring first,
 * and bit 3 is the flicker of the rest.
 */
function paintReadout(ctx, P, frame) {
  const b = brush(ctx);
  b('#0d1620', 0, 0, 66, 37);
  // Subtle antique brass inner bezel lip.
  b(P.brass[0], 0, 0, 66, 1);
  b(P.brass[1], 0, 36, 66, 1);
  b(P.brass[0], 0, 0, 1, 37);
  b(P.brass[1], 65, 0, 1, 37);
  // Subtle frosted instrument glass condensation, thickest along the break.
  for (let y = 1; y < 36; y++) {
    for (let x = 1; x < 65; x++) {
      const near = 1 - Math.min(1, Math.abs(x - 48 + y * 0.8) / 24);
      if (dither(x, y) < 0.06 + near * 0.28) b('#263d4a', x, y);
    }
  }
  ['OPTICAL', 'ACOUSTIC', 'HYDRAULIC'].forEach((text, i) => {
    const y = 4 + i * 11;
    const steady = Boolean(frame & (1 << i));
    drawText(ctx, text, 12, y, steady ? P.lunar[3] : '#98b4bc');
    // Brass-ringed status lamp.
    b(P.ink, 3, y, 7, 7);
    b(P.brass[2], 3, y, 7, 1);
    b(P.brass[1], 3, y + 6, 7, 1);
    b(steady ? P.lunar[2] : frame & 8 ? P.vermilion[2] : P.vermilion[1], 4, y + 1, 5, 5);
    b(steady ? '#ffffff' : P.vermilion[3], 5, y + 2, 2, 2);
  });
  // The crack, corner to corner, with two splinters off it.
  const crack = (points) => points.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = points[i];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      b('#050c14', x + 1, y);
      b('#e2f6fc', x, y);
    }
  });
  crack([[52, 1], [46, 9], [49, 13], [38, 21], [40, 25], [26, 35]]);
  crack([[49, 13], [58, 16], [64, 23]]);
  crack([[38, 21], [27, 22], [20, 14]]);
}

/** The master console: three graduated rings on a raked brass face. Pointers are drawn live. */
export const VERNIER = { y: -23, rings: [[17, 11], [12, 8], [7, 5]] };

function paintVernier(ctx, P) {
  const b = brush(ctx);
  b(P.ink, 2, 30, 52, 16);
  b(P.basalt[2], 3, 31, 50, 14);
  b(P.basalt[3], 3, 31, 50, 1);
  b(P.brass[2], 3, 39, 50, 2);
  b(P.brass[3], 3, 39, 30, 1);
  for (const x of [8, 45]) b(P.lunar[2], x, 34, 4, 2);
  b(P.ink, 5, 2, 46, 30);
  b(P.brass[1], 6, 3, 44, 28);
  b(P.brass[2], 6, 3, 44, 24);
  b(P.brass[3], 6, 3, 44, 1);
  for (const [x, y] of [[8, 5], [46, 5], [8, 27], [46, 27]]) { b(P.brass[0], x, y, 2, 2); b('#fff0c0', x, y); }
  const cy = 15;
  disc(ctx, 28, cy, 21, 13, P.ink);
  disc(ctx, 28, cy, 20, 12, '#0d1826');
  for (const [rx, ry] of VERNIER.rings) {
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      b(i % 10 === 0 ? '#fff0c0' : Math.cos(a + 2.3) > 0 ? P.brass[3] : P.brass[1], 28 + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    }
  }
  // The index they must all come round to.
  b(P.vermilion[2], 27, 1, 2, 4);
  disc(ctx, 28, cy, 3, 2, P.lunar[1]);
  b(P.lunar[3], 27, cy - 1, 2, 1);
}

/** White gold, where three beams have become one. */
function paintCrosshair(ctx, frame) {
  const b = brush(ctx);
  const n = 11 + frame * 3;
  b('rgba(255,224,130,0.55)', 17 - n, 16, n * 2 + 1, 3);
  b('rgba(255,224,130,0.55)', 16, 17 - n, 3, n * 2 + 1);
  b('#fff6d0', 17 - n + 2, 17, n * 2 - 3, 1);
  b('#fff6d0', 17, 17 - n + 2, 1, n * 2 - 3);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    b(i % 5 ? '#ffe082' : '#ffffff', 17 + Math.cos(a) * 9, 17 + Math.sin(a) * 9);
  }
  disc(ctx, 18, 18, 4, 4, '#fff0c0');
  disc(ctx, 18, 18, 2, 2, '#ffffff');
}

/** The Master Phase-Lock Lever: taller than Cheryl, on a brass sector. */
function paintPhaselock(ctx, P, down, ready) {
  const b = brush(ctx);
  b(P.ink, 2, 42, 36, 15);
  b(P.basalt[2], 3, 43, 34, 13);
  b(P.basalt[3], 3, 43, 34, 1);
  for (let x = 0; x < 34; x++) for (let y = 0; y < 3; y++) b((x + y) % 8 < 4 ? P.brass[3] : P.ink, 3 + x, 53 + y);
  disc(ctx, 20, 43, 17, 13, P.ink);
  disc(ctx, 20, 43, 16, 12, (x, y) => (y > 0 ? null : -x - y > 9 ? P.brass[3] : x > 7 ? P.brass[1] : P.brass[2]));
  for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; b(P.ink, 20 + Math.cos(a) * 13, 43 + Math.sin(a) * 9, 1, 2); }
  const [tx, ty] = down ? [35, 34] : [12, 6];
  strut(ctx, 19, 42, tx, ty, 3, [P.basalt[0], '#6d7f9a', '#8fa4c0', '#dfeaf4'], P.ink);
  disc(ctx, tx + 1, ty, 6, 6, P.ink);
  disc(ctx, tx + 1, ty, 5, 5, down || ready ? P.lunar[2] : P.vermilion[1]);
  disc(ctx, tx, ty - 1, 3, 3, down || ready ? P.lunar[3] : P.vermilion[2]);
  b('#ffffff', tx - 2, ty - 3, 2, 2);
  disc(ctx, 20, 43, 5, 4, P.ink);
  disc(ctx, 20, 43, 4, 3, P.brass[3]);
  pilot(ctx, P, 20, 50, 2, down ? LAMP_GREEN : ready ? ['#b88a3e', '#ffe082', '#ffffff'] : [P.vermilion[0], P.vermilion[1], P.vermilion[3]]);
}

/** A brass birdcage of a lift, warm inside, with a closed riveted brass coupling crown over its dome. */
function paintLift(ctx, P, frame) {
  const b = brush(ctx);
  // Closed riveted brass hoist coupling cupola & shackle ring flush on the dome crown (no severed cable stubs).
  disc(ctx, 28, 4, 4, 3, P.ink);
  disc(ctx, 28, 4, 3, 2, P.brass[2]);
  b(P.brass[3], 26, 2, 3, 1);
  b('#090e18', 27, 4, 2, 1);
  b(P.ink, 22, 6, 12, 4);
  b(P.brass[1], 23, 7, 10, 2);
  b(P.brass[3], 23, 7, 7, 1);
  disc(ctx, 28, 17, 25, 11, P.ink);
  disc(ctx, 28, 17, 24, 10, (x, y) => (y > 1 ? null : Math.abs((x + 40) % 8) < 1 ? P.brass[0] : -x - y * 2 > 9 ? P.brass[3] : x > 10 ? P.brass[1] : P.brass[2]));
  b(P.ink, 3, 17, 50, 47);
  // Lamp-lit inside.
  for (let y = 19; y < 60; y++) {
    for (let x = 5; x < 51; x++) {
      const v = 1.05 - Math.hypot((x - 28) / 27, (y - 26) / 36) + (dither(x, y) - 0.5) * 0.22 + frame * 0.03;
      b(v > 0.78 ? '#f5c76b' : v > 0.52 ? '#b9803f' : v > 0.26 ? '#7a4a2c' : '#3a2420', x, y);
    }
  }
  b('#fff6d0', 26, 21, 4, 4);
  b(P.ink, 27, 18, 2, 3);
  // Lattice gate.
  for (let x = 5; x < 51; x++) for (let y = 30; y < 60; y++) if ((x + y) % 9 === 0 || (x - y + 90) % 9 === 0) b(P.brass[1], x, y);
  for (const x of [3, 15, 27, 39, 50]) { b(P.ink, x, 18, 3, 45); b(P.brass[3], x, 18, 1, 44); b(P.brass[2], x + 1, 18, 1, 44); }
  b(P.ink, 2, 28, 52, 4);
  b(P.brass[3], 3, 29, 50, 1);
  b(P.brass[1], 3, 30, 50, 1);
  b(P.ink, 0, 59, 56, 6);
  b(P.brass[2], 1, 60, 54, 4);
  b(P.brass[3], 1, 60, 54, 1);
  // Floor indicator, pointing at the square.
  b(P.ink, 17, 8, 22, 10);
  b(P.brass[3], 18, 9, 20, 8);
  b(P.ink, 19, 10, 18, 6);
  micro(ctx, 'MKT', 20, 11, frame ? P.lunar[3] : P.lunar[2]);
  for (let i = 0; i < 3; i++) b(P.lunar[3], 34 - i, 11 + i, 1 + i * 2, 1);
}

// Act 3's five items.

/** Two halves of a quartz point that would very much like to be one. */
function iconCrackedPrism(ctx) {
  const b = brush(ctx);
  const half = [1, 2, 3, 4, 4, 4, 4, 4, 4, 3];
  half.forEach((h, i) => {
    b(K, 4 - (h >> 1) - 1, 1 + i, h + 2, 1);
    b('#7fe6ee', 4 - (h >> 1), 1 + i, h, 1);
    b('#e4ffff', 4 - (h >> 1), 1 + i, Math.max(1, h >> 1), 1);
  });
  b(K, 2, 0, 3, 1);
  b(K, 2, 11, 5, 1);
  half.forEach((h, i) => {
    b(K, 11 - (h >> 1) - 1, 14 - i, h + 2, 1);
    b('#3ab2c6', 11 - (h >> 1), 14 - i, h, 1);
    b('#c4fbff', 11 - (h >> 1), 14 - i, Math.max(1, h >> 1), 1);
  });
  b(K, 9, 4, 5, 1);
  b(K, 10, 15, 3, 1);
  // The break, and the bits.
  for (const [x, y] of [[6, 4], [5, 6], [6, 8], [9, 6], [10, 8], [9, 10]]) b(K, x, y);
  b('#d94130', 7, 6, 1, 2);
  b('#d94130', 8, 8, 1, 2);
  for (const [x, y] of [[3, 13], [6, 14], [14, 2]]) { b('#c4fbff', x, y); b(K, x, y + 1); }
}

/** Whole again, in Aldo's brass collar, and pleased about it. */
function iconRepairedPrism(ctx) {
  const b = brush(ctx);
  for (let y = 0; y < 15; y++) {
    const h = y < 5 ? 1 + y : 5;
    b(K, 8 - h - 1, y, h * 2 + 2, 1);
    if (y === 0) continue;
    b('#7fe6ee', 8 - h, y, h * 2, 1);
    b('#e4ffff', 8 - h, y, h, 1);
    b('#3ab2c6', 8 + h - Math.max(1, h >> 1), y, Math.max(1, h >> 1), 1);
  }
  b(K, 3, 15, 10, 1);
  b('#ffffff', 5, 4, 1, 4);
  b('#1d7a91', 8, 2, 1, 6);
  b(K, 1, 8, 14, 6);
  b('#d0a04a', 2, 9, 12, 4);
  b('#f6dc8a', 2, 9, 12, 1);
  b('#8a6430', 2, 12, 12, 1);
  for (const x of [4, 8, 12]) b('#fffbe8', x, 10);
  b('#ffffff', 13, 1, 1, 5);
  b('#ffffff', 11, 3, 5, 1);
}

/** Brass arc, index arm and eyepiece, with a green leaf caught in it. */
function iconSextant(ctx) {
  const b = brush(ctx);
  // Frame: two limbs and a graduated arc.
  for (let i = 0; i < 12; i++) { b(K, 7 - (i >> 1), 1 + i, 3, 2); b(K, 7 + (i >> 1), 1 + i, 3, 2); }
  for (let x = 0; x < 15; x++) b(K, x, 11 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 7) / 8) ** 2)) * 3) - 1, 2, 4);
  for (let i = 0; i < 12; i++) { b('#f6dc8a', 8 - (i >> 1), 1 + i, 1, 1); b('#d0a04a', 8 + (i >> 1), 1 + i, 1, 1); }
  for (let x = 1; x < 14; x++) {
    const y = 11 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 7) / 8) ** 2)) * 3);
    b(x % 2 ? '#fffbe8' : '#d0a04a', x, y - 1);
    b('#d0a04a', x, y);
  }
  // Index arm, set well over: tonight's declination.
  for (let i = 0; i < 11; i++) b('#d94130', 8 + Math.round(i * 0.22), 2 + i);
  b(K, 0, 4, 6, 4);
  b('#d98a55', 1, 5, 4, 2);
  b('#c4fbff', 0, 5, 1, 2);
  b(K, 6, 0, 5, 3);
  b('#c4fbff', 7, 1, 3, 1);
  b('#3f6338', 11, 5, 4, 2);
  b('#6f9954', 12, 4, 3, 2);
  b('#a9c46c', 13, 4);
}

/** Bronze, two-ended, stamped, and the property of somebody who saw nothing. */
function iconSpanner(ctx) {
  const b = brush(ctx);
  for (let i = 0; i < 9; i++) b(K, 3 + i, 10 - i, 4, 4);
  disc(ctx, 11, 4, 5, 4, K);
  disc(ctx, 5, 12, 4, 4, K);
  disc(ctx, 11, 4, 4, 3, '#c98a3e');
  disc(ctx, 5, 12, 3, 3, '#c98a3e');
  b('#f2c873', 8, 2, 5, 1);
  b('#f2c873', 3, 10, 3, 1);
  for (let i = 0; i < 9; i++) { b('#c98a3e', 4 + i, 11 - i, 2, 2); b('#f2c873', 4 + i, 11 - i); }
  // Open jaw above, ring below.
  b(K, 11, 0, 5, 4);
  b('#f2c873', 14, 4, 1, 2);
  b('rgba(0,0,0,0)', 0, 0);
  ctx.clearRect(13, 0, 3, 3);
  b(K, 12, 0, 1, 4);
  b(K, 12, 3, 4, 1);
  b(K, 4, 11, 2, 2);
  b('#4ed8e6', 8, 7); // a tuning mark
  b('#fffbe8', 9, 2, 2, 1);
}

/** A stubby crank pin: domed head, flats, and a cross-hole for the cotter. */
function iconSluicePin(ctx) {
  const b = brush(ctx);
  b(K, 5, 5, 6, 11);
  b('#c98a3e', 6, 6, 4, 9);
  b('#f2c873', 6, 6, 1, 9);
  b('#8a5528', 9, 6, 1, 9);
  b(K, 7, 11, 2, 2);
  b('#8a5528', 6, 14, 4, 1);
  disc(ctx, 8, 4, 6, 4, K);
  disc(ctx, 8, 4, 5, 3, '#c98a3e');
  b('#f2c873', 5, 2, 5, 1);
  b('#fffbe8', 5, 2, 2, 1);
  b('#8a5528', 6, 6, 5, 1);
  b('#3b7466', 11, 4, 2, 1);
  b('#6aa88c', 9, 9, 1, 2);
  for (const y of [7, 9]) b('#8a5528', 6, y, 4, 1);
}

/** The yellow boot out of the kelp in U05, with some of the kelp and a drip. */
function iconLeftBoot(ctx) {
  const b = brush(ctx);
  b(K, 5, 0, 9, 12);
  b(K, 1, 7, 13, 7);
  b(K, 2, 14, 12, 1);
  b('#d9a93a', 6, 1, 7, 10);
  b('#d9a93a', 2, 8, 11, 4);
  b('#f7d886', 6, 3, 2, 6);
  b('#f7d886', 3, 8, 4, 1);
  b('#8a6430', 11, 3, 2, 8);
  b('#5a3a24', 6, 1, 7, 2);
  b('#4a2f22', 2, 12, 11, 2);
  b(KELP[2], 9, 0, 2, 4);
  b(KELP[1], 10, 4, 1, 3);
  b('#5fc4ae', 3, 10, 2, 1);
  b('#ffffff', 3, 10);
}

// --- Street furniture and passers-by ------------------------------------------------
/** A fork signpost: two painted arrow boards pinned to a post in a limestone foot. */
function paintSignpost(ctx, P) {
  const b = brush(ctx);
  // Foot
  b(P.ink, 3, 18, 10, 6);
  b(P.stone[2], 4, 19, 8, 4);
  b(P.stone[3], 4, 19, 8, 1);
  b(P.stone[1], 10, 20, 2, 3);
  b(P.stone[1], 4, 22, 8, 1);
  // Post, with a brass cap
  b(P.ink, 6, 0, 4, 19);
  b(P.wood[2], 7, 1, 2, 18);
  b(P.wood[1], 8, 1, 1, 18);
  b(P.brass[3], 7, 1, 2, 1);
  // Boards: seven rows each, tapering to a point. `paint` is the arrow on the board.
  const board = (top, isLeft, paint) => {
    const run = (color, from, y, to) => b(color, isLeft ? from : 16 - to, y, to - from, 1);
    for (let i = 0; i < 7; i++) {
      const tip = Math.abs(3 - i);
      run(P.ink, tip, top + i, 15);
      if (i > 0 && i < 6) run(i === 1 ? P.stone[3] : i === 5 ? P.wood[2] : P.wood[3], tip + 1, top + i, 14);
    }
    run(paint, 3, top + 3, 12);
    run(paint, 4, top + 2, 6);
    run(paint, 4, top + 4, 6);
    b(P.ink, 7, top + 3, 2, 1);
    b(P.brass[3], 7, top + 2, 2, 1);
    b(P.brass[2], 7, top + 3, 1, 1);
  };
  board(2, true, P.roof[1]);
  board(10, false, P.sea[1]);
}

// The bubbles keep their colours in every palette: they are signs to the player, not things in the town.
const BUBBLE = [
  '..kkkkkkkkkkkk..',
  '.kwwwwwwwwwwwwk.',
  ...Array(8).fill('kwwwwwwwwwwwwwwk'),
  '.kssssssssssssk.',
  '..kkkkkwwkkkkk..',
  '......kwsk......',
  '.......kk.......',
];
const BUBBLE_KEY = { k: '#261e24', w: '#fffdf2', s: '#e3d3b4', h: '#ef6f5e', H: '#ffc2ae', d: '#c04a48', r: '#d94130', o: '#f29f38' };
const HEARTS = [
  [5, 4, ['hh..hh', 'hHhhhh', 'hhhhhd', '.hhhd.', '..hd..']],
  [4, 2, ['.hh..hh.', 'hHHhhhhh', 'hHhhhhhh', 'hhhhhhhd', '.hhhhhd.', '..hhhd..', '...hd...']],
];
const FLUTTERS = [
  [7, 2, ['rr', 'rr', 'rr', 'rr', 'rr', '..', 'rr']],
  [3, 2, ['o...rr...o', '.o..rr..o.', '....rr....', 'oo..rr..oo', '....rr....', '..........', '....rr....']],
];

function paintBubble(ctx, picture) {
  stamp(ctx, BUBBLE, BUBBLE_KEY, 0, 0);
  if (picture) stamp(ctx, picture[2], BUBBLE_KEY, picture[0], picture[1]);
}

/** One, two, three dots: too busy to talk. */
function paintBusyBubble(ctx, frame) {
  paintBubble(ctx);
  for (let i = 0; i <= frame; i++) brush(ctx)(BUBBLE_KEY.k, 3 + i * 4, 5, 2, 2);
}

// --- Sprite table --------------------------------------------------------------
const prop = (w, h, ax, ay, paint, frames = 1) => ({ w, h, ax, ay, paint, frames });
// The surface names its pickup after the item; the build sheet after the place.
const SLUICE_PIN = prop(24, 16, 12, 10, paintSluicePin, 4);

export const SPRITES = {
  ...Object.fromEntries(Object.entries(POSES).map(([f, pose]) => [`cheryl_${f}`, prop(16, 24, 8, 23, paintCheryl(pose), CHERYL_FRAMES)])),
  cheryl_tumble: prop(24, 24, 12, 23, paintTumble, TUMBLE.length),
  shadow_small: prop(16, 6, 8, 3, (ctx, P) => { disc(ctx, 8, 3, 7, 3, P.shadow); }),
  shadow_large: prop(34, 8, 17, 4, (ctx, P) => { disc(ctx, 17, 4, 17, 4, P.shadow); }),

  // M1 Terrace Props
  porch_table: prop(28, 30, 14, 22, (ctx, P) => paintTable(ctx, P, false)),
  porch_table_read: prop(28, 30, 14, 22, (ctx, P) => paintTable(ctx, P, true)),
  fig_planter: prop(30, 55, 15, 47, paintPlanter),
  trellis_post: prop(6, 34, 2, 32, paintTrellisPost),
  shears_on_lip: prop(16, 16, 8, 12, (ctx) => stamp(ctx, SHEARS, ICON_KEY, 0, 0)),
  vine_snag: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, false)),
  vine_cut: prop(28, 32, 12, 21, (ctx, P) => paintSnag(ctx, P, true)),
  pulley_post: prop(18, 39, 8, 31, paintPost),
  laundry_wire: prop(92, 22, 0, 0, (ctx, P, f) => { ctx.translate(0, 2); paintWire(ctx, P, f); }, TOWEL_FRAMES),
  wire_basket: prop(15, 18, 7, 0, (ctx, P, f) => paintWireBasket(ctx, P, f, false), 4),
  wire_basket_empty: prop(15, 18, 7, 0, (ctx, P) => paintWireBasket(ctx, P, 0, true)),
  terrace_tap: prop(20, 34, 10, 26, paintTap, 4),
  ...Object.fromEntries(['filled', 'uphill'].map((s) => (
    [`basin_${s}`, prop(30, 38, 15, 23, (ctx, P, f) => paintBasin(ctx, P, s, f), s === 'filled' ? 4 : 2)]))),
  brass_pipe: prop(16, 32, 8, 26, paintBrassPipe),
  ...Object.fromEntries(['glass', 'open', 'shutter'].map((s) => (
    [`coldbox_${s}`, prop(40, 30, 20, 22, (ctx, P, f) => paintColdbox(ctx, P, s, f), s === 'glass' ? 6 : 2)]))),
  coldbox_hatch_rise: prop(HATCH.w, HATCH.h, HATCH.x + 20, HATCH.y + 22, (ctx, P, f) => paintHatchRise(ctx, P, f, true), HATCH.frames),
  // Afterwards the tray stays up, with nothing on it but a little mist.
  coldbox_hatch_empty: prop(HATCH.w, HATCH.h, HATCH.x + 20, HATCH.y + 22, (ctx, P, f) => paintHatchRise(ctx, P, RISEN + f, false), HATCH.frames - RISEN),
  gate_chained: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'chained')),
  gate_burst: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'burst')),
  gate_ajar: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'ajar')),
  gate_open: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'open')),

  neighbor_wall: prop(34, 26, 17, 8, paintNeighbor, 5),
  neighbor_wall_night: prop(42, 26, 17, 8, paintNeighborAtNight, 4),
  parapet_gull: prop(19, 18, 9, 17, paintParapetGull, 4),
  parapet_gull_asleep: prop(19, 18, 9, 17, paintParapetGullAsleep),
  bay_skiff_red: prop(11, 25, 5, 12, (ctx, P, f) => paintBaySkiff(ctx, P, [P.roof[0], P.roof[2], P.roof[3]], f), 4),
  bay_skiff_cream: prop(11, 25, 5, 12, (ctx, P, f) => paintBaySkiff(ctx, P, [P.stone[1], '#f4e4c1', '#fffbe8'], f), 4),
  butterfly_white: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#fffdf2', '#e4e0c4'], f), 3),
  butterfly_yellow: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#ffe082', '#f29f38'], f), 3),
  butterfly_blue: prop(9, 7, 4, 3, (ctx, P, f) => paintButterfly(ctx, ['#c4e4fb', '#7ba6dc'], f), 3),
  moth_pale: prop(9, 7, 4, 3, (ctx, P, f) => paintMoth(ctx, f), 3),
  chimney_puff: prop(15, 15, 7, 7, (ctx, P, f) => paintPuff(ctx, f), 5),

  // M2 Calavero City Landmarks & Props
  // Multi-tile props use footprint center (ax=w/2, ay=center) except whispering_cistern,
  // bell_tower, conservatory_dome and plaza_awning which anchor at the bottom edge (base).
  widow_fig_tree: prop(32, 42, 16, 34, paintWidowFigTree),
  widow_branch: prop(36, 36, 16, 20, (ctx, P) => paintWidowBranch(ctx, P, false)),
  widow_branch_cut: prop(36, 36, 16, 20, (ctx, P) => paintWidowBranch(ctx, P, true)),
  basket_pulley: prop(24, 48, 7, 36, (ctx, P, f) => paintBasketHoist(ctx, P, f, 'normal'), 5),
  basket_pulley_sway: prop(24, 48, 7, 36, (ctx, P, f) => paintBasketHoist(ctx, P, f, 'sway'), 4),
  basket_pulley_saved: prop(24, 48, 7, 36, (ctx, P) => paintBasketHoist(ctx, P, 0, 'saved')),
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
    b(P.shadow, 2, 18, 28, 2);
    // Slatted wooden backrest
    b(P.ink, 2, 1, 28, 8);
    b(P.wood[2], 3, 2, 26, 2);
    b(P.wood[3], 3, 2, 26, 1);
    b(P.wood[1], 3, 4, 26, 1);
    b(P.wood[2], 3, 5, 26, 2);
    b(P.wood[3], 3, 5, 26, 1);
    // Plank bench seat
    b(P.ink, 1, 8, 30, 6);
    b(P.wood[2], 2, 9, 28, 4);
    b(P.wood[3], 2, 9, 28, 1);
    b(P.wood[1], 2, 12, 28, 1);
    // Symmetric wrought-iron armrests & sturdy left/right legs planted on the cobbles
    for (const lx of [3, 26]) {
      b(P.ink, lx, 6, 3, 13);
      b(P.iron[2], lx + 1, 7, 1, 11);
      b(P.iron[3], lx + 1, 7, 1, 2);
    }
  }),
  laundry_post: prop(18, 39, 8, 31, paintPost),
  cellar_door: prop(32, 22, 16, 14, paintCellarDoor),
  flour_shelf: prop(34, 28, 17, 20, paintFlourShelf, 2),
  bakery_oven: prop(20, 24, 10, 18, paintBakeryOven, 6),
  bakery_display: prop(40, 30, 20, 24, paintBakeryDisplay, 2),
  whispering_cistern: prop(64, 52, 32, 50, paintCistern, 7),
  market_puddle: prop(28, 16, 14, 8, paintPuddle, 7),
  ...Object.fromEntries([['olive_stall', true], ['olive_stall_lead', false], ['olive_stall_plain', false]].map(([name, brass]) => (
    [name, prop(52, 48, 26, 40, (ctx, P) => paintOliveStall(ctx, P, brass))]))),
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
  plaza_awning_shade: prop(144, 112, 72, 8, paintAwningShade),
  plaza_awning_roll: prop(144, 46, 72, 44, paintAwningRoll, AWNING_ROLL.length),
  awning_crank: prop(44, 34, 29, 26, paintAwningCrank, CRANK_FRAMES),
  cafe_table: prop(24, 24, 12, 18, paintCafeTable),
  cafe_table_a: prop(24, 24, 12, 18, paintCafeTable),
  cafe_table_b: prop(24, 24, 12, 18, paintCafeTable),
  tourist_bench: prop(32, 20, 16, 14, (ctx, P) => {
    const b = brush(ctx);
    b(P.shadow, 2, 18, 28, 2);
    // Backrest slats
    b(P.ink, 2, 1, 28, 8);
    b(P.wood[2], 3, 2, 26, 2);
    b(P.wood[3], 3, 2, 26, 1);
    b(P.wood[1], 3, 4, 26, 1);
    b(P.wood[2], 3, 5, 26, 2);
    b(P.wood[3], 3, 5, 26, 1);
    // Bench seat
    b(P.ink, 1, 8, 30, 6);
    b(P.wood[2], 2, 9, 28, 4);
    b(P.wood[3], 2, 9, 28, 1);
    b(P.wood[1], 2, 12, 28, 1);
    // Wrought-iron armrests & sturdy curved legs
    for (const lx of [3, 26]) {
      b(P.ink, lx, 6, 3, 13);
      b(P.iron[2], lx + 1, 7, 1, 11);
      b(P.iron[3], lx + 1, 7, 1, 2);
    }
  }),
  wax_kiosk: prop(24, 28, 12, 20, paintWaxKiosk, 4),
  wax_kiosk_fallen: prop(32, 28, 12, 20, paintWaxKioskFallen),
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
  terriers: prop(48, 34, 15, 18, (ctx, P, f) => paintTerriers(ctx, P, false, f), 4),
  terriers_resting: prop(48, 28, 24, 19, (ctx, P, f) => paintTerriers(ctx, P, true, f), 2),
  tower_door: prop(36, 34, 18, 26, (ctx, P) => paintTowerDoor(ctx, P, false)),
  tower_door_shh: prop(36, 34, 18, 26, (ctx, P) => paintTowerDoor(ctx, P, 'shh')),
  p2_chute: prop(36, 34, 18, 26, (ctx, P) => paintTowerDoor(ctx, P, true)),
  tower_plaque: prop(18, 18, 9, 9, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 1, 1, 16, 16);
    b(P.brass[1], 2, 2, 14, 14);
    b(P.brass[2], 3, 3, 12, 12);
    b(P.brass[3], 3, 3, 12, 1);
    for (const [rx, ry] of [[3, 3], [14, 3], [3, 14], [14, 14]]) b(P.brass[0], rx, ry, 1, 1);
    b(P.brass[0], 5, 6, 8, 1);
    b(P.brass[0], 5, 9, 8, 1);
    b(P.brass[0], 6, 12, 6, 1);
  }),
  clock_wall: prop(56, 76, 30, 66, paintClockFront, 14),
  clock_shade: prop(84, 48, 42, 24, (ctx, P, f) => paintClockShade(ctx, P, f === 1), 2),
  market_pitch_red: prop(52, 50, 26, 50, (ctx, P) => paintMarketPitch(ctx, P, [P.roof[1], P.roof[2], P.roof[3]])),
  market_pitch_gold: prop(52, 50, 26, 50, (ctx, P) => paintMarketPitch(ctx, P, [P.citrus[0], P.citrus[1], P.citrus[2]])),
  lens_lift: prop(34, 50, 17, 42, (ctx, P) => {
    const b = brush(ctx);
    // The arched frame carries a slatted gate and a counterweight in its side track.
    b(P.ink, 0, 8, 34, 40);
    b(P.ink, 4, 3, 26, 7);
    b(P.ink, 9, 0, 16, 5);
    b(P.brass[1], 2, 9, 30, 36);
    b(P.brass[2], 5, 5, 24, 36);
    b(P.brass[3], 10, 2, 14, 3);
    b(P.brass[3], 5, 8, 24, 2);
    b(P.ink, 7, 16, 18, 26);
    b(P.brass[1], 8, 17, 16, 24);
    for (let x = 9; x < 24; x += 4) {
      b(P.brass[3], x, 17, 1, 24);
      b(P.brass[0], x + 1, 17, 2, 24);
    }
    b(P.brass[3], 9, 12, 14, 2);
    b(P.brass[2], 8, 28, 16, 2);
    b(P.brass[3], 19, 26, 3, 5);
    b(P.ink, 27, 15, 4, 25);
    b(P.iron[3], 28, 16, 1, 20);
    b(P.brass[2], 27, 30, 4, 7);
    b(P.brass[3], 2, 42, 30, 2);
    b(P.stone[1], 1, 45, 32, 2);
  }),
  clock_bench: prop(36, 24, 18, 16, (ctx, P) => {
    const b = brush(ctx);
    // Ground shadow beneath bench & legs
    b(P.shadow, 1, 21, 34, 3);
    // Four sturdy wooden legs + lower stretcher rail
    for (const lx of [2, 30]) {
      b(P.ink, lx, 14, 4, 8);
      b(P.wood[1], lx + 1, 15, 2, 6);
      b(P.wood[2], lx + 1, 15, 1, 5);
    }
    b(P.ink, 6, 18, 24, 3);
    b(P.wood[0], 6, 19, 24, 1);
    // Benchtop & recessed front apron with drawer
    b(P.ink, 1, 4, 34, 12);
    b(P.wood[1], 2, 5, 32, 10);
    b(P.wood[2], 2, 5, 32, 4);
    b(P.wood[3], 2, 5, 32, 1);
    // Front apron molding & center tool drawer with brass pull
    b(P.wood[0], 4, 10, 28, 4);
    b(P.wood[1], 11, 11, 14, 3);
    b(P.brass[3], 16, 12, 4, 1);
    // Clockmaker's tools, brass gear & cork pad tray on benchtop
    b(P.brass[3], 5, 6, 4, 3);
    b(P.brass[2], 14, 7, 5, 2);
    b('#e8d4a6', 21, 6, 4, 2);
    b(P.iron[3], 27, 6, 5, 2);
  }),
  ...Object.fromEntries([['', 'drawn'], ['_tug', 'tug'], ['_snap', 'snap'], ['_calm', 'racked']].map(([suffix, pose]) => (
    [`barber_mirror${suffix}`, prop(42, 42, 21, 32, (ctx, P, f) => paintBarberWindow(ctx, P, pose, f), SHEARS_FRAMES[pose].length)]))),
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
    // Stone voussoir masonry arch surround embedded into cliff wall
    b(P.ink, 1, 5, 22, 25);
    disc(ctx, 12, 9, 11, 8, P.ink);
    disc(ctx, 12, 9, 10, 7, P.stone[2]);
    b(P.stone[2], 2, 9, 20, 19);
    b(P.stone[3], 2, 9, 3, 18);
    b(P.stone[1], 19, 9, 3, 18);
    // Raised keystone & radiating stone voussoir seams
    b(P.ink, 10, 1, 4, 6);
    b(P.stone[3], 11, 2, 2, 4);
    b(P.stone[0], 6, 3, 1, 4);
    b(P.stone[0], 17, 3, 1, 4);
    b(P.stone[0], 2, 15, 3, 1);
    b(P.stone[0], 19, 15, 3, 1);
    b(P.stone[0], 2, 22, 3, 1);
    b(P.stone[0], 19, 22, 3, 1);
    // Arched riveted bronze drain collar
    disc(ctx, 12, 11, 7, 5, P.ink);
    b(P.ink, 5, 11, 14, 17);
    disc(ctx, 12, 11, 6, 4, P.brass[1]);
    b(P.brass[1], 6, 11, 12, 16);
    b(P.brass[2], 6, 11, 2, 16);
    // Recessed dark arched culvert tunnel & vertical iron bars
    disc(ctx, 12, 12, 5, 4, '#0f131c');
    b('#0f131c', 7, 12, 10, 15);
    for (const gx of [9, 12, 15]) {
      b(P.iron[1], gx, 9, 1, 18);
      b(P.iron[2], gx, 10, 1, 6);
    }
    b(P.sea[1], 8, 25, 8, 2);
    // Damp limestone threshold sill & wet runoff shadow
    b(P.ink, 0, 27, 24, 4);
    b(P.stone[3], 1, 28, 22, 1);
    b(P.stone[1], 1, 29, 22, 1);
    b(P.shadow, 2, 31, 20, 1);
    // Subtle corner ivy sprigs
    b(P.leaf[1], 2, 3, 4, 4);
    b(P.leaf[2], 3, 3, 2, 2);
    b(P.leaf[1], 18, 4, 4, 3);
    b(P.leaf[2], 19, 4, 2, 2);
  }),
  skylight_crank: prop(24, 52, 12, 42, (ctx, P, f) => paintSkylightCrank(ctx, P, false, f), 2),
  skylight_crank_oiled: prop(24, 52, 12, 42, (ctx, P, f) => paintSkylightCrank(ctx, P, true, f), 2),
  conservatory_vines: prop(28, 36, 14, 28, paintConservatoryVines),
  p5_grate: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'closed', f), 2),
  p5_grate_open: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'open', f), 2),
  p5_grate_sealed: prop(36, 34, 18, 17, (ctx, P, f) => paintP5Grate(ctx, P, 'sealed', f), 1),
  lemon_tree: prop(28, 42, 14, 34, paintLemonTree),
  sea_walk_rail: prop(12, 36, 6, 18, paintSeaWalkRail),
  tavern_bar: prop(64, 26, 32, 14, (ctx, P) => paintTavernBar(ctx, P, true)),
  tavern_bar_clear: prop(64, 26, 32, 14, (ctx, P) => paintTavernBar(ctx, P, false)),
  bar_stools: prop(36, 30, 18, 20, paintBarStools, 4),
  stool_scrapes: prop(36, 28, 18, 0, paintStoolScrapes),
  pier_bell: prop(30, 34, 12, 26, (ctx, P) => paintSwingBell(ctx, P, false, 0)),
  pier_bell_fitted: prop(30, 34, 12, 26, (ctx, P, f) => paintSwingBell(ctx, P, true, f), BELL_SWING.length),
  bench_guidebook: prop(19, 13, 9, 12, (ctx) => paintGuidebook(ctx)),
  loaf_pennant: prop(13, 14, 1, 13, (ctx, P, f) => paintLoafPennant(ctx, f), 2),
  capstan_moored: prop(13, 18, 6, 0, (ctx) => paintMooredLatch(ctx)),
  harbor_capstan: prop(40, 35, 20, 27, paintTurningCapstan, CAPSTAN_FRAMES),
  seawall_steps: prop(32, 20, 16, 10, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.sea[2], 2, 4, 28, 12);
    b(P.stone[2], 4, 2, 24, 4);
    b(P.stone[1], 4, 7, 24, 4);
    b(P.sea[3], 3 + f * 3, 12, 22, 2);
  }, 2),
  fish_crates: prop(36, 30, 18, 22, paintFishCrates),
  fish_crates_empty: prop(36, 30, 18, 22, paintFishCratesEmpty),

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

  signpost: prop(16, 24, 8, 17, paintSignpost),

  // Bubbles over passers-by, anchored at the tip of the tail
  emote_busy: prop(16, 14, 8, 14, (ctx, P, f) => paintBusyBubble(ctx, f), 3),
  emote_cat: prop(16, 14, 8, 14, (ctx, P, f) => paintBubble(ctx, HEARTS[f]), 2),
  emote_pigeons: prop(16, 14, 8, 14, (ctx, P, f) => paintBubble(ctx, FLUTTERS[f]), 2),

  // Act 2: what the Change brings up, lays bare or shuts
  footbridge_barricade: prop(72, 40, 36, 32, paintBarricade),
  mosaic_plinth: prop(64, 88, 40, 56, (ctx, P, f) => paintPlinth(ctx, P, f), 4),
  mosaic_plinth_empty: prop(64, 88, 40, 56, (ctx, P, f) => paintPlinth(ctx, P, f, 'empty'), 4),
  mosaic_plinth_whole: prop(64, 88, 40, 56, (ctx, P, f) => paintPlinth(ctx, P, f, 'whole'), 4),
  tower_shutter: prop(36, 33, 18, 17, paintTowerShutter, 4),
  sluice_arch: prop(48, 42, 24, 32, paintSluiceArch, 4),
  ...Object.fromEntries(Object.entries(STRANDED).flatMap(([paint, look]) => [
    [`skiff_aground_${paint}`, prop(68, 66, 34, 50, (ctx, P) => paintAgroundSkiff(ctx, P, look(P)))],
    [`skiff_afloat_${paint}`, prop(68, 66, 34, 50, (ctx, P, f) => paintAgroundSkiff(ctx, P, { ...look(P), heel: SETTLING[f], afloat: true }), SETTLING.length)],
  ])),
  bella_kelp: prop(68, 66, 34, 50, paintBellaKelp),
  tackle_box: prop(30, 20, 13, 14, paintTackleBox),
  archive_cabinet: prop(40, 40, 20, 32, (ctx, P) => paintArchiveCabinet(ctx, P, false)),
  archive_cabinet_open: prop(40, 40, 20, 32, (ctx, P) => paintArchiveCabinet(ctx, P, true)),

  // Fixed Animated Ambient City Props (centered anchors + City East/West exact aliases!)
  laundry_line: prop(112, 26, 56, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 112, f), 4),
  laundry_line_208: prop(164, 36, 82, 10, paintLaundryLineWest, 4),
  laundry_line_192: prop(184, 38, 92, 14, paintLaundryLineEast, 4),
  laundry_line_64: prop(64, 40, 32, 34, paintLaundryLineStair, 4),
  laundry_line_short: prop(64, 24, 32, 10, (ctx, P, f) => paintLaundryLine(ctx, P, 64, f), 4),
  harbor_skiff: prop(44, 28, 22, 16, paintSkiff, 2),
  skiff: prop(44, 28, 22, 16, paintSkiff, 2),
  pigeon: prop(16, 14, 8, 12, (ctx, P, f) => paintPigeon(ctx, 2, f === 1), 4),
  pigeons: prop(22, 14, 11, 12, (ctx, P, f) => paintPigeons(ctx, f), 4),
  cistern_pigeons: prop(22, 14, 11, 12, (ctx, P, f) => paintPigeons(ctx, f), 4),
  tower_pigeons: prop(22, 14, 11, 12, (ctx, P, f) => paintPigeons(ctx, f + 1), 4),
  gull: prop(18, 16, 9, 13, (ctx, P, f) => stamp(ctx, GULL_SITTING, GULL_KEY, 2, 4 + (f % 2)), 2),
  // Two of them, back to back, riding the same swell.
  gulls: prop(28, 16, 14, 13, (ctx, P, f) => {
    stamp(ctx, GULL_SITTING, GULL_KEY, 0, 4 + (f % 2));
    stamp(ctx, GULL_SITTING, GULL_KEY, 15, 5 - (f % 2), true);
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
  pier_lamp: prop(12, 16, 6, 16, paintPierLamp, 2), // out, lit
  tube_bank: prop(40, 38, 20, 26, paintTubeBank, 6),
  status_board: prop(36, 44, 10, 28, paintStatusBoard, 16), // a bit for each lamp, over one of blink
  status_board_lockdown: prop(36, 44, 10, 28, paintLockdownBoard, 16),
  lockdown_beacon: prop(14, 18, 7, 16, paintBeacon, BEACON_CALM + 1),
  // Which lock a beacon stands for, lettered as the lamps on the Iris Door are.
  lock_letter: prop(7, 9, 3, 0, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 0, 0, 7, 9);
    b(P.basalt[1], 1, 1, 5, 7);
    micro(ctx, 'OAH'[f], 2, 2, P.brass[3]);
  }, 3),
  maintenance_desk: prop(36, 28, 10, 18, paintMaintenanceDesk),
  gear_tooth: prop(16, 16, 8, 10, (ctx, P, f) => {
    stamp(ctx, ICON_GEAR_TOOTH, ICON_KEY, 0, 0);
    if (f) brush(ctx)('#ffffff', 6, 3, 2, 2);
  }, 2),
  ladder_foot: prop(32, 34, 16, 22, (ctx, P) => {
    const b = brush(ctx);
    // Folded iron ladder high up out of reach
    b(P.ink, 5, 2, 22, 16);
    b(P.basalt[3], 6, 3, 3, 14);
    b(P.basalt[3], 23, 3, 3, 14);
    for (let y = 5; y < 16; y += 4) b(P.brass[2], 9, y, 14, 2);
    b(P.vermilion[2], 14, 14, 4, 3);
  }),
  mezz_ladder: prop(32, 22, 16, 12, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 4, 4, 24, 12);
    b(P.brass[2], 5, 5, 22, 10);
    b(P.brass[3], 6, 5, 20, 2);
    b(P.vermilion[1], 12, 7, 8, 6);
    b(P.vermilion[3], 13, 8, 6, 2);
  }),
  ladder_down: prop(32, 32, 16, 24, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 5, 0, 5, 32);
    b(P.ink, 22, 0, 5, 32);
    b(P.brass[2], 6, 0, 3, 32);
    b(P.brass[3], 6, 0, 1, 32);
    b(P.brass[2], 23, 0, 3, 32);
    b(P.brass[3], 23, 0, 1, 32);
    for (let y = 3; y < 30; y += 5) {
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
  u03_wheel: prop(38, 38, 19, 20, (ctx, P) => paintWheelDoor(ctx, P, true)),
  u04_bulkhead: prop(38, 38, 19, 20, (ctx, P) => paintWheelDoor(ctx, P, false)),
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
  alcove_bulkhead_signed: prop(22, 36, 11, 12, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 2, 0, 18, 36);
    b(P.brass[1], 3, 1, 16, 34);
    b(P.brass[2], 4, 2, 10, 32);
    for (let y = 6; y < 32; y += 8) { b(P.brass[0], 3, y, 16, 2); b(P.brass[3], 5, y - 2, 2, 2); }
    // Small riveted brass placard with a bright directional arrow pointing SE toward bulkhead_lever!
    b(P.ink, 4, 11, 14, 12);
    b(P.brass[3], 5, 12, 12, 10);
    b('#0b1220', 6, 13, 10, 8);
    // Tiny label bar + SE arrow pointing down-right toward the release lever.
    b(P.brass[2], 7, 14, 8, 1);
    b(P.lunar[3], 8, 16, 2, 1);
    b(P.lunar[3], 9, 17, 2, 1);
    b(P.lunar[3], 10, 18, 3, 1);
    b(P.lunar[3], 12, 16, 1, 4);
    b(P.lunar[3], 10, 19, 3, 1);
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
  horn_cluster: prop(148, 38, 78, 22, paintHornCluster, 2),

  // M3 Underground: U03 Optical Prism Vault
  ...Object.fromEntries([
    ['gimbal_mirror_a', 'off', GLASS_DARK], ['gimbal_mirror_a_aux', 'aux', GLASS_DARK],
    ['gimbal_mirror_a_aux_lit', 'aux', GLASS_SUN], ['gimbal_mirror_a_lunar', 'lunar', GLASS_MOON],
  ].map(([name, pose, glass]) => [name, prop(40, 44, 20, 31, (ctx, P) => paintGimbal(ctx, P, { w: 40, h: 44, r: 14, pose, glass }))])),
  ...Object.fromEntries(['b', 'c'].flatMap((side) => [
    [`gimbal_mirror_${side}`, ['off'], GLASS_DARK], [`gimbal_mirror_${side}_moonlit`, ['left', 'lunar', 'right'], GLASS_MOON],
  ].map(([name, poses, glass]) => [name, prop(28, 36, 14, 27, (ctx, P, f) => paintGimbal(ctx, P, { w: 28, h: 36, r: 10, pose: poses[f], glass }), poses.length)]))),
  aux_power_relay: prop(30, 38, 15, 30, (ctx, P) => paintAuxRelay(ctx, P, false, 0)),
  aux_power_relay_live: prop(30, 38, 15, 30, (ctx, P, f) => paintAuxRelay(ctx, P, true, f), 2),
  shaft_plaque: prop(20, 26, 10, 18, (ctx, P) => paintShaftPlaque(ctx, P, false)),
  shaft_plaque_clear: prop(20, 26, 10, 18, (ctx, P) => paintShaftPlaque(ctx, P, true)),
  siphon_plaque: prop(24, 26, 12, 18, (ctx, P) => paintSiphonPlaque(ctx, P, false)),
  siphon_plaque_free: prop(24, 26, 12, 18, (ctx, P) => paintSiphonPlaque(ctx, P, true)),
  optical_bus_plaque: prop(24, 26, 12, 18, paintOpticalBusPlaque),
  phase_comparator: prop(52, 56, 26, 38, (ctx, P) => paintComparator(ctx, P, null)),
  phase_comparator_amber: prop(52, 56, 26, 38, paintComparator, 3),
  vane_log_3: prop(22, 26, 11, 16, paintVaneLog3),
  p4_ceiling_hatch: prop(40, 50, 20, 33, (ctx, P) => paintP4Hatch(ctx, P, false, 0)),
  p4_ceiling_hatch_open: prop(40, 50, 20, 33, (ctx, P, f) => paintP4Hatch(ctx, P, true, f), 2),
  iris_door: prop(84, 45, 42, 21, (ctx, P) => paintIrisDoor(ctx, P, null)),
  iris_door_locked: prop(84, 45, 42, 21, paintIrisDoor, 2),

  // M3 Underground: U04 Counterweight Shaft & Control Gallery
  counterweight: prop(56, 112, 28, 56, paintCounterweight, DROP_FRAMES),
  weights_plaque: prop(26, 26, 13, 18, paintWeightsPlaque),
  trim_pan: prop(40, 37, 20, 29, (ctx, P) => paintTrimPan(ctx, P, false)),
  trim_pan_level: prop(40, 37, 20, 29, (ctx, P) => paintTrimPan(ctx, P, true)),
  clutch_gauge: prop(30, 39, 15, 31, (ctx, P, f) => paintClutchGauge(ctx, P, false, f), 2),
  clutch_gauge_free: prop(30, 39, 15, 31, (ctx, P) => paintClutchGauge(ctx, P, true, 0)),
  tide_gauge: prop(30, 39, 15, 31, (ctx, P, f) => paintTideGauge(ctx, P, false, f), 2),
  tide_gauge_calm: prop(30, 39, 15, 31, (ctx, P) => paintTideGauge(ctx, P, true, 0)),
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

  // M4 Belfry, Conservatory and what is lying about in the street
  azimuth_mirror: prop(48, 51, 24, 42, (ctx, P, f) => paintAzimuth(ctx, P, f, false), 4),
  azimuth_mirror_lit: prop(48, 51, 24, 42, (ctx, P) => paintAzimuth(ctx, P, 2, true)),
  speaking_tube: prop(22, 41, 11, 32, paintSpeakingTube),
  belfry_oculus: prop(34, 64, 2, 44, paintOculus),
  optical_shaft_well: prop(32, 33, 16, 24, (ctx, P) => paintShaftWell(ctx, P, false)),
  optical_shaft_well_lit: prop(32, 33, 16, 24, (ctx, P) => paintShaftWell(ctx, P, true)),
  belfry_bell: prop(40, 50, 20, 41, paintBelfryBell),
  zenith_mirror: prop(40, 50, 20, 42, (ctx, P, f) => paintZenith(ctx, P, f, false), 3),
  zenith_mirror_lit: prop(40, 50, 20, 42, (ctx, P) => paintZenith(ctx, P, 1, true)),
  dropped_spanner: prop(24, 14, 12, 8, paintDroppedSpanner, 4),
  ...Object.fromEntries(['sluice_pin_pickup', 'sluice_pin'].map((name) => [name, SLUICE_PIN])),
  chord_ring: prop(108, 64, 54, 32, (ctx, P, f) => paintChordRing(ctx, f), 8),
  chord_tag: prop(26, 21, 13, 21, (ctx, P, f) => paintChordTag(ctx, f, false), 3),
  chord_tag_lit: prop(26, 21, 13, 21, (ctx, P, f) => paintChordTag(ctx, f, true), 3),

  // M4 U02 tuned, U03 in all three beams
  ...Object.fromEntries(['low', 'mid', 'high'].map((which, i) => (
    [`baffle_${which}_calm`, prop(32, 56, 16, 48, (ctx, P, f) => paintBaffleCalm(ctx, P, i, f), 4)]))),
  baffle_notch: prop(18, 11, 9, 0, paintNotchPlate, 4),
  comparator_lamp_green: prop(10, 10, 5, 5, (ctx, P) => pilot(ctx, P, 5, 5, 3, LAMP_GREEN)),
  comparator_lamp_amber: prop(10, 10, 5, 5, (ctx, P) => pilot(ctx, P, 5, 5, 3, LAMP_AMBER)),
  iris_door_open: prop(84, 45, 42, 21, paintIrisOpen, 2),
  iris_door_opening: prop(84, 45, 42, 21, paintIrisOpening, IRIS_FRAMES),
  iris_lamp_cyan: prop(10, 10, 5, 5, (ctx, P) => pilot(ctx, P, 5, 5, 3, LAMP_CYAN)),

  // M4 U05 Tidal Intake Siphon
  intake_turbine: prop(176, 78, 88, 46, (ctx, P) => paintTurbine(ctx, P, 0, false)),
  intake_turbine_free: prop(176, 78, 88, 46, (ctx, P, f) => paintTurbine(ctx, P, f, true), TURBINE_FRAMES),
  intake_gear: prop(44, 49, 22, 40, (ctx, P) => paintIntakeGear(ctx, P, {}, 0)),
  intake_gear_oiled: prop(44, 49, 22, 40, (ctx, P) => paintIntakeGear(ctx, P, { oil: true }, 0)),
  intake_gear_pinned: prop(44, 49, 22, 40, (ctx, P) => paintIntakeGear(ctx, P, { pin: true }, 0)),
  intake_gear_ready: prop(44, 49, 22, 40, (ctx, P) => paintIntakeGear(ctx, P, { oil: true, pin: true }, 0)),
  intake_gear_free: prop(44, 49, 22, 40, (ctx, P, f) => paintIntakeGear(ctx, P, { oil: true, pin: true, free: true }, f), 4),
  siphon_log: prop(28, 37, 14, 29, paintSiphonLog),
  kelp_drift: prop(38, 29, 19, 21, (ctx, P) => paintKelpDrift(ctx, P)),
  kelp_drift_bare: prop(38, 29, 19, 21, (ctx, P) => paintKelpDrift(ctx, P, false)),

  // M4 U06 Limestone Arch Vault
  pressure_pillar: prop(44, 86, 22, 77, paintPillar),
  pillar_bar: prop(10, 42, 0, 0, (ctx, P, f) => paintPillarBar(ctx, P, f, false), 41),
  pillar_bar_true: prop(10, 42, 0, 0, (ctx, P, f) => paintPillarBar(ctx, P, f, true), 41),
  pillar_digit: prop(5, 7, 0, 0, (ctx, P, f) => paintDigit(ctx, f, '#ffd98a'), 10),
  pillar_digit_true: prop(5, 7, 0, 0, (ctx, P, f) => paintDigit(ctx, f, '#8ff0c0'), 10),
  brass_letter: prop(11, 11, 5, 5, (ctx, P, f) => plateText(ctx, P, 'ABCLMR'[f], 0, 0, 11), 6),
  pressure_valve: prop(34, 42, 17, 33, (ctx, P, f) => paintPressureValve(ctx, P, f, false), 4),
  pressure_valve_latched: prop(34, 42, 17, 33, (ctx, P) => paintPressureValve(ctx, P, 0, true)),
  reset_chain: prop(26, 52, 18, 43, paintResetChain),
  arch_gauge_board: prop(50, 45, 25, 36, paintGaugeBoard),
  board_bar: prop(7, 18, 0, 0, (ctx, P, f) => {
    const b = brush(ctx);
    b('#0d1622', 0, 0, 7, 18);
    const h = Math.round((f * 18) / 12);
    b(f === 4 ? P.lunar[2] : '#f29f38', 0, 18 - h, 7, h);
    b(f === 4 ? P.lunar[3] : '#ffe082', 1, 18 - h, 2, h);
    b('#6fd68a', 0, 12, 1, 1);
    b('#6fd68a', 6, 12, 1, 1);
  }, 13),
  repeater_plate: prop(REPEATER.w, REPEATER.h, 0, 0, paintRepeaterPlate, 3),
  repeater_bar: prop(48, 13, 0, 3, paintRepeaterBar, 13),
  repeater_arrow: prop(7, 9, 0, 0, (ctx, P, f) => paintRepeaterArrow(ctx, f), 3),
  vane_log_4: prop(32, 41, 16, 32, paintVaneLog4),
  arch_fig_roots: prop(226, 66, 113, 54, paintFigRoots, ROOT_FRAMES),
  arch_fractures: prop(300, 46, 150, 28, (ctx, P, f) => paintFractures(ctx, f, false), 4),
  arch_fractures_calm: prop(300, 46, 150, 28, (ctx) => paintFractures(ctx, 0, true)),

  // M4 U07 Selenostat Core
  foucault_pendulum: prop(36, 44, 18, 40, (ctx, P) => paintBob(ctx, P, false)),
  foucault_pendulum_bright: prop(36, 44, 18, 40, (ctx, P) => paintBob(ctx, P, true)),
  pendulum_rod: prop(5, 8, 2, 0, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 0, 0, 5, 8);
    b(P.brass[2], 1, 0, 3, 8);
    b('#fff0c0', 1, 0, 1, 8);
    b(P.brass[1], 3, 0, 1, 8);
  }),
  pendulum_mount: prop(56, 26, 28, 13, (ctx, P) => {
    const b = brush(ctx);
    b(P.ink, 0, 4, 56, 9);
    b(P.basalt[2], 1, 5, 54, 7);
    b(P.basalt[3], 1, 5, 54, 1);
    for (let x = 4; x < 54; x += 8) b(P.brass[3], x, 8, 2, 2);
    disc(ctx, 28, 13, 12, 12, P.ink);
    tiltRing(ctx, 27, 12, 9, 9, 0, P.brass, P.ink);
    tiltRing(ctx, 27, 12, 6, 3, 0.4, P.brass, P.ink, 1);
    disc(ctx, 28, 13, 3, 3, P.lunar[3]);
  }),
  pendulum_shadow: prop(44, 16, 22, 8, (ctx) => {
    disc(ctx, 22, 8, 22, 8, 'rgba(2,4,10,0.35)');
    disc(ctx, 22, 8, 15, 5, 'rgba(2,4,10,0.45)');
  }),
  lunar_ephemeris: prop(76, 62, 38, 54, paintEphemeris),
  ephemeris_readout: prop(READOUT.w, READOUT.h, 0, 0, paintReadout, 16),
  vernier_console: prop(56, 47, 28, 38, paintVernier),
  vernier_pointer: prop(5, 5, 2, 2, (ctx, P, f) => {
    const b = brush(ctx);
    b(P.ink, 0, 0, 5, 5);
    b([P.lunar[2], P.vermilion[2], '#6fd68a'][f], 1, 1, 3, 3);
    b('#ffffff', 1, 1, 2, 1);
  }, 3),
  core_crosshair: prop(36, 36, 18, 18, (ctx, P, f) => paintCrosshair(ctx, f), 3),
  phaselock_lever: prop(44, 58, 21, 49, (ctx, P) => paintPhaselock(ctx, P, false, false)),
  phaselock_lever_ready: prop(44, 58, 21, 49, (ctx, P) => paintPhaselock(ctx, P, false, true)),
  phaselock_lever_down: prop(44, 58, 21, 49, (ctx, P) => paintPhaselock(ctx, P, true, true)),
  epilogue_lift: prop(56, 66, 28, 57, paintLift, 2),

  // All 17 NPCs + 6 Walkers + 4 Cats
  ...buildActorSprites(),

  // Item icons (M1 + all 11 M2 items + convenience aliases)
  icon_margo_glass: prop(16, 16, 0, 0, iconBigGlass),
  icon_cheryl_glass: prop(16, 16, 0, 0, (ctx) => iconSmallGlass(ctx, false)),
  icon_cheryl_glass_full: prop(16, 16, 0, 0, (ctx) => iconSmallGlass(ctx, true)),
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
  icon_cracked_prism: prop(16, 16, 0, 0, iconCrackedPrism),
  icon_repaired_prism: prop(16, 16, 0, 0, iconRepairedPrism),
  icon_botanical_sextant: prop(16, 16, 0, 0, iconSextant),
  icon_tuning_spanner: prop(16, 16, 0, 0, iconSpanner),
  icon_sluice_pin: prop(16, 16, 0, 0, iconSluicePin),
  icon_left_boot: prop(16, 16, 0, 0, iconLeftBoot),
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
  const scratch = createSurface(Math.max(...jobs.map(([s]) => s.w)), Math.max(...jobs.map(([s]) => s.h)));
  for (const [s, f, cx, cy] of jobs) {
    scratch.ctx.clearRect(0, 0, s.w, s.h);
    scratch.ctx.save();
    s.paint(scratch.ctx, P, f);
    scratch.ctx.restore();
    ctx.drawImage(scratch.canvas, 0, 0, s.w, s.h, cx, cy, s.w, s.h);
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
  if (anim === 'reach' || anim === 'hold_up' || anim === 'empty_hands') return 5;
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
  const beat = Math.floor((moveTicks || tick) / 8);
  if (moving) return isCat ? 1 + (beat % 2) : [1, 0, 2, 0][beat % 4]; // a cat at rest is sitting down
  if (isCat) return tick % 240 > 150 && Math.floor(tick / 15) % 2 ? 3 : 0;
  return Math.floor(tick / 42) % 3 === 0 ? 3 : 0;
}
