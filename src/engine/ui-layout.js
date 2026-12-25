// Every UI rectangle, in 384x216 virtual pixels. step() hit-tests against these and
// gfx/ui.js draws from them, so what is drawn and what is clickable cannot disagree.
import { VIEW_W, VIEW_H } from '../gfx/surface.js';
import { measureText } from '../gfx/font.js';
import {
  cameraFor, currentRoom, evaluateCondition, getHitRect, getVisibleEntities, isDoorOpen, isInteractive, targetAt,
} from './world.js';

export { VIEW_W, VIEW_H };

export const END_CARD = 'm1_end_card';

const rect = (x, y, w, h) => Object.freeze({ x, y, w, h });
const PANEL = rect(40, 30, 304, 180);

export const UI_LAYOUT = Object.freeze({
  title: Object.freeze({ y: 188, buttonW: 104, buttonH: 20, gap: 8 }),
  hud: Object.freeze({
    equipped: rect(262, 4, 22, 22), // shown only while an item is equipped; click to put it away
    bag: rect(286, 4, 22, 22),
    notebook: rect(310, 4, 22, 22),
    help: rect(334, 4, 22, 22),
    mute: rect(358, 4, 22, 22), // handled by the browser glue, never by step()
  }),
  // The most it may use; draw it sized to its text, with `pad` for the keycap and the ends, or `tapPad` for
  // the ends alone when she is played by pointer. `upperY` is the row it moves up to, below the HUD, the
  // room banner and the toasts: see promptRect.
  prompt: Object.freeze({ ...rect(32, 192, 320, 18), pad: 25, tapPad: 16, upperY: 50 }),
  toast: Object.freeze({ right: 380, y: 29, h: 18, pad: 16, maxW: 260 }),
  dialog: Object.freeze({
    box: rect(8, 144, 368, 66),
    portrait: rect(16, 153, 48, 48),
    name: rect(72, 131, 160, 14),
    text: rect(74, 154, 288, 42),
    lineHeight: 13,
    lines: 3,
    more: rect(360, 198, 8, 6),
  }),
  choice: Object.freeze({ x: 72, bottom: 128, w: 304, rowH: 20, maxRows: 6, gap: 4 }),
  bottomChoice: Object.freeze({ x: 8, bottom: 212, w: 368, rowH: 20, gap: 4, rowGap: 2 }),
  creditsChoice: Object.freeze({ x: 48, y: 188, w: 288, h: 20, gap: 8 }), // one row, below the scrolling names
  inventory: Object.freeze({
    panel: PANEL,
    title: rect(56, 36, 272, 10),
    columns: 8,
    rows: 3,
    slot: Object.freeze({ x: 64, y: 50, w: 26, h: 26, pitchX: 32, pitchY: 28 }),
    description: rect(56, 134, 272, 44), // the name, then wrapped text
    buttons: Object.freeze({
      equip: rect(80, 184, 72, 20),
      combine: rect(156, 184, 72, 20),
      close: rect(232, 184, 72, 20),
    }),
    // For a world with nothing to combine: see inventoryButtons.
    pairButtons: Object.freeze({ equip: rect(118, 184, 72, 20), close: rect(194, 184, 72, 20) }),
  }),
  notebook: Object.freeze({
    panel: PANEL,
    title: rect(56, 36, 272, 10),
    list: rect(56, 50, 256, 130),
    rows: 13,
    rowH: 10,
    indent: 12, // room for the tick mark
    // Beside the heading, and only once there is a map: see hasCalaveroMap.
    tabs: Object.freeze({ leads: rect(260, 28, 40, 20), map: rect(301, 28, 40, 20) }),
    map: rect(56, 50, 272, 130),
    buttons: Object.freeze({
      up: rect(318, 50, 20, 20),
      down: rect(318, 160, 20, 20),
      close: rect(156, 184, 72, 20),
    }),
  }),
  help: Object.freeze({
    panel: PANEL,
    title: rect(56, 36, 272, 10),
    body: rect(56, 50, 272, 130),
    buttons: Object.freeze({ close: rect(156, 184, 72, 20) }),
  }),
  // The azimuth collimator's eyepiece. It stays above the dialog's name tab at y = 131.
  beaconsEye: Object.freeze({
    eye: rect(140, 14, 104, 104), // the square round the glass; click to lock
    spacing: 130, // columns of the panorama between detents
    left: Object.freeze({ hit: rect(0, 0, 132, 131), wheel: Object.freeze({ x: 66, y: 66 }) }),
    right: Object.freeze({ hit: rect(252, 0, 132, 131), wheel: Object.freeze({ x: 318, y: 66 }) }), // mute takes its own corner first
    scale: rect(160, 118, 64, 12),
    plaque: rect(102, 154, 180, 20),
  }),
  endCard: Object.freeze({
    panel: rect(52, 68, 280, 80),
    button: rect(122, 120, 140, 20),
    hit: rect(0, 0, VIEW_W, VIEW_H), // any click counts
  }),
});

export const contains = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Shorten to fit, ending in three dots. */
function fitText(text, width) {
  if (measureText(text) <= width) return text;
  let s = text;
  while (s && measureText(`${s}...`) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const overlapArea = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

const LOW_ON_SCREEN = 146; // from here down, the ground just south of Cheryl is under the bottom prompt
/** Whether a rectangle covers enough of another to matter. Clipping the end of a wide gate leaves plenty to tap. */
const hides = (r, other) => overlapArea(r, other) * 4 >= other.w * other.h;

/** Whether the player's last input was a tap or a click, so that nothing need name a key. */
export const isPointerMode = (state) => state?.ui?.inputMode === 'pointer';

const PROMPT_MARGIN = 8; // from the sides of the screen, for a prompt that is out of the middle
const SOUTH_LANE_HALF = 48; // half-width of the walk lane directly south of Cheryl

/**
 * The pill for the interaction prompt, for both drawPrompt and hitTestUI. No wider than its text needs.
 *
 * It belongs at the bottom, in the middle. Given `state` and `world` it moves out of the way when it
 * would cover any part of an open doorway, much of something else to interact with, or the ground Cheryl
 * is likely to be sent to next: when she is low on the screen, or has just finished with the very thing
 * the prompt is about.
 * Candidates span both the upper row (clear of HUD, banner and toasts) and the bottom row, minimizing:
 *  1. overlapping any open doorway or other interactive entity (id !== ui.focusTarget),
 *  2. covering the southward walk lane below Cheryl (and bottom-center ground) when walking off,
 *  3. overlapping Cheryl or the focusTarget itself.
 */
export function promptRect(text, state = null, world = null) {
  const area = UI_LAYOUT.prompt;
  const pad = isPointerMode(state) ? area.tapPad : area.pad;
  const w = measureText(fitText(text, area.w - pad)) + pad;
  const middle = area.x + ((area.w - w) >> 1);
  const bottom = rect(middle, area.y, w, area.h);
  if (!state || !world) return bottom;

  const camera = cameraFor(state, world);
  const onScreen = ([x, y, rw, rh]) => rect(x - camera.x, y - camera.y, rw, rh);
  const { cheryl, notices, ui } = state;
  const room = currentRoom(state, world);
  const openDoors = (room.doors ?? []).filter((door) => isDoorOpen(door, state, world))
    .map((door) => [onScreen(door.rect), onScreen(door.hitRect ?? door.rect)]);
  const doorways = openDoors.flat();
  const things = getVisibleEntities(room, state, world).filter(isInteractive)
    .map((entity) => ({ id: entity.id, at: onScreen(getHitRect(entity, world)) }));
  const cherylScreenX = cheryl.x - camera.x;
  const cherylScreenY = cheryl.y - camera.y;
  const isDoneWith = Boolean(notices?.lastInteracted) && notices.lastInteracted === ui.focusTarget;
  const needsSouthClear = isDoneWith || cherylScreenY >= LOW_ON_SCREEN;
  const isInTheWay = needsSouthClear ||
    doorways.some((r) => overlaps(bottom, r)) ||
    things.some(({ id, at }) => id !== ui.focusTarget && hides(bottom, at));
  if (!isInTheWay) return bottom;

  const otherThings = things.filter(({ id }) => id !== ui.focusTarget).map(({ at }) => at);
  const selfRects = [
    onScreen([cheryl.x - 8, cheryl.y - 28, 16, 32]),
    ...things.filter(({ id }) => id === ui.focusTarget).map(({ at }) => at),
  ];
  const southLane = needsSouthClear
    ? rect(cherylScreenX - SOUTH_LANE_HALF, cherylScreenY, SOUTH_LANE_HALF * 2, VIEW_H - cherylScreenY)
    : null;
  const centerSouth = needsSouthClear ? rect((VIEW_W >> 1) - 24, area.y, 48, area.h) : null;

  const left = PROMPT_MARGIN;
  const right = VIEW_W - PROMPT_MARGIN - w;
  const candidates = [
    rect(middle, area.upperY, w, area.h),
    rect(left, area.upperY, w, area.h),
    rect(right, area.upperY, w, area.h),
    rect(left, area.y, w, area.h),
    rect(right, area.y, w, area.h),
    ...(needsSouthClear || doorways.some((r) => overlaps(bottom, r)) ? [] : [bottom]),
  ];

  const cost = (r) => {
    const doorHits = openDoors.filter((rects) => rects.some((d) => overlaps(r, d))).length;
    const entityHits = otherThings.filter((e) => overlaps(r, e)).length;
    const p1Area = openDoors.reduce((sum, rects) => sum + Math.max(...rects.map((d) => overlapArea(r, d))), 0) +
      otherThings.reduce((sum, e) => sum + overlapArea(r, e), 0);
    const southCost = (southLane && overlaps(r, southLane) ? 1 : 0) +
      (centerSouth && overlaps(r, centerSouth) ? 1 : 0);
    const selfHits = selfRects.filter((s) => overlaps(r, s)).length;
    return [doorHits, entityHits, p1Area, southCost, selfHits];
  };
  const isBetter = (a, b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
    return false;
  };
  let best = candidates[0];
  let bestCost = cost(best);
  for (const candidate of candidates.slice(1)) {
    const c = cost(candidate);
    if (isBetter(c, bestCost)) {
      best = candidate;
      bestCost = c;
    }
  }
  return best;
}

/** Where a toast goes: under the HUD buttons that it is about, and above anything Cheryl can choose or read. */
export function toastRect(text) {
  const { right, y, h, pad, maxW } = UI_LAYOUT.toast;
  const w = Math.min(maxW, measureText(text) + pad);
  return rect(right - w, y, w, h);
}

/**
 * The toast on screen now, or null. It waits for play to go on, so that it neither gives away what somebody
 * is in the middle of saying nor is lost behind a picture or a menu.
 */
export function visibleToast(state) {
  const [toast] = state.notices?.toasts ?? [];
  return toast && state.mode === 'play' && !state.screen.overlay ? toast : null;
}

/** Break text into lines no wider than `width`, splitting only between words. */
export function wrapText(text, width) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const longer = line === '' ? word : `${line} ${word}`;
      if (line !== '' && measureText(longer) > width) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Title menu entries in cursor order. */
export function titleButtons(state) {
  const { y, buttonW, buttonH, gap } = UI_LAYOUT.title;
  const entries = state.ui.hasSave
    ? [['start', 'New Game'], ['continue', 'Continue'], ['help', 'Help']]
    : [['start', 'Start'], ['help', 'Help']];
  const left = (VIEW_W - entries.length * (buttonW + gap) + gap) / 2;
  return entries.map(([id, label], i) => ({ id, label, rect: rect(left + i * (buttonW + gap), y, buttonW, buttonH) }));
}

/** Columns needed for `count` choices; long lists such as digits do not fit in one. */
export const choiceColumns = (count) => Math.max(1, Math.ceil(count / UI_LAYOUT.choice.maxRows));

/** Whether the open choice goes along the bottom of the screen, to keep the credits in view. */
export const isCreditsChoice = (state) => state.screen?.overlay === 'credits_roll';

/** Whether the open choice uses the compact bottom bar, leaving the upper world unobstructed. */
export const isBottomChoice = (state) => state.script?.choice?.layout === 'bottom';

/**
 * Columns for a bottom choice bar: as few rows as possible without truncating any label,
 * and within that row count the fewest columns so rows stay balanced with generous width.
 */
export function bottomChoiceColumns(options) {
  const count = options?.length ?? 0;
  if (count <= 1) return 1;
  const { w, gap } = UI_LAYOUT.bottomChoice;
  const maxText = Math.max(0, ...options.map((o) => measureText(o.text ?? '')));
  let maxCols = 1;
  for (let cols = 2; cols <= Math.min(count, 4); cols++) {
    const colW = Math.floor((w - gap * (cols - 1)) / cols);
    if (maxText <= colW - 24) maxCols = cols;
  }
  const rows = Math.ceil(count / maxCols);
  let best = maxCols;
  for (let cols = maxCols - 1; cols >= 1; cols--) {
    if (Math.ceil(count / cols) === rows) best = cols;
  }
  return best;
}

/** Grid shape `{ columns, rows }` for the active choice menu. */
export function choiceGrid(state) {
  const options = state.script?.choice?.options ?? [];
  const count = options.length;
  if (count === 0) return { columns: 1, rows: 0 };
  if (isCreditsChoice(state)) return { columns: count, rows: 1 };
  const columns = isBottomChoice(state) ? bottomChoiceColumns(options) : choiceColumns(count);
  return { columns, rows: Math.ceil(count / columns) };
}

/** One rectangle per option of the active choice, filled across then down. */
export function choiceRects(state) {
  const options = state.script?.choice?.options ?? [];
  const count = options.length;
  if (count === 0) return [];
  if (isCreditsChoice(state)) {
    const { x, y, w, h, gap } = UI_LAYOUT.creditsChoice;
    const each = Math.floor((w - gap * (count - 1)) / count);
    return Array.from({ length: count }, (_, i) => rect(x + i * (each + gap), y, each, h));
  }
  if (isBottomChoice(state)) {
    const { x, bottom, w, rowH, gap, rowGap } = UI_LAYOUT.bottomChoice;
    const columns = bottomChoiceColumns(options);
    const rows = Math.ceil(count / columns);
    const colW = Math.floor((w - gap * (columns - 1)) / columns);
    const top = bottom - (rows * rowH + (rows - 1) * rowGap);
    return Array.from({ length: count }, (_, i) =>
      rect(x + (i % columns) * (colW + gap), top + Math.floor(i / columns) * (rowH + rowGap), colW, rowH));
  }
  const { x, bottom, rowH, gap } = UI_LAYOUT.choice;
  const { mute } = UI_LAYOUT.hud;
  const columns = choiceColumns(count);
  const top = bottom - Math.ceil(count / columns) * rowH;
  // The speaker stays on screen in a script, so a list tall enough to reach it stops short of it.
  const w = top < mute.y + mute.h + 2 ? mute.x - 4 - x : UI_LAYOUT.choice.w;
  const colW = Math.floor((w - gap * (columns - 1)) / columns);
  return Array.from({ length: count }, (_, i) =>
    rect(x + (i % columns) * (colW + gap), top + Math.floor(i / columns) * rowH, colW, rowH));
}

/** The satchel's buttons, in focus order. Combine is there only in a world that has combinations. */
export const inventoryButtons = (world) =>
  UI_LAYOUT.inventory[(world?.combinations?.length ?? 0) > 0 ? 'buttons' : 'pairButtons'];

export function inventorySlotRect(i) {
  const { slot, columns } = UI_LAYOUT.inventory;
  return rect(slot.x + (i % columns) * slot.pitchX, slot.y + Math.floor(i / columns) * slot.pitchY, slot.w, slot.h);
}

/** Resolve a note's display text, applying the first matching `states` entry if present. */
export function noteText(note, state, world, fallback = '') {
  if (!note) return fallback;
  const match = state?.flags && state?.inventory
    ? note.states?.find((s) => evaluateCondition(s.when, state, world))
    : undefined;
  return match?.text ?? note.text ?? note.title ?? fallback;
}

/**
 * Every row of the notebook, before scrolling by `ui.noteScroll`:
 * `{ kind: 'heading' | 'note' | 'blank', text, id?, done?, first? }`. Newest leads come first.
 */
export function notebookLines(state, world) {
  const { list, indent } = UI_LAYOUT.notebook;
  const out = [];
  for (const [heading, done] of [['Active Leads', false], ['Completed Leads', true]]) {
    const notes = state.notebook.filter((n) => Boolean(n.done) === done).reverse();
    if (done && notes.length === 0) continue;
    if (out.length > 0) out.push({ kind: 'blank', text: '' });
    out.push({ kind: 'heading', text: heading });
    if (notes.length === 0) out.push({ kind: 'note', text: 'Nothing pressing. Enjoy it.', first: false, done: false });
    for (const { id } of notes) {
      const note = world.notes[id];
      wrapText(noteText(note, state, world, id), list.w - indent)
        .forEach((text, i) => out.push({ kind: 'note', id, done, text, first: i === 0 }));
    }
  }
  return out;
}

/** Whether the notebook has its district map: from the first time Cheryl sets foot outside No. 4. */
export const hasCalaveroMap = (state) =>
  Boolean(state.flags['calavero.arrival_seen']) || state.currentRoom !== 'terrace.r00';

/** The notebook page that is open: 'leads' or 'map'. */
export const noteTabOf = (state) => (state.ui.noteTab === 'map' && hasCalaveroMap(state) ? 'map' : 'leads');

export const maxNoteScroll = (state, world) =>
  Math.max(0, notebookLines(state, world).length - UI_LAYOUT.notebook.rows);

const hitButtons = (area, buttons, x, y) => {
  const found = Object.entries(buttons).find(([, r]) => contains(r, x, y));
  return found ? { area, id: found[0], rect: found[1] } : null;
};

const isMenuMode = (mode) => mode === 'inventory' || mode === 'notebook' || mode === 'help';

export const isMuteVisible = (state) => !state.screen.overlay || Boolean(state.script?.stage);

/**
 * What the UI has at a screen point: `{ area, id?, index?, rect? }`, or null when the
 * click belongs to the world. Areas: 'hud', 'title', 'endCard', 'dialog', 'choice', 'slot',
 * 'tab', 'button', 'panel' (inert part of a menu) and 'outside' (closes a menu, advances dialog).
 */
export function hitTestUI(x, y, state, world) {
  const { hud } = UI_LAYOUT;
  if (isMuteVisible(state) && contains(hud.mute, x, y)) return { area: 'hud', id: 'mute', rect: hud.mute };

  if (state.mode === 'title') {
    const index = titleButtons(state).findIndex((b) => contains(b.rect, x, y));
    return index < 0 ? { area: 'outside' } : { area: 'title', index, ...titleButtons(state)[index] };
  }

  if (state.mode === 'script') {
    if (state.script?.stage && state.script.wait?.type !== 'say') return null;
    const rects = choiceRects(state);
    const index = rects.findIndex((r) => contains(r, x, y));
    if (index >= 0) return { area: 'choice', index, rect: rects[index] };
    const { box } = UI_LAYOUT.dialog;
    return state.script?.dialog && contains(box, x, y) ? { area: 'dialog', rect: box } : { area: 'outside' };
  }

  if (state.mode === 'play' && state.screen.overlay === END_CARD) {
    return { area: 'endCard', id: 'return', rect: UI_LAYOUT.endCard.button };
  }

  if (isMenuMode(state.mode)) {
    const layout = UI_LAYOUT[state.mode];
    const onMap = state.mode === 'notebook' && noteTabOf(state) === 'map';
    const buttons = state.mode === 'inventory' ? inventoryButtons(world)
      : onMap ? { close: layout.buttons.close } : layout.buttons;
    const button = hitButtons('button', buttons, x, y);
    if (button) return button;
    const tab = state.mode === 'notebook' && hasCalaveroMap(state) ? hitButtons('tab', layout.tabs, x, y) : null;
    if (tab) return tab;
    if (state.mode === 'inventory') {
      const index = state.inventory.findIndex((_, i) => contains(inventorySlotRect(i), x, y));
      if (index >= 0) return { area: 'slot', index, id: state.inventory[index], rect: inventorySlotRect(index) };
    }
    if (contains(layout.panel, x, y)) return { area: 'panel', id: state.mode, rect: layout.panel };
  }

  // Help can be opened from the title, where there is no HUD behind it.
  const hasHud = !isMenuMode(state.mode) || state.ui.returnMode !== 'title';
  const button = hasHud ? hitButtons('hud', hud, x, y) : null;
  if (button && (button.id !== 'equipped' || state.equippedItem !== null)) return button;
  if (state.mode === 'play' && !state.screen.overlay && state.ui?.prompt) {
    const r = promptRect(state.ui.prompt, state, world);
    if (contains(r, x, y)) {
      if (world?.rooms) {
        const camera = cameraFor(state, world);
        const under = targetAt(state, world, x + camera.x, y + camera.y);
        if (under && under.id !== state.ui.focusTarget &&
          (under.kind === 'entity' || isDoorOpen(under.door, state, world))) {
          return null;
        }
      }
      return { area: 'prompt', rect: r };
    }
  }
  return isMenuMode(state.mode) ? { area: 'outside' } : null;
}
