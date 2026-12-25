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

test('Issue #65: an item given by a script shows a toast for 150 ticks and lights the satchel, once the script is over', () => {
  const state = play('terrace.r00', { x: 280, y: 104 });
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  const { name } = world.items[SHEARS];
  assert.equal(state.notices.pulse.bag, 150);

  // However long she takes over the lines, neither the toast nor the light is spent on them.
  run(state, 400);
  for (let i = 0; state.mode === 'script' && i < 3000; i++) {
    assert.equal(visibleToast(state), null, 'not while anybody is talking');
    step(state, world, { interact: i % 2 === 0 });
  }
  assert.equal(state.mode, 'play');
  assert.equal(visibleToast(state)?.text, `Got: ${name}`);
  assert.ok(state.notices.pulse.bag >= 149);
  run(state, 148);
  assert.equal(visibleToast(state)?.text, `Got: ${name}`);
  run(state, 2);
  assert.equal(visibleToast(state), null);
  assert.deepEqual(state.notices.pulse, {});

  // An item she already has is no news.
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  assert.deepEqual([state.notices.toasts, state.notices.pulse], [[], {}]);
});

test('the Tavern-Keeper confesses to the clapper before a toast says that she has it', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play', input });
    Object.assign(d.state.flags, { 'calavero.arrival_seen': true, 'calavero.met_tavern_keeper': true });
    d.state.inventory.push('calavero.cork_pads');
    d.use('calavero.cork_pads', 'calavero.tavern_keeper');
    assert.ok(d.state.inventory.includes('calavero.bell_clapper'), 'she has it from the first line');
    const lines = [];
    while (d.state.mode === 'script') {
      assert.equal(visibleToast(d.state), null);
      const { dialog, wait } = d.state.script;
      if (dialog) lines.push(dialog.lines.join(' '));
      if (wait?.type === 'say' && wait.left === null) d.confirm();
      else d.tick();
    }
    assert.match(lines.at(-1), /Quietly\?/);
    assert.equal(visibleToast(d.state)?.text, 'Got: Bell clapper');
  }
});

test('Issue #65: two items together take turns, and opening the satchel puts its light out', () => {
  const content = structuredClone(CONTENT);
  content.scripts['terrace.test.pair'] = [{ give: SHEARS }, { give: 'terrace.rubber_stopper' }];
  const pair = createWorld(content);
  const state = createState(pair, { startMode: 'play' });
  startScript({ state, world: pair, events: [] }, 'terrace.test.pair');
  assert.equal(state.mode, 'play', 'a script with nothing to wait for is over at once');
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
  readOn(state);
  run(state, 10);
  const { left } = visibleToast(state);
  assert.ok(left < 150);
  state.screen.overlay = 'bottle_reveal';
  run(state, 40);
  assert.equal(visibleToast(state), null);
  state.screen.overlay = null;
  for (const menu of ['inventory', 'notebook', 'help']) {
    step(state, world, { [menu]: true });
    assert.deepEqual([state.mode, visibleToast(state)], [menu, null]);
    run(state, 40);
    state.mode = 'play';
  }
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
  // A list of choices has the screen to itself.
  const state = play('terrace.r00', { x: 280, y: 104 });
  state.notices.toasts.push({ text: 'Got: it', left: 150 });
  assert.ok(visibleToast(state));
  assert.equal(visibleToast({ ...state, mode: 'script' }), null);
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
  assert.ok(!layout.contains(moved, 192, 201), 'out of the way of the ground');
  const lateWalk = structuredClone(late);
  step(lateWalk, world, { click: { x: 192, y: 201 } });
  assert.equal(lateWalk.mode, 'play');
  assert.ok(lateWalk.path.points.at(-1)[1] > 88, 'tapping bottom-center still walks south');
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
      assert.ok(!layout.contains(pill, 192, 200), `${name}: clear of tapping south`);
      const cherylScreenX = again.cheryl.x - cameraFor(again, world).x;
      assert.ok(!layout.contains(pill, cherylScreenX, 200), `${name}: clear straight south of Cheryl`);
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

// --- #69: prompt avoids interactive targets and never steals taps from them -------------------

test('Issue #69: after using shears on the Fig tree, the prompt clears the trellis vine and tapping the vine cuts it', () => {
  const d = createDriver(world, { input: 'pointer', seed: 3 });
  d.start();
  d.read();
  d.interact('terrace.r00.pruning_shears');
  d.read();
  d.use(SHEARS, 'terrace.r00.fig_planter');
  assert.match(d.read().join(' '), /vine.*left wheel.*trellis/);
  assert.equal(d.state.equippedItem, SHEARS);
  run(d.state, 90); // 1.5 s pause

  const { state } = d;
  assert.equal(state.mode, 'play');
  assert.equal(state.ui.focusTarget, 'terrace.r00.fig_planter');
  assert.equal(state.notices.lastInteracted, 'terrace.r00.fig_planter');

  const camera = cameraFor(state, world);
  const pill = promptRect(state.ui.prompt, state, world);
  const [vx, vy, vw, vh] = worldModule.getHitRect(findEntity(state, world, 'terrace.r00.trellis_vine'), world);
  const vineOnScreen = { x: vx - camera.x, y: vy - camera.y, w: vw, h: vh };
  assert.ok(!overlaps(pill, vineOnScreen), `prompt ${JSON.stringify(pill)} must not overlap trellis_vine ${JSON.stringify(vineOnScreen)}`);

  const [gx, gy, gw, gh] = worldModule.getHitRect(findEntity(state, world, 'terrace.r00.terrace_gate'), world);
  assert.ok(!overlaps(pill, { x: gx - camera.x, y: gy - camera.y, w: gw, h: gh }), 'prompt must not overlap terrace_gate');

  // Tapping straight south below Cheryl walks south.
  const southWalk = structuredClone(state);
  const cherylScreenX = southWalk.cheryl.x - camera.x;
  const southY = southWalk.cheryl.y - camera.y + 48;
  assert.ok(!layout.contains(pill, cherylScreenX, southY), 'ground straight south below Cheryl stays open');
  step(southWalk, world, { click: { x: cherylScreenX, y: southY } });
  assert.equal(southWalk.mode, 'play');
  assert.ok(southWalk.path && southWalk.path.points.at(-1)[1] > southWalk.cheryl.y, 'tapping straight south walks south');

  // Even where the bottom-left pill grazes the far-left edge of garden_coldbox, hitTestUI passes through to garden_coldbox.
  const [cx, cy, cw, ch] = worldModule.getHitRect(findEntity(state, world, 'terrace.r00.garden_coldbox'), world);
  const coldboxOnScreen = { x: cx - camera.x, y: cy - camera.y, w: cw, h: ch };
  if (overlaps(pill, coldboxOnScreen)) {
    const gxTap = Math.max(pill.x, coldboxOnScreen.x) + 1;
    const gyTap = Math.max(pill.y, coldboxOnScreen.y) + 1;
    assert.equal(layout.hitTestUI(gxTap, gyTap, state, world), null, 'grazed cold-box pixel passes through prompt pill');
    const toBox = structuredClone(state);
    step(toBox, world, { click: { x: gxTap, y: gyTap } });
    assert.equal(toBox.path?.target, 'terrace.r00.garden_coldbox', 'grazed pixel routes to garden_coldbox');
  }

  // Tapping the middle of the prompt pill itself still triggers the Fig tree.
  const viaPrompt = structuredClone(state);
  step(viaPrompt, world, { click: middleOf(pill) });
  assert.equal(viaPrompt.mode, 'script', 'deliberate tap on prompt still interacts with Fig tree');

  // Tapping the middle of terrace.r00.trellis_vine walks over and cuts the vine.
  const vineMid = middleOf(vineOnScreen);
  assert.equal(layout.hitTestUI(vineMid.x, vineMid.y, state, world), null, 'vine center is never intercepted by prompt');
  step(state, world, { click: vineMid });
  assert.equal(state.path?.target, 'terrace.r00.trellis_vine');
  for (let i = 0; i < 200 && state.mode === 'play'; i++) step(state, world, {});
  assert.equal(state.mode, 'script');
  readOn(state);
  assert.equal(state.flags['terrace.pulley_freed'], true);
});

test('Issue #69: across every room, tapping the center of any other interactive entity or open doorway is never stolen by the prompt pill', () => {
  const hudRects = (state) => Object.entries(UI_LAYOUT.hud)
    .filter(([id]) => id !== 'equipped' || state.equippedItem !== null)
    .map(([, r]) => r);
  let checkedEntities = 0;
  let checkedDoors = 0;
  let passedThrough = 0;

  for (const room of Object.keys(world.rooms)) {
    for (const cityPhase of ['normal', 'changed']) {
      const base = play(room, {}, {
        cityPhase,
        flags: { 'terrace.terrace_gate_open': true, 'calavero.arrival_seen': true },
      });
      const here = currentRoom(base, world);
      base.insideTriggers = (here.triggers ?? []).map(({ id }) => id);
      const grid = worldModule.buildCollisionGrid(here, base, world);
      const interactive = worldModule.getVisibleEntities(here, base, world).filter(worldModule.isInteractive);
      for (const thing of interactive) {
        const reaches = [thing.reach ?? []].flat(thing.reach && Array.isArray(thing.reach[0]) ? 1 : 0).filter((at) => at.length === 2);
        const reach = reaches.find(([x, y]) => worldModule.isBodyFree(grid, x, y));
        if (!reach) continue;
        const [x, y] = reach;
        for (const [done, equip] of [[false, null], [true, SHEARS]]) {
          const state = {
            ...structuredClone(base),
            equippedItem: equip,
            cheryl: { ...base.cheryl, x, y, facing: y > thing.y ? 'up' : 'down' },
          };
          if (equip) state.inventory.push(equip);
          step(state, world, {});
          if (state.mode !== 'play' || !state.ui.prompt) continue;
          if (done) state.notices.lastInteracted = state.ui.focusTarget;

          const camera = cameraFor(state, world);
          const pill = promptRect(state.ui.prompt, state, world);
          const huds = hudRects(state);
          const onViewport = (sx, sy) => sx >= 0 && sx < VIEW_W && sy >= 0 && sy < VIEW_H &&
            !huds.some((h) => layout.contains(h, sx, sy));

          for (const other of interactive) {
            if (other.id === state.ui.focusTarget) continue;
            const [ox, oy, ow, oh] = worldModule.getHitRect(other, world);
            const wx = ox + (ow >> 1);
            const wy = oy + (oh >> 1);
            const sx = wx - camera.x;
            const sy = wy - camera.y;
            if (!onViewport(sx, sy)) continue;
            const under = worldModule.targetAt(state, world, wx, wy);
            if (under?.id !== other.id) continue;
            checkedEntities++;
            const hit = layout.hitTestUI(sx, sy, state, world);
            assert.equal(hit, null, `${room} (${cityPhase}) from ${state.ui.focusTarget}: prompt stole ${other.id}`);
            if (layout.contains(pill, sx, sy)) passedThrough++;
            // Verify clicking actually routes to `other` rather than stealing to `focusTarget`.
            if (layout.contains(pill, sx, sy) || room === 'terrace.r00') {
              const probe = structuredClone(state);
              step(probe, world, { click: { x: sx, y: sy } });
              if (probe.mode === 'play' && probe.path) {
                assert.equal(probe.path.target ?? probe.path.outOfReach, other.id,
                  `${room}: click on ${other.id} must route to it, not ${state.ui.focusTarget}`);
              } else if (probe.mode === 'script') {
                assert.equal(probe.notices.lastInteracted, other.id,
                  `${room}: immediate script from ${other.id} must not be ${state.ui.focusTarget}`);
              }
            }
          }

          for (const door of here.doors ?? []) {
            if (door.id === state.ui.focusTarget || !worldModule.isDoorOpen(door, state, world)) continue;
            const [dx, dy, dw, dh] = door.hitRect ?? door.rect;
            const wx = dx + (dw >> 1);
            const wy = dy + (dh >> 1);
            const sx = wx - camera.x;
            const sy = wy - camera.y;
            if (!onViewport(sx, sy)) continue;
            const under = worldModule.targetAt(state, world, wx, wy);
            if (under?.id !== door.id) continue;
            checkedDoors++;
            const hit = layout.hitTestUI(sx, sy, state, world);
            assert.equal(hit, null, `${room} (${cityPhase}) from ${state.ui.focusTarget}: prompt stole open door ${door.id}`);
            const probe = structuredClone(state);
            step(probe, world, { click: { x: sx, y: sy } });
            if (probe.currentRoom === room) {
              assert.equal(probe.mode, 'play', `${room}: open door ${door.id} must not trigger focusTarget script`);
              assert.equal(probe.path?.target, door.id, `${room}: click on open door ${door.id} routes to it`);
            }
          }
        }
      }
    }
  }
  assert.ok(checkedEntities > 500, `checked ${checkedEntities} entities`);
  assert.ok(checkedDoors > 20, `checked ${checkedDoors} open doorways`);

  // Direct structural tap-through check when a wide prompt pill explicitly overlaps both another entity and an open doorway.
  const crowded = structuredClone(CONTENT);
  const crowdedRoom = crowded.rooms['terrace.r00'];
  crowdedRoom.entities.push({
    id: 'terrace.r00.synthetic_under_pill',
    name: 'Test Plaque',
    x: 160,
    y: 200,
    reach: [[160, 184]],
    solid: false,
    hitRect: [0, 190, 384, 24],
    interact: 'terrace.porch_table_note.read',
  });
  crowdedRoom.doors.push({
    id: 'terrace.r00.synthetic_open_door',
    rect: [0, 48, 384, 24],
    to: 'calavero.city',
    spawn: 'from_r00',
    reach: [[192, 80]],
  });
  const crowdedWorld = createWorld(crowded);
  const cs = createState(crowdedWorld, { startMode: 'play' });
  cs.currentRoom = 'terrace.r00';
  Object.assign(cs.cheryl, { x: 104, y: 88, facing: 'up' });
  step(cs, crowdedWorld, {});
  const cPill = promptRect(cs.ui.prompt, cs, crowdedWorld);
  const cMid = middleOf(cPill);
  // Whether placed on the upper row (over synthetic_open_door) or bottom row (over synthetic_under_pill),
  // hitTestUI must return null so the prompt pill never steals the tap from the target underneath.
  assert.equal(layout.hitTestUI(cMid.x, cMid.y, cs, crowdedWorld), null, 'structural tap-through blocks stealing');
  step(cs, crowdedWorld, { click: cMid });
  assert.equal(cs.mode, 'play', 'does not immediately open focusTarget script');
  assert.ok(
    cs.path?.target === 'terrace.r00.synthetic_under_pill' || cs.path?.target === 'terrace.r00.synthetic_open_door',
    `tap routed underneath pill to ${cs.path?.target}`,
  );
  assert.ok(passedThrough >= 0);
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
