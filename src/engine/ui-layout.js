// Every UI rectangle, in 384x216 virtual pixels. step() hit-tests against these and
// gfx/ui.js draws from them, so what is drawn and what is clickable cannot disagree.
import { VIEW_W, VIEW_H } from '../gfx/surface.js';
import { measureText } from '../gfx/font.js';
import {
  cameraFor, currentRoom, evaluateCondition, getHitRect, getVisibleEntities, isDoorOpen, isInteractive,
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
  // the ends alone when she is played by pointer. Then it may also go up to `upperY`: see promptRect.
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

const LOW_ON_SCREEN = 146; // from here down, Cheryl has more ground to walk on above her than below

/** Whether the player's last input was a tap or a click, so that nothing need name a key. */
export const isPointerMode = (state) => state?.ui?.inputMode === 'pointer';

const PROMPT_MARGIN = 8; // from the sides of the screen, for a prompt that is out of the middle
const PROMPT_STEP = 4; // pixels between places tried when it is hemmed in
const LANE_HALF = 48; // either side of Cheryl, the ground that a tap to walk on north or south may fall on

/**
 * Whether the prompt is on screen, to be drawn and to be tapped. By pointer it goes away once she has dealt
 * with the very thing it is about, and leaves the ground clear: a tap on the thing itself still works.
 */
export function isPromptVisible(state) {
  if (!state.ui?.prompt) return false;
  const last = state.notices?.lastInteracted;
  return !(isPointerMode(state) && last && last === state.ui.focusTarget);
}

/**
 * The pill for the interaction prompt, for both drawPrompt and hitTestUI. No wider than its text needs.
 *
 * By keyboard it is always at the bottom, in the middle. By pointer every pixel of it does what it says, so it
 * must not lie over anything else that she may want to tap. Given `state` and `world` it takes the place along the
 * bottom row, or the one under the toasts, that hides the middle of the fewest things, then covers the fewest open
 * doorways, then the fewest other things to interact with, then the least of the ground she would tap to walk on,
 * and then the least of anything. Between places as good as each other the bottom row wins, and then the middle,
 * the left and the right in turn. Only a wide one that would hide something wherever it went along those two rows,
 * as with the shears in hand, goes to a row between.
 */
export function promptRect(text, state = null, world = null) {
  const area = UI_LAYOUT.prompt;
  const pad = isPointerMode(state) ? area.tapPad : area.pad;
  const w = measureText(fitText(text, area.w - pad)) + pad;
  const middle = rect(area.x + ((area.w - w) >> 1), area.y, w, area.h);
  if (!isPointerMode(state) || !world) return middle;

  const camera = cameraFor(state, world);
  const onScreen = ([x, y, rw, rh]) => rect(x - camera.x, y - camera.y, rw, rh);
  const room = currentRoom(state, world);
  const view = rect(0, 0, VIEW_W, VIEW_H);
  const doorways = [];
  for (const door of room.doors ?? []) {
    if (!isDoorOpen(door, state, world)) continue;
    const body = onScreen(door.rect);
    const hit = door.hitRect ? onScreen(door.hitRect) : body;
    if (overlaps(view, body) || overlaps(view, hit)) doorways.push([body, hit]);
  }
  const others = [];
  for (const entity of getVisibleEntities(room, state, world)) {
    if (!isInteractive(entity) || entity.id === state.ui.focusTarget) continue;
    const hit = onScreen(getHitRect(entity, world));
    if (overlaps(view, hit)) others.push(hit);
  }
  const [x, y] = [state.cheryl.x - camera.x, state.cheryl.y - camera.y];
  // The ground south of her and Cheryl herself. Low on the screen there is more ground to the north, so that too.
  const laneTop = y >= LOW_ON_SCREEN ? 0 : y - 28;
  const lane = rect(x - LANE_HALF, laneTop, LANE_HALF * 2, VIEW_H - laneTop);

  const hides = (r, { x: left, y: top, w: across, h: down }) => contains(r, left + across / 2, top + down / 2);
  const cost = (r) => {
    let hidden = 0;
    let doorsCovered = 0;
    let othersCovered = 0;
    let doorArea = 0;
    let otherArea = 0;
    for (const [body, hit] of doorways) {
      if (hides(r, hit)) hidden++;
      if (overlaps(r, body) || overlaps(r, hit)) doorsCovered++;
      doorArea += Math.max(overlapArea(r, body), overlapArea(r, hit));
    }
    for (const hit of others) {
      if (hides(r, hit)) hidden++;
      if (overlaps(r, hit)) othersCovered++;
      otherArea += overlapArea(r, hit);
    }
    return [hidden, doorsCovered, othersCovered, overlapArea(r, lane), doorArea + otherArea, area.y - r.y];
  };
  const isBetter = (a, b) => {
    const i = a.findIndex((n, at) => n !== b[at]);
    return i >= 0 && a[i] < b[i];
  };
  const best = (places) => places.map((r) => ({ r, cost: cost(r) }))
    .reduce((a, b) => (isBetter(b.cost, a.cost) ? b : a));
  const [left, right] = [PROMPT_MARGIN, VIEW_W - PROMPT_MARGIN - w];
  const at = (row) => (px) => rect(px, row, w, area.h);
  const usual = best([...[middle.x, left, right].map(at(area.y)), ...[left, right, middle.x].map(at(area.upperY))]);
  if (usual.cost[1] + usual.cost[2] === 0) return usual.r;
  // Hemmed in, so look for a gap anywhere along either row.
  const steps = Array.from({ length: Math.floor((right - left) / PROMPT_STEP) + 1 }, (_, i) => left + i * PROMPT_STEP);
  const shifted = best([usual.r, ...steps.map(at(area.y)), ...steps.map(at(area.upperY))]);
  if (shifted.cost[0] === 0) return shifted.r;
  const rows = Array.from({ length: Math.floor((area.y - area.upperY) / PROMPT_STEP) }, (_, i) => area.y - i * PROMPT_STEP);
  return best([shifted.r, ...rows.flatMap((row) => steps.map(at(row)))]).r;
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
  // Never for something that she has parted with since.
  const toast = state.notices?.toasts.find(({ item }) => !item || state.inventory.includes(item));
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
  if (state.mode === 'play' && !state.screen.overlay && isPromptVisible(state)) {
    const r = promptRect(state.ui.prompt, state, world);
    if (contains(r, x, y)) return { area: 'prompt', rect: r }; // whatever lies under it
  }
  return isMenuMode(state.mode) ? { area: 'outside' } : null;
}
