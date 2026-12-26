// "The Second Glass": the balance inside Margo's garden cold-box (PZL-001). The bottle stands on one end
// of a brass arm and the BALLAST saucer rides on the other. Too much in the saucer jams the bottle under
// the guard, too little leaves it short, and only one weight holds its neck level with the notch.
// The geometry here is shared by the stage, its painter, and whoever taps on it.
import { STEP_BACK } from './stage-frame.js';

/** What is in the saucer, by item slug. Absent when it is empty or the lid is shut. */
export const SAUCER_FLAG = 'terrace.saucer';
export const DUCKED_FLAG = 'terrace.coldbox_ducked';
export const FULL_FLAG = 'terrace.cheryl_glass_full';

/** What she can weigh the bottle with, in tray order. */
export const BALLAST = ['margo_glass', 'cheryl_glass', 'pruning_shears'];

/** How far the bottle's neck stands above the notch, in pixels, for whatever is in the saucer. */
export const LEVEL = { sunk: -66, short: -14, true: 0, jammed: 16 };

export const WELL = { x: 24, y: 8, w: 112, h: 114 };
export const SAUCER = { x: 284, y: 26, w: 88, h: 98 }; // everywhere it rides, for a tap that empties it
export const TRAY = [0, 1, 2].map((i) => ({ x: 106 + i * 90, y: 142, w: 84, h: 54 }));

export const LID_TICKS = 14;
const DUCK_PAUSE = 10; // the first time, the lid is up and the bottle considers its position
const QUICK_LID = 2; // after that it is no news, and lid and bottle are done with it together in about nine ticks
const QUICK_DROP = 8;
const READY_TICKS = 10; // so that a press meant for the line before does not set anything down
const HOLD_TICKS = 12; // at rest before Cheryl passes judgment

const inside = (click, { x, y, w, h }) =>
  Boolean(click) && click.x >= x && click.x < x + w && click.y >= y && click.y < y + h;

/** Where the bottle comes to rest. A full glass is the only thing that weighs what the bottle does. */
export function restingLevel(on, isFull) {
  if (on === null) return LEVEL.sunk;
  if (on !== 'cheryl_glass') return LEVEL.jammed;
  return isFull ? LEVEL.true : LEVEL.short;
}

/**
 * Whether everything is still and a key or a tap would be acted on. The painter shows the tray, Step back and
 * the hint only then, so that nothing on show is ever dead. Escape alone works sooner.
 */
export const isReady = (data) => !data.resting && !data.closing && !data.isFirst && !data.offer && data.pause === 0 &&
  data.lid === LID_TICKS && data.age >= READY_TICKS && data.level === restingLevel(data.on, data.isFull) && (data.on === null || data.judged);

const carried = (state) => BALLAST.filter((slug) => state.inventory.includes(`terrace.${slug}`));

/** The box as it stands behind a line about it, with everything at rest. */
export function settledBox(state) {
  const on = state?.flags[SAUCER_FLAG] ?? null;
  const isFull = Boolean(state?.flags[FULL_FLAG]);
  return { on, isFull, items: state ? carried(state) : [], level: restingLevel(on, isFull), lid: LID_TICKS, cursor: -1, resting: true };
}

export const coldBox = {
  // Stepping back shuts the lid first, and the bottle comes home to it.
  handlesCancel: true,
  guardTicks: 0, // isReady does it

  /** `offer` on the stage step is an item she had in her hand when she opened the lid. */
  init(state, world, { offer = null } = {}) {
    const items = carried(state);
    const isFirst = !state.flags[DUCKED_FLAG];
    const on = isFirst ? null : state.flags[SAUCER_FLAG] ?? null;
    const isFull = Boolean(state.flags[FULL_FLAG]);
    const isOpen = on !== null;
    return {
      items, isFull, on, isFirst,
      offer: !isFirst && items.includes(offer) ? offer : null,
      // Shut, the bottle stands exactly where she wants it.
      level: isOpen ? restingLevel(on, isFull) : LEVEL.true,
      lid: isOpen ? LID_TICKS : 0,
      quick: !isFirst && !isOpen,
      pause: isFirst ? DUCK_PAUSE : 0,
      age: 0,
      cursor: Math.max(0, items.indexOf(offer ?? on)), // an index into `items`, or its length for Step back
      hold: 0, judged: isOpen, closing: false,
    };
  },

  step(data, { nav, interact, cancel, click }, { state, sfx }) {
    if (data.closing) return shut(data, sfx);
    const wasReady = isReady(data); // as it was last drawn
    data.age++;
    if (cancel && !data.isFirst) return leave(data, state, sfx);
    if (data.quick) return dropAtOnce(data, sfx);
    if (data.lid < LID_TICKS) {
      if (data.lid === 0) sfx('lever_latch');
      data.lid++;
      return null;
    }
    if (data.pause > 0) {
      data.pause--;
      return null;
    }
    if (data.offer) {
      setDown(data, data.offer, state, sfx);
      data.offer = null;
    }
    const verdict = settle(data, sfx);
    if (verdict || data.isFirst) return verdict; // nobody can look away from the first one

    if (!wasReady) return null;
    if (inside(click, STEP_BACK)) return leave(data, state, sfx);
    const slots = data.items.length + 1;
    const move = nav.x || nav.y;
    if (move) {
      data.cursor = (data.cursor + move + slots) % slots;
      sfx('ui_move');
    }
    let picked = TRAY.findIndex((rect, i) => i < data.items.length && inside(click, rect));
    if (picked < 0 && data.on && inside(click, SAUCER)) picked = data.items.indexOf(data.on);
    if (picked >= 0) data.cursor = picked;
    else if (interact) picked = data.cursor;
    if (picked < 0) return null;
    if (picked === data.items.length) return leave(data, state, sfx);
    const item = data.items[picked];
    setDown(data, item === data.on ? null : item, state, sfx);
    return null;
  },
};

/** Every opening but the first: no pause and no joke. */
function dropAtOnce(data, sfx) {
  if (data.lid === 0) sfx('lever_latch');
  data.lid = Math.min(LID_TICKS, data.lid + QUICK_LID);
  data.level = Math.max(LEVEL.sunk, data.level - QUICK_DROP);
  if (data.lid === LID_TICKS && data.level === LEVEL.sunk) {
    data.quick = false;
    sfx('weight_clunk');
  }
  return null;
}

function setDown(data, item, state, sfx) {
  data.on = item;
  data.hold = 0;
  data.judged = false;
  if (item) state.flags[SAUCER_FLAG] = item;
  else delete state.flags[SAUCER_FLAG];
  sfx(item ? 'card_slot' : 'ui_cancel');
}

/** Move the arm a tick nearer to rest, and say how it came out once it has been still for a moment. */
function settle(data, sfx) {
  const gap = restingLevel(data.on, data.isFull) - data.level;
  if (gap !== 0) {
    data.level += Math.sign(gap) * Math.min(4, Math.ceil(Math.abs(gap) / 7));
    if (data.level === restingLevel(data.on, data.isFull)) {
      sfx({ [LEVEL.jammed]: 'magnetic_clack', [LEVEL.true]: 'puzzle_solve' }[data.level] ?? 'weight_clunk');
    }
    return null;
  }
  if (data.judged || ++data.hold < HOLD_TICKS) return null;
  data.judged = true;
  if (data.on === null) return data.isFirst ? { outcome: 'ducked' } : null;
  return { outcome: data.level === LEVEL.true ? 'level' : data.on };
}

function leave(data, state, sfx) {
  data.closing = true;
  data.on = null;
  delete state.flags[SAUCER_FLAG];
  sfx('ui_close');
  return null;
}

/** The lid comes down and the bottle rises to meet it. */
function shut(data, sfx) {
  const gap = LEVEL.true - data.level;
  data.level += Math.sign(gap) * Math.min(6, Math.ceil(Math.abs(gap) / 4));
  data.lid--;
  if (data.lid > 0) return null;
  sfx('weight_clunk');
  return { outcome: 'back' };
}
