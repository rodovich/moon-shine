// Play both instrument close-ups by intents and save their key states as 1x PNGs, with a sheet of them all.
//   node tools/render-stages.js [folder]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { nextStageMove } from './stage-solvers.mjs';
import { CONTENT } from '../src/data/index.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { createState } from '../src/engine/state.js';
import * as uiLayout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { configureRenderer, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';

const folder = process.argv[2] ?? 'out/stages';
setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout: uiLayout });
const world = worldModule.createWorld(CONTENT);
const shots = [];

function play(script, options, setUp) {
  const state = createState(world, { startMode: 'play', seed: 74, ...options });
  setUp(state);
  startScript({ state, world, events: [] }, script);
  const tick = (intents = {}) => step(state, world, intents);
  const idle = (ticks) => { for (let i = 0; i < ticks; i++) tick(); };
  const press = ({ move }) => { tick(move ? { move } : { interact: true }); tick(); };
  const speaks = () => state.script?.wait?.type === 'say';
  return {
    state, idle,
    press: (intent) => press(intent),
    next: (goal) => { const move = nextStageMove(state.script.stage, goal); if (move) press(move); else tick(); },
    toStage() { while (!state.script.stage) { if (speaks()) press({}); else tick(); } idle(24); },
    /** Let the line now being spoken finish. */
    listen() { while (!speaks()) tick(); while (!state.script.dialog.done) tick(); },
    shot(name) {
      const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
      render(ctx, state, world);
      shots.push(canvas);
      console.log(writePNG(`${folder}/${shots.length}-${name}.png`, canvas));
    },
  };
}

const linen = play('calavero.archive_cabinet.look', { room: 'calavero.city', spawn: 'from_p3' }, (s) => {
  s.flags['calavero.archive_open'] = true;
  s.flags['calavero.archive_cabinet_open'] = true;
});
linen.toStage();
linen.shot('linen-mirrored');
linen.next(); // over it goes, one slide up and two across from home
linen.next();
linen.shot('linen-near-aligned');
while (linen.state.script.stage.data.alignedTicks === null) linen.next();
linen.idle(18);
linen.shot('linen-aligned');
while (linen.state.script.stage) linen.next();
linen.listen();
linen.press({});
linen.listen();
linen.shot('linen-cheryl');

const eye = play('calavero.azimuth_mirror.turn', { room: 'calavero.belfry', spawn: 'from_r04' }, (s) => { s.cityPhase = 'changed'; });
eye.toStage();
eye.shot('eye-detent-1');
while (eye.state.script.stage) eye.next(3);
eye.listen();
eye.shot('eye-detent-3-nina');

const GAP = 6;
const sheet = createSurface(VIEW_W * 2 + GAP * 3, Math.ceil(shots.length / 2) * (VIEW_H + GAP) + GAP);
sheet.ctx.fillStyle = '#1b1638';
sheet.ctx.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
shots.forEach((canvas, i) => sheet.ctx.drawImage(canvas, GAP + (i % 2) * (VIEW_W + GAP), GAP + (i >> 1) * (VIEW_H + GAP)));
console.log(writePNG(`${folder}/sheet.png`, sheet.canvas));
