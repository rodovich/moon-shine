// The people and animals who only pass through Calavero: they are solid, they give way, and
// every one of them answers (client issue 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { findPath } from '../src/engine/pathfinding.js';
import { step } from '../src/engine/simulation.js';
import { DIRECTIONS, createState, deserialize, random, serialize } from '../src/engine/state.js';
import {
  bodiesTouch, buildCollisionGrid, cameraFor, createWorld, currentRoom, findEntity, getHitRect, getVisibleEntities,
  isBodyFree, isSolidEntity, isWalker, rectCenter, targetAt,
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
const lineOf = (state) => state.script?.dialog?.pages.flat().join(' ');
const NAMES = {
  walker_basket: 'Busy Local', walker_couple: 'Strolling Couple', walker_priest: 'Hurrying Priest', walker_child: 'Hoop Kid',
  walker_maid: 'Errand Girl', walker_porter: 'Harbor Porter', cat_ginger: 'Busy Cat', cat_grey: 'Busy Cat', cat_white: 'Busy Cat',
  cistern_pigeons: 'Busy Pigeons',
};

/** Run until the talk is over, confirming each line. */
function finishTalk(state) {
  for (let i = 0; state.mode === 'script'; i++) {
    assert.ok(i < 400, 'the talk ends');
    step(state, world, { interact: i % 2 === 0 });
  }
}

test('every passer-by is solid, has a name that says they are busy, and has something to say', () => {
  const walkers = walkersIn(town());
  assert.equal(walkers.length, 19);
  const lines = new Set();
  for (const walker of walkers) {
    assert.ok(isSolidEntity(walker, world), walker.id);
    assert.equal(walker.name, NAMES[walker.sprite], walker.id);
    assert.ok(['Greet', 'Pet'].includes(walker.verb), walker.id);
    const [{ then: [after], else: [before] }] = world.scripts[walker.interact];
    assert.notEqual(before.say, after.say, walker.id);
    for (const { say } of [before, after]) {
      assert.ok(say.length <= 100, `${say} is one line in passing`);
      lines.add(say);
    }
  }
  assert.equal(lines.size, 38, 'no two are alike');
});

for (const phase of ['normal', 'changed']) {
  test(`the interact key greets each of them, who stops, turns round and then goes on (${phase})`, () => {
    for (const { id } of walkersIn(town(phase))) {
      const state = town(phase);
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
      assert.equal(state.ui.prompt, `${walker.verb} ${walker.name}`, id);
      const talks = state.stats.talks;
      step(state, world, { interact: true });
      assert.equal(state.mode, 'script', id);
      const [{ then, else: before }] = world.scripts[walker.interact];
      assert.equal(lineOf(state), (phase === 'changed' ? then : before)[0].say, id);
      assert.equal(state.stats.talks, talks, 'not one of the residents with a story');
      const { x, y, facing } = findEntity(state, world, id);
      assert.deepEqual(DIRECTIONS[facing], [-dx, -dy].map((v) => v + 0), `${id} looks at her`);
      for (let i = 0; i < 60; i++) step(state, world, {});
      const listening = findEntity(state, world, id);
      assert.deepEqual([listening.x, listening.y, listening.facing], [x, y, facing], `${id} stands still for it`);
      finishTalk(state);
      place(state, 760, 104);
      let moved = false;
      for (let i = 0; i < 700 && !moved; i++) {
        step(state, world, {});
        const now = findEntity(state, world, id);
        moved = now.x !== x || now.y !== y;
      }
      assert.ok(moved, `${id} goes on`);
    }
  });
}

test('a click on any of them is answered, even in mid-stride, and she never overlaps them', () => {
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
      if (hitTestUI(click.x, click.y, state, world) || targetAt(state, world, x, y)?.id !== id) continue;
      step(state, world, { click });
      clicked = true;
      break;
    }
    assert.ok(clicked, `${id} can be clicked`);
    for (let i = 0; state.mode === 'play'; i++) {
      assert.ok(i < 240, `${id} was reached`);
      step(state, world, {});
      for (const other of walkersIn(state)) assert.ok(!bodiesTouch(other, state.cheryl), `${other.id} overlaps her`);
    }
    assert.equal(state.script.partner, id);
    assert.ok(lineOf(state).length > 20, id);
  }
});

test('offering any of them an item gets a line, and the item stays in hand', () => {
  for (const { id, x, y } of walkersIn(town())) {
    const state = town();
    state.inventory = ['calavero.oil_can'];
    state.equippedItem = 'calavero.oil_can';
    const grid = streets(state);
    const side = Object.keys(DIRECTIONS).slice(0, 4)
      .find((dir) => isBodyFree(grid, x - DIRECTIONS[dir][0] * 12, y - DIRECTIONS[dir][1] * 12));
    place(state, x - DIRECTIONS[side][0] * 12, y - DIRECTIONS[side][1] * 12, side);
    step(state, world, { interact: true });
    assert.equal(lineOf(state), world.scripts[`${id.replace('city', 'passerby')}.offer`][0].say, id);
    finishTalk(state);
    assert.deepEqual([state.inventory, state.equippedItem], [['calavero.oil_can'], 'calavero.oil_can'], id);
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
          if (state.mode === 'script') finishTalk(state);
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
