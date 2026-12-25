// "Two Sheets of Linen": Dr. Vane's town plan, and the tracing of what is under it, drawn from below.
// Flipped over and slid home, the tracing shows its shafts running down into the hollow arch.
// The geometry here is shared by the stage, its painter, and whoever taps on it.
import { STEP_BACK } from './stage-frame.js';

export const ALIGNED_FLAG = 'calavero.blueprint_aligned';
export const TOWN_PLAN = { x: 96, y: 49, w: 192, h: 112 };
export const LINEN_MARGIN = 4;
export const SLIDE = 12; // pixels per slide
export const REACH = { x: 36, y: 12 }; // the farthest the linen goes from home
export const TWO_SHEETS_TABS = [
  { x: 178, y: 11, w: 28, h: 26, dx: 0, dy: -1 },
  { x: 178, y: 174, w: 28, h: 26, dx: 0, dy: 1 },
  { x: 22, y: 92, w: 28, h: 28, dx: -1, dy: 0 },
  { x: 334, y: 92, w: 28, h: 28, dx: 1, dy: 0 },
];
/** Once aligned: ticks before a press counts, ticks before it goes on by itself. */
export const ALIGN_GUARD = 20;
export const ALIGN_HOLD = 110;
const LONG_SETTLED = 1000;

export function linenCorner({ dx, dy }) {
  return { x: TOWN_PLAN.x + TOWN_PLAN.w + LINEN_MARGIN + dx - 24, y: TOWN_PLAN.y - LINEN_MARGIN + dy, w: 24, h: 24 };
}

export const cornerLifted = ({ flipped, slides }) => !flipped && slides >= 8;

const inside = (click, { x, y, w, h }) =>
  Boolean(click) && click.x >= x && click.x < x + w && click.y >= y && click.y < y + h;

const slide = (offset, dir, limit) => Math.max(-limit, Math.min(limit, offset + dir * SLIDE));

/** The sheets as they lie once solved: for looking at again, and behind what Cheryl says about them. */
export const alignedSheets = () => ({
  dx: 0, dy: 0, flipped: true, slides: 0, alignedTicks: LONG_SETTLED, review: true,
});

export const twoSheets = {
  // Leaving after the sheets have locked still counts as having solved them.
  handlesCancel: true,

  init: (state) => (state.flags[ALIGNED_FLAG]
    ? alignedSheets()
    : { dx: 24, dy: 12, flipped: false, slides: 0, alignedTicks: null, review: false }),

  step(data, { nav, interact, cancel, click }, { sfx }) {
    if (data.alignedTicks !== null) {
      data.alignedTicks++;
      const settled = data.review || data.alignedTicks > ALIGN_GUARD;
      const timedOut = !data.review && data.alignedTicks >= ALIGN_HOLD;
      return cancel || timedOut || (settled && (interact || click)) ? { outcome: 'done' } : null;
    }
    if (cancel || inside(click, STEP_BACK)) return { outcome: 'back' };

    if (interact || inside(click, linenCorner(data))) {
      data.flipped = !data.flipped;
      data.slides = 0;
      sfx(data.flipped ? 'ui_open' : 'ui_close');
    } else {
      const tab = TWO_SHEETS_TABS.find((rect) => inside(click, rect));
      const dx = slide(data.dx, tab ? tab.dx : nav.x, REACH.x);
      const dy = slide(data.dy, tab ? tab.dy : nav.y, REACH.y);
      if (dx !== data.dx || dy !== data.dy) {
        Object.assign(data, { dx, dy });
        if (!data.flipped) data.slides++;
        sfx('ui_move');
      }
    }

    if (data.flipped && data.dx === 0 && data.dy === 0) {
      data.alignedTicks = 0;
      sfx('puzzle_solve');
    }
    return null;
  },
};
