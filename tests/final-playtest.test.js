// What the last two blind playtests saw go wrong with taps, pictures and what hides what.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { createState } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { SPRITES } from '../src/gfx/sprites.js';
import { getPortrait, portraitFor } from '../src/gfx/portraits.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const { buildCollisionGrid, cameraFor, createWorld, currentRoom, findEntity, isBodyFree, targetAt } = worldModule;
const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const [U02, U06, U07] = ['u02', 'u06', 'u07'].map((slug) => 'selenostat.' + slug);

function play(room, { cityPhase = 'changed', flags = [], ...at } = {}) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase });
  Object.assign(state.cheryl, at);
  for (const flag of flags) state.flags[flag] = true;
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map(({ id }) => id);
  return state;
}

test('in U06 a tap on the hub of a red wheel turns that valve, and so does one on its letter', () => {
  for (const letter of ['l', 'm', 'r']) {
    const id = `${U06}.valve_${letter}`;
    const valve = findEntity(play(U06), world, id);
    const [wheel, plaque] = propsFor(valve, play(U06));
    const { ax, ay, w } = SPRITES[wheel.name];
    // The wheel fills the top 24 rows of its sprite. The letter is a sprite of its own.
    const hub = [wheel.x - ax + (w >> 1), wheel.y - ay + 12];
    const tab = SPRITES[plaque.name];
    const letterAt = [plaque.x - tab.ax + (tab.w >> 1), plaque.y - tab.ay + (tab.h >> 1)];
    for (const [wx, wy] of [hub, [hub[0] - 11, hub[1]], [hub[0], hub[1] - 9], letterAt]) {
      const state = play(U06, { x: valve.x - 40, y: valve.y + 40 });
      const camera = cameraFor(state, world);
      assert.equal(targetAt(state, world, wx, wy)?.id, id, `${wx},${wy}`);
      step(state, world, { click: { x: Math.round(wx - camera.x), y: Math.round(wy - camera.y) } });
      assert.equal(state.path?.target, id);
      for (let i = 0; i < 300 && state.mode === 'play'; i++) step(state, world, {});
      assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', id]);
    }
  }
});

test('the King Tide gauge on the wall of U07 comes out of the red when the sea calms', () => {
  const picture = (...flags) => propsFor(findEntity(play(U07), world, `${U07}.east_pier_plaque`), play(U07, { flags }))[0].name;
  assert.equal(picture(), 'tide_gauge');
  assert.equal(picture('selenostat.vernier_aligned'), 'tide_gauge_calm');
  assert.equal(picture('selenostat.act3_complete'), 'tide_gauge_calm');
});

test('the three lamps under the forks of U02 are lettered, and only from the Change on', () => {
  const shot = (cityPhase) => {
    const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
    const state = play(U02, { cityPhase, x: 216, y: 290 });
    render(ctx, state, world, { ...createViewState(), room: U02, bannerTick: -999 });
    const camera = cameraFor(state, world);
    return [128, 216, 304].map((x) => canvas.getContext('2d').getImageData(x - 3 - camera.x, 185 - camera.y, 7, 9).data.join());
  };
  const [lettered, bare] = [shot('changed'), shot('normal')];
  assert.equal(new Set(lettered).size, 3, 'three different letters');
  lettered.forEach((plate, i) => assert.notEqual(plate, bare[i]));
  assert.equal(SPRITES.lock_letter.frames, 3);
});

test('the barber looks at ease in every line after the coil is out, and only then', () => {
  assert.equal(portraitFor('barber', 'calm'), 'barber_calm');
  // The floating scissors are all in the strip to the right of his head.
  const beside = (name) => getPortrait(name).getContext('2d').getImageData(38, 14, 8, 11).data.join();
  assert.notEqual(beside('barber'), beside('barber_calm'));
  const heard = (setup, id = 'calavero.barber') => {
    const state = play(CITY, { ...setup });
    const barber = findEntity(state, world, id);
    Object.assign(state.cheryl, { x: 328, y: id === 'calavero.barber' ? 664 : 632, facing: 'up' });
    assert.ok(barber);
    const moods = [];
    step(state, world, { interact: true });
    for (let i = 0; i < 4000 && state.mode === 'script'; i++) {
      const { dialog } = state.script;
      if (dialog?.by === 'calavero.barber') moods.push([Boolean(state.flags['calavero.coil_taken']), dialog.mood ?? null].join());
      step(state, world, { interact: i % 2 === 0 });
    }
    return [...new Set(moods)];
  };
  const seen = { 'calavero.arrival_seen': true };
  for (const cityPhase of ['normal', 'changed', 'saved']) {
    assert.deepEqual(heard({ cityPhase, flags: [...Object.keys(seen), 'calavero.coil_taken'] }), ['true,calm'], cityPhase);
  }
  assert.deepEqual(heard({ cityPhase: 'normal' }), ['false,']);
  assert.deepEqual(heard({ cityPhase: 'normal' }, 'calavero.city.barber_mirror'), ['false,', 'true,calm'], 'from the tug on');
});

/** Every place in a box where she can stand, on a 2 px grid. */
function* standable(state, [x0, y0, x1, y1]) {
  const grid = buildCollisionGrid(currentRoom(state, world), state, world);
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) if (isBodyFree(grid, x, y)) yield [x, y];
}
const boxOf = (name, x, y) => { const { w, h, ax, ay } = SPRITES[name]; return { left: x - ax, top: y - ay, right: x - ax + w, bottom: y - ay + h }; };

test('nobody walks out of sight behind the 40 BAR sign, or stands half inside the Vernier Console', () => {
  const vault = play(U06);
  const sign = findEntity(vault, world, `${U06}.arch_gauge_board`);
  const board = boxOf('arch_gauge_board', sign.x, sign.y);
  let behind = 0;
  for (const [x, y] of standable(vault, [120, 100, 216, 200])) {
    const her = boxOf('cheryl_down', x, y);
    if (y >= sign.y || x <= board.left || x >= board.right || y < board.top) continue; // in front, to one side, or clear of it
    assert.ok(board.top - her.top >= 12, `head and shoulders clear of it at ${x},${y}`);
    behind++;
  }
  assert.ok(behind > 0, 'she can still go behind it');

  const core = play(U07);
  const desk = findEntity(core, world, `${U07}.vernier_console`);
  const base = boxOf('vernier_console', desk.x, desk.y);
  for (const [x, y] of standable(core, [220, 236, 360, 279])) {
    assert.ok(x + 4 <= base.left || x - 4 >= base.right, `not behind its base at ${x},${y}`);
  }
});

test('from the north, nobody stands on the bars of the Annex gate or in the doorway behind it', () => {
  for (const flags of [[], ['calavero.archive_open']]) {
    const state = play(CITY, { cityPhase: 'normal', flags });
    const gate = boxOf('archive_door', 160, 616);
    for (const [x, y] of standable(state, [120, 560, 200, 626])) {
      const isOver = x > gate.left + 2 && x < gate.right - 2 && y > gate.top + 2 && y < gate.bottom;
      assert.ok(!isOver, `${x},${y}`);
    }
    Object.assign(state.cheryl, { x: 160, y: 560 });
    for (let i = 0; i < 60; i++) step(state, world, { move: { x: 0, y: 1 } });
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [160, 588]);
  }
});
