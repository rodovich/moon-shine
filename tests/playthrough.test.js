// Plays the real Act 0 content from the title into Calavero, by keyboard alone and by
// clicks alone. Steps follow docs/PUZZLES.md 01-07 and the acceptance list in docs/ACT-0.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { musicForState } from '../src/audio/index.js';
import {
  buildCollisionGrid, createWorld, getFootprint, getItem, getRoom, getVisibleEntities, isBodyFree, isInteractive, targetAt,
} from '../src/engine/world.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import { findPath, findPathToEntity } from '../src/engine/pathfinding.js';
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
    d.until(() => d.state.script.dialog, undefined, "Cheryl's line");
    assert.equal(d.state.tick - from, 390);
    // The gate is open and in view, and her line stays up until the player moves on. The camera
    // is aimed at the gate, and stops at the corner of the room.
    d.idle(600);
    assert.match(d.state.script.dialog.lines.join(' '), /So much for a quiet afternoon\./);
    assert.deepEqual([d.state.camera, d.state.screen.wrongness, has('terrace_gate_open')], [{ x: 256, y: 212 }, 0, true]);
    d.confirm();
    assert.notEqual(d.save, checkpoint);
    assert.deepEqual([d.state.mode, d.state.currentRoom, d.state.screen.overlay], ['play', 'terrace.r00', null]);
    assert.equal(d.state.camera, null);
    assert.deepEqual([has('act0_complete'), has('terrace_gate_open')], [true, true]);
    assert.deepEqual(d.state.inventory.toSorted(), ['terrace.pruning_shears', 'terrace.watering_can']);
    assert.ok(!d.events.some((e) => e.type === 'room' && e.to !== 'terrace.r00'));

    const legacy = JSON.parse(d.save);
    legacy.version = 1;
    legacy.camera = { x: 328, y: 312 };
    legacy.screen.overlay = END_CARD;
    legacy.screen.overlayTick = 30;
    delete legacy.musicZone;
    const resumed = createDriver(world, { input, hasSave: true });
    resumed.save = JSON.stringify(legacy);
    resumed.resume();
    assert.equal(resumed.state.version, 2);
    assert.equal(resumed.state.mode, 'play');
    assert.equal(resumed.state.camera, null);
    assert.equal(resumed.state.screen.overlay, null);
    assert.equal(resumed.state.screen.overlayTick, 0);
    assert.equal(resumed.state.musicZone, null);
    assert.equal(resumed.state.flags['terrace.terrace_gate_open'], true);
    assert.deepEqual(resumed.state.inventory, legacy.inventory);

    for (const game of [d, resumed]) {
      game.interact(T + 'city_door');
      game.idle();
      game.read();
      assert.equal(game.state.currentRoom, 'calavero.city');
      assert.equal(game.state.musicZone, 'upper');
      game.interact('calavero.city.terrace_door');
      assert.equal(game.state.currentRoom, 'terrace.r00');
    }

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
    assert.equal(d.state.screen.overlay, null);
    assert.equal(d.state.mode, 'play');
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

test('the footbridge keeps the last music zone across the stairs and on reload', () => {
  const state = createState(world, { room: 'calavero.city', startMode: 'play' });
  Object.assign(state.cheryl, { x: 936, y: 710 });
  const musicIds = (events) => events.filter(({ type }) => type === 'music').map(({ id }) => id);
  const walk = (y, ticks) => musicIds(Array.from({ length: ticks }, () => step(state, world, { move: { x: 0, y } })).flat());

  assert.equal(state.musicZone, 'upper');
  // Slower than on the flat: the last stretch is stairs.
  assert.deepEqual(walk(1, 48), []);
  assert.equal(state.musicZone, 'upper');
  assert.deepEqual(walk(1, 8), ['music.harbor']);
  assert.deepEqual(walk(-1, 8), []);
  assert.equal(state.musicZone, 'waterfront');
  assert.equal(musicForState(deserialize(serialize(state), world), world), 'music.harbor');
  assert.deepEqual(walk(-1, 48), ['music.calavero']);
  assert.equal(state.musicZone, 'upper');
});

test('every terrace entity can be reached and clicked from the start', () => {
  const state = createState(world, { startMode: 'play' });
  const room = getRoom(world, 'terrace.r00');
  const grid = buildCollisionGrid(room, state, world);
  for (const entity of getVisibleEntities(room, state, world).filter(isInteractive)) {
    const path = findPathToEntity(grid, [state.cheryl.x, state.cheryl.y], entity);
    assert.ok(path.reached, entity.id);
    const [x, y] = path.points.at(-1) ?? [state.cheryl.x, state.cheryl.y];
    // The cat has no authored spot because it will not stay in one: she walks up beside it.
    if (entity.id !== T + 'patio_cat') assert.deepEqual([x, y], entity.reach[0], entity.id);
    // The cold-box's raised lid (and padlock) overhang their north reach tiles at y=200 in 2.5D
    // perspective, so tapping there should hit the lid; ground just above it stays clickable.
    if (entity.id === T + 'garden_coldbox' || entity.id === T + 'coldbox_padlock') {
      assert.notEqual(targetAt(state, world, x, 192)?.id, entity.id, `${entity.id} leaves paving north of lid clickable`);
    } else {
      assert.notEqual(targetAt(state, world, x, y)?.id, entity.id, `${entity.id} leaves its reach point clickable`);
    }
  }
  for (const { name: item } of Object.values(world.items)) {
    for (const { name } of room.entities.filter(isInteractive)) {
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

test('tapping the hanging brass key on the wire remarks that it is out of reach, until pulled down', () => {
  const { d, has } = begin('pointer');
  d.interact(`${T}pruning_shears`);
  d.read();
  // With Cheryl at (296, 104) after taking the shears, the key hangs at screen (289, 76).
  d.tick({ click: { x: 289, y: 76 } });
  d.until(() => d.state.mode === 'script', undefined, 'hanging key line');
  const line = d.read().join(' ');
  assert.match(line, /out of reach/i);
  assert.ok(!/cut|snip|vine/i.test(line), `must not give away what to cut: ${line}`);
  assert.ok(!has('got_key') && !d.state.inventory.includes('terrace.coldbox_key'));

  // Once the key is pulled down, the overhead target disappears.
  d.state.flags['terrace.got_key'] = true;
  assert.equal(targetAt(d.state, world, 353, 76), null);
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
  assert.equal(d.state.screen.overlay, null);
  assert.equal(d.state.mode, 'play');
});

const SIDES = { north: [0, 1], south: [0, -1], west: [1, 0], east: [-1, 0] }; // and the way she faces from there
const touches = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** Every spot flush against one side of a footprint with her centre inside its span, not on a neighbour's edge. */
function spotsBeside([x, y, w, h], [dx, dy]) {
  const spots = [];
  if (dx) for (let at = y + 1; at < y + h; at++) spots.push([dx > 0 ? x - 4 : x + w + 4, at]);
  else for (let at = x + 1; at < x + w; at++) spots.push([at, dy > 0 ? y - 4 : y + h + 4]);
  return spots;
}

test('every terrace entity answers the keyboard from every side she can stand on', () => {
  const sidesOf = (flags) => {
    const base = Object.assign(createState(world, { startMode: 'play' }), { flags });
    const room = getRoom(world, 'terrace.r00');
    const grid = buildCollisionGrid(room, base, world);
    const entities = getVisibleEntities(room, base, world).filter(isInteractive);
    const result = {};
    for (const entity of entities) {
      const rect = getFootprint(entity, world);
      // Parts of one object share its sides: any may answer, but each must answer somewhere.
      const parts = entities.filter((e) => touches(getFootprint(e, world), rect)).map((e) => e.id);
      const sides = [];
      let answered = false;
      for (const [side, [x, y]] of Object.entries(SIDES)) {
        const spots = spotsBeside(rect, [x, y]).filter((at) => isBodyFree(grid, ...at) &&
          (findPath(grid, [104, 104], at).at(-1) ?? [104, 104]).join() === at.join());
        if (spots.length > 0) sides.push(side);
        for (const [sx, sy] of spots) {
          const state = structuredClone(base);
          Object.assign(state.cheryl, { x: sx, y: sy, facing: { north: 'up', south: 'down', west: 'left', east: 'right' }[side] });
          step(state, world, { move: { x, y } });
          step(state, world, {});
          const where = `${entity.id} from the ${side} at ${sx},${sy}`;
          // Turning to it near a corner may have slid her off the end of that side, on to a neighbour's edge.
          const [along, from, length] = x ? [state.cheryl.y, rect[1], rect[3]] : [state.cheryl.x, rect[0], rect[2]];
          if (along <= from || along >= from + length) {
            assert.ok(Math.min(Math.abs((x ? sy : sx) - from), Math.abs((x ? sy : sx) - from - length)) <= 1, where);
            continue;
          }
          if (entity.id === T + 'terrace_gate' && state.mode === 'script') {
            assert.equal(state.script.stack[0].id, entity.interact, where);
            answered = true;
            continue;
          }
          const focus = state.ui.focusTarget;
          assert.ok(parts.includes(focus), `${where} offers ${focus}`);
          assert.ok(state.ui.prompt, where);
          step(state, world, { interact: true });
          assert.equal(state.mode, 'script', where);
          assert.equal(state.script.stack[0].id, entities.find((e) => e.id === focus).interact, where);
          answered ||= focus === entity.id;
        }
      }
      assert.ok(answered, `${entity.id} is never the one offered`);
      result[entity.id.slice(T.length)] = sides.join(' ');
    }
    return result;
  };

  // Written out so that a side cannot quietly drop out of the check.
  const fresh = {
    porch_table_note: 'south west east', rubber_stopper: 'south', watering_can: 'north south west east',
    pruning_shears: 'north south west east', trellis_vine: 'north west east', laundry_pulley: 'north south west east',
    hanging_key: 'north south west east',
    terrace_tap: 'north south west', catch_basin: 'north south west east', basin_drain: 'north south west east',
    garden_coldbox: 'north south west east', coldbox_padlock: 'north south east', terrace_gate: 'north',
    fig_planter: 'north south west east', sea_parapet: 'east', cottage_door: 'south', copper_pipe: 'north south west east',
    neighbor: 'south', parapet_gull: 'east', patio_cat: 'north south west east',
  };
  assert.deepEqual(sidesOf({}), fresh);
  // With the parts gone, the planter and the box must answer for themselves.
  const { watering_can: can, pruning_shears: shears, coldbox_padlock: lock, hanging_key: key, ...late } = fresh;
  assert.deepEqual(sidesOf(Object.fromEntries(
    ['got_can', 'got_shears', 'got_stopper', 'got_key', 'pulley_freed', 'coldbox_padlock_open'].map((f) => [I + f, true]),
  )), late);
});

test('nothing standing on the terrace can be walked through, from any direction', () => {
  // The vine and key hang overhead, the pipe is set in the paving, and the cat must never pen her in.
  // Everything else is in the way.
  const passable = [`${T}trellis_vine`, `${T}hanging_key`, `${T}copper_pipe`, `${T}patio_cat`];
  const state = createState(world, { startMode: 'play' });
  const room = getRoom(world, 'terrace.r00');
  const grid = buildCollisionGrid(room, state, world);
  let pushes = 0;
  for (const entity of getVisibleEntities(room, state, world).filter((e) => !passable.includes(e.id))) {
    const rect = getFootprint(entity, world);
    const [x, y, w, h] = rect;
    const body = (bx, by) => [bx - 4, by - 4, 8, 8];
    for (let by = y - 3; by < y + h + 4; by++) {
      for (let bx = x - 3; bx < x + w + 4; bx++) assert.ok(!isBodyFree(grid, bx, by), `${entity.id} at ${bx},${by}`);
    }
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const from = [x + w / 2 - dx * (w / 2 + 12), y + h / 2 - dy * (h / 2 + 12)];
        if ((dx === 0 && dy === 0) || !isBodyFree(grid, ...from)) continue;
        pushes++;
        const walker = structuredClone(state);
        Object.assign(walker.cheryl, { x: from[0], y: from[1] });
        for (let i = 0; i < 60; i++) {
          step(walker, world, { move: { x: dx, y: dy } });
          assert.ok(!touches(body(walker.cheryl.x, walker.cheryl.y), rect), `${entity.id} pushed by ${dx},${dy}`);
        }
      }
    }
  }
  assert.ok(pushes > 50, `${pushes} approaches`);
});

// --- Client issue 3 ---------------------------------------------------------------

/** Follow the cat until it holds still long enough, as a player would. */
function petCat({ look }) {
  for (let tries = 0; ; tries++) {
    try {
      return look('patio_cat');
    } catch (error) {
      if (tries >= 10 || !/^Facing/.test(error.message)) throw error;
    }
  }
}

test('the neighbor answers gestures, notices progress and hands back what she is shown', () => {
  for (const input of ['keyboard', 'pointer']) {
    const game = begin(input);
    const { d, look, use, has } = game;
    d.interact(`${T}neighbor`);
    assert.match(d.read().join(' '), /Welcome to Number Four.*high wire/);
    assert.deepEqual(d.state.script.choice.options.map((o) => o.text),
      ['(Wave politely)', '(Point at the fig vine)', '(Raise an eyebrow)']);
    d.choose('(Point at the fig vine)');
    assert.match(d.read().join(' '), /shears/);
    assert.match(look('neighbor'), /until supper/);
    d.choose('(Raise an eyebrow)');
    assert.match(d.read().join(' '), /ferry company/);

    look('pruning_shears');
    assert.match(use('pruning_shears', 'neighbor'), /that fig on the pulley/);
    assert.equal(d.state.equippedItem, 'terrace.pruning_shears', 'she gives them back');
    use('pruning_shears', 'trellis_vine');
    assert.match(look('neighbor'), /haircut/);
    look('laundry_pulley');
    assert.match(look('neighbor'), /socks/);
    look('watering_can');
    look('rubber_stopper');
    assert.match(use('rubber_stopper', 'neighbor'), /cider jug/);
    use('rubber_stopper', 'basin_drain');
    use('watering_can', 'terrace_tap');
    assert.match(use('watering_can', 'neighbor'), /brim/);
    use('watering_can', 'basin_drain');
    assert.match(look('neighbor'), /filled the basin/);
    assert.match(use('coldbox_key', 'neighbor'), /lettuce/);
    use('coldbox_key', 'coldbox_padlock');
    assert.match(look('neighbor'), /clunk/);
    assert.match(petCat(game), /cold-box/);
    look('garden_coldbox');
    assert.ok(has('act0_complete'));
    assert.match(look('neighbor'), /forty-pound sack of flour/);
    d.choose('(Nod slowly)');
    d.read();
    assert.match(look('neighbor'), /still right/);
    assert.match(petCat(game), /not to discuss/);
    assert.match(look('parapet_gull'), /did not/);
  }
});

test('the neighbor needs no introduction after the tremor, and Cheryl never speaks aloud', () => {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state.cheryl, { x: 232, y: 40, facing: 'up' });
  state.flags['terrace.act0_complete'] = true;
  step(state, world, { interact: true });
  assert.match(state.script.dialog.pages.flat().join(' '), /Did you feel that/);

  const visit = (steps) => {
    for (const s of steps) {
      if ('say' in s) assert.equal(s.by, `${T}neighbor`, s.say);
      for (const option of s.choice ?? []) {
        assert.match(option.text, /^\(.+\)$/);
        visit(option.then);
      }
      visit(s.then ?? []);
      visit(s.else ?? []);
    }
  };
  for (const [id, steps] of Object.entries(world.scripts)) if (id.startsWith('terrace.neighbor.')) visit(steps);
});

test('the cat does its whole round, and never takes the prompt from a puzzle', () => {
  const state = createState(world, { startMode: 'play' });
  const room = getRoom(world, 'terrace.r00');
  const { cheryl } = state;
  const cat = `${T}patio_cat`;
  const spots = room.entities.filter((e) => isInteractive(e)).flatMap((e) => e.reach.map((at) => ({ id: e.id, at })));
  const { routine } = world.npcs[cat];
  const left = new Set(routine.filter((s) => s.to).map((s) => s.to.join()));
  for (let i = 0; i < 4000; i++) {
    step(state, world, {});
    const { x, y } = state.npcStates[cat];
    if (x === undefined) continue;
    left.delete([x, y].join());
    // While it rests, everything else must still answer from its own reach point.
    if (state.movers[cat] || state.npcStates[cat].routineWait !== 60) continue;
    for (const { id, at } of spots) {
      const target = getVisibleEntities(room, state, world).find((e) => e.id === id);
      if (!target) continue;
      const [fx, fy, fw, fh] = getFootprint(target, world);
      const [dx, dy] = [fx + fw / 2 - at[0], fy + fh / 2 - at[1]];
      const there = structuredClone(state);
      Object.assign(there.cheryl, {
        x: at[0], y: at[1],
        facing: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'),
      });
      step(there, world, {});
      assert.notEqual(there.ui.focusTarget, cat, `${id} with the cat at ${x},${y}`);
    }
  }
  assert.deepEqual([...left], [], 'every stop is visited');
  assert.deepEqual([cheryl.x, cheryl.y], [104, 104]);
});
