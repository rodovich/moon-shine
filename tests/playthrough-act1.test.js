import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { END_CARD } from '../src/engine/ui-layout.js';
import { step } from '../src/engine/simulation.js';
import { buildCollisionGrid, createWorld, getRoom, isBodyFree } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';

const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const U01 = 'selenostat.u01';
const U02 = 'selenostat.u02';
const T = 'terrace.r00.';
const C = CITY + '.';
const N = 'calavero.';
const required = [N + 'meridian_brass_weight', 'selenostat.gear_tooth',
  N + 'meridian_envelope', 'selenostat.telemetry_card'];

function walkThrough(d, id) {
  d.interact(id);
  d.idle();
  return d.read().join(' ');
}

function use(d, item, target) {
  d.use(item, target);
  return d.read().join(' ');
}

function finishTerrace(d) {
  d.start();
  d.read();
  for (const id of ['porch_table_note', 'rubber_stopper', 'watering_can', 'pruning_shears']) {
    walkThrough(d, T + id);
  }
  use(d, 'terrace.pruning_shears', T + 'trellis_vine');
  walkThrough(d, T + 'laundry_pulley');
  use(d, 'terrace.coldbox_key', T + 'garden_coldbox');
  use(d, 'terrace.rubber_stopper', T + 'catch_basin');
  use(d, 'terrace.watering_can', T + 'terrace_tap');
  use(d, 'terrace.watering_can', T + 'catch_basin');
  walkThrough(d, T + 'garden_coldbox');
  assert.equal(d.state.flags['terrace.act0_complete'], true);
  assert.equal(d.state.screen.overlay, null);
}

function enterCity(d) {
  walkThrough(d, T + 'city_door');
  assert.equal(d.state.currentRoom, CITY);
  assert.equal(d.state.flags[N + 'arrival_seen'], true);
  assert.equal(d.state.camera, null);
}

function post(d) {
  walkThrough(d, N + 'postman');
  use(d, N + 'auntie_postcard', N + 'laundry_auntie');
  walkThrough(d, N + 'postman');
}

const threads = {
  P1(d) {
    use(d, 'terrace.pruning_shears', C + 'widow_branch');
    walkThrough(d, N + 'widow');
    walkThrough(d, N + 'tommaso');
    walkThrough(d, N + 'olive_seller');
    if (!d.state.flags[N + 'envelope_given']) post(d);
    use(d, N + 'anise_breadcrumbs', N + 'fisherman');
    use(d, N + 'lead_sinker', N + 'olive_seller');
    use(d, N + 'meridian_brass_weight', N + 'tommaso');
    if (!d.state.flags[N + 'p1_bakery_open']) {
      use(d, N + 'bakery_cellar_key', C + 'cellar_door');
    } else {
      assert.ok(!d.state.inventory.includes(N + 'bakery_cellar_key'));
    }
    assert.equal(d.state.flags[N + 'scale_settled'], true);
  },
  P5(d) {
    walkThrough(d, N + 'aldo');
    walkThrough(d, N + 'barber');
    use(d, 'terrace.pruning_shears', C + 'conservatory_vines');
    use(d, N + 'oil_can', C + 'skylight_crank');
    walkThrough(d, C + 'skylight_crank');
    assert.equal(d.state.flags[N + 'p5_conservatory_open'], true);
  },
  P2(d) {
    if (!d.state.flags[N + 'envelope_given']) post(d);
    if (!d.state.inventory.includes(N + 'copper_coil')) walkThrough(d, N + 'barber');
    use(d, N + 'felt_mat', C + 'humming_flagstone');
    use(d, N + 'copper_coil', N + 'nina');
    assert.equal(d.state.flags[N + 'p2_tower_chute_open'], true);
  },
};

const drops = { P2: C + 'p2_chute', P5: C + 'p5_grate' };

function descend(d, portal, decline = false) {
  walkThrough(d, drops[portal] ?? C + 'p1_cellar');
  if (drops[portal]) {
    d.choose(decline ? '(Not yet)' : 0);
    d.read();
    d.idle();
    d.read();
  }
  assert.equal(d.state.currentRoom, decline ? CITY : portal === 'P2' ? U02 : U01);
}

function checkpoint(d, flag) {
  assert.equal(d.state.flags[N + flag], true);
  const save = serialize(d.state);
  assert.ok(d.save, 'the game has an autosave');
  assert.equal(deserialize(d.save, world).flags[N + flag], true, 'release autosaves');
  d.state = deserialize(save, world);
  assert.equal(serialize(d.state), save);
}

function leave(d, portal, { reload = false, frontier } = {}) {
  const release = (target, flag) => {
    const bottleSeen = d.state.flags['selenostat.bottle_seen'];
    walkThrough(d, target);
    if (!bottleSeen && d.state.flags['selenostat.bottle_seen'] && !d.state.flags[N + flag]) {
      walkThrough(d, target);
    }
    assert.equal(d.state.flags[N + flag], true);
    if (reload) checkpoint(d, flag);
  };
  if (portal === 'P2') {
    release(U02 + '.bulkhead_lever', 'u02_bulkhead_open');
    frontier?.(U02 + '.u04_bulkhead');
    walkThrough(d, U02 + '.west_door');
  }
  assert.equal(d.state.currentRoom, U01);
  if (portal === 'P5') {
    walkThrough(d, U01 + '.telemetry_card');
    release(U01 + '.mezz_ladder', 'u01_mezzanine_ladder_down');
  }
  if (!d.state.flags[N + 'p1_bakery_open']) release(U01 + '.crash_bar', 'p1_bakery_open');
  if (!d.state.flags['selenostat.bottle_seen']) walkThrough(d, U01 + '.hatch_zero');
  if (!d.state.inventory.includes('selenostat.gear_tooth')) walkThrough(d, U01 + '.gear_tooth');
  frontier?.(U01 + '.u03_wheel');
  walkThrough(d, U01 + '.p1_ladder');
  assert.equal(d.state.currentRoom, CITY);
}

function finish(d) {
  assert.equal(d.state.flags[N + 'act1_complete'], true);
  assert.ok(d.state.flags['selenostat.bottle_seen']);
  assert.deepEqual(required.filter((id) => !d.state.inventory.includes(id)), []);
  assert.deepEqual([d.state.mode, d.state.camera, d.state.screen.overlay], ['play', null, null]);
  assert.ok(d.events.some(({ type, to }) => type === 'room' && to === U02));
}

for (const input of ['keyboard', 'pointer']) {
  test(`Act 0 and the documented Act 1 walkthrough by ${input} alone`, () => {
    const d = createDriver(world, { input });
    finishTerrace(d);
    enterCity(d);
    for (const portal of ['P1', 'P5', 'P2']) {
      threads[portal](d);
      if (drops[portal]) {
        const before = serialize(d.state);
        const roomEvents = d.events.filter(({ type }) => type === 'room').length;
        descend(d, portal, true);
        const snapshot = JSON.parse(before);
        assert.deepEqual(d.state.flags, snapshot.flags);
        assert.deepEqual(d.state.inventory, snapshot.inventory);
        assert.equal(d.events.filter(({ type }) => type === 'room').length, roomEvents);
      }
      descend(d, portal);
      leave(d, portal);
    }
    finish(d);
  });
}

const portals = Object.keys(threads);
const orders = portals.flatMap((a) => portals.filter((b) => b !== a)
  .map((b) => [a, b, portals.find((c) => c !== a && c !== b)]));

function cityStart(input = 'keyboard') {
  const d = createDriver(world, { input, room: CITY, startMode: 'play' });
  // Carry over the tool retained at the end of Act 0. All Act 1 progress is earned.
  d.state.inventory.push('terrace.pruning_shears');
  d.idle();
  d.read();
  return d;
}

for (const order of orders) {
  test(`Act 1 threads can be completed in order ${order.join(' → ')}`, () => {
    const d = cityStart();
    for (const portal of order) threads[portal](d);
    assert.ok(!d.state.flags[N + 'act1_complete'], 'surface jobs alone do not finish the act');
    for (const portal of order) {
      descend(d, portal);
      leave(d, portal, { reload: true });
    }
    finish(d);
  });
}

for (const first of portals) {
  test(`${first} can be the first descent, with reloads after underground releases`, () => {
    const d = cityStart('pointer');
    threads[first](d);
    descend(d, first);
    const landed = { P1: U01, P2: U02, P5: U01 };
    assert.deepEqual(d.events.filter(({ type, to }) => type === 'room' && to !== CITY)
      .map(({ to }) => to), [landed[first]]);
    assert.equal(d.state.flags[N + 'first_descent_seen'], true);
    assert.ok(!d.state.flags[N + 'act1_complete']);
    leave(d, first, { reload: true });
    for (const portal of portals.filter((portal) => portal !== first)) {
      threads[portal](d);
      descend(d, portal);
      leave(d, portal, { reload: true });
    }
    finish(d);
  });
}

test('a v1 end-card save resumes with a free camera and can enter Calavero', () => {
  const original = createDriver(world, { input: 'pointer' });
  finishTerrace(original);
  const old = JSON.parse(original.save);
  old.version = 1;
  old.screen.overlay = END_CARD;
  old.screen.overlayTick = 30;
  old.camera = { x: 328, y: 312 };
  delete old.musicZone;
  const resumed = createDriver(world, { input: 'pointer', hasSave: true });
  resumed.save = JSON.stringify(old);
  resumed.resume();
  assert.equal(resumed.state.version, 2);
  assert.deepEqual([resumed.state.camera, resumed.state.screen.overlay, resumed.state.screen.overlayTick],
    [null, null, 0]);
  assert.deepEqual(resumed.state.inventory, old.inventory);
  enterCity(resumed);
});

test('pre-overhaul Calavero saves inside new obstacles recover with puzzle progress intact', () => {
  const room = getRoom(world, CITY);
  const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play' });
  d.state.flags[N + 'arrival_seen'] = true;
  d.state.flags[N + 'widow_branch_cut'] = true;
  d.state.inventory.push(N + 'auntie_postcard');
  const triggers = room.triggers.filter(({ id }) => id.startsWith(C + 'legacy_'));
  assert.ok(triggers.length > 0);
  for (const { id, rect: [x, y, w, h] } of triggers) {
    const old = deserialize(serialize(d.state), world);
    const grid = buildCollisionGrid(room, old, world);
    for (let sx = x + 4; sx < x + w; sx += 8) for (let sy = y + 4; sy < y + h; sy += 8) {
      assert.ok(!isBodyFree(grid, sx, sy), id);
    }
    Object.assign(old.cheryl, { x: x + 4, y: y + 4 });
    for (let tick = 0; tick < 3; tick++) step(old, world, {});
    assert.equal(old.mode, 'play', id);
    assert.ok(isBodyFree(grid, old.cheryl.x, old.cheryl.y), id);
    assert.deepEqual(old.flags, d.state.flags);
    assert.deepEqual(old.inventory, d.state.inventory);
  }
});

test('both frontier doors give their pre- and post-completion lines through normal interaction', () => {
  const d = cityStart();
  const seen = new Set();
  function frontier(id, complete) {
    const line = walkThrough(d, id);
    assert.match(line, /quarter turn and stops/);
    if (complete) {
      assert.match(line, /Something behind it is turning too/);
      assert.match(line, /This is as deep as Calavero goes for now/);
    } else {
      assert.match(line, /more to do upstairs/);
    }
    seen.add(id);
  }
  threads.P2(d);
  descend(d, 'P2');
  leave(d, 'P2', { frontier: (id) => frontier(id, false) });
  threads.P1(d);
  threads.P5(d);
  assert.equal(d.state.flags[N + 'act1_complete'], true);
  descend(d, 'P2');
  leave(d, 'P2', { frontier: (id) => frontier(id, true) });
  assert.equal(seen.size, 2);
});

test('oil works before trimming the vines, and repeated successful uses preserve progress', () => {
  const d = cityStart('pointer');
  walkThrough(d, N + 'aldo');
  use(d, N + 'oil_can', C + 'skylight_crank');
  assert.equal(d.state.flags[N + 'crank_oiled'], true);
  assert.ok(!d.state.flags[N + 'p5_conservatory_open']);
  assert.ok(d.state.inventory.includes(N + 'oil_can'));
  use(d, 'terrace.pruning_shears', C + 'conservatory_vines');
  walkThrough(d, C + 'skylight_crank');
  threads.P1(d);
  const flags = { ...d.state.flags };
  const inventory = [...d.state.inventory];
  for (const [item, entity, text] of [
    [N + 'oil_can', C + 'skylight_crank', /had its two drops/],
    ['terrace.pruning_shears', C + 'skylight_crank', /No more rosemary/],
    ['terrace.pruning_shears', C + 'widow_branch', /One less argument/],
    [N + 'meridian_brass_weight', N + 'tommaso', /Rising like a cathedral/],
  ]) {
    assert.match(use(d, item, entity), text);
    assert.equal(d.state.equippedItem, item);
    assert.deepEqual(d.state.inventory, inventory);
    assert.deepEqual(d.state.flags, flags);
  }
});

test('offering the wrong item to a trade NPC does not consume a different carried trade item', () => {
  const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play' });
  d.state.inventory.push('terrace.pruning_shears', N + 'lead_sinker');
  use(d, 'terrace.pruning_shears', N + 'olive_seller');
  assert.equal(d.state.equippedItem, 'terrace.pruning_shears');
  assert.ok(d.state.inventory.includes(N + 'lead_sinker'));
  assert.ok(!d.state.flags[N + 'weight_traded']);
});

test('all 13 Act 1 items stay equipped when offered to an unrelated NPC early or late', () => {
  const items = Object.keys(world.items)
    .filter((id) => !['terrace.rubber_stopper', 'terrace.coldbox_key'].includes(id));
  assert.equal(items.length, 13);
  for (const complete of [false, true]) {
    const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play' });
    // A purpose-built inventory isolates refusal logic, including mutually exclusive inventories
    // such as a lead sinker held alongside the reward for handing it over.
    const flags = complete ? {
      'calavero.arrival_seen': true, 'calavero.act1_complete': true, 'calavero.scale_settled': true,
      'calavero.p2_tower_chute_open': true, 'calavero.p5_conservatory_open': true,
    } : { 'calavero.arrival_seen': true };
    Object.assign(d.state.flags, flags);
    d.state.inventory = [...items];
    const line = walkThrough(d, N + 'vera');
    for (const item of items) {
      assert.equal(use(d, item, N + 'vera'), line, item);
      assert.equal(d.state.equippedItem, item);
      assert.deepEqual(d.state.inventory, items);
      assert.deepEqual(d.state.flags, flags);
    }
  }
});
