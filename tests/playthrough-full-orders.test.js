// Act 3 and the saved night from saves that a whole game really left (tools/act3-seeds.json, made
// from New Game by tools/make-act3-seeds.mjs), rather than from flags set by hand. Everything else
// is done by input. The unbroken game is in playthrough-full.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { deserialize } from '../src/engine/state.js';
import {
  controlValue, createWorld, currentRoom, getRoom, getVisibleEntities, isDoorOpen, isInteractive,
} from '../src/engine/world.js';
import { notebookLines } from '../src/engine/ui-layout.js';
import { createDriver } from './helpers/driver.js';
import {
  C, CITY, N, RINGS, T, U03, U05, U06, U07, masterLocks, openConsole, phaseLock, pick, travel, use, walkThrough,
} from './helpers/story.js';

const world = createWorld(CONTENT);
const seeds = JSON.parse(readFileSync(new URL('../tools/act3-seeds.json', import.meta.url), 'utf8'));

function from(seed, input = 'keyboard') {
  const d = createDriver(world, { input });
  d.state = deserialize(JSON.stringify(seeds[seed]), world);
  return d;
}
const S = 'selenostat.';
const value = (d, slug) => controlValue(d.state, world, S + slug);
const pressures = (d) => ['a', 'b', 'c'].map((letter) => value(d, 'pillar_' + letter));

// --- The three locks ---

const names = Object.keys(masterLocks);
const orders = names.flatMap((a) => names.filter((b) => b !== a).map((b) => [a, b, names.find((c) => c !== a && c !== b)]));

for (const [i, order] of orders.entries()) {
  const input = i % 2 ? 'pointer' : 'keyboard';
  test(`locks in order ${order.join(', ')} open the iris and the way to the ending, by ${input}`, () => {
    const d = from('optical-dome', input); // where the Reveal lets her go
    for (const [n, lock] of order.entries()) {
      travel(d, U03);
      const lamps = walkThrough(d, U03 + '.iris_door');
      for (const other of names) {
        assert.match(lamps, new RegExp(`${other.toUpperCase()}: ${order.indexOf(other) < n ? 'GREEN' : 'RED'}`));
      }
      assert.equal(d.state.currentRoom, U03);
      masterLocks[lock](d, { pinFirst: i % 2 === 1 });
    }
    assert.equal(d.state.flags[S + 'core_iris_open'], true);
    phaseLock(d);
  });
}

test('U05 takes oil and pin in either order, and keeps the oil', () => {
  for (const order of [['oil_can', 'sluice_pin'], ['sluice_pin', 'oil_can']]) {
    const d = from('hydraulic');
    walkThrough(d, C + 'sluice_pin');
    travel(d, U05);
    use(d, N + order[0], U05 + '.intake_gear');
    assert.ok(!d.state.flags[S + 'sluice_gear_freed'], `not with ${order[0]} alone`);
    assert.match(walkThrough(d, U05 + '.intake_gear'), /One good turn/, 'the other goes on out of the satchel');
    assert.ok(!d.state.flags[S + 'sluice_gear_freed'], 'and the turn is still to come');
    walkThrough(d, U05 + '.intake_gear');
    assert.ok(d.state.flags[S + 'sluice_gear_freed']);
    assert.deepEqual([d.state.inventory.includes(N + 'oil_can'), d.state.inventory.includes(N + 'sluice_pin')], [true, false]);
  }
});

test('U06 refuses a pull out of range, starts over by the chain, and comes to 40/40/40', () => {
  const d = from('hydraulic', 'pointer');
  walkThrough(d, C + 'sluice_pin');
  travel(d, U05);
  use(d, N + 'sluice_pin', U05 + '.intake_gear');
  use(d, N + 'oil_can', U05 + '.intake_gear');
  walkThrough(d, U05 + '.intake_gear');
  travel(d, U06);
  assert.deepEqual(pressures(d), [70, 10, 40]);
  assert.match(walkThrough(d, U06 + '.valve_m'), /Limit alarm/);
  assert.deepEqual(pressures(d), [70, 10, 40]);
  walkThrough(d, U06 + '.valve_r');
  assert.deepEqual(pressures(d), [80, 20, 20]);
  walkThrough(d, U06 + '.reset_chain');
  assert.deepEqual(pressures(d), [70, 10, 40]);
  for (const valve of ['l', 'r', 'l']) walkThrough(d, `${U06}.valve_${valve}`);
  assert.deepEqual(pressures(d), [40, 40, 40]);
  assert.ok(d.state.flags[S + 'act3_hydraulic_locked']);
});

test('the U07 lever names each ring that is still wrong, and only those', () => {
  const d = from('climax');
  travel(d, U07);
  const wrong = new Set(RINGS.map(([ring]) => ring));
  for (const [i, [ring, stop]] of RINGS.entries()) {
    const text = walkThrough(d, U07 + '.phaselock_lever');
    for (const [name] of RINGS) assert.equal(text.includes(name + ' is still off its line.'), wrong.has(name), text);
    openConsole(d);
    d.setRing(i, stop);
    if (i < 2) d.stepBack();
    d.read();
    wrong.delete(ring);
  }
  assert.ok(d.state.flags[S + 'vernier_aligned']);
});

// --- With the sound off ---
// The matching pictures (chord plaques, pillar numerals, vernier pointers) are in gfx-m4.test.js.

test('every Act 3 answer that can be heard can also be read', () => {
  const belfry = from('optical-belfry');
  pick(belfry, C + 'p2_chute', '(Climb belfry stairs)');
  assert.match(walkThrough(belfry, 'calavero.belfry.belfry_oculus'), /SEA-MARK III/);
  assert.match(walkThrough(belfry, 'calavero.belfry.speaking_tube'), /Two clicks seaward/);

  const town = from('acoustic');
  assert.match(walkThrough(town, C + 'rain_culvert'), /LOW voice sits on notch III.*HIGH one rings exactly one notch above/);
  assert.match(walkThrough(town, C + 'whispering_cistern'), /THREE VOICES SUM TO VIII\. NO TWO ALIKE/);

  const d = from('climax');
  travel(d, U06);
  assert.match(walkThrough(d, U06 + '.arch_gauge_board'), /Pillar A: 40 BAR\. Pillar B: 40 BAR\. Pillar C: 40 BAR/);
  // The readout in U07 no longer says. The notebook still does, for all three.
  travel(d, U07);
  assert.doesNotMatch(walkThrough(d, U07 + '.lunar_ephemeris'), /34|III|40/);
  const notes = notebookLines(d.state, world).map(({ text }) => text).join(' ');
  assert.match(notes, /34 DEG SW/);
  assert.match(notes, /stand at III, I and IV/);
  assert.match(notes, /stand at 40 BAR each/);
});

// --- What the lines say about the time of day ---

test('nothing under the plaza still talks of daylight after the Change', () => {
  const before = from('optical-dome');
  travel(before, U03);
  assert.match(walkThrough(before, U03 + '.shaft_a_plaque'), /CLEAR\. Clear, and dark/);
  assert.match(walkThrough(before, U03 + '.phase_comparator'), /A \(PLAZA\): AMBER\. No beam/);
  const after = from('climax');
  assert.match(walkThrough(after, U03 + '.shaft_a_plaque'), /hard cyan line/);
  for (const d of [before, after]) {
    for (const slug of ['shaft_a_plaque', 'aux_power_relay', 'mirror_a']) {
      assert.doesNotMatch(walkThrough(d, `${U03}.${slug}`), /afternoon|skylight|daylight/, slug);
    }
  }
});

// --- The saved night ---

const NIGHT = {
  tommaso: /quiet aura/, bellini: /tide-flushing.*Good evening, madam.*mind the curb/, tourist: /dinner-theater/,
  olive_seller: /already know it's a lovely night/, postman: /cancel Umbria/, widow: /Umberto has quite forgiven/,
  laundry_auntie: /without even making a splash/, nina: /whale went back to sleep/, dog_walker: /underfoot manners/,
  aldo: /exact second/, barber: /butter knives/, vera: /Rosmarinus Cherylia/, waiter: /patio weather/,
  tile_polisher: /wax finally took/, fisherman: /left boot/, ferryman: /smooth crossing/, tavern_keeper: /all our stairs/,
};

test('after a whole game, all 17 residents and next door notice the night and nothing else', () => {
  const residents = Object.values(world.npcs).filter(({ room }) => room === CITY).map(({ id }) => id.replace(N, ''));
  assert.deepEqual(residents.sort(), Object.keys(NIGHT).sort());
  const d = from('epilogue', 'pointer');
  const { flags, inventory } = structuredClone(d.state);
  for (const [slug, words] of Object.entries(NIGHT)) {
    assert.match(walkThrough(d, N + slug), words, slug);
    if (slug !== 'aldo') continue;
    d.choose('(Not now)'); // the gear-tooth, which she still has
    d.read();
  }
  assert.deepEqual([d.state.flags, d.state.inventory], [flags, inventory], 'nobody starts anything');

  const home = from('finale-replay', 'pointer');
  for (const [slug, words] of [
    ['neighbor', /Was that a cork/], ['patio_cat', /Two ears tonight/], ['parapet_gull', /one leg/], ['sea_parapet', /back in its place/],
  ]) assert.match(walkThrough(home, T + slug), words, slug);
});

test('after a whole game the animals are out, and still have nothing to say or take', () => {
  const d = from('epilogue');
  const animals = getVisibleEntities(currentRoom(d.state, world), d.state, world).filter(({ ambient }) => ambient);
  assert.deepEqual(animals.map(({ id }) => id.replace(C, '')).sort(),
    ['archive_cat', 'cat_ginger', 'cat_grey', 'cat_white', 'glasshouse_pigeons']);
  for (const animal of animals) assert.ok(animal.solid && !isInteractive(animal), animal.id);
});

test('after a whole game the harbor is full, the hatches are bolted and only home is open', () => {
  const d = from('epilogue');
  const room = currentRoom(d.state, world);
  assert.equal(room.ground, getRoom(world, CITY, 'normal').ground);
  assert.deepEqual(room.doors.filter((door) => isDoorOpen(door, d.state, world)).map(({ id }) => id), [C + 'terrace_door']);
  for (const slug of ['p1_cellar', 'p3_door']) assert.match(walkThrough(d, C + slug), /Bolted quiet for the night/);
  for (const [slug, words] of [['p2_chute', /SHH\. WHALE/], ['p5_grate', /back in its frame/]]) {
    assert.match(walkThrough(d, C + slug), words);
    assert.deepEqual([d.state.mode, d.state.currentRoom], ['play', CITY], slug);
  }
});

for (const input of ['keyboard', 'pointer']) {
  test(`the finale can be seen again as often as she likes, by ${input}`, () => {
    const d = from('finale-replay', input);
    for (let i = 0; i < 3; i++) {
      assert.match(walkThrough(d, T + 'garden_coldbox'), /1974 Bottle of Moonshine/);
      d.choose('(Stay on the Terrace)');
      d.read();
      assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.camera], ['play', null, null]);
    }
    assert.deepEqual(d.state.notebook.filter(({ done }) => !done), [], 'no lead outlives the game');
  });
}
