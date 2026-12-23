// HUD, dialog, satchel, notebook and help.
//
// Rectangles come from engine/ui-layout.js, which also hit-tests clicks, through
// `configureUI`. The copies below match it, so that art can be rendered alone.
import { createSurface, VIEW_W, VIEW_H } from './surface.js';
import { UI } from './palette.js';
import { brush, disc, dither, hash } from './tiles.js';
import { drawText, measureText } from './font.js';
import { drawSprite, getSpriteAtlas, iconName } from './sprites.js';
import { drawPortrait, portraitFor } from './portraits.js';

const rect = (x, y, w, h) => ({ x, y, w, h });

const PANEL = rect(40, 30, 304, 180);

/** Mirrors UI_LAYOUT in engine/ui-layout.js; tests/gfx.test.js fails if they drift apart. */
export const FALLBACK_LAYOUT = {
  title: { y: 188, buttonW: 104, buttonH: 20, gap: 8 },
  hud: {
    equipped: rect(262, 4, 22, 22), bag: rect(286, 4, 22, 22), notebook: rect(310, 4, 22, 22),
    help: rect(334, 4, 22, 22), mute: rect(358, 4, 22, 22),
  },
  prompt: rect(32, 192, 320, 18),
  dialog: {
    box: rect(8, 144, 368, 66), portrait: rect(16, 153, 48, 48), name: rect(72, 131, 160, 14),
    text: rect(74, 154, 288, 42), lineHeight: 13, lines: 3, more: rect(360, 198, 8, 6),
  },
  choice: { x: 72, bottom: 128, w: 304, rowH: 20, maxRows: 6, gap: 4 },
  inventory: {
    panel: PANEL, title: rect(56, 36, 272, 10), columns: 8, rows: 3,
    slot: { x: 64, y: 50, w: 26, h: 26, pitchX: 32, pitchY: 28 },
    description: rect(56, 134, 272, 44),
    buttons: { equip: rect(80, 184, 72, 20), combine: rect(156, 184, 72, 20), close: rect(232, 184, 72, 20) },
  },
  notebook: {
    panel: PANEL, title: rect(56, 36, 272, 10), list: rect(56, 50, 256, 130), rows: 13, rowH: 10, indent: 12,
    buttons: { up: rect(318, 50, 20, 20), down: rect(318, 160, 20, 20), close: rect(156, 184, 72, 20) },
  },
  help: {
    panel: PANEL, title: rect(56, 36, 272, 10), body: rect(56, 50, 272, 130),
    buttons: { close: rect(156, 184, 72, 20) },
  },
  endCard: { panel: rect(52, 68, 280, 80), button: rect(122, 120, 140, 20), hit: rect(0, 0, VIEW_W, VIEW_H) },
};

function fallbackTitleButtons(state) {
  const { y, buttonW, buttonH, gap } = FALLBACK_LAYOUT.title;
  const entries = state.ui?.hasSave
    ? [['start', 'New Game'], ['continue', 'Continue'], ['help', 'Help']]
    : [['start', 'Start'], ['help', 'Help']];
  const left = (VIEW_W - entries.length * (buttonW + gap) + gap) / 2;
  return entries.map(([id, label], i) => ({ id, label, rect: rect(left + i * (buttonW + gap), y, buttonW, buttonH) }));
}

function fallbackChoiceRects(state) {
  const { x, bottom, w, rowH } = FALLBACK_LAYOUT.choice;
  const n = state.script.choice.options.length;
  return state.script.choice.options.map((_, i) => rect(x, bottom - (n - i) * rowH, w, rowH));
}

const layout = {
  ui: FALLBACK_LAYOUT,
  titleButtons: fallbackTitleButtons,
  choiceRects: fallbackChoiceRects,
  notebookLines: null,
  evaluateCondition: null,
};

/** Rectangles in use, for drawing that lives outside this module. */
export const uiLayout = () => layout.ui;

/** Use the engine's layout module: `UI_LAYOUT`, `titleButtons`, `choiceRects`, `notebookLines`. */
export function configureUI({ UI_LAYOUT, titleButtons, choiceRects, notebookLines, evaluateCondition } = {}) {
  if (UI_LAYOUT) layout.ui = UI_LAYOUT;
  if (titleButtons) layout.titleButtons = titleButtons;
  if (choiceRects) layout.choiceRects = choiceRects;
  if (notebookLines) layout.notebookLines = notebookLines;
  if (evaluateCondition) layout.evaluateCondition = evaluateCondition;
}

// --- Text ----------------------------------------------------------------------
/** Break text into lines no wider than `width`, keeping words whole. */
export function wrapText(text, width) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measureText(next) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Shorten to fit, ending in three dots. */
function fitText(text, width) {
  if (measureText(text) <= width) return text;
  let s = text;
  while (s && measureText(`${s}...`) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

function shadowText(ctx, text, x, y, color, spacing = 1) {
  drawText(ctx, text, x + 1, y + 1, UI.textShadow, spacing);
  drawText(ctx, text, x, y, color, spacing);
}

const centred = (r, text, spacing = 1) => r.x + ((r.w - measureText(text, spacing)) >> 1);

// --- Panels ----------------------------------------------------------------------
const panels = new Map();

export function clearUICaches() {
  panels.clear();
}

/** Rows of a rounded rectangle, `d` pixels in from the edge. */
function plaque(b, w, h, d, color, r = 3) {
  for (let y = d; y < h - d; y++) {
    const edge = Math.min(y - d, h - d - 1 - y);
    const inset = edge < r ? [3, 1, 1][edge + 3 - r] ?? 0 : 0;
    const cut = Math.max(0, inset - (d > 2 ? 1 : 0));
    b(color, d + cut, y, w - (d + cut) * 2, 1);
  }
}

function paintPanel(ctx, w, h, style) {
  const b = brush(ctx);
  const paper = style === 'paper';
  const small = h < 24;
  plaque(b, w, h, 0, UI.outline);
  plaque(b, w, h, 1, UI.brassDark);
  plaque(b, w, h - 1, 1, UI.brass);
  b(UI.brassLight, 4, 1, w - 8, 1);
  b(UI.brassLight, 1, 4, 1, Math.max(1, h - 9));
  plaque(b, w, h, small ? 2 : 3, UI.outline);
  const d = small ? 3 : 4;
  const low = paper ? UI.paper : style === 'active' ? '#4a3a86' : UI.panelDeep;
  const high = paper ? UI.paperLight : style === 'active' ? '#5b4aa0' : UI.panel;
  for (let y = d; y < h - d; y++) {
    for (let x = d; x < w - d; x++) {
      if ((y === d || y === h - d - 1) && (x === d || x === w - d - 1)) continue;
      // The fill eases from light to deep, as if lit from above.
      b((y - d) / (h - d * 2) < 0.3 + dither(x, y) * 0.5 ? high : low, x, y);
    }
  }
  if (small) return;
  // Second, finer rule inside the border.
  const rule = paper ? UI.paperShade : UI.panelLight;
  b(rule, d + 3, d + 1, w - d * 2 - 6, 1);
  b(rule, d + 3, h - d - 2, w - d * 2 - 6, 1);
  b(rule, d + 1, d + 3, 1, h - d * 2 - 6);
  b(rule, w - d - 2, d + 3, 1, h - d * 2 - 6);
  for (const [x, y] of [[d + 1, d + 1], [w - d - 3, d + 1], [d + 1, h - d - 3], [w - d - 3, h - d - 3]]) {
    b(UI.brass, x, y, 2, 2);
    b(UI.brassLight, x, y);
  }
}

/** Double-bordered brass panel. Styles: 'indigo', 'active' and 'paper'. */
export function drawPanel(ctx, { x, y, w, h }, style = 'indigo') {
  const key = `${w}x${h}|${style}`;
  if (!panels.has(key)) {
    const s = createSurface(w, h);
    paintPanel(s.ctx, w, h, style);
    panels.set(key, s.canvas);
  }
  ctx.drawImage(panels.get(key), x, y);
}

function drawButton(ctx, r, label, { active = false, enabled = true } = {}) {
  drawPanel(ctx, r, active ? 'active' : 'indigo');
  const y = r.y + ((r.h - 7) >> 1);
  shadowText(ctx, label, centred(r, label), y, enabled ? (active ? UI.cursor : UI.text) : '#7b6f9c');
}

/** A small pointing hand would crowd 10 px rows, so the cursor is a brass arrowhead. */
function drawCursor(ctx, x, y, tick) {
  const b = brush(ctx, x + (Math.floor(tick / 16) % 2), y);
  for (let i = 0; i < 4; i++) b(UI.outline, i, i - 1, 2, 9 - i * 2);
  for (let i = 0; i < 4; i++) b(i < 2 ? UI.cursor : UI.accent, i, i, 1, 7 - i * 2);
}

/** Keyboard keycap. Returns its width. */
function drawKey(ctx, label, x, y) {
  const w = Math.max(11, measureText(label) + 6);
  const b = brush(ctx, x, y);
  b(UI.outline, 1, -1, w - 2, 13);
  b(UI.outline, 0, 0, w, 11);
  b('#b7a58f', 1, 1, w - 2, 10);
  b('#fdf4dc', 1, 0, w - 2, 9);
  b('#e7d7b6', 1, 8, w - 2, 1);
  drawText(ctx, label, x + ((w - measureText(label)) >> 1), y + 1, UI.paperInk);
  return w;
}

// --- HUD -------------------------------------------------------------------------
/** The speaker works in every mode, so it is drawn wherever a click could find it. */
export function drawMute(ctx, muted) {
  const r = layout.ui.hud.mute;
  drawPanel(ctx, r);
  drawSprite(ctx, getSpriteAtlas(), muted ? 'hud_mute' : 'hud_sound', r.x + ((r.w - 14) >> 1), r.y + ((r.h - 14) >> 1));
}

function drawHud(ctx, state, world) {
  const { hud } = layout.ui;
  const icons = getSpriteAtlas();
  const buttons = [['bag', 'hud_bag', 'inventory'], ['notebook', 'hud_notebook', 'notebook'], ['help', 'hud_help', 'help']];
  for (const [id, icon, mode] of buttons) {
    const r = hud[id];
    drawPanel(ctx, r, state.mode === mode ? 'active' : 'indigo');
    drawSprite(ctx, icons, icon, r.x + ((r.w - 14) >> 1), r.y + ((r.h - 14) >> 1));
  }
  if (state.equippedItem) {
    const r = hud.equipped;
    drawPanel(ctx, r, 'active');
    const item = itemView(state, world, state.equippedItem);
    drawSprite(ctx, icons, iconName(item, state.equippedItem, state.flags), r.x + 3, r.y + 3);
    const b = brush(ctx, r.x + r.w - 5, r.y + r.h - 5);
    b(UI.outline, -1, -1, 5, 5);
    b('#8fdc7a', 0, 0, 3, 3);
  }
}

const BANNER_TICKS = 230;

/** Room name, top left. It slides in, rests, and fades. */
function drawBanner(ctx, state, view) {
  const age = state.tick - (view.bannerTick ?? 0);
  if (!view.roomName || age < 0 || age > BANNER_TICKS) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, age / 24, (BANNER_TICKS - age) / 40);
  const w = measureText(view.roomName) + 34;
  const r = rect(6 - Math.max(0, 12 - age), 5, w, 20);
  drawPanel(ctx, r);
  shadowText(ctx, view.roomName, r.x + 23, r.y + 6, UI.text);
  // A crescent, the town's favourite nonsense.
  disc(ctx, r.x + 12, r.y + 10, 5, 5, UI.accent);
  disc(ctx, r.x + 14, r.y + 9, 4, 4, UI.panel);
  ctx.restore();
}

function drawPrompt(ctx, state) {
  const text = state.ui?.prompt;
  if (!text) return;
  const area = layout.ui.prompt;
  const label = fitText(text, area.w - 30);
  const w = measureText(label) + 30;
  const r = rect(area.x + ((area.w - w) >> 1), area.y, w, area.h);
  drawPanel(ctx, r);
  drawKey(ctx, 'Z', r.x + 7, r.y + 4);
  shadowText(ctx, label, r.x + 22, r.y + 5, UI.text);
}

// --- Dialog ------------------------------------------------------------------------
function drawDialog(ctx, state) {
  const { dialog } = state.script ?? {};
  if (!dialog) return;
  const at = layout.ui.dialog;
  drawPanel(ctx, at.box);
  const portrait = portraitFor(dialog.portrait ?? dialog.by, dialog.mood ?? (/^\.\.\./.test(dialog.lines?.[0] ?? '') ? 'startled' : undefined));
  if (portrait) {
    const p = at.portrait;
    const b = brush(ctx, p.x, p.y);
    b(UI.outline, -3, -3, p.w + 6, p.h + 6);
    b(UI.brassDark, -2, -2, p.w + 4, p.h + 4);
    b(UI.brassLight, -2, -2, p.w + 3, 1);
    b(UI.brassLight, -2, -2, 1, p.h + 3);
    b(UI.outline, -1, -1, p.w + 2, p.h + 2);
    drawPortrait(ctx, portrait, p.x, p.y, state.tick);
  }
  const speaker = dialog.name ?? (dialog.by && /margo/.test(dialog.by) ? 'Aunt Margo' : null);
  if (speaker) {
    const label = fitText(speaker, at.name.w - 16);
    drawPanel(ctx, rect(at.name.x, at.name.y - 1, measureText(label) + 16, at.name.h + 3));
    drawText(ctx, label, at.name.x + 8, at.name.y + 4, UI.accent);
  }
  let left = dialog.shown ?? Infinity;
  dialog.lines.forEach((line, i) => {
    if (left <= 0) return;
    shadowText(ctx, line.slice(0, left), at.text.x, at.text.y + i * at.lineHeight, UI.text);
    left -= line.length;
  });
  if (dialog.done && !state.script.choice) {
    const b = brush(ctx, at.more.x, at.more.y + (Math.floor(state.tick / 18) % 2));
    for (let i = 0; i < 4; i++) b(UI.outline, i - 1, i - 1, 10 - i * 2, 3);
    for (let i = 0; i < 4; i++) b(i ? UI.accent : UI.cursor, i, i, 8 - i * 2, 1);
  }
}

function drawChoices(ctx, state) {
  const choice = state.script?.choice;
  if (!choice) return;
  layout.choiceRects(state).forEach((r, i) => {
    const active = i === choice.cursor;
    drawPanel(ctx, r, active ? 'active' : 'indigo');
    const y = r.y + ((r.h - 7) >> 1);
    if (active) drawCursor(ctx, r.x + 7, y, state.tick);
    shadowText(ctx, fitText(choice.options[i].text, r.w - 24), r.x + 16, y, active ? UI.cursor : UI.text);
  });
}

// --- Modal panels ---------------------------------------------------------------------
function shade(ctx) {
  ctx.fillStyle = 'rgba(18,13,32,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** Heading on a brass tab that straddles the panel's top edge. */
function drawHeading(ctx, panel, text) {
  const w = measureText(text, 2) + 32;
  const r = rect(panel.x + ((panel.w - w) >> 1), panel.y - 8, w, 19);
  drawPanel(ctx, r);
  shadowText(ctx, text, centred(r, text, 2), r.y + 6, UI.accent, 2);
}

export function holds(when, state, world) {
  if (!when) return true;
  if (layout.evaluateCondition) return layout.evaluateCondition(when, state, world);
  if (when.not) return !holds(when.not, state, world);
  if (when.all) return when.all.every((w) => holds(w, state, world));
  if (when.any) return when.any.some((w) => holds(w, state, world));
  return Boolean(state.flags[when.flag]);
}

/** An item with the first of its `states` that applies merged in. */
function itemView(state, world, id) {
  const item = world.items?.[id] ?? { name: id.split('.').pop() };
  const match = item.states?.find((s) => holds(s.when, state, world));
  return match ? { ...item, ...match } : item;
}

function drawInventory(ctx, state, world) {
  const at = layout.ui.inventory;
  const { buttons, slot } = at;
  const icons = getSpriteAtlas();
  shade(ctx);
  drawPanel(ctx, at.panel);
  drawHeading(ctx, at.panel, 'Satchel');
  const { invCursor = 0, invFocus = 'items', combineWith = null } = state.ui ?? {};
  for (let i = 0; i < at.columns * at.rows; i++) {
    const r = rect(slot.x + (i % at.columns) * slot.pitchX, slot.y + Math.floor(i / at.columns) * slot.pitchY, slot.w, slot.h);
    const b = brush(ctx, r.x, r.y);
    const id = state.inventory[i];
    const chosen = i === invCursor && state.inventory.length > 0;
    b(UI.outline, 0, 0, r.w, r.h);
    b(id ? '#4a3d80' : '#2b2258', 1, 1, r.w - 2, r.h - 2);
    b(id ? '#33285f' : '#211a48', 2, 2, r.w - 3, r.h - 3);
    if (!id) continue;
    b('#ffe9a8', 2, r.h - 4, r.w - 4, 1);
    const item = itemView(state, world, id);
    drawSprite(ctx, icons, iconName(item, id, state.flags), r.x + ((r.w - 16) >> 1), r.y + 4);
    if (id === state.equippedItem) {
      // The same green light as the equipped badge in the HUD.
      b(UI.outline, r.w - 8, 1, 7, 7);
      b('#8fdc7a', r.w - 7, 2, 5, 5);
      b('#d6ffc4', r.w - 7, 2, 3, 1);
    }
    if (id === combineWith) for (let k = 0; k < r.w; k += 4) b(UI.accent, k, 0, 2, 1);
    if (chosen) {
      const d = Math.floor(state.tick / 20) % 2;
      const c = invFocus === 'items' ? UI.cursor : UI.brass;
      b(c, -1 - d, -1 - d, r.w + 2 + d * 2, 1);
      b(c, -1 - d, r.h + d, r.w + 2 + d * 2, 1);
      b(c, -1 - d, -1 - d, 1, r.h + 2 + d * 2);
      b(c, r.w + d, -1 - d, 1, r.h + 2 + d * 2);
    }
  }
  const text = at.description;
  const id = state.inventory[invCursor];
  if (id) {
    const item = itemView(state, world, id);
    shadowText(ctx, item.name, text.x, text.y, UI.accent);
    wrapText(item.look ?? '', text.w).slice(0, 3).forEach((line, i) => shadowText(ctx, line, text.x, text.y + 12 + i * 11, UI.text));
  } else {
    shadowText(ctx, 'Room for a bottle and very little else.', text.x, text.y + 12, UI.textDim);
  }
  const any = Boolean(id);
  drawButton(ctx, buttons.equip, id && id === state.equippedItem ? 'Put away' : 'Equip', { active: invFocus === 'equip', enabled: any });
  drawButton(ctx, buttons.combine, combineWith ? 'With...' : 'Combine', { active: invFocus === 'combine', enabled: state.inventory.length > 1 });
  drawButton(ctx, buttons.close, 'Close', { active: invFocus === 'close' });
}

/** Rows for the notebook: `{ kind: 'heading' | 'note' | 'blank', text, done, first }`. */
function fallbackNotebookLines(state, world) {
  const at = layout.ui.notebook;
  const rows = [];
  for (const [heading, done] of [['Active Leads', false], ['Completed Leads', true]]) {
    const notes = state.notebook.filter((n) => Boolean(n.done) === done);
    if (!notes.length) continue;
    if (rows.length) rows.push({ kind: 'blank', text: '' });
    rows.push({ kind: 'heading', text: heading });
    for (const n of notes) {
      const text = world.notes?.[n.id]?.text ?? n.id;
      wrapText(text, at.list.w - at.indent).forEach((line, i) => rows.push({ kind: 'note', text: line, done, first: i === 0 }));
    }
  }
  return rows;
}

/** Cream pages in a brass-cornered cover, with a ribbon and a ring binding. */
function drawPages(ctx, { panel, list, rows, rowH }) {
  drawPanel(ctx, panel, 'paper');
  const b = brush(ctx, panel.x, panel.y);
  for (let i = 0; i < rows; i++) b(UI.paperLine, 14, list.y - panel.y + i * rowH + 8, panel.w - 24, 1);
  b('#e2a48c', 13, 6, 1, panel.h - 12);
  for (let y = 16; y < panel.h - 10; y += 18) {
    disc(ctx, panel.x + 8, panel.y + y, 3, 3, UI.paperDim);
    disc(ctx, panel.x + 8, panel.y + y, 2, 2, UI.outline);
    b(UI.outline, -5, y - 2, 13, 4);
    b(UI.brass, -4, y - 1, 12, 2);
    b(UI.brassLight, -4, y - 1, 10, 1);
  }
  for (let i = 0; i < 16; i++) {
    b(i % 4 ? UI.paperShade : UI.paperLine, 26 + Math.floor(hash(i, 5) * (panel.w - 40)), 8 + Math.floor(hash(i, 6) * (panel.h - 18)), 2, 1);
  }
  // Ribbon, hanging from the foot of the page and clear of the scroll buttons.
  b(UI.outline, panel.w - 44, panel.h - 8, 9, 14);
  b('#a84228', panel.w - 43, panel.h - 8, 7, 12);
  b('#d96b43', panel.w - 43, panel.h - 8, 2, 12);
  b(UI.outline, panel.w - 41, panel.h + 2, 3, 3);
}

function drawScrollButton(ctx, r, up) {
  drawPanel(ctx, r);
  const b = brush(ctx, r.x + (r.w >> 1) - 4, r.y + (r.h >> 1) - 2);
  for (let i = 0; i < 4; i++) b(UI.accent, i, up ? 3 - i : i, 8 - i * 2, 1);
}

function drawNotebook(ctx, state, world) {
  const at = layout.ui.notebook;
  shade(ctx);
  drawPages(ctx, at);
  drawHeading(ctx, at.panel, 'Field Notebook');
  const all = (layout.notebookLines ?? fallbackNotebookLines)(state, world);
  const scroll = state.ui?.noteScroll ?? 0;
  const { list, rowH, indent, rows, buttons } = at;
  all.slice(scroll, scroll + rows).forEach((row, i) => {
    const y = list.y + i * rowH;
    if (row.kind === 'heading') {
      const color = /complete/i.test(row.text) ? UI.done : '#a84228';
      drawText(ctx, row.text, list.x, y, color);
      brush(ctx)(color, list.x, y + 8, measureText(row.text), 1);
      return;
    }
    if (row.first) {
      const b = brush(ctx, list.x, y);
      b(UI.paperInk, 0, 0, 7, 7);
      b(UI.paperLight, 1, 1, 5, 5);
      if (row.done) for (const [x, yy] of [[1, 3], [2, 4], [3, 5], [4, 3], [5, 1], [6, 0], [7, -1]]) b(UI.done, x, yy, 1, 2);
    }
    drawText(ctx, row.text, list.x + indent, y, row.done ? UI.paperDim : UI.paperInk);
  });
  if (scroll > 0) drawScrollButton(ctx, buttons.up, true);
  if (scroll + rows < all.length) drawScrollButton(ctx, buttons.down, false);
  drawButton(ctx, buttons.close, 'Close', { active: true });
}

const HELP_ROWS = [
  ['Walk', ['Arrows', 'WASD'], 'Tap the ground'],
  ['Look, use, talk', ['Z', 'Space'], 'Tap the thing'],
  ['Satchel', ['X'], 'hud_bag'],
  ['Notebook', ['N'], 'hud_notebook'],
  ['Sound on or off', ['M'], 'hud_sound'],
  ['Help', ['H'], 'hud_help'],
  ['Back', ['Esc'], 'Tap outside'],
];

function drawHelp(ctx) {
  const at = layout.ui.help;
  const icons = getSpriteAtlas();
  shade(ctx);
  drawPanel(ctx, at.panel);
  drawHeading(ctx, at.panel, 'How to Play');
  const { x, y } = at.panel;
  shadowText(ctx, 'Keyboard', x + 118, y + 15, UI.textDim);
  shadowText(ctx, 'Mouse or touch', x + 206, y + 15, UI.textDim);
  HELP_ROWS.forEach(([action, keys, tap], i) => {
    const ry = y + 28 + i * 16;
    if (i % 2 === 0) brush(ctx)('rgba(120,100,190,0.18)', x + 12, ry - 2, at.panel.w - 24, 16);
    shadowText(ctx, action, x + 18, ry + 2, UI.text);
    let kx = x + 118;
    for (const key of keys) kx += drawKey(ctx, key, kx, ry + 1) + 4;
    if (tap.startsWith('hud_')) drawSprite(ctx, icons, tap, x + 206, ry - 1);
    else shadowText(ctx, tap, x + 206, ry + 2, UI.text);
  });
  const tip = 'Equip an item, then use it on the world.';
  shadowText(ctx, tip, centred(at.panel, tip), y + 142, UI.accent);
  drawButton(ctx, at.buttons.close, 'Close', { active: true });
}

// --- Entry points ------------------------------------------------------------------------
/** Menu model for the title screen. */
export function titleMenu(state) {
  return { buttons: layout.titleButtons(state), cursor: state.ui?.titleCursor ?? 0 };
}

/** Whether a menu is open over the title screen instead of the game. */
export const fromTitle = (state) => state.mode === 'help' && state.ui?.returnMode === 'title';

/** Draw everything above the world for the current mode. */
export function drawUI(ctx, state, world, view = {}) {
  const staged = Boolean(state.screen?.overlay);
  // Help can be opened from the title, which has no HUD.
  if (state.mode !== 'script' && !staged && !fromTitle(state)) {
    drawBanner(ctx, state, view);
    drawHud(ctx, state, world);
  }
  if (!staged) drawMute(ctx, view.muted);
  if (state.mode === 'play' && !staged) drawPrompt(ctx, state);
  if (state.mode === 'script') {
    if (state.screen?.overlay !== 'credits_roll') drawDialog(ctx, state);
    drawChoices(ctx, state);
  }
  if (state.mode === 'inventory') drawInventory(ctx, state, world);
  if (state.mode === 'notebook') drawNotebook(ctx, state, world);
  if (state.mode === 'help') drawHelp(ctx);
}
