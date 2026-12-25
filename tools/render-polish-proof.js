// The last round of polish on one sheet at 1x: the live core's arrows and tide, the Annex dials, the Lens Lift,
// the prompt by key and by touch, and the kelp of U05 before and after. Everything is reached by intents.
//   node tools/render-polish-proof.js [file]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { createDriver } from '../tests/helpers/driver.js';
import { CONTENT } from '../src/data/index.js';
import { CORE_RINGS } from '../src/engine/live-core.js';
import * as uiLayout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { drawText } from '../src/gfx/font.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';

const file = process.argv[2] ?? 'out/polish-proof.png';
setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout: uiLayout });
const world = worldModule.createWorld(CONTENT);
const SEEN = ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen'];
const shots = [];

function shot(d, label) {
  const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
  render(ctx, d.state, world, { ...createViewState(), room: d.state.currentRoom, bannerTick: -999 });
  shots.push([label, canvas]);
}
function at(room, spawn, { input, phase = 'changed', flags = [], items = [] } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  for (const flag of [...SEEN, ...flags]) d.state.flags[flag] = true;
  d.state.inventory.push(...items);
  return d;
}

/** Cheryl at the Vernier Console, with the close-up open. */
function atCore(input) {
  const d = at('selenostat.u07', 'from_u03', {
    input, flags: ['act3_optical_locked', 'act3_acoustic_locked', 'act3_hydraulic_locked', 'core_iris_open', 'u07_entered'].map((flag) => `selenostat.${flag}`),
  });
  d.interact('selenostat.u07.vernier_console');
  d.until(() => d.state.script?.stage, () => {
    const { wait } = d.state.script;
    if (wait?.type === 'say' && wait.left === null) d.confirm();
    return {};
  }, 'the console');
  d.idle(30);
  return d;
}

const core = atCore('keyboard');
shot(core, '(a) Live Core, last stop: right arrow dark, tide 45%');
core.setRing(0, CORE_RINGS[0].stops[0]);
shot(core, '(a) First stop: left arrow dark');
core.setRing(0, CORE_RINGS[0].stops[2]);
core.idle(20);
shot(core, '(a) One ring true: tide 68%');
core.setRing(1, CORE_RINGS[1].stops[3]);
core.idle(20);
shot(core, '(a) Two rings true: the shudder, tide 92%');
core.setRing(2, CORE_RINGS[2].stops[1]);
core.until(() => core.state.script.stage.data.calm > 60, undefined, 'calm');
shot(core, '(a) All three: calm');

const annex = at('calavero.city', 'from_p3', { phase: 'normal', flags: ['calavero.archive_open'], items: ['calavero.meridian_envelope'] });
annex.interact('calavero.city.archive_cabinet');
annex.read();
annex.idle(4);
shot(annex, '(b) Annex dial, clear of mute');

const lane = at('calavero.city', 'from_p3', { flags: ['calavero.prism_repaired', 'calavero.aldo_named'] });
const [lx, ly] = worldModule.findEntity(lane.state, world, 'calavero.city.lens_lift').reach[0];
lane.walkTo([lx, ly]);
lane.tap(0, -1);
shot(lane, '(c) In front of the Lens Lift');

for (const [input, label] of [['keyboard', '(d) Prompt by keyboard'], ['pointer', '(d) Prompt by touch']]) {
  const d = at('terrace.r00', undefined, { input, phase: 'normal' });
  d.walkTo([104, 88]);
  d.state.cheryl.facing = 'up';
  d.idle(2);
  shot(d, label);
}

const touched = atCore('pointer');
touched.setRing(0, CORE_RINGS[0].stops[3]);
shot(touched, '(d) Live Core hints by touch');

const siphon = at('selenostat.u05', 'from_p6');
siphon.walkTo([88, 184]);
siphon.tap(0, -1);
shot(siphon, '(e) U05 kelp with the boot');
siphon.interact('selenostat.u05.kelp_drift');
siphon.read();
siphon.idle(30);
shot(siphon, '(e) After pickup: no boot, and now the toast');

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
