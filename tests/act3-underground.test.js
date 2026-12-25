// Act 3 under the town: PZL-301 to PZL-304 in U02, U03, U05, U06 and U07 (docs/ACT-3.md).
// What happens on the surface is stood in for by flags; everything below it goes through input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { selenostat } from '../src/data/zones/selenostat/index.js';
import { P6_DOOR } from '../src/data/zones/selenostat/rooms/u05.js';
import { findPath, findPathToEntity, reachPoints } from '../src/engine/pathfinding.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { createState, deserialize } from '../src/engine/state.js';
import { UI_LAYOUT } from '../src/engine/ui-layout.js';
import {
  BODY, CELL, buildCollisionGrid, controlValue, createWorld, getFootprint, getRoom, getVisibleEntities, isBodyFree,
  isDoorOpen, isInteractive, isSolidEntity, rectCenter,
} from '../src/engine/world.js';
import { measureText } from '../src/gfx/font.js';
import { createDriver } from './helpers/driver.js';
import { CITY, U01, U02, U03, U04, openConsole, travel, use, walkThrough } from './helpers/story.js';

const U05 = 'selenostat.u05';
const U06 = 'selenostat.u06';
const U07 = 'selenostat.u07';
const SPANNER = 'calavero.tuning_spanner';
const PIN = 'calavero.sluice_pin';
const OIL = 'calavero.oil_can';
const S = 'selenostat.';
const OPTICAL = S + 'act3_optical_locked';
const ACOUSTIC = S + 'act3_acoustic_locked';
const HYDRAULIC = S + 'act3_hydraulic_locked';
const IRIS = S + 'core_iris_open';
const BEAMS = ['calavero.beam_a_locked', 'calavero.beam_b_locked', 'calavero.beam_c_locked'];

/**
 * The surface half of Act 3 may not be in this build yet. Fill in only what is missing: whatever
 * calavero does define comes last and wins, so this does nothing once both halves are merged.
 */
function withSurface(content) {
  const missing = (list, id) => !list.some((entry) => entry.id === id);
  const city = content.rooms[CITY];
  const { changed } = city.variants;
  const u05 = content.rooms[U05];
  const epilogue = { from_epilogue: { x: 744, y: 584, facing: 'down' } };
  const cityP6 = {
    id: CITY + '.p6_door', name: 'Sluice arch', rect: [1216, 944, 32, 16], to: U05, spawn: 'from_p6',
    reach: [[1224, 968], [1240, 968]],
  };
  const isWired = !missing(changed.doors, cityP6.id);
  const item = (name) => ({ name, icon: 'oil_can', look: name });
  const note = (id) => [id, { text: id }];
  return {
    ...content,
    items: { [SPANNER]: item('Tuning spanner'), [PIN]: item('Sluice pin'), ...content.items },
    notes: {
      ...Object.fromEntries(['sextant', 'chord_sketch', 'epilogue'].map((slug) => note('calavero.note.' + slug))),
      ...content.notes,
    },
    rooms: {
      ...content.rooms,
      [CITY]: {
        ...city,
        spawns: { ...epilogue, ...city.spawns },
        variants: {
          // Strollers are home for the night. The market child's round starts on from_epilogue.
          saved: { entities: city.entities.filter(({ sprite }) => !sprite?.startsWith('walker_')) },
          ...city.variants,
          changed: isWired ? changed : {
            ...changed,
            doors: [...changed.doors, cityP6],
            entities: changed.entities.filter(({ id }) => id !== CITY + '.sluice_arch'),
          },
        },
      },
      [U05]: missing(u05.variants.changed.doors, P6_DOOR.id)
        ? { ...u05, variants: { changed: { ...u05.variants.changed, doors: [...u05.variants.changed.doors, P6_DOOR] } } }
        : u05,
    },
  };
}

const world = createWorld(withSurface(CONTENT));

const PASSAGES = [
  'calavero.first_descent_seen', 'calavero.changed_reveal_seen', S + 'bottle_seen', 'calavero.p1_bakery_open',
  'calavero.u01_mezzanine_ladder_down', 'calavero.u02_bulkhead_open', S + 'u03_door_open', S + 'u04_u03_hatch_open',
  S + 'p3_pipefitter_open',
];
const on = (...flags) => Object.fromEntries(flags.map((flag) => [flag, true]));

/** A driver as Act 3 begins: the Change has come and every older passage is open. */
function begin(room, { input, flags = [], items = [], controls = {}, spawn } = {}) {
  const d = createDriver(world, { input, room, spawn, startMode: 'play' });
  d.state.cityPhase = 'changed';
  Object.assign(d.state.flags, on(...PASSAGES, ...flags));
  Object.assign(d.state.controls, { [S + 'mirror_a']: 'lunar', ...controls });
  d.state.inventory.push(...items);
  return d;
}

const value = (d, id) => controlValue(d.state, world, S + id);
const pressures = (d) => ['a', 'b', 'c'].map((letter) => value(d, 'pillar_' + letter));
const sounds = (d) => d.events.filter(({ type }) => type === 'sfx').map(({ id }) => id);
const noteOf = (d, id) => d.state.notebook.find((note) => note.id === id);

/** Interact, then pick options in turn. Returns everything said. */
function pick(d, target, ...options) {
  d.interact(target);
  d.idle();
  const lines = d.read();
  for (const option of options) {
    d.choose(option);
    lines.push(...d.read());
  }
  assert.equal(d.state.mode, 'play');
  return lines.join(' ');
}

const tune = (d, slug, notch) => pick(d, `${U02}.baffle_${slug}`, `Notch ${notch}`);
const aim = (d, letter, stop) => pick(d, `${U03}.mirror_${letter}`, stop);
const pull = (d, letter) => walkThrough(d, `${U06}.valve_${letter.toLowerCase()}`);

/** Each master lock, from wherever Cheryl is. */
const locks = {
  optical(d) {
    travel(d, U03);
    aim(d, 'b', 'East');
    aim(d, 'c', 'West');
    assert.equal(d.state.flags[OPTICAL], true);
  },
  acoustic(d) {
    travel(d, U02);
    tune(d, 'low', 'III');
    tune(d, 'mid', 'I');
    tune(d, 'high', 'IV');
    assert.equal(d.state.flags[ACOUSTIC], true);
  },
  hydraulic(d) {
    travel(d, U05);
    use(d, OIL, U05 + '.intake_gear');
    use(d, PIN, U05 + '.intake_gear');
    walkThrough(d, U05 + '.intake_gear');
    travel(d, U06);
    for (const letter of 'LLR') pull(d, letter);
    assert.equal(d.state.flags[HYDRAULIC], true);
  },
};

// --- Rooms ---

const DONE = [OPTICAL, ACOUSTIC, HYDRAULIC, IRIS, S + 'sluice_gear_freed', S + 'u06_entered', S + 'u07_entered'];

function layout(id, phase, flags) {
  const state = createState(world, { room: id, startMode: 'play' });
  state.cityPhase = phase;
  Object.assign(state.flags, on(...PASSAGES, ...flags));
  const room = getRoom(world, id, phase);
  return { state, room, grid: buildCollisionGrid(room, state, world), entities: getVisibleEntities(room, state, world) };
}

test('U05, U06 and U07 have the sizes and names on the build sheet', () => {
  for (const [id, columns, rows, name] of [
    [U05, 34, 22, 'Tidal Intake Siphon'], [U06, 32, 24, 'Limestone Arch Vault'], [U07, 36, 28, 'The Selenostat Core'],
  ]) {
    const { ground, name: actual } = getRoom(world, id);
    assert.deepEqual([ground.length, ...new Set(ground.map((row) => row.length)), actual], [rows, columns, name]);
  }
});

for (const id of [U02, U03, U04, U05, U06, U07]) {
  test(`${id}: every spawn reaches every target and open door, before and after Act 3`, () => {
    for (const phase of ['normal', 'changed']) {
      for (const flags of [[], DONE]) {
        const { state, room, grid, entities } = layout(id, phase, flags);
        for (const [spawn, { x, y }] of Object.entries(room.spawns)) {
          const at = `${id} ${phase} ${flags.length} ${spawn}`;
          assert.ok(isBodyFree(grid, x, y), at);
          for (const entity of entities.filter(isInteractive)) {
            const found = findPathToEntity(grid, [x, y], { ...entity, footprint: getFootprint(entity, world) });
            assert.ok(found.reached, `${at}: ${entity.id}`);
            for (const point of reachPoints(entity)) assert.ok(isBodyFree(grid, ...point), `${entity.id}: ${point}`);
          }
          for (const door of room.doors) {
            const to = isDoorOpen(door, state, world) ? rectCenter(door.rect) : door.reach[0];
            assert.deepEqual(findPath(grid, [x, y], to).at(-1) ?? [x, y], to, `${at}: ${door.id}`);
          }
        }
      }
    }
  });
}

test('standing props are solid, and answer the keyboard from every side she can stand on', () => {
  const failures = new Set();
  /** Foot positions flush against each side of a footprint, by the way she would face. */
  const sides = ([x, y, w, h]) => {
    const along = (from, size) => Array.from({ length: size - 1 }, (_, i) => from + i + 1);
    return [
      ['down', along(x, w).map((at) => [at, y - BODY])], ['up', along(x, w).map((at) => [at, y + h + BODY])],
      ['right', along(y, h).map((at) => [x - BODY, at])], ['left', along(y, h).map((at) => [x + w + BODY, at])],
    ];
  };
  for (const id of [U02, U03, U05, U06, U07]) {
    for (const flags of [[], DONE]) {
      // The arrivals have played, or they would answer first.
      const { state, grid, entities } = layout(id, 'changed', [...flags, S + 'u06_entered', S + 'u07_entered']);
      for (const entity of entities) {
        const footprint = getFootprint(entity, world);
        const [x, y, w, h] = footprint;
        if (isSolidEntity(entity, world)) {
          for (let sx = x; sx < x + w; sx += CELL / 2) {
            for (let sy = y; sy < y + h; sy += CELL / 2) if (isBodyFree(grid, sx, sy)) failures.add(`${entity.id} is not solid`);
          }
        }
        if (!isInteractive(entity)) continue;
        let answered = false;
        for (const [facing, points] of sides(footprint)) {
          const free = points.filter((at) => isBodyFree(grid, ...at));
          if (free.length === 0) continue;
          const found = free.some(([px, py]) => {
            const probe = structuredClone(state);
            Object.assign(probe.cheryl, { x: px, y: py, facing });
            step(probe, world, {});
            if (probe.ui.focusTarget !== entity.id) return false;
            step(probe, world, { interact: true });
            return probe.script?.stack[0].id === entity.interact;
          });
          if (!found) failures.add(`${entity.id}, facing ${facing}`);
          answered ||= found;
        }
        if (!answered) failures.add(`${entity.id} never answers`);
      }
    }
  }
  assert.deepEqual([...failures], []);
});

test('every string is printable ASCII, and prompts and choices fit their boxes', () => {
  const visit = (node, path) => {
    if (typeof node === 'string') assert.doesNotMatch(node, /[^\x20-\x7e]/, path);
    else if (node && typeof node === 'object') for (const [key, child] of Object.entries(node)) visit(child, `${path}.${key}`);
  };
  visit(selenostat, 'selenostat');

  const choices = (node) => (node && typeof node === 'object'
    ? [...(Array.isArray(node.choice) ? node.choice : []), ...Object.values(node).flatMap(choices)] : []);
  for (const { text } of choices(selenostat.scripts)) assert.ok(measureText(text) <= UI_LAYOUT.choice.w - 24, text);

  for (const id of [U02, U03, U05, U06, U07]) {
    for (const target of getRoom(world, id, 'changed').entities.filter(isInteractive)) {
      for (const { name } of Object.values(world.items)) {
        const prompt = `Use ${name} on ${target.name}`;
        assert.ok(measureText(prompt) <= UI_LAYOUT.prompt.w - 12, prompt);
      }
    }
  }
});

test('the new rooms have music in every build', () => {
  for (const id of [U05, U06, U07]) assert.ok(/^music\.(deep_arch|core|selenostat_changed)$/.test(getRoom(world, id).music));
});

// --- Ways down ---

test('the U04 service ladder is flooded before the Change and leads to U05 and back after it', () => {
  const before = createDriver(world, { room: U04, startMode: 'play' });
  before.state.flags[S + 'u04_entered'] = true;
  assert.match(walkThrough(before, U04 + '.u05_door'), /Flooded solid/);
  assert.equal(before.state.currentRoom, U04);

  for (const input of ['keyboard', 'pointer']) {
    const d = begin(U04, { input });
    walkThrough(d, U04 + '.u05_door');
    assert.equal(d.state.currentRoom, U05);
    walkThrough(d, U05 + '.north_door');
    assert.equal(d.state.currentRoom, U04);
  }
});

test('P6 joins U05 to the sea-bed in both directions once both of its doors are in', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = begin(U05, { input });
    walkThrough(d, P6_DOOR.id);
    assert.equal(d.state.currentRoom, CITY);
    walkThrough(d, CITY + '.p6_door');
    assert.equal(d.state.currentRoom, U05);
  }
});

// --- PZL-302 ---

test('PZL-302: the baffles want the Change, then the spanner', () => {
  const early = createDriver(world, { room: U02, spawn: 'from_u04', startMode: 'play' });
  assert.match(walkThrough(early, U02 + '.baffle_low'), /out-of-tune cello/);

  const d = begin(U02, { spawn: 'from_u04' });
  const text = walkThrough(d, U02 + '.baffle_mid');
  assert.match(text, /Notch II\. .*municipal tuning spanner/);
  assert.deepEqual(['low', 'mid', 'high'].map((slug) => value(d, 'baffle_' + slug)), ['I', 'II', 'III']);
});

for (const input of ['keyboard', 'pointer']) {
  test(`PZL-302: III, I, IV locks the acoustic system by ${input}, with the spanner in hand or in the bag`, () => {
    const d = begin(U02, { input, spawn: 'from_u04', items: [SPANNER] });
    // In hand.
    d.use(SPANNER, U02 + '.baffle_low');
    d.choose('Notch III');
    d.read();
    assert.equal(value(d, 'baffle_low'), 'III');
    // In the bag. Every notch can be had, and none is final yet.
    for (const notch of ['I', 'II', 'III', 'IV', 'II']) {
      assert.match(tune(d, 'high', notch), new RegExp(`settles at Notch ${notch}\\.`));
      assert.equal(value(d, 'baffle_high'), notch);
    }
    pick(d, U02 + '.baffle_high', '(Step back)');
    assert.equal(value(d, 'baffle_high'), 'II');
    tune(d, 'high', 'IV');
    assert.equal(d.state.flags[ACOUSTIC], undefined);

    d.events.length = 0;
    assert.match(tune(d, 'mid', 'I'), /slow cyan waves/);
    assert.equal(d.state.flags[ACOUSTIC], true);
    assert.deepEqual(sounds(d).filter((id) => ['baffle_slide', 'chord_resolve', 'puzzle_solve'].includes(id)),
      ['baffle_slide', 'chord_resolve', 'puzzle_solve']);
    for (const slug of ['chord', 'chord_sketch']) assert.equal(noteOf(d, 'calavero.note.' + slug).done, true);
    assert.ok(!d.state.inventory.includes(SPANNER));

    assert.match(walkThrough(d, U02 + '.baffle_low'), /latched/);
  });
}

// --- PZL-301 ---

test('PZL-301: Mirrors B and C only turn after the Change', () => {
  const d = createDriver(world, { room: U03, startMode: 'play' });
  assert.match(walkThrough(d, U03 + '.mirror_b'), /Locked out/);
  assert.match(walkThrough(d, U03 + '.mirror_c'), /lemon trees/);
  assert.deepEqual([value(d, 'mirror_b'), value(d, 'mirror_c')], ['left', 'right']);
});

for (const input of ['keyboard', 'pointer']) {
  test(`PZL-301: three beams and two mirrors on their receivers make the optical lock, by ${input}`, () => {
    const d = begin(U03, { input, flags: BEAMS });
    walkThrough(d, U03 + '.mirror_b');
    d.choose('Center');
    assert.match(d.read().join(' '), /^The cyan beam runs straight down the middle, short of the brass receiver\.$/);
    assert.equal(value(d, 'mirror_b'), 'center');
    d.choose('(Step back)');
    d.read();
    assert.equal(d.state.mode, 'play');
    walkThrough(d, U03 + '.mirror_c');
    d.choose('Center');
    assert.match(d.read().join(' '), /^The cyan beam runs straight down the middle, short of the brass receiver\.$/);
    d.choose('West');
    assert.match(d.read().join(' '), /^The cyan beam swings West, square onto the brass receiver/);
    assert.equal(value(d, 'mirror_c'), 'left');
    assert.equal(d.state.mode, 'play');
    assert.match(walkThrough(d, U03 + '.phase_comparator'), /A \(PLAZA\): GREEN.*B \(BEACON\): AMBER.*C \(DOME\): GREEN.*OPTICAL LOCK: OPEN/);
    assert.equal(d.state.flags[OPTICAL], undefined);
    walkThrough(d, U03 + '.mirror_b');
    d.choose('West');
    assert.match(d.read().join(' '), /^The cyan beam runs off to the West wall and misses the brass receiver/);
    assert.equal(value(d, 'mirror_b'), 'left');

    d.events.length = 0;
    d.choose('East');
    assert.match(d.read().join(' '), /Three cyan beams meet/);
    assert.equal(d.state.mode, 'play');
    assert.equal(d.state.flags[OPTICAL], true);
    for (const id of ['mirror_turn', 'beam_lock', 'puzzle_solve']) assert.ok(sounds(d).includes(id), id);
    for (const slug of ['plinth', 'belfry', 'sextant']) assert.equal(noteOf(d, 'calavero.note.' + slug).done, true);
    assert.match(walkThrough(d, U03 + '.phase_comparator'), /OPTICAL LOCK: GREEN/);
    for (const [letter, stop] of [['b', 'East'], ['c', 'West']]) assert.match(walkThrough(d, `${U03}.mirror_${letter}`), new RegExp(`latched on ${stop}\\.`));
    assert.equal(d.state.flags[IRIS], undefined);
  });
}

test('PZL-301: no beam or mirror can be missing, and the surface can supply the last one', () => {
  const ready = { [S + 'mirror_a']: 'lunar', [S + 'mirror_b']: 'right', [S + 'mirror_c']: 'left' };
  const check = (flags, controls) => {
    const d = begin(U03, { flags, controls });
    startScript({ state: d.state, world, events: d.events }, S + 'act3.check_optical');
    d.read();
    return Boolean(d.state.flags[OPTICAL]);
  };
  for (const beam of BEAMS) assert.equal(check(BEAMS.filter((id) => id !== beam), ready), false, beam);
  for (const [id, off] of [['mirror_a', 'aux'], ['mirror_b', 'left'], ['mirror_b', 'center'], ['mirror_c', 'center'], ['mirror_c', 'right']]) {
    assert.equal(check(BEAMS, { ...ready, [S + id]: off }), false, id);
  }
  assert.equal(check(BEAMS, ready), true);
});

// --- PZL-303, the intake ---

for (const input of ['keyboard', 'pointer']) {
  for (const order of [[OIL, PIN], [PIN, OIL]]) {
    test(`PZL-303: the intake gear takes ${order.map((id) => id.split('.')[1]).join(', then ')}, by ${input}`, () => {
      const d = begin(U05, { input });
      assert.match(walkThrough(d, U05 + '.intake_gear'), /wants oil and a pin/);
      assert.equal(noteOf(d, S + 'note.sluice').done, false);
      assert.match(walkThrough(d, U05 + '.east_bulkhead'), /jammed/);
      assert.equal(d.state.currentRoom, U05);

      d.state.inventory.push(order[0]);
      use(d, order[0], U05 + '.intake_gear');
      assert.match(walkThrough(d, U05 + '.intake_gear'), order[0] === OIL ? /wants a bronze pin/ : /Good oil/);
      assert.equal(d.state.flags[S + 'sluice_gear_freed'], undefined);
      d.state.inventory.push(order[1]);
      assert.match(use(d, order[1], U05 + '.intake_gear'), /One good turn/);
      assert.deepEqual([d.state.inventory.includes(OIL), d.state.inventory.includes(PIN)], [true, false]);
      assert.equal(d.state.flags[S + 'sluice_gear_freed'], undefined);

      d.events.length = 0;
      assert.match(walkThrough(d, U05 + '.intake_gear'), /neutral/);
      assert.equal(d.state.flags[S + 'sluice_gear_freed'], true);
      for (const id of ['capstan_turn', 'bulkhead_open', 'puzzle_solve']) assert.ok(sounds(d).includes(id), id);

      assert.match(walkThrough(d, U05 + '.east_door'), /pale fig roots/);
      assert.equal(d.state.currentRoom, U06);
      walkThrough(d, U06 + '.west_door');
      assert.equal(d.state.currentRoom, U05);
    });
  }
}

test('PZL-303: oiling the gear twice is harmless', () => {
  const d = begin(U05, { items: [OIL, PIN] });
  use(d, OIL, U05 + '.intake_gear');
  assert.match(use(d, OIL, U05 + '.intake_gear'), /already/);
  assert.equal(d.state.equippedItem, OIL);
});

// --- PZL-303, the pillars ---

const inVault = (options) => begin(U06, { flags: [S + 'u06_entered', S + 'sluice_gear_freed'], ...options });

test('PZL-303: a pull out of range changes nothing, and the Reset Chain starts over', () => {
  const d = inVault();
  assert.deepEqual(pressures(d), [70, 10, 40]);
  const before = structuredClone(d.state.controls);
  assert.match(pull(d, 'M'), /Limit alarm flashes red!.*Pillar A: 70 BAR\. Pillar B: 10 BAR\. Pillar C: 40 BAR/);
  assert.deepEqual(d.state.controls, before);
  assert.ok(sounds(d).includes('ui_cancel'));
  assert.ok(!sounds(d).includes('valve_bleed'));

  assert.match(pull(d, 'R'), /Pillar A: 80 BAR\. Pillar B: 20 BAR\. Pillar C: 20 BAR/);
  pull(d, 'R');
  assert.deepEqual(pressures(d), [90, 30, 0]);
  assert.match(pull(d, 'R'), /Limit alarm/);
  assert.deepEqual(pressures(d), [90, 30, 0]);

  assert.match(walkThrough(d, U06 + '.reset_chain'), /Pillar A: 70 BAR\. Pillar B: 10 BAR\. Pillar C: 40 BAR/);
  assert.deepEqual(pressures(d), [70, 10, 40]);
});

for (const input of ['keyboard', 'pointer']) {
  for (const order of ['LLR', 'LRL', 'RLL']) {
    test(`PZL-303: ${order} equalizes the pillars, by ${input}`, () => {
      const d = inVault({ input });
      for (const letter of order.slice(0, 2)) {
        pull(d, letter);
        assert.equal(pressures(d).reduce((a, b) => a + b), 120);
        assert.equal(d.state.flags[HYDRAULIC], undefined);
      }
      d.events.length = 0;
      const text = pull(d, order[2]);
      assert.match(text, /Pillar A: 40 BAR\. Pillar B: 40 BAR\. Pillar C: 40 BAR/);
      assert.match(text, /A town that fears the stone beneath its feet stops being a home\. Tell nobody\. \.\.\.Right, Doctor\. Not a word\./);
      assert.deepEqual(pressures(d), [40, 40, 40]);
      assert.equal(d.state.flags[S + 'pillars_equalized'], true);
      assert.equal(d.state.flags[HYDRAULIC], true);
      assert.deepEqual(sounds(d).filter((id) => ['valve_bleed', 'hydraulic_equalize', 'puzzle_solve'].includes(id)),
        ['valve_bleed', 'hydraulic_equalize', 'puzzle_solve']);
      for (const id of ['calavero.note.seabed', S + 'note.sluice']) assert.equal(noteOf(d, id).done, true);

      // Latched: nothing moves the pillars now.
      for (const target of ['valve_l', 'valve_m', 'valve_r', 'reset_chain']) {
        assert.match(walkThrough(d, `${U06}.${target}`), /latched/);
      }
      assert.deepEqual(pressures(d), [40, 40, 40]);
    });
  }
}

test('PZL-303: gauges read true, and the Reset Chain works, at every pressure the valves can reach', () => {
  const moves = [[-20, 10, 10], [10, -20, 10], [10, 10, -20]];
  const queue = [[70, 10, 40]];
  const seen = new Set([queue[0].join()]);
  for (const at of queue) {
    for (const move of moves) {
      const next = at.map((bar, i) => bar + move[i]);
      if (next.some((bar) => bar < 0 || bar > 120) || seen.has(next.join())) continue;
      seen.add(next.join());
      queue.push(next);
    }
  }
  assert.ok(seen.has('40,40,40'));
  const d = inVault();
  for (const [a, b, c] of queue) {
    Object.assign(d.state.controls, { [S + 'pillar_a']: a, [S + 'pillar_b']: b, [S + 'pillar_c']: c });
    const text = walkThrough(d, U06 + '.arch_gauge_board');
    assert.ok(text.includes(`Pillar A: ${a} BAR. Pillar B: ${b} BAR. Pillar C: ${c} BAR.`), text);
    walkThrough(d, U06 + '.reset_chain');
    assert.deepEqual(pressures(d), [70, 10, 40]);
  }
});

test('PZL-303: the camera is on the ceiling when the cracks calm, and comes back to Cheryl', () => {
  // One pull short of level.
  const d = inVault({ controls: { [S + 'pillar_a']: 60, [S + 'pillar_b']: 30, [S + 'pillar_c']: 30 } });
  d.interact(U06 + '.valve_l');
  const seen = { amber: 0, calm: 0 };
  for (let i = 0; d.state.mode === 'script'; i++) {
    assert.ok(i < 3000, 'the scene ends');
    const { state } = d;
    // The view is 216 pixels tall and stops at the top of the room.
    if (state.camera?.y === 108 && state.tweens.length === 0) seen[state.flags[HYDRAULIC] ? 'calm' : 'amber']++;
    else if (state.flags[HYDRAULIC] && !seen.calm) assert.fail('the cracks calm out of sight');
    if (state.script.wait.type === 'say') d.confirm();
    else d.tick();
  }
  assert.ok(seen.amber >= 20 && seen.calm >= 40, JSON.stringify(seen));
  assert.deepEqual([d.state.camera, d.state.flags[HYDRAULIC]], [null, true]);
});

test('PZL-302: the notches are chosen along the bottom, clear of the forks', () => {
  for (const slug of ['low', 'mid', 'high']) {
    const step = world.scripts[`${S}u02.baffle_${slug}.tune`].find(({ choice }) => choice);
    assert.equal(step.layout, 'bottom', slug);
  }
});

test('the King Tide Gauge is still a threat, and never a clock', () => {
  const text = walkThrough(inCore(), U07 + '.east_pier_plaque');
  assert.match(text, /straining at the outer gates.*holding.*rather not find out for how long/);
  assert.doesNotMatch(text, /as long as I need|\d|minute|hour/);
});

test("Dr. Vane's last log is there to be read", () => {
  const text = walkThrough(inVault(), U06 + '.vane_log_4');
  assert.match(text, /19 October 1898/);
  assert.match(text, /trust the Moon, and tell nobody\. -- H\. Vane\./);
});

test("Dr. Vane's last log is not repeated to someone who has read it, and stays whole for someone who has not", () => {
  const reader = inVault();
  walkThrough(reader, U06 + '.vane_log_4');
  pull(reader, 'L');
  pull(reader, 'L');
  const answer = pull(reader, 'R');
  assert.match(answer, /Forty bar, Doctor, just as you asked\. And not a word to anybody\./);
  assert.doesNotMatch(answer, /stops being a home/);

  const latecomer = inVault();
  for (const letter of 'LLR') pull(latecomer, letter);
  assert.match(walkThrough(latecomer, U06 + '.vane_log_4'), /19 October 1898.*stops being a home.*tell nobody/);
});

// --- The Iris Door ---

const names = Object.keys(locks);
const orders = names.flatMap((a) => names.filter((b) => b !== a).map((b) => [a, b, names.find((c) => c !== a && c !== b)]));

for (const order of orders) {
  test(`the Iris Door opens after ${order.join(', ')}, and not before`, () => {
    const d = begin(U01, { spawn: 'from_u02', flags: BEAMS, items: [SPANNER, PIN, OIL] });
    d.state.notebook.push({ id: S + 'note.dry_dock', done: false });
    for (const name of order) {
      assert.equal(noteOf(d, S + 'note.dry_dock').done, false);
      assert.equal(d.state.flags[IRIS], undefined);
      assert.equal(noteOf(d, S + 'note.core'), undefined);
      travel(d, U03);
      assert.match(walkThrough(d, U03 + '.iris_door'), new RegExp(`${name.toUpperCase()}: RED`));
      assert.equal(d.state.currentRoom, U03);
      d.events.length = 0;
      locks[name](d);
    }
    assert.equal(d.state.flags[IRIS], true);
    assert.equal(noteOf(d, S + 'note.core').done, false);
    assert.equal(noteOf(d, S + 'note.dry_dock').done, true, 'the lockdown has nothing left to ask for');
    assert.ok(sounds(d).includes('iris_open'));
    travel(d, U07);
    travel(d, U03);
  });
}

// --- PZL-304 ---

const RINGS = [
  ['vernier_outer', 'Outer Ring (Optical)', '34 DEG SW'],
  ['vernier_middle', 'Middle Ring (Acoustic)', 'III-I-IV'],
  ['vernier_inner', 'Inner Ring (Hydraulic)', '40 BAR'],
];
const inCore = (options) => begin(U07, { flags: DONE, ...options });

test('PZL-304: the lever names every ring that disagrees, and no other', () => {
  const d = inCore();
  for (let mask = 0; mask < 125; mask++) {
    const stops = RINGS.map(([slug], i) => world.controls[S + slug].domain[Math.floor(mask / 5 ** i) % 5]);
    if (RINGS.every(([, , target], i) => stops[i] === target)) continue;
    RINGS.forEach(([slug], i) => { d.state.controls[S + slug] = stops[i]; });
    const text = walkThrough(d, U07 + '.phaselock_lever');
    RINGS.forEach(([, label, target], i) => {
      const complaint = `${label} is still off its line.`;
      assert.equal(text.includes(complaint), stops[i] !== target, `${stops}: ${text}`);
      assert.ok(!text.includes(target), `the lever gives nothing away: ${text}`);
    });
  }
  assert.equal(d.state.cityPhase, 'changed');
  assert.equal(d.state.flags[S + 'act3_complete'], undefined);
  assert.ok(sounds(d).includes('ui_cancel'));
});

test('PZL-304: the cracked readout has a lamp for each ring, and none of the answers', () => {
  const d = inCore();
  for (let mask = 0; mask < 8; mask++) {
    RINGS.forEach(([slug, , target], i) => { d.state.controls[S + slug] = mask & (1 << i) ? target : world.controls[S + slug].default; });
    const text = walkThrough(d, U07 + '.lunar_ephemeris');
    ['OPTICAL', 'ACOUSTIC', 'HYDRAULIC'].forEach((label, i) => {
      assert.ok(text.includes(`${label}: ${mask & (1 << i) ? 'STEADY' : 'HUNTING'}.`), text);
    });
    assert.doesNotMatch(text, /DEG|BAR|\d|III|IV/);
  }
});

test('the second master lock brings one boom from the gates, whichever it is, and it is never a clock', () => {
  for (const order of orders) {
    const d = begin(U01, { spawn: 'from_u02', flags: BEAMS, items: [SPANNER, PIN, OIL] });
    order.forEach((name, n) => {
      d.events.length = 0;
      locks[name](d);
      assert.equal(sounds(d).filter((id) => id === 'wrongness_thrum').length, n === 1 ? 1 : 0, `${order} at ${name}`);
      assert.equal(d.state.flags[S + 'tide_leaning'], n >= 1 ? true : undefined);
      assert.deepEqual([d.state.mode, d.state.screen.shake], ['play', 0]);
    });
  }
  const said = JSON.stringify(world.scripts[S + 'act3.check_tide']);
  assert.match(said, /King Tide/);
  assert.doesNotMatch(said, /minute|hour|hurry/);
});

for (const input of ['keyboard', 'pointer']) {
  test(`PZL-304: from the Iris Door to a saved Calavero, by ${input}`, () => {
    const d = begin(U03, { input, flags: DONE.filter((flag) => flag !== S + 'u07_entered') });
    d.state.notebook.push({ id: S + 'note.dry_dock', done: false }, { id: S + 'note.core', done: false });
    assert.match(walkThrough(d, U03 + '.south_door'), /forty-foot pendulum.*off its line/);
    assert.equal(d.state.currentRoom, U07);
    openConsole(d);
    assert.equal(d.state.script.stage.id, 'live_core');
    const text0 = d.read().join(' ');
    assert.match(text0, /white-gold crosshair.*Phase-Lock Lever has let go/);
    for (const [slug, , target] of RINGS) assert.equal(value(d, slug), target);
    assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y, d.state.cheryl.facing], [280, 360, 'up'], 'in front of the lever');
    d.tick();
    assert.equal(d.state.ui.focusTarget, U07 + '.phaselock_lever');
    assert.equal(d.state.mode, 'play');
    assert.equal(d.state.flags[S + 'vernier_aligned'], true);

    d.events.length = 0;
    d.save = null;
    d.interact(U07 + '.phaselock_lever');
    const lines = [];
    const overlays = new Set();
    let last = null;
    for (let i = 0; d.state.mode === 'script'; i++) {
      assert.ok(i < 3000, 'the climax ends');
      const { dialog, wait } = d.state.script;
      overlays.add(d.state.screen.overlay);
      if (dialog && dialog.lines !== last) lines.push(dialog.lines.join(' '));
      last = dialog?.lines ?? null;
      if (wait.type === 'say') d.confirm();
      else d.tick();
      // The new phase and the new room come together, so no save can hold one without the other.
      assert.equal(d.state.cityPhase === 'saved', d.state.currentRoom === CITY);
    }
    const text = lines.join(' ');
    assert.match(text, /hammers on the outer sea-gates.*one very tired tourist\. Hold together, Calavero\./);
    assert.match(text, /glides into silent orbit/);
    assert.match(text, /The bay has come quietly back.*walk home to No\. 4 Terrace/);
    assert.ok(overlays.has('phaselock_orbit'));
    assert.ok(sounds(d).includes('wrongness_thrum'));
    assert.ok(sounds(d).includes('phaselock_surge'));

    const { state } = d;
    assert.deepEqual([state.cityPhase, state.currentRoom, state.mode], ['saved', CITY, 'play']);
    const { x, y } = getRoom(world, CITY, 'saved').spawns.from_epilogue;
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [x, y]);
    assert.deepEqual([state.camera, state.screen.overlay, state.screen.fade], [null, null, 0]);
    assert.equal(state.flags[S + 'act3_complete'], true);
    assert.deepEqual(['dry_dock', 'core'].map((slug) => noteOf(d, S + 'note.' + slug).done), [true, true]);
    assert.equal(noteOf(d, 'calavero.note.epilogue').done, false);

    // The autosave holds the saved town and resumes in it.
    assert.ok(d.save);
    const resumed = deserialize(d.save, world);
    assert.deepEqual([resumed.cityPhase, resumed.currentRoom, resumed.mode], ['saved', CITY, 'play']);
    const saved = JSON.parse(d.save);
    delete resumed.ui.inputMode; // the one thing in `ui` that is never saved
    const differing = Object.keys(saved).filter((key) => JSON.stringify(resumed[key]) !== JSON.stringify(saved[key]));
    assert.deepEqual(differing, []);
  });
}
