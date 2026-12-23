// Render the art-direction views (issues 24 to 28) to out/ad-*.png, as the player sees them.
//   node tools/render-art-direction.js [--scale n] [name ...]
import { pathToFileURL } from 'node:url';
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { CONTENT } from '../src/data/index.js';
import { createState } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { drawPortrait } from '../src/gfx/portraits.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';

const CITY = 'calavero.city';
const VAULT = 'selenostat.u06';
const REVEAL = 'calavero.changed_reveal';
const flagsOf = (names) => Object.fromEntries(names.map((name) => [name, true]));
const SEEN = flagsOf(['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.tourist_moved', 'selenostat.u06_entered', 'calavero.ferryman_awake']);

const world = worldModule.createWorld(CONTENT);

function stateFor(room, { phase = 'normal', at: [x, y, facing = 'down'], flags = {}, controls = {}, tick = 600, patch = {} }) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase: phase, tick }, patch);
  Object.assign(state.flags, SEEN, flags);
  Object.assign(state.controls, controls);
  Object.assign(state.cheryl, { x, y, facing });
  return state;
}

/** One frame. The view has been here long enough for the district banner to have gone. */
function draw(state, { where = world, view = createViewState(), settled = true } = {}) {
  const s = createSurface(VIEW_W, VIEW_H);
  if (settled) render(s.ctx, { ...state, tick: state.tick - 260 }, where, view);
  render(s.ctx, state, where, view);
  return s.canvas;
}

const screen = (room, options) => () => draw(stateFor(room, options));

/** Paste pictures side by side, `columns` to a row. */
function sheet(pictures, columns = 2) {
  const [w, h] = [pictures[0].width, pictures[0].height];
  const s = createSurface(columns * (w + 4) - 4, Math.ceil(pictures.length / columns) * (h + 4) - 4);
  s.ctx.fillStyle = '#120d20';
  s.ctx.fillRect(0, 0, s.width, s.height);
  pictures.forEach((picture, i) => s.ctx.drawImage(picture, (i % columns) * (w + 4), Math.floor(i / columns) * (h + 4)));
  return s.canvas;
}

function crop(picture, x, y, w, h) {
  const s = createSurface(w, h);
  s.ctx.drawImage(picture, x, y, w, h, 0, 0, w, h);
  return s.canvas;
}

/** The city with extra people standing in it, in every facing. */
function lineup(phase, x, y, sprites) {
  const city = world.rooms[CITY];
  const crowd = (room) => ({ ...room, entities: [...(room.entities ?? city.entities), ...sprites.flatMap((sprite, row) => (
    ['down', 'left', 'right', 'up'].map((facing, i) => ({ id: `lineup.${sprite}.${facing}`, sprite, x: x + i * 22, y: y + row * 30, facing }))))] });
  const variants = Object.fromEntries(Object.entries(city.variants).map(([name, v]) => [name, v.entities ? crowd(v) : v]));
  const where = { ...world, rooms: { ...world.rooms, [CITY]: { ...crowd(city), variants } } };
  const state = stateFor(CITY, { phase, at: [x - 26, y], tick: 660 });
  return crop(draw(state, { where }), 150, 70, 150, 90);
}

const PLACES = [[700, 912], [1000, 1010], [200, 540]]; // quay slabs, pier boards, lane paving

function residents() {
  const casts = [['npc_postman', 'npc_ferryman_awake'], ['npc_ferryman', 'npc_ferryman_awake'], ['npc_aldo', 'npc_postman']];
  return sheet(['normal', 'saved'].flatMap((phase) => PLACES.map(([x, y], i) => lineup(phase, x, y, casts[i]))), 3);
}

function models() {
  const s = createSurface(160, 52);
  s.ctx.fillStyle = '#1b1638';
  s.ctx.fillRect(0, 0, 160, 52);
  ['postman', 'ferryman', 'aldo'].forEach((name, i) => drawPortrait(s.ctx, name, 2 + i * 53, 2));
  return s.canvas;
}

/** Play the real reveal and keep the frames `ages` ticks after the harbor_drain cue. */
export function revealFrames(ages) {
  const state = stateFor(CITY, { phase: 'changed', at: [120, 664] });
  delete state.flags['calavero.changed_reveal_seen'];
  const view = createViewState();
  const frames = [];
  let age = null;
  for (let i = 0; i < 4000 && frames.length < ages.length; i++) {
    const { wait } = state.script ?? {};
    const events = step(state, world, wait?.type === 'say' ? { interact: i % 2 === 0 } : {});
    if (events.some((e) => e.id === 'harbor_drain')) age = 0;
    else if (age !== null) age++;
    if (state.script?.stack[0]?.id === REVEAL && ages.includes(age)) frames.push(draw(state, { view, settled: false }));
  }
  return frames;
}

/** Cheryl at a valve, `age` ticks after pulling it. */
export function valveFrame(valve, reach, { age = 12, controls = {} } = {}) {
  const id = `${VAULT}.${valve}`;
  const entity = worldModule.getRoom(world, VAULT, 'changed').entities.find((e) => e.id === id);
  const [x, y] = entity.reach[reach];
  const state = stateFor(VAULT, { phase: 'changed', at: [x, y, ['up', 'down', 'right', 'left'][reach]], controls });
  const view = createViewState();
  draw(state, { view });
  if (age === null) return draw(state, { view, settled: false });
  step(state, world, {});
  step(state, world, { interact: true });
  draw(state, { view, settled: false });
  for (let i = 0; i < age; i++) { step(state, world, {}); draw(state, { view, settled: false }); }
  return draw(state, { view, settled: false });
}

const map = (phase) => () => {
  const state = stateFor(CITY, { phase, at: [856, 936], patch: { mode: 'notebook' } });
  state.ui.noteTab = 'map';
  return draw(state);
};

const LEVEL = { 'selenostat.pillar_a': 40, 'selenostat.pillar_b': 40, 'selenostat.pillar_c': 40 };
const VIEWS = {
  models,
  residents,
  'lane-terraces': screen(CITY, { at: [184, 480] }),
  'lane-conservatory': screen(CITY, { at: [216, 420] }),
  'lane-lower': screen(CITY, { at: [200, 552] }),
  'lane-east': screen(CITY, { at: [392, 632, 'left'] }),
  'lane-saved': screen(CITY, { phase: 'saved', at: [184, 480] }),
  'lane-changed': screen(CITY, { phase: 'changed', at: [184, 480] }),
  'market-north': screen(CITY, { at: [840, 420] }),
  'market-west': screen(CITY, { at: [640, 520, 'right'] }),
  'market-centre': screen(CITY, { at: [752, 584] }),
  'market-east': screen(CITY, { at: [960, 560, 'left'] }),
  'market-saved': screen(CITY, { phase: 'saved', at: [752, 584] }),
  'market-changed': screen(CITY, { phase: 'changed', at: [752, 584] }),
  'map-normal': map('normal'),
  'map-changed': map('changed'),
  'map-saved': map('saved'),
  drain: () => sheet(revealFrames([8, 36, 50, 62, 67, 71, 80, 125])),
  'valves-reach': () => sheet(['valve_l', 'valve_m', 'valve_r'].flatMap((v) => [0, 1, 2, 3].map((r) => valveFrame(v, r))), 4),
  'valve-pull': () => sheet([null, 4, 12, 24].map((age) => valveFrame('valve_m', 0, { age, controls: { 'selenostat.pillar_a': 40, 'selenostat.pillar_b': 40, 'selenostat.pillar_c': 40 } }))),
  'valve-reject': () => sheet([2, 6, 10, 30].map((age) => valveFrame('valve_m', 0, { age }))),
  'valve-latched': () => draw(stateFor(VAULT, { phase: 'changed', at: [248, 248, 'up'], controls: LEVEL, flags: flagsOf(['selenostat.act3_hydraulic_locked']) })),
  jokes: () => sheet(['normal', 'saved'].flatMap((phase) => [[1360, 672], [608, 472], [1056, 1080]].map((at) => draw(stateFor(CITY, { phase, at })))), 3),
  // Contact sheets of the views above.
  streets: () => sheet(['normal', 'saved'].flatMap((phase) => ['lane-terraces', 'market-centre', 'map-normal'].map((name) => VIEWS[phase === 'saved' ? name.replace(/-\w+$/, '-saved') : name]())), 3),
  'residents-jokes': () => crop(sheet([VIEWS.jokes(), residents()], 1), 0, 0, 1160, 624),
};

function main() {
  setCanvasFactory(createPixelCanvas);
  configureRenderer({ ...worldModule, layout });
  const wanted = process.argv.slice(2);
  const scale = wanted[0] === '--scale' ? Number(wanted.splice(0, 2)[1]) : 1;
  for (const name of wanted) if (!Object.hasOwn(VIEWS, name)) throw new Error(`No view "${name}". Try: ${Object.keys(VIEWS).join(' ')}`);
  for (const [name, view] of Object.entries(VIEWS)) {
    if (!wanted.length || wanted.includes(name)) console.log(writePNG(`out/ad-${name}.png`, view(), scale));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
