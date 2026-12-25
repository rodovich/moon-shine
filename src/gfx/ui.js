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
  prompt: { ...rect(32, 192, 320, 18), pad: 25, tapPad: 16, upperY: 50 },
  toast: { right: 380, y: 29, h: 18, pad: 16, maxW: 260 },
  dialog: {
    box: rect(8, 144, 368, 66), portrait: rect(16, 153, 48, 48), name: rect(72, 131, 160, 14),
    text: rect(74, 154, 288, 42), lineHeight: 13, lines: 3, more: rect(360, 198, 8, 6),
  },
  choice: { x: 72, bottom: 128, w: 304, rowH: 20, maxRows: 6, gap: 4 },
  bottomChoice: { x: 8, bottom: 212, w: 368, rowH: 20, gap: 4, rowGap: 2 },
  creditsChoice: { x: 48, y: 188, w: 288, h: 20, gap: 8 },
  inventory: {
    panel: PANEL, title: rect(56, 36, 272, 10), columns: 8, rows: 3,
    slot: { x: 64, y: 50, w: 26, h: 26, pitchX: 32, pitchY: 28 },
    description: rect(56, 134, 272, 44),
    buttons: { equip: rect(80, 184, 72, 20), combine: rect(156, 184, 72, 20), close: rect(232, 184, 72, 20) },
    pairButtons: { equip: rect(118, 184, 72, 20), close: rect(194, 184, 72, 20) },
  },
  notebook: {
    panel: PANEL, title: rect(56, 36, 272, 10), list: rect(56, 50, 256, 130), rows: 13, rowH: 10, indent: 12,
    tabs: { leads: rect(260, 28, 40, 20), map: rect(301, 28, 40, 20) }, map: rect(56, 50, 272, 130),
    buttons: { up: rect(318, 50, 20, 20), down: rect(318, 160, 20, 20), close: rect(156, 184, 72, 20) },
  },
  help: {
    panel: PANEL, title: rect(56, 36, 272, 10), body: rect(56, 50, 272, 130),
    buttons: { close: rect(156, 184, 72, 20) },
  },
  beaconsEye: {
    eye: rect(140, 14, 104, 104), spacing: 130,
    left: { hit: rect(0, 0, 132, 131), wheel: { x: 66, y: 66 } }, right: { hit: rect(252, 0, 132, 131), wheel: { x: 318, y: 66 } },
    scale: rect(160, 118, 64, 12), plaque: rect(102, 154, 180, 20),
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
  const options = state.script.choice.options;
  const n = options.length;
  if (state.screen?.overlay === 'credits_roll') {
    const bar = FALLBACK_LAYOUT.creditsChoice;
    const each = Math.floor((bar.w - bar.gap * (n - 1)) / n);
    return options.map((_, i) => rect(bar.x + i * (each + bar.gap), bar.y, each, bar.h));
  }
  if (state.script.choice.layout === 'bottom') {
    const { x, bottom, w, rowH, gap, rowGap } = FALLBACK_LAYOUT.bottomChoice;
    const maxText = Math.max(0, ...options.map((o) => measureText(o.text ?? '')));
    let maxCols = 1;
    for (let cols = 2; cols <= Math.min(n, 4); cols++) {
      if (maxText <= Math.floor((w - gap * (cols - 1)) / cols) - 24) maxCols = cols;
    }
    const rows = Math.ceil(n / maxCols);
    let columns = maxCols;
    for (let cols = maxCols - 1; cols >= 1; cols--) if (Math.ceil(n / cols) === rows) columns = cols;
    const colW = Math.floor((w - gap * (columns - 1)) / columns);
    const top = bottom - (rows * rowH + (rows - 1) * rowGap);
    return options.map((_, i) => rect(x + (i % columns) * (colW + gap), top + Math.floor(i / columns) * (rowH + rowGap), colW, rowH));
  }
  const { x, bottom, w, rowH } = FALLBACK_LAYOUT.choice;
  return options.map((_, i) => rect(x, bottom - (n - i) * rowH, w, rowH));
}

const isPointerMode = (state) => state?.ui?.inputMode === 'pointer';

function fallbackPromptRect(text, state) {
  const area = layout.ui.prompt;
  const pad = isPointerMode(state) ? area.tapPad : area.pad;
  const w = measureText(fitText(text, area.w - pad)) + pad;
  return rect(area.x + ((area.w - w) >> 1), area.y, w, area.h);
}

function fallbackToastRect(text) {
  const { right, y, h, pad, maxW } = layout.ui.toast;
  const w = Math.min(maxW, measureText(text) + pad);
  return rect(right - w, y, w, h);
}

const layout = {
  ui: FALLBACK_LAYOUT,
  titleButtons: fallbackTitleButtons,
  choiceRects: fallbackChoiceRects,
  promptRect: fallbackPromptRect,
  isPromptVisible: (state) => Boolean(state.ui?.prompt),
  toastRect: fallbackToastRect,
  visibleToast: (state) => (state.mode !== 'play' || state.screen?.overlay ? null : state.notices?.toasts[0] ?? null),
  notebookLines: null,
  hasCalaveroMap: (state) => Boolean(state.flags?.['calavero.arrival_seen']) || state.currentRoom !== 'terrace.r00',
  evaluateCondition: null,
};

/** Rectangles in use, for drawing that lives outside this module. */
export const uiLayout = () => layout.ui;

/**
 * Use the engine's layout module: `UI_LAYOUT`, `titleButtons`, `choiceRects`, `promptRect`, `isPromptVisible`,
 * `toastRect`, `visibleToast`, `notebookLines`, `hasCalaveroMap`.
 */
export function configureUI({
  UI_LAYOUT, titleButtons, choiceRects, promptRect, isPromptVisible, toastRect, visibleToast, notebookLines, hasCalaveroMap,
  evaluateCondition,
} = {}) {
  if (toastRect) layout.toastRect = toastRect;
  if (visibleToast) layout.visibleToast = visibleToast;
  if (UI_LAYOUT) layout.ui = UI_LAYOUT;
  if (titleButtons) layout.titleButtons = titleButtons;
  if (choiceRects) layout.choiceRects = choiceRects;
  if (promptRect) layout.promptRect = promptRect;
  if (isPromptVisible) layout.isPromptVisible = isPromptVisible;
  if (notebookLines) layout.notebookLines = notebookLines;
  if (hasCalaveroMap) layout.hasCalaveroMap = hasCalaveroMap;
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

/** A picture painted once and then copied. Text costs a call per pixel, so whatever stays put is kept. */
function drawCached(ctx, key, { x, y, w, h }, paint) {
  if (!panels.has(key)) {
    const s = createSurface(w, h);
    paint(s.ctx, w, h);
    panels.set(key, s.canvas);
  }
  ctx.drawImage(panels.get(key), x, y);
}

/** Double-bordered brass panel. Styles: 'indigo', 'active' and 'paper'. */
export function drawPanel(ctx, { x, y, w, h }, style = 'indigo') {
  drawCached(ctx, `${w}x${h}|${style}`, { x, y, w, h }, (to) => paintPanel(to, w, h, style));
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

/** The green light on whatever is in hand, here and in the satchel. */
const EQUIPPED = '#8fdc7a';

function drawHud(ctx, state, world) {
  const { hud } = layout.ui;
  const icons = getSpriteAtlas();
  const buttons = [['bag', 'hud_bag', 'inventory'], ['notebook', 'hud_notebook', 'notebook'], ['help', 'hud_help', 'help']];
  for (const [id, icon, mode] of buttons) {
    const r = hud[id];
    // Three slow beats of light round a button that has something new behind it.
    const isLit = state.mode === 'play' && Math.floor((state.notices?.pulse[id] ?? 0) / 25) % 2 === 1;
    drawPanel(ctx, r, state.mode === mode || isLit ? 'active' : 'indigo');
    drawSprite(ctx, icons, icon, r.x + ((r.w - 14) >> 1), r.y + ((r.h - 14) >> 1));
    if (isLit) {
      const b = brush(ctx, r.x, r.y);
      for (const [x, y, w, h] of [[1, -1, r.w - 2, 1], [1, r.h, r.w - 2, 1], [-1, 1, 1, r.h - 2], [r.w, 1, 1, r.h - 2]]) b(UI.cursor, x, y, w, h);
    }
  }
  if (state.equippedItem) {
    const r = hud.equipped;
    drawPanel(ctx, r, 'active');
    const item = itemView(state, world, state.equippedItem);
    drawSprite(ctx, icons, iconName(item, state.equippedItem, state.flags), r.x + 3, r.y + 3);
    const b = brush(ctx, r.x + r.w - 5, r.y + r.h - 5);
    b(UI.outline, -1, -1, 5, 5);
    b(EQUIPPED, 0, 0, 3, 3);
  }
}

const BANNER_TICKS = 230;

/** Prefix underground room banners with their U01..U07 code while keeping room.name intact. */
export function bannerTitle(state, name) {
  if (!name) return name;
  const match = /^selenostat\.(u\d+)$/i.exec(state.currentRoom ?? '');
  if (!match) return name;
  const code = match[1].toUpperCase();
  return name.startsWith(`${code} `) ? name : `${code} ${name}`;
}

/** Room name, top left. It slides in, rests, and fades. */
function drawBanner(ctx, state, view) {
  const age = state.tick - (view.bannerTick ?? 0);
  const title = bannerTitle(state, view.roomName);
  if (!title || age < 0 || age > BANNER_TICKS) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, age / 24, (BANNER_TICKS - age) / 40);
  const w = measureText(title) + 34;
  const r = rect(6 - Math.max(0, 12 - age), 5, w, 20);
  drawPanel(ctx, r);
  shadowText(ctx, title, r.x + 23, r.y + 6, UI.text);
  // A crescent, the town's favourite nonsense.
  disc(ctx, r.x + 12, r.y + 10, 5, 5, UI.accent);
  disc(ctx, r.x + 14, r.y + 9, 4, 4, UI.panel);
  ctx.restore();
}

/** What can be done here, with the key that does it for anyone playing by keyboard. */
function drawPrompt(ctx, state, world) {
  if (!layout.isPromptVisible(state)) return;
  const text = state.ui.prompt;
  const r = layout.promptRect(text, state, world);
  const { w, pad, tapPad } = layout.ui.prompt;
  const byPointer = isPointerMode(state);
  drawPanel(ctx, r);
  if (!byPointer) drawKey(ctx, 'Z', r.x + 5, r.y + 4);
  shadowText(ctx, fitText(text, w - (byPointer ? tapPad : pad)), r.x + (byPointer ? tapPad >> 1 : 19), r.y + 5, UI.text);
}

const TOAST_FADE = 15;

/** A word in passing, under the HUD. It fades at the end and never takes a tap. */
function drawToast(ctx, state) {
  const toast = layout.visibleToast(state);
  if (!toast) return;
  const r = layout.toastRect(toast.text);
  ctx.save();
  ctx.globalAlpha = Math.min(1, toast.left / TOAST_FADE);
  drawPanel(ctx, r);
  shadowText(ctx, fitText(toast.text, r.w - layout.ui.toast.pad), r.x + 8, r.y + 5, UI.accent);
  ctx.restore();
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
  const { slot } = at;
  const canCombine = (world.combinations?.length ?? 0) > 0;
  const buttons = canCombine ? at.buttons : at.pairButtons;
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
      b(EQUIPPED, r.w - 7, 2, 5, 5);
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
    if (id === state.equippedItem) shadowText(ctx, '[Equipped]', text.x + measureText(item.name) + 8, text.y, EQUIPPED);
    wrapText(item.look ?? '', text.w).slice(0, 3).forEach((line, i) => shadowText(ctx, line, text.x, text.y + 12 + i * 11, UI.text));
  } else {
    shadowText(ctx, 'Room for a bottle and very little else.', text.x, text.y + 12, UI.textDim);
  }
  const any = Boolean(id);
  drawButton(ctx, buttons.equip, id && id === state.equippedItem ? 'Unequip' : 'Equip', { active: invFocus === 'equip', enabled: any });
  if (canCombine) {
    drawButton(ctx, buttons.combine, combineWith ? 'With...' : 'Combine', { active: invFocus === 'combine', enabled: state.inventory.length > 1 });
  }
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
      const note = world.notes?.[n.id];
      const match = note?.states?.find((s) => holds(s.when, state, world));
      const text = match?.text ?? note?.text ?? n.id;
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

// --- District map ---------------------------------------------------------------------
// Drawn by hand, but to scale, so that Cheryl's place in the city room is her place on the map.
const CITY = 'calavero.city';
const CITY_W = 1536;
const CITY_H = 1152;

export const MAP_COLORS = {
  normal: { land: '#ead2a0', hatch: '#d6b680', sea: '#6fb3bb', deep: '#4b91a3', wave: '#c4e8e2', roof: '#c96a48', window: '#fdf4dc' },
  changed: { land: '#e2c09c', hatch: '#c99c7c', sea: '#8b8fa0', deep: '#6d7088', wave: '#c9c4c8', roof: '#a5525a', window: '#f0d0a8' },
  saved: { land: '#dcd3bd', hatch: '#bcb6ac', sea: '#3f5f92', deep: '#2c4474', wave: '#b8d8f0', roof: '#7c628c', window: '#f5c76b' },
};
const PATH = { edge: '#8a6440', fill: '#fdf4dc', tread: '#c9a26c' };
const OPEN_PATH = { edge: '#2f6b3a', fill: '#c8f0a8', tread: '#5fa84e' };
const SHUT_PATH = { edge: '#7c665c', fill: '#cdb9a4', tread: '#a08a7a' };

// [label, x, y, w, h, fill, label x, label y], all from the map's corner.
const DISTRICTS = [
  ['Conservatory', 10, 14, 76, 24, '#d3dfa8', 12, 24],
  ['Terraces', 95, 13, 90, 17, '#f3cfa6', 100, 18],
  ['Bell-Tower', 196, 16, 67, 14, '#e2d2e4', 200, 20],
  ['Clockmaker', 12, 51, 60, 28, '#f0d68e', 15, 62],
  ['Market', 94, 46, 84, 26, '#f7dfae', 100, 49],
  ['Plaza', 193, 58, 70, 28, '#cfe4d8', 220, 74],
  ['Harbor Quay', 20, 94, 242, 13, '#dcd4c6', 64, 97],
];
// Streets on the level, as [x, y, w, h].
const STREETS = [[85, 18, 11, 6], [184, 20, 13, 6], [177, 63, 17, 6], [176, 46, 36, 6]];
// Flights of stairs with their landings, as the corners of a line.
const STAIRS = [
  [[152, 29], [152, 33], [166, 33], [166, 40], [154, 40], [154, 46]], // Terraces to Market
  [[211, 29], [211, 35], [200, 35], [200, 41], [211, 41], [211, 47]], // Bell-Tower to the lane
  [[203, 51], [203, 58]], // and on to the Plaza
  [[26, 37], [26, 43], [38, 43], [38, 51]], // Conservatory to Clockmaker
  [[81, 37], [81, 43], [98, 43], [98, 47]], // Conservatory to Market
  [[71, 66], [83, 66], [83, 59], [94, 59]], // Clockmaker to Market
];
const CLOCKMAKER_STAIRS = [[38, 78], [38, 86], [52, 86], [52, 95]];
const FOOTBRIDGE = [[167, 71], [167, 94]];
const HOUSES = [[108, 36], [122, 34], [133, 38], [180, 36], [226, 36], [238, 40], [250, 35], [224, 48], [240, 50], [252, 46], [54, 43], [66, 42],
  [16, 84], [80, 78], [186, 77], [182, 87], [206, 90], [250, 90], [112, 2], [176, 4], [206, 6], [222, 4]];
// Where the bay drains to, row by row from the seawall.
const SILT = [[100, 256], [102, 254], [104, 253], [103, 254], [101, 255], [100, 256], [100, 255], [102, 253], [103, 250], [105, 248], [106, 247],
  [107, 246], [108, 245], [110, 243], [112, 241], [115, 238], [118, 236], [121, 233], [126, 230], [132, 226], [138, 222], [146, 216], [154, 208]];
const SHORE = 107;

/** First and one-past-last columns of dry land in a row of the map. */
function landSpan(y) {
  const west = y < 13 ? 26 - Math.floor(y / 2) : 7;
  return [west + Math.floor(hash(y >> 1, 71) * 3), 266 + Math.floor(hash(y >> 1, 72) * 3)];
}

/** A street or stair along `points`. Treads cross it every other pixel. */
function mapPath(b, points, { edge, fill, tread }, half = 2) {
  const runs = points.slice(1).map(([x1, y1], i) => {
    const [x0, y0] = points[i];
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
  });
  for (const r of runs) b(edge, r.x - half - 1, r.y - half - 1, r.w + half * 2 + 2, r.h + half * 2 + 2);
  for (const r of runs) b(fill, r.x - half, r.y - half, r.w + half * 2, r.h + half * 2);
  for (const r of runs) {
    for (let d = 0; d < r.h; d += 2) b(tread, r.x - half, r.y + d, half * 2, 1);
    for (let d = 0; d < r.w; d += 2) b(tread, r.x + d, r.y - half, 1, half * 2);
  }
}

function mapCross(b, x, y) {
  for (const [color, grow] of [['#fdf4dc', 1], ['#c8281e', 0]]) {
    for (let i = -4; i <= 4; i++) {
      for (const at of [i, -i]) b(color, x + i - 1 - grow, y + at - 1 - grow, 2 + grow * 2, 2 + grow * 2);
    }
  }
}

function mapCompass(ctx, b, x, y) {
  for (let i = 0; i <= 6; i++) {
    const w = Math.max(1, 5 - i);
    b(UI.outline, x - (w >> 1) - 1, y - i, w + 2, 1);
    b(UI.outline, x - (w >> 1) - 1, y + i, w + 2, 1);
    b(UI.outline, x - i, y - (w >> 1) - 1, 1, w + 2);
    b(UI.outline, x + i, y - (w >> 1) - 1, 1, w + 2);
  }
  for (let i = 0; i <= 5; i++) {
    const w = i < 2 ? 3 : 1;
    b('#d94130', x - (w >> 1), y - i, w, 1);
    b(UI.paperLight, x - (w >> 1), y + i, w, 1);
  }
  b(UI.brassLight, x - 4, y, 9, 1);
  b(UI.outline, x, y);
  shadowText(ctx, 'N', x - 2, y - 14, UI.paperLight);
}

function paintMap(ctx, w, h, phase) {
  const b = brush(ctx);
  const C = MAP_COLORS[phase];
  const changed = phase === 'changed';
  b(C.sea, 0, 0, w, h);
  for (let y = 3; y < h - 2; y += 5) {
    for (let x = 2 + ((y * 7) % 11); x < w - 6; x += 13) {
      b(C.deep, x, y + 1, 4, 1);
      b(C.wave, x + 1, y, 3, 1);
    }
  }
  if (changed) {
    SILT.forEach(([x0, x1], i) => {
      b(UI.paperInk, x0 - 1, SHORE + i, x1 - x0 + 2, 1);
      b(i % 6 === 3 ? '#a98c62' : '#bd9f72', x0, SHORE + i, x1 - x0, 1);
    });
    for (const [x, y] of [[112, 112], [126, 119], [148, 114], [158, 122], [204, 122], [216, 125], [232, 121]]) {
      b('#7c6a4a', x, y, 5, 1);
      b('#d9bf90', x + 1, y - 1, 3, 1);
    }
  }
  for (let y = 0; y < SHORE; y++) {
    const [x0, x1] = landSpan(y);
    b(UI.paperInk, x0 - 1, y, x1 - x0 + 2, 1);
    b(C.land, x0, y, x1 - x0, 1);
  }
  b(UI.paperInk, landSpan(SHORE - 1)[0], SHORE - 1, 258, 1);
  // Pen strokes on the hillsides, slanting the way they fall.
  for (let y = 2; y < SHORE - 4; y += 6) {
    for (let x = 30 + ((y * 5) % 9); x < 260; x += 9) {
      b(C.hatch, x, y, 2, 1);
      b(C.hatch, x - 1, y + 1, 2, 1);
    }
  }
  for (const [x, y] of HOUSES) {
    b(UI.paperInk, x, y + 1, 7, 6);
    b(C.roof, x + 1, y, 5, 3);
    b(C.window, x + 1, y + 3, 5, 3);
    b(UI.paperInk, x + 3, y + 4, 1, 2);
  }

  // The stream under the footbridge
  b(PATH.edge, 157, 78, 21, 10);
  b(C.deep, 158, 79, 19, 8);
  for (const [x, y] of [[159, 81], [172, 83], [160, 85]]) b(C.wave, x, y, 3, 1);

  // Pier
  b(PATH.edge, 174, 106, 14, 10);
  b(PATH.edge, 169, 114, 24, 11);
  b('#b98a58', 175, 106, 12, 9);
  b('#b98a58', 170, 115, 22, 9);
  for (let y = 107; y < 124; y += 3) b('#8a6440', y < 115 ? 175 : 170, y, y < 115 ? 12 : 22, 1);

  for (const [x, y, sw, sh] of STREETS) {
    b(PATH.edge, x, y - 1, sw, sh + 2);
    b(PATH.fill, x, y, sw, sh);
  }
  for (const flight of STAIRS) mapPath(b, flight, PATH);
  mapPath(b, CLOCKMAKER_STAIRS, changed ? OPEN_PATH : PATH);
  mapPath(b, FOOTBRIDGE, changed ? SHUT_PATH : PATH, 3);
  mapPath(b, [[232, 85], [232, 94]], changed ? SHUT_PATH : PATH, 11);

  for (const [, x, y, dw, dh, fill] of DISTRICTS) {
    b(UI.paperInk, x + 1, y, dw - 2, dh);
    b(UI.paperInk, x, y + 1, dw, dh - 2);
    b(fill, x + 1, y + 1, dw - 2, dh - 2);
    b(UI.paperLight, x + 2, y + 1, dw - 4, 1);
    b('rgba(120,80,48,0.28)', x + 1, y + dh - 2, dw - 2, 1);
  }
  // The way down from the quay only leads anywhere once the bay has gone.
  if (changed) mapPath(b, [[136, 109], [136, 112]], PATH, 4);

  // Landmarks: No. 4, the glasshouse roof, the tower, the clock, the sun-dial.
  b(UI.paperInk, 130, 3, 13, 11);
  b(C.roof, 131, 2, 11, 5);
  b(UI.paperInk, 131, 1, 11, 1);
  b(C.window, 131, 7, 11, 6);
  b('#4b7f86', 135, 9, 3, 5);
  drawText(ctx, 'No. 4', 146, 4, UI.paperInk);
  for (let i = 0; i < 6; i++) b(UI.paperInk, 40 - i * 2, 9 + i, 17 + i * 4, 1);
  for (let i = 1; i < 6; i++) b(i % 2 ? '#a8d6c8' : '#d9f0e0', 41 - i * 2, 9 + i, 15 + i * 4, 1);
  for (const x of [38, 48, 58]) b('#4b7f86', x, 11, 1, 4);
  b(UI.paperInk, 242, 2, 11, 15);
  b(C.roof, 243, 1, 9, 4);
  b('#f4e4c1', 243, 5, 9, 11);
  b(UI.paperInk, 246, 7, 3, 5);
  b(UI.brass, 246, 8, 3, 2);
  // The clockmaker's great dial, with its little one out on a bracket.
  b(UI.paperInk, 58, 47, 12, 1);
  disc(ctx, 68, 51, 3, 3, UI.paperInk);
  disc(ctx, 68, 51, 2, 2, UI.brassLight);
  disc(ctx, 55, 53, 8, 8, UI.paperInk);
  disc(ctx, 55, 53, 7, 7, UI.brass);
  disc(ctx, 55, 53, 6, 6, '#2c4aa8');
  disc(ctx, 55, 53, 4, 4, UI.paperLight);
  b(UI.paperInk, 55, 50, 1, 4);
  b(UI.paperInk, 55, 53, 4, 1);
  // The market's canvas, either side of the cistern.
  for (const [x, canvas] of [[106, C.roof], [150, '#e0a030']]) {
    for (let i = 0; i < 20; i++) {
      const top = 58 + Math.floor(Math.abs((i % 10) - 4.5));
      b(UI.paperInk, x + i, top - 1, 1, 69 - top);
      if (i > 0 && i < 19) b(Math.floor(i / 3) % 2 ? UI.paperLight : canvas, x + i, top, 1, 67 - top);
    }
    for (const post of [x, x + 18]) b(UI.paperInk, post, 68, 2, 3);
  }
  disc(ctx, 138, 65, 7, 4, UI.paperInk);
  disc(ctx, 138, 65, 6, 3, UI.paperLight);
  disc(ctx, 138, 65, 4, 2, '#2fa8a8');
  b(UI.paperInk, 137, 59, 3, 6);
  b(UI.brass, 138, 60, 1, 5);
  disc(ctx, 233, 66, 13, 6, UI.paperInk);
  disc(ctx, 233, 66, 12, 5, '#8fc4bd');
  disc(ctx, 233, 66, 7, 3, UI.brassLight);
  b(UI.paperInk, 233, 62, 1, 4);

  for (const [label, , , , , , x, y] of DISTRICTS) drawText(ctx, label, x, y, UI.paperInk);
  if (changed) {
    drawText(ctx, 'Sea-Bed', 198, 117, UI.paperInk);
    b(OPEN_PATH.edge, 59, 80, 98, 11);
    b('#e4f6cc', 60, 81, 96, 9);
    drawText(ctx, 'Clockmaker Stairs', 62, 82, '#28562f');
    mapCross(b, 167, 83);
    mapCross(b, 232, 90);
  }
  mapCompass(ctx, b, 16, 122);

  // Ruled border
  for (const [color, d] of [[UI.paperInk, 0], [UI.brass, 1]]) {
    b(color, d, d, w - d * 2, 1);
    b(color, d, h - 1 - d, w - d * 2, 1);
    b(color, d, d, 1, h - d * 2);
    b(color, w - 1 - d, d, 1, h - d * 2);
  }
}

/** Where Cheryl is, from the map's corner, or null when no street has her. */
function mapPin(state, { w, h }) {
  if (state.currentRoom === 'terrace.r00') return [136, 8];
  if (state.currentRoom === 'calavero.belfry') return [247, 9];
  if (state.currentRoom !== CITY) return null;
  const { x, y } = state.cheryl;
  const place = (v, size, room) => Math.min(Math.max(Math.round((v * size) / room), 5), size - 6);
  return [place(x, w, CITY_W), place(y, h, CITY_H)];
}

function drawPin(ctx, x, y, tick) {
  const beat = [0, 1, 2, 1][Math.floor(tick / 10) % 4];
  disc(ctx, x, y, 4 + beat, 4 + beat, UI.accent);
  disc(ctx, x, y, 4, 4, UI.outline);
  disc(ctx, x, y, 3, 3, '#1d9a9e');
  brush(ctx)('#c4fbff', x - 1, y - 2, 2, 2);
}

// --- Underground schematic map ---------------------------------------------------------
const SCHEMATIC_ROOMS = [
  { id: 'selenostat.u01', code: 'U01', label: 'Relay Hall', x: 12, y: 17, w: 72, h: 24 },
  { id: 'selenostat.u02', code: 'U02', label: 'Dampener', x: 108, y: 17, w: 72, h: 24 },
  { id: 'selenostat.u03', code: 'U03', label: 'Prism Vault', x: 12, y: 55, w: 72, h: 24 },
  { id: 'selenostat.u04', code: 'U04', label: 'Shaft', x: 108, y: 55, w: 72, h: 24 },
  { id: 'selenostat.u07', code: 'U07', label: 'Core', x: 12, y: 89, w: 72, h: 24 },
  { id: 'selenostat.u05', code: 'U05', label: 'Tidal Siphon', x: 108, y: 89, w: 72, h: 24 },
  { id: 'selenostat.u06', code: 'U06', label: 'Arch Vault', x: 194, y: 89, w: 68, h: 24 },
];
const SCHEMATIC_BY_ID = Object.fromEntries(SCHEMATIC_ROOMS.map((r) => [r.id, r]));

// [fromId, toId, axis, coord]: cardinal corridors between adjacent rooms.
const SCHEMATIC_LINKS = [
  ['selenostat.u01', 'selenostat.u02', 'h', 29],
  ['selenostat.u01', 'selenostat.u03', 'v', 34],
  ['selenostat.u02', 'selenostat.u04', 'v', 144],
  ['selenostat.u03', 'selenostat.u04', 'h', 62],
  ['selenostat.u03', 'selenostat.u07', 'v', 48],
  ['selenostat.u04', 'selenostat.u05', 'v', 144],
  ['selenostat.u05', 'selenostat.u06', 'h', 101],
];

// Surface hatches attached to their underground room: [label, roomId, x, y, stemX, stemY, stemW, stemH].
const SCHEMATIC_HATCHES = [
  ['P1', 'selenostat.u01', 19, 4, 27, 15, 2, 2],
  ['P5', 'selenostat.u01', 57, 4, 65, 15, 2, 2],
  ['P2', 'selenostat.u02', 157, 4, 165, 15, 2, 2],
  ['P4', 'selenostat.u03', 57, 42, 65, 53, 2, 2],
  ['P3', 'selenostat.u04', 87, 68, 104, 73, 4, 2],
  ['P6', 'selenostat.u05', 135, 115, 143, 113, 2, 2],
];

// Fallback inference for older saves that predate state.visitedRooms. Every flag listed here is
// set only inside its room, so unioning with visitedRooms never marks an unvisited room.
const SCHEMATIC_FLAGS = {
  'selenostat.u01': ['calavero.u01_mezzanine_ladder_down', 'selenostat.gear_tooth_taken', 'selenostat.telemetry_card_taken', 'selenostat.act2_telemetry_on', 'selenostat.u03_door_open'],
  'selenostat.u02': ['calavero.u02_bulkhead_open', 'selenostat.act3_acoustic_locked'],
  'selenostat.u03': ['selenostat.u03_door_open', 'selenostat.u04_u03_hatch_open', 'selenostat.act2_aux_power_on', 'selenostat.act3_optical_locked', 'selenostat.core_iris_open'],
  'selenostat.u04': ['selenostat.u04_entered', 'selenostat.u04_u03_hatch_open', 'selenostat.p3_pipefitter_open', 'selenostat.trim_weight_placed', 'selenostat.act2_telemetry_on', 'selenostat.act2_ballast_ready', 'selenostat.act2_complete'],
  'selenostat.u05': ['selenostat.sluice_gear_oiled', 'selenostat.sluice_pin_fitted', 'selenostat.sluice_gear_freed'],
  'selenostat.u06': ['selenostat.u06_entered', 'selenostat.vane_log_4_read', 'selenostat.pillars_equalized', 'selenostat.act3_hydraulic_locked'],
  'selenostat.u07': ['selenostat.u07_entered', 'selenostat.vernier_aligned', 'selenostat.act3_complete'],
};

/** Underground rooms Cheryl has visited, always unioning flag-based inference for pre-visitedRooms saves. */
export function visitedUndergroundRooms(state) {
  const visited = new Set();
  for (const id of state.visitedRooms ?? []) {
    if (Object.hasOwn(SCHEMATIC_BY_ID, id)) visited.add(id);
  }
  if (Object.hasOwn(SCHEMATIC_BY_ID, state.currentRoom)) visited.add(state.currentRoom);
  const flags = state.flags ?? {};
  for (const [id, keys] of Object.entries(SCHEMATIC_FLAGS)) {
    if (keys.some((k) => Boolean(flags[k]))) visited.add(id);
  }
  return visited;
}

function paintSchematic(ctx, w, h, visited, currentRoom) {
  const b = brush(ctx);
  // Deep basalt blueprint sheet with faint architectural grid lines.
  b('#131c2b', 0, 0, w, h);
  for (let x = 8; x < w; x += 12) b('#1a273c', x, 2, 1, h - 4);
  for (let y = 8; y < h; y += 12) b('#1a273c', 2, y, w - 4, 1);

  // Blueprint header and legend in the open upper-right quadrant (clear of U02/U04/U06).
  drawText(ctx, 'SELENOSTAT', 197, 8, UI.accent);
  b(UI.brassDark, 197, 17, 62, 1);
  drawText(ctx, 'UNDERGROUND', 197, 21, '#7ea2be');
  b('#0d131f', 195, 34, 67, 45);
  b('#1c2a40', 196, 35, 65, 43);
  b('#304764', 196, 35, 65, 1);
  // Legend row 1: hatch tag
  b(UI.outline, 200, 39, 13, 11);
  b('#ebd096', 201, 40, 11, 9);
  b('#fff6dc', 201, 40, 11, 1);
  drawText(ctx, 'P', 204, 41, UI.paperInk);
  drawText(ctx, 'Hatch', 218, 41, '#c8d9e8');
  // Legend row 2: corridor link
  b(UI.outline, 200, 56, 13, 4);
  b(UI.brassLight, 201, 57, 11, 2);
  drawText(ctx, 'Door', 218, 55, '#c8d9e8');
  // Legend row 3: compass North
  for (let i = 0; i < 4; i++) b('#d94130', 206 - i, 68 + i, 1 + i * 2, 1);
  b('#c8d9e8', 206, 72, 1, 3);
  drawText(ctx, 'North', 218, 68, '#c8d9e8');

  // Connecting corridors between visited rooms, plus short stubs toward unvisited neighbors.
  for (const [aId, bId, axis, coord] of SCHEMATIC_LINKS) {
    const hasA = visited.has(aId);
    const hasB = visited.has(bId);
    if (!hasA && !hasB) continue;
    const ra = SCHEMATIC_BY_ID[aId];
    const rb = SCHEMATIC_BY_ID[bId];
    if (axis === 'h') {
      const x0 = ra.x + ra.w;
      const x1 = rb.x;
      if (hasA && hasB) {
        b(UI.outline, x0, coord - 2, x1 - x0, 5);
        b(UI.brass, x0, coord - 1, x1 - x0, 3);
        b(UI.brassLight, x0, coord - 1, x1 - x0, 1);
      } else {
        const sx = hasA ? x0 : x1 - 5;
        b(UI.outline, sx, coord - 1, 5, 3);
        b('#4a6482', sx, coord, 5, 1);
      }
    } else {
      const y0 = ra.y + ra.h;
      const y1 = rb.y;
      if (hasA && hasB) {
        b(UI.outline, coord - 2, y0, 5, y1 - y0);
        b(UI.brass, coord - 1, y0, 3, y1 - y0);
        b(UI.brassLight, coord - 1, y0, 1, y1 - y0);
      } else {
        const sy = hasA ? y0 : y1 - 4;
        b(UI.outline, coord - 1, sy, 3, 4);
        b('#4a6482', coord, sy, 1, 4);
      }
    }
  }

  // Surface hatch badges attached to visited rooms.
  for (const [label, roomId, hx, hy, sx, sy, sw, sh] of SCHEMATIC_HATCHES) {
    if (!visited.has(roomId)) continue;
    b(UI.outline, sx - 1, sy, sw + 2, sh);
    b(UI.brass, sx, sy, sw, sh);
    const bw = 17;
    b(UI.outline, hx, hy, bw, 11);
    b('#ebd096', hx + 1, hy + 1, bw - 2, 9);
    b('#fff6dc', hx + 1, hy + 1, bw - 2, 1);
    drawText(ctx, label, hx + ((bw - measureText(label)) >> 1), hy + 2, UI.paperInk);
  }

  // Visited room boxes with crisp room code and short name.
  for (const r of SCHEMATIC_ROOMS) {
    if (!visited.has(r.id)) continue;
    const here = r.id === currentRoom;
    b(UI.outline, r.x, r.y, r.w, r.h);
    b(here ? '#4ed8e6' : UI.brass, r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    b(here ? '#23445e' : '#1f3149', r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    b(here ? '#2d5776' : '#2a415f', r.x + 2, r.y + 2, r.w - 4, 9);
    drawText(ctx, r.code, r.x + 5, r.y + 3, here ? '#c4fbff' : UI.accent);
    drawText(ctx, r.label, r.x + 5, r.y + 13, UI.text);
  }

  // Ruled border matching the surface map frame.
  for (const [color, d] of [[UI.paperInk, 0], [UI.brass, 1]]) {
    b(color, d, d, w - d * 2, 1);
    b(color, d, h - 1 - d, w - d * 2, 1);
    b(color, d, d, 1, h - d * 2);
    b(color, w - 1 - d, d, 1, h - d * 2);
  }
}

function drawMap(ctx, state, world, at) {
  if (state.currentRoom.startsWith('selenostat.')) {
    const visited = visitedUndergroundRooms(state);
    const key = `schematic|${state.currentRoom}|${[...visited].sort().join(',')}`;
    drawCached(ctx, key, at, (to, w, h) => paintSchematic(to, w, h, visited, state.currentRoom));
    const room = SCHEMATIC_BY_ID[state.currentRoom];
    if (room) drawPin(ctx, at.x + room.x + room.w - 9, at.y + room.y + 7, state.tick);
    drawCached(ctx, 'map|legend', rect(232, 188, 84, 12), (to) => {
      drawPin(to, 6, 6, 0);
      drawText(to, 'You are here', 14, 2, UI.paperInk);
    });
    return;
  }
  const phase = Object.hasOwn(MAP_COLORS, state.cityPhase ?? '') ? state.cityPhase : 'normal';
  drawCached(ctx, `map|${phase}`, at, (to, w, h) => paintMap(to, w, h, phase));
  const pin = mapPin(state, at);
  if (pin) {
    drawPin(ctx, at.x + pin[0], at.y + pin[1], state.tick);
    drawCached(ctx, 'map|legend', rect(232, 188, 84, 12), (to) => {
      drawPin(to, 6, 6, 0);
      drawText(to, 'You are here', 14, 2, UI.paperInk);
    });
  }
}

function drawTabs(ctx, { tabs }, open) {
  for (const [id, label] of [['leads', 'Leads'], ['map', 'Map']]) {
    const r = tabs[id];
    drawPanel(ctx, r, id === open ? 'paper' : 'indigo');
    drawText(ctx, label, centred(r, label), r.y + 7, id === open ? '#a84228' : UI.textDim);
  }
}

function drawNotebook(ctx, state, world) {
  const at = layout.ui.notebook;
  const open = !layout.hasCalaveroMap(state) ? null : state.ui?.noteTab === 'map' ? 'map' : 'leads';
  shade(ctx);
  drawCached(ctx, `notebook|${open}`, rect(0, 0, VIEW_W, VIEW_H), (to) => {
    drawPages(to, at);
    drawHeading(to, at.panel, 'Field Notebook');
    if (open) {
      drawTabs(to, at, open);
      drawText(to, `Left/Right: ${open === 'map' ? 'Leads' : 'Map'}`, at.list.x, 190, UI.paperDim);
    }
    drawButton(to, at.buttons.close, 'Close', { active: true });
  });
  if (open === 'map') {
    drawMap(ctx, state, world, at.map);
    return;
  }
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
}

const HELP_ROWS = [
  ['Walk', ['Arrows', 'WASD'], 'Tap the ground'],
  ['Jog', 'Double-tap', 'Double-tap'],
  ['Look, use, talk', ['Z', 'Space'], 'Tap the thing'],
  ['Satchel', ['X'], 'hud_bag'],
  ['Notebook', ['N'], 'hud_notebook'],
  ['Sound on or off', ['M'], 'hud_sound'],
  ['Help', ['H'], 'hud_help'],
  ['Back', ['Esc'], 'Tap outside'],
];

const HELP_ROW_H = 14;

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
    const ry = y + 26 + i * HELP_ROW_H;
    if (i % 2 === 0) brush(ctx)('rgba(120,100,190,0.18)', x + 12, ry - 1, at.panel.w - 24, HELP_ROW_H);
    shadowText(ctx, action, x + 18, ry + 2, UI.text);
    let kx = x + 118;
    // A gesture is told in words, as it is for touch. Only keys are drawn as keys.
    if (typeof keys === 'string') shadowText(ctx, keys, kx, ry + 2, UI.text);
    else for (const key of keys) kx += drawKey(ctx, key, kx, ry + 1) + 4;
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
  const interactive = Boolean(state.script?.stage);
  const staged = interactive || Boolean(state.screen?.overlay);
  // Help can be opened from the title, which has no HUD.
  if (state.mode !== 'script' && !staged && !fromTitle(state)) {
    drawBanner(ctx, state, view);
    drawHud(ctx, state, world);
  }
  if (!staged || interactive) drawMute(ctx, view.muted);
  if (state.mode === 'play' && !staged) drawPrompt(ctx, state, world);
  if (state.mode === 'script' && !interactive) {
    if (state.screen?.overlay !== 'credits_roll' && state.script?.choice?.layout !== 'bottom') drawDialog(ctx, state);
    drawChoices(ctx, state);
  }
  drawToast(ctx, state);
  if (state.mode === 'inventory') drawInventory(ctx, state, world);
  if (state.mode === 'notebook') drawNotebook(ctx, state, world);
  if (state.mode === 'help') drawHelp(ctx);
}
