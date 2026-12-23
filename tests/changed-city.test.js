// Calavero after the Great City Change: what is shut, what is open, and who has noticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { MUSIC_TRACKS } from '../src/data/music/index.js';
import { findPath, findPathToEntity } from '../src/engine/pathfinding.js';
import { createState } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import {
  buildCollisionGrid, createWorld, findEntity, getFootprint, getRoom, getVisibleEntities, isBodyFree,
  isDoorOpen, isInteractive, isWalker, rectCenter,
} from '../src/engine/world.js';
import { createViewState, render } from '../src/gfx/renderer.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, T, U01, U03, U04, travel, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);
const tile = (column, row) => [column * 16 + 8, row * 16 + 8];
const reaches = (grid, from, to) => (findPath(grid, from, to).at(-1) ?? from).join() === to.join();

// Everything Act 2 is sure to have settled by the time the lever moves.
const SETTLED = Object.fromEntries([
  ...['arrival_seen', 'first_descent_seen', 'p1_bakery_open', 'p2_tower_chute_open', 'p5_conservatory_open',
    'felt_mat_placed', 'u01_mezzanine_ladder_down', 'u02_bulkhead_open', 'oil_can_lent', 'aldo_named', 'coil_taken',
    'postcard_taken', 'postman_delivered', 'envelope_given', 'crumbs_given', 'weight_traded', 'bellini_named',
    'archive_open', 'archive_cabinet_open', 'photo_map_given', 'tourist_moved', 'awning_retracted', 'scale_settled',
    'met_tavern_keeper', 'cork_pads_taken', 'clapper_given', 'bell_clapper_fitted', 'ferryman_awake',
    'harbor_capstan_pulled'].map((flag) => [N + flag, true]),
  ...['terrace.act0_complete', 'terrace.terrace_gate_open', 'selenostat.bottle_seen', 'selenostat.u03_door_open',
    'selenostat.trim_weight_placed', 'selenostat.act2_complete'].map((flag) => [flag, true]),
]);

/** A driver in the changed town. The optional shortcuts are only open if asked for. */
function changed({ room = CITY, spawn = 'from_p1', input, revealed = true, flags = {}, phase = 'changed' } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  Object.assign(d.state.flags, SETTLED, revealed ? { [N + 'changed_reveal_seen']: true } : {}, flags);
  return d;
}
const gridOf = (state) => buildCollisionGrid(getRoom(world, state.currentRoom, state.cityPhase), state, world);

test('from every way in, everything in the changed town can be reached', () => {
  const { state } = changed({ flags: { 'selenostat.p3_pipefitter_open': true, [N + 'prism_repaired']: true } });
  const room = getRoom(world, CITY, 'changed');
  const grid = gridOf(state);
  const targets = getVisibleEntities(room, state, world).filter(isInteractive);
  for (const slug of ['tackle_box', 'skiff_bella_fortuna', 'footbridge_barricade', 'cracked_steps',
    'mosaic_plinth', 'tower_shutter', 'archive_cabinet', 'lens_lift']) {
    assert.ok(targets.some(({ id }) => id === C + slug), slug);
  }
  assert.ok(room.doors.some(({ id }) => id === C + 'p6_door'), 'p6_door');
  assert.deepEqual(Object.keys(room.spawns).sort(), [
    'from_belfry', 'from_epilogue', 'from_lens_lift', 'from_p1', 'from_p3', 'from_p4', 'from_p6', 'from_r00',
  ]);
  for (const [spawn, { x, y }] of Object.entries(room.spawns)) {
    assert.ok(isBodyFree(grid, x, y), spawn);
    assert.deepEqual(targets.filter((entity) => !findPathToEntity(grid, [x, y],
      { ...entity, footprint: getFootprint(entity, world) }).reached).map(({ id }) => id), [], spawn);
    for (const door of room.doors) {
      assert.ok(isDoorOpen(door, state, world), door.id);
      assert.ok(reaches(grid, [x, y], rectCenter(door.rect)), `${spawn} to ${door.id}`);
    }
  }
});

test("only Clockmaker's Stairs still go down to the Quay, and only the seawall steps to the sea-bed", () => {
  const { state } = changed();
  const grid = gridOf(state);
  const { x, y } = getRoom(world, CITY, 'changed').spawns.from_r00;
  const shut = (columns, row) => {
    const solid = grid.solid.slice();
    for (let cy = row * 2; cy < row * 2 + 2; cy++) {
      solid.fill(1, cy * grid.cols + columns[0] * 2, cy * grid.cols + (columns[1] + 1) * 2);
    }
    return { ...grid, solid };
  };
  const quay = tile(55, 55);
  const seaBed = tile(76, 61);
  assert.ok(reaches(grid, [x, y], quay) && reaches(grid, [x, y], seaBed));
  assert.ok(!reaches(shut([13, 19], 48), [x, y], quay), 'the footbridge and South Steps are both shut');
  assert.ok(!reaches(shut([46, 49], 59), [x, y], seaBed), 'no other way down to the silt');
  // Each block spans its route: nobody passes from one side to the other without the long way round.
  for (const [north, south] of [[tile(58, 43), tile(58, 45)], [tile(82, 47), tile(82, 49)]]) {
    assert.ok(isBodyFree(grid, ...north) && isBodyFree(grid, ...south));
    assert.ok(!reaches(shut([13, 19], 48), north, south));
  }
  // Before the Change both were open, and the sea-bed was water.
  const before = gridOf(changed({ phase: 'normal' }).state);
  assert.ok(isBodyFree(before, ...tile(58, 44)) && isBodyFree(before, ...tile(82, 48)));
  assert.ok(!isBodyFree(before, ...seaBed));
});

for (const [portal, room, spawn, exit] of [
  ['P1', U01, 'from_u02', U01 + '.p1_ladder'],
  ['P3', U04, 'from_u02', U04 + '.p3_door'],
  ['P4', U03, 'from_u01', U03 + '.p4_door'],
]) {
  test(`the Reveal plays once, on the first return by ${portal}, and every new way down is open after it`, () => {
    const d = changed({ room, spawn, revealed: false, input: portal === 'P3' ? 'pointer' : 'keyboard' });
    if (portal === 'P3') walkThrough(d, U04 + '.p3_deadbolt');
    assert.match(walkThrough(d, exit), /unplug the Mediterranean/);
    assert.equal(d.state.currentRoom, CITY);
    assert.equal(d.state.flags[N + 'changed_reveal_seen'], true);
    assert.deepEqual([d.state.mode, d.state.camera, d.state.screen.wrongness], ['play', null, 0]);
    walkThrough(d, C + 'p6_door');
    assert.equal(d.state.currentRoom, 'selenostat.u05');
    walkThrough(d, 'selenostat.u05.p6_door');
    assert.equal(d.state.currentRoom, CITY);
    walkThrough(d, C + 'p4_door');
    assert.equal(d.state.currentRoom, U03);
    assert.equal(walkThrough(d, U03 + '.p4_door'), '');
  });
}

test('the Reveal never plays before the Change', () => {
  const d = changed({ phase: 'normal', revealed: false });
  d.idle(30);
  assert.equal(d.state.mode, 'play');
  assert.ok(!getRoom(world, CITY, 'normal').triggers.some(({ run }) => run === 'calavero.changed_reveal'));
});

test('P3 stays shut from the lane until U04 lets it go, and P5 is sealed for good', () => {
  const d = changed({ spawn: 'from_p3' });
  assert.match(walkThrough(d, C + 'p3_door'), /deadbolt on the inside/);
  assert.equal(d.state.currentRoom, CITY);
  assert.match(walkThrough(d, C + 'p5_grate'), /sucked the grate down flat/);
  assert.equal(d.state.mode, 'play', 'no offer to climb down');
  travel(d, U04);
  walkThrough(d, U04 + '.p3_deadbolt');
  walkThrough(d, U04 + '.p3_door');
  assert.equal(d.state.currentRoom, CITY);
  walkThrough(d, C + 'p3_door');
  assert.equal(d.state.currentRoom, U04);
});

const residents = Object.values(world.npcs).filter(({ room }) => room === CITY).map(({ id }) => id);

test('all 17 residents of the town have something new to say after the Change', () => {
  assert.equal(residents.length, 17);
  const said = (phase) => {
    const d = changed({ phase });
    return Object.fromEntries(residents.map((id) => [id, walkThrough(d, id)]));
  };
  const before = said('normal');
  const after = said('changed');
  for (const id of residents) {
    assert.ok(after[id].length > 40, id);
    assert.notEqual(after[id], before[id], id);
  }
  assert.match(after[N + 'bellini'], /tampering with civic masonry/);
  assert.match(after[N + 'nina'], /AWAKE/);
  assert.match(after[N + 'fisherman'], /Best Tuesday/);
  assert.match(after[N + 'tourist'], /FIVE STARS/);
});

test('next door to Number Four, the neighbor, the cat and the gull have all seen it too', () => {
  for (const [slug, words] of [['neighbor', /the sea go out/], ['patio_cat', /full of fish/],
    ['parapet_gull', /buffet/], ['sea_parapet', /mislaid/]]) {
    const d = changed({ room: 'terrace.r00', spawn: 'from_r01' });
    assert.match(walkThrough(d, T + slug), words, slug);
  }
});

test('those the Change has moved stand where their stories put them', () => {
  const { state } = changed();
  for (const [id, column, row] of [['fisherman', 72, 65], ['bellini', 57, 38], ['tourist', 45, 8], ['ferryman', 25, 55]]) {
    const { x, y } = findEntity(state, world, N + id);
    assert.deepEqual([x, y], tile(column, row), id);
    // Their own feet are clear ground once they step off it.
    const room = getRoom(world, CITY, 'changed');
    assert.ok(isBodyFree(buildCollisionGrid(room, state, world, N + id), x, y), id);
  }
  assert.ok(!getVisibleEntities(getRoom(world, CITY, 'changed'), state, world)
    .some(({ sprite }) => sprite?.startsWith('walker_')), 'the strollers have gone home');
});

test('cats and pigeons keep to clear ground in the changed town for 100 seconds', () => {
  const { state } = changed({ spawn: 'from_r00' });
  const room = getRoom(world, CITY, 'changed');
  const grid = buildCollisionGrid(room, state, world, isWalker);
  const walkers = getVisibleEntities(room, state, world).filter(({ routine }) => routine?.some(({ to }) => to));
  assert.ok(walkers.length >= 4);
  for (let i = 0; i < 6000; i++) {
    step(state, world, {});
    for (const actor of walkers) {
      const { x, y } = { ...actor, ...state.npcStates[actor.id] };
      assert.ok(isBodyFree(grid, x, y), `${actor.id} at tick ${i + 1}, ${x},${y}`);
    }
  }
});

test('the changed rooms take the changed music as soon as this build has it', () => {
  const pick = (id, fallback) => (Object.hasOwn(MUSIC_TRACKS, id) ? id : fallback);
  const city = getRoom(world, CITY, 'changed');
  assert.equal(city.musicZones.find(({ id }) => id === 'upper').music, pick('music.calavero_changed', 'music.calavero'));
  assert.equal(city.musicZones.find(({ id }) => id === 'waterfront').music, pick('music.harbor_changed', 'music.harbor'));
  for (const id of [U01, 'selenostat.u02', U03, U04]) {
    assert.equal(getRoom(world, id, 'changed').music, pick('music.selenostat_changed', 'music.selenostat'), id);
    assert.equal(getRoom(world, id, 'normal').music, 'music.selenostat', id);
  }
});

test('the changed town draws full frames, with no missing-art crates', () => {
  setCanvasFactory(createPixelCanvas);
  for (const [column, row] of [[76, 42], [58, 43], [82, 47], [88, 10], [47, 61], [75, 62], [82, 65]]) {
    const state = createState(world, { room: CITY, startMode: 'play' });
    state.cityPhase = 'changed';
    Object.assign(state.flags, SETTLED);
    [state.cheryl.x, state.cheryl.y] = tile(column, row);
    const surface = createSurface(VIEW_W, VIEW_H);
    render(surface.ctx, state, world, createViewState());
    for (let i = 3; i < surface.canvas.data.length; i += 4) {
      if (surface.canvas.data[i] !== 255) assert.fail(`transparent pixel at ${column},${row}`);
    }
  }
});
