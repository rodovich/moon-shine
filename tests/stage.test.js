import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput, keyDown, keyUp, takeIntents } from '../src/engine/input.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { getStage, hasStage, registerStage } from '../src/engine/stages.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { hitTestUI } from '../src/engine/ui-layout.js';
import { createWorld } from '../src/engine/world.js';
import { registerStageOverlay, render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { testContent } from './helpers/fixture.js';

const ID = 'test.closeup';
const definition = {
  init: () => ({ moves: [], clicks: [], confirms: 0 }),
  step(data, { nav, click, interact }, { sfx }) {
    if (nav.x || nav.y) data.moves.push(nav);
    if (click) {
      data.clicks.push(click);
      sfx('ui_move');
    }
    if (interact) {
      data.confirms++;
      return { outcome: 'done' };
    }
    return null;
  },
};
registerStage(ID, definition);

const closeup = {
  stage: ID,
  on: { done: [{ set: 'done' }], back: [{ set: 'back' }] },
};
const confirm = { interact: true };
const tap = { x: 91, y: 63 };
const mute = { x: 358, y: 4 };

function play(steps = [closeup, { set: 'after' }]) {
  const content = testContent();
  content.scripts['test.stage'] = steps;
  const world = createWorld(content);
  const state = createState(world, { startMode: 'play' });
  startScript({ state, world, events: [] }, 'test.stage');
  return { state, world, tick: (intents) => step(state, world, intents) };
}

test('a stage opens after dialog and blocks physical keys held on entry until release', () => {
  const { state, tick } = play([{ say: 'Ready?' }, closeup]);
  const input = createInput();
  const frame = () => tick(takeIntents(input));
  keyDown(input, { code: 'ArrowLeft' });
  keyDown(input, { code: 'ArrowRight' });
  keyDown(input, { code: 'ArrowUp' });
  for (let i = 0; i < 2; i++) {
    keyDown(input, { code: 'KeyZ' });
    frame();
  }

  assert.equal(hasStage(ID), true);
  assert.equal(getStage(ID), definition);
  const { stage, wait, dialog } = state.script;
  assert.deepEqual(wait, { type: 'stage', id: ID });
  assert.equal(dialog, null);
  assert.equal(state.screen.overlay, `stage:${ID}`);
  assert.equal(stage.tick, 0);
  assert.equal(stage.guardTicks, 20);
  keyUp(input, 'ArrowLeft');
  for (let i = 0; i < 40; i++) frame();
  assert.deepEqual(stage.data.moves, []);
  keyUp(input, 'ArrowRight');
  keyDown(input, { code: 'ArrowRight' });
  frame();
  for (let i = 0; i < 24; i++) frame();
  assert.deepEqual(stage.data.moves, [{ x: 1, y: 0 }, { x: 1, y: 0 }]);
});

test('the first 20 confirms are ignored, then done branches and clears the stage', () => {
  const { state, tick } = play();
  const { stage } = state.script;
  assert.equal(stage.held, null);
  for (let i = 0; i < 20; i++) assert.deepEqual(tick(confirm), []);
  assert.equal(stage.tick, 20);
  assert.equal(stage.data.confirms, 0);
  const events = tick(confirm);
  assert.equal(stage.data.confirms, 1);
  assert.deepEqual(state.flags, { done: true, after: true });
  assert.equal(state.screen.overlay, null);
  assert.equal(state.script, null);
  assert.equal(state.mode, 'play');
  assert.deepEqual(events, [{ type: 'save' }]);
});

test('Esc takes the back branch during the guard with the stage already cleared', () => {
  const { state, tick } = play([{
    ...closeup,
    on: { ...closeup.on, back: [{ set: 'back' }, { say: 'Back at the room.' }] },
  }]);
  tick({ cancel: true, interact: true });
  assert.deepEqual(state.flags, { back: true });
  assert.equal(state.script.stage, null);
  assert.equal(state.screen.overlay, null);
  assert.deepEqual(state.script.wait, { type: 'say', left: null });
  assert.equal(state.script.dialog.shown, 0);
});

test('a stage can handle Esc and choose a custom branch', () => {
  const id = 'test.custom_cancel';
  registerStage(id, {
    init: () => ({ overview: false }),
    handlesCancel: true,
    step(data, { cancel }) {
      if (!cancel) return null;
      if (data.overview) return { outcome: 'leave' };
      data.overview = true;
      return null;
    },
  });
  const { state, tick } = play([{ stage: id, on: { leave: [{ set: 'left' }] } }]);
  tick({ cancel: true });
  assert.equal(state.script.stage.data.overview, true);
  tick({ cancel: true });
  assert.deepEqual(state.flags, { left: true });
});

test('stage taps pass through the HUD and dialog areas except for mute', () => {
  const { state, world, tick } = play();
  const formerDialog = { x: 100, y: 155 };
  assert.equal(hitTestUI(tap.x, tap.y, state, world), null);
  assert.equal(hitTestUI(mute.x, mute.y, state, world).id, 'mute');
  assert.deepEqual(tick({ click: mute }), []);
  assert.deepEqual(tick({ click: tap }), [{ type: 'sfx', id: 'ui_move' }]);
  tick({ click: formerDialog });
  assert.deepEqual(state.script.stage.data.clicks, [tap, formerDialog]);
});

test('same-tick checkpoints skip active stages, and explicit saves resume deterministically', () => {
  const { state, tick, world } = play([{ wait: 1 }, { wait: 0, save: true }, closeup]);
  assert.deepEqual(tick({ move: { x: -1, y: 0 } }), []);
  assert.deepEqual(tick({ move: { x: -1, y: 0 }, click: tap }), [{ type: 'sfx', id: 'ui_move' }]);
  const resumed = deserialize(serialize(state), world);
  assert.ok(resumed);
  resumed.ui.inputMode = state.ui.inputMode; // not saved: the page carries it over
  assert.deepEqual(resumed, state);
  const inputs = [{}, { move: { x: 0, y: 1 } }, { click: mute }, ...Array(20).fill(confirm)];
  for (const input of inputs) {
    assert.deepEqual(step(resumed, world, input), tick(input));
    assert.deepEqual(resumed, state);
  }
  assert.deepEqual(resumed.flags, { done: true });
});

test('render calls the registered painter and shows mute over the stage without changing state', () => {
  setCanvasFactory(createPixelCanvas);
  const { state, world } = play();
  const { ctx } = createSurface(VIEW_W, VIEW_H);
  let painted = false;
  registerStageOverlay(ID, (context, stage, game, content) => {
    assert.equal(context, ctx);
    assert.equal(stage, state.script.stage);
    assert.equal(game, state);
    assert.equal(content, world);
    context.fillStyle = '#ff00ff';
    context.fillRect(0, 0, VIEW_W, VIEW_H);
    painted = true;
  });

  const before = JSON.stringify(state);
  render(ctx, state, world);
  const pixel = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  assert.equal(painted, true);
  assert.equal(JSON.stringify(state), before);
  assert.deepEqual(pixel(320, 15), [255, 0, 255, 255], 'no play HUD');
  assert.deepEqual(pixel(100, 160), [255, 0, 255, 255], 'no dialog');
  assert.notDeepEqual(pixel(369, 15), [255, 0, 255, 255], 'mute is visible');
});
