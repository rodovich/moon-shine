// The brass that the Meridian instrument close-ups share: frame, plates, hint strip and Step back.
import { HINT_BAR, STEP_BACK } from '../engine/stage-frame.js';
import { drawText, measureText } from './font.js';
import { RAMPS, UI } from './palette.js';
import { brush, disc } from './tiles.js';

export const [BRASS_DARK, BRASS_MID, BRASS, BRASS_LIGHT] = RAMPS.brass;
const ENGRAVED = '#241719';

export const centredText = (ctx, text, cx, y, color) => drawText(ctx, text, cx - (measureText(text) >> 1), y, color);

/** A brass line round a panel, with a screw in each corner except those named in `bare` ('ne', ...). */
export function brassFrame(ctx, { x, y, w, h }, bare = []) {
  const b = brush(ctx);
  b(BRASS_MID, x, y, w, 1);
  b(BRASS_MID, x, y + h - 1, w, 1);
  b(BRASS_MID, x, y, 1, h);
  b(BRASS_MID, x + w - 1, y, 1, h);
  for (const [corner, sx, sy] of [['nw', x + 6, y + 6], ['ne', x + w - 7, y + 6], ['sw', x + 6, y + h - 7], ['se', x + w - 7, y + h - 7]]) {
    if (bare.includes(corner)) continue;
    disc(ctx, sx, sy, 3, 3, UI.outline);
    disc(ctx, sx, sy, 2, 2, BRASS);
  }
}

/** A dark engraved plate in a brass surround, for anything that is read. */
export function brassPlate(ctx, { x, y, w, h }) {
  const b = brush(ctx);
  b(UI.outline, x - 1, y - 1, w + 2, h + 2);
  b(BRASS, x, y, w, h);
  b(BRASS_LIGHT, x, y, w, 1);
  b(ENGRAVED, x + 2, y + 2, w - 4, h - 4);
}

/** A raised brass key, for anything that is pressed. */
export function brassKey(ctx, { x, y, w, h }) {
  const b = brush(ctx);
  b(UI.outline, x - 1, y - 1, w + 2, h + 3);
  b(BRASS_DARK, x, y, w, h);
  b(BRASS, x, y, w, h - 2);
  b(BRASS_LIGHT, x, y, w, 1);
  b(BRASS_LIGHT, x, y, 1, h - 2);
}

export function drawStepBack(ctx) {
  brassKey(ctx, STEP_BACK);
  centredText(ctx, 'Step back', STEP_BACK.x + (STEP_BACK.w >> 1), STEP_BACK.y + 7, UI.outline);
}

export function drawHints(ctx, text) {
  const { x, y, w, h } = HINT_BAR;
  const b = brush(ctx);
  b(ENGRAVED, x, y, w, h);
  b(BRASS_MID, x, y, w, 1);
  centredText(ctx, text, x + (w >> 1), y + 4, UI.paperLight);
}
