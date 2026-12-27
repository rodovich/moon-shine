// What the last two blind playtests saw go wrong with taps, pictures and what hides what.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { ambientAt, step } from '../src/engine/simulation.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { SPRITES } from '../src/gfx/sprites.js';
import { getPortrait, portraitFor } from '../src/gfx/portraits.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const { buildCollisionGrid, cameraFor, createWorld, currentRoom, findEntity, isBodyFree, targetAt } = worldModule;
const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const [U02, U06, U07] = ['u02', 'u06', 'u07'].map((slug) => 'selenostat.' + slug);

function play(room, { cityPhase = 'changed', flags = [], ...at } = {}) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase });
  Object.assign(state.cheryl, at);
  for (const flag of flags) state.flags[flag] = true;
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map(({ id }) => id);
  return state;
}

test('in U06 a tap on the hub of a red wheel turns that valve, and so does one on its letter', () => {
  for (const letter of ['l', 'm', 'r']) {
    const id = `${U06}.valve_${letter}`;
    const valve = findEntity(play(U06), world, id);
    const [wheel, plaque] = propsFor(valve, play(U06));
    const { ax, ay, w } = SPRITES[wheel.name];
    // The wheel fills the top 24 rows of its sprite. The letter is a sprite of its own.
    const hub = [wheel.x - ax + (w >> 1), wheel.y - ay + 12];
    const tab = SPRITES[plaque.name];
    const letterAt = [plaque.x - tab.ax + (tab.w >> 1), plaque.y - tab.ay + (tab.h >> 1)];
    for (const [wx, wy] of [hub, [hub[0] - 11, hub[1]], [hub[0], hub[1] - 9], letterAt]) {
      const state = play(U06, { x: valve.x - 40, y: valve.y + 40 });
      const camera = cameraFor(state, world);
      assert.equal(targetAt(state, world, wx, wy)?.id, id, `${wx},${wy}`);
      step(state, world, { click: { x: Math.round(wx - camera.x), y: Math.round(wy - camera.y) } });
      assert.equal(state.path?.target, id);
      for (let i = 0; i < 300 && state.mode === 'play'; i++) step(state, world, {});
      assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', id]);
    }
  }
});

test('the King Tide gauge on the wall of U07 stays surging red until act3_complete calms the sea', () => {
  const picture = (...flags) => propsFor(findEntity(play(U07), world, `${U07}.east_pier_plaque`), play(U07, { flags }))[0].name;
  assert.equal(picture(), 'tide_gauge');
  assert.equal(picture('selenostat.vernier_aligned'), 'tide_gauge');
  assert.equal(picture('selenostat.act3_complete'), 'tide_gauge_calm');
});

test('the three lamps under the forks of U02 are lettered, and only from the Change on', () => {
  const shot = (cityPhase) => {
    const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
    const state = play(U02, { cityPhase, x: 216, y: 290 });
    render(ctx, state, world, { ...createViewState(), room: U02, bannerTick: -999 });
    const camera = cameraFor(state, world);
    return [128, 216, 304].map((x) => canvas.getContext('2d').getImageData(x - 3 - camera.x, 185 - camera.y, 7, 9).data.join());
  };
  const [lettered, bare] = [shot('changed'), shot('normal')];
  assert.equal(new Set(lettered).size, 3, 'three different letters');
  lettered.forEach((plate, i) => assert.notEqual(plate, bare[i]));
  assert.equal(SPRITES.lock_letter.frames, 3);
});

test('the barber looks at ease in every line after the coil is out, and only then', () => {
  assert.equal(portraitFor('barber', 'calm'), 'barber_calm');
  // The floating scissors are all in the strip to the right of his head.
  const beside = (name) => getPortrait(name).getContext('2d').getImageData(38, 14, 8, 11).data.join();
  assert.notEqual(beside('barber'), beside('barber_calm'));
  const heard = (setup, id = 'calavero.barber') => {
    const state = play(CITY, { ...setup });
    const barber = findEntity(state, world, id);
    Object.assign(state.cheryl, id === 'calavero.barber' ? { x: 312, y: 648, facing: 'up' } : { x: 328, y: 632, facing: 'up' });
    assert.ok(barber);
    const moods = [];
    step(state, world, { interact: true });
    for (let i = 0; i < 4000 && state.mode === 'script'; i++) {
      const { dialog } = state.script;
      if (dialog?.by === 'calavero.barber') moods.push([Boolean(state.flags['calavero.coil_taken']), dialog.mood ?? null].join());
      step(state, world, { interact: i % 2 === 0 });
    }
    return [...new Set(moods)];
  };
  const seen = { 'calavero.arrival_seen': true };
  for (const cityPhase of ['normal', 'changed', 'saved']) {
    assert.deepEqual(heard({ cityPhase, flags: [...Object.keys(seen), 'calavero.coil_taken'] }), ['true,calm'], cityPhase);
  }
  assert.deepEqual(heard({ cityPhase: 'normal' }), ['false,']);
  assert.deepEqual(heard({ cityPhase: 'normal' }, 'calavero.city.barber_mirror'), ['false,', 'true,calm'], 'from the tug on');
});

/** Every place in a box where she can stand, on a 2 px grid. */
function* standable(state, [x0, y0, x1, y1]) {
  const grid = buildCollisionGrid(currentRoom(state, world), state, world);
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) if (isBodyFree(grid, x, y)) yield [x, y];
}
const boxOf = (name, x, y) => { const { w, h, ax, ay } = SPRITES[name]; return { left: x - ax, top: y - ay, right: x - ax + w, bottom: y - ay + h }; };

test('nobody walks out of sight behind the 40 BAR sign, or stands half inside the Vernier Console', () => {
  const vault = play(U06);
  const sign = findEntity(vault, world, `${U06}.arch_gauge_board`);
  const board = boxOf('arch_gauge_board', sign.x, sign.y);
  let behind = 0;
  for (const [x, y] of standable(vault, [120, 100, 216, 200])) {
    const her = boxOf('cheryl_down', x, y);
    if (y >= sign.y || x <= board.left || x >= board.right || y < board.top) continue; // in front, to one side, or clear of it
    assert.ok(board.top - her.top >= 12, `head and shoulders clear of it at ${x},${y}`);
    behind++;
  }
  assert.ok(behind > 0, 'she can still go behind it');

  const core = play(U07);
  const desk = findEntity(core, world, `${U07}.vernier_console`);
  const base = boxOf('vernier_console', desk.x, desk.y);
  for (const [x, y] of standable(core, [220, 236, 360, 279])) {
    assert.ok(x + 4 <= base.left || x - 4 >= base.right, `not behind its base at ${x},${y}`);
  }
});

test('from the north, nobody stands on the bars of the Annex gate or in the doorway behind it', () => {
  for (const flags of [[], ['calavero.archive_open']]) {
    const state = play(CITY, { cityPhase: 'normal', flags });
    const gate = boxOf('archive_door', 160, 616);
    for (const [x, y] of standable(state, [120, 560, 200, 626])) {
      const isOver = x > gate.left + 2 && x < gate.right - 2 && y > gate.top + 2 && y < gate.bottom;
      assert.ok(!isOver, `${x},${y}`);
    }
    Object.assign(state.cheryl, { x: 160, y: 560 });
    for (let i = 0; i < 60; i++) step(state, world, { move: { x: 0, y: 1 } });
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [160, 588]);
  }
});

// --- Saves from b927624, made where something solid has since grown or moved -------------------------

const LEGACY_LAYOUTS = { [CITY]: 'walled-stairs' }; // U06 and U07 had none
const SOLVED = ['optical', 'acoustic', 'hydraulic'].map((name) => `selenostat.act3_${name}_locked`);
const TOWN = ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen'];

/** The same place as a b927624 save has it, loaded into this build. */
function loadLegacy(room, setup) {
  const old = JSON.parse(serialize(play(room, setup)));
  old.roomLayouts = { ...LEGACY_LAYOUTS };
  const state = deserialize(JSON.stringify(old), world);
  assert.ok(state);
  return state;
}

/** She is on open ground, near where she was, and both hands can take her away from there. */
function assertFree(state, [x, y], where) {
  const grid = buildCollisionGrid(currentRoom(state, world), state, world);
  const { cheryl } = state;
  assert.ok(isBodyFree(grid, cheryl.x, cheryl.y), `${where}: on open ground at ${cheryl.x},${cheryl.y}`);
  assert.ok(Math.hypot(cheryl.x - x, cheryl.y - y) <= 48, `${where}: not far off, at ${cheryl.x},${cheryl.y}`);

  let ways = 0;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    if (!isBodyFree(grid, cheryl.x + dx * 8, cheryl.y + dy * 8)) continue;
    const walked = structuredClone(state);
    for (let i = 0; i < 10; i++) step(walked, world, { move: { x: dx, y: dy } });
    assert.ok((walked.cheryl.x - cheryl.x) * dx + (walked.cheryl.y - cheryl.y) * dy >= 6, `${where}: by key ${dx},${dy}`);
    ways++;
  }
  assert.ok(ways >= 1, `${where}: a way out by key`);

  // Tap open ground on every side, where nothing else would take the tap, and see her get there.
  const camera = cameraFor(state, world);
  let reached = 0;
  for (const [dx, dy] of [[0, 48], [0, -48], [48, 0], [-48, 0], [0, 24], [0, -24], [24, 0], [-24, 0]]) {
    const to = [cheryl.x + dx, cheryl.y + dy];
    const click = { x: to[0] - camera.x, y: to[1] - camera.y };
    if (!isBodyFree(grid, ...to) || targetAt(state, world, ...to) || ambientAt(state, world, ...to)) continue;
    const walked = structuredClone(state);
    walked.ui.inputMode = 'pointer';
    if (layout.hitTestUI(click.x, click.y, walked, world)) continue;
    step(walked, world, { click });
    for (let i = 0; i < 300 && walked.path; i++) step(walked, world, {});
    if (walked.mode === 'play' && Math.hypot(walked.cheryl.x - to[0], walked.cheryl.y - to[1]) <= 8) reached++;
  }
  assert.ok(reached >= 2, `${where}: ${reached} taps on the ground answered`);
}

/** Every place on a 4 px grid where a body is clear of the `old` solid rects but not of what is there now. */
function* swallowed(state, [x, y, w, h], old) {
  const grid = buildCollisionGrid(currentRoom(state, world), state, world);
  const touches = (px, py, [ox, oy, ow, oh]) => px + 4 > ox && px - 4 < ox + ow && py + 4 > oy && py - 4 < oy + oh;
  for (let py = y - 3; py < y + h + 4; py += 4) {
    for (let px = x - 3; px < x + w + 4; px += 4) {
      if (!isBodyFree(grid, px, py) && !old.some((r) => touches(px, py, r))) yield [px, py];
    }
  }
}

test('an older save made at the back or sides of the Vernier Console loads clear of it, before and after it is solved', () => {
  for (const flags of [[], ['selenostat.vernier_aligned'], ['selenostat.vernier_aligned', 'selenostat.act3_complete']]) {
    for (const cityPhase of flags.length === 2 ? ['saved'] : ['changed']) {
      const setup = { cityPhase, flags: [...TOWN, ...SOLVED, 'selenostat.u07_entered', ...flags] };
      const spots = [[280, 264], [272.5, 263], [296, 264], [264, 280], [312, 280]];
      for (const [x, y] of [...spots, ...swallowed(play(U07, setup), [256, 256, 64, 32], [[272, 272, 32, 16]])]) {
        assert.ok(!isBodyFree(buildCollisionGrid(world.rooms[U07], play(U07, setup), world), x, y), 'inside it now');
        const state = loadLegacy(U07, { ...setup, x, y, facing: 'down' });
        assert.equal(state.roomLayouts[U07], world.rooms[U07].saveLayout);
        assertFree(state, [x, y], `U07 ${x},${y} ${flags}`);
      }
    }
  }
});

test('an older save made behind or beside the 40 BAR sign loads clear of it', () => {
  for (const flags of [[], ['selenostat.act3_hydraulic_locked']]) {
    const setup = { flags: [...TOWN, 'selenostat.u06_entered', ...flags] };
    let count = 0;
    for (const [x, y] of swallowed(play(U06, setup), [144, 144, 48, 32], [[160, 160, 16, 16]])) {
      assertFree(loadLegacy(U06, { ...setup, x, y, facing: 'down' }), [x, y], `U06 ${x},${y}`);
      count++;
    }
    assert.ok(count > 50, `${count} places`);
  }
});

test('an older save made at the back of the Annex gate, or where the Dog-Walker now stands, loads clear of them', () => {
  for (const [name, area, old, flagSets] of [
    ['gate', [144, 592, 32, 16], [[144, 608, 32, 16]], [[], ['calavero.archive_open']]],
    ['Dog-Walker', [1248, 224, 16, 16], [[1264, 224, 16, 16]], [[], ['calavero.felt_mat_placed']]],
  ]) {
    for (const flags of flagSets) {
      for (const cityPhase of ['normal', 'changed', 'saved']) {
        const setup = { cityPhase, flags: [...TOWN, ...flags] };
        const now = play(CITY, setup);
        const dog = findEntity(now, world, 'calavero.dog_walker');
        if (name === 'Dog-Walker' && (dog?.x !== 1256 || dog.y !== 232)) continue;
        let count = 0;
        for (const [x, y] of swallowed(now, area, old)) {
          // Not the walls round about, which were there already.
          if (x - 4 < area[0] || x + 4 > area[0] + area[2] || y + 4 > area[1] + area[3]) continue;
          assertFree(loadLegacy(CITY, { ...setup, x, y, facing: 'down' }), [x, y], `${name} ${x},${y} ${cityPhase} ${flags}`);
          count++;
        }
        assert.ok(count >= 4, `${name}, ${cityPhase}: ${count} places`);
      }
    }
  }
});

test('an older save made on open ground in those rooms loads just where it was, and so does a new one', () => {
  for (const [room, x, y] of [[U07, 280, 300], [U06, 168, 188], [CITY, 160, 580], [CITY, 1284, 208]]) {
    const setup = { flags: [...TOWN, 'selenostat.u06_entered', 'selenostat.u07_entered'], x, y, facing: 'left' };
    for (const state of [loadLegacy(room, setup), deserialize(serialize(play(room, setup)), world)]) {
      assert.deepEqual([state.currentRoom, state.cheryl.x, state.cheryl.y, state.cheryl.facing], [room, x, y, 'left']);
      step(state, world, {});
      assert.deepEqual([state.currentRoom, state.mode], [room, 'play']);
    }
  }
});

test('Issue #90: tourist and bench sit directly in the awning crank sweep and all three are cleanly reachable before and after he leaves', () => {
  const before = play(CITY, { cityPhase: 'normal', flags: ['calavero.arrival_seen'], x: 1384, y: 552, facing: 'left' });
  const crank = findEntity(before, world, `${CITY}.awning_crank`);
  const bench = findEntity(before, world, `${CITY}.tourist_bench`);
  const tourist = findEntity(before, world, 'calavero.tourist');
  assert.ok(crank && bench && tourist);
  assert.ok(Math.hypot(tourist.x - crank.x, tourist.y - crank.y) <= 24, `tourist near crank (${tourist.x},${tourist.y})`);
  assert.ok(Math.hypot(bench.x - crank.x, bench.y - crank.y) <= 24, `bench near crank (${bench.x},${bench.y})`);

  const interactByPointer = (setup, id) => {
    const state = play(CITY, { cityPhase: 'normal', flags: ['calavero.arrival_seen', ...(setup.flags ?? [])], x: 1384, y: 584 });
    const entity = findEntity(state, world, id);
    const [hx, hy, hw, hh] = worldModule.getHitRect(entity, world);
    const wx = Math.round(hx + hw / 2);
    const wy = Math.round(hy + hh / 2);
    assert.equal(targetAt(state, world, wx, wy)?.id, id, `pointer hit ${id} at ${wx},${wy}`);
    const cam = cameraFor(state, world);
    step(state, world, { click: { x: Math.round(wx - cam.x), y: Math.round(wy - cam.y) } });
    for (let i = 0; i < 300 && state.mode === 'play'; i++) step(state, world, {});
    assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', id], `pointer reached ${id}`);
  };
  const interactByKeyboard = (setup, id, at) => {
    const state = play(CITY, { cityPhase: 'normal', flags: ['calavero.arrival_seen', ...(setup.flags ?? [])], ...at });
    step(state, world, { interact: true });
    assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', id], `keyboard reached ${id}`);
  };

  // Before the tourist moves: crank, tourist, and bench all answer by pointer and keyboard.
  for (const id of [`${CITY}.awning_crank`, 'calavero.tourist', `${CITY}.tourist_bench`]) interactByPointer({}, id);
  interactByKeyboard({}, `${CITY}.awning_crank`, { x: 1368, y: 552, facing: 'left' });
  interactByKeyboard({}, 'calavero.tourist', { x: 1352, y: 584, facing: 'up' });
  interactByKeyboard({}, `${CITY}.tourist_bench`, { x: 1368, y: 584, facing: 'up' });

  // After the tourist moves: bench expands to full 32 px footprint; crank and bench remain cleanly reachable.
  const after = play(CITY, { cityPhase: 'normal', flags: ['calavero.arrival_seen', 'calavero.tourist_moved'] });
  assert.deepEqual(worldModule.getFootprint(findEntity(after, world, `${CITY}.tourist_bench`), world), [1344, 560, 32, 16]);
  for (const id of [`${CITY}.awning_crank`, `${CITY}.tourist_bench`]) interactByPointer({ flags: ['calavero.tourist_moved'] }, id);
  interactByKeyboard({ flags: ['calavero.tourist_moved'] }, `${CITY}.awning_crank`, { x: 1368, y: 552, facing: 'left' });
  interactByKeyboard({ flags: ['calavero.tourist_moved'] }, `${CITY}.tourist_bench`, { x: 1352, y: 584, facing: 'up' });
});

test('Issue #90: a 94542d30 legacy save made at the relocated tourist bench coordinates loads clear on open ground', () => {
  const area = [1344, 560, 32, 16];
  for (const [cityPhase, flags] of [
    ['normal', ['calavero.arrival_seen']],
    ['normal', ['calavero.arrival_seen', 'calavero.tourist_moved']],
    ['changed', [...TOWN]],
    ['saved', [...TOWN, 'selenostat.act3_complete']],
  ]) {
    const setup = { cityPhase, flags };
    const now = play(CITY, setup);
    const spots = [[1352, 568], [1360, 568], [1368, 568], ...swallowed(now, area, [])];
    for (const [x, y] of spots) {
      if (x - 4 < area[0] || x + 4 > area[0] + area[2] || y - 4 < area[1] || y + 4 > area[1] + area[3]) continue;
      // Simulate a 94542d30 save whose city saveLayout was 'solid-annex-gate'.
      const raw = JSON.parse(serialize(play(CITY, { ...setup, x, y, facing: 'down' })));
      raw.roomLayouts = { ...raw.roomLayouts, [CITY]: 'solid-annex-gate' };
      const loaded = deserialize(JSON.stringify(raw), world);
      assert.equal(loaded.roomLayouts[CITY], world.rooms[CITY].saveLayout);
      assertFree(loaded, [x, y], `Issue #90 bench ${x},${y} ${cityPhase} ${flags}`);
    }
  }
});

test('Text-vs-Picture S-C1: Bellini lamppost sits north of his changed-phase post and 94542d30 legacy saves load clear', () => {
  const state = play(CITY, { cityPhase: 'changed', flags: [...TOWN, 'calavero.bellini_outsmarted'] });
  const bellini = findEntity(state, world, 'calavero.bellini');
  const lamp = findEntity(state, world, `${CITY}.market_bridge_lantern`);
  assert.ok(bellini && lamp);
  assert.equal(lamp.x, bellini.x, 'directly north of Bellini');
  assert.ok(lamp.y < bellini.y && bellini.y - lamp.y <= 32, 'within close viewing distance north of Bellini');
  const lampBox = boxOf('wall_lantern', lamp.x, lamp.y);
  const belliniBox = boxOf('npc_bellini_up', bellini.x, bellini.y);
  assert.ok(lampBox.bottom <= belliniBox.top + 8, 'lamppost does not clip Bellini head');

  const area = worldModule.getFootprint(lamp, world);
  for (const [cityPhase, flags] of [
    ['normal', ['calavero.arrival_seen']],
    ['changed', [...TOWN]],
    ['saved', [...TOWN, 'selenostat.act3_complete']],
  ]) {
    const raw = JSON.parse(serialize(play(CITY, { cityPhase, flags, x: lamp.x, y: lamp.y, facing: 'down' })));
    raw.roomLayouts = { ...raw.roomLayouts, [CITY]: 'solid-annex-gate' };
    const loaded = deserialize(JSON.stringify(raw), world);
    assert.equal(loaded.roomLayouts[CITY], world.rooms[CITY].saveLayout);
    assertFree(loaded, [lamp.x, lamp.y], `Bellini lamppost ${area} ${cityPhase}`);
  }
});

test('Text-vs-Picture phase sprites & underground fixes match their descriptions', () => {
  const propName = (room, id, setup) => propsFor(findEntity(play(room, setup), world, id), play(room, setup))[0].name;
  // Surface phase sprites
  assert.equal(propName('terrace.r00', 'terrace.r00.parapet_gull', { cityPhase: 'normal' }), 'parapet_gull');
  assert.equal(propName('terrace.r00', 'terrace.r00.parapet_gull', { cityPhase: 'saved' }), 'parapet_gull_asleep');
  assert.equal(propName(CITY, `${CITY}.fish_crates`, { cityPhase: 'normal' }), 'fish_crates_empty');
  assert.equal(propName(CITY, `${CITY}.fish_crates`, { cityPhase: 'changed' }), 'fish_crates_empty');
  assert.equal(propName(CITY, `${CITY}.fish_crates`, { cityPhase: 'saved' }), 'fish_crates');
  assert.equal(propName(CITY, `${CITY}.tavern_bar`, { cityPhase: 'normal' }), 'tavern_bar');
  assert.equal(propName(CITY, `${CITY}.tavern_bar`, { cityPhase: 'normal', flags: ['calavero.clapper_given'] }), 'tavern_bar_clear');
  assert.equal(propName(CITY, `${CITY}.wax_kiosk`, { cityPhase: 'normal' }), 'wax_kiosk');
  assert.equal(propName(CITY, `${CITY}.wax_kiosk`, { cityPhase: 'changed' }), 'wax_kiosk_fallen');
  assert.equal(propName(CITY, `${CITY}.basket_pulley`, { cityPhase: 'normal' }), 'basket_pulley');
  assert.equal(propName(CITY, `${CITY}.basket_pulley`, { cityPhase: 'changed' }), 'basket_pulley_sway');
  assert.equal(propName(CITY, `${CITY}.basket_pulley`, { cityPhase: 'saved' }), 'basket_pulley_saved');
  assert.equal(propName(CITY, `${CITY}.p2_chute`, { cityPhase: 'saved', flags: ['calavero.p2_tower_chute_open'] }), 'tower_door_shh');
  // Extended awning shade covers the central quartz compass (y = 632)
  const shadeBox = boxOf('plaza_awning_shade', 1256, 558);
  assert.ok(shadeBox.top <= 608 && shadeBox.bottom >= 656, `awning shade covers compass (${shadeBox.top}..${shadeBox.bottom})`);
  // Underground sprites & alignment
  assert.equal(SPRITES.u03_wheel.ax, 19);
  assert.equal(SPRITES.u04_bulkhead.ax, 19);
  assert.equal(propName(U02, `${U02}.alcove_bulkhead`, { cityPhase: 'normal' }), 'alcove_bulkhead_signed');
  assert.equal(propName('selenostat.u05', 'selenostat.u05.u04_ladder_art', { cityPhase: 'changed' }), 'u05_ladder_dry');
  assert.equal(propName('selenostat.u05', 'selenostat.u05.siphon_plaque', { cityPhase: 'changed' }), 'siphon_plaque');
  assert.equal(propName('selenostat.u05', 'selenostat.u05.siphon_plaque', { cityPhase: 'changed', flags: ['selenostat.sluice_gear_freed'] }), 'siphon_plaque_free');
  assert.equal(propName(U07, `${U07}.west_pier_plaque`, { cityPhase: 'changed' }), 'optical_bus_plaque');
  // U06 fig roots freeze when hydraulic lock is set
  const rootsLockedA = propsFor(findEntity(play(U06, { flags: ['selenostat.act3_hydraulic_locked'] }), world, `${U06}.fig_roots`), { ...play(U06, { flags: ['selenostat.act3_hydraulic_locked'] }), tick: 0 })[0].frame;
  const rootsLockedB = propsFor(findEntity(play(U06, { flags: ['selenostat.act3_hydraulic_locked'] }), world, `${U06}.fig_roots`), { ...play(U06, { flags: ['selenostat.act3_hydraulic_locked'] }), tick: 46 })[0].frame;
  assert.equal(rootsLockedA, 1);
  assert.equal(rootsLockedB, 1);
});

test('Final polish: Terrace cold-box clears steps, 94542d30/1bddc21 legacy saves load free and finish Act 0, and U07 SE pit rail clears lift', () => {
  const TERRACE = 'terrace.r00';
  const base = play(TERRACE, { cityPhase: 'normal' });
  const box = findEntity(base, world, `${TERRACE}.garden_coldbox`);
  const pipe = findEntity(base, world, `${TERRACE}.brass_pipe`);
  assert.deepEqual(worldModule.getFootprint(box, world), [352, 208, 32, 16]);
  assert.deepEqual(worldModule.getFootprint(pipe, world), [388, 212, 12, 12]);
  assert.equal(world.rooms[TERRACE].saveLayout, 'fix89-terrace-coldbox');

  // Every legacy 94542d30 / 1bddc21 save standing in [352..384, 208..224] or around the relocated pipe loads free on open patio.
  for (const legacyLayout of [undefined, 'legacy-1bddc21']) {
    for (const [cityPhase, flags] of [
      ['normal', ['terrace.arrival_seen']],
      ['normal', ['terrace.arrival_seen', 'terrace.got_margo_glass', 'terrace.got_shears', 'terrace.pulley_freed', 'terrace.got_cheryl_glass', 'terrace.cheryl_glass_full', 'terrace.coldbox_ducked']],
      ['saved', ['terrace.arrival_seen', 'terrace.act0_complete', 'terrace.terrace_gate_open', 'selenostat.act3_complete']],
    ]) {
      for (const [x, y] of [[356, 212], [360, 216], [368, 216], [376, 216], [380, 220], [392, 216], [396, 220]]) {
        const raw = JSON.parse(serialize(play(TERRACE, { cityPhase, flags, x, y, facing: 'down' })));
        if (legacyLayout === undefined) delete raw.roomLayouts;
        else raw.roomLayouts = { ...raw.roomLayouts, [TERRACE]: legacyLayout };
        const loaded = deserialize(JSON.stringify(raw), world);
        assert.equal(loaded.roomLayouts[TERRACE], world.rooms[TERRACE].saveLayout);
        assertFree(loaded, [x, y], `Terrace coldbox legacy (${legacyLayout}) ${x},${y} ${cityPhase}`);
      }
    }
  }

  // Verify a legacy save standing right where the cold-box moved can still walk to it and trigger Act 0 climax cleanly.
  const rawReady = JSON.parse(serialize(play(TERRACE, {
    cityPhase: 'normal',
    flags: ['terrace.arrival_seen', 'terrace.got_margo_glass', 'terrace.got_shears', 'terrace.pulley_freed', 'terrace.got_cheryl_glass', 'terrace.cheryl_glass_full', 'terrace.coldbox_ducked'],
    x: 368, y: 216, facing: 'down',
  })));
  delete rawReady.roomLayouts;
  rawReady.inventory = ['terrace.margo_glass', 'terrace.pruning_shears', 'terrace.cheryl_glass'];
  const ready = deserialize(JSON.stringify(rawReady), world);
  assertFree(ready, [368, 216], 'ready legacy Act 0 save');
  const cam = cameraFor(ready, world);
  step(ready, world, { click: { x: Math.round(368 - cam.x), y: Math.round(212 - cam.y) } });
  for (let i = 0; i < 180 && ready.mode === 'play'; i++) step(ready, world, {});
  assert.deepEqual([ready.mode, ready.notices.lastInteracted], ['script', `${TERRACE}.garden_coldbox`]);

  // U07 SE pit rail clears epilogue_lift (cols 24..26 rows 19..21) and legacy U07 saves around the lift stay free.
  const u07 = world.rooms[U07];
  for (const r of [19, 20, 21]) assert.equal(u07.ground[r][26], '.', `U07 row ${r} col 26 clear of lift`);
  for (const [x, y] of [[376, 360], [392, 344], [408, 344], [424, 344], [424, 360], [408, 376]]) {
    const loaded = loadLegacy(U07, { cityPhase: 'changed', flags: [...TOWN, 'selenostat.u07_entered'], x, y, facing: 'up' });
    assertFree(loaded, [x, y], `U07 lift area legacy ${x},${y}`);
  }
});
