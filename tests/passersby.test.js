// The people and animals who only pass through Calavero: they are solid, they give way, and
// nothing about them asks to be read (client issue 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { findPath } from '../src/engine/pathfinding.js';
import { step } from '../src/engine/simulation.js';
import { DIRECTIONS, createState, deserialize, random, serialize } from '../src/engine/state.js';
import {
  bodiesTouch, buildCollisionGrid, cameraFor, createWorld, currentRoom, findEntity, getHitRect, getVisibleEntities,
  isBodyFree, isInteractive, isSolidEntity, isWalker, rectCenter, targetAt,
} from '../src/engine/world.js';
import { hitTestUI } from '../src/engine/ui-layout.js';

const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const SEEN = { 'calavero.arrival_seen': true, 'calavero.changed_reveal_seen': true };

function town(phase = 'normal') {
  const state = createState(world, { room: CITY, startMode: 'play' });
  state.cityPhase = phase;
  Object.assign(state.flags, SEEN);
  return state;
}
const walkersIn = (state) => getVisibleEntities(currentRoom(state, world), state, world).filter(isWalker);
const streets = (state) => buildCollisionGrid(currentRoom(state, world), state, world, isWalker);
const place = (state, x, y, facing = 'down') => Object.assign(state.cheryl, { x, y, facing });
const KINDS = {
  walker_basket: 'busy', walker_couple: 'busy', walker_priest: 'busy', walker_child: 'busy', walker_maid: 'busy', walker_porter: 'busy',
  cat_ginger: 'cat', cat_grey: 'cat', cat_white: 'cat', cistern_pigeons: 'pigeons',
};

/** She is still free to walk, and nothing on the screen is about this walker. */
function assertIgnored(state, id) {
  assert.deepEqual([state.mode, state.script], ['play', null], `${id} opens no dialog`);
  assert.notEqual(state.ui.focusTarget, id, `${id} takes no focus`);
  if (state.ui.focusTarget === null) assert.equal(state.ui.prompt, null, `${id} has no prompt`);
}

test('every passer-by is solid scenery: a kind of bubble, and nothing to read or use', () => {
  assert.equal(walkersIn(town()).length, 19);
  for (const phase of ['normal', 'changed', 'saved']) {
    for (const walker of walkersIn(town(phase))) {
      assert.ok(isSolidEntity(walker, world), walker.id);
      assert.equal(walker.solid, true, walker.id);
      assert.equal(walker.ambient, KINDS[walker.sprite], walker.id);
      assert.ok(!isInteractive(walker), walker.id);
      for (const key of ['interact', 'use', 'useAny', 'name', 'verb', 'spriteStates']) assert.ok(!(key in walker), `${walker.id} has ${key}`);
    }
  }
  for (const registry of [world.npcs, world.scripts]) {
    assert.deepEqual(Object.keys(registry).filter((id) => id.startsWith('calavero.passerby.')), []);
  }
});

for (const phase of ['normal', 'changed', 'saved']) {
  test(`face to face, by key and with an item in hand, none of them says a word, and each goes on (${phase})`, () => {
    let pressed = 0;
    for (const { id } of walkersIn(town(phase))) {
      const state = town(phase);
      state.inventory = ['calavero.oil_can'];
      // Some are waiting by now and some are in the middle of a leg.
      for (let i = 0; i < 330; i++) step(state, world, {});
      const walker = findEntity(state, world, id);
      const grid = streets(state);
      const side = Object.keys(DIRECTIONS).slice(0, 4).find((dir) => {
        const [dx, dy] = DIRECTIONS[dir];
        const at = { x: walker.x - dx * 11, y: walker.y - dy * 11 };
        return isBodyFree(grid, at.x, at.y) && !walkersIn(state).some((other) => bodiesTouch(other, at));
      });
      const [dx, dy] = DIRECTIONS[side];
      place(state, walker.x - dx * 11, walker.y - dy * 11, side);
      step(state, world, {});
      assertIgnored(state, id);
      const { talks } = state.stats;
      for (const equipped of [null, 'calavero.oil_can']) {
        state.equippedItem = equipped;
        // The key belongs to whatever else is in reach, if anything is.
        if (state.ui.focusTarget !== null) continue;
        step(state, world, { interact: true });
        assertIgnored(state, id);
        pressed++;
      }
      assert.equal(state.stats.talks, talks, id);
      assert.deepEqual(state.inventory, ['calavero.oil_can'], id);
      const { x, y } = findEntity(state, world, id);
      place(state, 760, 104);
      let moved = false;
      for (let i = 0; i < 700 && !moved; i++) {
        step(state, world, {});
        const now = findEntity(state, world, id);
        moved = now.x !== x || now.y !== y;
      }
      assert.ok(moved, `${id} goes on`);
    }
    assert.ok(pressed >= walkersIn(town(phase)).length, `${pressed} presses`);
  });
}

test('a click on any of them, even in mid-stride, opens nothing, and she never overlaps them', () => {
  for (const { id } of walkersIn(town())) {
    const state = town();
    for (let i = 0; i < 2000 && !(i > 250 && state.movers[id]); i++) step(state, world, {});
    assert.ok(state.movers[id], `${id} is walking`);
    const grid = streets(state);
    const walker = findEntity(state, world, id);
    // Somewhere clear, a few steps off.
    const near = [];
    for (let dy = -48; dy <= 48; dy += 8) {
      for (let dx = -48; dx <= 48; dx += 8) {
        const at = [Math.floor((walker.x + dx) / 8) * 8 + 4, Math.floor((walker.y + dy) / 8) * 8 + 4];
        if (Math.abs(dx) + Math.abs(dy) < 40 || !isBodyFree(grid, ...at)) continue;
        if (walkersIn(state).some((other) => bodiesTouch(other, { x: at[0], y: at[1] }))) continue;
        const path = findPath(grid, at, [walker.x, walker.y]);
        if (path.length === 1) near.push(at);
      }
    }
    assert.ok(near.length > 0, id);
    let clicked = false;
    for (const at of near) {
      place(state, ...at);
      const camera = cameraFor(state, world);
      const [x, y] = rectCenter(getHitRect(walker, world)).map(Math.floor);
      const click = { x: x - camera.x, y: y - camera.y };
      if (hitTestUI(click.x, click.y, state, world) || ![undefined, id].includes(targetAt(state, world, x, y)?.id)) continue;
      step(state, world, { click });
      clicked = true;
      break;
    }
    assert.ok(clicked, `${id} can be clicked`);
    for (let i = 0; i < 240; i++) {
      step(state, world, {});
      assertIgnored(state, id);
      for (const other of walkersIn(state)) assert.ok(!bodiesTouch(other, state.cheryl), `${other.id} overlaps her`);
    }
  }
});

test('nobody can stop her: whoever is leaned on in any lane steps out of the way', () => {
  let tried = 0;
  for (const { id, routine, ...start } of walkersIn(town())) {
    const stops = [[start.x, start.y], ...routine.flatMap(({ to }) => (to ? [to] : []))];
    for (const [x, y] of stops) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const state = town();
        const grid = streets(state);
        // Only where she could have walked on if nobody were there.
        const lane = [-16, -8, 0, 8, 16, 24].every((d) => isBodyFree(grid, x + dx * d, y + dy * d));
        if (!lane) continue;
        // The test is of one walker at a time, who would otherwise stand there for good.
        for (const other of walkersIn(state)) state.npcStates[other.id] = other.id === id ? { x, y, routineWait: 9999 } : { hidden: true };
        place(state, x - dx * 16, y - dy * 16);
        const goal = 32;
        const gone = () => (state.cheryl.x - (x - dx * 16)) * dx + (state.cheryl.y - (y - dy * 16)) * dy;
        let ticks = 0;
        for (; gone() < goal; ticks++) {
          assert.ok(ticks < 120, `${id} at ${x},${y} blocks her going ${dx},${dy}`);
          step(state, world, { move: { x: dx, y: dy } });
          assert.equal(state.mode, 'play', `${id} opens no dialog`);
          const walker = findEntity(state, world, id);
          assert.ok(!bodiesTouch(walker, state.cheryl), `${id} overlaps her`);
          assert.ok(isBodyFree(grid, walker.x, walker.y), `${id} is in a wall at ${walker.x},${walker.y}`);
        }
        tried++;
      }
    }
  }
  assert.ok(tried > 150, `${tried} pushes`);
});

test('she and the walkers never overlap, however she blunders about among them', () => {
  for (const [phase, seed] of [['normal', 1], ['normal', 2], ['normal', 3], ['changed', 4]]) {
    const state = town(phase);
    const dice = { rng: seed };
    const pick = (n) => Math.floor(random(dice) * n);
    const grid = streets(state);
    let met = 0;
    for (let round = 0; round < 40; round++) {
      // Drop her in front of somebody, wherever they have got to, and let her walk at them.
      const walkers = walkersIn(state);
      const target = walkers[(round * 7 + seed) % walkers.length];
      const spot = [[16, 0], [-16, 0], [0, 16], [0, -16]].map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
        .find((at) => isBodyFree(grid, at.x, at.y) && !walkers.some((other) => bodiesTouch(other, at)));
      if (!spot) continue;
      place(state, spot.x, spot.y);
      state.path = null;
      for (let i = 0; i < 70; i++) {
        const { x, y } = findEntity(state, world, target.id);
        const move = i % 20 < 14
          ? { x: Math.sign(Math.round((x - state.cheryl.x) / 4)), y: Math.sign(Math.round((y - state.cheryl.y) / 4)) }
          : { x: pick(3) - 1, y: pick(3) - 1 };
        step(state, world, { move, interact: state.mode === 'script' });
        if (state.push) met++;
        if (state.currentRoom !== CITY) assert.fail('she left the town');
        for (const other of walkersIn(state)) {
          assert.ok(!bodiesTouch(other, state.cheryl), `${other.id} overlaps her in round ${round}, tick ${i}`);
        }
      }
    }
    assert.ok(met > 100, `${met} ticks spent pushing`);
  }
});

test('a walker whose way she stands in waits, then goes round, and is never seen to jump', () => {
  const id = `${CITY}.quay_maid`;
  const state = town();
  for (let i = 0; !state.movers[id]; i++) step(state, world, {});
  const { to } = state.movers[id];
  const from = findEntity(state, world, id);
  place(state, (from.x + to[0]) / 2, from.y);
  let last = findEntity(state, world, id);
  let waited = 0;
  for (let i = 0; state.movers[id]; i++) {
    assert.ok(i < 1500, 'gets there');
    step(state, world, {});
    const now = findEntity(state, world, id);
    assert.ok(Math.abs(now.x - last.x) <= 1.5 && Math.abs(now.y - last.y) <= 1.5, `jumped from ${last.x},${last.y} to ${now.x},${now.y}`);
    if (state.movers[id] && now.x === last.x && now.y === last.y) waited++;
    last = now;
  }
  assert.deepEqual([last.x, last.y], to);
  assert.ok(waited >= 40 && waited < 200, `waited ${waited} ticks`);
});

test('a save made beside a walker loads just as it was', () => {
  const state = town();
  const walker = walkersIn(state)[0];
  place(state, walker.x - 9, walker.y);
  step(state, world, {});
  assert.deepEqual(deserialize(serialize(state), world), state);
  // An older save may have her inside one, from when they could be walked through.
  place(state, walker.x, walker.y);
  const loaded = deserialize(serialize(state), world);
  assert.ok(walkersIn(loaded).every((other) => !bodiesTouch(other, loaded.cheryl)));
  assert.ok(Math.abs(loaded.cheryl.x - walker.x) <= 16 && Math.abs(loaded.cheryl.y - walker.y) <= 16);
});

test('clicking a passer-by standing in front of a prop or under an awning triggers their emote, not the prop', () => {
  // Case 1: Market Child passing directly in front of the Whispering Cistern.
  const s1 = town();
  const childId = `${CITY}.market_child`;
  s1.npcStates[childId] = { x: 752, y: 564, routineWait: 999 };
  place(s1, 700, 580);
  const cam1 = cameraFor(s1, world);
  const [cx1, cy1] = rectCenter(getHitRect(findEntity(s1, world, childId), world)).map(Math.floor);
  step(s1, world, { click: { x: cx1 - cam1.x, y: cy1 - cam1.y } });
  assert.equal(s1.mode, 'play');
  assert.equal(s1.path, null);
  assert.equal(s1.npcStates[childId]?.emote?.kind, 'busy');

  // Case 2: Strolling couple passing beneath the non-solid plaza awning edge.
  const s2 = town();
  const coupleId = `${CITY}.stroller_couple`;
  s2.npcStates[coupleId] = { x: 1192, y: 552, routineWait: 999 };
  place(s2, 1152, 552);
  const cam2 = cameraFor(s2, world);
  const [cx2, cy2] = rectCenter(getHitRect(findEntity(s2, world, coupleId), world)).map(Math.floor);
  step(s2, world, { click: { x: cx2 - cam2.x, y: cy2 - cam2.y } });
  assert.equal(s2.mode, 'play');
  assert.equal(s2.path, null);
  assert.equal(s2.npcStates[coupleId]?.emote?.kind, 'busy');
});

test('a walker blocking a sideways corner nudge is pushed aside so Cheryl gets past', () => {
  for (const [wx, wy] of [[628, 555], [620, 555]]) {
    const state = town();
    const id = `${CITY}.market_child`;
    for (const other of walkersIn(state)) {
      state.npcStates[other.id] = other.id === id ? { x: wx, y: wy, routineWait: 9999 } : { hidden: true };
    }
    place(state, 628, 546.75, 'left');
    let pushed = false;
    let passed = false;
    for (let ticks = 0; ticks < 120; ticks++) {
      step(state, world, { move: { x: -1, y: 0 } });
      if (state.push?.id === id) pushed = true;
      const walker = findEntity(state, world, id);
      assert.ok(!bodiesTouch(walker, state.cheryl), `walker at ${wx},${wy} must not overlap Cheryl`);
      if (state.cheryl.x < 616) {
        passed = true;
        break;
      }
    }
    assert.ok(pushed, `walker at ${wx},${wy} is counted by updatePush during corner nudge`);
    assert.ok(passed, `Cheryl gets past corner past walker from ${wx},${wy} within 2 seconds`);
  }
});
