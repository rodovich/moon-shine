// Issues #57, #60, #63, #65 and #67: notices, forgiving taps, and things that must be told apart at a glance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { step } from '../src/engine/simulation.js';
import { STEP_BACK } from '../src/engine/stage-frame.js';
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
import { createInput, pointerDown, takeIntents } from '../src/engine/input.js';
import { getPortrait } from '../src/gfx/portraits.js';
import { createDriver } from './helpers/driver.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const { UI_LAYOUT, isPromptVisible, promptRect, toastRect, visibleToast } = layout;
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

  startScript(ctxOf(state), 'terrace.porch_table_note.read');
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

const gave = (id) => `Got: ${world.items[id].name}`;
const GLASS = 'terrace.cheryl_glass';

test('a pickup that is used up at once never says that she has it', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { input, startMode: 'play' });
    for (const flag of ['pulley_freed', 'got_margo_glass', 'coldbox_ducked', 'got_shears']) d.state.flags[T + flag] = true;
    d.state.inventory.push(SHEARS);
    const seen = [];
    const { tick } = d;
    d.tick = (intents) => {
      const events = tick(intents);
      const toast = visibleToast(d.state);
      if (toast) {
        assert.ok(d.state.inventory.includes(toast.item), `${toast.text}, and she has not`);
        if (toast.text !== seen.at(-1)) seen.push(toast.text);
      }
      return events;
    };
    // As fast as anybody could: off the wire, under the tap, into the box, and gone.
    for (const slug of ['laundry_pulley', 'terrace_tap', 'garden_coldbox']) {
      d.interact(`${T}r00.${slug}`);
      d.read();
    }
    assert.ok(d.state.flags[T + 'act0_complete'] && !d.state.inventory.includes(GLASS));
    assert.deepEqual([d.state.notices.toasts, visibleToast(d.state), d.state.notices.pulse], [[], null, {}]);
    d.idle(400);
    assert.deepEqual(seen, [gave(GLASS)], 'on the way to the tap, and never again');
  }
});

test('taking an item drops its toast wherever it is in the queue, and only its own', () => {
  const [A, B] = [SHEARS, 'terrace.margo_glass'];
  const content = structuredClone(CONTENT);
  Object.assign(content.scripts, { 'terrace.test.pair': [{ give: A }, { give: B }], 'terrace.test.a': [{ take: A }], 'terrace.test.b': [{ take: B }] });
  const own = createWorld(content);
  for (const [first, kept] of [['a', B], ['b', A]]) {
    const state = createState(own, { startMode: 'play' });
    const ctx = { state, world: own, events: [] };
    startScript(ctx, 'terrace.test.pair');
    startScript(ctx, `terrace.test.${first}`);
    assert.deepEqual(state.notices.toasts.map(({ item }) => item), [kept]);
    assert.ok(state.notices.pulse.bag, 'the satchel stays lit for the other');
    startScript(ctx, `terrace.test.${first === 'a' ? 'b' : 'a'}`);
    assert.deepEqual([state.notices.toasts, state.notices.pulse], [[], {}]);
  }
  // Even if it goes some other way than by `take`.
  const state = createState(own, { startMode: 'play' });
  startScript({ state, world: own, events: [] }, 'terrace.test.pair');
  state.inventory = [B];
  assert.equal(visibleToast(state).item, B);
  step(state, own, {});
  assert.deepEqual(state.notices.toasts.map(({ item }) => item), [B]);
});

test('a new pickup is announced at once, in place of an older one and ahead of anything else', () => {
  const state = play('terrace.r00', { x: 280, y: 104 });
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  readOn(state);
  run(state, 20);
  assert.equal(visibleToast(state).item, SHEARS);
  state.notices.toasts.push({ text: 'Map added to Notebook', left: 150 });
  startScript(ctxOf(state), 'terrace.porch_table_note.read');
  readOn(state);
  assert.equal(visibleToast(state).item, 'terrace.margo_glass');
  assert.deepEqual(state.notices.toasts.map(({ text }) => text), [gave('terrace.margo_glass'), 'Map added to Notebook']);
  // One she has had time to read does not come back after a conversation, and one she has not does.
  for (const [ticks, isBack] of [[20, true], [60, false]]) {
    const later = structuredClone(state);
    later.notices.toasts.length = 1;
    run(later, ticks);
    startScript(ctxOf(later), 'terrace.cottage_door.look');
    readOn(later);
    assert.equal(visibleToast(later) !== null, isBack, `${ticks} ticks`);
  }
});

test('the map is no longer news once the notebook has been opened', () => {
  const state = play('terrace.r00', { x: 280, y: 104 });
  startScript(ctxOf(state), 'terrace.pruning_shears.pickup');
  readOn(state);
  state.notices.toasts.push({ text: 'Map added to Notebook', left: 150 });
  step(state, world, { notebook: true });
  assert.deepEqual([state.mode, state.notices.toasts.map(({ item }) => item)], ['notebook', [SHEARS]]);
});

test('her glass is filled by going to the tap with it in the satchel, and the bird bath sends her there', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { input, startMode: 'play' });
    d.interact(T + 'r00.catch_basin');
    assert.match(d.read().join(' '), /private spa/);
    d.state.inventory.push(GLASS);
    d.interact(T + 'r00.catch_basin');
    assert.match(d.read().join(' '), /^Not out of that\..*tap by the east wall\.$/);
    assert.ok(!d.state.flags[T + 'cheryl_glass_full']);
    const prompts = new Set();
    const { tick } = d;
    d.tick = (intents) => { const events = tick(intents); prompts.add(d.state.ui.prompt); return events; };
    d.interact(T + 'r00.terrace_tap');
    assert.match(d.read().join(' '), /^Full to the brim\./);
    assert.ok(prompts.has('Use Terrace tap') && ![...prompts].some((text) => /fill/i.test(text)));
    assert.deepEqual([d.state.flags[T + 'cheryl_glass_full'], d.state.equippedItem], [true, null]);
    d.interact(T + 'r00.terrace_tap');
    assert.match(d.read().join(' '), /A working tap/);
  }
});

test("a tap on the pill for Margo's glass takes it, the moment it is on show, and never walks her off", () => {
  let taps = 0;
  for (const [grace, last] of [[0, null], [20, null], [20, T + 'r00.parapet_gull']]) {
    for (let x = 72; x <= 144; x += 8) for (let y = 68; y <= 112; y += 4) for (const facing of ['up', 'down', 'left', 'right']) {
      const state = play('terrace.r00', { x, y, facing });
      state.ui.inputMode = 'pointer';
      step(state, world, {});
      if (state.ui.prompt !== "Take Margo's glass") continue;
      Object.assign(state.notices, { tapGrace: grace, lastInteracted: last }); // as a script leaves it
      const r = promptRect(state.ui.prompt, state, world);
      for (const click of [{ x: r.x, y: r.y }, middleOf(r), { x: r.x + r.w - 1, y: r.y + r.h - 1 }]) {
        const tapped = structuredClone(state);
        step(tapped, world, { click });
        assert.deepEqual([tapped.mode, tapped.script?.stack[0].id, tapped.path], ['script', 'terrace.porch_table_note.read', null], `${x},${y} ${facing}`);
        taps++;
      }
    }
  }
  assert.ok(taps > 100, `${taps} taps`);
});

// --- #67: pointer and HUD --------------------------------------------------------------------

test('Issue #67: by pointer the prompt is gone after a dialog and the ground takes the tap, and by keys it is where it was', () => {
  const NOTE = 'terrace.r00.porch_table_note';
  const pill = promptRect("Read Margo's note");
  assert.equal(pill.w, measureText("Read Margo's note") + 25, 'no wider than its key and its words');
  const closed = (by) => {
    const state = play('terrace.r00', { x: 104, y: 88, facing: 'up' });
    step(state, world, {});
    assert.ok(isPromptVisible(state));
    step(state, world, by === 'pointer' ? { click: { x: 192, y: 201 } } : { interact: true });
    assert.equal(state.mode, 'script');
    finish(state, by);
    assert.deepEqual([state.mode, state.ui.focusTarget, state.ui.inputMode], ['play', NOTE, by]);
    return state;
  };
  for (const pause of [0, 10, 25, 180]) {
    const state = closed('pointer');
    run(state, pause);
    assert.equal(isPromptVisible(state), false);
    step(state, world, { click: { x: 192, y: 201 } });
    assert.equal(state.mode, 'play');
    assert.ok(state.path.points.at(-1)[1] > 88, 'she sets off south');
    run(state, 120);
    assert.deepEqual([state.mode, state.cheryl.y > 100], ['play', true]);
  }

  // By keys the prompt stays up. For a moment a tap there is meant for the ground, and then for the prompt.
  const early = closed('keyboard');
  run(early, 10);
  assert.ok(isPromptVisible(early));
  step(early, world, { click: { x: 192, y: 201 } });
  assert.equal(early.mode, 'play');
  assert.ok(early.path.points.at(-1)[1] > 88);
  const late = closed('keyboard');
  run(late, 25);
  assert.deepEqual(promptRect(late.ui.prompt, late, world), pill);
  step(late, world, { click: middleOf(pill) });
  assert.equal(late.mode, 'script', 'a deliberate tap on the prompt that is drawn works');

  // The key is never ambiguous, so it has no grace to wait out.
  const keyed = closed('keyboard');
  step(keyed, world, {});
  step(keyed, world, { interact: true });
  assert.equal(keyed.mode, 'script');
});

/** Read to the end of whatever is open, stepping back from any choice or close-up, by one hand alone. */
function finish(state, by = 'keyboard') {
  const { dialog } = UI_LAYOUT;
  for (let i = 0; state.mode === 'script' && i < 3000; i++) {
    const options = state.script.choice?.options;
    const cancel = options?.findIndex((option) => option.cancel) ?? -1;
    if (i % 2) step(state, world, {});
    else if (by === 'keyboard') step(state, world, state.script.stage || cancel >= 0 ? { cancel: true } : { interact: true });
    else step(state, world, { click: middleOf(state.script.stage ? STEP_BACK : cancel >= 0 ? layout.choiceRects(state)[cancel] : dialog.box) });
  }
  assert.equal(state.mode, 'play');
}

const flagged = (...names) => ({ flags: Object.fromEntries(names.map((name) => [name, true])) });
const LOCKS = ['optical', 'acoustic', 'hydraulic'].map((name) => `selenostat.act3_${name}_locked`);
const CHANGED = ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen'];
const U02 = { cityPhase: 'changed', inventory: ['calavero.tuning_spanner'], ...flagged(...CHANGED) };
const COLDBOX = flagged('terrace.pulley_freed', 'terrace.coldbox_ducked');
/** Where Cheryl stands to deal with something. The last few have a wall or a stairwell south of them. */
const DEALT_WITH = [
  ['No. 4 cold-box', 'terrace.r00', 'terrace.r00.garden_coldbox', { x: 344, y: 232, facing: 'up' }, COLDBOX],
  ["Barber's window", CITY, 'calavero.barber', { x: 328, y: 664, facing: 'up' }, flagged('calavero.arrival_seen')],
  ...['low', 'mid', 'high'].map((slug) => [`U02 ${slug} baffle`, 'selenostat.u02', `selenostat.u02.baffle_${slug}`, null, U02]),
  ['U07 Vernier Console', 'selenostat.u07', 'selenostat.u07.vernier_console', { x: 280, y: 296, facing: 'up' }, { cityPhase: 'changed', ...flagged(...CHANGED, ...LOCKS) }],
];
const HARBOR_BELL = ['Harbor Bell', 'calavero.belfry', 'calavero.belfry.harbor_bell_frame', { x: 184, y: 72, facing: 'up' }, { cityPhase: 'changed', ...flagged(...CHANGED) }];
const IRIS_DOOR = ['U03 Iris Door', 'selenostat.u03', 'selenostat.u03.iris_door', { x: 264, y: 376, facing: 'down' }, { cityPhase: 'changed', ...flagged(...CHANGED) }];
const EVERYWHERE = [...DEALT_WITH, HARBOR_BELL, IRIS_DOOR,
  ['U04 printer', 'selenostat.u04', 'selenostat.u04.diagnostic_printer', null, {}],
  ['U05 Intake Gear', 'selenostat.u05', 'selenostat.u05.intake_gear', null, { cityPhase: 'changed', ...flagged(...CHANGED) }],
  ['Wall of clocks', CITY, 'calavero.city.clock_wall', null, flagged('calavero.arrival_seen')],
];

/** Tap the middle of a thing and wait for it to answer. */
function tapThing(state, id) {
  const [x, y, w, h] = worldModule.getHitRect(findEntity(state, world, id), world);
  tapAt(state, x + w / 2, y + h / 2);
  for (let i = 0; i < 120 && state.mode === 'play'; i++) step(state, world, {});
  assert.equal(state.mode, 'script', `${id} answers`);
}

/** Cheryl newly arrived in front of something. */
function arrivedAt([, room, id, at, patch], by) {
  const state = play(room, {}, structuredClone(patch));
  state.ui.inputMode = by;
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map((trigger) => trigger.id);
  const [x, y] = at ? [at.x, at.y] : findEntity(state, world, id).reach[0];
  Object.assign(state.cheryl, { x, y, facing: at?.facing ?? 'up' });
  step(state, world, {});
  assert.equal(state.ui.focusTarget, id);
  return state;
}

/** Cheryl in front of something she has just finished with, `pause` ticks ago. */
function dealtWith(spot, pause, by = 'pointer') {
  const [, , id] = spot;
  const state = arrivedAt(spot, by);
  if (by === 'pointer') tapThing(state, id);
  else step(state, world, { interact: true });
  assert.equal(state.mode, 'script', id);
  finish(state, by);
  assert.equal(isPromptVisible(state), by === 'keyboard', `${id}: at once`);
  run(state, pause);
  assert.deepEqual([state.mode, state.ui.focusTarget, state.notices.lastInteracted], ['play', id, id]);
  return state;
}

test('by keyboard the prompt is at the bottom, in the middle, before and after dealing with anything, and after the satchel', () => {
  for (const spot of EVERYWHERE) {
    const check = (state) => {
      assert.ok(isPromptVisible(state), spot[0]);
      const pill = promptRect(state.ui.prompt, state, world);
      assert.deepEqual(pill, promptRect(state.ui.prompt), spot[0]);
      assert.equal(pill.y, 192);
      assert.ok(Math.abs(pill.x + pill.w / 2 - VIEW_W / 2) <= 1, spot[0]);
    };
    check(arrivedAt(spot, 'keyboard'));
    const state = dealtWith(spot, 0, 'keyboard');
    check(state);
    run(state, 90);
    check(state);
    step(state, world, { inventory: true });
    step(state, world, {});
    step(state, world, { inventory: true });
    assert.equal(state.mode, 'play');
    check(state);
  }
});

test('by pointer the prompt goes at once when a thing is dealt with, and comes back with a step or a change of hands', () => {
  const draw = (state) => {
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, state, world, { ...createViewState(), room: state.currentRoom, bannerTick: -999 });
    return Buffer.from(s.canvas.data);
  };
  for (const spot of EVERYWHERE) {
    const [name, , id] = spot;
    const fresh = arrivedAt(spot, 'pointer');
    assert.ok(isPromptVisible(fresh), name);
    const place = promptRect(fresh.ui.prompt, fresh, world);
    assert.ok([192, 50].includes(place.y), name);

    const state = dealtWith(spot, 0);
    assert.ok(state.ui.prompt, 'it still knows what it would say');
    for (const y of [59, 201]) {
      for (let x = 4; x < VIEW_W; x += 8) assert.notEqual(layout.hitTestUI(x, y, state, world)?.area, 'prompt', `${name}: ${x},${y}`);
    }
    assert.ok(draw(state).equals(draw({ ...state, ui: { ...state.ui, prompt: null } })), `${name}: nothing is drawn`);

    // The thing itself still answers, and the prompt goes again.
    const again = structuredClone(state);
    tapThing(again, id);
    finish(again, 'pointer');
    assert.equal(isPromptVisible(again), false, name);

    // One pixel is a step.
    const stepped = structuredClone(state);
    stepped.path = { points: [[stepped.cheryl.x + (stepped.cheryl.x % 16 === 8 ? 1 : -1), stepped.cheryl.y]], target: null, outOfReach: null, facing: null, goal: [0, 0], fails: 0, waits: 0 };
    step(stepped, world, {});
    assert.equal(stepped.notices.lastInteracted, null, `${name}: a step`);

    // Something in hand, chosen by taps, and put away again.
    state.inventory.push(SHEARS);
    step(state, world, { click: middleOf(UI_LAYOUT.hud.bag) });
    assert.equal(state.mode, 'inventory');
    step(state, world, { click: middleOf(layout.inventorySlotRect(state.inventory.length - 1)) });
    assert.deepEqual([state.mode, state.equippedItem], ['play', SHEARS]);
    assert.ok(isPromptVisible(state), `${name}: with the shears`);
    assert.match(state.ui.prompt, /^Use Rust-Spotted Pruning Shears on /);
    state.notices.lastInteracted = id;
    step(state, world, {});
    assert.equal(isPromptVisible(state), false);
    step(state, world, { click: middleOf(UI_LAYOUT.hud.equipped) });
    assert.equal(state.equippedItem, null);
    assert.ok(isPromptVisible(state), `${name}: with empty hands`);
  }
});

for (const pause of [0, 90, 180]) {
  test(`Issue #67: ${pause / 60} s after a dialog closes, the first tap south walks south`, () => {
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
      // Back at it, the prompt is fresh.
      tapThing(state, id);
      finish(state, 'pointer');
      assert.equal(isPromptVisible(state), false);
    }
  });

  test(`Issue #67: the Belfry stairs answer the first tap ${pause / 60} s after the Harbor Bell, or before it`, () => {
    for (const by of ['keyboard', 'pointer']) {
      for (const examines of [true, false]) {
        const state = examines ? dealtWith(HARBOR_BELL, pause, by) : arrivedAt(HARBOR_BELL, by);
        if (!examines) run(state, pause);
        const camera = cameraFor(state, world);
        // The middle of the stairs, which is just where the prompt is for anybody at the keys.
        const click = { x: 128 - camera.x, y: 199 - camera.y };
        assert.ok(layout.contains(promptRect(state.ui.prompt), click.x, click.y));
        assert.equal(layout.contains(promptRect(state.ui.prompt, state, world), click.x, click.y), by === 'keyboard');
        step(state, world, { click });
        if (by === 'keyboard' && !(examines && pause === 0)) {
          // To tap what is plainly a button is to press it. Only just after a dialog is the tap for the stairs.
          assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', HARBOR_BELL[2]]);
          continue;
        }
        assert.equal(state.path?.target, 'calavero.belfry.stair_down');
        for (let i = 0; i < 400 && state.currentRoom !== CITY; i++) step(state, world, {});
        assert.equal(state.currentRoom, CITY);
      }
    }
  });
}

test('a tap north from the Iris Door is never taken by the prompt, before she has looked at the door or after', () => {
  for (const state of [arrivedAt(IRIS_DOOR, 'pointer'), dealtWith(IRIS_DOOR, 0), dealtWith(IRIS_DOOR, 90)]) {
    const camera = cameraFor(state, world);
    const { y } = state.cheryl;
    for (const x of [100, 192, 250]) {
      for (const up of [59, 100, y - camera.y - 40]) {
        const walked = structuredClone(state);
        assert.equal(layout.hitTestUI(x, up, walked, world), null, `${x},${up}`);
        step(walked, world, { click: { x, y: up } });
        assert.equal(walked.mode, 'play');
        run(walked, 30);
        assert.ok(walked.cheryl.y < y, `north from ${x},${up}`);
      }
    }
  }
});

test('Issues #35 and #36: newly at the cold-box by pointer, the prompt is on the bottom row and can be tapped', () => {
  const state = arrivedAt(DEALT_WITH[0], 'pointer');
  const pill = promptRect(state.ui.prompt, state, world);
  assert.ok(isPromptVisible(state) && pill.y === 192 && pill.x >= 0 && pill.x + pill.w <= VIEW_W);
  assert.equal(layout.hitTestUI(...Object.values(middleOf(pill)), state, world).area, 'prompt');
  step(state, world, { click: middleOf(pill) });
  assert.deepEqual([state.mode, state.notices.lastInteracted], ['script', 'terrace.r00.garden_coldbox']);
});

test('Issue #67: what she dealt with is remembered only until she moves, is moved, or turns to something else', () => {
  const spot = DEALT_WITH[1];
  const walked = dealtWith(spot, 90, 'keyboard');
  step(walked, world, { move: { x: 0, y: 1 } });
  step(walked, world, { move: { x: 0, y: -1 } });
  run(walked, 2);
  assert.deepEqual([walked.ui.focusTarget, walked.notices.lastInteracted], [spot[2], null]);

  const turned = dealtWith(spot, 90);
  turned.cheryl.facing = 'down';
  run(turned, 1);
  assert.equal(turned.notices.lastInteracted, null);

  // A script that walks her a little way counts, though it ends with the same thing before her.
  const content = { ...CONTENT, scripts: { ...CONTENT.scripts, 'calavero.test.shuffle': [{ walk: 'cheryl', to: [330, 664], dir: 'up' }] } };
  const shuffling = createWorld(content);
  const moved = dealtWith(spot, 90);
  startScript({ state: moved, world: shuffling, events: [] }, 'calavero.test.shuffle');
  for (let i = 0; i < 60 && moved.mode === 'script'; i++) step(moved, shuffling, {});
  run(moved, 1);
  assert.deepEqual([moved.cheryl.x, moved.ui.focusTarget, isPromptVisible(moved)], [330, spot[2], true]);

  // A look in the satchel is neither.
  const looked = dealtWith(spot, 90);
  step(looked, world, { inventory: true });
  run(looked, 30);
  step(looked, world, { inventory: true });
  run(looked, 2);
  assert.equal(looked.notices.lastInteracted, spot[2]);
  assert.equal(deserialize(serialize(looked), world).notices.lastInteracted, null);
});

test('Issue #67: wherever she stands, the prompt keeps to its two rows, and by pointer hides the fewest doorways and things that it can', () => {
  const { hud, prompt } = UI_LAYOUT;
  const names = [...Object.values(world.rooms).map(({ id, name }) => `${id.split('.')[1].toUpperCase()} ${name}`),
    ...world.rooms[CITY].districts.map(({ name }) => name)];
  const banners = names.map((name) => ({ x: 6, y: 5, w: measureText(name) + 34, h: 20 }));
  const toasts = [...Object.values(world.items).map(({ name }) => toastRect(`Got: ${name}`)), toastRect('Map added to Notebook')];
  const seen = { middle: 0, left: 0, right: 0, bottom: 0, top: 0 };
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
          const where = `${state.ui.prompt} at ${x},${y} in ${room}, ${cityPhase}`;
          assert.deepEqual(promptRect(state.ui.prompt, state, world), promptRect(state.ui.prompt), where);
          state.ui.inputMode = 'pointer';
          const pill = promptRect(state.ui.prompt, state, world);
          const middle = (VIEW_W - pill.w) >> 1;
          const places = { middle, left: 8, right: VIEW_W - 8 - pill.w };
          const [place] = Object.entries(places).find(([, at]) => at === pill.x) ?? ['between'];
          if (place !== 'between') seen[place]++;
          assert.ok([prompt.y, prompt.upperY].includes(pill.y), where);
          seen[pill.y === prompt.y ? 'bottom' : 'top']++;
          for (const other of [...Object.values(hud), ...banners, ...toasts]) assert.ok(!overlaps(pill, other), where);
          assert.ok(pill.x >= 0 && pill.x + pill.w <= VIEW_W, where);
          const camera = cameraFor(state, world);
          const onScreen = ([left, top, w, h]) => ({ x: left - camera.x, y: top - camera.y, w, h });
          const doors = (here.doors ?? []).filter((door) => worldModule.isDoorOpen(door, state, world))
            .map((door) => [door.rect, door.hitRect ?? door.rect].map(onScreen));
          const others = worldModule.getVisibleEntities(here, state, world)
            .filter((other) => worldModule.isInteractive(other) && other.id !== state.ui.focusTarget)
            .map((other) => onScreen(worldModule.getHitRect(other, world)));
          const hidden = (left, top = pill.y) => {
            const r = { ...pill, x: left, y: top };
            return doors.filter((rects) => rects.some((d) => overlaps(r, d))).length * 100 + others.filter((other) => overlaps(r, other)).length;
          };
          for (const top of [prompt.y, prompt.upperY]) {
            for (const left of Object.values(places)) assert.ok(hidden(pill.x) <= hidden(left, top), `${where}: ${place}`);
          }
          const hit = layout.hitTestUI(...Object.values(middleOf(pill)), state, world);
          assert.deepEqual(hit, { area: 'prompt', rect: pill }, where);
        }
      }
    }
  }
  assert.ok(seen.middle > 10 && seen.left > 50 && seen.right > 5 && seen.bottom > seen.top && seen.top > 5, JSON.stringify(seen));
});

// --- #69: prompt avoids interactive targets and never steals taps from them -------------------

test('Issue #69: using the shears on the Fig tree or on the vine cuts the vine, and new hands bring a new prompt', () => {
  const FIG = 'terrace.r00.fig_planter';
  const d = createDriver(world, { input: 'pointer', seed: 3 });
  d.start();
  d.read();
  const { state } = d;

  // Without the shears it is a tree, and the prompt goes for as long as she stands there.
  d.interact(FIG);
  d.read();
  assert.deepEqual([state.mode, state.ui.focusTarget, state.notices.lastInteracted], ['play', FIG, FIG]);
  assert.equal(isPromptVisible(state), false, 'at once');
  run(state, 90);
  assert.equal(isPromptVisible(state), false);

  // Tapping straight south below Cheryl walks south.
  const camera = cameraFor(state, world);
  const southWalk = structuredClone(state);
  step(southWalk, world, { click: { x: state.cheryl.x - camera.x, y: state.cheryl.y - camera.y + 48 } });
  assert.equal(southWalk.mode, 'play');
  assert.ok(southWalk.path && southWalk.path.points.at(-1)[1] > southWalk.cheryl.y, 'tapping straight south walks south');

  d.interact('terrace.r00.pruning_shears');
  d.read();
  // Taking the shears up brings a prompt of its own, and so does putting them away.
  const hands = structuredClone(state);
  step(hands, world, { click: middleOf(UI_LAYOUT.hud.bag) });
  step(hands, world, { click: middleOf(layout.inventorySlotRect(hands.inventory.indexOf(SHEARS))) });
  assert.deepEqual([hands.equippedItem, isPromptVisible(hands), hands.ui.prompt], [SHEARS, true, 'Use Rust-Spotted Pruning Shears on Fig tree']);
  const view = cameraFor(state, world);
  const away = structuredClone(hands);
  step(away, world, { click: middleOf(UI_LAYOUT.hud.equipped) });
  assert.deepEqual([isPromptVisible(away), away.ui.prompt], [true, 'Snip Fig tree']);

  // No pixel of the vine is under anything. Tapping the tree, or the vine, with the shears or with empty hands: snip.
  const VINE = 'terrace.r00.trellis_vine';
  const [vx, vy, vw, vh] = worldModule.getHitRect(findEntity(state, world, VINE), world);
  for (let y = vy; y < vy + vh; y += 2) {
    for (let x = vx; x < vx + vw; x += 2) assert.equal(layout.hitTestUI(x - view.x, y - view.y, state, world), null, `${x},${y}`);
  }
  for (const [from, id, equipped] of [[hands, FIG, null], [hands, VINE, null], [state, FIG, null], [state, VINE, null]]) {
    const snipped = structuredClone(from);
    tapThing(snipped, id);
    readOn(snipped);
    assert.deepEqual([snipped.flags['terrace.pulley_freed'], snipped.equippedItem], [true, equipped], id);
    assert.ok(snipped.inventory.includes(SHEARS), 'and the shears are hers to keep');
  }
});

test('Issue #69: across every room, by pointer the center of any other interactive entity or open doorway is never under the prompt pill', () => {
  const hudRects = (state) => Object.entries(UI_LAYOUT.hud)
    .filter(([id]) => id !== 'equipped' || state.equippedItem !== null)
    .map(([, r]) => r);
  let checkedEntities = 0;
  let checkedDoors = 0;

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
        for (const [done, equip, by] of [[false, null, 'pointer'], [true, SHEARS, 'pointer'], [false, SHEARS, 'pointer'], [true, null, 'pointer']]) {
          const state = {
            ...structuredClone(base),
            equippedItem: equip,
            cheryl: { ...base.cheryl, x, y, facing: y > thing.y ? 'up' : 'down' },
          };
          if (equip) state.inventory.push(equip);
          state.ui.inputMode = by;
          step(state, world, {});
          if (state.mode !== 'play' || !state.ui.prompt) continue;
          if (done) state.notices.lastInteracted = state.ui.focusTarget;

          const camera = cameraFor(state, world);
          const pill = isPromptVisible(state) ? promptRect(state.ui.prompt, state, world) : { x: 0, y: 0, w: 0, h: 0 };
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
            assert.ok(!layout.contains(pill, sx, sy));
            // Verify clicking actually routes to `other` rather than stealing to `focusTarget`.
            if (room === 'terrace.r00') {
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

  // Where there is nowhere clear to go, a prompt that lies over something else is still a button.
  const crowded = structuredClone(CONTENT);
  const crowdedRoom = crowded.rooms['terrace.r00'];
  crowdedRoom.entities.push({
    id: 'terrace.r00.synthetic_under_pill',
    name: 'Test Plaque',
    x: 160,
    y: 200,
    reach: [[160, 184]],
    solid: false,
    hitRect: [0, 72, 384, 160],
    interact: 'terrace.porch_table_note.read',
  });
  crowdedRoom.doors.push({
    id: 'terrace.r00.synthetic_open_door',
    rect: [0, 48, 384, 24], // no longer anywhere near the prompt, but a doorway all the same
    to: 'calavero.city',
    spawn: 'from_r00',
    reach: [[192, 80]],
  });
  const crowdedWorld = createWorld(crowded);
  for (const by of ['keyboard', 'pointer']) {
    const cs = createState(crowdedWorld, { startMode: 'play' });
    cs.currentRoom = 'terrace.r00';
    cs.ui.inputMode = by;
    Object.assign(cs.cheryl, { x: 104, y: 88, facing: 'up' });
    step(cs, crowdedWorld, {});
    assert.ok(isPromptVisible(cs));
    const cMid = middleOf(promptRect(cs.ui.prompt, cs, crowdedWorld));
    const under = worldModule.targetAt(cs, crowdedWorld, cMid.x + cameraFor(cs, crowdedWorld).x, cMid.y + cameraFor(cs, crowdedWorld).y);
    assert.ok(under && under.id !== cs.ui.focusTarget, 'something else is under it');
    assert.equal(layout.hitTestUI(cMid.x, cMid.y, cs, crowdedWorld).area, 'prompt');
    step(cs, crowdedWorld, { click: cMid });
    assert.deepEqual([cs.mode, cs.notices.lastInteracted], ['script', 'terrace.r00.porch_table_note']);
  }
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
    const usual = promptRect(state.ui.prompt);
    assert.deepEqual(promptRect(state.ui.prompt, state, world), usual, 'by keyboard it stays');
    state.ui.inputMode = 'pointer';
    const pill = promptRect(state.ui.prompt, state, world);
    const camera = cameraFor(state, world);
    const [left, top, w, h] = worldModule.getHitRect(thing, world);
    const box0 = { x: left - camera.x, y: top - camera.y, w, h };
    assert.ok(overlaps(usual, box0) && !overlaps(pill, box0), `${other}: clear of it, at ${pill.x},${pill.y}`);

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
    assert.ok(own.colors.has('118,72,168') && !colors.has('118,72,168'), name);
  }
  // His red bandana is the one in his portrait.
  const portrait = getPortrait('tile_polisher').getContext('2d').getImageData(0, 0, 48, 24).data;
  const inPortrait = new Set(Array.from({ length: portrait.length / 4 }, (_, i) => portrait.slice(i * 4, i * 4 + 3).join()));
  for (const color of ['217,65,48', '246,160,138']) assert.ok(own.colors.has(color) && inPortrait.has(color), color);
  assert.ok(!own.colors.has('255,201,60'), 'and no yellow cap');
  assert.equal(new Set([0, 1, 2, 3].map((f) => look('npc_tile_polisher_up', f).picture)).size, 4, 'always at work');
  const state = play(CITY, { x: 1208, y: 650 });
  assert.match(propsFor(findEntity(state, world, 'calavero.tile_polisher'), state)[0].name, /^npc_tile_polisher_/);
});

test('Issue #63: no chord sign gives the answer away while the harbor drains', () => {
  const state = play(CITY, { x: 680, y: 440 }, { cityPhase: 'changed' });
  const signs = () => ['rain_culvert', 'whispering_cistern'].flatMap((slug) => propsFor(findEntity(state, world, `${CITY}.${slug}`), state))
    .filter(({ sign }) => sign);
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
  test(`Act 0: shears on the pulley point at the vine, and on the fig cut it, by ${input}`, () => {
    const at = (slug) => `${T}r00.${slug}`;
    const withShears = () => {
      const d = createDriver(world, { input, seed: 3 });
      d.start();
      d.read();
      d.interact(at('pruning_shears'));
      d.read();
      return d;
    };
    const d = withShears();
    d.use(SHEARS, at('laundry_pulley'));
    assert.match(d.read().join(' '), /vine.*left wheel.*trellis/);
    assert.equal(d.state.equippedItem, SHEARS, 'still in hand for the vine');
    d.interact(at('cottage_door'));
    assert.doesNotMatch(d.read().join(' '), /vine/, 'elsewhere it is an ordinary refusal');
    d.use(SHEARS, at('fig_planter'));
    assert.match(d.read().join(' '), /There\. The wire has a little give now/);
    assert.equal(d.state.flags['terrace.pulley_freed'], true);
    for (const slug of ['laundry_pulley', 'fig_planter']) {
      d.use(SHEARS, at(slug));
      assert.doesNotMatch(d.read().join(' '), /left wheel|little give/, 'nor once it is cut');
    }

    const other = withShears();
    other.interact(at('trellis_vine')); // empty-handed, with the shears in the satchel
    assert.match(other.read().join(' '), /There\. The wire has a little give now/);
    assert.equal(other.state.flags['terrace.pulley_freed'], true);
  });
}

// --- The last playtests: doorways by touch ------------------------------------------------------

const PASSABLE = [
  'calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen', 'selenostat.bottle_seen', 'calavero.p1_bakery_open',
  'terrace.terrace_gate_open', 'terrace.act0_complete', 'selenostat.u03_door_open', 'selenostat.core_iris_open', 'calavero.u02_bulkhead_open',
];
const passable = (cityPhase) => ({ cityPhase, flags: Object.fromEntries(PASSABLE.map((flag) => [flag, true])) });
const doorOf = (state, id) => currentRoom(state, world).doors.find((door) => door.id === id);

for (const [name, room, id, phase] of [
  ['the Bakery Cellar hatch', CITY, CITY + '.p1_cellar', 'normal'],
  ['the No. 4 Terrace stairs', CITY, CITY + '.terrace_door', 'normal'],
  ['the Control Shaft door of U05', 'selenostat.u05', 'selenostat.u05.north_door', 'changed'],
  ['the Selenostat Core door of U03', 'selenostat.u03', 'selenostat.u03.south_door', 'changed'],
]) {
  test(`by touch, the prompt for ${name} goes through it from out at the side of the screen`, () => {
    const base = play(room, {}, passable(phase));
    base.insideTriggers = (currentRoom(base, world).triggers ?? []).map((trigger) => trigger.id);
    base.ui.inputMode = 'pointer';
    const door = doorOf(base, id);
    const isAbove = door.rect[1] < 200;
    // Every pixel column in front of the door, and a tap at both ends and in the middle of the pill.
    let taps = 0;
    let shifted = 0;
    for (let x = door.rect[0] + 6; x <= door.rect[0] + door.rect[2] - 6; x += 4) {
      const state = structuredClone(base);
      Object.assign(state.cheryl, { x, y: isAbove ? door.rect[1] + door.rect[3] + 8 : door.rect[1] - 8, facing: isAbove ? 'up' : 'down' });
      step(state, world, {});
      assert.equal(state.ui.focusTarget, id);
      const pill = promptRect(state.ui.prompt, state, world);
      if (pill.x === 8 || pill.x + pill.w === VIEW_W - 8) shifted++;
      for (const tx of [pill.x + 4, pill.x + (pill.w >> 1), pill.x + pill.w - 5]) {
        const click = { x: tx, y: pill.y + (pill.h >> 1) };
        const tapped = structuredClone(state);
        step(tapped, world, { click });
        assert.equal(tapped.currentRoom, door.to, `from ${x}, tapped at ${tx}`);
        taps++;
      }
    }
    assert.ok(taps >= 6 && shifted > 0, `${taps} taps, ${shifted} places with the pill at one side`);
  });
}

/** Tap a room position once, or twice `gap` ticks apart, through the real input. Returns the state once she has stopped. */
function tapTwice(state, [wx, wy], gap = null) {
  const input = createInput();
  const camera = cameraFor(state, world);
  const [x, y] = [Math.round(wx - camera.x), Math.round(wy - camera.y)];
  const room = state.currentRoom;
  let jogged = false;
  for (let t = 0; t < 600; t++) {
    if (t === 0) pointerDown(input, x, y, 0);
    if (t === gap) pointerDown(input, x, y, (gap * 1000) / 60);
    step(state, world, takeIntents(input));
    jogged ||= Boolean(state.path?.run);
    if (t > 40 && (state.currentRoom !== room || !state.path || state.mode !== 'play')) break;
  }
  return { state, jogged };
}

test('a double tap on a doorway or a hatch jogs her to it and through it, though the view scrolls between the taps', () => {
  let doubles = 0;
  for (const [room, id, phase, froms] of [
    [CITY, CITY + '.p1_cellar', 'normal', [[0, 80], [40, 30], [-40, 30]]],
    [CITY, CITY + '.terrace_door', 'normal', [[0, 80], [40, 30], [-40, 30]]],
    [CITY, CITY + '.p4_door', 'changed', [[-120, 0], [-40, 30], [0, 80]]],
    [CITY, CITY + '.p6_door', 'changed', [[0, 80], [40, 30], [-40, 30]]],
    ['selenostat.u01', 'selenostat.u01.p1_ladder', 'normal', [[0, 80]]],
    ['selenostat.u03', 'selenostat.u03.p4_door', 'changed', [[0, 80], [-40, 30]]],
    ['selenostat.u04', 'selenostat.u04.u05_door', 'changed', [[0, -80], [90, -60]]],
  ]) {
    const base = play(room, {}, passable(phase));
    base.insideTriggers = (currentRoom(base, world).triggers ?? []).map((trigger) => trigger.id);
    base.ui.inputMode = 'pointer';
    const door = doorOf(base, id);
    const middle = worldModule.rectCenter(door.hitRect ?? door.rect);
    const grid = worldModule.buildCollisionGrid(currentRoom(base, world), base, world);
    for (const [dx, dy] of froms) {
      const at = { x: middle[0] + dx, y: middle[1] + dy };
      if (!worldModule.isBodyFree(grid, at.x, at.y)) continue;
      const state = structuredClone(base);
      Object.assign(state.cheryl, at);
      const single = tapTwice(structuredClone(state), middle).state;
      assert.equal(single.currentRoom, door.to, `${id} by a single tap from ${dx},${dy}`);
      for (const gap of [6, 12, 20]) {
        const { state: double, jogged } = tapTwice(structuredClone(state), middle, gap);
        assert.equal(double.currentRoom, door.to, `${id} from ${dx},${dy}, ${gap} ticks apart`);
        assert.deepEqual([double.cheryl.x, double.cheryl.y], [single.cheryl.x, single.cheryl.y], 'and she is left just where a single tap leaves her');
        assert.ok(jogged || gap === 20, 'at a jog');
        doubles++;
      }
    }
  }
  assert.ok(doubles >= 30, `${doubles} double taps`);
});

test('a double tap on somebody jogs her over and starts the talk, and one on open ground still jogs there', () => {
  const state = play(CITY, { x: 700, y: 552 }, passable('normal'));
  state.ui.inputMode = 'pointer';
  const { state: talking, jogged } = tapTwice(state, [600, 545], 12);
  assert.deepEqual([talking.mode, talking.notices.lastInteracted, jogged], ['script', 'calavero.postman', true]);
  const walking = tapTwice(play(CITY, { x: 700, y: 456 }, passable('normal')), [760, 456], 12);
  assert.ok(walking.jogged && walking.state.cheryl.x > 750);
});
