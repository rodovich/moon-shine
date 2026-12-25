// Issue #70: what the interact key finds when Cheryl stands a little to one side of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { CARDINALS, DIRECTIONS, FACINGS, createState } from '../src/engine/state.js';
import { nearbyTarget, step } from '../src/engine/simulation.js';
import { reachPoints } from '../src/engine/pathfinding.js';
import {
  buildCollisionGrid, createWorld, currentRoom, findEntity, getFootprint, getVisibleEntities, isBodyFree, isInteractive, rectCenter,
} from '../src/engine/world.js';

const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const PHASES = ['normal', 'changed'];
const REPRODUCED = [
  [CITY, 'calavero.city.barber_mirror'],
  ['selenostat.u04', 'selenostat.u04.diagnostic_printer'],
  ['selenostat.u07', 'selenostat.u07.vernier_console'],
  [CITY, 'calavero.laundry_auntie'],
  [CITY, 'calavero.ferryman'],
  [CITY, 'calavero.olive_seller'],
  [CITY, 'calavero.bellini'],
  [CITY, 'calavero.tile_polisher'],
  [CITY, 'calavero.barber'],
  [CITY, 'calavero.vera'],
  ['selenostat.u06', 'selenostat.u06.valve_l'],
  [CITY, 'calavero.city.pier_bell'],
  [CITY, 'calavero.postman'],
  [CITY, 'calavero.fisherman'],
];

/** A state in a room, in play, with nothing about to fire where she is put. */
function play(room, patch = {}) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room }, patch);
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map(({ id }) => id);
  return state;
}
const look = (state, x, y, facing) => {
  Object.assign(state.cheryl, { x, y, facing });
  return nearbyTarget(state, world);
};
const gap = ([x, y, w, h], [px, py]) => Math.sqrt(Math.max(x - px, 0, px - x - w) ** 2 + Math.max(y - py, 0, py - y - h) ** 2);
const rectOf = ({ entity, door }) => (entity ? getFootprint(entity, world) : door.rect);
const cosine = (facing, [x, y], [cx, cy]) =>
  (DIRECTIONS[facing][0] * (cx - x) + DIRECTIONS[facing][1] * (cy - y)) / Math.sqrt((cx - x) ** 2 + (cy - y) ** 2);

/** Every place on a 4 px grid that she can stand, 4 to 14 px from a footprint. */
function* placesBy(grid, rect) {
  const [x, y, w, h] = rect;
  for (let py = Math.floor((y - 16) / 4) * 4; py <= y + h + 16; py += 4) {
    for (let px = Math.floor((x - 16) / 4) * 4; px <= x + w + 16; px += 4) {
      const away = gap(rect, [px, py]);
      if (away >= 4 && away <= 14 && isBodyFree(grid, px, py)) yield [px, py];
    }
  }
}
/** The facings within 45 degrees of the way to a point: one or two of the four, and one or two diagonals. */
const facingsTo = (at, to) => FACINGS.filter((facing) => cosine(facing, at, to) >= Math.SQRT1_2 - 1e-9);

test('Issue #70: beside or diagonal to each of the 14 reproduced targets, facing it finds it unless something else is in the way', () => {
  for (const [room, id] of REPRODUCED) {
    for (const cityPhase of PHASES) {
      const state = play(room, { cityPhase });
      const grid = buildCollisionGrid(currentRoom(state, world), state, world);
      const entity = findEntity(state, world, id);
      assert.ok(entity, `${id} is there, ${cityPhase}`);
      const rect = getFootprint(entity, world);
      const poses = { cardinal: 0, diagonal: 0 };
      for (const at of placesBy(grid, rect)) {
        for (const facing of facingsTo(at, rectCenter(rect))) {
          const found = look(state, ...at, facing);
          const where = `${id} from ${at} facing ${facing}, ${cityPhase}`;
          assert.ok(found, `${where}: nothing`);
          if (found.id !== id) {
            const other = rectOf(found);
            const isAhead = cosine(facing, at, rectCenter(other)) > cosine(facing, at, rectCenter(rect));
            const isOnItsSpot = reachPoints(found.entity ?? found.door).some((p) => gap([...p, 0, 0], at) <= 8);
            assert.ok(gap(other, at) < gap(rect, at) || isAhead || isOnItsSpot, `${where}: ${found.id} has no better claim`);
          }
          poses[CARDINALS.includes(facing) ? 'cardinal' : 'diagonal']++;
        }
      }
      assert.ok(poses.cardinal >= 28 && poses.diagonal >= 28, `${id}: ${JSON.stringify(poses)}`);
    }
  }
});

test('Issue #70: the reported misses now light the target, prompt for it and answer the key', () => {
  for (const [room, id, x, y] of [
    [CITY, 'calavero.city.barber_mirror', 320, 600],
    ['selenostat.u04', 'selenostat.u04.diagnostic_printer', 484, 128],
    ['selenostat.u07', 'selenostat.u07.vernier_console', 264, 264],
    [CITY, 'calavero.laundry_auntie', 844, 156],
    [CITY, 'calavero.ferryman', 1004, 1036],
  ]) {
    const state = play(room);
    Object.assign(state.cheryl, { x, y, facing: 'right' });
    step(state, world, {});
    assert.equal(state.ui.focusTarget, id);
    assert.ok(state.ui.prompt?.endsWith(findEntity(state, world, id).name), `${id}: ${state.ui.prompt}`);
    step(state, world, { interact: true });
    assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', id]);
  }
});

test('Issue #70: in every room, facing any interactive thing from within 14 px always finds something', () => {
  let poses = 0;
  for (const room of Object.keys(world.rooms)) {
    for (const cityPhase of PHASES) {
      const state = play(room, { cityPhase });
      const here = currentRoom(state, world);
      const grid = buildCollisionGrid(here, state, world);
      for (const entity of getVisibleEntities(here, state, world).filter(isInteractive)) {
        const rect = getFootprint(entity, world);
        for (const at of placesBy(grid, rect)) {
          for (const facing of facingsTo(at, rectCenter(rect))) {
            assert.ok(look(state, ...at, facing), `${entity.id} from ${at} facing ${facing}, ${cityPhase}`);
            poses++;
          }
        }
      }
    }
  }
  assert.ok(poses > 10000, `${poses} poses`);
});

test('Issue #70: nothing is found behind her or farther off than she could reach', () => {
  let poses = 0;
  for (const [room, id] of REPRODUCED) {
    const state = play(room);
    const grid = buildCollisionGrid(currentRoom(state, world), state, world);
    const rect = getFootprint(findEntity(state, world, id), world);
    const [x, y, w, h] = rect;
    const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
    for (const at of placesBy(grid, rect)) {
      // No part of it is ahead of her.
      for (const facing of FACINGS.filter((dir) => corners.every((corner) => cosine(dir, at, corner) < 1e-9))) {
        assert.notEqual(look(state, ...at, facing)?.id, id, `${id} from ${at} facing ${facing}`);
        poses++;
      }
    }
  }
  assert.ok(poses > 800, `${poses} poses`);
  // Bellini's footprint fills x 1300-1308, y 580-588.
  const state = play(CITY);
  assert.equal(look(state, 1288, 568, 'right'), null, '12 px off on each axis is 17 px away');
  assert.equal(look(state, 1292, 572, 'right')?.id, 'calavero.bellini');
  assert.equal(look(state, 1292, 572, 'down-right')?.id, 'calavero.bellini');
  for (const facing of ['up', 'left', 'up-left', 'up-right', 'down-left']) assert.equal(look(state, 1292, 572, facing), null, facing);
  // At the corner of the wide cold-box, turned outwards, its edge is ahead but the box is not.
  const terrace = play('terrace.r00');
  assert.equal(look(terrace, 336, 200, 'down-left'), null);
  assert.equal(look(terrace, 336, 232, 'up-left'), null);
});

test('Issue #70: overlapping parts still go to the one with the nearest reach or most squarely ahead, from the side as well', () => {
  const awayFrom = (entity, at) => Math.min(...reachPoints(entity).map((p) => gap([...p, 0, 0], at)));
  for (const [room, ...ids] of [
    ['terrace.r00', 'terrace.r00.garden_coldbox', 'terrace.r00.coldbox_padlock'],
    ['terrace.r00', 'terrace.r00.catch_basin', 'terrace.r00.basin_drain'],
    ['selenostat.u01', 'selenostat.u01.telemetry_card', 'selenostat.u01.relay_lectern'],
  ]) {
    const state = play(room);
    const grid = buildCollisionGrid(currentRoom(state, world), state, world);
    const parts = ids.map((id) => findEntity(state, world, id));
    const won = new Set();
    const [small] = parts.map((part) => getFootprint(part, world)).sort((a, b) => a[2] * a[3] - b[2] * b[3]);
    for (const at of placesBy(grid, small)) {
      for (const facing of facingsTo(at, rectCenter(small))) {
        const found = look(state, ...at, facing);
        const part = parts.find(({ id }) => id === found.id);
        if (!part) continue; // something else is closer
        won.add(part.id);
        const squareness = (thing) => cosine(facing, at, rectCenter(getFootprint(thing, world)));
        for (const other of parts.filter((thing) => awayFrom(thing, at) < awayFrom(part, at))) {
          assert.ok(squareness(other) < squareness(part), `${part.id}, not ${other.id}, from ${at} facing ${facing}`);
        }
      }
    }
    // The card and its lectern share a reach point, and the card is there to be taken first.
    assert.deepEqual([...won].sort(), room === 'selenostat.u01' ? [ids[0]] : [...ids].sort());
  }
});

test('Issue #70: what is squarely in front wins over somebody to one side of it', () => {
  const state = play(CITY);
  // The laundry auntie stands beside the basket pulley, and the ferryman beside the capstan.
  assert.equal(look(state, 864, 184, 'up')?.id, 'calavero.city.basket_pulley');
  assert.equal(look(state, 844, 180, 'right')?.id, 'calavero.laundry_auntie');
  assert.equal(look(state, 1024, 1064, 'up')?.id, 'calavero.city.harbor_capstan');
  assert.equal(look(state, 1004, 1060, 'right')?.id, 'calavero.ferryman');
});

test('Issue #70: passers-by get no brackets and no prompt from any side', () => {
  let poses = 0;
  for (const cityPhase of PHASES) {
    const state = play(CITY, { cityPhase });
    const room = currentRoom(state, world);
    const grid = buildCollisionGrid(room, state, world);
    const walkers = getVisibleEntities(room, state, world).filter((entity) => entity.ambient);
    assert.ok(walkers.length > 0);
    const ids = new Set(walkers.map(({ id }) => id));
    for (const walker of walkers) {
      const rect = getFootprint(walker, world);
      for (const at of placesBy(grid, rect)) {
        for (const facing of facingsTo(at, rectCenter(rect))) {
          assert.ok(!ids.has(look(state, ...at, facing)?.id), `${walker.id} from ${at} facing ${facing}`);
          poses++;
        }
      }
    }
  }
  assert.ok(poses > 500, `${poses} poses`);
});

test('Issue #70: walking straight up to the Lens Lift acquires focus across its full brass front', () => {
  const state = play(CITY, {
    cityPhase: 'changed',
    flags: { 'calavero.arrival_seen': true, 'calavero.changed_reveal_seen': true, 'calavero.prism_repaired': true },
  });
  for (let x = 236; x <= 260; x += 4) {
    state.cheryl.x = x;
    state.cheryl.y = 476;
    state.cheryl.facing = 'up';
    for (let i = 0; i < 40; i++) step(state, world, { move: { x: 0, y: -1 } });
    assert.equal(state.cheryl.y, 468, `stops flush against lift at x=${x}`);
    assert.equal(state.ui.focusTarget, 'calavero.city.lens_lift', `offers Ride Lens Lift at x=${x}`);
  }
});
