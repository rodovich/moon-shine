// Render the three on-screen payoffs (issue 58) by playing their scripts through the real engine.
//   node tools/render-cutaways.js          out/cutaways-proof.png, one 1x frame of each
//   node tools/render-cutaways.js strips   out/cutaway-<name>.png, a contact sheet of each whole scene
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { CONTENT } from '../src/data/index.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { drawText } from '../src/gfx/font.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });
const world = worldModule.createWorld(CONTENT);

const LOCKS = ['optical', 'acoustic', 'hydraulic'].map((name) => `selenostat.act3_${name}_locked`);
const BEAMS = ['a', 'b', 'c'].map((letter) => `calavero.beam_${letter}_locked`);
const on = (flags) => Object.fromEntries(flags.map((flag) => [flag, true]));
const CENTRED = { 'selenostat.mirror_a': 'lunar', 'selenostat.mirror_b': 'center', 'selenostat.mirror_c': 'center' };
const LEVEL = { 'selenostat.pillar_a': 40, 'selenostat.pillar_b': 40, 'selenostat.pillar_c': 40 };

/** Each scene: where she is, the script that runs, and the frame that proves it. */
const SCENES = {
  iris: {
    caption: 'A. Third lock set in U06: cut to the Iris Door in U03', every: 10,
    room: 'selenostat.u06', at: [256, 200], phase: 'changed', flags: [...LOCKS, ...BEAMS], controls: { ...CENTRED, ...LEVEL },
    run: 'selenostat.act3.check_iris', proof: (s) => s.tick - s.npcStates['selenostat.u03.iris_door_open']?.animTick === 40,
  },
  'iris-u03': {
    caption: 'Third lock set in U03 itself: a pan', every: 10,
    room: 'selenostat.u03', at: [408, 232], phase: 'changed', flags: [...LOCKS, ...BEAMS], controls: CENTRED,
    run: 'selenostat.act3.check_iris', proof: () => false,
  },
  aux: {
    caption: 'B. Awning back in the plaza: cut to Shaft A in U03', every: 8,
    room: 'calavero.city', at: [1304, 568], phase: 'normal', flags: ['calavero.bellini_named', 'calavero.tourist_moved'],
    controls: { 'selenostat.mirror_a': 'aux' }, items: ['calavero.sunlight_covenant'],
    run: 'calavero.bellini.covenant', from: (s) => s.flags['calavero.awning_retracted'],
    proof: (s) => s.tick - s.npcStates['selenostat.u03.mirror_a']?.animTick === 75,
  },
  chute: {
    caption: 'C1. Out of the brass chute into U02, mid-tumble', every: 6,
    room: 'calavero.city', at: [1384, 168], phase: 'normal', flags: ['calavero.p2_tower_chute_open', 'calavero.first_descent_seen'], controls: {},
    run: 'selenostat.chute.slide', proof: (s) => s.cheryl.anim === 'chute_slide' && s.tick - s.cheryl.animTick === 63,
  },
  'chute-line': {
    caption: 'C2. On her feet: the first ride only', every: 60,
    room: 'calavero.city', at: [1384, 168], phase: 'normal', flags: ['calavero.p2_tower_chute_open', 'calavero.first_descent_seen'], controls: {},
    run: 'selenostat.chute.slide', proof: (s) => Boolean(s.script?.dialog?.done),
  },
};

/** Play a scene, reading on as soon as each line is whole, and call `each` with every tick's state. */
function play({ room, at: [x, y], phase, flags, controls, items = [], run }, each) {
  const state = createState(world, { room, startMode: 'play' });
  Object.assign(state, { cityPhase: phase, tick: 300 });
  Object.assign(state.cheryl, { x, y, facing: 'down' });
  Object.assign(state.flags, on(flags));
  Object.assign(state.controls, controls);
  state.inventory.push(...items);
  startScript({ state, world, events: [] }, run);
  const start = state.tick;
  while (state.mode === 'script') {
    each(state, state.tick - start);
    step(state, world, { interact: Boolean(state.script.dialog?.done) });
    if (state.tick - start > 4000) throw new Error(`${run} does not end`);
  }
  each(state, state.tick - start);
}

function frame(state) {
  const s = createSurface(VIEW_W, VIEW_H);
  render(s.ctx, state, world, createViewState());
  return s.canvas;
}

const HEAD = 14;
function sheet(cells, columns) {
  const rows = Math.ceil(cells.length / columns);
  const s = createSurface(columns * (VIEW_W + 4) + 4, rows * (VIEW_H + HEAD + 4) + 4);
  s.ctx.fillStyle = '#14101f';
  s.ctx.fillRect(0, 0, s.width, s.height);
  cells.forEach(([caption, canvas], i) => {
    const x = 4 + (i % columns) * (VIEW_W + 4);
    const y = 4 + Math.floor(i / columns) * (VIEW_H + HEAD + 4);
    drawText(s.ctx, caption, x + 2, y + 2, '#fff3c9');
    s.ctx.drawImage(canvas, x, y + HEAD);
  });
  return s.canvas;
}

const isStrips = process.argv[2] === 'strips';
const proofs = [];
for (const [name, scene] of Object.entries(SCENES)) {
  const cells = [];
  let isProven = false;
  play(scene, (state, age) => {
    if (!isProven && scene.proof(state)) {
      isProven = true;
      proofs.push([scene.caption, frame(state)]);
    }
    if (isStrips && age % scene.every === 0 && (!scene.from || scene.from(state))) cells.push([`${name} +${age}`, frame(state)]);
  });
  if (isStrips) console.log(writePNG(`out/cutaway-${name}.png`, sheet(cells, 4), 1));
}
console.log(writePNG('out/cutaways-proof.png', sheet(proofs, 2), 1));
