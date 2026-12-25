// "The Live Core", drawn: the pendulum in its window, the three rings that steer it, and the King Tide.
// Amber means off its mark and cyan means on it, and every ring says so by its shape as well.
import {
  BANDS, CORE_RINGS, DIAL, RING_TABS, SURGE_TICKS, TURN_LEFT, TURN_RIGHT, canTurn, ringErrors,
} from '../engine/live-core.js';
import { drawText, measureText } from './font.js';
import {
  BRASS, BRASS_DARK, BRASS_LIGHT, BRASS_MID, brassFrame, brassKey, brassPlate, centredText, drawHints, drawStepBack,
} from './instrument.js';
import { RAMPS, UI } from './palette.js';
import { VIEW_H, VIEW_W } from './surface.js';
import { brush, disc, dither, hash } from './tiles.js';

const [CYAN_DEEP, CYAN_DARK, CYAN, CYAN_LIGHT] = RAMPS.lunar;
const [RED_DARK, RED, AMBER, AMBER_LIGHT] = RAMPS.vermilion;
const CHANNEL = '#1a1119';
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const MOON_AT = -48 * DEG; // where the lunar crosshair is cut in the outer ring
const STOP_ANGLE = 26 * DEG; // from one stop to the next, on the outer ring and in the spirit level
const GAUGE = { x: 306, y: 38, w: 22, h: 116 };
export const RED_ZONE = 0.86;
export const CAPTION = { x: 150, y: 170, w: 180, h: 24 }; // between the two wheels

/** The one line under the dial. */
export function captionFor({ at, selected, nudge, surge, calm }) {
  const { label, stops } = CORE_RINGS[selected];
  if (calm !== null) return 'The pendulum runs true.';
  if (surge !== null) return 'Sea-gates shudder -- they hold!';
  if (nudge > 0) return `${label} is still off its line.`;
  return `${label}: ${stops[at[selected]]}`;
}

const polar = (angle, r) => [DIAL.x + Math.cos(angle) * r, DIAL.y + Math.sin(angle) * r];

/** Every pixel of a band of the dial, one at a time: only for plates, which are painted once. */
function paintBand(ctx, inner, outer, color) {
  const b = brush(ctx);
  for (let y = -outer; y < outer; y++) {
    for (let x = -outer; x < outer; x++) {
      const r = Math.hypot(x + 0.5, y + 0.5);
      if (r < inner || r >= outer) continue;
      const c = typeof color === 'string' ? color : color(x, y, r);
      if (c) b(c, DIAL.x + x, DIAL.y + y);
    }
  }
}

// --- The parts that never move --------------------------------------------------------------

function paintBrass(ctx) {
  const b = brush(ctx);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = 2.4 - y / 95 - Math.abs(x - DIAL.x) / 190 + (dither(x, y >> 1) - 0.5) * 0.5;
      b(['#1d1418', '#2a1c1a', '#38261d'][Math.max(0, Math.min(2, Math.floor(v)))], x, y);
    }
  }
  brassFrame(ctx, { x: 3, y: 3, w: 378, h: 197 }, ['ne', 'sw', 'se']); // mute, Step back and a wheel have those corners

  // A solid brass casting, turned to a shine, with three channels cut in it.
  paintBand(ctx, 0, 79, UI.outline);
  paintBand(ctx, 31, 78, (x, y, r) => {
    const light = Math.cos(Math.atan2(y, x) + 2.3);
    if (r > 76.8) return light > 0.4 ? BRASS_LIGHT : BRASS_MID;
    return light > 0.75 ? BRASS_LIGHT : light > -0.1 ? BRASS : BRASS_MID;
  });
  for (const [inner, outer] of BANDS) {
    paintBand(ctx, inner, outer, UI.outline);
    paintBand(ctx, inner + 1, outer - 1, (x, y) => (dither(x, y) > 0.8 ? '#241823' : CHANNEL));
  }

  // The outer ring's crosshair, at the Moon, and a mark for every stop.
  const [, [, waveOut], [bubbleIn, bubbleOut]] = BANDS;
  CORE_RINGS[0].stops.forEach((_, i) => {
    const angle = MOON_AT + (i - CORE_RINGS[0].target) * STOP_ANGLE;
    for (const r of [64, 65, 73, 74]) b(BRASS_MID, ...polar(angle, r));
  });
  for (let i = 0; i < 4; i++) {
    const [x, y] = polar(45 * DEG + i * 90 * DEG, waveOut);
    b(BRASS_DARK, x - 1, y - 1, 2, 2);
  }
  // The spirit level: glass over the top half, and two lines for the bubble to sit between.
  paintBand(ctx, bubbleIn + 2, bubbleOut - 2, (x, y, r) => {
    if (y > 0) return null;
    return r > bubbleOut - 4 ? '#4f5f5a' : '#2f3f40';
  });
  for (const side of [-1, 1]) {
    for (let r = bubbleIn + 1; r < bubbleOut - 1; r++) b(BRASS_LIGHT, ...polar(-Math.PI / 2 + side * 9.5 * DEG, r));
  }

  // Under the pendulum, the brass map of the Moon.
  paintBand(ctx, 0, 32, UI.outline);
  paintBand(ctx, 0, 31, (x, y, r) => {
    if (Math.abs(r - 18) < 0.5 || (x === 0 && r > 4) || (y === 0 && r > 4)) return '#26415a';
    const sea = Math.hypot(x + 9, y + 6) < 8 || Math.hypot(x - 8, y - 9) < 7 || Math.hypot(x - 10, y + 12) < 4;
    return dither(x, y) > (sea ? 0.35 : 0.8) ? '#0d1c30' : '#122640';
  });

  // The King Tide's tube.
  centredText(ctx, 'KING', GAUGE.x + (GAUGE.w >> 1), 13, BRASS_LIGHT);
  centredText(ctx, 'TIDE', GAUGE.x + (GAUGE.w >> 1), 23, BRASS_LIGHT);
  brassPlate(ctx, { x: GAUGE.x - 2, y: GAUGE.y - 2, w: GAUGE.w + 4, h: GAUGE.h + 4 });
  for (let i = 0; i <= 10; i++) {
    const y = GAUGE.y + Math.round((GAUGE.h - 1) * (1 - i / 10));
    b(i > 8 ? RED : BRASS, GAUGE.x + GAUGE.w + 4, y, i % 5 ? 4 : 8, 1);
  }
  b(RED, GAUGE.x + GAUGE.w + 4, GAUGE.y, 3, Math.round(GAUGE.h * (1 - RED_ZONE)));

  for (const rect of [TURN_LEFT, TURN_RIGHT]) {
    brassKey(ctx, rect);
    const [x, y] = [rect.x + (rect.w >> 1), rect.y + (rect.h >> 1) - 1];
    disc(ctx, x, y, 13, 13, BRASS_DARK);
    for (let i = 0; i < 14; i++) b(BRASS_LIGHT, x - 1 + Math.cos((i / 14) * TAU) * 12, y - 1 + Math.sin((i / 14) * TAU) * 12, 2, 2);
    disc(ctx, x, y, 10, 10, BRASS_MID);
  }
  brassPlate(ctx, CAPTION);
}

// --- What moves -------------------------------------------------------------------------------

/** The sunbeam: a needle that hunts round the ring for the Moon's crosshair. */
function drawSunbeam(ctx, error, locked, tick) {
  const b = brush(ctx);
  const [inner, outer] = BANDS[0];
  const middle = (inner + outer) / 2;
  const angle = MOON_AT + error * STOP_ANGLE + (locked ? 0 : Math.sin(tick / 7) * 0.02);
  if (locked) {
    // Light goes all the way round once it has somewhere to go.
    for (let i = 0; i < 72; i++) {
      const lit = (i + Math.floor(tick / 3)) % 12;
      b(lit < 3 ? CYAN_LIGHT : lit < 6 ? CYAN : CYAN_DARK, ...polar((i / 72) * TAU, middle), 2, 2);
    }
  } else {
    // Its glow lies on the side that it has still to cross.
    const steps = Math.round(Math.abs(error) * 9);
    for (let i = 1; i < steps; i++) {
      const [x, y] = polar(angle + ((MOON_AT - angle) * i) / steps, middle);
      b(i % 3 === Math.floor(tick / 5) % 3 ? AMBER_LIGHT : RED, x, y, 2, 2);
    }
  }
  const [mx, my] = polar(MOON_AT, middle).map(Math.round);
  const mark = locked ? CYAN_LIGHT : '#9fc6d8';
  disc(ctx, mx, my, 6, 6, UI.outline);
  disc(ctx, mx, my, 5, 5, mark);
  disc(ctx, mx, my, 4, 4, locked ? CYAN_DEEP : CHANNEL);
  b(mark, mx - 7, my, 14, 1);
  b(mark, mx, my - 7, 1, 14);

  const [sx, sy] = polar(angle, middle).map(Math.round);
  if (locked) {
    for (let r = inner - 1; r <= outer + 3; r++) b('#ffffff', ...polar(angle, r));
    disc(ctx, sx, sy, 2, 2, '#ffffff');
    return;
  }
  for (let i = 0; i < 8; i++) {
    const ray = (i / 8) * TAU + tick / 40;
    for (const r of [6, 7]) b(AMBER, sx + Math.cos(ray) * r, sy + Math.sin(ray) * r);
  }
  disc(ctx, sx, sy, 5, 5, UI.outline);
  disc(ctx, sx, sy, 4, 4, AMBER);
  disc(ctx, sx, sy, 3, 3, AMBER_LIGHT);
  for (let r = outer - 1; r <= outer + 4; r++) b(AMBER_LIGHT, ...polar(angle, r), 2, 2);
}

/** Three waves round one ring: at odds with each other, or one standing wave. */
function drawChord(ctx, error, locked, tick) {
  const b = brush(ctx);
  const middle = (BANDS[1][0] + BANDS[1][1]) / 2;
  const off = Math.abs(error);
  const colors = locked ? [CYAN_DARK, CYAN, CYAN_LIGHT] : [RED, AMBER, AMBER_LIGHT];
  const samples = 330;
  colors.forEach((color, voice) => {
    for (let i = 0; i < samples; i++) {
      const at = (i / samples) * TAU;
      let r;
      if (locked) {
        r = Math.sin(at * 12) * (3.2 + Math.sin(tick / 16) * 1.2) + (voice - 1);
      } else {
        const beat = Math.sin(tick / (6 + voice * 2) + voice * 2 * off);
        r = Math.sin(at * (5 + voice * 2) + (tick / 11) * (voice - 1.4) + voice * off) * (3 + beat * 1.4)
          + (hash(i >> 4, tick >> 2, voice) - 0.5) * off * 0.7;
      }
      b(color, ...polar(at, middle + Math.max(-4.5, Math.min(4.5, r))));
    }
  });
}

/** The spirit level: a bubble that sits at the crown only when the arch is carrying its load evenly. */
function drawLevel(ctx, error, locked, tick) {
  const b = brush(ctx);
  const middle = (BANDS[2][0] + BANDS[2][1]) / 2;
  const tilt = error * STOP_ANGLE * 1.05;
  const angle = -Math.PI / 2 + tilt + (locked ? 0 : Math.sin(tick / 11) * 0.05);
  // Its counterweight hangs opposite, and shows the same tilt the other way up.
  for (let i = -16; i <= 16; i++) {
    const [x, y] = polar(Math.PI / 2 + tilt + i * 2.4 * DEG, middle);
    b(locked ? CYAN_DARK : RED, x - 1, y - 1, 3, 3);
    if (i % 4 === 0) b(locked ? CYAN_LIGHT : AMBER_LIGHT, x, y);
  }
  const [x, y] = polar(angle, middle).map(Math.round);
  disc(ctx, x, y, 5, 5, UI.outline);
  disc(ctx, x, y, 4, 4, locked ? CYAN : AMBER);
  disc(ctx, x, y, 3, 3, locked ? CYAN_LIGHT : AMBER_LIGHT);
  b('#ffffff', x - 2, y - 2, 2, 1);
}

/** Where the bob is, from the middle of its window. `wobble` runs from 0, a clean orbit, to 1. */
export function bobAt(tick, wobble) {
  const orbit = 18 * (1 - wobble * 0.35);
  const x = Math.cos(tick / 26) * orbit + wobble * (Math.sin(tick / 5.3) * 8 + Math.sin(tick / 3.1) * 4);
  const y = Math.sin(tick / 26) * orbit * (1 - wobble * 0.5) + wobble * (Math.cos(tick / 6.7) * 9 + Math.sin(tick / 2.7) * 3);
  const reach = Math.hypot(x, y);
  const k = reach > 21 ? 21 / reach : 1;
  return [Math.round(x * k), Math.round(y * k)];
}

function drawPendulum(ctx, wobble, calm, tick) {
  const b = brush(ctx, DIAL.x, DIAL.y);
  for (let i = 27; i > 0; i -= 0.5) {
    const [x, y] = bobAt(tick - i * 3, wobble);
    const color = wobble === 0 ? (i > 16 ? CYAN_DARK : i > 7 ? CYAN : CYAN_LIGHT) : i > 16 ? RED_DARK : i > 7 ? RED : AMBER;
    b(color, x, y, i > 16 ? 1 : 2, i > 16 ? 1 : 2);
  }
  const [x, y] = bobAt(tick, wobble);
  const [cx, cy] = [DIAL.x + x, DIAL.y + y];
  if (calm !== null) {
    // One ring of light runs out across the map as it finds its line.
    const r = Math.min(29, calm);
    if (calm < 45) for (let i = 0; i < 60; i++) b(CYAN_LIGHT, Math.cos((i / 60) * TAU) * r, Math.sin((i / 60) * TAU) * r);
    disc(ctx, cx, cy, 11, 11, 'rgba(196,251,255,0.28)');
  }
  const steady = wobble === 0;
  disc(ctx, cx + 1, cy + 2, 9, 9, 'rgba(4,8,18,0.6)');
  disc(ctx, cx, cy, 9, 9, UI.outline);
  disc(ctx, cx, cy, 8, 8, steady ? '#5a86a0' : BRASS_MID);
  disc(ctx, cx - 1, cy - 1, 6, 6, steady ? '#b8dcec' : BRASS);
  disc(ctx, cx - 2, cy - 2, 3, 3, steady ? '#ffffff' : BRASS_LIGHT);
}

function drawTide(ctx, tide, surge, tick) {
  const { x, y, w, h } = GAUGE;
  const b = brush(ctx);
  const level = Math.max(0, Math.min(1, tide / 100 + (surge !== null ? Math.sin(tick * 0.9) * 0.03 : 0)));
  const top = y + Math.round(h * (1 - level));
  const isRed = level >= RED_ZONE;
  const [deep, water, crest] = isRed ? [RED_DARK, RED, AMBER_LIGHT] : level > 0.6 ? ['#8a4a26', AMBER, AMBER_LIGHT] : ['#183d56', '#286f82', '#9bd9d2'];
  b(deep, x, top, w, y + h - top);
  for (let i = 0; i < 9; i++) {
    const row = top + 5 + ((i * 13 + 200 - Math.floor(tick / (surge !== null ? 1 : 4))) % 200) * (h / 200);
    if (row < y + h - 1) b(water, x + 2 + ((i * 7) % (w - 9)), row, 6, 1);
  }
  for (let i = 0; i < w; i++) {
    const wave = Math.round(Math.sin(tick / (surge !== null ? 2 : 9) + i / 2.5) * (surge !== null ? 2 : 1));
    b(crest, x + i, Math.max(y, top + wave), 1, 2);
  }
  // The red stop.
  b(RED, x, y + Math.round(h * (1 - RED_ZONE)), w, 1);
  if (isRed && tick % 12 < 7) for (const side of [x - 1, x + w]) b(RED, side, y, 1, h);
}

function drawTabs(ctx, { at, locked, selected, calm }, tick) {
  const b = brush(ctx);
  CORE_RINGS.forEach(({ label, stops }, i) => {
    const { x, y, w, h } = RING_TABS[i];
    const isPicked = calm === null && i === selected;
    if (isPicked) b(UI.cursor, x - 2, y - 2, w + 4, h + 4);
    brassPlate(ctx, RING_TABS[i]);
    if (locked[i]) b(CYAN_DEEP, x + 2, y + 2, w - 4, h - 4);
    disc(ctx, x + 11, y + 13, 5, 5, UI.outline);
    disc(ctx, x + 11, y + 13, 4, 4, locked[i] ? CYAN_LIGHT : Math.floor(tick / 18) % 2 ? AMBER : RED);
    drawText(ctx, label, x + 20, y + 10, locked[i] ? CYAN_LIGHT : BRASS_LIGHT);
    drawText(ctx, stops[at[i]], x + 20, y + 26, locked[i] ? '#ffffff' : UI.text);
  });
}

/** The arrows on the turning wheels. One that has nowhere left to go is dark, like the wheels of the Beacon's Eye. */
function drawTurnArrows(ctx, data) {
  const b = brush(ctx);
  for (const [rect, dir] of [[TURN_LEFT, -1], [TURN_RIGHT, 1]]) {
    const [x, y] = [rect.x + (rect.w >> 1), rect.y + (rect.h >> 1) - 1];
    const enabled = canTurn(data, dir);
    if (!enabled) disc(ctx, x, y, 10, 10, '#4a3326');
    for (let i = 0; i < 8; i++) b(enabled ? UI.cursor : '#6b4a35', x + dir * (5 - i) - (dir < 0 ? 0 : 1), y - i, 1, i * 2 + 1);
  }
}

/** The hint strip, for whichever hand is on the controls. */
export function hintFor({ calm, review }, isPointer = false) {
  if (calm === null) {
    return isPointer ? 'Tap a ring: pick   Tap an arrow: turn' : 'Up / Down: ring   Left / Right: turn   Z: check   Esc: step back';
  }
  return `Three rings, one orbit.   ${isPointer ? 'Tap' : 'Z / tap'}: ${review ? 'step back' : 'go on'}`;
}

/** The whole close-up. `plate` keeps the still parts. `isPointer` is for someone playing by touch or mouse. */
export function drawLiveCore(ctx, data, tick, plate, isPointer = false) {
  const { locked, selected, surge, calm, tide } = data;
  const brass = plate('live_core:brass', VIEW_W, VIEW_H, paintBrass);
  const lit = (i) => plate(`live_core:lit${i}`, VIEW_W, VIEW_H, (to) => paintBand(to, BANDS[i][0] + 1, BANDS[i][1] - 1, 'rgba(29,122,145,0.5)'));
  const picked = (i) => plate(`live_core:picked${i}`, VIEW_W, VIEW_H, (to) => {
    const [inner, outer] = BANDS[i];
    paintBand(to, outer - 0.5, outer + 0.8, UI.cursor);
    paintBand(to, inner - 0.8, inner + 0.5, UI.cursor);
  });
  const errors = ringErrors(data);
  const wobble = Math.min(1, errors.reduce((sum, error) => sum + Math.min(1.5, Math.abs(error)), 0) / 4);
  const left = surge === null ? 0 : 1 - surge / SURGE_TICKS;
  const shake = [Math.sin(tick * 2.1), Math.cos(tick * 2.7)].map((s) => Math.round(s * 4 * left));

  ctx.drawImage(brass, 0, 0); // and again, shaken, so that no edge ever shows the room behind
  ctx.save();
  ctx.translate(...shake);
  ctx.drawImage(brass, 0, 0);
  if (calm === null) ctx.drawImage(picked(selected), 0, 0);
  locked.forEach((isLocked, i) => { if (isLocked) ctx.drawImage(lit(i), 0, 0); });
  drawSunbeam(ctx, errors[0], locked[0], tick);
  drawChord(ctx, errors[1], locked[1], tick);
  drawLevel(ctx, errors[2], locked[2], tick);
  // The gates shake it off even a clean line, for as long as they are heard.
  drawPendulum(ctx, Math.max(wobble, left * 0.6), calm, tick);
  drawTide(ctx, tide, surge, tick);
  drawTabs(ctx, data, tick);
  drawTurnArrows(ctx, data);
  const color = calm !== null ? CYAN_LIGHT : surge !== null || data.nudge > 0 ? AMBER_LIGHT : locked[selected] ? CYAN_LIGHT : UI.text;
  const text = captionFor(data);
  drawText(ctx, text, CAPTION.x + ((CAPTION.w - measureText(text)) >> 1), CAPTION.y + 9, color);
  ctx.restore();

  if (calm === null || data.review) drawStepBack(ctx);
  drawHints(ctx, hintFor(data, isPointer));
}
