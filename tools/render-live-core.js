// Play the Vernier Console by intents and save its key states, and the cracked readout beside it, as 1x PNGs
// with a sheet of the four that matter.
//   node tools/render-live-core.js [folder]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { nextStageMove } from './stage-solvers.mjs';
import { CONTENT } from '../src/data/index.js';
import { step } from '../src/engine/simulation.js';
import { startScript } from '../src/engine/script.js';
import { createState } from '../src/engine/state.js';
import * as uiLayout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';

const folder = process.argv[2] ?? 'out/live-core';
setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout: uiLayout });
const world = worldModule.createWorld(CONTENT);
const LOCKS = ['act3_optical_locked', 'act3_acoustic_locked', 'act3_hydraulic_locked', 'core_iris_open', 'u07_entered'];
const shots = new Map();
const SHEET = ['hunting', 'surge', 'calm', 'readout'];

const state = createState(world, { startMode: 'play', seed: 74, room: 'selenostat.u07', spawn: 'from_u03' });
state.cityPhase = 'changed';
for (const flag of LOCKS) state.flags[`selenostat.${flag}`] = true;

function shot(name) {
  const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
  // The room's name has had time to go.
  render(ctx, state, world, { ...createViewState(), room: state.currentRoom, bannerTick: -999 });
  shots.set(name, canvas);
  console.log(writePNG(`${folder}/${name}.png`, canvas));
}
const idle = (ticks) => { for (let i = 0; i < ticks; i++) step(state, world, {}); };
/** One press towards the end and time to see what it does, or one tick of waiting. */
function play() {
  const { stage, wait } = state.script;
  const next = stage ? nextStageMove(stage) : wait?.type === 'say' ? {} : null;
  step(state, world, !next ? {} : next.move ? { move: next.move } : { interact: true });
  if (next) idle(stage ? 14 : 1);
}
const until = (done) => { while (!done(state.script?.stage?.data)) play(); };

Object.assign(state.cheryl, { x: 264, y: 136, facing: 'up' });
idle(60);
shot('readout');

startScript({ state, world, events: [] }, 'selenostat.u07.vernier_console.use');
until((data) => data);
idle(40);
shot('hunting');
until((data) => data.surge !== null);
idle(24);
shot('surge');
until((data) => data.calm !== null);
idle(80);
shot('calm');
until(() => state.script.wait?.type === 'say');
idle(120);
shot('lever');

const GAP = 6;
const sheet = createSurface(VIEW_W * 2 + GAP * 3, (SHEET.length / 2) * (VIEW_H + GAP) + GAP);
sheet.ctx.fillStyle = '#1b1638';
sheet.ctx.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
SHEET.forEach((name, i) => sheet.ctx.drawImage(shots.get(name), GAP + (i % 2) * (VIEW_W + GAP), GAP + (i >> 1) * (VIEW_H + GAP)));
console.log(writePNG(`${folder}/sheet.png`, sheet.canvas));
