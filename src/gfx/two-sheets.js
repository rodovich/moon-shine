// "Two Sheets of Linen", drawn: the desk, the town plan, the tracing over it, and the arch they add up to.
import {
  LINEN_MARGIN, TOWN_PLAN, TWO_SHEETS_TABS, alignedSheets, cornerLifted, linenCorner,
} from '../engine/two-sheets.js';
import { drawText, measureText } from './font.js';
import { brassFrame, brassKey, centredText, drawHints, drawStepBack } from './instrument.js';
import { RAMPS, UI } from './palette.js';
import { brush, disc, hash } from './tiles.js';
import { MAP_COLORS } from './ui.js';

const INK = '#143e62';
const [CYAN_DEEP, CYAN_DARK, CYAN, CYAN_LIGHT] = RAMPS.lunar;
const TOWN_INK = '#6a5040'; // softer than the tags, so that the two hands never compete

/** Places on both sheets, from the top left of the town plan. */
export const LANDMARKS = [[30, 22], [174, 20], [158, 79], [90, 9]];
/** The town's own names, at the top and bottom edges of the plan. */
export const TOWN_LABELS = [
  { text: 'Conservatory', x: 7, y: 4 },
  { text: 'No. 4', x: 99, y: 4 },
  { text: 'Bell-Tower', x: 134, y: 4 },
  { text: 'Plaza', x: 150, y: 100 },
];
/**
 * The engineer's tags on the tracing. They keep to the rows between the town's names, more than a
 * slide away from them, so that no position of the linen lays one word over another.
 */
export const LINEN_TAGS = [
  { text: 'SHAFT C', x: 40, y: 27 },
  { text: 'SHAFT B', x: 124, y: 27 },
  { text: 'NO. 4 PIPE', x: 35, y: 41 },
  { text: 'SHAFT A', x: 120, y: 52 },
  { text: '1866 MERIDIAN', x: 6, y: 62 },
];
export const townLabelRect = ({ text, x, y }) => ({ x: x - 1, y: y - 1, w: measureText(text) + 2, h: 9 });
export const linenTagRect = ({ text, x, y }) => ({ x: x - 2, y: y - 2, w: measureText(text) + 4, h: 11 });

/** The cross-section that opens below the shafts, from the top left of the town plan. */
export const ARCH_INSET = { x: 48, y: 75, w: 100, h: 51 };
/** How far the sheets slide up the desk once aligned, to be clear of the dialog and its name tab. */
export const TALK_RISE = 45;
const RISE_FROM = 24;
const RISE_TICKS = 30;

function frame(b, x, y, w, h, ink) {
  b(ink, x, y, w, 1);
  b(ink, x, y + h - 1, w, 1);
  b(ink, x, y + 1, 1, h - 2);
  b(ink, x + w - 1, y + 1, 1, h - 2);
}

function drawTable(ctx, b, rise) {
  b('#3d2527', 0, 0, 384, 216);
  for (let y = 2; y < 201; y += 25) {
    b(y % 2 ? '#704535' : '#7b4d39', 3, y, 378, 24);
    b('#976045', 3, y, 378, 1);
    for (let i = 0; i < 15; i++) {
      const x = 7 + Math.floor(hash(y, i) * 320);
      const yy = y + 3 + Math.floor(hash(i, y) * 18);
      b(i % 4 ? '#86553e' : '#684032', x, yy, 7 + Math.floor(hash(x, yy) * 41), 1);
    }
  }
  const top = 34 - rise;
  b('#583528', 53, top + 3, 278, 139);
  b('#916049', 54, top, 276, 138);
  frame(b, 55, top + 1, 274, 136, '#ae7c54');
  brassFrame(ctx, { x: 3, y: 3, w: 378, h: 197 }, ['ne']); // mute has that corner
}

function drawPlan(ctx, b) {
  const C = MAP_COLORS.normal;
  b('#402a25', 2, 3, 192, 112);
  b(C.sea, 0, 0, 192, 112);
  for (let y = 4; y < 108; y++) {
    const west = 8 + Math.max(0, 9 - (y >> 1));
    const shore = 90 + Math.floor(hash(y >> 1, 71) * 3);
    if (y <= shore) {
      b(UI.paperInk, west - 1, y, 186 - west, 1);
      b(y === shore ? '#b99b72' : C.land, west, y, 184 - west, 1);
    }
    if (y % 5 === 1) {
      for (let x = y < shore ? 5 : 7 + y % 7; x < 186; x += 13) {
        if (x < west - 2 || y > shore) b(C.deep, x, y, 3, 1);
        if (x >= west + 3 && y < shore - 4) b(C.hatch, x, y, 2, 1);
      }
    }
  }
  const districts = [
    [15, 15, 48, 24, '#d3dfa8'], [71, 15, 52, 16, '#f3cfa6'], [135, 15, 47, 23, '#e2d2e4'],
    [17, 47, 40, 29, '#f0d68e'], [66, 42, 56, 27, '#f7dfae'], [132, 62, 49, 26, '#cfe4d8'],
  ];
  for (const [x, y, w, h, color] of districts) {
    b('#a58056', x, y, w, h);
    b(color, x + 1, y + 1, w - 2, h - 2);
    b(C.window, x + 2, y + 1, w - 4, 1);
  }
  for (const [x, y] of [[64, 23], [126, 23], [71, 34], [117, 35], [62, 72], [81, 73], [108, 73], [139, 45], [148, 48], [164, 43], [175, 51], [32, 80], [41, 81]]) {
    b(C.roof, x, y, 6, 3);
    b(C.window, x, y + 3, 6, 4);
    b(UI.paperDim, x + 2, y + 4, 2, 3);
  }
  b('#956948', 99, 89, 27, 3);
  b('#956948', 110, 92, 9, 12);
  for (let y = 92; y <= 103; y += 2) b('#d0ad75', 111, y, 7, 1);
  frame(b, 0, 0, 192, 112, UI.paperInk);
  frame(b, 1, 1, 190, 110, '#c5955c');

  for (const label of TOWN_LABELS) {
    const r = townLabelRect(label);
    b('rgba(253,244,220,0.85)', r.x, r.y, r.w, r.h);
    drawText(ctx, label.text, label.x, label.y, TOWN_INK);
  }
  for (const [x, y] of LANDMARKS) {
    disc(ctx, x, y, 4, 4, '#735040');
    disc(ctx, x, y, 3, 3, '#f6d183');
    b('#633f36', x, y, 1, 1);
  }
}

// Each conduit runs between measured registration marks on the drawing.
function conduit(b, points, lit) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const x = Math.min(x0, x1);
    const y = Math.min(y0, y1);
    const w = Math.abs(x0 - x1);
    const h = Math.abs(y0 - y1);
    b(INK, x - 1, y - 1, w + 3, h + 3);
    b(lit ? CYAN : '#73b6c1', x, y, w + 1, h + 1);
  }
}

function drawLinen(ctx, b, { dx, dy, flipped, alignedTicks }, tick) {
  const { x, y, w, h } = TOWN_PLAN;
  const m = LINEN_MARGIN;
  const lit = alignedTicks !== null;
  ctx.save();
  ctx.translate(x + dx, y + dy);
  b('rgba(48,34,29,0.32)', -m + 2, -m + 3, w + 2 * m, h + 2 * m);
  b('rgba(253,243,210,0.42)', -m, -m, w + 2 * m, h + 2 * m);
  for (let row = 0; row < h + m - 1; row += 4) {
    for (let col = -1 + row % 3; col < w; col += 6) b('rgba(83,105,111,0.14)', col, row, 2, 1);
  }
  frame(b, -m, -m, w + 2 * m, h + 2 * m, '#a0c6bc');
  if (!flipped) {
    // Pixel centers reflect around x=96, including the shapes of the glyphs.
    ctx.translate(w + 1, 0);
    ctx.scale(-1, 1);
  }

  conduit(b, [[30, 22], [30, 55], [85, 55], [85, 62], [98, 62]], lit);
  conduit(b, [[174, 20], [174, 43], [110, 43], [110, 62], [98, 62]], lit);
  conduit(b, [[158, 79], [158, 66], [98, 66]], lit);
  conduit(b, [[90, 9], [90, 50], [98, 50], [98, 58]], lit);
  if (lit) conduit(b, [[98, 62], [98, ARCH_INSET.y]], lit);
  disc(ctx, 98, 62, 8, 6, INK);
  disc(ctx, 98, 62, 6, 4, lit ? CYAN_LIGHT : '#89bbc0');
  b(INK, 96, 61, 5, 3);

  for (const [px, py] of LANDMARKS) {
    // A pulse, not a blink: this is looked at for as long as anyone likes.
    if (lit && tick % 40 < 14) disc(ctx, px, py, 9, 9, 'rgba(77,247,255,0.45)');
    disc(ctx, px, py, 7, 7, lit ? CYAN_LIGHT : INK);
    disc(ctx, px, py, 5, 5, lit ? CYAN_DARK : '#b8d7ce');
    disc(ctx, px, py, 2, 2, lit ? '#eaffff' : INK);
  }
  for (const tag of LINEN_TAGS) {
    const r = linenTagRect(tag);
    b(INK, r.x, r.y, r.w, r.h);
    frame(b, r.x, r.y, r.w, r.h, lit ? CYAN : '#3f7391');
    drawText(ctx, tag.text, tag.x, tag.y, '#eefaf2');
  }
  ctx.restore();
}

/** Calavero in section: the town on its crust of rock, and the machine hung in the hollow beneath. */
function drawArch(ctx, b, tick) {
  const { x, y, w, h } = ARCH_INSET;
  ctx.save();
  ctx.translate(TOWN_PLAN.x + x, TOWN_PLAN.y + y);
  b('rgba(48,34,29,0.4)', 2, 3, w, h);
  b('#0d2c47', 0, 0, w, h);
  const mid = w >> 1;
  // Rock from the street down, with the hollow cut out of it a row at a time.
  const street = 21;
  const floor = 41;
  b('#5c87a0', 5, street, w - 10, floor - street);
  for (let row = street + 4; row < floor; row++) {
    const half = Math.round(36 * Math.sqrt(1 - ((floor - row) / (floor - street - 3)) ** 2));
    b('#8fc3d0', mid - half - 1, row, half * 2 + 2, 1);
    b('#071a2d', mid - half, row, half * 2, 1);
  }
  b('#c5e6e4', 5, street, w - 10, 1);
  for (let i = 0; i < 16; i++) b('#3d6780', 7 + Math.floor(hash(i, 3) * 84), street + 2 + (i % 2), 3, 1);
  // Roofs, the bell tower, and the No. 4 terrace at the top of them.
  for (const [hx, hw, hh] of [[9, 7, 4], [18, 6, 6], [27, 8, 4], [39, 6, 5], [57, 7, 4], [67, 5, 9], [75, 8, 5], [86, 6, 4]]) {
    b('#c5e6e4', hx, street - hh, hw, hh);
    b('#0d2c47', hx + 1 + (hw >> 2), street - hh + 2, 2, 2);
  }
  // The tide, let in under the arch.
  b('#1d7a91', 1, floor, w - 2, h - floor - 1);
  for (let i = 0; i < 12; i++) b(CYAN, 3 + ((i * 8 + Math.floor(tick / 12)) % (w - 9)), floor + (i % 2), 4, 1);
  // Three shafts down, the machine, and three pillars under it.
  for (const at of [mid - 12, mid, mid + 12]) {
    b(CYAN, at, street, 1, 9);
    b(CYAN_LIGHT, at, street + Math.floor(tick / 5) % 9, 1, 2);
    b('#e8c568', at - 1, street + 14, 3, floor - street - 14);
  }
  b('#e8c568', mid - 16, street + 9, 33, 6);
  b('#7a5828', mid - 16, street + 14, 33, 1);
  disc(ctx, mid + 1, street + 12, 5, 5, '#fff3d6');
  disc(ctx, mid + 1, street + 12, 3, 3, CYAN_DEEP);
  frame(b, 0, 0, w, h, CYAN);
  centredText(ctx, 'HOLLOW SEA-ARCH', mid, 3, CYAN_LIGHT);
  ctx.restore();
}

function drawFold(b, stage) {
  const { x, y, w } = linenCorner(stage.data);
  const lift = cornerLifted(stage.data);
  const edge = x + w - 1;
  const size = lift ? 19 : 12;
  const rise = lift ? 5 + Number(stage.tick % 32 < 16) : 0;
  for (let i = 0; i < size; i++) {
    b('#577474', edge - size + i + 1, y + i + 1, size - i, 1);
    b(lift ? '#fcdfa3' : '#e1d4ac', edge - size + i + 1, y + i - rise, size - i, 1);
    b(lift ? '#fff4ce' : '#f8e9bc', edge - size + i + 1, y + i - rise, 2, 1);
  }
  if (lift) {
    b('#ffdc88', edge + 3, y - 5, 4, 1);
    b('#ffdc88', edge + 8, y - 9, 1, 3);
    b('#ffdc88', edge + 10, y - 4, 2, 1);
  }
}

/** The hint strip, for whichever hand is on the controls. */
export function hintFor({ alignedTicks, review }, isPointer = false) {
  if (alignedTicks === null) {
    return isPointer ? 'Tap an arrow: slide   Tap the corner: flip' : 'Arrows / tabs: slide   Z / corner: flip   Esc: step back';
  }
  const press = isPointer ? 'Tap' : 'Z / tap';
  return review ? `The two sheets, aligned.   ${press}: step back` : `Aligned.   ${press}: go on`;
}

/** The whole close-up. `talking` is for the lines Cheryl has about it, when nothing can be pressed. */
export function drawTwoSheets(ctx, stage, { talking = false, isPointer = false } = {}) {
  const { data, tick } = stage;
  const b = brush(ctx);
  const lit = data.alignedTicks !== null;
  const t = Math.min(1, Math.max(0, ((data.alignedTicks ?? 0) - RISE_FROM) / RISE_TICKS));
  const rise = Math.round(TALK_RISE * t * t * (3 - 2 * t));
  drawTable(ctx, b, rise);
  ctx.save();
  ctx.translate(0, -rise);
  ctx.save();
  ctx.translate(TOWN_PLAN.x, TOWN_PLAN.y);
  drawPlan(ctx, b);
  ctx.restore();
  drawLinen(ctx, b, data, tick);
  if (lit) drawArch(ctx, b, tick);
  else drawFold(b, stage);
  ctx.restore();
  if (talking) return;

  if (!lit) {
    drawText(ctx, 'TWO SHEETS', 18, 13, UI.paperLight);
    drawText(ctx, 'OF LINEN', 18, 23, UI.paperLight);
    for (const tab of TWO_SHEETS_TABS) {
      brassKey(ctx, tab);
      const x = tab.x + (tab.w >> 1);
      const y = tab.y + (tab.h >> 1) - 1;
      for (let i = 0; i < 7; i++) {
        const forward = 4 - i;
        if (tab.dx) b(UI.outline, x + forward * tab.dx, y - i, 1, 2 * i + 1);
        else b(UI.outline, x - i, y + forward * tab.dy, 2 * i + 1, 1);
      }
    }
  }
  if (!lit || data.review) drawStepBack(ctx);
  drawHints(ctx, hintFor(data, isPointer));
}

/** The aligned sheets held still, above whatever is being said about them. */
export const drawRestingSheets = (ctx, tick) => drawTwoSheets(ctx, { data: alignedSheets(), tick }, { talking: true });
