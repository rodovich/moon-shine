// Plays the real Act 0 content from the title to the end card, by keyboard alone and by
// clicks alone. Steps follow docs/PUZZLES.md 01-07 and the acceptance list in docs/ACT-0.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { buildCollisionGrid, createWorld, getItem, getRoom, getVisibleEntities, isBodyFree, targetAt } from '../src/engine/world.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import { findPathToEntity } from '../src/engine/pathfinding.js';
import { END_CARD, UI_LAYOUT, notebookLines } from '../src/engine/ui-layout.js';
import { measureText } from '../src/gfx/font.js';
import { createDriver } from './helpers/driver.js';

const world = createWorld(CONTENT);
const T = 'terrace.r00.';
const I = 'terrace.';

function begin(input) {
  const d = createDriver(world, { input, seed: 74 });
  const prompts = new Set();
  const { tick } = d;
  d.tick = (intents) => {
    const events = tick(intents);
    if (d.state.ui.prompt) prompts.add(d.state.ui.prompt);
    return events;
  };
  d.start();
  return {
    d,
    prompts,
    look: (id) => { d.interact(T + id); return d.read().join(' '); },
    use: (item, id) => { d.use(I + item, T + id); return d.read().join(' '); },
    has: (flag) => Boolean(d.state.flags[I + flag]),
  };
}

for (const input of ['keyboard', 'pointer']) {
  test(`Act 0 can be finished by ${input} alone, in the walkthrough order`, () => {
    const { d, look, use, has, prompts } = begin(input);
    assert.match(look('terrace_gate'), /chain/, 'the gate is only scenery so far');
    assert.match(look('porch_table_note'), /high wire/);
    look('rubber_stopper');
    look('watering_can');
    look('pruning_shears');
    assert.match(look('laundry_pulley'), /ambitious fig vine/);
    use('pruning_shears', 'trellis_vine');
    look('laundry_pulley');
    assert.ok(d.state.inventory.includes('terrace.coldbox_key'));
    assert.match(look('garden_coldbox'), /padlock/);
    assert.match(use('coldbox_key', 'garden_coldbox'), /BALLAST RELEASE/);

    assert.match(use('watering_can', 'catch_basin'), /empty/);
    assert.equal(d.state.equippedItem, 'terrace.watering_can');
    use('watering_can', 'terrace_tap');
    assert.match(getItem(world, 'terrace.watering_can', d.state).look, /^Full of water\./);
    assert.match(use('watering_can', 'basin_drain'), /watered the cliff/);
    assert.ok(!has('basin_filled'));
    use('rubber_stopper', 'catch_basin');
    use('watering_can', 'terrace_tap');
    use('watering_can', 'catch_basin');
    assert.ok(has('coldbox_unlatched'));

    const checkpoint = d.save;
    d.interact(`${T}garden_coldbox`);
    const from = d.state.tick - (input === 'keyboard' ? 1 : 0);
    d.read();
    assert.equal(d.state.tick - from, 390);
    assert.notEqual(d.save, checkpoint);
    assert.deepEqual([d.state.mode, d.state.currentRoom, d.state.screen.overlay], ['play', 'terrace.r00', END_CARD]);
    assert.deepEqual([has('act0_complete'), has('terrace_gate_open')], [true, true]);
    assert.deepEqual(d.state.inventory.toSorted(), ['terrace.pruning_shears', 'terrace.watering_can']);
    assert.ok(!d.events.some((e) => e.type === 'room' && e.to !== 'terrace.r00'));

    // The end card survives a reload and leads back to the title.
    d.idle(40);
    if (input === 'keyboard') d.press('interact');
    else d.clickRect(UI_LAYOUT.hud.mute); // the speaker is hidden, and the whole card responds to taps
    d.resume();
    d.idle(40);
    assert.equal(d.state.screen.overlay, END_CARD);
    if (input === 'keyboard') d.press('interact');
    else d.clickRect(UI_LAYOUT.endCard.button);
    d.start();
    assert.deepEqual([d.state.flags, d.state.inventory, d.state.mode], [{}, [], 'play']);

    for (const prompt of prompts) {
      assert.ok(measureText(prompt) <= UI_LAYOUT.prompt.w - 12, `${measureText(prompt)}px: ${prompt}`);
    }
  });

  test(`Act 0 by ${input}: filling the basin before opening the padlock also works`, () => {
    const { d, look, use, has } = begin(input);
    look('watering_can');
    look('rubber_stopper');
    use('rubber_stopper', 'basin_drain');
    use('watering_can', 'terrace_tap');
    use('watering_can', 'basin_drain');
    assert.deepEqual([has('basin_filled'), has('coldbox_unlatched')], [true, false]);
    look('pruning_shears');
    use('pruning_shears', 'trellis_vine');
    look('laundry_pulley');
    use('coldbox_key', 'coldbox_padlock');
    assert.ok(has('coldbox_unlatched'));
    look('garden_coldbox');
    assert.equal(d.state.screen.overlay, END_CARD);
  });
}

test('a save made after a pickup resumes with it, and the pickup stays gone', () => {
  const { d, look } = begin('keyboard');
  look('watering_can');
  const state = deserialize(d.save, world);
  assert.deepEqual(state.inventory, ['terrace.watering_can']);
  const ids = getVisibleEntities(getRoom(world, state.currentRoom), state, world).map((e) => e.id);
  assert.ok(!ids.includes(`${T}watering_can`));
});

test('every terrace entity can be reached and clicked from the start', () => {
  const state = createState(world, { startMode: 'play' });
  const room = getRoom(world, 'terrace.r00');
  const grid = buildCollisionGrid(room, state, world);
  for (const entity of getVisibleEntities(room, state, world)) {
    const path = findPathToEntity(grid, [state.cheryl.x, state.cheryl.y], entity);
    assert.ok(path.reached, entity.id);
    const [x, y] = entity.reach[0];
    assert.deepEqual(path.points.at(-1) ?? [state.cheryl.x, state.cheryl.y], [x, y], entity.id);
    assert.notEqual(targetAt(state, world, x, y)?.id, entity.id, `${entity.id} leaves its reach point clickable`);
  }
  for (const { name: item } of Object.values(world.items)) {
    for (const { name } of room.entities) {
      const prompt = `Use ${item} on ${name}`;
      assert.ok(measureText(prompt) <= UI_LAYOUT.prompt.w - 12, `${measureText(prompt)}px: ${prompt}`);
    }
  }
});

test('the porch note can be clicked across the tabletop', () => {
  const state = createState(world, { startMode: 'play' });
  for (const x of [92, 104, 116]) {
    assert.equal(targetAt(state, world, x, 63)?.id, T + 'porch_table_note');
  }
});

test('notes fit the notebook without scrolling, and replays are identical', () => {
  const { d, look } = begin('pointer');
  look('porch_table_note');
  assert.ok(notebookLines(d.state, world).length <= UI_LAYOUT.notebook.rows);
  const state = createState(world, { seed: 74 });
  for (const intents of d.log) step(state, world, intents);
  assert.equal(serialize(state), serialize(d.state));
});

// --- Client issues 1 and 2 -------------------------------------------------------

/** Walk to a point, then hold a direction until she stops moving. */
function approach(d, from, x, y) {
  d.walkTo(from);
  for (let i = 0; i < 40; i++) d.tick({ move: { x, y } });
  d.tick();
}

test('the tap can be inspected and used from the left, from below and diagonally', () => {
  for (const [from, x, y, facing] of [
    [[396, 136], 1, 0, 'right'], [[424, 172], 0, -1, 'up'], [[396, 164], 1, -1, 'up-right'],
  ]) {
    const { d } = begin('keyboard');
    if (facing !== 'up-right') approach(d, from, x, y);
    else {
      d.walkTo(from);
      for (let i = 0; i < 16; i++) d.tick({ move: { x, y } });
      d.tick();
    }
    assert.equal(d.state.cheryl.facing, facing);
    assert.equal(d.state.ui.focusTarget, `${T}terrace_tap`, facing);
    assert.equal(d.state.ui.prompt, 'Examine Terrace tap');
    d.press('interact');
    assert.match(d.read().join(' '), /working tap/);
  }

  const { d, look, has } = begin('keyboard');
  look('watering_can');
  d.equip('terrace.watering_can');
  approach(d, [424, 172], 0, -1);
  d.press('interact');
  d.read();
  assert.ok(has('watering_can_full'), 'items work from below too');
});

test('the watering can blocks Cheryl and can be picked up from every side', () => {
  for (const [from, x, y, stop] of [
    [[336, 104], -1, 0, 324], [[312, 128], 0, -1, 116], [[312, 76], 0, 1, 92], [[296, 104], 1, 0, 300],
    [[328, 120], -1, -1, null], [[300, 120], 1, -1, null], [[328, 88], -1, 1, null],
  ]) {
    const { d, has } = begin('keyboard');
    d.walkTo(from);
    const where = `from ${from} by ${x},${y}`;
    // On a diagonal she would slide on past it, so stop where a player would: when it is offered.
    for (let i = 0; i < 40 && (stop || d.state.ui.focusTarget !== `${T}watering_can`); i++) {
      d.tick({ move: { x, y } });
      const { cheryl } = d.state;
      assert.ok(Math.abs(cheryl.x - 312) >= 12 || Math.abs(cheryl.y - 104) >= 12, `${where} is inside it`);
    }
    d.tick();
    if (stop) assert.equal(x ? d.state.cheryl.x : d.state.cheryl.y, stop, where);
    assert.equal(d.state.ui.prompt, 'Pick up Tin watering can', where);
    d.press('interact');
    d.read();
    assert.ok(has('got_can'), where);
    // Once taken it is out of the way.
    d.walkTo([312, 104]);
    assert.ok(Math.abs(d.state.cheryl.x - 312) <= 1 && Math.abs(d.state.cheryl.y - 104) <= 1, where);
  }
});

test('the other pickups rest on things she cannot walk through', () => {
  const state = createState(world, { startMode: 'play' });
  const grid = buildCollisionGrid(getRoom(world, 'terrace.r00'), state, world);
  for (const slug of [
    'porch_table_note', 'rubber_stopper', 'watering_can', 'pruning_shears', 'laundry_pulley', 'terrace_tap',
    'catch_basin', 'garden_coldbox', 'terrace_gate', 'fig_planter', 'sea_parapet', 'cottage_door',
  ]) {
    const { x, y } = getRoom(world, 'terrace.r00').entities.find((e) => e.id === T + slug);
    assert.equal(isBodyFree(grid, x, y), false, slug);
  }
});

test('the basin and the cold-box offer the part nearest to her', () => {
  const state = createState(world, { startMode: 'play' });
  for (const [x, y, facing, slug] of [
    [232, 164, 'up', 'basin_drain'], [220, 152, 'right', 'catch_basin'], [232, 140, 'down', 'catch_basin'],
    [344, 204, 'down', 'garden_coldbox'], [360, 204, 'down', 'coldbox_padlock'], [332, 216, 'right', 'garden_coldbox'],
    [296, 100, 'up', 'pruning_shears'], [288, 100, 'up', 'pruning_shears'], [308, 88, 'left', 'fig_planter'],
    [300, 104, 'up-right', 'watering_can'], [308, 92, 'down', 'watering_can'],
  ]) {
    Object.assign(state.cheryl, { x, y, facing });
    step(state, world, {});
    assert.equal(state.ui.focusTarget, T + slug, `${x},${y} ${facing}`);
  }
});

test('lifting the lid from the far side walks Cheryl round, never through the box', () => {
  const { d, look, use } = begin('keyboard');
  for (const slug of ['watering_can', 'rubber_stopper', 'pruning_shears']) look(slug);
  use('rubber_stopper', 'basin_drain');
  use('watering_can', 'terrace_tap');
  use('watering_can', 'basin_drain');
  use('pruning_shears', 'trellis_vine');
  look('laundry_pulley');
  use('coldbox_key', 'coldbox_padlock');
  approach(d, [352, 244], 0, -1);
  assert.equal(d.state.ui.focusTarget, `${T}garden_coldbox`);
  d.press('interact');
  let last = { ...d.state.cheryl };
  for (let i = 0; i < 57; i++) {
    d.tick();
    const { x, y } = d.state.cheryl;
    assert.ok(Math.abs(x - last.x) <= 1.5 && Math.abs(y - last.y) <= 1.5, `jumped at tick ${i}`);
    last = { x, y };
  }
  assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y, d.state.cheryl.facing], [344, 200, 'down']);
  d.read();
  assert.equal(d.state.screen.overlay, END_CARD);
});
