// A 1x proof sheet of the Act 0 opening, "The Second Glass": out/second-glass.png, and each frame on its own.
// Usage: node tools/render-second-glass.js [scale]
// Every frame is the real renderer's, from a game played through intents alone.
import { mkdirSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { isReady, settledBox } from '../src/engine/cold-box.js';
import * as uiLayout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { drawText } from '../src/gfx/font.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { createDriver } from '../tests/helpers/driver.js';
import { T, use, walkThrough } from '../tests/helpers/story.js';
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout: uiLayout });
const world = worldModule.createWorld(CONTENT);
const d = createDriver(world, { seed: 74 });
const view = createViewState();
const shots = [];

function shoot(label) {
  const { canvas, ctx } = createSurface(VIEW_W, VIEW_H);
  render(ctx, d.state, world, view);
  shots.push([label, canvas]);
}
const say = (pattern) => {
  const shown = () => d.state.script?.dialog?.pages.flat().join(' ') ?? '';
  for (let i = 0; !pattern.test(shown()); i++) {
    if (i > 4000) throw new Error(`never said: ${pattern}`);
    const { wait, stage } = d.state.script ?? {};
    if (stage) d.playStage();
    else if (wait?.type === 'say') d.confirm();
    else d.tick();
  }
  while (!d.state.script.dialog.done) d.tick();
};
const finishLine = () => { while (d.state.script?.wait?.type === 'say') d.confirm(); };
const typed = () => { while (!d.state.script.dialog.done) d.tick(); };
const box = () => { d.interact(T + 'garden_coldbox'); d.read(({ id }) => id === 'cold_box'); };
const overlayAt = (name, tick) => d.until(() => d.state.screen.overlay === name && d.state.screen.overlayTick >= tick, undefined, name);

d.start();
say(/Thirty years/);
shoot('1a  Arrival, line 1');
finishLine();
say(/passed in March/);
shoot('1b  Line 2: the bottle, under glass');
d.read();
d.walkTo([264, 136]);
d.idle(70);
shoot('1c  Terrace: her glass on the letter');
d.interact(T + 'garden_coldbox');
d.until(() => d.state.script?.stage?.data.level < -20, undefined, 'the duck');
shoot('2a  Lid up: it ducks');
say(/avoided by experts/);
shoot('2b  Sunk: nothing to press yet, nothing shown');
finishLine();
say(/Is that the box/);
shoot('2c  The neighbor, unprompted');
d.read();
d.interact(T + 'margo_glass');
say(/one glass for you, one for me/);
shoot('3a  The letter: one for you, one for me');
d.read();
walkThrough(d, T + 'pruning_shears');
box();
d.weigh('margo_glass');
typed();
shoot("4a  Margo's glass: jams high");
d.read(({ id }) => id === 'cold_box');
d.weigh('pruning_shears');
typed();
shoot('4b  The shears: worse');
d.read();
use(d, 'terrace.pruning_shears', T + 'trellis_vine');
d.interact(T + 'laundry_pulley');
d.idle(16);
shoot('3b  The basket comes down the wire');
d.read();
box();
d.weigh('cheryl_glass');
typed();
shoot('4c  Her glass, empty: an inch short');
d.read(({ id }) => id === 'cold_box');
d.stepBack();
d.read();
d.interact(T + 'catch_basin'); // empty-handed
say(/perfectly good tap/);
shoot('3c  Bird bath, with the glass in the satchel');
d.read();
d.walkTo([408, 136]);
d.tap(1, 0);
d.idle(2);
shoot('3d  The tap offers to fill it');
walkThrough(d, T + 'terrace_tap');
d.interact(T + 'garden_coldbox');
d.idle(3);
shoot('4d  Opening again: a few ticks, and no tray yet');
d.until(() => isReady(d.state.script.stage.data), undefined, 'the box');
shoot('4e  Settled: the tray and the keys');
d.weigh('cheryl_glass');
d.idle(4);
say(/worn ring/);
shoot('4f  Her glass, full: dead level');
if (settledBox(d.state).level !== 0) throw new Error('not level');
finishLine();
overlayAt('bottle_reveal', 48);
shoot('5a  Through the notch');
overlayAt('shaft_view', 14);
shoot('5b  Gone: bottle AND glass, and an empty hand');
overlayAt('shaft_view', 50);
shoot('5c  Down the 1866 shaft');
say(/just took the bottle/);
shoot('6a  Shutter slammed: what she has lost');
finishLine();
const gate = () => d.state.npcStates['terrace.r00.terrace_gate'] ?? {};
const gateAt = (anim, age) => d.until(() => gate().anim === anim && d.state.tick - gate().animTick >= age, undefined, anim);
gateAt('jolt', 22);
shoot('6b  The jolt runs down the steps');
gateAt('chain_snap', 6);
shoot('6c  The chain goes');
gateAt('chain_snap', 17);
shoot('6d  The gate swings');
gateAt('chain_snap', 70);
if (d.state.script.dialog) throw new Error('something is said over the gate');
shoot('6e  Open, and held');
say(/quiet afternoon/);
shoot('6f  So much for that');
d.read();
d.interact(T + 'city_door');
say(/headed downhill/);
shoot('7a  Calavero: one line');

const COLS = 3, PAD = 6, HEAD = 12;
const rows = Math.ceil(shots.length / COLS);
const sheet = createSurface(COLS * (VIEW_W + PAD) + PAD, rows * (VIEW_H + HEAD + PAD) + PAD);
sheet.ctx.fillStyle = '#191338';
sheet.ctx.fillRect(0, 0, sheet.width, sheet.height);
mkdirSync('out/second-glass', { recursive: true });
shots.sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([label, canvas], i) => {
  const [x, y] = [PAD + (i % COLS) * (VIEW_W + PAD), PAD + Math.floor(i / COLS) * (VIEW_H + HEAD + PAD)];
  drawText(sheet.ctx, label, x + 1, y + 1, '#ffe9a8');
  sheet.ctx.drawImage(canvas, x, y + HEAD);
  writePNG(`out/second-glass/${label.split(' ')[0]}.png`, canvas, 2);
});
console.log(writePNG('out/second-glass.png', sheet.canvas, Number(process.argv[2] ?? 1)));
