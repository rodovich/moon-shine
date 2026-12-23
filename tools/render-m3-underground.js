// Render the U03 and U04 art to out/m3-*.png, from the real room data.
//   node tools/render-m3-underground.js [name ...]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { CONTENT } from '../src/data/index.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { PALETTES } from '../src/gfx/palette.js';
import { SPRITES, drawSprite, getSpriteAtlas } from '../src/gfx/sprites.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });
const world = worldModule.createWorld(CONTENT);

const U03 = 'selenostat.u03';
const U04 = 'selenostat.u04';
const AUX = { 'calavero.awning_retracted': true, 'selenostat.act2_aux_power_on': true };
const ACT2 = {
  ...AUX,
  'selenostat.act2_telemetry_on': true,
  'selenostat.trim_weight_placed': true,
  'calavero.harbor_capstan_pulled': true,
  'selenostat.act2_ballast_ready': true,
};
const CHANGED = {
  phase: 'changed', mirror: 'lunar',
  flags: { ...ACT2, 'selenostat.act2_complete': true, 'selenostat.p3_pipefitter_open': true, 'selenostat.u04_u03_hatch_open': true },
};

function stateFor(room, { phase = 'normal', flags = {}, mirror = 'off', at }) {
  const state = createState(world, { room, startMode: 'play' });
  state.cityPhase = phase;
  state.tick = 90;
  Object.assign(state.flags, flags);
  state.controls['selenostat.mirror_a'] = mirror;
  Object.assign(state.cheryl, { x: at[0], y: at[1], facing: at[2] ?? 'down' });
  return state;
}

/** One screen, exactly as the game shows it. */
function screen(room, options) {
  const s = createSurface(VIEW_W, VIEW_H);
  render(s.ctx, stateFor(room, options), world, createViewState());
  return s.canvas;
}

/** The whole room, tiled from real frames with the interface hidden. */
function whole(id, options) {
  const room = worldModule.getRoom(world, id, options.phase ?? 'normal');
  const w = room.ground[0].length * 16;
  const h = room.ground.length * 16;
  const out = createSurface(w, h);
  for (let y = 0; y < h; y += VIEW_H) {
    for (let x = 0; x < w; x += VIEW_W) {
      const cx = Math.min(w - VIEW_W, x) + VIEW_W / 2;
      const cy = Math.min(h - VIEW_H, y) + VIEW_H / 2;
      const state = stateFor(id, options);
      Object.assign(state, { mode: 'script', camera: { x: cx, y: cy } });
      state.screen.overlay = '__none__';
      const tile = createSurface(VIEW_W, VIEW_H);
      render(tile.ctx, state, world, createViewState());
      out.ctx.drawImage(tile.canvas, cx - VIEW_W / 2, cy - VIEW_H / 2);
    }
  }
  return out.canvas;
}

const VIEWS = {
  'm3-u03-normal': [2, () => whole(U03, { at: [232, 152] })],
  'm3-u03-beam-lit': [2, () => whole(U03, { at: [232, 152, 'up'], flags: AUX, mirror: 'aux' })],
  'm3-u03-changed': [2, () => whole(U03, { ...CHANGED, at: [232, 152] })],
  'm3-u03-beam-screen': [3, () => screen(U03, { at: [264, 152, 'up'], flags: AUX, mirror: 'aux' })],
  'm3-u03-iris-screen': [3, () => screen(U03, { ...CHANGED, at: [296, 360] })],
  'm3-u04-normal': [2, () => whole(U04, { at: [312, 232] })],
  'm3-u04-changed': [2, () => whole(U04, { ...CHANGED, at: [312, 232] })],
  'm3-u04-gallery-screen': [3, () => screen(U04, { at: [408, 176, 'up'], flags: { ...AUX, 'selenostat.act2_telemetry_on': true } })],
  'm3-u04-gallery-changed-screen': [3, () => screen(U04, { ...CHANGED, at: [408, 176, 'up'] })],
  'm3-u04-shaft-screen': [3, () => screen(U04, { at: [216, 232, 'up'], flags: { 'selenostat.trim_weight_placed': true } })],
};

/** Mid-plunge, as the City Change cutscene shows it. */
VIEWS['m3-u04-plunge-screen'] = [3, () => {
  const s = createSurface(VIEW_W, VIEW_H);
  const state = stateFor(U04, { at: [440, 216, 'up'], flags: ACT2 });
  Object.assign(state, {
    mode: 'script', camera: { x: 216, y: 136 },
    script: { stack: [{ id: 'selenostat.act2.great_city_change', at: [9] }], wait: null, dialog: null, choice: null, anims: [], item: null },
  });
  Object.assign(state.screen, { shake: 0.75, wrongness: 0.18 });
  render(s.ctx, state, world, createViewState());
  return s.canvas;
}];

/** Every U03 and U04 sprite, first frame, at its own size. */
function sheet() {
  const atlas = getSpriteAtlas(PALETTES.underground);
  const names = Object.keys(SPRITES);
  const list = names.slice(names.indexOf('gimbal_mirror_a'), names.indexOf('u05_ladder_dry') + 1);
  const s = createSurface(480, 330);
  s.ctx.fillStyle = '#1a2233';
  s.ctx.fillRect(0, 0, 480, 330);
  let [x, y, shelf] = [4, 4, 0];
  for (const name of list) {
    const { w, h, ax, ay } = SPRITES[name];
    if (x + w > 476) [x, y, shelf] = [4, y + shelf + 4, 0];
    drawSprite(s.ctx, atlas, name, x + ax, y + ay);
    x += w + 5;
    shelf = Math.max(shelf, h);
  }
  return s.canvas;
}
VIEWS['m3-sprites'] = [3, sheet];

const wanted =process.argv.slice(2);
for (const [name, [scale, draw]] of Object.entries(VIEWS)) {
  if (!wanted.length || wanted.includes(name)) console.log(writePNG(`out/${name}.png`, draw(), scale));
}
