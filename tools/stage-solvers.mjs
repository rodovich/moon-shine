// How a player gets through each interactive close-up, one press at a time. tests/helpers/driver.js and
// tools/chrome-player.mjs share these: each turns a move into a key or a tap, whichever it plays by.
import { CALM_GUARD, CORE_RINGS, CORE_WINDOW, RING_TABS, TURN_LEFT, TURN_RIGHT } from '../src/engine/live-core.js';
import { LID_TICKS, TRAY } from '../src/engine/cold-box.js';
import { STEP_BACK } from '../src/engine/stage-frame.js';
import { ALIGN_GUARD, TOWN_PLAN, TWO_SHEETS_TABS, linenCorner } from '../src/engine/two-sheets.js';
import { UI_LAYOUT } from '../src/engine/ui-layout.js';

const KEYS = { '-1,0': 'ArrowLeft', '1,0': 'ArrowRight', '0,-1': 'ArrowUp', '0,1': 'ArrowDown' };
const go = (x, y, rect) => ({ key: KEYS[`${x},${y}`], move: { x, y }, rect });
const confirm = (rect) => ({ key: 'Enter', rect }); // no `move`: the confirm button

const SOLVERS = {
  two_sheets({ data }) {
    if (data.alignedTicks !== null) return data.alignedTicks > ALIGN_GUARD ? confirm(TOWN_PLAN) : null;
    if (!data.flipped) return confirm(linenCorner(data));
    const dx = -Math.sign(data.dx);
    const dy = dx ? 0 : -Math.sign(data.dy);
    return go(dx, dy, TWO_SHEETS_TABS.find((tab) => tab.dx === dx && tab.dy === dy));
  },
  /** `detent` is the one to lock, right or wrong. */
  beacons_eye({ data }, detent) {
    const { left, right, eye } = UI_LAYOUT.beaconsEye;
    if (data.detent === detent) return confirm(eye);
    return detent < data.detent ? go(-1, 0, left.hit) : go(1, 0, right.hit);
  },
  /** `goal` is the stop wanted on each ring, by number. Without one, every ring goes to its mark. */
  live_core({ data }, goal = CORE_RINGS.map(({ target }) => target)) {
    if (data.calm !== null) return data.calm > CALM_GUARD ? confirm(CORE_WINDOW) : null;
    const { at, selected } = data;
    const next = at[selected] === goal[selected] ? at.findIndex((stop, i) => stop !== goal[i]) : selected;
    if (next < 0) return null; // the needles are still coming to rest, or the gates are still shaking
    if (next !== selected) return go(0, Math.sign(next - selected), RING_TABS[next]);
    return at[next] > goal[next] ? go(-1, 0, TURN_LEFT) : go(1, 0, TURN_RIGHT);
  },
  /** `goal` is the slug to set in the saucer. Without one, the full glass goes in, or she shuts the lid for want of it. */
  cold_box({ data }, goal = data.isFull && data.items.includes('cheryl_glass') ? 'cheryl_glass' : null) {
    const isBusy = data.isFirst || data.closing || data.offer || data.pause > 0 || data.lid < LID_TICKS;
    const isSettling = data.on !== null && !data.judged; // whatever is in the saucer has its verdict first
    if (isBusy || (goal !== null ? data.on === goal : isSettling)) return null;
    const slot = goal === null ? data.items.length : data.items.indexOf(goal);
    if (slot < 0) throw new Error(`Not carrying ${goal}`);
    const rect = TRAY[slot] && goal !== null ? TRAY[slot] : STEP_BACK;
    return data.cursor === slot ? confirm(rect) : go(Math.sign(slot - data.cursor), 0, rect);
  },
};

/** Whether a stage has several ways to end, so that the caller has to say which: see `sight`. */
export const needsGoal = ({ id }) => id === 'beacons_eye';

/** The next press for `state.script.stage`: `{ key, rect, move? }`, or null to wait a little. */
export function nextStageMove(stage, goal) {
  if (!Object.hasOwn(SOLVERS, stage.id)) throw new Error(`No solver for stage ${stage.id}`);
  const next = SOLVERS[stage.id](stage, goal);
  // A confirm is not taken until the guard on the way in has run out.
  return next && !next.move && stage.tick <= stage.guardTicks ? null : next;
}
