import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { CITY_GROUND, CITY_GROUND_CHANGED, CITY_LEGEND, CITY_TILES } from '../src/data/zones/calavero/map.js';
import { facingToward, findPath, findPathToEntity, hasClearLine, reachPoints } from '../src/engine/pathfinding.js';
import { ambientAt, step } from '../src/engine/simulation.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { UI_LAYOUT, hitTestUI, notebookLines, wrapText } from '../src/engine/ui-layout.js';
import {
  BODY, CELL, buildCollisionGrid, createWorld, getFootprint, getRoom, getVisibleEntities,
  cameraFor, isBodyFree, isDoorOpen, isOnStairs, isInteractive, isNpc, isSolidEntity, isWalker, rectCenter, targetAt,
} from '../src/engine/world.js';
import { measureText } from '../src/gfx/font.js';
import { paletteFor } from '../src/gfx/palette.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { bakeRoom } from '../src/gfx/tiles.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';

const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const U01 = 'selenostat.u01';
const U02 = 'selenostat.u02';
const N = 'calavero.';
const placements = [CITY, U01, U02];
const feet = ({ x, y }) => [x, y];
const pointAt = (grid, from, to) => findPath(grid, from, to).at(-1) ?? from;
const set = (...flags) => Object.fromEntries(flags.map((flag) => [N + flag, true]));
const released = {
  ...set('felt_mat_placed', 'p1_bakery_open', 'p2_tower_chute_open',
    'p5_conservatory_open', 'u01_mezzanine_ladder_down', 'u02_bulkhead_open'),
  'selenostat.u03_door_open': true,
};

function layout(id, flags, spawn, phase = 'normal', npcStates) {
  const room = getRoom(world, id, phase);
  const state = createState(world, { room: id, spawn, startMode: 'play' });
  state.cityPhase = phase;
  Object.assign(state.flags, flags);
  Object.assign(state.npcStates, npcStates);
  return {
    room, state, grid: buildCollisionGrid(room, state, world),
    entities: getVisibleEntities(room, state, world),
  };
}

function reachable(grid, from, entity) {
  return findPathToEntity(grid, from, { ...entity, footprint: getFootprint(entity, world) }).reached;
}

test('Calavero is 96×72 and every spawn reaches all available targets', () => {
  const room = getRoom(world, CITY);
  assert.equal(room.ground.length, 72);
  assert.ok(room.ground.every((row) => row.length === 96));
  for (const flags of [{}, set('felt_mat_placed'), released]) {
    const { grid, entities } = layout(CITY, flags);
    const targets = entities.filter(isInteractive);
    for (const [spawn, at] of Object.entries(room.spawns)) {
      const failures = targets.filter((entity) => !reachable(grid, feet(at), entity)).map(({ id }) => id);
      // The way in from the belfry is behind the terriers, and only used long after they move.
      if (spawn === 'from_belfry' && !flags[N + 'felt_mat_placed']) continue;
      const expected = flags[N + 'felt_mat_placed'] ? [] :
        [CITY + '.tower_door', CITY + '.tower_plaque', 'calavero.nina'];
      assert.deepEqual(failures, expected, spawn);
    }
  }
});

const center = (column, row) => [column * 16 + 8, row * 16 + 8];
const oldSaves = JSON.parse(readFileSync(new URL('./fixtures/calavero-19d16c9.json', import.meta.url), 'utf8'));

function assertCitySaveProgress(state, original) {
  for (const key of ['flags', 'inventory', 'equippedItem', 'notebook', 'controls', 'stats']) {
    assert.deepEqual(state[key], original[key], key);
  }
  assert.equal(state.currentRoom, CITY);
  assert.equal(state.roomLayouts['terrace.r00'], world.rooms['terrace.r00'].saveLayout);
  assert.equal(state.npcStates['terrace.r00.patio_cat'].facing, original.npcStates['terrace.r00.patio_cat'].facing);
}

for (const [name, original] of Object.entries(oldSaves)) {
  test(`19d16c9 ${name} save loads with all currently open city objectives reachable`, () => {
    const state = deserialize(JSON.stringify(original), world);
    assertCitySaveProgress(state, original);
    const room = getRoom(world, CITY);
    const grid = buildCollisionGrid(room, state, world);
    const from = feet(state.cheryl);
    assert.deepEqual(from, feet(original.cheryl));
    assert.ok(isBodyFree(grid, ...from));
    assert.deepEqual(pointAt(grid, from, center(42, 30)), center(42, 30));
    const unavailable = [CITY + '.tower_door', CITY + '.tower_plaque', N + 'nina'];
    const entities = getVisibleEntities(room, state, world);
    assert.deepEqual(entities.filter(isInteractive)
      .filter((entity) => !reachable(grid, from, entity)).map(({ id }) => id), unavailable);
    for (const door of room.doors.filter((door) => isDoorOpen(door, state, world))) {
      const to = rectCenter(door.rect);
      assert.deepEqual(pointAt(grid, from, to), to, door.id);
    }
    for (const id of Object.keys(original.npcStates).filter((id) => entities.some((e) => e.id === id))) {
      assert.ok(!Object.hasOwn(state.npcStates[id], 'x') && !Object.hasOwn(state.npcStates[id], 'y'), id);
    }
    assert.deepEqual(deserialize(serialize(state), world), state);
  });
}

test('19d16c9 positions inside a house, garden wall or prop move to the nearest connected cell', () => {
  const room = getRoom(world, CITY);
  for (const [column, row] of [[47, 17], [45, 37], [39, 36]]) {
    const original = structuredClone(oldSaves.towers);
    const [x, y] = center(column, row);
    Object.assign(original.cheryl, { x, y, moving: true });
    original.path = { points: [center(42, 30)] };
    original.camera = { x, y };
    original.tweens.push({ kind: 'camera' });
    original.movers['calavero.city.stroller_hoop'] = { to: [x, y] };
    const state = deserialize(JSON.stringify(original), world);
    assertCitySaveProgress(state, original);
    const grid = buildCollisionGrid(room, state, world);
    const from = feet(room.spawns.from_r00);
    const to = feet(state.cheryl);
    const distance = Math.hypot(to[0] - x, to[1] - y);
    assert.ok(!isBodyFree(grid, x, y));
    assert.ok(distance > 0 && distance < 40, String(to));
    assert.ok(isBodyFree(grid, ...to));
    assert.deepEqual(pointAt(grid, from, to), to);
    for (let py = y - 36; py <= y + 36; py += CELL) {
      for (let px = x - 36; px <= x + 36; px += CELL) {
        if (Math.hypot(px - x, py - y) >= distance || !isBodyFree(grid, px, py)) continue;
        assert.notDeepEqual(pointAt(grid, from, [px, py]), [px, py], 'closer reachable cell');
      }
    }
    assert.equal(state.path, null);
    assert.equal(state.camera, null);
    assert.equal(state.cheryl.moving, false);
    assert.ok(!state.tweens.some(({ kind }) => kind === 'camera'));
    assert.ok(!state.movers['calavero.city.stroller_hoop']);
  }
});

test('a free position behind the closed terrier gate relocates to the connected street', () => {
  const original = structuredClone(oldSaves.bakery);
  const [x, y] = center(88, 13);
  Object.assign(original.cheryl, { x, y });
  const state = deserialize(JSON.stringify(original), world);
  const room = getRoom(world, CITY);
  const grid = buildCollisionGrid(room, state, world);
  const from = feet(room.spawns.from_r00);
  const to = feet(state.cheryl);
  assert.ok(isBodyFree(grid, x, y));
  assert.notDeepEqual(pointAt(grid, from, [x, y]), [x, y]);
  assert.deepEqual(pointAt(grid, from, to), to);
  assertCitySaveProgress(state, original);
});

test('each overhead span covers walkable ground', () => {
  const { room, state } = layout(CITY, {});
  const grid = buildCollisionGrid(room, state, world, isWalker);
  assert.equal(room.overhead.length, room.ground.length);
  const spans = new Set();
  for (const [row, line] of room.overhead.entries()) {
    assert.equal(line.length, room.ground[row].length);
    for (const [column, symbol] of [...line].entries()) {
      if (symbol === ' ') continue;
      spans.add(symbol);
      assert.ok(isBodyFree(grid, ...center(column, row)), `${symbol} at ${column},${row}`);
    }
  }
  assert.deepEqual(spans, new Set(['A', 'v', 'b']));
});

// --- Stairs (client issue 4) ---------------------------------------------------------

const isStair = (symbol) => symbol === 'S' || symbol === 'e';
const isOpen = (symbol) => symbol !== undefined && !CITY_TILES[CITY_LEGEND[symbol]].solid;

/** Every flight: a connected run of one kind of stair, as its box in tiles. */
function flightsOf(ground) {
  const seen = new Set();
  const flights = [];
  ground.forEach((line, r) => [...line].forEach((symbol, c) => {
    if (!isStair(symbol) || seen.has(`${c},${r}`)) return;
    const flight = { symbol, c0: c, c1: c, r0: r, r1: r, tiles: 0 };
    const queue = [[c, r]];
    seen.add(`${c},${r}`);
    for (const [x, y] of queue) {
      flight.tiles++;
      Object.assign(flight, {
        c0: Math.min(flight.c0, x), c1: Math.max(flight.c1, x), r0: Math.min(flight.r0, y), r1: Math.max(flight.r1, y),
      });
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (ground[ny]?.[nx] !== symbol || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    flights.push(flight);
  }));
  return flights;
}

/** The tiles along each side of a flight, and the ground `deep` tiles out from each end. */
function surroundings(ground, { symbol, c0, c1, r0, r1 }, deep = 2) {
  const box = (left, right, top, bottom) => {
    const out = [];
    for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) out.push(ground[r]?.[c]);
    return out;
  };
  return symbol === 'S'
    ? { sides: [...box(c0 - 1, c0 - 1, r0, r1), ...box(c1 + 1, c1 + 1, r0, r1)],
      ends: [box(c0, c1, r0 - deep, r0 - 1), box(c0, c1, r1 + 1, r1 + deep)] }
    : { sides: [...box(c0, c1, r0 - 1, r0 - 1), ...box(c0, c1, r1 + 1, r1 + 1)],
      ends: [box(c0 - deep, c0 - 1, r0, r1), box(c1 + 1, c1 + deep, r0, r1)] };
}

for (const [phase, ground] of [['normal', CITY_GROUND], ['changed', CITY_GROUND_CHANGED]]) {
  const flights = flightsOf(ground);
  const name = ({ symbol, c0, r0, c1, r1 }) => `${symbol} ${c0},${r0} to ${c1},${r1}`;

  test(`stairs never turn without a landing (${phase})`, () => {
    ground.forEach((line, r) => [...line].forEach((symbol, c) => {
      if (symbol !== 'S') return;
      for (const [x, y] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
        assert.notEqual(ground[y]?.[x], 'e', `S at ${c},${r} meets e at ${x},${y}`);
      }
    }));
    for (const flight of flights) {
      // The bay covers the foot of the seawall steps, and the risen plaza has broken the South Steps.
      const shut = surroundings(ground, flight, 1).ends.filter((end) => end.every((s) => (s === '~' || s === 'r')));
      assert.ok(shut.length <= 1, name(flight));
      if (shut.length) assert.ok(phase === 'normal' ? flight.r0 === 58 : flight.r0 === 49, name(flight));
      for (const end of surroundings(ground, flight).ends) {
        if (shut.some(([symbol]) => symbol === end.at(-1) || symbol === end[0])) continue;
        assert.ok(end.length >= 4 && end.every((s) => isOpen(s) && !isStair(s)), `${name(flight)} has no landing: ${end.join('')}`);
      }
    }
  });

  test(`every flight is walled along both sides (${phase})`, () => {
    assert.ok(flights.length >= 15);
    for (const flight of flights) {
      const { c0, c1, r0, r1, tiles } = flight;
      assert.equal(tiles, (c1 - c0 + 1) * (r1 - r0 + 1), `${name(flight)} is a plain rectangle`);
      const { sides } = surroundings(ground, flight);
      assert.ok(sides.every((s) => s !== undefined && !isOpen(s)), `${name(flight)} can be left sideways: ${sides.join('')}`);
    }
  });

  test(`every flight joins two places that are otherwise far apart (${phase})`, () => {
    const { room, state } = layout(CITY, released, 'from_r00', phase);
    const grid = buildCollisionGrid(room, state, world, isWalker);
    const from = feet(room.spawns.from_r00);
    for (const flight of flights) {
      const { symbol, c0, c1, r0, r1 } = flight;
      const [cx, cy] = [Math.floor((c0 + c1) / 2), Math.floor((r0 + r1) / 2)];
      assert.deepEqual(pointAt(grid, from, center(cx, cy)), center(cx, cy), `${name(flight)} can be climbed`);
      const [a, b] = symbol === 'S' ? [center(cx, r0 - 1), center(cx, r1 + 1)] : [center(c0 - 1, cy), center(c1 + 1, cy)];
      if (!isBodyFree(grid, ...a) || !isBodyFree(grid, ...b)) continue; // under water or rubble
      const shut = { ...grid, solid: grid.solid.slice() };
      for (let y = r0 * 2; y < (r1 + 1) * 2; y++) shut.solid.fill(1, y * grid.cols + c0 * 2, y * grid.cols + (c1 + 1) * 2);
      const way = findPath(shut, a, b, { smooth: false });
      const arrives = way.at(-1)?.join() === b.join();
      const climb = symbol === 'S' ? r1 - r0 + 2 : c1 - c0 + 2;
      assert.ok(!arrives || way.length / 2 > climb + 24, `${name(flight)}: ${way.length / 2} tiles round`);
    }
  });
}

test('stairs are climbed at four fifths of the pace, by keys, by clicks and by the townsfolk', () => {
  const go = (x, y, facing, intents, ticks) => {
    const { state } = layout(CITY, set('arrival_seen'));
    Object.assign(state.cheryl, { x, y, facing });
    const events = Array.from({ length: ticks }, () => step(state, world, intents)).flat();
    return { state, events };
  };
  const [sx, sy] = center(83, 51);
  const up = go(sx, sy, 'up', { move: { x: 0, y: -1 } }, 32);
  assert.deepEqual([up.state.cheryl.x, up.state.cheryl.y], [sx, sy - 46]);
  assert.deepEqual(up.events.filter(({ type }) => type === 'sfx').map(({ id }) => id), ['step_stair', 'step_stair']);
  const across = go(sx, sy, 'up', { move: { x: -1, y: -1 } }, 16);
  assert.deepEqual([across.state.cheryl.x, across.state.cheryl.y], [sx - 16, sy - 16]);
  const flat = go(...center(84, 46), 'left', { move: { x: -1, y: 0 } }, 32);
  assert.equal(flat.state.cheryl.x, center(84, 46)[0] - 60);
  assert.ok(flat.events.some(({ id }) => id === 'step_stone') && !flat.events.some(({ id }) => id === 'step_stair'));

  const { state } = layout(CITY, set('arrival_seen'));
  Object.assign(state.cheryl, { x: sx, y: sy });
  const camera = cameraFor(state, world);
  step(state, world, { click: { x: sx - camera.x, y: sy - 40 - camera.y } });
  assert.equal(state.cheryl.y, sy - 1.4375);

  const errand = CITY + '.stroller_errand';
  const paces = { true: new Set(), false: new Set() };
  for (let i = 0; i < 6000; i++) {
    const { x, y } = state.npcStates[errand] ?? {};
    step(state, world, {});
    const now = state.npcStates[errand];
    if (x === now.x && y !== undefined && Math.abs(now.y - y) > 0.1 && state.movers[errand]) {
      paces[isOnStairs(state, world, x, y)].add(Math.abs(now.y - y));
    }
  }
  assert.ok(Math.max(...paces.true) <= 0.625 && Math.max(...paces.false) === 0.75, JSON.stringify([[...paces.true], [...paces.false]]));
});

for (const phase of ['normal', 'changed', 'saved']) {
  test(`every street, plaza and stair she can walk to can be tapped to, for all that long detours are cut short (${phase})`, () => {
    const { room, state } = layout(CITY, { ...everyFlag, ...set('arrival_seen') }, 'from_r00', phase);
    Object.assign(state, { insideTriggers: (room.triggers ?? []).map(({ id }) => id) });
    const grid = buildCollisionGrid(room, state, world);
    /** Tap from one spot; the spot she sets off for, or null when something else is there to be tapped. */
    const tap = (from, to) => {
      const probe = structuredClone(state);
      Object.assign(probe.cheryl, { x: from[0], y: from[1] });
      const camera = cameraFor(probe, world);
      const click = { x: to[0] - camera.x, y: to[1] - camera.y };
      if (hitTestUI(click.x, click.y, probe, world) || targetAt(probe, world, ...to) || ambientAt(probe, world, ...to)) return null;
      step(probe, world, { click });
      return probe.path?.goal ?? feet(probe.cheryl);
    };
    // Out from the way in, a tile at a tap, until there is nowhere new.
    const start = room.spawns.from_r00;
    const first = [Math.floor(start.x / 16), Math.floor(start.y / 16)];
    const queue = [first];
    const seen = new Set([first.join()]);
    const missed = new Set();
    let taps = 0;
    for (const [c, r] of queue) {
      for (const [nc, nr] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
        const [from, to] = [center(c, r), center(nc, nr)];
        if (seen.has(`${nc},${nr}`) || !isBodyFree(grid, ...to) || !isBodyFree(grid, ...from)) continue;
        if (!hasClearLine(grid, from, to)) continue;
        seen.add(`${nc},${nr}`);
        queue.push([nc, nr]);
        const goal = tap(from, to);
        if (goal === null) continue;
        taps++;
        if (goal.join() !== to.join()) missed.add(`${from} to ${to}: ${goal}`);
      }
    }
    assert.deepEqual([...missed], []);
    // That walk took in every tile whose middle the pathfinder can reach at all.
    const lost = [];
    for (let r = 0; r < 72; r++) {
      for (let c = 0; c < 96; c++) {
        const to = center(c, r);
        if (seen.has(`${c},${r}`) || !isBodyFree(grid, ...to)) continue;
        if (pointAt(grid, feet(start), to).join() === to.join()) lost.push(`${c},${r}`);
      }
    }
    assert.deepEqual(lost, []);
    assert.ok(taps > 1000, `${taps} taps`);
  });
}

test('climbing bobs her by one pixel, and walking on the flat does not', () => {
  setCanvasFactory(createPixelCanvas);
  configureRenderer({ getRoom, getVisibleEntities, cameraFor, isOnStairs });
  const { state } = layout(CITY, set('arrival_seen'));
  /** The first row, on screen, in which Cheryl's sprite differs from the empty street. */
  const head = (column, row, moveTicks) => {
    const [x, y] = center(column, row);
    const draw = (at) => {
      const surface = createSurface(VIEW_W, VIEW_H);
      const cheryl = { ...state.cheryl, facing: 'up', moving: true, moveTicks, ...at };
      render(surface.ctx, { ...state, mode: 'script', cheryl, camera: { x, y } }, world, createViewState());
      return surface.canvas.data;
    };
    const shown = draw({ x, y });
    const empty = draw({ x: 24, y: 24 });
    for (let i = 0; i < shown.length; i += 4) {
      const [px, py] = [(i / 4) % VIEW_W, Math.floor(i / 4 / VIEW_W)];
      if (Math.abs(px - VIEW_W / 2) < 8 && py > 60 && (shown[i] !== empty[i] || shown[i + 1] !== empty[i + 1])) return py;
    }
    return null;
  };
  // Compared at the same frame of her walk, so that only the ground differs.
  const lift = (ticks) => head(83, 45, ticks) - head(83, 50, ticks);
  assert.deepEqual([0, 4, 8, 12, 16, 24].map(lift), [0, 0, 1, 1, 0, 1]);
});

test('each of the three quay approaches works alone', () => {
  const { grid, room } = layout(CITY, {});
  const routeCuts = [
    { name: 'Clockmaker Stairs', columns: [13, 19], row: 48 },
    { name: 'East Sea-Wall Footbridge', columns: [57, 60], row: 46 },
    { name: 'South Steps', columns: [78, 85], row: 48 },
  ];
  const from = feet(room.spawns.from_r00);
  const to = center(55, 55);
  for (const open of [null, ...routeCuts]) {
    const changed = { ...grid, solid: grid.solid.slice() };
    for (const { columns: [left, right], row } of routeCuts.filter((cut) => cut !== open)) {
      for (let y = row * 2; y < row * 2 + 2; y++) {
        changed.solid.fill(1, y * grid.cols + left * 2, y * grid.cols + (right + 1) * 2);
      }
    }
    const arrives = pointAt(changed, from, to).join() === to.join();
    assert.equal(arrives, open !== null, open?.name ?? 'all approaches closed');
  }
});

for (const id of [U01, U02]) {
  test(`${id} connects every spawn to every visible target and open doorway after releases`, () => {
    const { room, grid, entities } = layout(id, released);
    for (const [spawn, at] of Object.entries(room.spawns)) {
      assert.ok(isBodyFree(grid, ...feet(at)), spawn);
      assert.deepEqual(entities.filter(isInteractive)
        .filter((entity) => !reachable(grid, feet(at), entity)).map(({ id }) => id), [], spawn);
      for (const door of room.doors) {
        const to = rectCenter(door.rect);
        assert.deepEqual(pointAt(grid, feet(at), to), to, `${spawn} to ${door.id}`);
      }
    }
  });
}

for (const [portal, room, spawn, steps] of [
  ['P2', U02, 'from_p2', [U02 + '.bulkhead_lever', U02 + '.west_door', U01 + '.crash_bar']],
  ['P5', U01, 'from_p5', [U01 + '.mezz_ladder', U01 + '.crash_bar']],
]) {
  test(`${portal} landing can escape to Market Square with zero starting items or flags`, () => {
    const d = createDriver(world, { room, spawn, startMode: 'play' });
    assert.deepEqual(d.state.inventory, []);
    assert.deepEqual(d.state.flags, {});
    if (portal === 'P2') {
      const { grid } = layout(U02, {}, spawn);
      assert.notDeepEqual(pointAt(grid, feet(d.state.cheryl), [40, 216]), [40, 216]);
    } else {
      const { grid } = layout(U01, {}, spawn);
      assert.notDeepEqual(pointAt(grid, feet(d.state.cheryl), [88, 56]), [88, 56]);
    }
    d.idle();
    d.read();
    for (const id of [...steps, U01 + '.p1_ladder']) {
      const bottleSeen = d.state.flags['selenostat.bottle_seen'];
      d.interact(id);
      d.idle();
      d.read();
      if (id === U01 + '.crash_bar' && !bottleSeen && d.state.flags['selenostat.bottle_seen'] &&
        !d.state.flags[N + 'p1_bakery_open']) {
        d.interact(id);
        d.read();
      }
    }
    assert.equal(d.state.currentRoom, CITY);
    assert.deepEqual(feet(d.state.cheryl), feet(getRoom(world, CITY).spawns.from_p1));
    assert.deepEqual(d.state.inventory, []);
  });
}

test('U01 floor cannot reach the mezzanine before the ladder drops', () => {
  const { grid, entities, state } = layout(U01, {}, 'from_u02');
  for (const [slug, expected] of [['crash_bar', true], ['telemetry_card', false], ['mezz_ladder', false]]) {
    assert.equal(reachable(grid, feet(state.cheryl), entities.find(({ id }) => id === U01 + '.' + slug)),
      expected, slug);
  }
});

test('19 ambient walkers follow clear waypoints and stay out of solid cells for 200 seconds', () => {
  const { room, state, entities } = layout(CITY, set('arrival_seen'));
  const grid = buildCollisionGrid(room, state, world, isWalker);
  const walkers = entities.filter(isWalker);
  assert.equal(walkers.length, 19);
  for (const actor of walkers) {
    const waypoints = [feet(actor), ...actor.routine.flatMap(({ to }) => to ? [to] : [])];
    for (const [i, to] of waypoints.entries()) {
      assert.ok(isBodyFree(grid, ...to), `${actor.id} waypoint ${to}`);
      assert.deepEqual(pointAt(grid, waypoints.at(i - 1), to), to, actor.id);
    }
  }
  const moved = new Set();
  for (let i = 0; i < 12_000; i++) {
    step(state, world, {});
    for (const actor of walkers) {
      const { x, y } = { ...actor, ...state.npcStates[actor.id] };
      if (x !== actor.x || y !== actor.y) moved.add(actor.id);
      assert.ok(isBodyFree(grid, x, y), `${actor.id} at tick ${i + 1}, ${x},${y}`);
    }
  }
  assert.equal(moved.size, walkers.length);
});

// These sprites are flush with walls, sit on furniture, or lie in the paving.
const mountedOrFlat = new Set([
  'widow_branch', 'basket_pulley', 'rain_culvert', 'market_puddle', 'quartz_medallion',
  'awning_crank', 'plaza_awning', 'plaza_rail', 'humming_flagstone', 'clock_wall',
  'drain_arch', 'conservatory_vines', 'sea_walk_rail', 'seawall_steps',
  'gear_tooth', 'telemetry_card', 'tower_shutter', 'dropped_spanner', 'sluice_pin',
]);

const audited = [...placements.map((roomId) => [roomId, 'normal']), [CITY, 'changed']];

for (const [roomId, phase] of audited) {
  test(`${roomId} (${phase}) standing props and stationary NPCs block Cheryl`, () => {
    const failures = new Set();
    for (const flags of [{}, released]) {
      const { grid, entities } = layout(roomId, flags, undefined, phase);
      for (const entity of entities) {
        const slug = entity.id.split('.').at(-1);
        const stationary = isNpc(world, entity.id) && !entity.routine?.some(({ to }) => to);
        if (!(stationary || isSolidEntity(entity, world) ||
          (isInteractive(entity) && !mountedOrFlat.has(slug)))) continue;
        const [x, y, w, h] = getFootprint(entity, world);
        for (let sx = x; sx < x + w; sx++) {
          for (let sy = y; sy < y + h; sy++) {
            if (isBodyFree(grid, sx, sy)) failures.add(entity.id);
          }
        }
      }
    }
    assert.deepEqual([...failures], []);
  });
}

test('street furniture is solid, and stands clear of the stair treads', () => {
  const { room, grid, entities } = layout(CITY, {});
  const furniture = ['lemon_urn', 'olive_urn', 'flower_planter', 'stone_bench', 'cafe_chair',
    'striped_parasol', 'wall_lantern', 'harbor_barrel_stack', 'mooring_rope_crates', 'barber_mirror'];
  const placed = entities.filter(({ sprite }) => furniture.includes(sprite));
  assert.deepEqual(new Set(placed.map(({ sprite }) => sprite)), new Set(furniture));
  for (const entity of placed) {
    assert.ok(!isBodyFree(grid, ...feet(entity)), entity.id);
    const [x, y] = rectCenter(getFootprint(entity, world));
    const symbol = room.ground[Math.floor(y / 16)][Math.floor(x / 16)];
    assert.ok(!'Se'.includes(symbol), `${entity.id} is on a stair`);
    // Beds, garden walls and the glasshouse plinth can carry a pot or a lantern; these cannot.
    assert.ok(!'#<>~o'.includes(symbol), `${entity.id} stands on retaining wall or water`);
  }
});

test('the clock case hangs on solid wall, clear of the arch', () => {
  const { grid, entities } = layout(CITY, {});
  const [x, y, w, h] = entities.find(({ id }) => id === CITY + '.clock_wall').hitRect;
  for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) assert.ok(!isBodyFree(grid, px, py), `${px},${py}`);
});

function cardinalSpots([x, y, w, h]) {
  w = Math.ceil((x + w) / CELL) * CELL - Math.floor(x / CELL) * CELL;
  h = Math.ceil((y + h) / CELL) * CELL - Math.floor(y / CELL) * CELL;
  x = Math.floor(x / CELL) * CELL;
  y = Math.floor(y / CELL) * CELL;
  return [
    ['down', Array.from({ length: w - 1 }, (_, i) => [x + i + 1, y - BODY])],
    ['up', Array.from({ length: w - 1 }, (_, i) => [x + i + 1, y + h + BODY])],
    ['right', Array.from({ length: h - 1 }, (_, i) => [x - BODY, y + i + 1])],
    ['left', Array.from({ length: h - 1 }, (_, i) => [x + w + BODY, y + i + 1])],
  ];
}

for (const [roomId, phase] of audited) {
  test(`${roomId} (${phase}) keyboard interaction works from each walkable side or documented reach`, () => {
    const failures = new Set();
    const late = { ...released, ...set('archive_open'), 'selenostat.telemetry_card_taken': true };
    for (const flags of phase === 'changed' ? [released, late] : [{}, released, late]) {
      const { state, grid, entities } = layout(roomId, {
        ...set('arrival_seen', 'first_descent_seen', 'changed_reveal_seen'), 'selenostat.bottle_seen': true, ...flags,
      }, undefined, phase);
      for (const entity of entities.filter(isInteractive)) {
        const footprint = getFootprint(entity, world);
        const answers = (facing, [x, y]) => {
          const probe = structuredClone(state);
          Object.assign(probe.cheryl, { x, y, facing });
          step(probe, world, {});
          if (probe.ui.focusTarget !== entity.id) return false;
          step(probe, world, { interact: true });
          return probe.script?.stack[0].id === entity.interact;
        };
        // Furniture, wall fixtures and layered parts use their authored interaction points.
        const reaches = reachPoints(entity);
        const slug = entity.id.split('.').at(-1);
        const prescribed = mountedOrFlat.has(slug) || reachOnly.has(slug);
        let answered = false;
        if (prescribed) {
          const cover = coveredBy[slug];
          answered = reaches.some((at) => isBodyFree(grid, ...at) &&
            answers(facingToward(at, rectCenter(footprint)), at));
          if (!answered && cover && entities.some(({ id }) => id === cover)) continue;
        } else {
          for (const [facing, points] of cardinalSpots(footprint)) {
            const free = points.filter((at) => isBodyFree(grid, ...at));
            if (free.length === 0) continue;
            const found = free.some((at) => answers(facing, at));
            if (!found) failures.add(`${entity.id}, facing ${facing}`);
            answered ||= found;
          }
        }
        if (!answered) failures.add(`${entity.id}, no answer`);
      }
    }
    assert.deepEqual([...failures], []);
  });
}

// Separate authored controls share a footprint with the crank or the furniture below.
const reachOnly = new Set(['skylight_crank', 'maintenance_desk', 'relay_lectern', 'tavern_keeper']);
const coveredBy = { relay_lectern: U01 + '.telemetry_card' };

test('the 25 carried inventory items fit the Use prompt on every target and name variant', () => {
  // The glasses go down the shaft on the terrace, and older saves lose their stopper and key there.
  const items = Object.values(world.items)
    .filter(({ id }) => !['terrace.rubber_stopper', 'terrace.coldbox_key', 'terrace.margo_glass', 'terrace.cheryl_glass'].includes(id));
  assert.equal(items.length, 25);
  let widest = { width: 0, prompt: '' };
  for (const roomId of placements) {
    const targets = [
      ...['normal', 'changed'].flatMap((phase) => [
        ...getRoom(world, roomId, phase).entities, ...getRoom(world, roomId, phase).doors.filter(({ name }) => name),
      ]),
      ...Object.values(world.npcs).filter(({ room }) => room === roomId),
    ].filter((target) => target.to || isInteractive(target));
    for (const target of targets) {
      // An unconditional prompt alias replaces the registry's dialog name.
      const states = target.spriteStates ?? [];
      const alias = states.findIndex(({ when, name }) => name && when?.all?.length === 0);
      const names = alias < 0 ? [...states.map(({ name }) => name), target.name]
        : states.slice(0, alias + 1).map(({ name }) => name);
      for (const item of items) for (const name of names.filter(Boolean)) {
        const prompt = `Use ${item.name} on ${name}`;
        const width = measureText(prompt);
        if (width > widest.width) widest = { width, prompt };
      }
    }
  }
  assert.ok(widest.width > 0 && widest.width <= UI_LAYOUT.prompt.w - 12,
    `${widest.width}px: ${widest.prompt}`);
});

// --- Everyone can be seen --------------------------------------------------------------

const TERRACE = 'terrace.r00';
const NEIGHBOR = TERRACE + '.neighbor';
const residents = Object.values(world.npcs).filter(({ room }) => room === CITY).map(({ id }) => id);
// Every flag that a script can set, for whoever moves as the story goes on.
const everyFlag = {};
(function collect(value) {
  if (value === null || typeof value !== 'object') return;
  if (typeof value.set === 'string') everyFlag[value.set] = true;
  Object.values(value).forEach(collect);
})(CONTENT.scripts);

/** What is drawn over each of `ids`, pixel by pixel, in the renderer's own order: `[who, what, pixels]`. */
function hiddenBehind(roomId, phase, flags, ids, npcStates) {
  const { room, state, entities } = layout(roomId, flags, undefined, phase, npcStates);
  const palette = paletteFor(phase, room.tileset);
  const atlas = getSpriteAtlas(palette);
  const baked = bakeRoom(room, palette);
  const inked = ({ data, width, height }, x, y) => (
    x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 24);
  const boxOf = ({ name, x, y }) => {
    const { ax, ay, w, h, frames } = SPRITES[name];
    return { left: Math.round(x) - ax, top: Math.round(y) - ay, w, h, frames };
  };
  const covers = (prop, x, y) => {
    if (prop.span) return inked(prop.span.canvas, x - prop.span.x, y - prop.span.y);
    if (prop.sign) return x >= prop.x - (prop.w >> 1) && x < prop.x - (prop.w >> 1) + prop.w && y >= prop.y - prop.h && y < prop.y;
    const { left, top, w, h, frames } = boxOf(prop);
    if (x < left || y < top || x >= left + w || y >= top + h) return false;
    const cell = atlas.cells[prop.name][prop.frame % frames];
    return inked(atlas.canvas, cell.x + x - left, cell.y + y - top);
  };
  // Walkers pass by and move on, so only what stands still can be in the way for good.
  const standing = [
    ...entities.filter((entity) => !isWalker(entity)).flatMap((entity) => propsFor(entity, state)),
    ...baked.spans.map((span) => ({ span, sort: span.base, id: '' })),
  ].filter(({ floor }) => !floor);
  const isInFront = (a, b) => (b.high && !b.sorted) || (a.sort === b.sort ? b.id > a.id : b.sort > a.sort);
  const found = [];
  for (const id of ids) {
    const entity = entities.find((e) => e.id === id);
    assert.ok(entity, `${id} is out and about (${phase})`);
    for (const facing of new Set([entity.facing, ...(entity.routine ?? []).flatMap(({ face }) => face ?? [])])) {
      const [person] = propsFor({ ...entity, facing }, state);
      assert.ok(person && person.name !== 'icon_unknown', `${id} is drawn`);
      const over = standing.filter((prop) => prop.id !== id && isInFront(person, prop));
      const counts = {};
      const { left, top, w, h } = boxOf(person);
      for (let y = top; y < top + h; y++) {
        for (let x = left; x < left + w; x++) {
          if (!covers(person, x, y)) continue;
          const names = over.filter((prop) => covers(prop, x, y)).map((prop) => prop.id || 'arch');
          if (inked(baked.overhead, x, y)) names.push('overhead');
          for (const name of names) counts[name] = (counts[name] ?? 0) + 1;
        }
      }
      for (const [what, pixels] of Object.entries(counts)) found.push([id, what, pixels]);
    }
  }
  return found;
}

for (const phase of ['normal', 'changed', 'saved']) {
  test(`nothing stands in front of any of the 17 residents or the neighbor (${phase})`, () => {
    setCanvasFactory(createPixelCanvas);
    assert.equal(residents.length, 17);
    for (const flags of [{}, released, everyFlag]) {
      assert.deepEqual(hiddenBehind(CITY, phase, flags, residents), []);
      assert.deepEqual(hiddenBehind(TERRACE, phase, flags, [NEIGHBOR]), []);
    }
  });
}

test('the visibility audit would have caught the lantern that hid the dog-walker', () => {
  setCanvasFactory(createPixelCanvas);
  const lantern = CITY + '.bell_lantern';
  const [x, y] = center(78, 15);
  const [[who, what, pixels]] = hiddenBehind(CITY, 'saved', {}, [N + 'dog_walker'], { [lantern]: { x, y } });
  assert.deepEqual([who, what], [N + 'dog_walker', lantern]);
  assert.ok(pixels > 100, `${pixels} pixels`);
});

// --- Finding the way (client issue 6) ---------------------------------------------------

const SIGNS = {
  sign_terraces: [/WEST: GLASS CONSERVATORY/, /EAST: BELL-TOWER ALLEY/, /SOUTH.*: MARKET SQUARE/],
  sign_market_west: [/EAST: MARKET SQUARE/, /WEST: CLOCKMAKER'S LANE/, /HARBOR QUAY/, /NORTH: GLASS CONSERVATORY/],
  sign_market_bridge: [/WEST: MARKET SQUARE/, /EAST: MOSAIC SUN-DIAL PLAZA/, /SOUTH: /],
  sign_quay: [/NORTH.*: CLOCKMAKER'S LANE/, /EAST: TAVERN, TIDE-PIER AND SOUTH STEPS/],
};
const AFTER = { sign_market_bridge: /taped CLOSED over the harbor arrow/, sign_quay: /seawall steps, east of the tavern/ };

for (const phase of ['normal', 'changed', 'saved']) {
  test(`four signposts stand at the forks and can be read from every open side (${phase})`, () => {
    const { room, state, entities } = layout(CITY, set('arrival_seen', 'changed_reveal_seen'), 'from_r00', phase);
    const signs = entities.filter(({ sprite }) => sprite === 'signpost');
    assert.deepEqual(signs.map(({ id }) => id.replace(CITY + '.', '')).sort(), Object.keys(SIGNS).sort());
    const grid = buildCollisionGrid(room, state, world, isWalker);
    const from = feet(room.spawns.from_r00);
    for (const sign of signs) {
      const slug = sign.id.replace(CITY + '.', '');
      assert.deepEqual([sign.name, sign.verb, sign.solid, sign.useAny], ['District Signpost', 'Read', true, sign.interact]);
      const [column, row] = [Math.floor(sign.x / 16), Math.floor(sign.y / 16)];
      const ground = (c, r) => room.ground[r][c];
      assert.ok(isOpen(ground(column, row)) && !isStair(ground(column, row)), `${slug} is on paving`);
      const sides = [[column, row - 1, 'down'], [column, row + 1, 'up'], [column - 1, row, 'right'], [column + 1, row, 'left']]
        .filter(([c, r]) => isBodyFree(grid, ...center(c, r)));
      assert.ok(sides.length >= 3, `${slug} fills no passage`);
      assert.deepEqual(sides.map(([c, r]) => center(c, r).join()).sort(), sign.reach.map(String).sort(), slug);
      for (const [c, r, facing] of sides) {
        assert.ok(!isStair(ground(c, r)), `${slug} is clear of the stairs`);
        assert.deepEqual(pointAt(grid, from, center(c, r)), center(c, r), slug);
        const d = createDriver(world, { room: CITY, startMode: 'play' });
        d.state.cityPhase = phase;
        Object.assign(d.state.flags, set('arrival_seen', 'changed_reveal_seen'));
        const [x, y] = center(c, r);
        Object.assign(d.state.cheryl, { x, y, facing });
        d.idle();
        assert.equal(d.state.ui.prompt, 'Read District Signpost', `${slug} facing ${facing}`);
        d.press('interact');
        const text = d.read().join(' ');
        for (const arrow of SIGNS[slug]) assert.match(text, arrow, slug);
        if (AFTER[slug]) assert.equal(AFTER[slug].test(text), phase === 'changed', slug);
        assert.equal(d.state.mode, 'play');
      }
      // The 16x24 art stands on the bottom of its tile. Nobody is behind it.
      for (const { id, x, y } of entities.filter(({ id }) => residents.includes(id))) {
        assert.ok(Math.abs(x - sign.x) >= 16 || y > sign.y || y < sign.y - 40, `${slug} hides ${id}`);
      }
      for (const { id, x, y, w } of entities.filter(({ high, w }) => high && w)) {
        assert.ok(Math.abs(x - sign.x) >= w / 2 + 8 || Math.abs(y - sign.y) >= 40, `${id} hangs over ${slug}`);
      }
    }
  });
}

test('every lead names the district of whoever or whatever it is about, and still fits the notebook', () => {
  const [TERRACES, MARKET, PLAZA, ALLEY, LANE, GLASS, QUAY, SEA_BED] = ['Upper Terraces', 'Market Square', 'Mosaic Sun-Dial Plaza',
    'Bell-Tower Alley', "Clockmaker's Lane", 'Glass Conservatory', 'Harbor Quay', 'Exposed Sea-Bed'];
  const banners = getRoom(world, CITY).districts.map(({ name }) => name.replace(/^The /, ''));
  assert.deepEqual(new Set(banners), new Set([TERRACES, MARKET, PLAZA, ALLEY, LANE, GLASS, QUAY, SEA_BED]));
  const leads = {
    bakery: [MARKET], plain_lead: [MARKET, QUAY], anise: [QUAY, TERRACES], skylight: [GLASS], oil: [LANE], terriers: [ALLEY],
    postcard: [TERRACES], postman_favor: [MARKET], coil: [LANE], archive: [LANE], awning: [PLAZA], records: [LANE], pipe: [MARKET], tourist: [PLAZA], stools: [QUAY], bell: [QUAY],
    cellar: [MARKET], grate: [GLASS], plinth: [PLAZA], belfry: [ALLEY, GLASS], chord: [TERRACES, MARKET], seabed: [QUAY, SEA_BED], sextant: [GLASS],
    chord_sketch: [TERRACES, MARKET], epilogue: [TERRACES],
  };
  // The first two are about an object in the bag and a drawing, and say what to do with neither. The
  // spanner is wanted underground, and only its later states know where in town one is.
  const placeless = ['envelope', 'blueprint', 'spanner'];
  const own = Object.keys(world.notes).filter((id) => id.startsWith(N + 'note.')).map((id) => id.replace(N + 'note.', ''));
  assert.deepEqual(own.sort(), [...Object.keys(leads), ...placeless].sort());
  const all = {
    ...Object.fromEntries(Object.entries(leads).map(([slug, names]) => [N + 'note.' + slug, names])),
    'selenostat.note.aux_power': [PLAZA], 'selenostat.note.ballast': [QUAY],
  };
  for (const [id, names] of Object.entries(all)) {
    for (const name of names) assert.ok(world.notes[id].text.includes(name), `${id}: ${name}`);
    const lines = notebookLines({ notebook: [{ id }], flags: {}, inventory: [], controls: {} }, world).filter((line) => line.id === id);
    assert.ok(lines.length <= 5, `${id} takes ${lines.length} lines`);
    for (const { text } of world.notes[id].states ?? []) {
      const { list, indent } = UI_LAYOUT.notebook;
      assert.ok(wrapText(text, list.w - indent).length <= 5, `${id}: ${text}`);
    }
    for (const { text } of lines) assert.ok(measureText(text) <= UI_LAYOUT.notebook.list.w - UI_LAYOUT.notebook.indent, text);
  }
});

test('five footbridge round trips change music just once per direction', () => {
  const { state } = layout(CITY, set('arrival_seen'));
  Object.assign(state.cheryl, { x: 936, y: 710 });
  const walk = (y, ticks) => Array.from({ length: ticks },
    () => step(state, world, { move: { x: 0, y } })).flat()
    .filter(({ type }) => type === 'music').map(({ id }) => id);
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(walk(1, 48), []);
    assert.deepEqual(walk(1, 8), ['music.harbor']);
    assert.deepEqual(walk(-1, 8), []);
    assert.deepEqual(walk(-1, 48), ['music.calavero']);
  }
});
