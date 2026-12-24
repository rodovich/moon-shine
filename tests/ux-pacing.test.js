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

  assert.doesNotMatch(serialize(state), /notices|toast|Got:/);
  assert.deepEqual(deserialize(serialize(state), world).notices, { toasts: [], pulse: {}, tapGrace: 0 });
  assert.deepEqual(deserialize(JSON.stringify(state), world).notices, { toasts: [], pulse: {}, tapGrace: 0 });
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
  step(late, world, { click: { x: 192, y: 201 } });
  assert.equal(late.mode, 'script', 'a deliberate tap on the prompt still works');

  // The key is never ambiguous, so it has no grace to wait out.
  const keyed = closed();
  step(keyed, world, {});
  step(keyed, world, { interact: true });
  assert.equal(keyed.mode, 'script');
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
