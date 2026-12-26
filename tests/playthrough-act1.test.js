import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { END_CARD } from '../src/engine/ui-layout.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import {
  C, CITY, N, U01, U02, descend, drops, enterCity, finishTerrace, leave, threads, use, walkThrough,
} from './helpers/story.js';

const world = createWorld(CONTENT);
const required = [N + 'meridian_brass_weight', 'selenostat.gear_tooth',
  N + 'meridian_envelope', 'selenostat.telemetry_card'];

function checkpoint(d, flag) {
  assert.equal(d.state.flags[N + flag], true);
  const save = serialize(d.state);
  assert.ok(d.save, 'the game has an autosave');
  assert.equal(deserialize(d.save, world).flags[N + flag], true, 'release autosaves');
  d.state = deserialize(save, world);
  assert.equal(serialize(d.state), save);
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
      leave(d, portal, (flag) => checkpoint(d, flag));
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
    leave(d, first, (flag) => checkpoint(d, flag));
    for (const portal of portals.filter((portal) => portal !== first)) {
      threads[portal](d);
      descend(d, portal);
      leave(d, portal, (flag) => checkpoint(d, flag));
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

test('the former M2 frontier doors now open into U03 and U04 through normal interaction', () => {
  const d = cityStart();
  threads.P2(d);
  descend(d, 'P2');
  walkThrough(d, U02 + '.bulkhead_lever');
  // U02 south bulkhead now opens directly into U04.
  walkThrough(d, U02 + '.south_door');
  assert.equal(d.state.currentRoom, 'selenostat.u04');
  walkThrough(d, 'selenostat.u04.north_door');
  assert.equal(d.state.currentRoom, U02);
  walkThrough(d, U02 + '.west_door');
  assert.equal(d.state.currentRoom, U01);
  // U01 wheel door opens into U03 and returns cleanly.
  assert.match(walkThrough(d, U01 + '.u03_wheel'), /Optical Prism Vault/);
  walkThrough(d, U01 + '.south_door');
  assert.equal(d.state.currentRoom, 'selenostat.u03');
  walkThrough(d, 'selenostat.u03.north_door');
  assert.equal(d.state.currentRoom, U01);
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
  assert.ok(d.state.inventory.includes('terrace.pruning_shears'));
  threads.P1(d);
  assert.ok(!d.state.inventory.includes('terrace.pruning_shears'));
  const flags = { ...d.state.flags };
  const inventory = [...d.state.inventory];
  for (const [item, entity, text] of [
    [N + 'oil_can', C + 'skylight_crank', /had its two drops/],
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

test('all 25 carried items stay equipped when offered to an unrelated NPC early or late', () => {
  const items = Object.keys(world.items)
    .filter((id) => !['terrace.rubber_stopper', 'terrace.coldbox_key', 'terrace.margo_glass', 'terrace.cheryl_glass'].includes(id));
  assert.equal(items.length, 25);
  for (const complete of [false, true]) {
    const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play' });
    // A purpose-built inventory isolates refusal logic, including mutually exclusive inventories
    // such as a lead sinker held alongside the reward for handing it over.
    const flags = complete ? {
      'calavero.arrival_seen': true, 'calavero.act1_complete': true, 'calavero.scale_settled': true,
      'calavero.p2_tower_chute_open': true, 'calavero.p5_conservatory_open': true,
      'calavero.envelope_read': true,
    } : { 'calavero.arrival_seen': true, 'calavero.envelope_read': true };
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
