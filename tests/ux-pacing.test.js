// Issues #57, #60, #63, #65 and #67: notices, forgiving taps, and things that must be told apart at a glance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import { reachableNear } from '../src/engine/pathfinding.js';
import { changeRoom, startScript } from '../src/engine/script.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { measureText } from '../src/gfx/font.js';
import { PALETTES } from '../src/gfx/palette.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { ledgeDrop, tileKind } from '../src/gfx/tiles.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { createDriver } from './helpers/driver.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const { UI_LAYOUT, promptRect, toastRect, visibleToast } = layout;
const { cameraFor, createWorld, currentRoom, findEntity } = worldModule;
const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const T = 'terrace.';
const SHEARS = 'terrace.pruning_shears';

function play(room, at, patch = {}) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room }, patch);
  Object.assign(state.cheryl, at);
  return state;
}
const ctxOf = (state) => ({ state, world, events: [] });
const run = (state, ticks, intents = {}) => { for (let i = 0; i < ticks; i++) step(state, world, intents); };
const readOn = (state) => { for (let i = 0; state.mode === 'script' && i < 3000; i++) step(state, world, { interact: i % 2 === 0 }); };
const tapAt = (state, x, y) => {
  const camera = cameraFor(state, world);
  step(state, world, { click: { x: x - camera.x, y: y - camera.y } });
};
const middleOf = ({ x, y, w, h }) => ({ x: x + (w >> 1), y: y + (h >> 1) });
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// --- #65: what Cheryl picks up ---------------------------------------------------------------

test('Issue #65: an item given by a script shows a toast for 150 ticks and lights the satchel', () => {
  const state = play('terrace.r00', { x: 280, y: 104 });
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  const { name } = world.items[SHEARS];
  assert.deepEqual([visibleToast(state).text, state.notices.pulse.bag > 0], [`Got: ${name}`, true]);

  // Nothing waits for it: the dialog is read as usual while it is up.
  run(state, 149);
  assert.equal(visibleToast(state)?.text, `Got: ${name}`);
  run(state, 1);
  assert.equal(visibleToast(state), null);
  // The HUD is hidden during a script, so its light has waited for the end of it.
  const { bag } = state.notices.pulse;
  readOn(state);
  assert.equal(state.mode, 'play');
  assert.ok(state.notices.pulse.bag >= bag - 1);
  run(state, 150);
  assert.deepEqual(state.notices.pulse, {});

  // An item she already has is no news.
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  assert.deepEqual([state.notices.toasts, state.notices.pulse], [[], {}]);
});

test('Issue #65: two items together take turns, and opening the satchel puts its light out', () => {
  const content = structuredClone(CONTENT);
  content.scripts['terrace.test.pair'] = [{ give: SHEARS }, { give: 'terrace.rubber_stopper' }];
  const pair = createWorld(content);
  const state = createState(pair, { startMode: 'play' });
  startScript({ state, world: pair, events: [] }, 'terrace.test.pair');
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    seen.add(visibleToast(state).text);
    step(state, pair, {});
  }
  assert.deepEqual([[...seen], visibleToast(state)], [[SHEARS, 'terrace.rubber_stopper'].map((id) => `Got: ${pair.items[id].name}`), null]);

  startScript(ctxOf(state), 'terrace.watering_can.pickup');
  readOn(state);
  assert.ok(state.notices.pulse.bag);
  step(state, world, { inventory: true });
  assert.deepEqual([state.mode, state.notices.pulse], ['inventory', {}]);
});

test('Issue #65: a toast waits behind a full-screen picture and is never saved', () => {
  const state = play('terrace.r00', { x: 280, y: 104 });
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  const { left } = visibleToast(state);
  state.screen.overlay = 'bottle_reveal';
  run(state, 40);
  assert.equal(visibleToast(state), null);
  state.screen.overlay = null;
  assert.equal(visibleToast(state).left, left, 'none of its time was spent out of sight');

  assert.ok(state.notices.lastInteracted === null);
  state.notices.lastInteracted = T + 'r00.pruning_shears';
  assert.doesNotMatch(serialize(state), /notices|toast|Got:|lastInteracted/);
  assert.deepEqual(deserialize(serialize(state), world).notices, { toasts: [], pulse: {}, tapGrace: 0, lastInteracted: null });
  assert.deepEqual(deserialize(JSON.stringify(state), world).notices, { toasts: [], pulse: {}, tapGrace: 0, lastInteracted: null });
});

test('Issue #65: every toast fits, clear of the HUD, the dialog, the prompt and the choices', () => {
  const texts = [...Object.values(world.items).map(({ name }) => `Got: ${name}`), 'Map added to Notebook'];
  const { hud, dialog } = UI_LAYOUT;
  for (const text of texts) {
    const r = toastRect(text);
    assert.ok(measureText(text) + UI_LAYOUT.toast.pad <= UI_LAYOUT.toast.maxW, `${text} is cut short`);
    assert.ok(r.x >= 0 && r.x + r.w <= VIEW_W, text);
    for (const other of [...Object.values(hud), dialog.box, dialog.name, UI_LAYOUT.prompt]) assert.ok(!overlaps(r, other), text);
  }
  // A list of choices tall enough to reach it has the screen to itself.
  const state = play('terrace.r00', { x: 280, y: 104 });
  state.notices.toasts.push({ text: 'Got: it', left: 150 });
  const choosing = (count) => ({
    ...state, mode: 'script', script: { choice: { options: Array.from({ length: count }, (_, index) => ({ index, text: 'x' })), cursor: 0 } },
  });
  assert.ok(visibleToast(choosing(4)));
  assert.equal(visibleToast(choosing(6)), null);
});

test('Issues #65 and #67: the toast and the lit button are drawn, and a tap goes through the toast', () => {
  const state = play(CITY, { x: 680, y: 480 }, { tick: 1000 });
  state.flags['calavero.arrival_seen'] = true;
  const draw = () => {
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, state, world, { ...createViewState(), room: CITY, district: 'r02', bannerTick: -999 });
    return s.canvas.data;
  };
  const inside = (data, { x, y, w, h }) => Array.from({ length: h }, (_, r) => data.slice(((y + r) * VIEW_W + x) * 4, ((y + r) * VIEW_W + x + w) * 4).join()).join();
  const plain = draw();
  state.notices = { toasts: [{ text: 'Got: Cork pads', left: 100 }], pulse: { bag: 140 }, tapGrace: 0 };
  const lit = draw();
  const r = toastRect('Got: Cork pads');
  assert.notEqual(inside(lit, r), inside(plain, r));
  assert.notEqual(inside(lit, UI_LAYOUT.hud.bag), inside(plain, UI_LAYOUT.hud.bag));
  assert.equal(inside(lit, UI_LAYOUT.hud.notebook), inside(plain, UI_LAYOUT.hud.notebook));
  assert.equal(layout.hitTestUI(r.x + 5, r.y + 5, state, world), null);
});

// --- #67: pointer and HUD --------------------------------------------------------------------

test('Issue #67: a tap on the prompt just after a dialog walks away, and a later one interacts', () => {
  const NOTE = 'terrace.r00.porch_table_note';
  const closed = () => {
    const state = play('terrace.r00', { x: 104, y: 88, facing: 'up' });
    step(state, world, {});
    step(state, world, { click: { x: 192, y: 201 } });
    assert.equal(state.mode, 'script');
    readOn(state);
    assert.deepEqual([state.mode, state.ui.focusTarget], ['play', NOTE]);
    return state;
  };
  const pill = promptRect("Read Margo's note");
  assert.equal(pill.w, measureText("Read Margo's note") + 25, 'no wider than its key and its words');

  const early = closed();
  run(early, 10);
  step(early, world, { click: { x: 192, y: 201 } });
  assert.equal(early.mode, 'play');
  assert.ok(early.path.points.at(-1)[1] > 88, 'she sets off south');
  run(early, 120);
  assert.deepEqual([early.mode, early.cheryl.y > 100], ['play', true]);

  const late = closed();
  run(late, 25);
  const moved = promptRect(late.ui.prompt, late, world);
  assert.ok(moved.y < 100, 'out of the way of the ground');
  step(late, world, { click: middleOf(moved) });
  assert.equal(late.mode, 'script', 'a deliberate tap on the prompt still works');

  // The key is never ambiguous, so it has no grace to wait out.
  const keyed = closed();
  step(keyed, world, {});
  step(keyed, world, { interact: true });
  assert.equal(keyed.mode, 'script');
});

/** Read to the end of whatever is open, stepping back from any choice or close-up. */
function finish(state) {
  for (let i = 0; state.mode === 'script' && i < 3000; i++) {
    const canCancel = state.script.stage || state.script.choice?.options.some(({ cancel }) => cancel);
    step(state, world, i % 2 ? {} : canCancel ? { cancel: true } : { interact: true });
  }
  assert.equal(state.mode, 'play');
}

const flagged = (...names) => ({ flags: Object.fromEntries(names.map((name) => [name, true])) });
const LOCKS = ['optical', 'acoustic', 'hydraulic'].map((name) => `selenostat.act3_${name}_locked`);
const CHANGED = ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen'];
const U02 = { cityPhase: 'changed', inventory: ['calavero.tuning_spanner'], ...flagged(...CHANGED) };
const COLDBOX = flagged('terrace.pulley_freed', 'terrace.coldbox_padlock_open');
/** Where Cheryl stands to deal with something, and with open ground to the south of her. */
const DEALT_WITH = [
  ['No. 4 cold-box', 'terrace.r00', 'terrace.r00.garden_coldbox', { x: 344, y: 232, facing: 'up' }, COLDBOX],
  ["Barber's window", CITY, 'calavero.barber', { x: 328, y: 664, facing: 'up' }, flagged('calavero.arrival_seen')],
  ...['low', 'mid', 'high'].map((slug) => [`U02 ${slug} baffle`, 'selenostat.u02', `selenostat.u02.baffle_${slug}`, null, U02]),
  ['U07 Vernier Console', 'selenostat.u07', 'selenostat.u07.vernier_console', { x: 280, y: 296, facing: 'up' }, { cityPhase: 'changed', ...flagged(...CHANGED, ...LOCKS) }],
];

/** Cheryl in front of something she has just finished with, `pause` ticks ago. */
function dealtWith([, room, id, at, patch], pause) {
  const state = play(room, {}, structuredClone(patch));
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map((trigger) => trigger.id);
  const [x, y] = at ? [at.x, at.y] : findEntity(state, world, id).reach[0];
  Object.assign(state.cheryl, { x, y, facing: 'up' });
  step(state, world, {});
  assert.equal(state.ui.focusTarget, id);
  step(state, world, { interact: true });
  assert.equal(state.mode, 'script', id);
  finish(state);
  run(state, pause);
  assert.deepEqual([state.mode, state.ui.focusTarget, state.notices.lastInteracted], ['play', id, id]);
  return state;
}

for (const pause of [90, 180]) {
  test(`Issue #67: ${pause / 60} s after a dialog closes, the first tap south walks south and the prompt still works`, () => {
    for (const spot of DEALT_WITH) {
      const [name, , id] = spot;
      const state = dealtWith(spot, pause);
      const { y } = state.cheryl;
      step(state, world, { click: { x: 192, y: 200 } });
      assert.equal(state.mode, 'play', name);
      assert.ok(state.path?.target === null && state.path.points.at(-1)[1] > y, `${name}: sets off south`);
      assert.equal(state.notices.lastInteracted, null, 'forgotten at the first step');
      run(state, 60);
      // The gallery rail is 4 px south of the middle fork, and nobody means the long way round it.
      const grid = worldModule.buildCollisionGrid(currentRoom(state, world), state, world);
      const isAtRail = !worldModule.isBodyFree(grid, state.cheryl.x, state.cheryl.y + 1);
      assert.equal(isAtRail, id === 'selenostat.u02.baffle_mid', name);
      assert.ok(state.mode === 'play' && state.cheryl.y > y + (isAtRail ? 0 : 8), `${name}: from ${y} to ${state.cheryl.y}`);

      const again = dealtWith(spot, pause);
      const pill = promptRect(again.ui.prompt, again, world);
      assert.equal(pill.y, UI_LAYOUT.prompt.upperY, name);
      step(again, world, { click: middleOf(pill) });
      assert.equal(again.mode, 'script', `${name}: a tap on the prompt`);

      const direct = dealtWith(spot, pause);
      const [hx, hy, hw, hh] = worldModule.getHitRect(findEntity(direct, world, id), world);
      tapAt(direct, hx + hw / 2, hy + hh / 2);
      for (let i = 0; i < 120 && direct.mode === 'play'; i++) step(direct, world, {});
      assert.equal(direct.mode, 'script', `${name}: a tap on the thing itself`);
    }
  });

  test(`Issue #67: the Belfry stairs answer the first tap ${pause / 60} s after the Harbor Bell, or before it`, () => {
    const BELL = 'calavero.belfry.harbor_bell_frame';
    for (const examines of [true, false]) {
      const state = play('calavero.belfry', { x: 184, y: 72, facing: 'up' }, { cityPhase: 'changed', ...flagged(...CHANGED) });
      step(state, world, {});
      assert.equal(state.ui.focusTarget, BELL);
      if (examines) {
        step(state, world, { interact: true });
        finish(state);
      }
      run(state, pause);
      const camera = cameraFor(state, world);
      // The middle of the stairs, which is just where the prompt used to be.
      const click = { x: 128 - camera.x, y: 199 - camera.y };
      assert.ok(layout.contains(promptRect(state.ui.prompt), click.x, click.y));
      step(state, world, { click });
      assert.equal(state.path?.target, 'calavero.belfry.stair_down');
      for (let i = 0; i < 400 && state.currentRoom !== CITY; i++) step(state, world, {});
      assert.equal(state.currentRoom, CITY);
    }
  });
}

test('Issue #67: the prompt remembers what she dealt with only until she moves or turns to something else', () => {
  const spot = DEALT_WITH[1];
  const walked = dealtWith(spot, 90);
  step(walked, world, { move: { x: 0, y: 1 } });
  step(walked, world, { move: { x: 0, y: -1 } });
  run(walked, 2);
  assert.deepEqual([walked.ui.focusTarget, walked.notices.lastInteracted], [spot[2], null]);
  assert.equal(promptRect(walked.ui.prompt, walked, world).y, UI_LAYOUT.prompt.y, 'back at the bottom');

  const turned = dealtWith(spot, 90);
  turned.cheryl.facing = 'down';
  run(turned, 1);
  assert.equal(turned.notices.lastInteracted, null);

  // A look in the satchel is neither.
  const looked = dealtWith(spot, 90);
  step(looked, world, { inventory: true });
  run(looked, 30);
  step(looked, world, { inventory: true });
  run(looked, 2);
  assert.equal(looked.notices.lastInteracted, spot[2]);
  assert.equal(deserialize(serialize(looked), world).notices.lastInteracted, null);
});

test('Issue #67: wherever she stands, the prompt hides no doorway and clears the HUD, the banner and the toasts', () => {
  const { hud, prompt } = UI_LAYOUT;
  const names = [...Object.values(world.rooms).map(({ id, name }) => `${id.split('.')[1].toUpperCase()} ${name}`),
    ...world.rooms[CITY].districts.map(({ name }) => name)];
  const banners = names.map((name) => ({ x: 6, y: 5, w: measureText(name) + 34, h: 20 }));
  const toasts = [...Object.values(world.items).map(({ name }) => toastRect(`Got: ${name}`)), toastRect('Map added to Notebook')];
  const seen = { [prompt.y]: 0, [prompt.upperY]: 0 };
  for (const room of Object.keys(world.rooms)) {
    for (const cityPhase of ['normal', 'changed']) {
      const base = play(room, {}, { cityPhase });
      const here = currentRoom(base, world);
      base.insideTriggers = (here.triggers ?? []).map(({ id }) => id);
      const grid = worldModule.buildCollisionGrid(here, base, world);
      for (const thing of worldModule.getVisibleEntities(here, base, world).filter(worldModule.isInteractive)) {
        for (const [x, y] of [thing.reach ?? []].flat(thing.reach && Array.isArray(thing.reach[0]) ? 1 : 0).filter((at) => at.length === 2)) {
          if (!worldModule.isBodyFree(grid, x, y)) continue;
          const state = { ...structuredClone(base), cheryl: { ...base.cheryl, x, y, facing: y > thing.y ? 'up' : 'down' } };
          step(state, world, {});
          if (state.mode !== 'play' || !state.ui.prompt) continue;
          const pill = promptRect(state.ui.prompt, state, world);
          const where = `${state.ui.prompt} at ${x},${y} in ${room}, ${cityPhase}`;
          seen[pill.y]++;
          for (const other of [...Object.values(hud), ...banners, ...toasts]) assert.ok(!overlaps(pill, other), where);
          assert.ok(pill.x >= 0 && pill.x + pill.w <= VIEW_W, where);
          assert.deepEqual(layout.hitTestUI(...Object.values(middleOf(pill)), state, world), { area: 'prompt', rect: pill }, where);
          if (pill.y !== prompt.y) continue;
          const camera = cameraFor(state, world);
          assert.ok(y - camera.y < 146, where);
          for (const door of here.doors ?? []) {
            const [dx, dy, w, h] = door.rect;
            if (worldModule.isDoorOpen(door, state, world)) assert.ok(!overlaps(pill, { x: dx - camera.x, y: dy - camera.y, w, h }), `${where}: ${door.id}`);
          }
        }
      }
    }
  }
  assert.ok(seen[prompt.y] > 50 && seen[prompt.upperY] > 50, JSON.stringify(seen));
});

test('Issue #67: the prompt makes way for the olive stall and the Phase Comparator, and is drawn where it is tapped', () => {
  for (const [room, other, find] of [
    [CITY, 'calavero.city.olive_stall', ({ x }) => Math.abs(x - 888) < 60],
    ['selenostat.u03', 'selenostat.u03.phase_comparator', ({ x }) => Math.abs(x - 272) < 60],
  ]) {
    const state = play(room, {}, flagged(...CHANGED));
    state.insideTriggers = (currentRoom(state, world).triggers ?? []).map(({ id }) => id);
    // Stand so that the thing is at the bottom of the screen, with the prompt for whatever is in front of her.
    const thing = findEntity(state, world, other);
    assert.ok(find(thing));
    Object.assign(state.cheryl, { x: thing.x, y: thing.y - 92, facing: 'up' });
    state.ui.prompt = 'Examine something';
    const pill = promptRect(state.ui.prompt, state, world);
    assert.equal(pill.y, UI_LAYOUT.prompt.upperY, other);
    assert.equal(promptRect(state.ui.prompt).y, UI_LAYOUT.prompt.y, 'the text alone still gives the usual place');

    const draw = (prompt) => {
      const s = createSurface(VIEW_W, VIEW_H);
      render(s.ctx, { ...state, tick: 1000, ui: { ...state.ui, prompt } }, world, { ...createViewState(), room, bannerTick: -999 });
      return s.canvas.data;
    };
    const [plain, prompted] = [draw(null), draw(state.ui.prompt)];
    const box = { x0: VIEW_W, y0: VIEW_H, x1: 0, y1: 0 };
    for (let i = 0; i < plain.length; i++) {
      if (plain[i] === prompted[i]) continue;
      const [x, y] = [(i >> 2) % VIEW_W, Math.floor((i >> 2) / VIEW_W)];
      Object.assign(box, { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x + 1), y1: Math.max(box.y1, y + 1) });
    }
    assert.deepEqual({ x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 }, pill);
  }
});

test('Issue #67: up against a wall, a tap past it goes along the wall if that is nearer', () => {
  // Each of these used to do nothing at all: the straight line to the tap is blocked at her feet.
  for (const [from, to] of [[[332, 204], [354, 251]], [[108, 172], [171, 183]], [[1052, 404], [939, 359]], [[668, 252], [735, 343]]]) {
    const state = play(CITY, { x: from[0], y: from[1] }, flagged(...CHANGED));
    state.insideTriggers = currentRoom(state, world).triggers.map(({ id }) => id);
    const away = () => Math.hypot(state.cheryl.x - to[0], state.cheryl.y - to[1]);
    const before = away();
    let walked = 0;
    tapAt(state, ...to);
    assert.ok(state.path, `${from} to ${to}`);
    for (let i = 0; state.path && i < 400; i++) {
      const { x, y } = state.cheryl;
      step(state, world, {});
      walked += Math.hypot(state.cheryl.x - x, state.cheryl.y - y);
    }
    assert.ok(before - away() >= 8, `${from} to ${to}: nearer by ${before - away()}`);
    assert.ok(walked <= before, `${from} to ${to}: no farther than the tap, ${walked}`);
  }
});

test('Issue #67: a tap on a wall lip or a planter goes to the ground beside it, on the near side', () => {
  const flags = { 'calavero.arrival_seen': true };
  // The retaining wall between Bell-Tower Alley (north) and Market Square (south and west).
  const lane = play(CITY, { x: 1100, y: 424 }, { flags });
  tapAt(lane, 1012, 458);
  const [lx, ly] = lane.path.points.at(-1);
  assert.ok(Math.abs(lx - 1012) <= 24 && ly < 448, `stays in the alley: ${lx},${ly}`);
  const square = play(CITY, { x: 900, y: 480 }, { flags });
  tapAt(square, 1012, 458);
  const [sx, sy] = square.path.points.at(-1);
  assert.ok(Math.abs(sx - 1012) <= 24 && sy > 464, `stays in the square: ${sx},${sy}`);

  // The far side of a wall is not "near" when it is districts away on foot: she walks along her own side.
  const grid = worldModule.buildCollisionGrid(currentRoom(lane, world), lane, world);
  const near = reachableNear(grid, [1016, 440], [1012, 458], 24, 160);
  assert.ok(near.length > 0 && near.every(([, y]) => y < 448));
});

test('Issue #67: the map announces itself once, on the first arrival in Calavero', () => {
  const state = play('terrace.r00', { x: 328, y: 280 });
  run(state, 5);
  assert.deepEqual(state.notices.toasts, []);
  Object.assign(state.flags, { 'terrace.act0_complete': true, 'terrace.terrace_gate_open': true });
  for (let i = 0; state.currentRoom !== CITY && i < 200; i++) step(state, world, { move: { x: 0, y: 1 } });
  assert.equal(state.currentRoom, CITY);
  assert.deepEqual([visibleToast(state)?.text, state.notices.pulse.notebook > 0], ['Map added to Notebook', true]);
  step(state, world, {});
  assert.equal(state.mode, 'script');
  readOn(state);
  assert.equal(state.mode, 'play');
  assert.ok(state.notices.pulse.notebook > 100, 'lit once the HUD is back');
  run(state, 200);
  changeRoom(ctxOf(state), 'terrace.r00', 'from_r01');
  run(state, 2);
  changeRoom(ctxOf(state), CITY, 'from_r00');
  run(state, 2);
  assert.deepEqual([state.notices.toasts, state.notices.pulse], [[], {}]);
});

test('Issue #67: the retaining wall under Bell-Tower Alley looks like one, and the banner waits for the square', () => {
  const room = world.rooms[CITY];
  const at = (c, r) => (room.ground[r]?.[c] ? tileKind(room.legend[room.ground[r][c]]) : null);
  const ledge = room.ground.flatMap((row, r) => [...row].flatMap((_, c) => (ledgeDrop(at, c, r) ? [[c, r, ledgeDrop(at, c, r)]] : [])));
  assert.deepEqual(ledge, [[61, 27, 'west'], ...[61, 62, 63, 64, 65].map((c) => [c, 28, 'south'])]);

  const view = createViewState();
  const s = createSurface(VIEW_W, VIEW_H);
  const banner = (x, y) => {
    const state = play(CITY, { x, y }, { tick: 10 });
    render(s.ctx, state, world, view);
    return view.bannerName;
  };
  assert.equal(banner(1100, 440), 'Bell-Tower Alley');
  for (const y of [420, 432, 444]) for (const x of [1050, 1020, 1007, 996]) assert.equal(banner(x, y), 'Bell-Tower Alley', `${x},${y}`);
  assert.equal(banner(960, 480), 'Market Square');
});

// --- #60, #63 and Act 0 -----------------------------------------------------------------------

test('Issue #60: the Tile-Polisher is low, wide and in colors that no other townsperson wears', () => {
  const atlas = getSpriteAtlas(PALETTES.surface);
  const look = (name, frame = 0) => {
    const { w, h } = SPRITES[name];
    const { x, y } = atlas.cells[name][frame];
    const { data } = atlas.canvas.getContext('2d').getImageData(x, y, w, h);
    const colors = new Set();
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) colors.add(data.slice(i, i + 3).join());
    return { w, h, colors, picture: data.join() };
  };
  const own = look('npc_tile_polisher_up');
  const others = Object.keys(SPRITES).filter((name) => /^(npc|walker)_.*_(up|down|left|right)$/.test(name) && !name.includes('tile_polisher'));
  assert.ok(others.length > 80);
  for (const name of others) {
    const { w, colors } = look(name);
    assert.ok(own.w > w * 1.5, name);
    for (const color of ['118,72,168', '255,201,60']) assert.ok(own.colors.has(color) && !colors.has(color), `${name} ${color}`);
  }
  assert.ok(!own.colors.has('217,65,48'), 'no red cap');
  assert.equal(new Set([0, 1, 2, 3].map((f) => look('npc_tile_polisher_up', f).picture)).size, 4, 'always at work');
  const state = play(CITY, { x: 1208, y: 650 });
  assert.match(propsFor(findEntity(state, world, 'calavero.tile_polisher'), state)[0].name, /^npc_tile_polisher_/);
});

test('Issue #63: no chord sign gives the answer away while the harbor drains', () => {
  const state = play(CITY, { x: 680, y: 440 }, { cityPhase: 'changed' });
  const signs = () => ['rain_culvert', 'whispering_cistern'].flatMap((slug) => propsFor(findEntity(state, world, `${CITY}.${slug}`), state))
    .filter(({ name }) => name.startsWith('chord_tag'));
  let ticks = 0;
  step(state, world, {});
  for (; state.mode === 'script' && ticks < 3000; ticks++) {
    assert.equal(state.script.stack[0].id, 'calavero.changed_reveal');
    assert.deepEqual(signs(), []);
    step(state, world, { interact: ticks % 2 === 0 });
  }
  assert.ok(state.mode === 'play' && ticks > 300);
  assert.deepEqual(signs().map(({ frame }) => frame), [0, 2, 1]);
});

for (const input of ['keyboard', 'pointer']) {
  test(`Act 0: shears on the pulley or the fig point at the vine, by ${input}`, () => {
    const d = createDriver(world, { input, seed: 3 });
    d.start();
    d.read();
    const at = (slug) => `${T}r00.${slug}`;
    d.interact(at('pruning_shears'));
    d.read();
    for (const slug of ['laundry_pulley', 'fig_planter']) {
      d.use(SHEARS, at(slug));
      assert.match(d.read().join(' '), /vine.*left wheel.*trellis/, slug);
      assert.equal(d.state.equippedItem, SHEARS, 'still in hand for the vine');
    }
    d.interact(at('cottage_door'));
    assert.doesNotMatch(d.read().join(' '), /vine/, 'elsewhere it is an ordinary refusal');
    d.use(SHEARS, at('trellis_vine'));
    d.read();
    assert.equal(d.state.flags['terrace.pulley_freed'], true);
    d.use(SHEARS, at('laundry_pulley'));
    assert.doesNotMatch(d.read().join(' '), /vine/, 'nor once it is cut');
  });
}
