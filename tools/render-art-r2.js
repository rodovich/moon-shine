// Render the second round of art direction (issues 38, 40, 41 and 42) to out/r2-*.png, as the player sees it.
//   node tools/render-art-r2.js [--scale n] [name ...]
import { pathToFileURL } from 'node:url';
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { CONTENT } from '../src/data/index.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { drawText, measureText } from '../src/gfx/font.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';

const CITY = 'calavero.city';
const U01 = 'selenostat.u01';
const U02 = 'selenostat.u02';
const flagsOf = (names) => Object.fromEntries(names.map((name) => [name, true]));
const SEEN = flagsOf(['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.tourist_moved', 'calavero.first_descent_seen', 'selenostat.bottle_seen']);
const CORKED = flagsOf(['calavero.clapper_given']);
const PHASES = ['normal', 'changed', 'saved'];
export const ACT2 = ['aux_power_on', 'telemetry_on', 'ballast_ready'].map((n) => `selenostat.act2_${n}`);
export const ACT3 = ['optical', 'acoustic', 'hydraulic'].map((n) => `selenostat.act3_${n}_locked`);

const world = worldModule.createWorld(CONTENT);

/** One frame with Cheryl at `at`, after the district banner has gone. */
export function shot(room, { phase = 'normal', at: [x, y, facing = 'down'], flags = {}, tick = 1200, ui = false, screen = {}, script = null }) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase: phase, tick, mode: ui ? 'play' : 'script', script });
  Object.assign(state.flags, SEEN, flags);
  Object.assign(state.screen, screen);
  Object.assign(state.cheryl, { x, y, facing });
  const view = createViewState();
  const s = createSurface(VIEW_W, VIEW_H);
  render(s.ctx, { ...state, tick: tick - 260 }, world, view);
  render(s.ctx, state, world, view);
  return s.canvas;
}

function crop(picture, x, y, w, h) {
  const s = createSurface(w, h);
  s.ctx.drawImage(picture, x, y, w, h, 0, 0, w, h);
  return s.canvas;
}

/** Part of a room at 1x: `box` is [x, y, w, h] in room pixels, all of it in view from `at`. */
function detail(room, options, [x, y, w, h]) {
  const { width, height } = { width: world.rooms[room].ground[0].length * 16, height: world.rooms[room].ground.length * 16 };
  const cam = (at, view, size) => Math.max(0, Math.min(size - view, Math.round(at - view / 2)));
  return crop(shot(room, options), x - cam(options.at[0], VIEW_W, width), y - cam(options.at[1], VIEW_H, height), w, h);
}

/** Paste captioned pictures in rows: `[[caption, picture], ...]` per row. */
function sheet(rows) {
  const gap = 6;
  const label = 11;
  const room = ([caption, p]) => Math.max(p.width, measureText(caption)) + gap;
  const widths = rows.map((row) => row.reduce((n, item) => n + room(item), gap));
  const heights = rows.map((row) => Math.max(...row.map(([, p]) => p.height)) + label + gap);
  const s = createSurface(Math.max(...widths), heights.reduce((a, b) => a + b, gap));
  s.ctx.fillStyle = '#120d20';
  s.ctx.fillRect(0, 0, s.width, s.height);
  let y = gap;
  rows.forEach((row, r) => {
    let x = gap;
    for (const [caption, picture] of row) {
      drawText(s.ctx, caption, x, y, '#fff3d6');
      s.ctx.drawImage(picture, x, y + label);
      x += room([caption, picture]);
    }
    y += heights[r];
  });
  return s.canvas;
}

// Two moments of each phase: inside the fourteen-second pulse, and well after it.
const PULSED = 840 * 2 + 30;
const QUIET = 840 * 2 + 400;
const MOMENTS = PHASES.flatMap((phase) => [[`${phase}, pulse`, phase, PULSED], [`${phase}, between`, phase, QUIET]]);
const moments = (at, box, flags = {}) => MOMENTS.map(([caption, phase, tick]) => [caption, detail(CITY, { phase, at, tick, flags }, box)]);

const HATCH = [184, 72, 'up'];
const BOARD = [24, 184, 'left'];
const FIVE = [
  ['Act 2 start', 'normal', []], ['AUX and TEL', 'normal', ACT2.slice(0, 2)], ['Act 2 ready', 'normal', ACT2],
  ['lockdown', 'changed', ACT2], ['optical locked', 'changed', [...ACT2, ACT3[0]]], ['all locked', 'changed', [...ACT2, ...ACT3]],
];
const five = (room, at, box) => FIVE.map(([caption, phase, names]) => {
  const options = { phase, at, flags: flagsOf(names), tick: 1244 };
  return [caption, box ? detail(room, options, box) : shot(room, options)];
});

const inPhases = (at, extra = {}) => PHASES.map((phase) => [phase, shot(CITY, { phase, at, ...extra })]);
const PS = { by: 'terrace.margo', name: 'Aunt Margo', done: true, lines: ['P.S. If the floor swallows it, give the big brass', 'lever downstairs a tug. Love, M.'] };
const overlay = (name, overlayTick, script = null) => shot('terrace.r00', { phase: 'saved', at: [64, 120], screen: { overlay: name, overlayTick }, script });
const payoffTalk = () => overlay('moonshine_payoff', 60, {
  stack: [], wait: { type: 'say' }, dialog: PS, choice: null,
});

const VIEWS = {
  // 38
  props: () => sheet([
    moments([200, 490], [128, 384, 88, 112]),
    moments([680, 540], [628, 478, 72, 52]),
    moments([752, 590], [712, 500, 80, 72]),
    moments([600, 470], [528, 380, 128, 84]),
    moments([504, 900], [476, 826, 60, 76]),
    moments([504, 900], [476, 826, 60, 76], CORKED),
  ]),
  market: () => sheet([inPhases([632, 480])]),
  clocks: () => sheet([inPhases([200, 480]), [0, 35, 69, 104].map((t) => [`changed +${t}`, detail(CITY, { phase: 'changed', at: [200, 490], tick: 1244 + t }, [128, 384, 88, 112])])]),
  tavern: () => sheet([[['before the cork', shot(CITY, { at: [472, 872], tick: PULSED })], ['after it', shot(CITY, { at: [472, 872], tick: PULSED, flags: CORKED })], ['saved', shot(CITY, { phase: 'saved', at: [472, 872], tick: PULSED, flags: CORKED })]]]),
  // 40
  'u01-hatch': () => { const all = five(U01, HATCH); return sheet([all.slice(0, 3), all.slice(3)]); },
  'u01-board': () => { const all = five(U01, BOARD); return sheet([all.slice(0, 3), all.slice(3)]); },
  board: () => sheet([five(U01, [120, 184], [0, 148, 60, 60]), five(U01, BOARD, [0, 148, 60, 60])]),
  u02: () => sheet([[['before', shot(U02, { at: [232, 168, 'up'] })], ['lockdown', shot(U02, { phase: 'changed', at: [232, 168, 'up'] })]],
    [['one lock', shot(U02, { phase: 'changed', at: [232, 168, 'up'], flags: flagsOf([ACT3[1]]) })], ['all locks', shot(U02, { phase: 'changed', at: [232, 168, 'up'], flags: flagsOf(ACT3) })]]]),
  // 41
  boats: () => sheet([inPhases([856, 922]), inPhases([1080, 1050]), inPhases([1360, 922])]),
  waterline: () => sheet([[['x 600, quay', shot(CITY, { phase: 'changed', at: [600, 912] })], ['x 640, sea-bed', shot(CITY, { phase: 'changed', at: [640, 1040] })]],
    [['x 1330, sea-bed', shot(CITY, { phase: 'changed', at: [1330, 1010] })], ['south edge', shot(CITY, { phase: 'changed', at: [860, 1080] })]]]),
  hulls: () => sheet(PHASES.map((phase) => [['Bella Fortuna', [856, 946], [784, 954, 92, 98]], ['teal', [1080, 1050], [1090, 946, 92, 80]], ['ochre', [1360, 940], [1314, 942, 92, 104]]]
    .map(([name, at, box]) => [`${name}, ${phase}`, detail(CITY, { phase, at: phase === 'changed' ? [at[0], 1010] : at }, box)]))),
  shores: () => sheet([[['x 600', detail(CITY, { phase: 'changed', at: [640, 1040] }, [540, 950, 180, 180])], ['x 1330', detail(CITY, { phase: 'changed', at: [1330, 1010] }, [1290, 940, 180, 170])]]]),
  // 42
  bottles: () => sheet([
    [['opening', crop(overlay('bottle_reveal', 40), 84, 14, 216, 188)], ['Hatch #0', detail(U01, { at: HATCH }, [136, 16, 96, 70])],
      ['finale', crop(overlay('moonshine_payoff', 60), 36, 2, 316, 188)], ['toast', crop(overlay('moonlit_toast', 33), 292, 70, 92, 76)]],
  ]),
  payoff: () => sheet([[['before a word', overlay('moonshine_payoff', 60)], ['the P.S.', payoffTalk()]]]),
  toast: () => sheet([[['toast', overlay('moonlit_toast', 33)]]]),
};

function main() {
  setCanvasFactory(createPixelCanvas);
  configureRenderer({ ...worldModule, layout });
  const wanted = process.argv.slice(2);
  const scale = wanted[0] === '--scale' ? Number(wanted.splice(0, 2)[1]) : 1;
  for (const name of wanted) if (!Object.hasOwn(VIEWS, name)) throw new Error(`No view "${name}". Try: ${Object.keys(VIEWS).join(' ')}`);
  for (const [name, view] of Object.entries(VIEWS)) {
    if (!wanted.length || wanted.includes(name)) console.log(writePNG(`out/r2-${name}.png`, view(), scale));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
