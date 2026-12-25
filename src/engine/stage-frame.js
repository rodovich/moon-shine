// What every Meridian instrument close-up has in the same place, in screen pixels: the way out, and the
// strip of hints along the bottom. src/gfx/instrument.js draws both. A leaf module, so anything may import it.
export const STEP_BACK = Object.freeze({ x: 14, y: 174, w: 84, h: 24 });
export const HINT_BAR = Object.freeze({ x: 0, y: 202, w: 384, h: 14 });
