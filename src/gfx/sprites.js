// Characters, props and item icons, packed into one atlas per palette.
//
// A sprite is `{ w, h, ax, ay, frames, paint(ctx, P, frame) }`. (ax, ay) is the
// point drawn at an actor's (x, y): the feet of a character, or the centre of
// the anchor tile for a prop.
import { createSurface } from './surface.js';
import { PALETTES } from './palette.js';
import { brush, disc, foliage, stamp } from './tiles.js';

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

// The four facings to the right mirror those to the left. `eyes` are the columns that blink.
const LEFT = { head: HEAD_LEFT, body: BODY_LEFT, legs: LEGS_LEFT, eyes: [4] };
const DOWN_LEFT = { head: HEAD_DOWN_LEFT, body: BODY_DOWN_LEFT, legs: LEGS_DOWN_LEFT, eyes: [4, 7] };
const UP_LEFT = { head: HEAD_UP_LEFT, body: BODY_UP_LEFT, legs: LEGS_UP_LEFT, eyes: [] };
const POSES = {
  down: { head: HEAD_DOWN, body: BODY_DOWN, reach: REACH_DOWN, legs: LEGS_DOWN, eyes: [5, 10] },
  up: { head: HEAD_UP, body: BODY_UP, legs: LEGS_DOWN, eyes: [] },
  left: LEFT,
  right: { ...LEFT, flip: true },
  'down-left': DOWN_LEFT,
  'down-right': { ...DOWN_LEFT, flip: true },
  'up-left': UP_LEFT,
  'up-right': { ...UP_LEFT, flip: true },
};

/** Frame order for every facing: stand, step, other step, breathe, blink, reach. */
export const CHERYL_FRAMES = 6;

function paintCheryl({ head, body, reach = body, legs, eyes, flip = false }) {
  return (ctx, P, frame) => {
    const step = frame === 1 || frame === 2;
    const sink = step ? 1 : 0;
    stamp(ctx, legs[step ? frame : 0], CHERYL, 0, 20, flip);
    stamp(ctx, frame === 5 ? reach : body, CHERYL, 0, 12 + sink, flip);
    stamp(ctx, head, CHERYL, 0, sink + (frame === 3 || frame === 5 ? 1 : 0), flip);
    if (frame === 4) {
      const b = brush(ctx);
      for (const eye of eyes) {
        const x = flip ? 15 - eye : eye;
        b(CHERYL.s, x, 8);
        b(CHERYL.S, x, 9);
      }
    }
  };
}

// --- Props -------------------------------------------------------------------
const GLINT = '#fffbe8';

function paintTable(ctx, P, read) {
  const b = brush(ctx);
  const [w0, w1, w2, w3] = P.wood;
  // Splayed legs, then an oval top with a lit rim.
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
  // Rosemary in a glazed cup.
  b(P.ink, 19, 6, 6, 7);
  b(P.sea[2], 20, 7, 4, 5);
  b(P.sea[3], 20, 7, 1, 4);
  foliage(ctx, 18, 0, 8, 7, P, 4);
  if (read) {
    // Left open and flat, with the crease showing.
    b(P.ink, 5, 9, 13, 7);
    b('#fdf4dc', 6, 10, 11, 5);
    b('#dfc394', 11, 10, 1, 5);
    for (const [x, y, n] of [[7, 11, 3], [7, 13, 3], [13, 11, 3], [13, 13, 2]]) b('#927457', x, y, n);
  } else {
    // Folded and propped upright, sealed in red: it wants reading.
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

/** A corner post of the trellis. Its top is hidden by the front beam. */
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
  // Salt-glaze shoulder over a cream body.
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
  // Ear handle.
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
  // Twin trunks climb to the canopy.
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
  // Terracotta trough with a rolled rim.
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
  // Pressed swag.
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
  // Bracket from the front beam, and the far wheel of the laundry line.
  b(P.ink, 11, 0, 4, 9);
  b(P.brass[2], 12, 0, 1, 9);
  b(P.brass[1], 13, 0, 1, 9);
  paintWheel(ctx, 13, 12, P);
  if (cut) {
    // A clean stub with pale sapwood, and trimmings on the ground.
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
  // The vine winds through the wheel and grips the wire.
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
  // Finial and wheel, with a crank to pull.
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

/** The laundry line itself: wire, pegs and Margo's tea towels. */
function paintWire(ctx, P) {
  const b = brush(ctx);
  const sag = (x) => Math.round(2 * Math.sin((x / 92) * Math.PI));
  for (let x = 0; x < 92; x++) {
    b(P.iron[0], x, sag(x) + 1);
    b(x % 9 < 6 ? P.iron[3] : P.iron[2], x, sag(x));
  }
  const cloth = (x, w, h, base, shade, stripe) => {
    const y = sag(x + (w >> 1));
    b(P.ink, x - 1, y, w + 2, h + 1);
    b(P.ink, x, y + h + 1, w - 2, 1);
    b(base, x, y + 1, w, h - 1);
    b(base, x, y + h, w - 3, 1);
    b(shade, x + w - 3, y + 1, 2, h - 1);
    b(shade, x + 3, y + 4, 1, h - 5);
    if (stripe) for (const sy of [h - 6, h - 3]) b(stripe, x, y + sy, w, 1);
    for (const px of [x + 1, x + w - 3]) {
      b(P.ink, px - 1, y - 2, 3, 5);
      b(P.wood[3], px, y - 1, 1, 3);
    }
  };
  cloth(15, 13, 15, '#fbf4e0', '#d8c9b4', P.sea[2]);
  cloth(31, 9, 11, P.roof[3], P.roof[2], null);
}

function paintKey(ctx, P, frame) {
  const b = brush(ctx);
  const [, b1, b2, b3] = P.brass;
  // An S-hook over the wire, then a fat brass key.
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
  // Arched handle, body, long spout with a rose.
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
  // Rounded back stone with a glazed tile, and a shallow trough.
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
  // Brass spout and cross handle.
  b(P.ink, 6, 12, 8, 3);
  b(P.brass[3], 7, 13, 6, 1);
  b(P.ink, 7, 14, 6, 6);
  b(P.brass[2], 8, 14, 4, 4);
  b(P.brass[3], 8, 14, 2, 3);
  b(P.brass[1], 8, 18, 2, 1);
  // Trough.
  b(P.ink, 0, 25, 20, 9);
  b(s3, 1, 26, 18, 2);
  b(P.sea[0], 3, 27, 14, 2);
  b(P.sea[2], 4, 28, 12, 1);
  b(s2, 1, 29, 18, 3);
  b(s1, 1, 31, 18, 2);
  b(s0, 6, 30, 1, 2);
  // Four drip frames: swell, fall, fall, splash.
  if (frame === 0) b(P.sea[3], 8, 20, 2, 1);
  if (frame === 1) {
    b(P.sea[3], 8, 20, 2, 2);
    b(GLINT, 8, 20);
  }
  if (frame === 2) {
    b(P.sea[2], 8, 23, 2, 2);
    b(GLINT, 8, 23);
  }
  if (frame === 3) {
    b(P.sea[3], 6, 27, 6, 1);
    b(GLINT, 5, 26);
    b(GLINT, 12, 26);
  }
}

/** `state`: open, plugged, spill, filling, filled or uphill. */
function paintBasin(ctx, P, state, frame) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const wet = state === 'filled' || state === 'uphill';
  b(P.ink, 0, 9, 30, 21);
  b(P.ink, 1, 8, 28, 23);
  // Rim, then the hollow.
  b(s3, 1, 9, 28, 14);
  b(s2, 1, 21, 28, 2);
  b(s1, 1, 23, 28, 1);
  b(P.ink, 4, 11, 22, 10);
  b(s0, 5, 12, 20, 8);
  b(s1, 5, 12, 20, 4);
  b('#5a4230', 5, 12, 20, 1);
  b(s1, 7, 17, 16, 2);
  if (wet) {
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
  // Ballast line: a vermilion band with a brass arrow on the back wall.
  b('#d94130', 5, 13, 5, 1);
  b('#d94130', 20, 13, 5, 1);
  b(P.brass[3], 10, 12, 1, 3);
  // Front face with its drain.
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
  // Float arm on its bracket: raised when dry, weighed down once filled.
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
    // Wrong: a tongue of water climbing out of the basin.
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
  L: ['#..', '#..', '#..', '#..', '###'], S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
};

/** Tiny engraved capitals, for plates too small for the game font. */
function micro(ctx, text, x, y, color) {
  [...text].forEach((ch, i) => stamp(ctx, MICRO[ch], { '#': color }, x + i * 4, y));
}

/** `state`: locked, latched, unlatched, open, shaft or shutter. The chest is low,
 *  because Cheryl works it from behind, and its lid folds towards the viewer. */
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
    // Rim and hollow, then the lid hanging down the front.
    b(P.ink, 0, 3, 40, 14);
    b(s3, 1, 4, 38, 11);
    b(s1, 36, 5, 3, 10);
    b(P.ink, 3, 5, 34, 9);
    if (state === 'open') {
      b('#143a30', 4, 6, 32, 7);
      b('#1f6b4c', 8, 6, 24, 7);
      // The bottle lies cool and glowing on its shelf.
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
  // Slab lid with an iron strap at each end.
  b(P.ink, 0, 4, 40, 13);
  b(P.ink, 2, 3, 36, 1);
  b(s3, 1, 5, 38, 7);
  b('#fffbe8', 3, 4, 27, 1);
  b(s3, 30, 4, 7, 1);
  b(s2, 1, 12, 38, 2);
  b(s1, 1, 14, 38, 2);
  for (const [x, y, n] of [[11, 7, 4], [21, 9, 6], [15, 6, 3], [25, 6, 3]]) b(s2, x, y, n);
  // Chest front with its engraved plate.
  b(P.ink, 1, 17, 38, 13);
  b(s2, 2, 17, 36, 12);
  b(s0, 2, 17, 36, 1);
  b(s1, 2, 27, 36, 2);
  strap(4, 3, 14);
  strap(32, 3, 14);
  b(P.ink, 4, 18, 32, 9);
  if (state === 'locked') {
    // Too tarnished to read until the padlock is off and it has been handled.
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
    b(P.sea[2], 24, 23, 3, 2); // verdigris
    b(P.ink, 28, 18, 2, 4);
    b(P.ink, 27, 19, 4, 1);
    return;
  }
  b(P.brass[3], 5, 19, 30, 7);
  b('#fff0c0', 5, 19, 30, 1);
  micro(ctx, 'BALLAST', 7, 20, P.brass[0]);
  // Ballast latch: over the seam, or drawn aside with its keeper left empty.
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

/** The way down to Calavero, with the leaves shut and chained or thrown wide. */
function paintGate(ctx, P, state) {
  const b = brush(ctx);
  const [s0, s1, s2, s3] = P.stone;
  const open = state === 'open';
  // Treads fall away southwards, narrowing between banks of rosemary.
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
  // Piers with ball finials.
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
    // Leaves folded back against the piers, foreshortened.
    for (const [x, inner] of [[10, 3], [37, 1]]) {
      b(P.ink, x, 10, 5, 26);
      b(P.iron[1], x + 1, 11, 3, 24);
      b(P.iron[3], x + 1, 11, 1, 24);
      b(P.ink, x + inner, 15, 1, 6);
      b(P.ink, x + inner, 25, 1, 8);
      b(P.brass[2], x + 1, 9, 3, 2);
    }
    // The chain that used to matter.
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
  // Rusted chain, looped twice, and a seized lock.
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

// --- Item icons, 16x16 --------------------------------------------------------
const ICON_KEY = {
  k: '#261e24', w: '#e6ece6', m: '#9aa4a8', d: '#5a636c', r: '#d94130', R: '#8e2a22', q: '#f6a08a',
  y: '#f6dc8a', Y: '#d0a04a', b: '#8a6430', n: '#a86a4a',
};
const SHEARS = [
  '................',
  '..........kkk...',
  '.........kwwwk..',
  '........kwwmdk..',
  '.......kwwmdk...',
  '......kwnmdkkk..',
  '.....kwwmdkwwk..',
  '.....kwmdkwwmk..',
  '....kkkYkwnmk...',
  '...kqrkkkmmk....',
  '..kqrRkkkkk.....',
  '.kqrRkkqrRk.....',
  '.krrkkqrRk......',
  '.krrkkrrk.......',
  '..kRRRRk........',
  '...kkkk.........',
];
const KEY = [
  '................',
  '..kkkkk.........',
  '.kyyyYYk........',
  'kyYkkkYYk.......',
  'kyk...kYk.......',
  'kyk...kYk.......',
  'kYYkkkYYk.......',
  '.kYYYYYyyk......',
  '..kkkkkYyyk.....',
  '......kkYyyk....',
  '........kYyykk..',
  '.........kYyybk.',
  '........kykYyyk.',
  '.........kbkYYbk',
  '..........kbkbk.',
  '...........k.k..',
];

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
  // Squeeze the long spout: the body copied whole, the spout tucked in.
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

// --- Sprite table --------------------------------------------------------------
const prop = (w, h, ax, ay, paint, frames = 1) => ({ w, h, ax, ay, paint, frames });

export const SPRITES = {
  ...Object.fromEntries(Object.entries(POSES).map(([f, pose]) => [`cheryl_${f}`, prop(16, 24, 8, 23, paintCheryl(pose), CHERYL_FRAMES)])),
  shadow_small: prop(16, 6, 8, 3, (ctx, P) => { disc(ctx, 8, 3, 7, 3, P.shadow); }),
  shadow_large: prop(34, 8, 17, 4, (ctx, P) => { disc(ctx, 17, 4, 17, 4, P.shadow); }),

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
  laundry_wire: prop(92, 22, 0, 0, (ctx, P) => { ctx.translate(0, 2); paintWire(ctx, P); }),
  hanging_key: prop(12, 18, 5, 0, paintKey, 4),
  empty_hook: prop(8, 10, 5, 0, paintHook),
  watering_can: prop(24, 17, 12, 12, (ctx, P) => paintCan(ctx, P, false)),
  watering_can_full: prop(24, 17, 12, 12, (ctx, P) => paintCan(ctx, P, true)),
  terrace_tap: prop(20, 34, 10, 26, paintTap, 4),
  ...Object.fromEntries(['open', 'plugged', 'spill', 'filling', 'filled', 'uphill'].map((s) => (
    [`basin_${s}`, prop(30, 38, 15, 23, (ctx, P, f) => paintBasin(ctx, P, s, f), 2)]))),
  ...Object.fromEntries(['locked', 'latched', 'unlatched', 'open', 'shaft', 'shutter'].map((s) => (
    [`coldbox_${s}`, prop(40, 30, 20, 22, (ctx, P, f) => paintColdbox(ctx, P, s, f), 2)]))),
  gate_chained: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'chained')),
  gate_open: prop(52, 36, 26, 28, (ctx, P) => paintGate(ctx, P, 'open')),

  icon_pruning_shears: prop(16, 16, 0, 0, (ctx) => stamp(ctx, SHEARS, ICON_KEY, 0, 0)),
  icon_rubber_stopper: prop(16, 16, 0, 0, iconStopper),
  icon_watering_can: prop(16, 16, 0, 0, (ctx, P) => iconCan(ctx, P, false)),
  icon_watering_can_full: prop(16, 16, 0, 0, (ctx, P) => iconCan(ctx, P, true)),
  icon_coldbox_key: prop(16, 16, 0, 0, (ctx) => stamp(ctx, KEY, ICON_KEY, 0, 0)),
  icon_margo_bottle: prop(16, 16, 0, 0, iconBottle),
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

const ATLAS_W = 256;
const atlases = new Map();

/** Sprite atlas for a palette: `{ canvas, cells: { name: [{ x, y }] } }`. */
export function getSpriteAtlas(P = PALETTES.surface) {
  if (atlases.has(P.name)) return atlases.get(P.name);
  // Shelf packing, tallest first, so shelves waste little.
  const cells = {};
  const order = Object.entries(SPRITES).sort((a, b) => b[1].h - a[1].h);
  let x = 0;
  let y = 0;
  let shelf = 0;
  const jobs = [];
  for (const [name, s] of order) {
    cells[name] = [];
    for (let f = 0; f < s.frames; f++) {
      if (x + s.w > ATLAS_W) {
        x = 0;
        y += shelf + 1;
        shelf = 0;
      }
      cells[name].push({ x, y });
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

/** Cheryl's frame for this tick: walk cycle, or idle breathing with a blink. */
export function cherylFrame(tick, moving, anim) {
  if (anim === 'reach') return 5;
  if (moving) return [1, 0, 2, 0][Math.floor(tick / 8) % 4];
  const t = tick % 260;
  if (t > 200 && t < 208) return 4;
  return Math.floor(tick / 36) % 2 ? 3 : 0;
}
