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
export const SURGE_SFX_DELAY = 18; // ticks after the 2nd ring locks before the sea-gates shudder sounds
export const SOLVE_SFX_DELAY = 18; // ticks after the 3rd ring calms the pendulum before puzzle_solve sounds
export const SURGE_TICKS = 90;
export const NUDGE_TICKS = 70;
/** Once calm: ticks before a press counts, ticks before it goes on by itself. */
export const CALM_GUARD = 30;
export const CALM_HOLD = 170;
const LONG_CALM = 1000;
/**
 * How full the King Tide gauge stands, in hundredths: with no ring true, with one, at the height of the
 * surge that answers the second, after that surge, and once all three have calmed it. Only the surge touches
 * the red. The level answers to the rings alone and never to the time taken, so that there is nothing to race.
 */
export const TIDE = { rest: 45, one: 68, peak: 92, high: 78, calm: 38 };

const inside = (click, { x, y, w, h }) =>
  Boolean(click) && click.x >= x && click.x < x + w && click.y >= y && click.y < y + h;

/** Which ring a tap on the dial falls on, or -1. The gaps between rings go to the ring inside them. */
function ringAt(click) {
  if (!click) return -1;
  const r = Math.hypot(click.x - DIAL.x, click.y - DIAL.y);
  return r > BANDS[0][1] + 2 ? -1 : BANDS.findIndex(([inner]) => r >= inner);
}

const isTrue = (data, i) => data.needles[i] === CORE_RINGS[i].target * DIVISIONS;

/** Whether the picked ring has another stop to the left (-1) or right (1). Once calm, nothing turns. */
export const canTurn = ({ at, selected, calm }, dir) =>
  calm === null && at[selected] + dir >= 0 && at[selected] + dir < CORE_RINGS[selected].stops.length;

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
    const data = {
      at, needles: at.map((stop) => stop * DIVISIONS), locked, selected: Math.max(0, locked.indexOf(false)),
      surge: null, surged, tide: 0, nudge: 0, calm: review ? LONG_CALM : null, review,
    };
    data.tide = tideLevel(data);
    return data;
  },

  step(data, { nav, interact, cancel, click }, { state, sfx }) {
    if (data.calm !== null) {
      data.calm++;
      easeTide(data);
      if (!data.review && data.calm === SOLVE_SFX_DELAY) sfx('puzzle_solve');
      const settled = data.review || data.calm > CALM_GUARD;
      const timedOut = !data.review && data.calm >= CALM_HOLD;
      if (!cancel && !timedOut && !(settled && (interact || click))) return null;
      if (!data.review && data.calm < SOLVE_SFX_DELAY) sfx('puzzle_solve');
      return { outcome: data.review ? 'back' : 'done' };
    }
    if (cancel || inside(click, STEP_BACK)) return { outcome: 'back' };

    if (data.nudge > 0) data.nudge--;
    choose(data, nav, click, sfx);
    turn(data, nav.x || Number(inside(click, TURN_RIGHT)) - Number(inside(click, TURN_LEFT)), state, sfx);
    settle(data, state, sfx);

    if (data.locked.every(Boolean)) {
      // The third lock is the answer to the gates, so it waits for them to have their say.
      if (data.surge === null) data.calm = 0;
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
  if (dir === 0 || !canTurn(data, dir)) return;
  const next = data.at[i] + dir;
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
  } else if (data.surge !== null) {
    data.surge++;
    if (data.surge === SURGE_SFX_DELAY) {
      state.flags[SURGE_FLAG] = true;
      sfx('wrongness_thrum');
    } else if (data.surge >= SURGE_TICKS) {
      data.surge = null;
    }
  }
  easeTide(data);
}

/** Where the tide is heading. Once it has surged it stays up, whatever is turned, until the pendulum calms it. */
function tideLevel({ calm, surge, surged, locked }) {
  if (calm !== null) return TIDE.calm;
  if (surge !== null) return TIDE.peak;
  if (surged) return TIDE.high;
  return locked.some(Boolean) ? TIDE.one : TIDE.rest;
}

/** The water climbs and falls a hundredth at a time, so that it never jumps. */
function easeTide(data) {
  data.tide += Math.sign(tideLevel(data) - data.tide);
}
