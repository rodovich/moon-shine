// The Act 3 deductions on one sheet at 1x: the culvert and cistern signs, the Harmonic Sum gauge of U02 while
// the forks are tuned, and Mirrors B and C of U03 off and on their receivers. Every setting is made by intents.
//   node tools/render-wave2-deduction.js [file]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { createDriver } from '../tests/helpers/driver.js';
import { CONTENT } from '../src/data/index.js';
import * as uiLayout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { drawText } from '../src/gfx/font.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';

const file = process.argv[2] ?? 'out/wave2-deduction.png';
setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout: uiLayout });
const world = worldModule.createWorld(CONTENT);
const [C, U02, U03] = ['calavero.city.', 'selenostat.u02.', 'selenostat.u03.'];
const shots = [];

function shot(d, label) {
  const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
  render(ctx, d.state, world, { ...createViewState(), room: d.state.currentRoom, bannerTick: -999 });
  shots.push([label, canvas]);
}
function at(room, spawn, { flags = [], items = [] } = {}) {
  const d = createDriver(world, { room, spawn, startMode: 'play' });
  d.state.cityPhase = 'changed';
  Object.assign(d.state.controls, { 'selenostat.mirror_a': 'lunar' });
  for (const flag of ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen', 'calavero.u02_bulkhead_open', ...flags]) d.state.flags[flag] = true;
  d.state.inventory.push(...items);
  return d;
}
/** Interact, and read on as far as a choice or back to play. */
function open(d, target) {
  d.interact(target);
  d.idle();
  d.read();
  d.idle(20);
}
const pick = (d, option) => { d.choose(option); d.read(); d.idle(30); };

const town = at('calavero.city', 'from_p1');
for (const [slug, label] of [['rain_culvert', '(a) Culvert: LOW III, HIGH = LOW + 1'], ['whispering_cistern', '(a) Cistern: SUM = VIII']]) {
  open(town, C + slug);
  town.idle(90);
  shot(town, label);
}

const gallery = at('selenostat.u02', 'from_u04', { items: ['calavero.tuning_spanner'] });
open(gallery, U02 + 'baffle_low');
shot(gallery, '(b) U02 before the cistern: SUM VI and no target');
gallery.state.flags['calavero.cistern_heard'] = true;
shot(gallery, '(b) The same with the valve plate read: VI / VIII');
pick(gallery, 'Notch III');
open(gallery, U02 + 'baffle_high');
shot(gallery, '(b) LOW III set, treble fork: the sum follows');
pick(gallery, 'Notch IV');
open(gallery, U02 + 'baffle_mid');
shot(gallery, '(b) HIGH IV set, tenor fork: SUM IX, still red');
pick(gallery, 'Notch I');
shot(gallery, '(b) MID I: SUM VIII, cyan and locked');

const vault = at('selenostat.u03', 'from_u04', { flags: ['calavero.beam_a_locked', 'calavero.beam_b_locked', 'calavero.beam_c_locked'] });
open(vault, U03 + 'mirror_b');
shot(vault, '(c) Mirror B as found: West, off its receiver');
pick(vault, 'Center');
shot(vault, '(c) Mirror B at Center: one tick short');
vault.choose('East');
vault.idle(150);
shot(vault, '(c) Mirror B at East: on the receiver, with her line');
vault.read();
vault.idle(30);
shot(vault, '(c) Mirror B home: Beam B in the comparator');
open(vault, U03 + 'mirror_c');
shot(vault, '(c) Mirror C as found: East, off its receiver');
pick(vault, 'Center');
shot(vault, '(c) Mirror C at Center: one tick short');
pick(vault, 'West');
shot(vault, '(c) Mirror C at West: OPTICAL lock');
vault.walkTo([264, 280]);
vault.idle(20);
shot(vault, '(c) Both receivers lit, from the middle of the vault');

const GAP = 6;
const LABEL = 14;
const COLUMNS = 3;
const [cellW, cellH] = [VIEW_W + GAP, VIEW_H + LABEL + GAP];
const sheet = createSurface(COLUMNS * cellW + GAP, Math.ceil(shots.length / COLUMNS) * cellH + GAP);
sheet.ctx.fillStyle = '#1b1638';
sheet.ctx.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
shots.forEach(([label, canvas], i) => {
  const [x, y] = [GAP + (i % COLUMNS) * cellW, GAP + Math.floor(i / COLUMNS) * cellH];
  drawText(sheet.ctx, label, x + 2, y + 3, '#fdf4dc');
  sheet.ctx.drawImage(canvas, x, y + LABEL);
});
console.log(writePNG(file, sheet.canvas));
