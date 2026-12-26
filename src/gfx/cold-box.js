// "The Second Glass", drawn: Margo's bottle in its well behind a brass guard, and the arm that carries it.
// A cutaway from the front. The bottle, the arm and the saucer are one piece, so they move as one.
import { LEVEL, LID_TICKS, SAUCER, TRAY, WELL, isReady } from '../engine/cold-box.js';
import { drawText, measureText } from './font.js';
import {
  BRASS, BRASS_DARK, BRASS_LIGHT, BRASS_MID, brassFrame, brassKey, brassPlate, centredText, drawHints, drawStepBack,
} from './instrument.js';
import { RAMPS, UI } from './palette.js';
import { getSpriteAtlas } from './sprites.js';
import { VIEW_H, VIEW_W } from './surface.js';
import { brush, disc, dither, hash } from './tiles.js';

const BOTTLE_X = WELL.x + (WELL.w >> 1);
const BOTTLE_H = 74;
const CAP_TOP = 34; // with its neck in the notch
const NOTCH = { x: BOTTLE_X - 11, y: 39, w: 22, h: 14 };
const FLOOR = WELL.y + WELL.h; // of the workings: the engraved rail starts below it
const PIVOT = { x: 236, y: CAP_TOP + BOTTLE_H + 3 };
const ARM = { left: BOTTLE_X + 8 - PIVOT.x, right: 92 };
const PAN = { w: SAUCER.w, drum: 23, rise: 9 }; // `rise` from the end of the arm to the foot of the drum
const RAIL = { x: 4, y: FLOOR + 2, w: 376, h: 13 };
const PIPE = { x: 34, y: RAIL.y + RAIL.h, w: 30 };
const MOTTO = 'MERIDIAN 1866 -- LEVEL TO CLEAR THE NOTCH';

const LABELS = { margo_glass: "Margo's", cheryl_glass: 'My glass', cheryl_glass_full: 'My glass, full', pruning_shears: 'Shears' };
const nameOf = (slug, isFull) => (slug === 'cheryl_glass' && isFull ? 'cheryl_glass_full' : slug);

// --- What goes in the saucer. Each is painted standing on y = 0, with its middle at x = 0. ---

/** Margo's: cut crystal, straight-sided, with a base as thick as a doorstep. */
function paintBigGlass(b) {
  b(UI.outline, -14, -33, 28, 34);
  b('#8fb4b8', -13, -32, 26, 32);
  b('#c4dedc', -12, -31, 24, 22);
  b('#e8f8f2', -13, -32, 26, 1);
  b('#5f8790', -12, -30, 24, 2);
  // Diamonds, cut deep enough to catch a sleeve on.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [-9 + i * 6, -24 + row * 6];
      for (let d = 0; d < 3; d++) {
        b('#ffffff', x - d, y - 2 + d);
        b('#ffffff', x - 2 + d, y - d + 2 - 2);
        b('#6d98a0', x + d, y - 2 + d);
        b('#6d98a0', x + 2 - d, y + d);
      }
      b('#f2fffb', x, y);
    }
  }
  b('#6d98a0', -13, -7, 26, 7);
  b('#a9ccce', -11, -6, 14, 5);
  b('#ffffff', -11, -6, 6, 1);
  b('#ffffff', -11, -28, 2, 18);
  b('#5f8790', 11, -30, 2, 29);
}

/** Cheryl's: a child's glass, thin and plain, with a letter in the foot. */
function paintSmallGlass(b, isFull) {
  b(UI.outline, -8, -20, 16, 21);
  b('#b9dcdc', -7, -19, 14, 19);
  b('#dff4ee', -6, -18, 12, 15);
  if (isFull) {
    b('#4ea8a8', -6, -17, 12, 14);
    b('#286f82', 4, -17, 2, 14);
    b('#9bd9d2', -6, -17, 12, 2);
    b('#ffffff', -4, -18, 5, 1); // standing a little proud of the rim
  }
  b('#ffffff', -5, -15, 1, 10);
  b('#7fa8b0', -6, -3, 12, 1);
  b('#94bcc0', -6, -2, 12, 2);
  // The 'C', from a nail.
  b('#c0392b', -1, -13, 4, 1);
  b('#c0392b', -2, -12, 1, 4);
  b('#c0392b', -1, -8, 4, 1);
}

/** The shears, dropped in anyhow. */
function paintShearsIn(b) {
  const stroke = (color, x0, y0, x1, y1, w) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) b(color, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w);
  };
  for (const [ink, pad] of [[true, 1], [false, 0]]) {
    const c = (color) => (ink ? UI.outline : color);
    stroke(c('#8e2a22'), -30 - pad, -7 - pad, -6 - pad, -10 - pad, 4 + pad * 2);
    stroke(c('#d94130'), -28 - pad, -18 - pad, -6 - pad, -12 - pad, 4 + pad * 2);
    stroke(c('#9aa4a8'), -4 - pad, -11 - pad, 28 - pad, -5 - pad, 3 + pad * 2);
    stroke(c('#e6ece6'), -4 - pad, -13 - pad, 27 - pad, -19 - pad, 3 + pad * 2);
  }
  stroke('#f6a08a', -28, -18, -12, -14, 1);
  stroke('#ffffff', 0, -14, 25, -19, 1);
  b(UI.outline, -7, -14, 6, 6);
  b(BRASS_LIGHT, -6, -13, 4, 4);
  b(BRASS_MID, -4, -11, 2, 2);
  for (const [x, y] of [[8, -9], [15, -8], [20, -16]]) b('#b5683a', x, y, 2, 1); // rust
}

const PAINTERS = {
  margo_glass: (b) => paintBigGlass(b),
  cheryl_glass: (b) => paintSmallGlass(b, false),
  cheryl_glass_full: (b) => paintSmallGlass(b, true),
  pruning_shears: (b) => paintShearsIn(b),
};

// --- The parts that never move -----------------------------------------------------------------

function paintWell(ctx) {
  const { x, y, w, h } = WELL;
  const b = brush(ctx);
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const beam = 1 - Math.abs(px - BOTTLE_X) / 74 - (py - y) / 130 + (dither(px, py) - 0.5) * 0.2;
      b(beam > 0.62 ? '#205f70' : beam > 0.3 ? '#174558' : beam > 0 ? '#102e42' : '#0b2032', px, py);
    }
  }
  for (let row = 0; row < 8; row++) {
    const top = y + row * 15;
    b('#0c2236', x, top, w, 1);
    for (let px = x + (row % 2 ? 0 : 18); px < x + w; px += 36) b('#0c2236', px, top, 1, 15);
  }
  // Toothed guides for the platform, either side.
  for (const gx of [x + 1, x + w - 5]) {
    b(UI.outline, gx, y, 4, h);
    for (let py = y + 1; py < y + h; py += 4) b(BRASS_MID, gx + 1, py, 2, 2);
  }
}

function paintCase(ctx) {
  const b = brush(ctx);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = 2.6 - y / 90 - Math.abs(x - 230) / 260 + (dither(x, y >> 1) - 0.5) * 0.5;
      b(['#142b2e', '#1b3a3b', '#24494a'][Math.max(0, Math.min(2, Math.floor(v)))], x, y);
    }
  }
  // The garden's own masonry, cut away.
  for (let row = 0; row < 8; row++) {
    const y = 4 + row * 16;
    b('#10272a', 4, y, 376, 1);
    b('#2d5452', 4, y + 1, 376, 1);
    for (let x = 160 + (row % 2) * 24; x < 380; x += 48) b('#10272a', x, y, 1, 16);
  }
  brassFrame(ctx, { x: 3, y: 3, w: 378, h: 197 }, ['ne', 'nw', 'sw', 'se']);
  // The mouth of the well, in the box's own limestone.
  const { x, y, w, h } = WELL;
  b(UI.outline, x - 9, y - 4, w + 18, h + 5);
  for (let i = 0; i < 9; i++) {
    for (const [side, bx] of [[0, x - 8], [1, x + w + 1]]) {
      b(RAMPS.limestone[1], bx, y - 3 + i * 13, 7, 13);
      b(hash(i, side, 7) > 0.6 ? '#e9d3a4' : RAMPS.limestone[3], bx, y - 3 + i * 13, 6, 12);
      b('#fffbe8', bx, y - 3 + i * 13, 6, 1);
    }
  }
  b(UI.outline, x - 1, y - 4, w + 2, h + 5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  paintWell(ctx);
  ctx.restore();
}

/** The guard goes in front of the bottle: thin bars, a stout band, and one notch in it for one neck. */
function paintGuard(ctx) {
  const { x, y, w, h } = WELL;
  const b = brush(ctx);
  for (let bx = x + 12; bx < x + w - 6; bx += 16) {
    if (Math.abs(bx + 1 - BOTTLE_X) < 12) continue;
    b(UI.outline, bx - 1, y, 5, h);
    b(BRASS_MID, bx, y, 3, h);
    b(BRASS_LIGHT, bx, y, 1, h);
  }
  // The stop that a bottle in too much of a hurry fetches up against.
  b(UI.outline, x, y, w, 9);
  b(BRASS, x, y, w, 7);
  b(BRASS_LIGHT, x, y, w, 1);
  b(BRASS_DARK, x, y + 6, w, 1);
  const top = NOTCH.y - 5;
  const tall = NOTCH.h + 10;
  for (const [bx, bw] of [[x, NOTCH.x - x], [NOTCH.x + NOTCH.w, x + w - NOTCH.x - NOTCH.w]]) {
    b(UI.outline, bx, top, bw, tall);
    b(BRASS, bx, top + 1, bw, tall - 2);
    b(BRASS_LIGHT, bx, top + 1, bw, 1);
    b(BRASS_MID, bx, top + tall - 5, bw, 3);
    b(BRASS_DARK, bx, top + tall - 2, bw, 1);
  }
  // The notch's own lips, bright with use, and an arrow on each side at the height a neck should be.
  for (const [lx, dir] of [[NOTCH.x - 3, -1], [NOTCH.x + NOTCH.w, 1]]) {
    b(UI.outline, lx, top - 1, 3, tall + 2);
    b('#fff0c0', dir < 0 ? lx + 1 : lx, top, 2, tall);
    const mid = NOTCH.y + (NOTCH.h >> 1);
    for (let i = 0; i < 6; i++) b('#7a1f1b', dir < 0 ? lx - 4 - i : lx + 6 + i, mid - i, 1, i * 2 + 1);
  }
  for (const sx of [x + 7, x + w - 8]) {
    disc(ctx, sx, NOTCH.y + 7, 3, 3, UI.outline);
    disc(ctx, sx, NOTCH.y + 7, 2, 2, BRASS_LIGHT);
  }
}

/** Under the works: the rail with the maker's instructions on it, and the pipe that has no business in a porch. */
function paintBase(ctx) {
  const b = brush(ctx);
  b(UI.outline, PIPE.x - 1, PIPE.y, PIPE.w + 2, 40);
  for (let i = 0; i < PIPE.w; i++) {
    const v = Math.abs(i - 9) / PIPE.w;
    b(v < 0.1 ? '#fff0c0' : v < 0.28 ? BRASS_LIGHT : v < 0.5 ? BRASS : BRASS_MID, PIPE.x + i, PIPE.y, 1, 39);
  }
  b(UI.outline, PIPE.x - 5, PIPE.y + 4, PIPE.w + 10, 9);
  b(BRASS, PIPE.x - 4, PIPE.y + 5, PIPE.w + 8, 7);
  b(BRASS_LIGHT, PIPE.x - 4, PIPE.y + 5, PIPE.w + 8, 1);
  centredText(ctx, '1866', PIPE.x + (PIPE.w >> 1) + 1, PIPE.y + 18, '#3a2410');
  brassPlate(ctx, RAIL);
  centredText(ctx, MOTTO, 232, RAIL.y + 3, BRASS_LIGHT);
  // The fulcrum, on the rail.
  for (let i = 0; i < FLOOR - PIVOT.y + 2; i++) {
    const half = 5 + i;
    b(UI.outline, PIVOT.x - half - 1, PIVOT.y + i, half * 2 + 2, 1);
    b(i < 2 ? BRASS_LIGHT : BRASS, PIVOT.x - half, PIVOT.y + i, half * 2, 1);
    b(BRASS_MID, PIVOT.x + 2, PIVOT.y + i, half - 2, 1);
  }
}

/** The saucer: a shallow drum with its maker's stamp, and a ring worn in the top by the same small glass. */
function paintSaucer(ctx) {
  const mid = PAN.w >> 1;
  const top = 7;
  disc(ctx, mid, top + PAN.drum - 1, mid, 7, UI.outline);
  brush(ctx)(UI.outline, 0, top, PAN.w, PAN.drum - 1);
  disc(ctx, mid, top + PAN.drum - 2, mid - 1, 6, BRASS_MID);
  const b = brush(ctx);
  // Turned brass: one long highlight, with the shade kept to the far edge so that the stamp can be read.
  for (let x = 1; x < PAN.w - 1; x++) {
    const drop = Math.round(6 * Math.sqrt(1 - ((x + 0.5 - mid) / mid) ** 2));
    b(x < 4 || x > PAN.w - 9 ? BRASS_MID : x > 16 && x < 30 ? '#f2d98c' : '#cfa04c', x, top, 1, PAN.drum - 3 + drop);
  }
  disc(ctx, mid, top, mid, 7, UI.outline);
  disc(ctx, mid, top, mid - 1, 6, BRASS_LIGHT);
  disc(ctx, mid, top + 1, mid - 3, 5, BRASS_MID);
  disc(ctx, mid, top + 1, mid - 5, 4, BRASS);
  disc(ctx, mid, top + 1, 11, 4, '#fff6d0');
  disc(ctx, mid, top + 1, 9, 3, BRASS_MID);
  centredText(ctx, 'BALLAST --', mid, top + 8, '#2e1c0c');
  centredText(ctx, 'MERIDIAN 1866', mid, top + 17, '#2e1c0c');
}
const PAN_H = 7 + PAN.drum + 8;

/** Margo's bottle on its platform, with the label near enough to read the year. */
function paintCarrier(ctx, paintBottle) {
  const b = brush(ctx);
  const mid = CARRIER.w >> 1;
  b(UI.outline, 4, BOTTLE_H + 1, 52, 8);
  b(BRASS, 5, BOTTLE_H + 2, 50, 5);
  b(BRASS_LIGHT, 5, BOTTLE_H + 2, 50, 1);
  paintBottle(ctx, mid, BOTTLE_H + 2, BOTTLE_H);
  b(UI.outline, mid - 7, 0, 14, 8); // red wax
  b('#d96b43', mid - 6, 1, 12, 6);
  b('#f0a070', mid - 6, 1, 3, 6);
  b('#a84228', mid + 3, 1, 3, 6);
  const [x, y, w, h] = [mid - 18, 40, 36, 25];
  b(UI.outline, x - 1, y - 1, w + 2, h + 2);
  b('#fdf4dc', x, y, w, h);
  b('#dfc394', x + w - 3, y, 3, h);
  for (const row of [2, h - 3]) b('#a84228', x + 2, y + row, w - 4, 1);
  for (let i = 0; i < 8; i++) b('#7e2f1e', x + 3 + i * 4, y + 5, 2, 2); // MOONSHINE, from across a well
  disc(ctx, x + 6, y + 15, 3, 3, '#e6a84c');
  for (const [dx, dy] of [[28, 18], [29, 16], [30, 14], [31, 12]]) b('#3f8a38', x + dx, y + dy, 2, 2);
  drawText(ctx, "'74", mid - (measureText("'74") >> 1), y + 11, '#43302f');
}
const CARRIER = { w: 60, h: BOTTLE_H + 12 };

// --- What moves ----------------------------------------------------------------------------------

function drawArm(ctx, level) {
  const b = brush(ctx, PIVOT.x, PIVOT.y);
  const slope = -level / ARM.left; // up on the left is down on the right
  for (let x = ARM.left; x <= ARM.right; x++) b(UI.outline, x, Math.round(x * slope) - 4, 1, 9);
  for (let x = ARM.left; x <= ARM.right; x++) {
    const y = Math.round(x * slope);
    b(BRASS, x, y - 3, 1, 7);
    b(BRASS_LIGHT, x, y - 3, 1, 1);
    b(BRASS_DARK, x, y + 3, 1, 1);
    if (x % 14 === 0) b(BRASS_DARK, x, y, 1, 2);
  }
  disc(ctx, PIVOT.x, PIVOT.y, 7, 7, UI.outline);
  disc(ctx, PIVOT.x, PIVOT.y, 6, 6, BRASS_LIGHT);
  disc(ctx, PIVOT.x, PIVOT.y, 4, 4, BRASS_MID);
  disc(ctx, PIVOT.x, PIVOT.y, 2, 2, BRASS_LIGHT);
}

/** Which way the arm still has to go, where nobody can miss it. */
function drawGlint(ctx, tick) {
  const b = brush(ctx);
  const [x, y] = [BOTTLE_X, NOTCH.y + (NOTCH.h >> 1)];
  const k = tick % 40;
  const n = k < 8 ? 4 + k : k < 20 ? 12 : 0;
  b('#ffffff', x - n, y, n * 2 + 1, 1);
  b('#ffffff', x, y - n, 1, n * 2 + 1);
}

/** The glass lid, `open` from 0 to 1: a brass-rimmed pane that lifts away upward. */
function drawLid(ctx, open) {
  const h = Math.round(WELL.h * (1 - open));
  if (h < 3) return;
  const b = brush(ctx);
  const { x, y, w } = WELL;
  b('rgba(190,240,236,0.24)', x, y, w, h);
  for (const [gx, gw] of [[x + 14, 9], [x + 28, 3], [x + 84, 5]]) {
    for (let i = 0; i < h; i++) b('rgba(255,255,255,0.32)', gx + ((h - i) >> 2), y + i, gw, 1);
  }
  b(UI.outline, x, y + h - 6, w, 6);
  b(BRASS_LIGHT, x, y + h - 5, w, 1);
  b(BRASS, x, y + h - 4, w, 3);
  b(UI.outline, BOTTLE_X - 7, y + h - 5, 14, 5);
  b(BRASS_LIGHT, BOTTLE_X - 6, y + h - 4, 12, 2);
}

function drawTray(ctx, { items, isFull, on, cursor }, atlas) {
  const b = brush(ctx);
  if (items.length === 0) {
    const plate = { x: TRAY[0].x, y: TRAY[0].y + 12, w: TRAY[2].x + TRAY[2].w - TRAY[0].x, h: 26 };
    brassPlate(ctx, plate);
    centredText(ctx, 'Nothing in the satchel to weigh it with. Yet.', plate.x + (plate.w >> 1), plate.y + 9, UI.text);
    return;
  }
  items.forEach((slug, i) => {
    const rect = TRAY[i];
    const { x, y, w, h } = rect;
    if (i === cursor) b(UI.cursor, x - 3, y - 3, w + 6, h + 7);
    brassKey(ctx, rect);
    b(BRASS_DARK, x + 5, y + 3, w - 10, 36);
    b(slug === on ? '#1d7a91' : '#2a1c1a', x + 6, y + 4, w - 12, 34);
    const name = nameOf(slug, isFull);
    const [cell] = atlas.cells[`icon_${name}`];
    ctx.drawImage(atlas.canvas, cell.x, cell.y, 16, 16, x + (w >> 1) - 16, y + 5, 32, 32);
    centredText(ctx, slug === on ? 'Take back' : LABELS[name], x + (w >> 1), y + 42, UI.outline);
  });
}

const hintFor = (isPointer) => (isPointer
  ? 'Tap something: set it in the saucer or take it back' : 'Left / Right: choose   Z: saucer   Esc: shut the lid');

/**
 * The whole close-up. `plate` keeps the still parts, and `paintBottle(ctx, x, foot, tall)` is the renderer's
 * own bottle, so that it is the same one wherever it is met.
 */
export function drawColdBox(ctx, data, tick, { plate, paintBottle, isPointer = false }) {
  const { on, isFull, level, lid } = data;
  ctx.drawImage(plate('cold_box:case', VIEW_W, VIEW_H, paintCase), 0, 0);
  // Jammed, it goes on straining.
  const rattle = level === LEVEL.jammed ? [0, 1, 0, 0, on === 'pruning_shears' ? 1 : 0, 0][Math.floor(tick / 3) % 6] : 0;
  const at = level - rattle;

  ctx.save();
  ctx.beginPath();
  ctx.rect(WELL.x, WELL.y, WELL.w, WELL.h);
  ctx.clip();
  const bottle = plate('cold_box:bottle', CARRIER.w, CARRIER.h, (c) => paintCarrier(c, paintBottle));
  ctx.drawImage(bottle, BOTTLE_X - 30, CAP_TOP - at - 2);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(WELL.x, 0, VIEW_W - WELL.x, FLOOR + 1);
  ctx.clip();
  drawArm(ctx, at);
  ctx.restore();
  ctx.drawImage(plate('cold_box:guard', VIEW_W, FLOOR, paintGuard), 0, 0);
  ctx.drawImage(plate('cold_box:base', VIEW_W, VIEW_H, paintBase), 0, 0);

  const end = PIVOT.y + Math.round((ARM.right * at) / -ARM.left);
  const panTop = end - PAN.rise - PAN.drum;
  const stem = brush(ctx, SAUCER.x + (PAN.w >> 1), panTop + PAN.drum + 4);
  stem(UI.outline, -6, 0, 12, 6);
  stem(BRASS, -5, 0, 10, 6);
  stem(BRASS_LIGHT, -4, 0, 2, 6);
  ctx.drawImage(plate('cold_box:saucer', PAN.w, PAN_H, paintSaucer), SAUCER.x, panTop - 7);
  if (on) PAINTERS[nameOf(on, isFull)](brush(ctx, SAUCER.x + (PAN.w >> 1), panTop + 2));

  drawLid(ctx, lid / LID_TICKS);
  if (level === LEVEL.true && on) drawGlint(ctx, tick);
  // Nothing to press is shown until pressing it would do something.
  if (isReady(data)) {
    drawTray(ctx, data, getSpriteAtlas());
    if (data.cursor === data.items.length) {
      const b = brush(ctx);
      b(UI.cursor, 11, 171, 90, 31);
    }
    drawStepBack(ctx);
    drawHints(ctx, hintFor(isPointer));
  } else drawHints(ctx, '');
}
