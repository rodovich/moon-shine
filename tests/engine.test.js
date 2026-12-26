import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FACINGS, createState, deserialize, random, serialize } from '../src/engine/state.js';
import {
  buildCollisionGrid, cameraFor, createWorld, evaluateCondition, getItem, getRoom, getVisibleEntities, isBodyFree,
  isDoorOpen, isSolidCell, musicFor, targetAt,
} from '../src/engine/world.js';
import { CONTENT } from '../src/data/index.js';
import { findPath } from '../src/engine/pathfinding.js';
import { ambientAt, step } from '../src/engine/simulation.js';
import { changeRoom, startScript } from '../src/engine/script.js';
import {
  createInput, keyDown, keyUp, pointerDown, pointerMove, releaseKeys, takeIntents,
} from '../src/engine/input.js';
import {
  END_CARD, UI_LAYOUT, choiceRects, hitTestUI, inventorySlotRect, maxNoteScroll, noteText, notebookLines, promptRect, titleButtons, wrapText,
} from '../src/engine/ui-layout.js';
import { measureText } from '../src/gfx/font.js';
import { attachInput, toVirtual } from '../src/browser/input-dom.js';
import { SAVE_KEY, createStorage } from '../src/browser/storage.js';
import { createDriver } from './helpers/driver.js';
import { testContent } from './helpers/fixture.js';

const makeWorld = (change = () => {}) => {
  const content = testContent();
  change(content);
  return createWorld(content);
};
const playState = (world, opts) => createState(world, { startMode: 'play', ...opts });
const run = (state, world, intents, ticks) => {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...step(state, world, intents));
  return events;
};
const move = (x, y) => ({ move: { x, y } });
const center = (r) => ({ click: { x: r.x + r.w / 2, y: r.y + r.h / 2 } });
/** Place Cheryl directly. Unit tests of one mechanism only; playthroughs use the driver. */
const place = (state, x, y, facing = 'down') => Object.assign(state.cheryl, { x, y, facing });

test('visible room, phase and NPC templates reject writes and preserve world coordinates', () => {
  const world = makeWorld((content) => {
    const yard = content.rooms['lab.yard'];
    yard.variants.changed.entities = [{ ...yard.entities[0], x: 96 }];
  });
  const yard = world.rooms['lab.yard'];
  for (const [roomId, phase, template] of [
    ['lab.yard', 'normal', yard.entities[0]],
    ['lab.yard', 'changed', yard.variants.changed.entities[0]],
    ['lab.hall', 'normal', world.npcs['lab.pat']],
  ]) {
    const state = playState(world, { room: roomId });
    state.cityPhase = phase;
    const room = getRoom(world, roomId, phase);
    const lookup = () => getVisibleEntities(room, state, world).find(({ id }) => id === template.id);
    const entity = lookup();
    const originalX = template.x;
    assert.equal(entity, template);
    assert.throws(() => { entity.x = originalX + 16; }, TypeError);
    assert.equal(template.x, originalX);
    assert.equal(lookup().x, originalX);
  }
});

test('music zones use first match, resolve phase changes, and reset across rooms', () => {
  const world = makeWorld((content) => {
    const yard = content.rooms['lab.yard'];
    yard.musicZones = [
      { id: 'start', rect: [0, 140, 100, 50], music: 'music.zone' },
      { id: 'overlap', rect: [0, 140, 100, 50], music: 'music.overlap' },
    ];
    yard.variants.changed.musicZones = [];
    content.rooms['lab.hall'].musicZones = [{ id: 'start', rect: [0, 0, 32, 32], music: 'music.other' }];
    content.scripts['lab.change'] = [{ phase: 'changed' }];
  });
  const state = playState(world);
  const events = [];
  const ctx = { state, world, events };
  const tracks = () => events.filter(({ type }) => type === 'music').map(({ id }) => id);

  assert.equal(state.musicZone, 'start');
  assert.equal(musicFor(state, world), 'music.zone');
  changeRoom(ctx, 'lab.hall', 'south');
  assert.equal(state.musicZone, null);
  changeRoom(ctx, 'lab.yard', 'start');
  startScript(ctx, 'lab.change');
  events.push(...step(state, world, {}));
  assert.equal(state.musicZone, null);
  assert.deepEqual(tracks(), ['music.hall', 'music.zone', 'music.uneasy']);
});

// --- State ---------------------------------------------------------------------

test('a new state is plain JSON and starts on the title', () => {
  const world = makeWorld();
  const state = createState(world, { seed: 5 });
  assert.equal(state.mode, 'title');
  assert.deepEqual(state.screen, { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 });
  assert.deepEqual(state.notebook, [{ id: 'lab.note.drink', done: false }]);
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  assert.deepEqual(deserialize(serialize(state), world), state);
  assert.throws(() => createState(world, { room: 'lab.missing' }), /Unknown start room/);
});

test('deserialize returns null for anything unusable', () => {
  const world = makeWorld();
  const good = playState(world);
  const broken = (patch) => JSON.stringify({ ...good, ...patch });
  const bad = [
    null, undefined, 7, '', 'nonsense', 'null', '[]', '{}', '{"version":1}',
    broken({ version: 99 }), broken({ version: 0 }), broken({ mode: 'fly' }), broken({ cheryl: { x: null, y: 1 } }),
    broken({ cheryl: 'gone' }), broken({ inventory: [3] }), broken({ inventory: 'x' }), broken({ flags: [] }),
    broken({ equippedItem: 'lab.key' }), broken({ mode: 'script' }), broken({ notebook: [null] }), broken({ rng: 'x' }),
    broken({ path: 4 }), broken({ tweens: null }), broken({ cityPhase: 'odd' }),
    broken({ mode: 'script', script: { stack: [null] } }),
  ];
  for (const text of bad) assert.equal(deserialize(text), null, String(text));
  assert.ok(deserialize(broken({ currentRoom: 'lab.demolished' })), 'fine without a world to check');
  assert.equal(deserialize(broken({ currentRoom: 'lab.demolished' }), world), null);
  assert.equal(deserialize(broken({ inventory: ['lab.removed'] }), world), null);
});

test('deserialize fills in fields that older saves lack', () => {
  const world = makeWorld();
  const { tweens, movers, ...old } = playState(world);
  delete old.ui.nav;
  assert.deepEqual(deserialize(JSON.stringify(old), world), playState(world));
});

test('random is seeded, stored in the state, and evenly spread', () => {
  const a = { rng: 42 };
  const b = { rng: 42 };
  const values = Array.from({ length: 1000 }, () => random(a));
  assert.deepEqual(Array.from({ length: 1000 }, () => random(b)), values);
  assert.ok(values.every((v) => v >= 0 && v < 1));
  assert.ok(Math.abs(values.reduce((s, v) => s + v) / 1000 - 0.5) < 0.05);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
});

test('the engine never names browser globals, clocks or Math.random', () => {
  const dir = new URL('../src/engine/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    const banned = /\b(window|document|localStorage|AudioContext|requestAnimationFrame|setTimeout|Date|performance)\b|Math\.random/;
    assert.doesNotMatch(code, banned, file);
  }
});

// --- World ---------------------------------------------------------------------

test('conditions cover every form and reject unknown ones', () => {
  const world = makeWorld();
  const state = playState(world);
  state.flags['lab.a'] = true;
  state.flags['lab.n'] = 2;
  state.inventory.push('lab.key');
  const check = (cond) => evaluateCondition(cond, state, world);
  for (const cond of [
    undefined, { flag: 'lab.a' }, { flag: 'lab.n', equals: 2 }, { flag: 'lab.none', equals: false }, { item: 'lab.key' },
    { phase: 'normal' }, { room: 'lab.yard' }, { control: 'lab.dial', equals: 'left' },
    { all: [{ flag: 'lab.a' }, { item: 'lab.key' }] }, { any: [{ flag: 'x' }, { flag: 'lab.a' }] }, { not: { flag: 'x' } },
  ]) assert.equal(check(cond), true, JSON.stringify(cond));
  for (const cond of [{ flag: 'x' }, { item: 'lab.can' }, { phase: 'saved' }, { room: 'lab.hall' }, { any: [] }]) {
    assert.equal(check(cond), false, JSON.stringify(cond));
  }
  for (const cond of [{}, { flagg: 'x' }, { flag: 'x', item: 'y' }, { control: 'lab.dial' }, { control: 'none', equals: 1 },
    { item: 'x', equals: 1 }, { not: { nope: 1 } }]) assert.throws(() => check(cond), JSON.stringify(cond));
});

test('rooms resolve phase variants; duplicate and unknown ids throw', () => {
  const world = makeWorld();
  assert.equal(getRoom(world, 'lab.yard', 'normal').music, 'music.yard');
  assert.equal(getRoom(world, 'lab.yard', 'changed').music, 'music.uneasy');
  assert.equal(getRoom(world, 'lab.yard', 'changed').name, 'The Yard');
  assert.throws(() => getRoom(world, 'lab.nowhere'), /Unknown room/);
  assert.throws(() => createWorld({ rooms: [{ id: 'a' }, { id: 'a' }] }), /Duplicate room id/);
});

test('entities follow when, sprite states and npc overrides', () => {
  const world = makeWorld();
  const state = playState(world);
  const find = (id, roomId = 'lab.yard') =>
    getVisibleEntities(getRoom(world, roomId), state, world).find((e) => e.id === id);
  assert.equal(find('lab.yard.basin').sprite, 'basin');
  state.flags['lab.plugged'] = true;
  assert.equal(find('lab.yard.basin').sprite, 'basin_plugged');
  state.flags['lab.basin_filled'] = true;
  assert.equal(find('lab.yard.basin').sprite, 'basin_full', 'the first match wins');
  state.flags['lab.got_can'] = true;
  assert.equal(find('lab.yard.can'), undefined);

  assert.ok(find('lab.pat', 'lab.hall'));
  state.npcStates['lab.pat'] = { room: 'lab.yard', x: 100, y: 200 };
  assert.equal(find('lab.pat', 'lab.hall'), undefined);
  assert.equal(find('lab.pat').x, 100);
  state.npcStates['lab.pat'].hidden = true;
  assert.equal(find('lab.pat'), undefined);
});

test('item descriptions follow state', () => {
  const world = makeWorld();
  const state = playState(world);
  assert.equal(getItem(world, 'lab.can', state).look, 'Empty.');
  state.flags['lab.can_full'] = true;
  assert.equal(getItem(world, 'lab.can', state).look, 'Full of water.');
});

test('the collision grid combines tiles, quarter tiles, solid entities and doors', () => {
  const world = makeWorld((c) => {
    c.rooms['lab.yard'].ground[1] = '#==........................#.#';
  });
  const state = playState(world);
  const grid = () => buildCollisionGrid(getRoom(world, 'lab.yard'), state, world);
  const tileCells = (c, r) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => isSolidCell(grid(), c * 2 + x, r * 2 + y));
  assert.deepEqual([grid().cols, grid().rows], [60, 36]);
  assert.deepEqual(tileCells(0, 0), [true, true, true, true]);
  assert.deepEqual(tileCells(1, 1), [true, true, false, false], 'a quarter-solid tile');
  assert.deepEqual(tileCells(4, 8), [true, true, true, true], 'a solid prop blocks its anchor tile');
  assert.deepEqual([tileCells(21, 12), tileCells(22, 12)].flat(), Array(8).fill(true), 'a wide prop blocks both');
  assert.deepEqual(tileCells(8, 12), Array(4).fill(false), 'a pickup blocks nothing');
  assert.deepEqual(tileCells(20, 17), Array(4).fill(true), 'a shut door');
  state.flags['lab.hall_open'] = true;
  assert.deepEqual(tileCells(20, 17), Array(4).fill(false), 'an open door in a wall');
  assert.ok(isSolidCell(grid(), -1, 0));

  const typo = makeWorld((c) => { c.rooms['lab.yard'].legend['.'] = 'flor'; });
  assert.throws(() => buildCollisionGrid(getRoom(typo, 'lab.yard'), playState(typo), typo), /flor/);
});

test('the camera follows Cheryl, clamps, centres small rooms and obeys an override', () => {
  const world = makeWorld();
  const state = playState(world);
  place(state, 20, 20);
  assert.deepEqual(cameraFor(state, world), { x: 0, y: 0 });
  place(state, 240.5, 140);
  assert.deepEqual(cameraFor(state, world), { x: 49, y: 32 });
  place(state, 470, 270);
  assert.deepEqual(cameraFor(state, world), { x: 96, y: 72 });
  state.camera = { x: 192, y: 108 };
  assert.deepEqual(cameraFor(state, world), { x: 0, y: 0 });
  state.camera = null;
  state.currentRoom = 'lab.hall';
  assert.deepEqual(cameraFor(state, world), { x: -112, y: -68 });
});

// --- Input ---------------------------------------------------------------------

test('keys become intents; presses fire once and held directions persist', () => {
  const input = createInput();
  assert.deepEqual(keyDown(input, { code: 'KeyZ' }), { handled: true, mute: false });
  keyDown(input, { code: 'KeyD' });
  keyDown(input, { code: 'ArrowUp' });
  let intents = takeIntents(input);
  assert.deepEqual([intents.interact, intents.move], [true, { x: 1, y: -1 }]);
  keyDown(input, { code: 'KeyZ', repeat: true });
  keyUp(input, 'ArrowUp');
  intents = takeIntents(input);
  assert.deepEqual([intents.interact, intents.move], [false, { x: 1, y: 0 }]);
  releaseKeys(input);
  assert.deepEqual(takeIntents(input).move, { x: 0, y: 0 });

  keyDown(input, { code: 'KeyA' });
  keyUp(input, 'KeyA');
  assert.equal(takeIntents(input).move.x, -1, 'a tap between ticks is not lost');
  assert.equal(takeIntents(input).move.x, 0);

  const buttons = { Space: 'interact', Enter: 'interact', KeyX: 'inventory', KeyI: 'inventory', Tab: 'inventory',
    KeyN: 'notebook', KeyH: 'help', Escape: 'cancel' };
  for (const [code, name] of Object.entries(buttons)) {
    keyDown(input, { code });
    assert.equal(takeIntents(input)[name], true, code);
  }
});

test('browser shortcuts pass through and mute never becomes an intent', () => {
  const input = createInput();
  keyDown(input, { code: 'KeyD' });
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    assert.deepEqual(keyDown(input, { code: 'KeyN', [modifier]: true }), { handled: false, mute: false });
  }
  assert.equal(takeIntents(input).notebook, false);
  assert.equal(takeIntents(input).move.x, 0, 'a shortcut releases held keys');
  assert.equal(keyDown(input, { code: 'KeyQ' }).handled, false);
  assert.deepEqual(keyDown(input, { code: 'KeyM' }), { handled: true, mute: true });
  assert.deepEqual(keyDown(input, { code: 'KeyM', repeat: true }), { handled: true, mute: false });
  assert.ok(!('mute' in takeIntents(input)));
});

test('clicks are delivered once and hover persists', () => {
  const input = createInput();
  pointerDown(input, 10, 20);
  pointerMove(input, 30, 40);
  assert.deepEqual(takeIntents(input).click, { x: 10, y: 20 });
  const next = takeIntents(input);
  assert.deepEqual([next.click, next.hover], [null, { x: 30, y: 40 }]);
});

test('DOM events map to virtual pixels and detach cleanly', () => {
  const target = () => {
    const listeners = new Map();
    return {
      listeners,
      addEventListener: (type, fn) => listeners.set(type, fn),
      removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
      fire(type, event) {
        const e = { prevented: false, preventDefault() { this.prevented = true; }, ...event };
        listeners.get(type)(e);
        return e;
      },
    };
  };
  const win = target();
  const canvas = Object.assign(target(), {
    style: {}, getBoundingClientRect: () => ({ left: 100, top: 50, width: 768, height: 432 }),
  });
  const input = createInput();
  const calls = [];
  let muteVisible = true;
  const detach = attachInput(input, {
    canvas, win, onMute: () => calls.push('mute'), onGesture: () => calls.push('gesture'),
    isMuteVisible: () => muteVisible,
  });
  assert.deepEqual(toVirtual(canvas, 100, 50), { x: 0, y: 0 });
  assert.deepEqual(toVirtual(canvas, 867, 481), { x: 383, y: 215 });
  assert.equal(toVirtual(canvas, 868, 60), null);

  assert.equal(win.fire('keydown', { code: 'Tab' }).prevented, true);
  assert.equal(win.fire('keydown', { code: 'KeyR', metaKey: true }).prevented, false);
  canvas.fire('pointerdown', { clientX: 300, clientY: 250, button: 0, isPrimary: true });
  canvas.fire('pointerdown', { clientX: 400, clientY: 250, button: 2, isPrimary: true });
  const intents = takeIntents(input);
  assert.deepEqual([intents.inventory, intents.click], [true, { x: 100, y: 100 }]);
  assert.deepEqual(calls, ['gesture', 'gesture']);

  const { mute } = UI_LAYOUT.hud;
  canvas.fire('pointerdown', { clientX: 100 + (mute.x + 5) * 2, clientY: 50 + (mute.y + 5) * 2, button: 0 });
  win.fire('keydown', { code: 'KeyM' });
  assert.deepEqual(calls, ['gesture', 'gesture', 'gesture', 'mute', 'gesture', 'mute']);
  assert.equal(takeIntents(input).click, null);

  calls.length = 0;
  for (const pointerType of ['touch', 'pen']) {
    const event = { clientX: 300, clientY: 250, pointerType, button: 0, isPrimary: true };
    canvas.fire('pointerdown', event);
    assert.deepEqual(calls, []);
    assert.deepEqual(takeIntents(input).click, { x: 100, y: 100 });
    canvas.fire('pointerup', { ...event, isPrimary: false });
    assert.deepEqual(calls, []);
    canvas.fire('pointerup', event);
    assert.deepEqual(calls.splice(0), ['gesture']);
    assert.equal(takeIntents(input).click, null);
  }

  muteVisible = false;
  canvas.fire('pointerdown', { clientX: 100 + (mute.x + 5) * 2, clientY: 50 + (mute.y + 5) * 2, button: 0 });
  assert.deepEqual(calls, ['gesture']);
  assert.deepEqual(takeIntents(input).click, { x: mute.x + 5, y: mute.y + 5 });

  canvas.fire('pointermove', { clientX: 300, clientY: 250, pointerType: 'mouse' });
  win.fire('keydown', { code: 'KeyD' });
  win.fire('blur', {});
  assert.deepEqual([takeIntents(input).move.x, takeIntents(input).hover], [0, null]);
  detach();
  assert.equal(win.listeners.size + canvas.listeners.size, 0);
});

// --- Storage -------------------------------------------------------------------

test('storage keeps saves and settings, and survives being blocked or corrupt', () => {
  const data = new Map();
  const backend = {
    getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k),
  };
  const storage = createStorage(backend);
  assert.equal(storage.loadSave(), null);
  assert.equal(storage.writeSave('abc'), true);
  storage.writeSettings({ mute: true, volume: 0.25 });
  assert.equal(data.get(SAVE_KEY), 'abc');
  const reopened = createStorage(backend);
  assert.equal(reopened.loadSave(), 'abc');
  assert.deepEqual(reopened.loadSettings(), { mute: true, volume: 0.25 });
  reopened.clearSave();
  assert.equal(createStorage(backend).loadSave(), null);
  data.set('moonshine.settings', '{oops');
  assert.deepEqual(createStorage(backend).loadSettings(), { mute: false, volume: 0.8 });
  data.set('moonshine.settings', '{"mute":"yes","volume":9}');
  assert.deepEqual(createStorage(backend).loadSettings(), { mute: false, volume: 1 });

  const refuse = () => { throw new Error('SecurityError'); };
  const blocked = createStorage({ getItem: refuse, setItem: refuse, removeItem: refuse });
  assert.equal(blocked.loadSave(), null);
  assert.equal(blocked.writeSave('abc'), false);
  assert.equal(blocked.loadSave(), 'abc', 'still available until reload');

  const { window } = globalThis;
  globalThis.window = Object.defineProperty({}, 'localStorage', { get: refuse });
  try {
    assert.equal(createStorage().loadSave(), null);
  } finally {
    globalThis.window = window;
  }
});

// --- UI layout -----------------------------------------------------------------

test('every button is on screen, big enough to touch, and clear of its neighbours', () => {
  const state = { ui: { hasSave: true } };
  const groups = [
    Object.values(UI_LAYOUT.hud), titleButtons(state).map((b) => b.rect),
    [...Object.values(UI_LAYOUT.inventory.buttons), ...Array.from({ length: 24 }, (_, i) => inventorySlotRect(i))],
    Object.values(UI_LAYOUT.notebook.buttons), Object.values(UI_LAYOUT.help.buttons), [UI_LAYOUT.endCard.button],
  ];
  for (const group of groups) {
    group.forEach((a, i) => {
      assert.ok(a.w >= 20 && a.h >= 20, JSON.stringify(a));
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 384 && a.y + a.h <= 216, JSON.stringify(a));
      for (const b of group.slice(i + 1)) {
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, JSON.stringify([a, b]));
      }
    });
  }
});

test('hitTestUI names what is under a point in each mode', () => {
  const world = makeWorld();
  const state = createState(world, { hasSave: true });
  const hit = (r) => hitTestUI(r.x + 2, r.y + 2, state, world);
  assert.deepEqual(titleButtons(state).map((b) => hit(b.rect).id), ['start', 'continue', 'help']);
  assert.equal(hit(UI_LAYOUT.hud.bag).area, 'outside', 'no HUD on the title');
  assert.equal(hit(UI_LAYOUT.hud.mute).id, 'mute');

  state.mode = 'play';
  for (const id of ['bag', 'notebook', 'help', 'mute']) assert.equal(hit(UI_LAYOUT.hud[id]).id, id);
  assert.equal(hit(UI_LAYOUT.hud.equipped), null, 'nothing selected, so the world gets the click');
  assert.equal(hitTestUI(100, 100, state, world), null);
  state.inventory.push('lab.key', 'lab.can');
  state.equippedItem = 'lab.key';
  assert.equal(hit(UI_LAYOUT.hud.equipped).id, 'equipped');

  state.mode = 'inventory';
  assert.deepEqual([hit(inventorySlotRect(1)).area, hit(inventorySlotRect(1)).id], ['slot', 'lab.can']);
  assert.equal(hit(inventorySlotRect(2)).area, 'panel', 'an empty slot');
  assert.deepEqual(['equip', 'combine', 'close'].map((id) => hit(UI_LAYOUT.inventory.buttons[id]).id), ['equip', 'combine', 'close']);
  assert.equal(hitTestUI(5, 100, state, world).area, 'outside');

  state.mode = 'play';
  state.screen.overlay = END_CARD;
  assert.equal(hitTestUI(5, 100, state, world).area, 'endCard');
});

test('text wraps by width without losing words', () => {
  const text = 'The key is up on the high wire where the gulls cannot swallow it.';
  const lines = wrapText(text, 100);
  assert.ok(lines.length > 1 && lines.every((l) => measureText(l) <= 100));
  assert.equal(lines.join(' '), text);
});

test('the notebook lists active leads before completed ones and scrolls', () => {
  const world = makeWorld((c) => {
    for (let i = 0; i < 20; i++) c.notes[`lab.note.n${i}`] = { text: `Lead number ${i}` };
  });
  const state = playState(world);
  state.notebook[0].done = true;
  state.notebook.push({ id: 'lab.note.key', done: false });
  const rows = notebookLines(state, world).filter((r) => r.kind !== 'blank').map((r) => r.text);
  assert.deepEqual(rows, ['Active Leads', 'There is a key somewhere.', 'Completed Leads', 'Find the bottle and have a quiet drink.']);
  assert.equal(maxNoteScroll(state, world), 0);

  for (let i = 0; i < 20; i++) state.notebook.push({ id: `lab.note.n${i}`, done: false });
  step(state, world, { notebook: true });
  run(state, world, move(0, 1), 600);
  assert.equal(state.ui.noteScroll, maxNoteScroll(state, world));
  step(state, world, center(UI_LAYOUT.notebook.buttons.up));
  assert.equal(state.ui.noteScroll, maxNoteScroll(state, world) - 11);
});

/** The test yard renamed to No. 4, where the notebook has no map until the town has been seen. */
const terraceWorld = () => makeWorld((c) => { c.rooms['terrace.r00'] = { ...c.rooms['lab.yard'], doors: [], triggers: [] }; });

test('the notebook has a map tab once Calavero is reached, and not before', () => {
  const world = terraceWorld();
  const state = playState(world, { room: 'terrace.r00', spawn: 'start' });
  const { tabs, buttons } = UI_LAYOUT.notebook;
  step(state, world, { notebook: true });
  assert.equal(hitTestUI(tabs.map.x + 2, tabs.map.y + 4, state, world).area, 'panel');
  step(state, world, center(tabs.map));
  step(state, world, move(1, 0));
  assert.deepEqual([state.mode, state.ui.noteTab], ['notebook', 'leads']);

  state.flags['calavero.arrival_seen'] = true;
  for (const id of ['leads', 'map']) {
    const { area, id: hit } = hitTestUI(tabs[id].x + 2, tabs[id].y + 4, state, world);
    assert.deepEqual([area, hit], ['tab', id]);
    assert.ok(tabs[id].w >= 20 && tabs[id].h >= 20, 'big enough to touch');
    for (const other of [...Object.values(UI_LAYOUT.hud), ...Object.values(buttons)]) {
      const apart = tabs[id].x + tabs[id].w <= other.x || other.x + other.w <= tabs[id].x ||
        tabs[id].y + tabs[id].h <= other.y || other.y + other.h <= tabs[id].y;
      assert.ok(apart, `${id} is clear of other buttons`);
    }
  }
  delete state.flags['calavero.arrival_seen'];
  state.currentRoom = 'lab.hall';
  assert.equal(hitTestUI(tabs.map.x + 2, tabs.map.y + 4, state, world).id, 'map', 'anywhere but No. 4 will do');
});

test('notebook tabs switch by Left and Right and by click, and either page closes', () => {
  const world = makeWorld((c) => {
    for (let i = 0; i < 20; i++) c.notes[`lab.note.n${i}`] = { text: `Lead number ${i}` };
  });
  const { tabs, buttons } = UI_LAYOUT.notebook;
  const closers = [{ cancel: true }, { notebook: true }, { interact: true }, center(buttons.close), { click: { x: 5, y: 100 } }];
  const state = playState(world);
  for (let i = 0; i < 20; i++) state.notebook.push({ id: `lab.note.n${i}`, done: false });
  const beeps = (intents) => step(state, world, intents).filter((e) => e.id === 'ui_move').length;
  for (const page of ['leads', 'map']) {
    for (const close of closers) {
      step(state, world, { notebook: true });
      assert.equal(state.ui.noteTab, 'leads', 'opens on the leads');
      if (page === 'map') step(state, world, center(tabs.map));
      assert.equal(state.ui.noteTab, page);
      step(state, world, close);
      assert.equal(state.mode, 'play', `${page} ${JSON.stringify(close)}`);
      step(state, world, {});
    }
  }

  step(state, world, { notebook: true });
  for (const [x, tab] of [[1, 'map'], [1, 'leads'], [-1, 'map'], [-1, 'leads']]) {
    assert.equal(beeps(move(x, 0)), 1);
    assert.equal(state.ui.noteTab, tab);
    assert.equal(beeps({}), 0);
  }
  step(state, world, move(0, 1));
  step(state, world, {});
  assert.equal(state.ui.noteScroll, 1);
  assert.equal(beeps(center(tabs.leads)), 0, 'already open');
  assert.equal(beeps(center(tabs.map)), 1);
  assert.equal(hitTestUI(buttons.down.x + 2, buttons.down.y + 2, state, world).area, 'panel', 'no scroll buttons on the map');
  step(state, world, center(buttons.down));
  step(state, world, move(0, 1));
  assert.deepEqual([state.ui.noteTab, state.ui.noteScroll], ['map', 1], 'the map does not scroll');
  assert.deepEqual(deserialize(serialize(state), world), state);
});

// --- Title and menus --------------------------------------------------------------

test('the title starts, continues and shows help by keyboard and by click', () => {
  for (const input of ['keyboard', 'pointer']) {
    const world = makeWorld();
    const d = createDriver(world, { input, hasSave: true });
    assert.equal(titleButtons(d.state)[d.state.ui.titleCursor].id, 'continue', 'a stray confirm keeps the save');
    d.chooseTitle('help');
    assert.equal(d.state.mode, 'help');
    if (input === 'keyboard') d.press('cancel');
    else d.clickRect(UI_LAYOUT.help.buttons.close);
    assert.equal(d.state.mode, 'title');
    d.start();
    assert.deepEqual([d.state.mode, d.state.currentRoom], ['play', 'lab.yard']);
    assert.ok(d.events.some((e) => e.type === 'music' && e.id === 'music.yard'));
    assert.ok(deserialize(d.save, world));
  }
});

test('a start script runs before control is given', () => {
  const world = makeWorld((c) => {
    c.start.script = 'lab.intro';
    c.scripts['lab.intro'] = [{ say: 'Afternoon.' }];
  });
  const d = createDriver(world);
  d.start();
  assert.equal(d.state.mode, 'script');
  assert.equal(d.save, null, 'not saved mid-script');
  d.read();
  assert.ok(d.save);
});

test('menus open, switch, toggle and close without moving Cheryl', () => {
  const world = makeWorld();
  const state = playState(world);
  const { x, y } = state.cheryl;
  step(state, world, { inventory: true });
  step(state, world, { notebook: true });
  assert.equal(state.mode, 'notebook');
  step(state, world, center(UI_LAYOUT.hud.help));
  assert.equal(state.mode, 'help');
  run(state, world, move(1, 0), 10);
  step(state, world, { help: true });
  assert.equal(state.mode, 'play');
  step(state, world, center(UI_LAYOUT.hud.bag));
  step(state, world, { click: { x: 5, y: 100 } });
  assert.equal(state.mode, 'play');
  assert.deepEqual([state.cheryl.x, state.cheryl.y, state.path], [x, y, null]);
});

test('an item is selected and put away by keyboard and by click', () => {
  for (const input of ['keyboard', 'pointer']) {
    const world = makeWorld((c) => { c.start.inventory = ['lab.wire', 'lab.hook', 'lab.can']; });
    const d = createDriver(world, { input, startMode: 'play' });
    d.equip('lab.can');
    assert.deepEqual([d.state.mode, d.state.equippedItem], ['play', 'lab.can']);
    if (input === 'keyboard') d.press('cancel');
    else d.clickRect(UI_LAYOUT.hud.equipped);
    assert.equal(d.state.equippedItem, null);
  }
});

test('items combine in either order, and a bad pair is refused harmlessly', () => {
  for (const input of ['keyboard', 'pointer']) {
    for (const [a, b] of [['lab.wire', 'lab.hook'], ['lab.hook', 'lab.wire']]) {
      const world = makeWorld((c) => { c.start.inventory = ['lab.wire', 'lab.hook', 'lab.can']; });
      const d = createDriver(world, { input, startMode: 'play' });
      d.combine(a, 'lab.can');
      assert.equal(d.read().length > 0, true);
      assert.deepEqual(d.state.inventory, ['lab.wire', 'lab.hook', 'lab.can']);
      d.combine(a, b);
      assert.deepEqual(d.read(), ['A key, near enough.']);
      assert.deepEqual(d.state.inventory, ['lab.can', 'lab.key']);
    }
  }
});

// --- Movement ------------------------------------------------------------------------

test('Cheryl walks at the documented speeds', () => {
  const world = makeWorld();
  const state = playState(world);
  place(state, 300, 100);
  run(state, world, move(1, 0), 10);
  assert.deepEqual([state.cheryl.x, state.cheryl.y, state.cheryl.facing, state.cheryl.moving], [315, 100, 'right', true]);
  run(state, world, move(-1, 1), 10);
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [305, 110]);
  step(state, world, {});
  assert.deepEqual([state.cheryl.moving, state.cheryl.moveTicks], [false, 0]);
  const steps = run(state, world, move(1, 0), 32).filter((e) => e.id === 'step_stone').length;
  assert.equal(steps, 2);
});

const DIAGONALS = { 'up-left': [-1, -1], 'up-right': [1, -1], 'down-left': [-1, 1], 'down-right': [1, 1] };

test('she faces the way she walks in all eight directions, by keys and along paths', () => {
  const world = makeWorld();
  const ways = { ...DIAGONALS, up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  for (const [facing, [x, y]] of Object.entries(ways)) {
    const state = playState(world);
    place(state, 300, 130, facing === 'down' ? 'up' : 'down');
    run(state, world, move(x, y), 10);
    assert.equal(state.cheryl.facing, facing);
    run(state, world, {}, 30);
    assert.equal(state.cheryl.facing, facing, 'kept when she stops');

    place(state, 300, 130, facing === 'down' ? 'up' : 'down');
    const camera = cameraFor(state, world);
    step(state, world, { click: { x: 300 + x * 30 - camera.x, y: 130 + y * 30 - camera.y } });
    for (let i = 0; state.path; i++) {
      assert.ok(i < 100);
      assert.equal(state.cheryl.facing, facing, `along a path, tick ${i}`);
      step(state, world, {});
    }
    assert.deepEqual([state.cheryl.x, state.cheryl.y, state.cheryl.facing], [300 + x * 30, 130 + y * 30, facing]);
  }
});

test('letting go of two keys a moment apart keeps the diagonal; holding one turns her', () => {
  const world = makeWorld();
  const state = playState(world);
  place(state, 300, 130);
  run(state, world, move(1, -1), 10);
  run(state, world, move(1, 0), 4);
  step(state, world, {});
  assert.equal(state.cheryl.facing, 'up-right');
  step(state, world, move(1, 0));
  assert.equal(state.cheryl.facing, 'right', 'a fresh press turns her at once');
  run(state, world, move(1, -1), 10);
  run(state, world, move(0, -1), 10);
  assert.equal(state.cheryl.facing, 'up');
  run(state, world, move(1, -1), 2);
  step(state, world, move(-1, 0));
  assert.equal(state.cheryl.facing, 'left', 'so does a new direction');
});

test('saves and spawns accept all eight facings and nothing else', () => {
  assert.equal(FACINGS.length, 8);
  for (const facing of FACINGS) {
    const world = makeWorld((c) => { c.rooms['lab.yard'].spawns.start.facing = facing; });
    const state = playState(world);
    assert.equal(state.cheryl.facing, facing);
    assert.deepEqual(deserialize(serialize(state), world), state);
  }
  const state = playState(makeWorld());
  for (const facing of ['north', 'right-up', '', null, 'toString']) {
    assert.equal(deserialize(JSON.stringify({ ...state, cheryl: { ...state.cheryl, facing } })), null, String(facing));
  }
});

test('NPCs walk diagonally but keep to four facings', () => {
  const world = makeWorld((c) => { c.npcs['lab.pat'].routine = [{ to: [90, 56] }, { to: [40, 24] }]; });
  const state = playState(world, { room: 'lab.hall', spawn: 'south' });
  place(state, 140, 56);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    step(state, world, {});
    if (state.npcStates['lab.pat'].facing) seen.add(state.npcStates['lab.pat'].facing);
  }
  assert.ok(seen.size > 0 && [...seen].every((f) => ['up', 'down', 'left', 'right'].includes(f)), [...seen].join());
});

test('she stops flush against walls and slides along them', () => {
  const world = makeWorld();
  const state = playState(world);
  place(state, 30, 201.5);
  run(state, world, move(-1, 0), 20);
  assert.deepEqual([state.cheryl.x, state.cheryl.moving], [20, false]);
  run(state, world, move(-1, 1), 10);
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [20, 211.5]);
});

test('she slides around any corner that less than her whole width meets, a pixel a tick, and no farther', () => {
  const world = makeWorld();
  // The sign fills tile (4, 8): x 64-80, y 128-144. A body clears its bottom at y 148.
  const state = playState(world);
  for (const [y, clears] of [[144, true], [143, true], [142.5, true], [142, true], [141.5, true], [141, true], [140.5, true], [140, false], [136, false]]) {
    place(state, 60, y);
    const ticks = Math.ceil(148 - y);
    run(state, world, move(1, 0), ticks);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [60, clears ? 148 : y], `from ${y}`);
    run(state, world, move(1, 0), 20);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], clears ? [90, 148] : [60, y], `from ${y}: ${clears ? 'and on' : 'stays put'}`);
  }
  // On a diagonal she is steering for herself.
  place(state, 60, 143);
  run(state, world, move(1, -1), 1);
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [60, 142]);
});

test('a corner never turns her aside into a doorway that she is walking past', () => {
  const world = makeWorld((c) => {
    const yard = c.rooms['lab.yard'];
    const cols = yard.ground[0].length;
    const wall = '#'.repeat(cols);
    yard.ground = [wall, wall, ...yard.ground.slice(2).map(() => `#${'.'.repeat(cols - 2)}#`), wall];
    yard.triggers = [];
    yard.doors = [{ id: 'lab.yard.side', rect: [160, 16, 32, 16], to: 'lab.hall', spawn: 'south' }];
    yard.entities = [{ id: 'lab.yard.post', x: 180, y: 36, footprint: [176, 32, 8, 8], solid: true }];
    c.verticalSliceEnd = null;
  });
  // Level with the post, 2 px below the doorway: 6 px up is the only clear way past, and it is through the door.
  const state = playState(world);
  place(state, 165, 34);
  const grid = buildCollisionGrid(getRoom(world, 'lab.yard'), state, world);
  assert.ok(isBodyFree(grid, 173, 28) && !isBodyFree(grid, 173, 34) && !isBodyFree(grid, 173, 40));
  run(state, world, move(1, 0), 40);
  assert.deepEqual([state.currentRoom, state.cheryl.x, state.cheryl.y], ['lab.yard', 172, 34]);
  // Making for the door she still slides in past its jamb.
  place(state, 158, 40);
  run(state, world, move(0, -1), 60);
  assert.equal(state.currentRoom, 'lab.hall');
});

test('no input can push her into anything solid', () => {
  const world = makeWorld();
  const state = playState(world, { seed: 9 });
  const dice = { rng: 3 };
  const pick = (n) => Math.floor(random(dice) * n);
  for (let i = 0; i < 400; i++) {
    const intents = pick(3) === 0
      ? { click: { x: pick(384), y: 30 + pick(186) } }
      : move(pick(3) - 1, pick(3) - 1);
    step(state, world, intents);
    for (let t = pick(30); t >= 0; t--) {
      step(state, world, intents.click ? {} : intents);
      if (state.mode === 'script') step(state, world, { interact: true });
      if (state.mode !== 'play' && state.mode !== 'script') step(state, world, { cancel: true });
      const grid = buildCollisionGrid(getRoom(world, state.currentRoom), state, world);
      assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), `free at ${state.cheryl.x},${state.cheryl.y}`);
    }
  }
});

test('clicking the ground walks there; a held direction cancels it', () => {
  const world = makeWorld();
  const state = playState(world);
  const click = { x: 200, y: 150 };
  const { x, y } = cameraFor(state, world);
  step(state, world, { click });
  assert.ok(state.path);
  for (let i = 0; state.path; i++) {
    assert.ok(i < 400);
    step(state, world, {});
  }
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [click.x + x, click.y + y]);
  step(state, world, { click: { x: 60, y: 60 } });
  step(state, world, move(0, 1));
  assert.equal(state.path, null);
});

test('a path replans around a new obstacle and gives up rather than walking on the spot', () => {
  const world = makeWorld((c) => {
    c.npcs['lab.crate'] = { name: 'Crate', x: 0, y: 0, room: 'lab.hall', footprint: null, interact: 'lab.sign.look' };
  });
  const state = playState(world);
  place(state, 200, 200);
  step(state, world, { click: { x: 300, y: 150 } });
  run(state, world, {}, 3);
  const goal = state.path.goal;
  state.npcStates['lab.crate'] = { room: 'lab.yard', x: 216, y: 200 };
  for (let i = 0; state.path && i < 400; i++) step(state, world, {});
  assert.equal(state.path, null);
  const [gx, gy] = goal;
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [gx, gy]);
});

// --- Jogging and detours ---------------------------------------------------------------

test('a quick second click asks for a jog, and Shift never does', () => {
  const input = createInput();
  for (const code of ['ShiftLeft', 'ShiftRight']) {
    assert.deepEqual(keyDown(input, { code }), { handled: false, mute: false });
    assert.deepEqual(takeIntents(input), takeIntents(createInput()), `${code} does nothing`);
  }
  const click = (x, y, time) => {
    pointerDown(input, x, y, time);
    return takeIntents(input).run;
  };
  assert.equal(click(100, 100, 1000), false);
  assert.equal(click(104, 98, 1350), true);
  assert.equal(takeIntents(input).run, false, 'delivered once, with its click');
  assert.equal(click(104, 98, 1701), false, 'too late');
  assert.equal(click(200, 98, 1800), false, 'somewhere else');
  assert.deepEqual([click(200, 98), click(200, 98)], [false, false], 'no clock, no double');
});

/** The yard with a band of stairs, x 288-416, across the open ground on its east side. */
const stairsWorld = () => makeWorld((c) => {
  const yard = c.rooms['lab.yard'];
  c.tilesets.lab.steps = { solid: false, stairs: true };
  yard.legend.s = 'steps';
  yard.ground = yard.ground.map((row, r) => (r >= 5 && r <= 7 ? `${row.slice(0, 18)}ssssssss${row.slice(26)}` : row));
});

test('she jogs along a path at 2.25 on the flat and 1.75 on stairs, and at 2.5 and 1.875 in the city, with quicker steps', () => {
  const world = createWorld((() => {
    const content = testContent();
    content.tilesets.lab.steps = { solid: false, stairs: true };
    const yard = stairsWorld().rooms['lab.yard'];
    content.rooms['lab.yard'] = yard;
    content.rooms['calavero.city'] = { ...yard, doors: [], triggers: [], entities: [] };
    return content;
  })());
  for (const [room, y, speed, sound] of [
    ['lab.yard', 40, 2.25, 'step_stone'], ['lab.yard', 88, 1.75, 'step_stair'],
    ['calavero.city', 40, 2.5, 'step_stone'], ['calavero.city', 88, 1.875, 'step_stair'],
  ]) {
    const state = playState(world, { room, spawn: 'start' });
    place(state, 300, y);
    const events = step(state, world, { click: { x: 400 - cameraFor(state, world).x, y }, run: true });
    events.push(...run(state, world, {}, 31));
    assert.deepEqual([state.cheryl.x, state.cheryl.y, state.cheryl.moveTicks], [300 + speed * 32, y, 48], `${room} ${y}`);
    assert.equal(events.filter((e) => e.id === sound).length, 3);
  }
});

test('she walks more briskly in the city than in any other room, by keys and by clicks', () => {
  const world = makeWorld((c) => {
    c.tilesets.lab.steps = { solid: false, stairs: true };
    const yard = stairsWorld().rooms['lab.yard'];
    c.rooms['lab.yard'] = yard;
    c.rooms['calavero.city'] = { ...yard, doors: [], triggers: [], entities: [] };
  });
  for (const [room, y, straight, diagonal] of [
    ['lab.yard', 40, 1.5, 1], ['lab.yard', 88, 1.1875, 0.8125], ['calavero.city', 40, 1.875, 1.3125], ['calavero.city', 88, 1.4375, 1],
  ]) {
    const state = playState(world, { room, spawn: 'start' });
    place(state, 300, y);
    run(state, world, move(1, 0), 10);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [300 + straight * 10, y], `${room} ${y}`);
    run(state, world, move(-1, 1), 10);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [300 + (straight - diagonal) * 10, y + diagonal * 10]);
    place(state, 300, y);
    step(state, world, { click: { x: 360 - cameraFor(state, world).x, y } });
    assert.equal(state.cheryl.x, 300 + straight);
    assert.ok(straight < (y === 40 ? 2.25 : 1.75), 'a jog is faster still');
    assert.ok(Math.abs((y === 40 ? 1 : 0.8) - straight / (room === 'lab.yard' ? 1.5 : 1.875)) < 0.04);
  }
});

test('a double click jogs the whole way there', () => {
  const world = makeWorld();
  const ticksTo = (first) => {
    const state = playState(world);
    place(state, 200, 200);
    step(state, world, { click: { x: 300, y: 130 }, ...first });
    assert.equal(state.path.run, Boolean(first.run));
    const { goal } = state.path;
    let ticks = 1;
    for (; state.path; ticks++) step(state, world, {});
    assert.deepEqual([state.cheryl.x, state.cheryl.y], goal);
    return ticks;
  };
  const walk = ticksTo({});
  const jog = ticksTo({ run: true });
  assert.ok(Math.abs(walk / jog - 1.5) < 0.1, `${walk} against ${jog}`);
});

test('a jog keeps its pace when it has to plan again', () => {
  const world = makeWorld((c) => {
    c.npcs['lab.crate'] = { name: 'Crate', x: 0, y: 0, room: 'lab.hall', footprint: null, interact: 'lab.sign.look' };
  });
  const state = playState(world);
  place(state, 200, 200);
  step(state, world, { click: { x: 300, y: 150 }, run: true });
  state.npcStates['lab.crate'] = { room: 'lab.yard', x: 216, y: 200 };
  for (let i = 0; state.path?.fails === 0 && i < 60; i++) step(state, world, {});
  assert.deepEqual([state.path.fails, state.path.run], [1, true]);
});

test('jogging never takes her into a wall or a walker', () => {
  const world = makeWorld((c) => {
    c.rooms['lab.yard'].entities.push({
      id: 'lab.yard.stroller', sprite: 'walker_basket', x: 300, y: 100, solid: true, ambient: 'busy',
      routine: [{ to: [400, 100] }, { to: [220, 210] }, { wait: 20 }, { to: [300, 100] }],
    });
  });
  const state = playState(world, { seed: 9 });
  const dice = { rng: 8 };
  const pick = (n) => Math.floor(random(dice) * n);
  let jogged = 0;
  for (let i = 0; i < 400; i++) {
    const intents = pick(3) === 0
      ? { click: { x: pick(384), y: 30 + pick(186) }, run: true }
      : move(pick(3) - 1, pick(3) - 1);
    for (let t = 0; t < 30; t++) {
      const { x, y } = state.cheryl;
      step(state, world, t > 0 && intents.click ? {} : intents);
      if (state.mode === 'script') step(state, world, { interact: true });
      else if (state.mode !== 'play') step(state, world, { cancel: true });
      if (Math.abs(state.cheryl.x - x) > 1.5) jogged++;
      const grid = buildCollisionGrid(getRoom(world, state.currentRoom), state, world, (e) => Boolean(e.ambient));
      assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), `free at ${state.cheryl.x},${state.cheryl.y}`);
      if (state.currentRoom !== 'lab.yard') continue;
      const { x: wx = 300, y: wy = 100 } = state.npcStates['lab.yard.stroller'] ?? {};
      assert.ok(Math.abs(wx - state.cheryl.x) >= 8 || Math.abs(wy - state.cheryl.y) >= 8, 'clear of the walker');
    }
  }
  assert.ok(jogged > 500, `${jogged} ticks at a jog`);
});

/** The yard cut in two by a wall at x 272-288, with a way round only at the bottom, y 256-272. */
const dividedWorld = () => makeWorld((c) => {
  const yard = c.rooms['lab.yard'];
  yard.ground = yard.ground.map((row, r) => (r >= 1 && r <= 15 ? `${row.slice(0, 17)}#${row.slice(18)}` : row));
});
const clickGround = (state, world, x, y, more = {}) => {
  const camera = cameraFor(state, world);
  step(state, world, { click: { x: x - camera.x, y: y - camera.y }, ...more });
};

test('a click just across a barrier walks up to the near side, not all the way round', () => {
  const world = dividedWorld();
  for (const [from, to, end] of [
    [[200, 40], [320, 40], [268, 40]], // open ground beyond
    [[200, 40], [280, 40], [268, 44]], // the wall itself: the nearest cell to it, as ever
    [[340, 40], [230, 40], [292, 40]], // from the other side
  ]) {
    const state = playState(world);
    place(state, ...from);
    clickGround(state, world, ...to);
    let ticks = 1;
    for (; state.path; ticks++) {
      assert.ok(ticks < 60, 'a short walk');
      step(state, world, {});
    }
    assert.deepEqual([state.cheryl.x, state.cheryl.y], end);
    clickGround(state, world, ...to);
    run(state, world, {}, 5);
    assert.deepEqual([state.cheryl.x, state.cheryl.y, state.path], [...end, null], 'and there she stays');
  }
});

test('a fair way round is still taken, and so is any way to a thing she was sent to', () => {
  const world = dividedWorld();
  const near = playState(world);
  place(near, 240, 230);
  clickGround(near, world, 320, 230);
  for (let i = 0; near.path && i < 400; i++) step(near, world, {});
  assert.deepEqual([near.cheryl.x, near.cheryl.y], [320, 230]);

  const sent = playState(world);
  place(sent, 250, 150);
  clickGround(sent, world, 440, 150); // the tap, beyond the wall
  assert.equal(sent.path.target, 'lab.yard.tap');
  for (let i = 0; sent.path && i < 1000; i++) step(sent, world, {});
  assert.deepEqual([sent.mode, sent.cheryl.x], ['script', 424]);
});

test('a person filling the only short way is not a barrier', () => {
  const world = makeWorld((c) => {
    const yard = c.rooms['lab.yard'];
    // Two gaps: a body's width at the top, where somebody stands, and the long way round.
    yard.ground = yard.ground.map((row, r) => (r >= 2 && r <= 15 ? `${row.slice(0, 17)}#${row.slice(18)}` : row));
    yard.entities.push({
      id: STROLLER, sprite: 'walker_basket', x: 280, y: 24, solid: true, ambient: 'busy', routine: [{ wait: 9999 }, { to: [400, 100] }],
    });
  });
  const state = playState(world);
  place(state, 200, 40);
  clickGround(state, world, 320, 40);
  let lowest = 0;
  for (let i = 0; state.path && i < 600; i++) {
    step(state, world, {});
    lowest = Math.max(lowest, state.cheryl.y);
  }
  assert.deepEqual([state.cheryl.x, state.cheryl.y], [320, 40]);
  assert.ok(lowest < 100, `went as far as ${lowest}`);
});

// --- Satchel, credits and the equip step --------------------------------------------------

test('with nothing to combine the satchel has two centred buttons and no trace of Combine', () => {
  const world = makeWorld((c) => {
    c.combinations = [];
    c.start.inventory = ['lab.wire', 'lab.hook'];
  });
  const state = playState(world);
  const { buttons, pairButtons, panel } = UI_LAYOUT.inventory;
  assert.equal(pairButtons.equip.x - panel.x, panel.x + panel.w - pairButtons.close.x - pairButtons.close.w);
  step(state, world, { inventory: true });
  for (let x = panel.x; x < panel.x + panel.w; x++) {
    assert.notEqual(hitTestUI(x, buttons.combine.y + 5, state, world).id, 'combine');
  }
  const focus = (x, y) => {
    step(state, world, move(x, y));
    step(state, world, {});
    return state.ui.invFocus;
  };
  assert.deepEqual([focus(0, 1), focus(1, 0), focus(1, 0), focus(-1, 0), focus(-1, 0), focus(0, -1)],
    ['equip', 'close', 'close', 'equip', 'equip', 'items']);
  step(state, world, center(pairButtons.equip));
  assert.deepEqual([state.mode, state.equippedItem, state.ui.combineWith], ['play', 'lab.hook', null]);
  step(state, world, { inventory: true });
  step(state, world, center(pairButtons.close));
  assert.equal(state.mode, 'play');
});

test('the satchel opens on what is in hand, or else on the newest item', () => {
  const world = makeWorld((c) => { c.start.inventory = ['lab.wire', 'lab.hook', 'lab.can']; });
  const state = playState(world);
  const cursor = () => {
    step(state, world, { inventory: true });
    step(state, world, { cancel: true });
    return state.ui.invCursor;
  };
  assert.equal(cursor(), 2);
  state.equippedItem = 'lab.wire';
  assert.equal(cursor(), 0);
  Object.assign(state, { equippedItem: null, inventory: [] });
  assert.equal(cursor(), 0);
});

test('choices over the credits sit in one row at the bottom and answer to every direction and to clicks', () => {
  const world = makeWorld((c) => {
    c.scripts['lab.credits'] = [
      { overlay: 'credits_roll' },
      { choice: [{ text: '(Return to Title)', then: [{ set: 'lab.left' }] }, { text: '(Stay on the Terrace)', cancel: true, then: [{ set: 'lab.stayed' }] }] },
    ];
  });
  const open = () => {
    const state = playState(world);
    startScript({ state, world, events: [] }, 'lab.credits');
    return state;
  };
  const rects = choiceRects(open());
  assert.equal(rects.length, 2);
  assert.ok(rects.every((r) => r.y >= 186 && r.y + r.h <= 216 && r.h >= 20), 'below the roll');
  assert.equal(rects[0].x + rects[1].x + rects[1].w, 384, 'centred');
  assert.ok(rects[0].x + rects[0].w <= rects[1].x);
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const state = open();
    step(state, world, move(x, y));
    assert.equal(state.script.choice.cursor, 1, `${x},${y}`);
    step(state, world, {});
    step(state, world, move(x, y));
    assert.equal(state.script.choice.cursor, 0, `${x},${y} again`);
  }
  for (const [i, flag] of [[0, 'lab.left'], [1, 'lab.stayed']]) {
    const state = open();
    step(state, world, center(rects[i]));
    assert.deepEqual([state.flags, state.mode], [{ [flag]: true }, 'play']);
  }
  const state = open();
  step(state, world, { click: { x: 192, y: 100 } });
  assert.ok(state.script.choice, 'a tap on the names chooses nothing');
});

test('an equip step puts a carried item back in hand, and does nothing without it', () => {
  const world = makeWorld((c) => {
    c.start.inventory = ['lab.can', 'lab.key'];
    c.scripts['lab.tap.fill'] = [{ set: 'lab.can_full' }, { equip: 'lab.can' }, { say: 'Full.' }];
    c.scripts['lab.lose'] = [{ take: 'lab.can' }, { equip: 'lab.can' }];
  });
  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { input, startMode: 'play' });
    d.use('lab.can', 'lab.yard.tap');
    d.read();
    assert.equal(d.state.equippedItem, 'lab.can');
  }
  for (const held of [null, 'lab.key']) {
    const state = playState(world);
    state.equippedItem = held;
    startScript({ state, world, events: [] }, 'lab.lose');
    assert.deepEqual([state.equippedItem, state.inventory], [held, ['lab.key']]);
  }
});

// --- Interaction ---------------------------------------------------------------------

test('the prompt follows what is in reach and faced, and what is selected', () => {
  const world = makeWorld();
  const state = playState(world);
  place(state, 72, 152, 'up');
  step(state, world, {});
  assert.deepEqual([state.ui.focusTarget, state.ui.hoverTarget, state.ui.prompt], ['lab.yard.sign', 'lab.yard.sign', 'Examine sign']);
  state.inventory.push('lab.key');
  state.equippedItem = 'lab.key';
  step(state, world, {});
  assert.equal(state.ui.prompt, 'Use Key on sign');
  place(state, 72, 152, 'down');
  step(state, world, {});
  assert.deepEqual([state.ui.focusTarget, state.ui.prompt], [null, null]);
  // Hover highlights from afar, but is never needed.
  const { x, y } = cameraFor(state, world);
  step(state, world, { hover: { x: 136 - x, y: 200 - y } });
  assert.deepEqual([state.ui.focusTarget, state.ui.hoverTarget], [null, 'lab.yard.plug']);
});

test('a solid thing is in reach from every side she faces it from, reach point or not', () => {
  const world = makeWorld();
  const state = playState(world);
  const focus = (x, y, facing) => {
    place(state, x, y, facing);
    step(state, world, {});
    return state.ui.focusTarget;
  };
  // The tap fills x 432-448, y 144-160 and its only reach point is to the west.
  for (const [x, y, facing] of [
    [428, 152, 'right'], [440, 164, 'up'], [440, 140, 'down'], [452, 152, 'left'],
    [428, 164, 'up-right'], [452, 164, 'up-left'], [428, 140, 'down-right'], [452, 140, 'down-left'],
    [440, 164, 'up-right'], [428, 152, 'up-right'], [440, 177, 'up'],
    [440, 164, 'left'], // shoulder to shoulder
  ]) assert.equal(focus(x, y, facing), 'lab.yard.tap', `${x},${y} ${facing}`);
  for (const [x, y, facing] of [
    [440, 164, 'down'], [440, 175, 'left'], [440, 164, 'down-right'], [440, 180, 'up'], [420, 172, 'up'],
  ]) assert.equal(focus(x, y, facing), null, `${x},${y} ${facing}`);
});

test('between parts of one object, the keyboard takes the one whose reach is nearest', () => {
  const world = makeWorld();
  const state = playState(world);
  const focus = (x, y, facing) => {
    place(state, x, y, facing);
    step(state, world, {});
    return state.ui.focusTarget;
  };
  assert.equal(focus(232, 180, 'up'), 'lab.yard.drain');
  assert.equal(focus(220, 168, 'right'), 'lab.yard.basin');
  assert.equal(focus(220, 164, 'down-right'), 'lab.yard.basin');
  assert.equal(focus(344, 188, 'down'), 'lab.yard.box');
  assert.equal(focus(360, 188, 'down'), 'lab.yard.lock');
});

test('overlapping parts resolve to the one clicked, and nearby ground stays ground', () => {
  const world = makeWorld();
  const state = playState(world);
  const id = (x, y) => targetAt(state, world, x, y)?.id ?? null;
  assert.equal(id(232, 156), 'lab.yard.basin');
  assert.equal(id(232, 172), 'lab.yard.drain');
  assert.equal(id(232, 167), 'lab.yard.drain', 'the smaller part wins where they overlap');
  assert.equal(id(232, 180), null);
  assert.equal(id(220, 168), null);
  assert.equal(id(360, 196), 'lab.yard.lock');
  assert.equal(id(344, 200), 'lab.yard.box');
});

test('a click walks into reach, faces the target and interacts', () => {
  const world = makeWorld();
  const d = createDriver(world, { input: 'pointer', startMode: 'play' });
  d.interact('lab.yard.drain');
  const { cheryl } = d.state;
  assert.deepEqual([cheryl.x, cheryl.y, cheryl.facing], [232, 184, 'up']);
  assert.deepEqual(d.read(), ['An open drain.']);
  d.interact('lab.yard.basin');
  assert.deepEqual([cheryl.x, cheryl.y, cheryl.facing], [216, 168, 'right']);
  assert.deepEqual(d.read(), ['A dry basin.']);
});

test('a failed use keeps everything; a successful one deselects', () => {
  for (const input of ['keyboard', 'pointer']) {
    const world = makeWorld((c) => { c.start.inventory = ['lab.key', 'lab.plug']; });
    const d = createDriver(world, { input, startMode: 'play' });
    d.use('lab.key', 'lab.yard.sign');
    const [line] = d.read();
    assert.ok(line.length > 20, 'says something helpful');
    assert.deepEqual([d.state.inventory, d.state.equippedItem, d.state.flags], [['lab.key', 'lab.plug'], 'lab.key', {}]);
    d.use('lab.plug', 'lab.yard.basin'); // the basin passes it on to the drain
    d.read();
    assert.deepEqual([d.state.inventory, d.state.equippedItem], [['lab.key'], null]);
    assert.equal(d.state.flags['lab.plugged'], true);
  }
});

test('NPCs talk, refuse items by useAny, and offer choices to both inputs', () => {
  for (const input of ['keyboard', 'pointer']) {
    const world = makeWorld((c) => {
      c.start = { room: 'lab.hall', spawn: 'south', inventory: ['lab.key'] };
    });
    const d = createDriver(world, { input, startMode: 'play' });
    d.use('lab.key', 'lab.pat');
    assert.deepEqual(d.read(), ['No, thank you.']);
    // The key is still selected, so put it away to talk.
    if (input === 'keyboard') d.press('cancel');
    else d.clickRect(UI_LAYOUT.hud.equipped);
    d.interact('lab.pat');
    d.choose('(Coffee)');
    d.read();
    assert.equal(d.state.flags['lab.drink'], 'coffee');
    assert.equal(d.state.stats.talks, 1);
  }
});

// --- Doors and triggers -----------------------------------------------------------------

test('a shut door explains itself once per push; an open one works both ways', () => {
  for (const input of ['keyboard', 'pointer']) {
    const world = makeWorld();
    const d = createDriver(world, { input, startMode: 'play' });
    d.interact('lab.yard.hall_door');
    assert.deepEqual(d.read(), ['Locked.']);
    assert.equal(d.state.currentRoom, 'lab.yard');
    if (input === 'keyboard') {
      const before = d.events.length;
      for (let i = 0; i < 120; i++) d.tick({ ...move(0, 1), interact: d.state.mode === 'script' });
      const ended = d.events.slice(before).filter((e) => e.type === 'save').length;
      assert.deepEqual([d.state.mode, ended], ['play', 1], 'leaning on it does not repeat the line');
      d.idle();
    }

    const open = makeWorld((c) => { delete c.rooms['lab.yard'].doors[0].when; });
    const o = createDriver(open, { input, startMode: 'play' });
    o.interact('lab.yard.hall_door');
    assert.equal(o.state.currentRoom, 'lab.hall');
    assert.equal(JSON.parse(o.save).currentRoom, 'lab.hall', 'autosaved on entry');
    assert.equal(o.state.screen.fade > 0.9, true);
    o.idle(20);
    assert.equal(o.state.screen.fade, 0);
    o.interact('lab.hall.yard_door');
    assert.equal(o.state.currentRoom, 'lab.yard');
    assert.deepEqual([o.state.cheryl.x, o.state.cheryl.y], [328, 248]);
  }
});

test('a door to a room this build lacks stays shut', () => {
  const world = makeWorld((c) => { Object.assign(c.rooms['lab.yard'].doors[0], { to: 'lab.later', when: undefined }); });
  const d = createDriver(world, { startMode: 'play' });
  d.interact('lab.yard.hall_door');
  assert.deepEqual(d.read(), ['Locked.']);
});

test('arriving inside a doorway does not bounce back', () => {
  const world = makeWorld((c) => { c.rooms['lab.hall'].spawns.south = { x: 88, y: 72, facing: 'up' }; });
  const state = playState(world, { room: 'lab.yard' });
  state.flags['lab.hall_open'] = true;
  place(state, 328, 264);
  for (let i = 0; state.currentRoom === 'lab.yard' && i < 30; i++) step(state, world, move(0, 1));
  assert.equal(state.currentRoom, 'lab.hall');
  run(state, world, move(0, 1), 5);
  assert.equal(state.currentRoom, 'lab.hall');
  run(state, world, move(0, -1), 20);
  for (let i = 0; state.currentRoom === 'lab.hall' && i < 30; i++) step(state, world, move(0, 1));
  assert.equal(state.currentRoom, 'lab.yard', 'works after stepping out');
});

/** The real world just outside one of its doors, with every door that a flag opens open. */
const REAL = createWorld(CONTENT);
const STRAIGHT = [[0, -1], [0, 1], [-1, 0], [1, 0]];
function besideDoor(door, roomId, phase, [dx, dy]) {
  const state = playState(REAL, { room: roomId });
  state.cityPhase = phase;
  const flagsIn = (when) => (Array.isArray(when) ? when.flatMap(flagsIn)
    : when?.flag ? [when.flag] : [...flagsIn(when?.all ?? []), ...flagsIn(when?.any ?? [])]);
  for (const id of Object.keys(REAL.rooms)) {
    const room = getRoom(REAL, id, phase);
    for (const { when } of room.doors) for (const flag of flagsIn(when ?? [])) state.flags[flag] = true;
    // Scenes that play on arrival have been seen.
    for (const { id: seen, when } of room.triggers ?? []) {
      for (const flag of [seen, ...[when, ...(when?.all ?? [])].flatMap((w) => flagsIn(w?.not ?? []))]) state.flags[flag] = true;
    }
  }
  if (!isDoorOpen(door, state, REAL)) return null;
  // A step back from the doorway, somewhere along its width.
  const [x, y, w, h] = door.rect;
  const grid = buildCollisionGrid(getRoom(REAL, roomId, phase), state, REAL);
  const across = Array.from({ length: (dx ? h : w) / 4 - 1 }, (_, i) => 4 + i * 4);
  const spots = across.map((a) => [dx ? x + w / 2 - dx * (w / 2 + 6) : x + a, dy ? y + h / 2 - dy * (h / 2 + 6) : y + a]);
  const spot = spots.find((at) => isBodyFree(grid, ...at));
  if (spot) place(state, ...spot);
  return spot ? state : null;
}

/** Hold a direction, reading past any scene in the way. Returns the rooms entered. */
function holdDirection(state, [x, y], ticks) {
  const entered = [];
  for (let i = 0; i < ticks; i++) {
    const events = step(state, REAL, { move: { x, y }, interact: state.mode === 'script' && i % 2 === 0 });
    entered.push(...events.filter((e) => e.type === 'room').map((e) => e.to));
  }
  return entered;
}

test('holding Up goes through the bakery cellar once, and a fresh press climbs back once', () => {
  const [city, hall] = ['calavero.city', 'selenostat.u01'];
  const door = getRoom(REAL, city, 'normal').doors.find((d) => d.id === 'calavero.city.p1_cellar');
  const state = besideDoor(door, city, 'normal', [0, -1]);
  const up = [0, -1];
  assert.deepEqual(holdDirection(state, up, 180), [hall]);
  const { from_p1: below } = REAL.rooms[hall].spawns;
  assert.deepEqual([state.cheryl.x, state.cheryl.y, state.cheryl.facing, state.cheryl.moving], [below.x, below.y, 'down', false]);
  step(state, REAL, {});
  assert.equal(state.doorHold, null);
  assert.deepEqual(holdDirection(state, up, 180), [city]);
  step(state, REAL, {});
  assert.deepEqual(holdDirection(state, up, 180), [hall], 'and so on, a press at a time');
});

test('turning aside ends the hold on a door, adding a direction does not, and saves leave it out', () => {
  const door = getRoom(REAL, 'calavero.city', 'normal').doors.find((d) => d.id === 'calavero.city.p1_cellar');
  const arrive = () => {
    const state = besideDoor(door, 'calavero.city', 'normal', [0, -1]);
    assert.deepEqual(holdDirection(state, [0, -1], 60), ['selenostat.u01']);
    return state;
  };
  const state = arrive();
  assert.ok(state.doorHold);
  assert.ok(!serialize(state).includes('doorHold'));
  assert.equal(deserialize(serialize(state), REAL).doorHold, null);
  assert.equal(deserialize(JSON.stringify(state), REAL).doorHold, null);
  const { x, y } = state.cheryl;
  step(state, REAL, move(1, 0));
  assert.deepEqual([state.cheryl.x > x, state.doorHold], [true, null]);

  const both = arrive();
  assert.deepEqual(holdDirection(both, [1, -1], 20), []);
  assert.ok(both.cheryl.x > x && both.cheryl.y === y, 'she goes sideways only');
});

test('a direction that leads on into the next room keeps her walking', () => {
  const door = getRoom(REAL, 'terrace.r00', 'normal').doors.find((d) => d.id === 'terrace.r00.city_door');
  const state = besideDoor(door, 'terrace.r00', 'normal', [0, 1]);
  assert.deepEqual(holdDirection(state, [0, 1], 60), ['calavero.city']);
  assert.ok(state.cheryl.y > REAL.rooms['calavero.city'].spawns.from_r00.y + 40);
  assert.deepEqual([state.cheryl.moving, state.doorHold], [true, null]);
});

test('no door in the game leads round in a circle while one direction is held', () => {
  const used = new Set();
  const turned = new Set();
  for (const phase of ['normal', 'changed', 'saved']) {
    for (const roomId of Object.keys(REAL.rooms)) {
      for (const door of getRoom(REAL, roomId, phase).doors) {
        for (const way of STRAIGHT) {
          // Also with a second key down, which slides her along the wall beside the door.
          const aside = way[0] ? [[way[0], -1], [way[0], 1]] : [[-1, way[1]], [1, way[1]]];
          for (const held of [way, ...aside]) {
            const state = besideDoor(door, roomId, phase, way);
            if (!state) continue;
            const name = `${door.id} (${phase}) holding ${held}`;
            const entered = holdDirection(state, held, 180);
            if (entered[0] !== door.to) continue;
            used.add(`${phase} ${door.id}`);
            assert.equal(new Set([roomId, ...entered]).size, entered.length + 1, `${name}: ${entered}`);
            // Held on arrival at a door that faces the same way: let go, press again, and go back just once.
            const { into } = state.doorHold ?? {};
            if (held !== way || !into || into[0] * way[0] + into[1] * way[1] >= 0) continue;
            assert.equal(state.cheryl.moving, false, name);
            step(state, REAL, {});
            // Some ways down are shut for good once the town is saved.
            const isOpen = getRoom(REAL, door.to, phase).doors.some((d) => d.to === roomId && isDoorOpen(d, state, REAL));
            assert.deepEqual(holdDirection(state, way, 180), isOpen ? [roomId] : [], `${name}, then again`);
            if (isOpen) turned.add(door.id);
          }
        }
      }
    }
  }
  const open = ['normal', 'changed', 'saved'].flatMap((phase) => Object.keys(REAL.rooms).flatMap((id) => getRoom(REAL, id, phase).doors
    .filter((door) => STRAIGHT.some((way) => besideDoor(door, id, phase, way))).map((door) => `${phase} ${door.id}`)));
  assert.deepEqual([...used].sort(), open.sort(), 'every door that can be open was tried');
  assert.deepEqual([...turned].sort(), [
    'calavero.city.p1_cellar', 'calavero.city.p3_door', 'selenostat.u01.p1_ladder', 'selenostat.u04.p3_door',
  ]);
});

test('a path that only crosses a doorway does not use it', () => {
  const world = makeWorld((c) => {
    const [door] = c.rooms['lab.yard'].doors;
    Object.assign(door, { rect: [160, 128, 16, 112], when: undefined });
  });
  const state = playState(world);
  place(state, 100, 184);
  step(state, world, { click: { x: 210, y: 184 - cameraFor(state, world).y } });
  assert.ok(state.path);
  for (let i = 0; state.path && i < 200; i++) step(state, world, {});
  assert.deepEqual([state.currentRoom, state.cheryl.x > 180], ['lab.yard', true]);
});

test('a trigger fires on entry, once if asked, and leaves no queued movement', () => {
  const world = makeWorld();
  const d = createDriver(world, { startMode: 'play' });
  d.walkTo([30, 260]);
  assert.deepEqual(d.read(), ['A corner.']);
  assert.equal(d.state.path, null);
  d.walkTo([120, 200]);
  d.walkTo([30, 260]);
  assert.equal(d.state.mode, 'play');

  const again = makeWorld((c) => { c.rooms['lab.yard'].triggers[0].once = false; });
  const r = createDriver(again, { startMode: 'play' });
  for (let i = 0; i < 2; i++) {
    r.walkTo([30, 260]);
    assert.deepEqual(r.read(), ['A corner.']);
    r.idle(30);
    assert.equal(r.state.mode, 'play', 'standing in it does not repeat');
    r.walkTo([120, 200]);
  }
});

test('an NPC routine loops, and the NPC waits rather than walk through Cheryl', () => {
  const world = makeWorld((c) => {
    c.npcs['lab.pat'].routine = [{ to: [120, 40] }, { wait: 10 }, { to: [56, 40] }, { face: 'up' }];
  });
  const state = playState(world, { room: 'lab.hall', spawn: 'south' });
  const pat = () => state.npcStates['lab.pat'];
  run(state, world, {}, 70);
  assert.equal(pat().x, 120);
  run(state, world, {}, 60);
  assert.ok(pat().x < 75, `on the way back at ${pat().x}`);
  place(state, 88, 40);
  run(state, world, {}, 900);
  assert.ok(Math.abs(pat().x - 88) >= 8, 'kept its distance');
  run(state, world, move(0, 1), 10);
  assert.ok(state.cheryl.y > 40, 'she can always leave');
});

const STROLLER = 'lab.yard.stroller';
/** The yard with one passer-by, who has a round to walk but stands waiting at (300, 100). */
const strollerWorld = (ambient = 'busy') => makeWorld((c) => {
  c.rooms['lab.yard'].entities.push({
    id: STROLLER, sprite: 'walker_basket', x: 300, y: 100, solid: true, ambient, routine: [{ wait: 9999 }, { to: [400, 100] }],
  });
});
const emoteOf = (state) => state.npcStates[STROLLER]?.emote;

test('clicking a passer-by raises a bubble at once, with no dialog and no walk', () => {
  for (const kind of ['busy', 'cat', 'pigeons']) {
    const world = strollerWorld(kind);
    const state = playState(world);
    place(state, 200, 100, 'right');
    const camera = cameraFor(state, world);
    const at = { x: 300 - camera.x, y: 90 - camera.y };
    assert.equal(ambientAt(state, world, 300, 90).id, STROLLER);
    assert.equal(targetAt(state, world, 300, 90), null);
    step(state, world, { hover: at });
    assert.deepEqual([state.ui.hoverTarget, state.ui.focusTarget, state.ui.prompt], [null, null, null]);
    const events = step(state, world, { click: at });
    assert.deepEqual(emoteOf(state), { kind, tick: state.tick });
    assert.deepEqual(events.map((e) => e.id), ['ui_move']);
    assert.deepEqual([state.mode, state.script, state.path], ['play', null, null]);
    run(state, world, {}, 30);
    assert.deepEqual([state.cheryl.x, state.cheryl.y, state.mode], [200, 100, 'play']);
  }
});

test('the interact key raises a bubble over a passer-by in front of her, and a real target comes first', () => {
  const world = strollerWorld();
  const state = playState(world);
  place(state, 288, 100, 'right');
  step(state, world, {});
  assert.deepEqual([state.ui.focusTarget, state.ui.prompt], [null, null], 'no brackets and no prompt');
  const events = step(state, world, { interact: true });
  assert.deepEqual([emoteOf(state)?.kind, state.mode, state.script], ['busy', 'play', null]);
  assert.deepEqual(events.map((e) => e.id), ['ui_move']);

  for (const [x, facing] of [[288, 'left'], [240, 'right']]) {
    const other = playState(world);
    place(other, x, 100, facing);
    step(other, world, { interact: true });
    assert.equal(emoteOf(other), undefined, `${x} ${facing}`);
  }

  const both = playState(world);
  both.npcStates[STROLLER] = { x: 84, y: 152 };
  place(both, 72, 152, 'up');
  step(both, world, { interact: true });
  assert.deepEqual([both.mode, emoteOf(both)], ['script', undefined]);
});

test('bumping a passer-by raises a silent bubble once, and they are solid but still step aside', () => {
  const world = strollerWorld();
  const state = playState(world);
  place(state, 284, 100, 'right');
  const events = [];
  let raised = null;
  let blocked = 0;
  for (let i = 0; i < 90; i++) {
    const { x } = state.cheryl;
    events.push(...step(state, world, move(1, 0)));
    if (state.cheryl.x === x) blocked++;
    raised ??= emoteOf(state)?.tick ?? null;
    if (raised !== null && state.tick < raised + 75) assert.equal(emoteOf(state).tick, raised, 'it does not start over');
    const { x: wx = 300, y: wy = 100 } = state.npcStates[STROLLER];
    assert.ok(Math.abs(wx - state.cheryl.x) >= 8 || Math.abs(wy - state.cheryl.y) >= 8, 'never overlapping');
    assert.equal(state.mode, 'play');
  }
  assert.notEqual(raised, null);
  assert.ok(blocked >= 15, 'leaned on for a while');
  assert.ok(state.cheryl.x > 320, 'then let by');
  assert.ok(!events.some((e) => e.id === 'ui_move'));
});

test('bubbles are left out of saves, and nothing else about the walker is', () => {
  const world = strollerWorld();
  const state = playState(world);
  state.npcStates[STROLLER] = { x: 310, y: 100, routineWait: 5, emote: { kind: 'busy', tick: 3 } };
  const loaded = deserialize(serialize(state), world);
  assert.deepEqual(loaded.npcStates[STROLLER], { x: 310, y: 100, routineWait: 5 });
  assert.ok(emoteOf(state), 'saving leaves the game alone');
  assert.deepEqual(deserialize(serialize(loaded), world), loaded);
});

test('a 100x80 tile district stays fast to walk and to search', (t) => {
  // Staggered walls make long winding routes; the pocket in the corner is sealed.
  const ground = Array.from({ length: 80 }, (_, r) => Array.from({ length: 100 }, (_, c) => {
    if (r === 0 || c === 0 || r === 79 || c === 99) return '#';
    if ((r === 76 && c >= 96) || (c === 96 && r >= 76)) return '#';
    if (r % 8 === 4) return c % 50 === (r % 16 === 4 ? 2 : 47) ? '.' : '#';
    return '.';
  }).join(''));
  const world = makeWorld((c) => {
    const yard = c.rooms['lab.yard'];
    c.rooms['lab.city'] = {
      tileset: 'lab', legend: yard.legend, ground, spawns: { start: { x: 24, y: 24 } }, doors: [], triggers: [],
      entities: Array.from({ length: 120 }, (_, i) => ({
        id: `lab.city.e${i}`, name: 'thing', x: 24 + (i % 40) * 32, y: 40 + Math.floor(i / 40) * 384, interact: 'lab.sign.look',
      })),
    };
  });
  const state = playState(world, { room: 'lab.city' });
  const grid = buildCollisionGrid(getRoom(world, 'lab.city'), state, world);
  assert.ok(grid.solid instanceof Uint8Array && grid.cols === 200 && grid.rows === 160);
  const time = (count, act) => {
    act(); // warm up
    const from = process.hrtime.bigint();
    for (let i = 0; i < count; i++) act();
    return Number(process.hrtime.bigint() - from) / 1e6 / count;
  };
  const reachable = time(20, () => assert.deepEqual(findPath(grid, [24, 24], [1500, 1190]).at(-1), [1500, 1190]));
  const sealed = time(20, () => assert.notDeepEqual(findPath(grid, [24, 24], [1570, 1250]).at(-1), [1570, 1250]));
  const tick = time(300, () => step(state, world, move(1, 0)));
  t.diagnostic(`path ${reachable.toFixed(2)} ms, sealed ${sealed.toFixed(2)} ms, tick ${tick.toFixed(3)} ms`);
  // Loose limits that catch a change in complexity, not a slow machine.
  assert.ok(reachable < 100 && sealed < 100 && tick < 5);
});

// --- Playthroughs ----------------------------------------------------------------------------

/** Solve the test yard from the title to the end card using one kind of input. */
function playThrough(world, input) {
  const d = createDriver(world, { input, seed: 11 });
  const act = (id) => { d.interact(id); return d.read(); };
  const use = (item, id) => { d.use(item, id); return d.read(); };
  d.start();
  assert.deepEqual(act('lab.yard.box'), ['Still shut.']);
  act('lab.yard.can');
  act('lab.yard.plug');
  assert.deepEqual(use('lab.can', 'lab.yard.drain'), ['The can is empty.']);
  assert.equal(d.state.equippedItem, 'lab.can', 'a use that reports failure keeps the item in hand');
  use('lab.can', 'lab.yard.tap');
  assert.equal(d.state.equippedItem, null, 'kept in the bag but no longer in hand');
  assert.deepEqual(use('lab.can', 'lab.yard.basin'), ['It all ran out.']);
  use('lab.plug', 'lab.yard.drain');
  use('lab.can', 'lab.yard.tap');
  assert.deepEqual(use('lab.can', 'lab.yard.basin'), ['It holds.']);
  assert.ok(d.state.inventory.includes('lab.can'));
  assert.deepEqual(use('lab.key', 'lab.yard.box'), ['Click.', 'The latch moved.']);
  d.interact('lab.yard.box');
  const saved = d.save;
  // The driver has already spent one cutscene tick letting go of the key.
  const from = d.state.tick - (input === 'keyboard' ? 1 : 0);
  d.read();
  assert.equal(d.state.tick - from, 60 + 60 + 180 + 30 + 60, 'the cutscene keeps exact time');
  assert.notEqual(d.save, saved, 'saved when it ended, not during');
  return d;
}

for (const input of ['keyboard', 'pointer']) {
  test(`the test yard can be finished from the title by ${input} alone, and resumed`, () => {
    const world = makeWorld((c) => { c.start.inventory = ['lab.key']; });
    const d = playThrough(world, input);
    assert.deepEqual([d.state.mode, d.state.screen.overlay], ['play', END_CARD]);
    assert.ok(d.log.every((i) => (input === 'keyboard' ? !i.click : !i.move && !i.interact && !i.inventory && !i.cancel)));

    const dismiss = () => (input === 'keyboard' ? d.press('interact') : d.click(200, 100));
    dismiss();
    assert.equal(d.state.mode, 'play', 'too soon to have been meant');
    d.idle(40);
    dismiss();
    assert.equal(d.state.mode, 'title');
    d.resume();
    d.idle(1);
    assert.equal(d.state.screen.overlay, END_CARD, 'the card comes from the saved flag');
    assert.deepEqual(cameraFor(d.state, world), { x: 96, y: 72 }, 'looking at the authored spot');
    d.idle(40);
    dismiss();
    d.start();
    assert.deepEqual([d.state.mode, d.state.flags, d.state.inventory], ['play', {}, ['lab.key']]);
  });
}

test('replaying the same intents gives the identical state every time', () => {
  const world = makeWorld((c) => { c.start.inventory = ['lab.key']; });
  for (const input of ['keyboard', 'pointer']) {
    const d = playThrough(world, input);
    const state = createState(world, { seed: 11 });
    const events = d.log.flatMap((intents) => step(state, world, intents));
    assert.equal(serialize(state), serialize(d.state));
    assert.deepEqual(events, d.events);
  }
});

test('saving and reloading between any two ticks changes nothing', () => {
  const world = makeWorld((c) => { c.start.inventory = ['lab.key']; });
  const d = playThrough(world, 'pointer');
  let state = createState(world, { seed: 11 });
  for (const intents of d.log) {
    state = deserialize(serialize(state), world);
    step(state, world, intents);
  }
  assert.equal(serialize(state), serialize(d.state));
});

test('Issue #35: tapping the visible interaction prompt interacts instead of walking, while taps outside still walk', () => {
  const world = createWorld(CONTENT);
  const state = playState(world, { room: 'terrace.r00' });
  // Cheryl starts beside Margo's note at (104, 104) facing up; move her to its reach point (104, 88).
  place(state, 104, 88, 'up');
  step(state, world, {});
  assert.equal(state.ui.prompt, "Read Margo's note");
  const pill = promptRect(state.ui.prompt);
  assert.deepEqual(hitTestUI(192, 201, state, world), { area: 'prompt', rect: pill });
  assert.equal(hitTestUI(pill.x - 4, 201, state, world), null);

  // Tapping the middle of the prompt (192, 201) opens the note and does not start a walk south.
  step(state, world, { click: { x: 192, y: 201 } });
  assert.equal(state.mode, 'script');
  assert.equal(state.path, null);
  assert.equal(state.cheryl.y, 88);

  // Tapping outside the prompt pill still walks Cheryl normally.
  const s2 = playState(world, { room: 'terrace.r00' });
  place(s2, 104, 88, 'up');
  step(s2, world, {});
  assert.equal(s2.ui.prompt, "Read Margo's note");
  step(s2, world, { click: { x: pill.x - 20, y: 201 } });
  assert.equal(s2.mode, 'play');
  assert.ok(s2.path && s2.path.points.length > 0, 'tap outside prompt pill starts a walk');
});

test('Issue #36: unlatched cold-box is tappable across its drawn lid and front, and from the stairs prompt', () => {
  const world = createWorld(CONTENT);
  const unlatched = () => {
    const state = playState(world, { room: 'terrace.r00' });
    Object.assign(state.flags, {
      'terrace.got_stopper': true, 'terrace.got_can': true, 'terrace.got_shears': true,
      'terrace.got_key': true, 'terrace.pulley_freed': true, 'terrace.coldbox_padlock_open': true,
      'terrace.basin_plugged': true, 'terrace.basin_filled': true, 'terrace.coldbox_unlatched': true,
    });
    return state;
  };

  // Standing on the stairs (camera clamped at 64, 104): drawn lid is y=97..106, front is y=107..121.
  for (const [sx, sy] of [[288, 97], [288, 102], [288, 114], [287, 121]]) {
    const state = unlatched();
    place(state, 340, 232, 'up');
    step(state, world, {});
    assert.equal(state.ui.prompt, 'Lift Garden cold-box');
    step(state, world, { click: { x: sx, y: sy } });
    assert.equal(state.path?.target, 'terrace.r00.garden_coldbox', `tap (${sx},${sy}) targets cold-box`);
    for (let i = 0; i < 200 && state.mode === 'play'; i++) step(state, world, {});
    assert.equal(state.mode, 'script', `tap (${sx},${sy}) reaches and triggers lift`);
  }

  // When Cheryl is north of the box (cam.y=70), tapping the lid & front at (288,131..139) lifts it.
  for (const [sx, sy] of [[288, 131], [288, 136], [287, 139]]) {
    const state = unlatched();
    place(state, 340, 178, 'down');
    step(state, world, {});
    step(state, world, { click: { x: sx, y: sy } });
    assert.equal(state.path?.target, 'terrace.r00.garden_coldbox', `north view tap (${sx},${sy}) targets cold-box`);
    for (let i = 0; i < 120 && state.mode === 'play'; i++) step(state, world, {});
    assert.equal(state.mode, 'script', `north view tap (${sx},${sy}) triggers lift`);
  }

  // Standing on the stairs, tapping the visible Lift prompt pill also lifts immediately.
  const viaPrompt = unlatched();
  place(viaPrompt, 340, 232, 'up');
  step(viaPrompt, world, {});
  assert.equal(viaPrompt.ui.prompt, 'Lift Garden cold-box');
  step(viaPrompt, world, { click: { x: 192, y: 201 } });
  assert.equal(viaPrompt.mode, 'script');

  // When still locked, the padlock body (y=201..221) resolves to coldbox_padlock while the left half hits garden_coldbox.
  const locked = playState(world, { room: 'terrace.r00' });
  assert.equal(targetAt(locked, world, 360, 218)?.id, 'terrace.r00.coldbox_padlock');
  assert.equal(targetAt(locked, world, 340, 204)?.id, 'terrace.r00.garden_coldbox');
});

test('Issue #33: notebookLines supports dynamic note.states while preserving plain notes', () => {
  const world = makeWorld((c) => {
    c.notes['lab.dynamic'] = {
      text: 'Base lead text.',
      states: [
        { when: { flag: 'lab.stage2' }, text: 'Stage two lead text.' },
        { when: { flag: 'lab.stage1' }, text: 'Stage one lead text.' },
      ],
    };
    c.notes['lab.plain'] = { text: 'Plain lead text.' };
  });
  const state = playState(world);
  state.notebook = [{ id: 'lab.plain', done: false }, { id: 'lab.dynamic', done: false }];

  assert.equal(noteText(world.notes['lab.dynamic'], state, world), 'Base lead text.');
  assert.ok(notebookLines(state, world).some((r) => r.text === 'Base lead text.'));
  assert.ok(notebookLines(state, world).some((r) => r.text === 'Plain lead text.'));

  state.flags['lab.stage1'] = true;
  assert.equal(noteText(world.notes['lab.dynamic'], state, world), 'Stage one lead text.');
  assert.ok(notebookLines(state, world).some((r) => r.text === 'Stage one lead text.'));

  // First matching state wins when multiple conditions hold.
  state.flags['lab.stage2'] = true;
  assert.equal(noteText(world.notes['lab.dynamic'], state, world), 'Stage two lead text.');
  assert.ok(notebookLines(state, world).some((r) => r.text === 'Stage two lead text.'));
});

test('Issue #32: visitedRooms tracks room changes and stays save-compatible with legacy saves', () => {
  const world = createWorld(CONTENT);
  const state = playState(world, { room: 'selenostat.u01' });
  assert.deepEqual(state.visitedRooms, ['selenostat.u01']);
  changeRoom({ state, world, events: [] }, 'selenostat.u02', 'from_u01');
  changeRoom({ state, world, events: [] }, 'selenostat.u01', 'from_u02');
  assert.deepEqual(state.visitedRooms, ['selenostat.u01', 'selenostat.u02']);

  // Persists across serialize/deserialize.
  const reloaded = deserialize(serialize(state), world);
  assert.deepEqual(reloaded.visitedRooms, ['selenostat.u01', 'selenostat.u02']);

  // Legacy saves without visitedRooms still load cleanly and seed visitedRooms with currentRoom.
  const raw = JSON.parse(serialize(state));
  delete raw.visitedRooms;
  const legacy = deserialize(JSON.stringify(raw), world);
  assert.ok(legacy);
  assert.deepEqual(legacy.visitedRooms, ['selenostat.u01']);
});

test('Issue #53: tapping an unreachable entity runs outOfReach (array, line string, script id, or default) and shows truthful prompts', () => {
  // Default line, literal line string, and script array in a synthetic room with a sealed alcove.
  const world = makeWorld((c) => {
    const yard = c.rooms['lab.yard'];
    yard.ground = yard.ground.map((row, r) => (r === 4 ? '#'.repeat(30) : row));
    yard.entities.push(
      { id: 'lab.yard.plain_far', name: 'High shelf', verb: 'Take', x: 80, y: 32, solid: true, interact: 'lab.sign.look' },
      { id: 'lab.yard.str_far', name: 'High crank', verb: 'Turn', x: 160, y: 32, solid: true, interact: 'lab.sign.look', outOfReach: 'Way up on the ledge.' },
      {
        id: 'lab.yard.arr_far', name: 'High plate', verb: 'Read', x: 240, y: 32, solid: true, interact: 'lab.sign.look',
        outOfReach: [{ set: 'lab.tried_far' }, { say: 'Cannot reach it from down here.' }],
      },
    );
  });
  for (const [id, x, expectedLine, expectedPrompt] of [
    ['lab.yard.plain_far', 80, 'Too far to reach from here.', 'Look at High shelf'],
    ['lab.yard.str_far', 160, 'Way up on the ledge.', 'Look at High crank'],
    ['lab.yard.arr_far', 240, 'Cannot reach it from down here.', 'Look at High plate'],
  ]) {
    const state = playState(world);
    place(state, x, 120, 'up');
    const cam = cameraFor(state, world);
    const screen = { x: x - cam.x, y: 32 - cam.y };
    step(state, world, { hover: screen });
    assert.equal(state.ui.prompt, expectedPrompt, `${id} hover prompt is truthful`);
    step(state, world, { click: screen });
    assert.equal(state.path?.outOfReach, id);
    for (let i = 0; i < 200 && state.mode === 'play'; i++) step(state, world, {});
    assert.equal(state.mode, 'script', `${id} never ends in silent standstill`);
    assert.equal(state.script.dialog.pages.flat().join(' '), expectedLine);
    // Survives save/reload mid-dialog.
    assert.ok(deserialize(serialize(state), world));
    // Tapping a second time while already standing at the nearest reachable tile still responds.
    while (state.mode === 'script') step(state, world, { interact: true });
    const cam2 = cameraFor(state, world);
    step(state, world, { click: { x: x - cam2.x, y: 32 - cam2.y } });
    assert.equal(state.mode, 'script', `${id} responds even when already on nearest tile`);
    assert.equal(state.script.dialog.pages.flat().join(' '), expectedLine);
    if (id === 'lab.yard.arr_far') assert.equal(state.flags['lab.tried_far'], true);
  }
});

test('hover reachability follows door conditions while Cheryl and the pointer stay still', () => {
  const world = makeWorld((c) => {
    const yard = c.rooms['lab.yard'];
    yard.ground = yard.ground.map((row, r) => (r === 4 ? '#'.repeat(30) : row));
    yard.entities.push({
      id: 'lab.yard.shelf', name: 'High shelf', verb: 'Take', x: 80, y: 32, solid: true, interact: 'lab.sign.look',
    });
    yard.doors.push({
      id: 'lab.yard.gate', rect: [80, 64, 16, 16], to: 'lab.hall', spawn: 'south',
      when: { all: [{ flag: 'lab.gate_open' }, { control: 'lab.dial', equals: 'right' }, { item: 'lab.key' }] },
    });
  });
  const state = playState(world);
  place(state, 80, 120, 'up');
  const cam = cameraFor(state, world);
  const hover = { x: 80 - cam.x, y: 32 - cam.y };
  state.flags['lab.gate_open'] = true;
  state.controls['lab.dial'] = 'right';
  state.inventory = ['lab.key'];
  const check = (prompt) => {
    step(state, world, { hover });
    assert.equal(state.ui.hoverTarget, 'lab.yard.shelf');
    assert.equal(state.ui.prompt, prompt);
  };
  check('Take High shelf');
  check('Take High shelf');
  state.flags['lab.gate_open'] = false;
  check('Look at High shelf');
  state.flags['lab.gate_open'] = true;
  check('Take High shelf');
  state.controls['lab.dial'] = 'left';
  check('Look at High shelf');
  state.controls['lab.dial'] = 'right';
  check('Take High shelf');
  state.inventory[0] = 'lab.can';
  check('Look at High shelf');
  state.inventory[0] = 'lab.key';
  check('Take High shelf');
});

test('Issue #53: tapping U01 raised-deck entities from the lower floor gives the folded-ladder clue and truthful prompts', () => {
  const world = createWorld(CONTENT);
  const deckTargets = [
    ['selenostat.u01.telemetry_card', [312, 62], 'Look at Telemetry card', 'Pick up Telemetry card'],
    ['selenostat.u01.vane_log_1', [360, 40], 'Look at Engraved plate', 'Read Engraved plate'],
    ['selenostat.u01.mezz_ladder', [384, 116], 'Look at Folded ladder', 'Kick Folded ladder'],
  ];

  // From the lower floor while the ladder is still folded up.
  for (const [id, [wx, wy], lowerPrompt] of deckTargets) {
    const state = playState(world, { room: 'selenostat.u01', spawn: 'from_p1' });
    Object.assign(state.flags, { 'calavero.first_descent_seen': true, 'selenostat.bottle_seen': true });
    place(state, 360, 168, 'up');
    const cam = cameraFor(state, world);
    const click = { x: wx - cam.x, y: wy - cam.y };
    assert.equal(targetAt(state, world, wx, wy)?.id, id);
    step(state, world, { hover: click });
    assert.equal(state.ui.prompt, lowerPrompt, `${id} does not show misleading verb from lower floor`);
    step(state, world, { click });
    for (let i = 0; i < 200 && state.mode === 'play'; i++) step(state, world, {});
    assert.equal(state.mode, 'script', `${id} tap never stops silently`);
    assert.match(state.script.dialog.pages.flat().join(' '), /folding ladder, folded\. The catch is up on the deck/);
  }

  // From the mezzanine deck (dropped from P5), the same objects are reachable and keep their real prompts.
  for (const [id, [wx, wy], , deckPrompt] of deckTargets) {
    const state = playState(world, { room: 'selenostat.u01', spawn: 'from_p5' });
    Object.assign(state.flags, { 'calavero.first_descent_seen': true, 'selenostat.bottle_seen': true });
    const cam = cameraFor(state, world);
    step(state, world, { hover: { x: wx - cam.x, y: wy - cam.y } });
    assert.equal(state.ui.prompt, deckPrompt, `${id} keeps real action prompt from mezzanine`);
  }
});

test('Issue #48: bottom choice bar fits 2 to 6 choices cleanly below y=140 with keyboard and pointer controls', () => {
  const cases = [
    ['(Aim at Auxiliary Power Relay)', '(Step back)'],
    ['Left', 'Center', 'Right'],
    ['Left', 'Center', 'Right', '(Step back)'],
    ['Outer Ring (Moon): 28 DEG SW', 'Middle Ring (Chord): III-I-IV', 'Inner Ring (Arch): 30 BAR', '(Step back)'],
    ['Detent 1 (Far Landward)', 'Detent 2 (Mid Landward)', 'Detent 3 (Harbor Horizon)', 'Detent 4 (Far Seaward)', '(Step back)'],
    ['Notch I', 'Notch II', 'Notch III', 'Notch IV', 'Notch V', '(Step back)'],
  ];
  for (const labels of cases) {
    const world = makeWorld((c) => {
      c.scripts['lab.bottom'] = [
        { say: 'Prompt line.' },
        {
          layout: 'bottom',
          choice: labels.map((text, i) => ({
            text, cancel: i === labels.length - 1, then: [{ set: 'lab.picked', value: i }],
          })),
        },
      ];
    });
    const open = () => {
      const state = playState(world);
      startScript({ state, world, events: [] }, 'lab.bottom');
      step(state, world, { interact: true });
      step(state, world, { interact: true });
      return state;
    };
    const state = open();
    assert.equal(state.script.dialog, null, 'dialog clears so upper screen stays unobstructed');
    const rects = choiceRects(state);
    assert.equal(rects.length, labels.length);
    rects.forEach((a, i) => {
      assert.ok(a.y >= 140, `${labels.length} options: y=${a.y} leaves upper 140px clear`);
      assert.ok(a.x >= 0 && a.x + a.w <= 384 && a.y + a.h <= 216, `${labels[i]} inside screen`);
      assert.ok(a.w >= 20 && a.h >= 20, `${labels[i]} touch target`);
      assert.ok(measureText(labels[i]) <= a.w - 24, `${labels[i]} zero truncation`);
      for (const b of rects.slice(i + 1)) {
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'zero overlap');
      }
    });
    // Pointer tap selects each option.
    for (let i = 0; i < labels.length; i++) {
      const s = open();
      step(s, world, center(rects[i]));
      assert.equal(s.flags['lab.picked'], i);
    }
    // Esc selects the cancel option.
    const esc = open();
    step(esc, world, { cancel: true });
    assert.equal(esc.flags['lab.picked'], labels.length - 1);
  }

  // Keyboard navigation on 5-option 2x3 Belfry layout: Down from Detent 4 (index 3) reaches (Step back) (index 4).
  const belfryWorld = makeWorld((c) => {
    c.scripts['lab.five'] = [{
      layout: 'bottom',
      choice: ['Detent 1 (Far Landward)', 'Detent 2 (Mid Landward)', 'Detent 3 (Harbor Horizon)', 'Detent 4 (Far Seaward)', '(Step back)']
        .map((text, i) => ({ text, cancel: i === 4, then: [{ set: 'lab.picked', value: i }] })),
    }];
  });
  const s = playState(belfryWorld);
  startScript({ state: s, world: belfryWorld, events: [] }, 'lab.five');
  step(s, belfryWorld, move(1, 0)); step(s, belfryWorld, {}); // 0 -> 1
  step(s, belfryWorld, move(0, 1)); step(s, belfryWorld, {}); // 1 -> 3
  assert.equal(s.script.choice.cursor, 3);
  step(s, belfryWorld, move(0, 1)); step(s, belfryWorld, {}); // 3 -> 4 ((Step back))
  assert.equal(s.script.choice.cursor, 4);
  step(s, belfryWorld, { interact: true });
  assert.equal(s.flags['lab.picked'], 4);
});

test('Issue #48: Esc on Next-Door Neighbor never picks a substantive dialogue choice', () => {
  const world = createWorld(CONTENT);
  for (const afterAct0 of [false, true]) {
    const state = playState(world, { room: 'terrace.r00' });
    if (afterAct0) state.flags['terrace.act0_complete'] = true;
    place(state, 232, 40, 'up');
    step(state, world, { interact: true });
    while (state.mode === 'script' && !state.script.choice) step(state, world, { interact: true });
    assert.ok(state.script.choice);
    const before = JSON.stringify(state.script.choice);
    step(state, world, { cancel: true });
    assert.equal(state.mode, 'script', 'does not silently pick an answer');
    assert.equal(JSON.stringify(state.script.choice), before);
  }
});

test('Issue #45 hook: examining an item with examineFlag in the satchel sets state.flags[examineFlag]', () => {
  const world = makeWorld((c) => {
    c.items['lab.envelope'] = {
      name: 'Brass Envelope', icon: 'key', look: 'Stamped MERIDIAN.', examineFlag: 'lab.envelope_read',
    };
    c.start.inventory = ['lab.envelope', 'lab.can'];
  });

  // Keyboard navigation to the item and pausing/closing on it sets examineFlag,
  // while merely passing across it to another slot does not.
  const k = playState(world);
  step(k, world, { inventory: true });
  assert.equal(k.ui.invCursor, 1, 'opens on newest item (lab.can)');
  assert.equal(k.flags['lab.envelope_read'], undefined);
  step(k, world, move(-1, 0));
  assert.equal(k.ui.invCursor, 0);
  step(k, world, { cancel: true });
  assert.equal(k.flags['lab.envelope_read'], true);

  // Pointer tap on the slot sets examineFlag.
  const p = playState(world);
  step(p, world, { inventory: true });
  assert.equal(p.flags['lab.envelope_read'], undefined);
  step(p, world, center(inventorySlotRect(0)));
  assert.equal(p.flags['lab.envelope_read'], true);

  // Opening the satchel when the item is the newest/default item does not set examineFlag
  // if the player immediately arrows away to grab something else, but DOES set it if they
  // close, confirm, or switch to the notebook while still looking at it.
  const newest = makeWorld((c) => {
    c.items['lab.envelope'] = {
      name: 'Brass Envelope', icon: 'key', look: 'Stamped MERIDIAN.', examineFlag: 'lab.envelope_read',
    };
    c.start.inventory = ['lab.can', 'lab.envelope'];
  });
  const skip = playState(newest);
  step(skip, newest, { inventory: true });
  assert.equal(skip.flags['lab.envelope_read'], undefined, 'not set on initial open');
  step(skip, newest, move(-1, 0));
  step(skip, newest, { interact: true });
  assert.equal(skip.flags['lab.envelope_read'], undefined, 'moving away to another item does not mark it read');

  const o = playState(newest);
  step(o, newest, { inventory: true });
  step(o, newest, { notebook: true });
  assert.equal(o.flags['lab.envelope_read'], true, 'reading newest item then opening notebook marks it read');
});
