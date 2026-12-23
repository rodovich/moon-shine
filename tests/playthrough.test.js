// Plays the real Act 0 content from the title to the end card, by keyboard alone and by
// clicks alone. Steps follow docs/PUZZLES.md 01-07 and the acceptance list in docs/ACT-0.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { buildCollisionGrid, createWorld, getItem, getRoom, getVisibleEntities, targetAt } from '../src/engine/world.js';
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
