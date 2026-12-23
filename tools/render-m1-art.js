// Render the Milestone 1 art to out/*.png for inspection.
//   node tools/render-m1-art.js [name ...]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { ROOM, WORLD, makeState } from './m1-room.js';
import { render } from '../src/gfx/renderer.js';
import { drawTitle } from '../src/gfx/title.js';
import { titleMenu } from '../src/gfx/ui.js';
import { setCanvasFactory, createSurface } from '../src/gfx/surface.js';
import { getTileAtlas } from '../src/gfx/tiles.js';
import { SPRITES, getSpriteAtlas, drawSprite } from '../src/gfx/sprites.js';
import { PORTRAITS, drawPortrait } from '../src/gfx/portraits.js';
import { PALETTES } from '../src/gfx/palette.js';

setCanvasFactory(createPixelCanvas);

function backed(width, height, color, draw) {
  const s = createSurface(width, height);
  s.ctx.fillStyle = color;
  s.ctx.fillRect(0, 0, width, height);
  draw(s.ctx);
  return s.canvas;
}

/** A 384x216 frame of the real renderer. */
function frame(patch, ticks = 0) {
  const s = createSurface(384, 216);
  const state = makeState(patch);
  state.tick += ticks;
  render(s.ctx, state, WORLD, { muted: false, room: ROOM.id, bannerTick: patch.banner ? state.tick - 60 : -999 });
  return s.canvas;
}
const flags = (...names) => Object.fromEntries(names.map((n) => [`terrace.${n}`, true]));
const BAG = ['terrace.pruning_shears', 'terrace.watering_can', 'terrace.rubber_stopper', 'terrace.coldbox_key'];
const say = (lines, extra = {}) => ({
  mode: 'script', script: { dialog: { by: null, name: null, lines, shown: 999, total: 999, done: true, more: false, ...extra }, choice: null },
});
const LINES = ['Handwriting like an electrocardiogram, paper scented', 'faintly of rosemary and turpentine. Yep. Definitely', 'Margo.'];
const LATE = flags('margo_note_read', 'got_stopper', 'got_can', 'got_shears', 'got_key', 'pulley_freed', 'coldbox_padlock_open', 'basin_plugged', 'basin_filled', 'coldbox_unlatched');
const END = { ...LATE, ...flags('coldbox_shutter_closed', 'terrace_gate_open', 'act0_complete') };
const AT_BOX = { x: 344, y: 200, facing: 'down', moving: false };
const NOTES_ON = [{ id: 'terrace.note.quiet_drink', done: false }, { id: 'terrace.note.ballast', done: false }, { id: 'terrace.note.key', done: true }];

/** The whole room at once, assembled from four camera positions. */
function wholeRoom(patch) {
  const s = createSurface(448, 320);
  for (const [x, y] of [[192, 108], [256, 108], [192, 212], [256, 212]]) {
    s.ctx.drawImage(frame({ ...patch, mode: 'script', camera: { x, y } }), x - 192, y - 108);
  }
  return s.canvas;
}
const overlay = (name, t, patch = {}) => frame({ mode: 'script', cheryl: AT_BOX, flags: LATE, ...patch, screen: { overlay: name, overlayTick: t, ...patch.screen } }, t);

function sheet(cols, gap, frames) {
  const w = frames[0].width + gap;
  const h = frames[0].height + gap;
  return backed(cols * w + gap, Math.ceil(frames.length / cols) * h + gap, '#000000', (ctx) => {
    frames.forEach((f, i) => ctx.drawImage(f, gap + (i % cols) * w, gap + Math.floor(i / cols) * h));
  });
}

const VIEWS = {
  tiles: [2, () => {
    const atlas = getTileAtlas(PALETTES.surface);
    return backed(atlas.canvas.width, atlas.canvas.height, '#5b5470', (ctx) => ctx.drawImage(atlas.canvas, 0, 0));
  }],
  'cheryl-8dir': [6, () => backed(6 * 20 + 4, 8 * 28 + 4, '#d8bd8c', (ctx) => {
    const atlas = getSpriteAtlas();
    // Clockwise, so that each facing sits between its neighbours.
    ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'].forEach((facing, row) => {
      for (let f = 0; f < 6; f++) {
        drawSprite(ctx, atlas, 'shadow_small', 12 + f * 20, 27 + row * 28);
        drawSprite(ctx, atlas, `cheryl_${facing}`, 12 + f * 20, 27 + row * 28, f);
      }
    });
  })],
  props: [3, () => backed(330, 300, '#d8bd8c', (ctx) => {
    const atlas = getSpriteAtlas();
    let x = 4;
    let y = 4;
    let shelf = 0;
    for (const [name, s] of Object.entries(SPRITES)) {
      if (name.startsWith('cheryl') || name.startsWith('shadow')) continue;
      for (let f = 0; f < s.frames; f++) {
        if (x + s.w > 326) [x, y, shelf] = [4, y + shelf + 4, 0];
        drawSprite(ctx, atlas, name, x + s.ax, y + s.ay, f);
        x += s.w + 4;
        shelf = Math.max(shelf, s.h);
      }
    }
  })],
  portraits: [6, () => backed(PORTRAITS.length * 52 + 4, 56, '#241c4c', (ctx) => {
    PORTRAITS.forEach((name, i) => drawPortrait(ctx, name, 4 + i * 52, 4));
  })],
  terrace: [2, () => wholeRoom({ cheryl: { x: 180, y: 176, facing: 'right', moving: false } })],
  'terrace-late': [2, () => wholeRoom({ cheryl: AT_BOX, flags: LATE })],
  'terrace-changed': [2, () => wholeRoom({ cheryl: AT_BOX, flags: END, cityPhase: 'changed' })],
  'terrace-saved': [2, () => wholeRoom({ cheryl: AT_BOX, flags: END, cityPhase: 'saved' })],
  start: [3, () => frame({ banner: true, ui: { focusTarget: 'terrace.r00.porch_table_note', prompt: "Examine Margo's note" } })],
  garden: [3, () => frame({ cheryl: { x: 392, y: 104, facing: 'up', moving: false }, equippedItem: 'terrace.pruning_shears', ui: { hoverTarget: 'terrace.r00.trellis_vine', prompt: 'Use Rust-Spotted Pruning Shears on Trellis vine' } }, 20)],
  dialog: [3, () => frame({ ...say(LINES), cheryl: { x: 104, y: 88, facing: 'up', moving: false } })],
  'dialog-margo': [3, () => frame(say(["The '74 is in the garden cold-box. I left the key", "somewhere the gulls couldn't swallow it. Check the", 'high wire. Love, Margo.'], { by: 'terrace.margo', name: 'Aunt Margo', portrait: 'margo' }))],
  choice: [3, () => { const p = say(['Well?']); p.script.choice = { options: [{ text: '(Point at the boat)' }, { text: '(Raise an eyebrow)' }, { text: '(Leave)' }], cursor: 1 }; return frame(p); }],
  inventory: [3, () => frame({ mode: 'inventory', inventory: BAG, equippedItem: BAG[0], ui: { invCursor: 1 }, flags: flags('watering_can_full') })],
  notebook: [3, () => frame({ mode: 'notebook', notebook: NOTES_ON })],
  help: [3, () => frame({ mode: 'help' })],
  'help-title': [3, () => frame({ mode: 'help', ui: { returnMode: 'title' } })],
  spill: [3, () => frame({ mode: 'script', cheryl: { x: 216, y: 152, facing: 'right', moving: false }, flags: flags('got_can'), npcStates: { 'terrace.r00.catch_basin': { anim: 'water_spill', animTick: 0 } } }, 12)],
  title: [3, () => backed(384, 216, '#000000', (ctx) => drawTitle(ctx, 30, titleMenu(makeState({ ui: { hasSave: true, titleCursor: 1 } }))))],
  bottle: [3, () => overlay('bottle_reveal', 40)],
  shaft: [3, () => overlay('shaft_view', 100)],
  'shaft-sequence': [1, () => sheet(3, 4, [4, 20, 44, 70, 90, 120, 150, 168, 178].map((t) => overlay('shaft_view', t)))],
  'bottle-sequence': [1, () => sheet(3, 4, [0, 4, 8, 14, 30, 58, 62, 66, 71].map((t) => overlay('bottle_reveal', t)))],
  tremor: [3, () => frame({ mode: 'script', cheryl: { ...AT_BOX, anim: 'reach_bottle' }, flags: LATE, npcStates: { 'terrace.r00.garden_coldbox': { anim: 'lid_lift', animTick: 0 }, 'terrace.r00.catch_basin': { anim: 'water_uphill', animTick: 0 } }, screen: { shake: 0.3, wrongness: 0.65 } }, 40)],
  'end-card': [3, () => overlay('m1_end_card', 60, { mode: 'play', camera: { x: 328, y: 312 }, flags: END })],
};

const wanted = process.argv.slice(2);
for (const [name, [scale, draw]] of Object.entries(VIEWS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(writePNG(`out/${name}.png`, draw(), scale));
}
