// Issue #70: what the interact key finds when Cheryl stands a little to one side of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { CARDINALS, DIRECTIONS, FACINGS, createState, random } from '../src/engine/state.js';
import { nearbyTarget, step } from '../src/engine/simulation.js';
import { reachPoints } from '../src/engine/pathfinding.js';
import {
  buildCollisionGrid, createWorld, currentRoom, findEntity, getFootprint, getVisibleEntities, inRect, isBodyFree, isDoorOpen, isInteractive, isWalker,
  rectCenter,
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
    ['selenostat.u07', 'selenostat.u07.vernier_console', 248, 296],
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
  // At the end of the wide cold-box, turned outwards, she still has a shoulder to it. Turned right away, she has not.
  const terrace = play('terrace.r00');
  assert.equal(look(terrace, 336, 200, 'down-left')?.id, 'terrace.r00.garden_coldbox');
  assert.equal(look(terrace, 336, 200, 'up-left'), null);
  assert.equal(look(terrace, 336, 232, 'down-left'), null);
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

// --- Shoulder to shoulder ----------------------------------------------------------------------

const BESIDE = [
  ...['postman', 'tommaso', 'olive_seller', 'barber', 'nina', 'aldo', 'fisherman'].map((slug) => [CITY, 'calavero.' + slug]),
  ['selenostat.u03', 'selenostat.u03.mirror_b'], ['selenostat.u03', 'selenostat.u03.mirror_c'],
  [CITY, 'calavero.city.zenith_mirror', 'changed'], ['terrace.r00', 'terrace.r00.garden_coldbox'],
];
/** The cardinals at right angles to the way from `at` to the nearest part of a rect. */
const across = ([dx]) => (dx ? ['up', 'down'] : ['left', 'right']);

test('right beside each of these and facing 90 degrees off, she still finds them unless she is facing something else', () => {
  for (const [room, id, cityPhase = 'normal'] of BESIDE) {
    const state = play(room, { cityPhase });
    const grid = buildCollisionGrid(currentRoom(state, world), state, world);
    const [x, y, w, h] = getFootprint(findEntity(state, world, id), world);
    const [cx, cy] = [x + w / 2, y + h / 2];
    let sides = 0;
    for (const side of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      // As near as she can stand, and then a step out.
      const out = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((n) => isBodyFree(grid, cx + side[0] * (w / 2 + 4 + n), cy + side[1] * (h / 2 + 4 + n)));
      if (out === undefined || out > 8) continue;
      const at = [cx + side[0] * (w / 2 + 4 + out), cy + side[1] * (h / 2 + 4 + out)];
      for (const facing of across(side)) {
        const found = look(state, ...at, facing);
        assert.ok(found, `${id} from ${at} facing ${facing}: nothing`);
        if (found.id !== id) {
          const isAhead = cosine(facing, at, rectCenter(rectOf(found))) > 0.5;
          assert.ok(isAhead || gap(rectOf(found), at) <= gap([x, y, w, h], at), `${id} from ${at} facing ${facing}: ${found.id} has no better claim`);
          continue;
        }
        sides++;
        step(state, world, {});
        assert.ok(state.ui.prompt?.endsWith(findEntity(state, world, id).name), state.ui.prompt);
        Object.assign(state, play(room, { cityPhase })); // whoever walks may have begun to
      }
    }
    assert.ok(sides >= 2, `${id}: ${sides} poses`);
  }
});

test('a doorway is only ever found by facing it, from any place around any of them', () => {
  let poses = 0;
  for (const room of Object.keys(world.rooms)) {
    for (const cityPhase of PHASES) {
      const state = play(room, { cityPhase, flags: { 'terrace.terrace_gate_open': true, ...OPEN_DOORS } });
      const here = currentRoom(state, world);
      const grid = buildCollisionGrid(here, state, world);
      for (const { id, rect } of here.doors) {
        for (const at of placesBy(grid, rect)) {
          const nearest = [0, 1].map((axis) => Math.min(Math.max(at[axis], rect[axis]), rect[axis] + rect[axis + 2]));
          for (const facing of FACINGS) {
            if (Math.max(cosine(facing, at, nearest), cosine(facing, at, rectCenter(rect))) > 1e-9) continue;
            assert.notEqual(look(state, ...at, facing)?.id, id, `${id} from ${at} facing ${facing}, ${cityPhase}`);
            poses++;
          }
        }
      }
    }
  }
  assert.ok(poses > 500, `${poses} poses`);
});

test('passers-by are never found beside her either, and one in front of her is not passed over for somebody at her side', () => {
  const state = play(CITY);
  const room = currentRoom(state, world);
  const grid = buildCollisionGrid(room, state, world);
  for (const walker of getVisibleEntities(room, state, world).filter((entity) => entity.ambient)) {
    for (const at of placesBy(grid, getFootprint(walker, world))) {
      for (const facing of FACINGS) assert.ok(!look(state, ...at, facing)?.entity?.ambient, `${walker.id} from ${at} facing ${facing}`);
    }
  }
  assert.equal(look(state, 588, 552, 'down')?.id, 'calavero.postman');
  state.npcStates['calavero.city.bell_porter'] = { x: 588, y: 564 };
  assert.equal(look(state, 588, 552, 'down'), null);
  assert.equal(look(state, 588, 552, 'right')?.id, 'calavero.postman');
});

test('up from U03 by P4, or off the Lens Lift, a step east leads to the plinth and never back down the hatch', () => {
  for (const way of ['ladder', 'lift']) {
    for (const run of [false, true]) {
      for (let steps = 0; steps <= 20; steps++) {
        const flags = { 'calavero.arrival_seen': true, 'calavero.changed_reveal_seen': true, 'calavero.beam_a_locked': true };
        const state = way === 'lift' ? play(CITY, { cityPhase: 'changed', flags }) : play('selenostat.u03', { cityPhase: 'changed', flags });
        if (way === 'lift') Object.assign(state.cheryl, currentRoom(state, world).spawns.from_lens_lift);
        else {
          Object.assign(state.cheryl, { x: 360, y: 56, facing: 'up' });
          for (let i = 0; state.currentRoom !== CITY; i++) { assert.ok(i < 60); step(state, world, { move: { x: 0, y: -1 } }); }
        }
        // As far as the plinth goes. Past its end there is nothing to find.
        for (let i = 0; i < steps && state.cheryl.x < 1276; i++) step(state, world, { move: { x: 1, y: 0 }, run });
        step(state, world, {});
        assert.deepEqual([state.currentRoom, state.ui.focusTarget], [CITY, 'calavero.city.mosaic_plinth'], `${way}, ${steps} steps`);
        step(state, world, { interact: true });
        assert.deepEqual([state.currentRoom, state.notices.lastInteracted], [CITY, 'calavero.city.mosaic_plinth']);
      }
    }
  }
  // The hatch itself is as easy to use as ever, from in front of it.
  const state = play(CITY, { cityPhase: 'changed' });
  for (const y of [628, 632, 636]) assert.equal(look(state, 1220, y, 'right')?.id, 'calavero.city.p4_door');
  for (let i = 0; state.currentRoom === CITY; i++) { assert.ok(i < 60); step(state, world, { move: { x: 1, y: 0 } }); }
  assert.equal(state.currentRoom, 'selenostat.u03');
});

test('the way from the piazza up to Nina passes the Dog-Walker without stopping for him, with the terriers gone or not', () => {
  for (const cityPhase of PHASES) {
    const state = play(CITY, { cityPhase, flags: { 'calavero.arrival_seen': true, 'calavero.changed_reveal_seen': true, 'calavero.felt_mat_placed': true } });
    for (const [from, dx] of [[1196, 1], [1340, -1]]) {
      for (let y = 196; y <= 212; y += 4) {
        Object.assign(state.cheryl, { x: from, y, facing: dx > 0 ? 'right' : 'left' });
        for (let i = 0; (1340 + 1196 - from - state.cheryl.x) * dx > 0; i++) {
          assert.ok(i < 200, `she gets by at ${y}, ${cityPhase}`);
          step(state, world, { move: { x: dx, y: 0 } });
          assert.notEqual(state.ui.focusTarget, 'calavero.dog_walker', `${state.cheryl.x},${y}`);
        }
      }
    }
    // He is still there to be talked to, from every side but the wall at his back.
    const grid = buildCollisionGrid(currentRoom(state, world), state, world);
    for (const [x, y, facing] of [[1256, 216, 'down'], [1272, 232, 'left'], [1244, 232, 'right']]) {
      assert.ok(isBodyFree(grid, x, y), `${x},${y}`);
      assert.equal(look(state, x, y, facing)?.id, 'calavero.dog_walker');
    }
  }
});

// --- Corners ----------------------------------------------------------------------------------

/** Hold a direction from a place: where she is after each tick. */
function trail(state, [x, y], [dx, dy], ticks) {
  Object.assign(state.cheryl, { x, y });
  return Array.from({ length: ticks }, () => {
    step(state, world, { move: { x: dx, y: dy } });
    return [state.cheryl.x, state.cheryl.y];
  });
}

test('the five corners measured in the last playtest let her by wherever there is ground beside them', () => {
  const settled = () => play(CITY, { flags: { 'calavero.arrival_seen': true } });
  const grid = buildCollisionGrid(currentRoom(settled(), world), settled(), world, isWalker);
  // Up to the clock bench from the measured spot, round its right end and on as far as the wall behind.
  const bench = trail(settled(), [287, 508], [0, -1], 32);
  assert.deepEqual(bench.at(-1), [292, 484]);
  // The bell bench backs on to a ledge, and the measured spot is inside that. From above, she goes in beside it.
  assert.ok(!isBodyFree(grid, 1121, 252));
  const bell = trail(settled(), [1121, 212], [0, 1], 24);
  assert.deepEqual(bell.at(-1), [1116, 236]);
  // The lemon tree and the planter stand in a gap in a wall, flush with it on both sides. There she just stops.
  for (const [x, y, flush] of [[209, 204, 196], [223, 204, 196], [209, 316, 308]]) {
    for (let d = -7; d <= 7; d++) assert.ok(!isBodyFree(grid, x + d, flush - 1), `no way through at ${x + d}`);
    const walk = trail(settled(), [x, y], [0, -1], 30);
    assert.ok(walk.every(([at]) => at === x), 'not a pixel aside');
    assert.deepEqual(walk.at(-1), [x, flush]);
  }
});

test('stools, benches, signposts, trees, planters and stair ends let her by from any partial overlap, without a stall or a wobble', () => {
  const base = play(CITY, { flags: { 'calavero.arrival_seen': true } });
  const room = currentRoom(base, world);
  const grid = buildCollisionGrid(room, base, world, isWalker);
  const walkers = getVisibleEntities(room, base, world).filter(isWalker);
  const props = getVisibleEntities(room, base, world)
    .filter(({ id, sprite }) => /bar_stools|sign_market|bench|lemon|planter|olive|urn/.test(id + ' ' + sprite)).map((entity) => getFootprint(entity, world));
  // The solid cells at the sides of every flight of stairs.
  const stairs = new Set([...Object.entries(room.legend)].filter(([, tile]) => /steps/.test(tile.tile ?? tile)).map(([ch]) => ch));
  const ends = room.ground.flatMap((row, r) => [...row].flatMap((ch, c) => (stairs.has(ch) ? [[c * 16 - 16, r * 16], [c * 16 + 16, r * 16]] : [])))
    .filter(([x, y]) => !isBodyFree(grid, x + 8, y + 8)).map(([x, y]) => [x, y, 16, 16]);
  assert.ok(props.length > 20 && ends.length > 10, `${props.length} props, ${ends.length} stair ends`);
  const slid = { props: 0, ends: 0 };
  for (const [kind, rects] of Object.entries({ props, ends })) {
    for (const [x, y, w, h] of rects) {
      for (const facing of CARDINALS) {
        const [dx, dy] = DIRECTIONS[facing];
        for (const d of [1, 4, 5, 6, 7]) {
          for (const end of [0, 1]) {
            // Up against one face of it, with `d` px of her over one end.
            const along = (lo, size) => (end ? lo + size + 4 - d : lo - 4 + d);
            const at = dx ? [dx > 0 ? x - 4 : x + w + 4, along(y, h)] : [along(x, w), dy > 0 ? y - 4 : y + h + 4];
            const aside = (end ? 1 : -1) * d;
            const past = [at[0] + (dx ? 0 : aside), at[1] + (dy ? 0 : aside)];
            if (!isBodyFree(grid, ...at) || isBodyFree(grid, at[0] + dx, at[1] + dy)) continue;
            if (!isBodyFree(grid, ...past) || !isBodyFree(grid, past[0] + dx * 8, past[1] + dy * 8)) continue;
            if (walkers.some((walker) => gap([walker.x, walker.y, 0, 0], at) < 40)) continue;
            if (room.doors.some(({ rect }) => gap(rect, at) < 24)) continue;
            const walk = trail(structuredClone(base), at, [dx, dy], d + 3);
            const where = `${x},${y} from ${at} going ${facing}`;
            assert.deepEqual(walk[d - 1], past, `${where}: a pixel a tick`);
            assert.ok((walk.at(-1)[0] - at[0]) * dx + (walk.at(-1)[1] - at[1]) * dy > 2, `${where}: and on`);
            for (const spot of walk) assert.ok(isBodyFree(grid, ...spot), where);
            slid[kind]++;
          }
        }
      }
    }
  }
  assert.ok(slid.props > 150 && slid.ends > 20, JSON.stringify(slid));
});

test('a held arrow slides her round a wall corner, a bench and a planter, up to 6 px out, without a stall', () => {
  const city = play(CITY);
  const streets = buildCollisionGrid(currentRoom(city, world), city, world);
  const bench = findEntity(city, world, 'calavero.city.clock_bench');
  // Any planter with room to walk up to its left side and on along below it.
  const planter = getVisibleEntities(currentRoom(city, world), city, world).find((entity) => {
    if (entity.sprite !== 'flower_planter') return false;
    const [x, y, w, h] = getFootprint(entity, world);
    return [1, 2, 3, 4, 5, 6].every((d) => isBodyFree(streets, x - 4, y + h + 4 - d)) &&
      Array.from({ length: 40 }, (_, i) => x - 4 + i).every((at) => isBodyFree(streets, at, y + h + 4));
  });
  assert.ok(planter, 'a planter with a corner');
  const corners = [bench, planter].map((entity) => [entity.id, getFootprint(entity, world)]);
  // The first bit of wall in the vault that stands alone at its south-west corner.
  const vault = play('selenostat.u03');
  const walls = buildCollisionGrid(currentRoom(vault, world), vault, world);
  const isOpen = (x, y, w, h) => {
    for (let dy = 4; dy <= h - 4; dy += 4) for (let dx = 4; dx <= w - 4; dx += 4) if (!isBodyFree(walls, x + dx, y + dy)) return false;
    return true;
  };
  let wall = null;
  for (let y = 48; y < 360 && !wall; y += 16) {
    for (let x = 48; x < 480 && !wall; x += 16) {
      if (!isBodyFree(walls, x + 4, y + 12) && isOpen(x - 24, y, 24, 32) && isOpen(x - 24, y + 16, 48, 16)) wall = [x, y, 16, 16];
    }
  }
  assert.ok(wall, 'a wall with a corner');
  for (const [room, name, [x, y, w, h]] of [...corners.map((corner) => [CITY, ...corner]), ['selenostat.u03', 'wall', wall]]) {
    for (const run of [false, true]) {
      for (let d = 1; d <= 6; d++) {
        // Up against one side near the bottom. Aldo is to the left of his bench, so that one is taken from the right.
        const dir = name === bench.id ? -1 : 1;
        const from = dir > 0 ? x - 4 : x + w + 4;
        const state = play(room, room === CITY ? { flags: { 'calavero.arrival_seen': true } } : {});
        Object.assign(state.cheryl, { x: from, y: y + h + 4 - d });
        const grid = buildCollisionGrid(currentRoom(state, world), state, world, isWalker);
        assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), name);
        let stalled = 0;
        for (let i = 0; i < 14; i++) {
          const before = { ...state.cheryl };
          step(state, world, { move: { x: dir, y: 0 }, run });
          if (state.cheryl.x === before.x && state.cheryl.y === before.y) stalled++;
          assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), `${name}: never inside it`);
        }
        assert.equal(stalled, 0, `${name} from ${d} px`);
        assert.equal(state.cheryl.y, y + h + 4, `${name} from ${d} px`);
        assert.ok((state.cheryl.x - from) * dir > 8, `${name}: past the corner`);
      }
    }
  }
});

test('in every room a held arrow slides by the nearer clear way of less than her width, stays put where there is none, and never clips', () => {
  const dice = { rng: 70 };
  const roll = (n) => Math.floor(random(dice) * n);
  let slid = 0;
  let stayed = 0;
  for (const room of Object.keys(world.rooms)) {
    for (const cityPhase of PHASES) {
      const base = play(room, { cityPhase });
      const here = currentRoom(base, world);
      const grid = buildCollisionGrid(here, base, world, isWalker);
      const walkers = getVisibleEntities(here, base, world).filter(isWalker);
      const [w, h] = [here.ground[0].length * 16, here.ground.length * 16];
      const left = { slides: 12, stays: 12 };
      for (let tries = 0; tries < 12000 && left.slides + left.stays > 0; tries++) {
        const [x, y] = [roll(w), roll(h)];
        const [dx, dy] = DIRECTIONS[CARDINALS[roll(4)]];
        if (!isBodyFree(grid, x, y) || isBodyFree(grid, x + dx, y + dy)) continue;
        if (here.doors.some(({ rect: [l, t, dw, dh] }) => gap([l, t, dw, dh], [x, y]) < 24)) continue;
        if (walkers.some((walker) => gap([walker.x, walker.y, 0, 0], [x, y]) < 48)) continue;
        const aside = (d) => [x + (dx ? 0 : d), y + (dy ? 0 : d)];
        const clears = (d) => { const [ax, ay] = aside(d); return isBodyFree(grid, ax, ay) && isBodyFree(grid, ax + dx, ay + dy); };
        const d = [1, 2, 3, 4, 5, 6, 7].find((n) => clears(n) || clears(-n));
        if (left[d === undefined ? 'stays' : 'slides']-- <= 0) { left[d === undefined ? 'stays' : 'slides'] = 0; continue; }
        const state = structuredClone(base);
        Object.assign(state.cheryl, { x, y });
        const where = `${room} ${cityPhase} at ${x},${y} going ${dx},${dy}`;
        if (d === undefined) {
          for (let i = 0; i < 4; i++) step(state, world, { move: { x: dx, y: dy } });
          assert.deepEqual([state.cheryl.x, state.cheryl.y], [x, y], where);
          stayed++;
          continue;
        }
        for (let i = 0; i < d; i++) step(state, world, { move: { x: dx, y: dy } });
        const ways = [d, -d].filter(clears).map((n) => String(aside(n)));
        assert.ok(ways.includes(String([state.cheryl.x, state.cheryl.y])), `${where}: ${state.cheryl.x},${state.cheryl.y}, not ${ways}`);
        step(state, world, { move: { x: dx, y: dy } });
        assert.ok((state.cheryl.x - x) * dx + (state.cheryl.y - y) * dy > 0, `${where}: and on`);
        assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), where);
        slid++;
      }
    }
  }
  assert.ok(slid > 100 && stayed > 100, `${slid} slid, ${stayed} stayed`);
});

test('beside every open doorway, no held arrow slides her into one that is not straight ahead', () => {
  let poses = 0;
  for (const room of Object.keys(world.rooms)) {
    const base = play(room, { cityPhase: 'changed', flags: { 'calavero.arrival_seen': true, 'terrace.terrace_gate_open': true, 'calavero.p1_bakery_open': true } });
    const here = currentRoom(base, world);
    const grid = buildCollisionGrid(here, base, world, isWalker);
    for (const { rect: [l, t, w, h] } of here.doors) {
      for (let y = t - 7; y < t + h + 8; y += 3) {
        for (let x = l - 7; x < l + w + 8; x += 3) {
          if (!isBodyFree(grid, x, y) || inRect([l, t, w, h], x, y)) continue;
          for (const facing of CARDINALS) {
            const [dx, dy] = DIRECTIONS[facing];
            const state = structuredClone(base);
            Object.assign(state.cheryl, { x, y });
            for (let i = 0; i < 9 && state.mode === 'play'; i++) {
              const at = [state.cheryl.x, state.cheryl.y];
              step(state, world, { move: { x: dx, y: dy } });
              if (state.currentRoom === room) continue;
              assert.ok(here.doors.some(({ rect }) => [0, 1, 2].some((n) => inRect(rect, at[0] + dx * n, at[1] + dy * n))), `${room} ${x},${y} ${facing}`);
              break;
            }
            poses++;
          }
        }
      }
    }
  }
  assert.ok(poses > 200, `${poses} poses`);
});

// `mouth` is the way out of the doorway, into the room.
const OPEN_DOORS = {
  'calavero.p1_bakery_open': true, 'selenostat.p3_pipefitter_open': true, 'calavero.u02_bulkhead_open': true, 'selenostat.u03_door_open': true,
};
const PASSED = [
  ['the Relay Hall door in Market Square', CITY, 'calavero.city.p1_cellar', [0, 1]],
  ['P3 in the lane', CITY, 'calavero.city.p3_door', [1, 0]],
  ['the ladder of U01', 'selenostat.u01', 'selenostat.u01.p1_ladder', [0, 1]],
  ['the east door of U01', 'selenostat.u01', 'selenostat.u01.east_door', [-1, 0]],
  ['the south door of U01', 'selenostat.u01', 'selenostat.u01.south_door', [0, -1]],
];

for (const [name, room, id, [mx, my]] of PASSED) {
  test(`walking past ${name}, open, a held arrow never slides her into it`, () => {
    const setting = () => ({ flags: { 'calavero.arrival_seen': true, 'calavero.first_descent_seen': true, 'selenostat.bottle_seen': true, ...OPEN_DOORS } });
    const base = play(room, setting());
    const here = currentRoom(base, world);
    const door = here.doors.find((one) => one.id === id);
    assert.ok(isDoorOpen(door, base, world), 'it is open');
    const [l, t, w, h] = door.rect;
    const side = my ? 0 : 1; // the axis along its face
    const [lo, hi] = [door.rect[side], door.rect[side] + door.rect[side + 2]];
    const edge = my > 0 ? t + h : my < 0 ? t : mx > 0 ? l + w : l; // where the room begins
    /** A place `out` px into the room from the doorway and `at` along its face. */
    const spot = (at, out) => (my ? [at, edge + my * out] : [edge + mx * out, at]);

    /** Hold a direction from a spot. Returns how far she was moved sideways. */
    const hold = (inWorld, state, [x, y], [dx, dy], ticks, run) => {
      Object.assign(state.cheryl, { x, y });
      const isToward = dx === -mx && dy === -my;
      let aside = 0;
      for (let i = 0; i < ticks && state.mode === 'play'; i++) {
        const before = [state.cheryl.x, state.cheryl.y];
        step(state, inWorld, { move: { x: dx, y: dy }, run });
        const where = `from ${x},${y} going ${dx},${dy}, at ${before}`;
        if (state.currentRoom !== room) {
          // Only by walking straight at it, with the doorway right ahead of her.
          assert.ok(isToward && before[side] >= lo && before[side] < hi, where);
          break;
        }
        assert.ok(isToward || !inRect(door.rect, state.cheryl.x, state.cheryl.y), where);
        aside += dx ? Math.abs(state.cheryl.y - before[1]) : Math.abs(state.cheryl.x - before[0]);
      }
      return aside;
    };

    // The room as it is: along the whole face in every lane near it, and up against every corner about it.
    const grid = buildCollisionGrid(here, base, world, isWalker);
    const along = [side ? [0, 1] : [1, 0], side ? [0, -1] : [-1, 0]];
    let walks = 0;
    for (let out = 1; out <= 10; out++) {
      for (const dir of along) {
        const from = [30, 20, 12, 4].map((back) => spot(dir[side] > 0 ? lo - back : hi + back, out)).find((at) => isBodyFree(grid, ...at));
        // In the nearest lanes the jambs are in her way, so she starts in the mouth itself.
        for (const run of [false, true]) {
          hold(world, structuredClone(base), from ?? spot((lo + hi) / 2, out), dir, 40, run);
          walks++;
        }
      }
    }
    assert.equal(walks, 40);
    let slides = 0;
    for (let out = 1; out <= 28; out++) {
      for (let at = lo - 28; at <= hi + 28; at += 1) {
        const [x, y] = spot(at, out);
        if (!isBodyFree(grid, x, y)) continue;
        for (const facing of CARDINALS) {
          const [dx, dy] = DIRECTIONS[facing];
          if (isBodyFree(grid, x + dx, y + dy)) continue;
          // Only where 7 px or less to one side is past the corner, or she would not budge.
          const clears = (d) => isBodyFree(grid, x + (dx ? 0 : d), y + (dy ? 0 : d)) && isBodyFree(grid, x + dx + (dx ? 0 : d), y + dy + (dy ? 0 : d));
          if (![1, 2, 3, 4, 5, 6, 7].some((d) => clears(d) || clears(-d))) continue;
          if (hold(world, structuredClone(base), [x, y], [dx, dy], 9, false) > 0) slides++;
        }
      }
    }
    assert.ok(slides > 0, `${slides} slides round real corners`);

    // And with a post set down at either end of the mouth, so that the doorway is the only way round it.
    for (const dir of along) {
      const content = structuredClone(CONTENT);
      const start = dir[side] > 0 ? hi - 8 : lo;
      const [px, py] = spot(start, my < 0 || mx < 0 ? 8 : 0);
      const post = { id: `${room}.test_post`, x: px + 4, y: py + 4, footprint: [px, py, 8, 8], solid: true };
      const target = content.rooms[room] ?? Object.values(content.rooms).find((one) => one.id === room);
      target.entities.push(post);
      const posted = createWorld(content);
      const from = spot(dir[side] > 0 ? Math.max(start - 8, lo + 4) : Math.min(start + 16, hi - 4), 2);
      const withPost = buildCollisionGrid(currentRoom(base, posted), base, posted, isWalker);
      const inside = spot(from[side], -4);
      assert.ok(isBodyFree(withPost, ...from) && isBodyFree(withPost, ...inside), 'open mouth');
      assert.ok(isBodyFree(withPost, inside[0] + dir[0] * 8, inside[1] + dir[1] * 8), 'the way round is through the door');
      for (const run of [false, true]) {
        const state = structuredClone(base);
        assert.equal(hold(posted, state, from, dir, 30, run), 0, 'not a pixel aside');
        assert.equal(state.currentRoom, room);
        const flush = spot(dir[side] > 0 ? start - 4 : start + 12, 2);
        assert.deepEqual([state.cheryl.x, state.cheryl.y], flush, 'up against the post');
      }
    }
  });
}
