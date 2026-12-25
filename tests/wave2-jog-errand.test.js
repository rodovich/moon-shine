// Issue #54, findings 2 and 4: a jog by double-tapping a direction, and the coil that Cheryl pulls out herself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { createInput, keyDown, keyUp, pointerDown, releaseKeys, takeIntents } from '../src/engine/input.js';
import { step } from '../src/engine/simulation.js';
import { createState, random } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { PALETTES } from '../src/gfx/palette.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, pullCoil, use, walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });
const { buildCollisionGrid, currentRoom, findEntity, isBodyFree, isDoorOpen, isOnStairs, rectCenter } = worldModule;
const world = worldModule.createWorld(CONTENT);

// --- The jog -------------------------------------------------------------------------------

/** A keyboard: `down` and `up` press and let go, and `ticks` lets time pass and returns the last intents. */
function keyboard() {
  const input = createInput();
  const ticks = (n = 1) => { let last; for (let i = 0; i < n; i++) last = takeIntents(input); return last; };
  const down = (code, more = {}) => keyDown(input, { code, ...more });
  const up = (code) => keyUp(input, code);
  const tap = (code, held = 3) => { down(code); ticks(held); up(code); };
  return { input, ticks, down, up, tap };
}

test('a direction pressed twice within 20 ticks and held asks for a jog, by arrows, by letters or by one of each', () => {
  for (const [first, second] of [['ArrowUp', 'ArrowUp'], ['ArrowDown', 'ArrowDown'], ['ArrowLeft', 'ArrowLeft'],
    ['ArrowRight', 'ArrowRight'], ['KeyW', 'KeyW'], ['KeyA', 'KeyA'], ['KeyS', 'KeyS'], ['KeyD', 'KeyD'], ['ArrowRight', 'KeyD']]) {
    for (const [gap, run] of [[4, true], [20, true], [21, false]]) {
      const k = keyboard();
      k.down(first);
      assert.equal(k.ticks(3).run, false, 'one press walks');
      k.up(first);
      k.ticks(gap - 3);
      k.down(second);
      assert.equal(k.ticks().run, run, `${first} ${second} after ${gap}`);
      assert.equal(k.ticks(200).run, run, 'for as long as it is held');
      k.up(second);
      assert.equal(k.ticks().run, false);
    }
  }
});

test('a jog lasts through any steering and ends when the last movement key is up', () => {
  const k = keyboard();
  k.tap('ArrowRight');
  k.down('ArrowRight');
  k.ticks(30);
  k.down('ArrowDown');
  assert.deepEqual([k.ticks().run, k.ticks().move], [true, { x: 1, y: 1 }]);
  k.up('ArrowRight');
  assert.deepEqual([k.ticks(30).run, k.ticks().move], [true, { x: 0, y: 1 }]);
  k.down('KeyA');
  k.up('ArrowDown');
  assert.deepEqual([k.ticks(30).run, k.ticks().move], [true, { x: -1, y: 0 }]);
  k.up('KeyA');
  k.down('KeyA');
  assert.equal(k.ticks().run, false, 'let go and pressed once is a walk');
});

test('nothing else asks for a jog: Shift, key repeat, two directions, two keys at once, a lost window or a click', () => {
  const none = (what, act) => {
    const k = keyboard();
    act(k);
    assert.equal(k.ticks(5).run, false, what);
  };
  none('Shift held', (k) => {
    for (const code of ['ShiftLeft', 'ShiftRight']) assert.deepEqual(k.down(code, { shiftKey: true }), { handled: false, mute: false });
    k.down('ArrowRight', { shiftKey: true });
  });
  none('Shift double-tapped', (k) => { k.down('ArrowRight'); k.ticks(20); k.tap('ShiftLeft'); k.tap('ShiftLeft'); });
  none('repeat', (k) => { k.down('ArrowRight'); for (let i = 0; i < 9; i++) { k.ticks(2); k.down('ArrowRight', { repeat: true }); } });
  none('another direction', (k) => { k.tap('ArrowRight'); k.down('ArrowUp'); });
  none('one between', (k) => { k.tap('ArrowRight', 1); k.tap('ArrowUp', 1); k.down('ArrowRight'); });
  none('an arrow and its letter together', (k) => { k.down('ArrowRight'); k.ticks(2); k.down('KeyD'); });
  none('focus lost between', (k) => { k.tap('ArrowRight'); releaseKeys(k.input); k.down('ArrowRight'); });
  none('focus lost in a jog', (k) => { k.tap('ArrowRight'); k.down('ArrowRight'); k.ticks(); releaseKeys(k.input); k.down('ArrowUp'); });
  none('opposite keys go nowhere', (k) => { k.tap('ArrowRight'); k.down('ArrowRight'); k.down('ArrowLeft'); });

  const k = keyboard();
  k.tap('ArrowRight');
  k.down('ArrowRight');
  pointerDown(k.input, 100, 100, 1000);
  assert.equal(k.ticks().run, false, 'a single click is a walk whatever is held');
  assert.equal(k.ticks().run, true);
});

const flags = () => ({ 'calavero.arrival_seen': true, 'calavero.first_descent_seen': true });
function inCity(x, y) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: CITY, flags: flags() });
  Object.assign(state.cheryl, { x, y });
  state.insideTriggers = currentRoom(state, world).triggers.map(({ id }) => id);
  return state;
}

/** Every open place in the city, on a coarse mesh, that has `reach` pixels clear both ways and is all stairs or all flat. */
function clearings(onStairs, reach) {
  const probe = inCity(0, 0);
  const grid = buildCollisionGrid(currentRoom(probe, world), probe, world);
  const found = [];
  for (let y = 40; y < 1100; y += 8) {
    for (let x = 40; x < 1500; x += 8) {
      const isOpen = [0, 0.25, 0.5, 0.75, 1].every((t) => [0, 0.25, 0.5, 0.75, 1].every((u) => (
        isBodyFree(grid, x + reach * t, y + reach * u) && isOnStairs(probe, world, x + reach * t, y + reach * u) === onStairs)));
      if (isOpen) found.push([x, y]);
    }
  }
  return found;
}

test('by keys she jogs the city at the pace of a double-tap, and a single press walks as it always has', () => {
  for (const [onStairs, walk, jog] of [[false, [1.875, 1.3125], [2.5, 1.75]], [true, [1.4375, 1], [1.875, 1.3125]]]) {
    const [spot] = clearings(onStairs, onStairs ? 24 : 40);
    assert.ok(spot, `room to run, stairs ${onStairs}`);
    for (const [run, [straight, diagonal]] of [[false, walk], [true, jog]]) {
      for (const [move, speed] of [[{ x: 1, y: 0 }, straight], [{ x: 0, y: 1 }, straight], [{ x: 1, y: 1 }, diagonal]]) {
        const state = inCity(...spot);
        for (let i = 0; i < 12; i++) step(state, world, { move, run });
        assert.deepEqual([state.cheryl.x - spot[0], state.cheryl.y - spot[1]], [move.x * speed * 12, move.y * speed * 12], `run ${run}`);
        assert.equal(state.cheryl.moveTicks, run ? 18 : 12, 'three steps for two');
      }
      assert.ok(diagonal * Math.SQRT2 <= straight, 'no gain in zigzags');
    }
  }
});

/** Play in any room, before or after the Change. */
function inRoom(room, cityPhase) {
  const state = createState(world, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase, flags: flags() });
  state.insideTriggers = currentRoom(state, world).triggers.map(({ id }) => id);
  return state;
}
const PLACES = Object.keys(world.rooms).flatMap((room) => ['normal', 'changed'].map((phase) => [room, phase]));

/** Every open place in a room, on a coarse mesh. */
function openSpots(base) {
  const room = currentRoom(base, world);
  const grid = buildCollisionGrid(room, base, world);
  const found = [];
  for (let y = 12; y < room.ground.length * 16; y += 8) {
    for (let x = 12; x < room.ground[0].length * 16; x += 8) if (isBodyFree(grid, x, y)) found.push([x, y]);
  }
  return { grid, found };
}

test('from real key presses, a double-tapped arrow jogs in every room and a single press walks', () => {
  for (const [room, phase] of PLACES) {
    const base = inRoom(room, phase);
    const { grid, found } = openSpots(base);
    const run = Array.from({ length: 33 }, (_, i) => i - 8);
    const isByDoor = (x, y) => currentRoom(base, world).doors.some(({ rect: [l, t, w, h] }) => x > l - 16 && x < l + w + 16 && y > t - 16 && y < t + h + 16);
    const spot = found.find(([x, y]) => run.every((dx) => (
      isBodyFree(grid, x + dx, y) && !isOnStairs(base, world, x + dx, y) && !isByDoor(x + dx, y))));
    assert.ok(spot, `room to run in ${room}`);
    const farBy = (press) => {
      const state = structuredClone(base);
      [state.cheryl.x, state.cheryl.y] = spot;
      const k = keyboard();
      press(k);
      for (let i = 0; i < 8; i++) step(state, world, takeIntents(k.input));
      assert.equal(state.currentRoom, room);
      return state.cheryl.x - spot[0];
    };
    assert.equal(farBy((k) => k.down('ArrowRight')), room === CITY ? 15 : 12, `${room} ${phase}: a walk`);
    assert.equal(farBy((k) => { k.tap('ArrowRight'); k.down('ArrowRight'); }), room === CITY ? 20 : 18, `${room} ${phase}: a jog`);
  }
});

test('jogging by keys in every other room never puts her inside a wall, and no doorway is overshot', () => {
  const dice = { rng: 56 };
  const pick = (n) => Math.floor(random(dice) * n);
  let fast = 0;
  let entered = 0;
  for (const [room, phase] of PLACES.filter(([id]) => id !== CITY)) {
    const base = inRoom(room, phase);
    const { grid, found } = openSpots(base);
    for (let i = 0; i < 12; i++) {
      const state = structuredClone(base);
      [state.cheryl.x, state.cheryl.y] = found[pick(found.length)];
      for (let leg = 0; leg < 3; leg++) {
        const move = { x: pick(3) - 1, y: pick(3) - 1 };
        for (let t = 0; t < 40 && state.mode === 'play' && state.currentRoom === room; t++) {
          const { x, y } = state.cheryl;
          step(state, world, { move, run: true });
          if (state.currentRoom !== room) break;
          if (Math.max(Math.abs(state.cheryl.x - x), Math.abs(state.cheryl.y - y)) === 2.25) fast++;
          const now = buildCollisionGrid(currentRoom(state, world), state, world, worldModule.isWalker);
          assert.ok(isBodyFree(now, state.cheryl.x, state.cheryl.y), `${room}: free at ${state.cheryl.x},${state.cheryl.y}`);
        }
      }
    }
    for (const door of currentRoom(base, world).doors.filter((candidate) => isDoorOpen(candidate, base, world))) {
      const [cx, cy] = rectCenter(door.rect);
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const at = (back) => [cx - dx * back, cy - dy * back];
        if (!Array.from({ length: 25 }, (_, back) => back).every((back) => isBodyFree(grid, ...at(back)))) continue;
        const state = structuredClone(base);
        [state.cheryl.x, state.cheryl.y] = at(24);
        for (let i = 0; i < 40 && state.currentRoom === room; i++) step(state, world, { move: { x: dx, y: dy }, run: true });
        assert.equal(state.currentRoom, door.to, door.id);
        entered++;
      }
    }
  }
  assert.ok(fast > 400, `${fast} ticks at full pace`);
  assert.ok(entered >= 4, `${entered} runs through a door`);
});

test('from real key presses, Shift and an arrow walk, and a double-tapped arrow jogs', () => {
  const [spot] = clearings(false, 80);
  const farBy = (press) => {
    const state = inCity(...spot);
    const k = keyboard();
    press(k, () => step(state, world, takeIntents(k.input)));
    const { x } = state.cheryl;
    for (let i = 0; i < 16; i++) step(state, world, takeIntents(k.input));
    return state.cheryl.x - x;
  };
  assert.equal(farBy((k) => k.down('ArrowRight')), 30);
  assert.equal(farBy((k) => { k.down('ShiftLeft', { shiftKey: true }); k.down('ArrowRight', { shiftKey: true }); }), 30);
  assert.equal(farBy((k, tick) => { k.down('ArrowRight'); tick(); k.up('ArrowRight'); tick(); k.down('ArrowRight'); }), 40);
});

test('jogging by keys all over Calavero never puts her inside a wall or a walker', () => {
  const dice = { rng: 54 };
  const pick = (n) => Math.floor(random(dice) * n);
  const spots = clearings(false, 8);
  let fast = 0;
  for (let i = 0; i < 45; i++) {
    const state = inCity(...spots[pick(spots.length)]);
    for (let leg = 0; leg < 3; leg++) {
      const move = { x: pick(3) - 1, y: pick(3) - 1 };
      for (let t = 0; t < 40 && state.mode === 'play' && state.currentRoom === CITY; t++) {
        const { x, y } = state.cheryl;
        step(state, world, { move, run: true });
        if (state.currentRoom !== CITY) break;
        const moved = Math.max(Math.abs(state.cheryl.x - x), Math.abs(state.cheryl.y - y));
        assert.ok(moved <= 2.5);
        if (moved === 2.5) fast++;
        const grid = buildCollisionGrid(currentRoom(state, world), state, world, worldModule.isWalker);
        assert.ok(isBodyFree(grid, state.cheryl.x, state.cheryl.y), `free at ${state.cheryl.x},${state.cheryl.y}`);
      }
    }
  }
  assert.ok(fast > 400, `${fast} ticks at full pace`);
});

test('she jogs into every open doorway of the city, from up to 4 px off its middle, and none is overshot', () => {
  let entered = 0;
  const base = inCity(0, 0);
  Object.assign(base.flags, { 'calavero.p1_bakery_open': true, 'selenostat.p3_pipefitter_open': true });
  const grid = buildCollisionGrid(currentRoom(base, world), base, world);
  for (const door of currentRoom(base, world).doors.filter((candidate) => isDoorOpen(candidate, base, world))) {
    const [cx, cy] = rectCenter(door.rect);
    let tried = 0;
    let through = 0;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      // A clear run up of 24 px, straight at the middle of the door.
      const at = (back, off = 0) => [cx - dx * back + dy * off, cy - dy * back + dx * off];
      if (!Array.from({ length: 25 }, (_, back) => back).every((back) => isBodyFree(grid, ...at(back)))) continue;
      for (const off of [-4, -2, 0, 2, 4]) {
        if (!isBodyFree(grid, ...at(24, off))) continue;
        const state = structuredClone(base);
        [state.cheryl.x, state.cheryl.y] = at(24, off);
        for (let i = 0; i < 40 && state.currentRoom === CITY; i++) step(state, world, { move: { x: dx, y: dy }, run: true });
        tried++;
        if (state.currentRoom === door.to) through++;
      }
    }
    assert.equal(through, tried, `${door.id}: ${through} of ${tried}`);
    entered += through;
  }
  assert.ok(entered >= 10, `${entered} runs through a door`);
});

test('the help page gives the jog in the same words for both hands, inside the panel', () => {
  const draw = (mode) => {
    const state = Object.assign(inCity(680, 480), { mode });
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, state, world, { ...createViewState(), room: CITY, bannerTick: -999 });
    return s.ctx;
  };
  const { x, y } = layout.UI_LAYOUT.help.panel;
  const row = y + 26 + 14;
  const help = draw('help');
  const ink = (from, w) => {
    const { data } = help.getImageData(from, row, w, 12);
    return Array.from({ length: w * 12 }, (_, i) => data[i * 4] > 200 && data[i * 4 + 1] > 200);
  };
  const [keys, touch] = [ink(x + 118, 84), ink(x + 206, 84)];
  assert.ok(keys.filter(Boolean).length > 60);
  assert.deepEqual(keys, touch);
  const lastColumn = Math.max(...keys.flatMap((on, i) => (on ? [i % 84] : [])));
  assert.ok(lastColumn < 80, `it ends at ${lastColumn}, clear of the next column`);
});

// --- The barber's coil ---------------------------------------------------------------------

const COIL = N + 'copper_coil';
const MIRROR = C + 'barber_mirror';
const start = (input, more = {}) => {
  const d = createDriver(world, { room: CITY, spawn: 'from_p3', input, startMode: 'play' });
  Object.assign(d.state.flags, flags(), more);
  return d;
};
const shown = (d) => propsFor(findEntity(d.state, world, MIRROR), d.state)[0];

for (const input of ['keyboard', 'pointer']) {
  test(`the barber offers the coil and points at the radio, and Cheryl pulls it out, by ${input}`, () => {
    const d = start(input);
    assert.match(walkThrough(d, N + 'barber'), /in a mood.*tonic.*pry that singing coil out without losing an eyebrow/);
    assert.ok(!d.state.inventory.includes(COIL), 'he does not hand it over');
    const again = walkThrough(d, N + 'barber');
    assert.match(again, /The radio, behind the shears/);
    assert.doesNotMatch(again, /tonic/);
    assert.equal(findEntity(d.state, world, MIRROR).name, "Barber's radio");
    assert.equal(walkThrough(d, MIRROR), "Well! First time they've faced south since April!");
    assert.deepEqual([d.state.inventory.filter((id) => id === COIL).length, d.state.flags[N + 'coil_taken']], [1, true]);
    assert.match(walkThrough(d, MIRROR), /scissors are resting/);
    assert.match(walkThrough(d, N + 'barber'), /They go where I point them/);
    assert.equal(d.state.inventory.filter((id) => id === COIL).length, 1);
  });

  test(`straight to the radio works too, with his leave, even with something in hand, by ${input}`, () => {
    const d = start(input, { [N + 'felt_mat_placed']: true });
    d.state.inventory.push('terrace.pruning_shears');
    assert.match(use(d, 'terrace.pruning_shears', MIRROR), /religious conviction.*it's yours.*faced south since April/);
    assert.ok(d.state.inventory.includes(COIL));
    use(d, COIL, N + 'nina');
    assert.equal(d.state.flags[N + 'p2_tower_chute_open'], true);
  });
}

test('the shears strain at the radio, rattle at each tug, and are all home on the rack at once', () => {
  const d = start('keyboard');
  walkThrough(d, N + 'barber');
  assert.equal(shown(d).name, 'barber_mirror');
  d.interact(MIRROR);
  d.events.length = 0;
  const seen = [];
  let ticks = 0;
  for (; !d.state.script?.dialog; ticks++) {
    assert.ok(ticks < 150);
    const { name, frame } = shown(d);
    if (seen.at(-1) !== `${name} ${frame}`) seen.push(`${name} ${frame}`);
    assert.equal(d.state.inventory.includes(COIL), !/tug/.test(name), 'the coil comes with the snap');
    d.tick();
  }
  assert.ok(ticks <= 110, `snappy: ${ticks} ticks`);
  assert.ok(new Set(seen.filter((s) => /tug/.test(s))).size === 4, seen.join());
  assert.deepEqual(seen.filter((s) => /snap/.test(s)), [0, 1, 2].map((f) => `barber_mirror_snap ${f}`));
  assert.match(seen.at(-1), /barber_mirror_calm/);
  assert.ok(d.events.some(({ id }) => id === 'magnetic_clack'));
  d.read();
  assert.equal(shown(d).name, 'barber_mirror_calm');
});

test('the drawn and the racked window are plainly different pictures, and the pole goes on turning', () => {
  const atlas = getSpriteAtlas(PALETTES.surface);
  const picture = (name, frame) => {
    const { w, h } = SPRITES[name];
    const { x, y } = atlas.cells[name][frame];
    return atlas.canvas.getContext('2d').getImageData(x, y, w, h).data;
  };
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1]) n++; return n; };
  assert.ok(differ(picture('barber_mirror', 0), picture('barber_mirror_calm', 0)) > 150);
  assert.ok(differ(picture('barber_mirror_calm', 0), picture('barber_mirror_calm', 1)) > 0);
});

test('a save from before the errand changed still has its coil, or can still get it', () => {
  const old = start('keyboard', { [N + 'coil_taken']: true });
  assert.match(walkThrough(old, N + 'barber'), /They go where I point them/);
  assert.equal(shown(old).name, 'barber_mirror_calm');
  assert.match(pullCoil(start('keyboard')), /April/);
});
