// "The Live Core": the Master Vernier Console (PZL-304), three brass rings round the pendulum itself.
// Each ring shows for itself how far off it is, so it can be set from memory or by watching it.
// The geometry here is shared by the stage, its painter, and whoever taps on it.
import { STEP_BACK } from './stage-frame.js';
import { controlValue } from './world.js';

/** Outermost first. Stops, and `start`, the default, match selenostat/controls.js; tests hold the two together. */
export const CORE_RINGS = [
  {
    id: 'selenostat.vernier_outer', label: 'OPTICAL', lockSfx: 'beam_lock', start: 4, target: 2,
    stops: ['22 DEG SW', '28 DEG SW', '34 DEG SW', '40 DEG SW', '46 DEG SW'],
  },
  {
    id: 'selenostat.vernier_middle', label: 'ACOUSTIC', lockSfx: 'chord_resolve', start: 0, target: 3,
    stops: ['I-III-IV', 'I-IV-III', 'IV-I-III', 'III-I-IV', 'III-IV-I'],
  },
  {
    id: 'selenostat.vernier_inner', label: 'HYDRAULIC', lockSfx: 'hydraulic_equalize', start: 3, target: 1,
    stops: ['30 BAR', '40 BAR', '50 BAR', '60 BAR', '70 BAR'],
  },
];
/** Set once the sea-gates have been heard from the console, so that they are not heard there twice. */
export const SURGE_FLAG = 'selenostat.core_surge_felt';

export const DIAL = { x: 192, y: 84 };
export const BANDS = [[63, 76], [48, 61], [34, 46]]; // inner and outer radius of each ring
export const RING_TABS = [0, 1, 2].map((i) => ({ x: 12, y: 12 + i * 50, w: 94, h: 44 }));
export const TURN_LEFT = { x: 108, y: 166, w: 36, h: 32 };
export const TURN_RIGHT = { x: 336, y: 166, w: 36, h: 32 };
/** The pendulum's window, for a tap that means "that's it". */
export const CORE_WINDOW = { x: DIAL.x - 32, y: DIAL.y - 32, w: 64, h: 64 };

export const DIVISIONS = 24; // of a needle's travel, from one stop to the next
export const SURGE_TICKS = 90;
export const NUDGE_TICKS = 70;
/** Once calm: ticks before a press counts, ticks before it goes on by itself. */
export const CALM_GUARD = 30;
export const CALM_HOLD = 170;
const LONG_CALM = 1000;
/** How full the King Tide gauge stands, in hundredths: at rest, at the height of the surge, and after it. */
export const TIDE = { rest: 38, peak: 97, high: 82 };

const inside = (click, { x, y, w, h }) =>
  Boolean(click) && click.x >= x && click.x < x + w && click.y >= y && click.y < y + h;

/** Which ring a tap on the dial falls on, or -1. The gaps between rings go to the ring inside them. */
function ringAt(click) {
  if (!click) return -1;
  const r = Math.hypot(click.x - DIAL.x, click.y - DIAL.y);
  return r > BANDS[0][1] + 2 ? -1 : BANDS.findIndex(([inner]) => r >= inner);
}

const isTrue = (data, i) => data.needles[i] === CORE_RINGS[i].target * DIVISIONS;

/** How far each needle is from its mark, in stops, with a sign. */
export const ringErrors = ({ needles }) => CORE_RINGS.map(({ target }, i) => needles[i] / DIVISIONS - target);

export const liveCore = {
  // Leaving after the pendulum has calmed still counts as having calmed it.
  handlesCancel: true,

  init(state, world) {
    const at = CORE_RINGS.map(({ id, stops }) => stops.indexOf(controlValue(state, world, id)));
    const locked = CORE_RINGS.map(({ target }, i) => at[i] === target);
    const surged = Boolean(state.flags[SURGE_FLAG]);
    const review = Boolean(state.flags['selenostat.vernier_aligned']) && locked.every(Boolean);
    return {
      at, needles: at.map((stop) => stop * DIVISIONS), locked, selected: Math.max(0, locked.indexOf(false)),
      surge: null, surged, tide: surged ? TIDE.high : TIDE.rest, nudge: 0, calm: review ? LONG_CALM : null, review,
    };
  },

  step(data, { nav, interact, cancel, click }, { state, sfx }) {
    if (data.calm !== null) {
      data.calm++;
      easeTide(data);
      const settled = data.review || data.calm > CALM_GUARD;
      const timedOut = !data.review && data.calm >= CALM_HOLD;
      if (!cancel && !timedOut && !(settled && (interact || click))) return null;
      return { outcome: data.review ? 'back' : 'done' };
    }
    if (cancel || inside(click, STEP_BACK)) return { outcome: 'back' };

    if (data.nudge > 0) data.nudge--;
    choose(data, nav, click, sfx);
    turn(data, nav.x || Number(inside(click, TURN_RIGHT)) - Number(inside(click, TURN_LEFT)), state, sfx);
    settle(data, state, sfx);

    if (data.locked.every(Boolean)) {
      // The third lock is the answer to the gates, so it waits for them to have their say.
      if (data.surge === null) {
        data.calm = 0;
        sfx('puzzle_solve');
      }
    } else if (interact || (inside(click, CORE_WINDOW) && ringAt(click) < 0)) {
      if (data.locked[data.selected]) data.selected = data.locked.indexOf(false);
      data.nudge = NUDGE_TICKS;
      sfx('ui_cancel');
    }
    return null;
  },
};

/** Up, down, a tab or the ring itself picks the ring to turn. */
function choose(data, nav, click, sfx) {
  const tab = RING_TABS.findIndex((rect) => inside(click, rect));
  const tapped = tab >= 0 ? tab : ringAt(click);
  const next = tapped >= 0 ? tapped : Math.max(0, Math.min(2, data.selected + (nav.x ? 0 : nav.y)));
  if (next === data.selected) return;
  data.selected = next;
  data.nudge = 0;
  sfx('ui_move');
}

/** Each turn writes the ring's control at once, so stepping back keeps it. */
function turn(data, dir, state, sfx) {
  const i = data.selected;
  const { id, stops } = CORE_RINGS[i];
  const next = Math.max(0, Math.min(stops.length - 1, data.at[i] + dir));
  if (next === data.at[i]) return;
  data.at[i] = next;
  data.nudge = 0;
  state.controls[id] = stops[next];
  sfx('mirror_turn');
}

/** Ease the needles and the tide along. A ring only locks once its needle has come to rest on the mark. */
function settle(data, state, sfx) {
  CORE_RINGS.forEach(({ target, lockSfx }, i) => {
    const gap = data.at[i] * DIVISIONS - data.needles[i];
    data.needles[i] += Math.sign(gap) * Math.ceil(Math.abs(gap) / 5);
    const locked = data.at[i] === target && isTrue(data, i);
    if (locked && !data.locked[i]) sfx(lockSfx);
    data.locked[i] = locked;
  });

  if (!data.surged && data.locked.filter(Boolean).length >= 2) {
    data.surged = true;
    data.surge = 0;
    state.flags[SURGE_FLAG] = true;
    sfx('wrongness_thrum');
  } else if (data.surge !== null && ++data.surge >= SURGE_TICKS) {
    data.surge = null;
  }
  easeTide(data);
}

/** The water comes up in a rush and goes down grudgingly. */
function easeTide(data) {
  const level = data.surge !== null ? TIDE.peak : data.surged ? TIDE.high : TIDE.rest;
  data.tide += Math.sign(level - data.tide) * Math.min(level > data.tide ? 4 : 1, Math.abs(level - data.tide));
}
