// By pointer the prompt is a button: every pixel of it does what it says, and it keeps off everything else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { createState, deserialize } from '../src/engine/state.js';
import { ambientAt, nearbyTarget, step } from '../src/engine/simulation.js';
import * as worldModule from '../src/engine/world.js';
import { UI_LAYOUT, contains, hitTestUI, isPromptVisible, promptRect, toastRect } from '../src/engine/ui-layout.js';

const { buildCollisionGrid, cameraFor, createWorld, currentRoom, getFootprint, getHitRect, getVisibleEntities, isBodyFree, isDoorOpen, isInteractive } = worldModule;
const world = createWorld(CONTENT);
const CITY = 'calavero.city';
const SHEARS = 'terrace.pruning_shears';
const seedOf = (act, name) => JSON.stringify(JSON.parse(readFileSync(new URL(`../tools/act${act}-seeds.json`, import.meta.url)))[name]);
const SAVES = { 'archive-done': seedOf(2, 'archive-done'), climax: seedOf(3, 'climax') };
const OPEN = [
  'terrace.terrace_gate_open', 'terrace.act0_complete', 'calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen',
  'calavero.p1_bakery_open', 'calavero.u02_bulkhead_open', 'selenostat.bottle_seen', 'selenostat.u03_door_open', 'selenostat.core_iris_open',
];
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A room in a phase of the city, or as one of the saves would find it, played by pointer. */
function visit(room, phase, at = {}, item = null) {
  const state = SAVES[phase] ? deserialize(SAVES[phase], world) : createState(world, { startMode: 'play' });
  if (!SAVES[phase]) Object.assign(state, { cityPhase: phase, flags: Object.fromEntries(OPEN.map((flag) => [flag, true])) });
  Object.assign(state, { currentRoom: room, mode: 'play', path: null, equippedItem: item });
  if (item && !state.inventory.includes(item)) state.inventory.push(item);
  Object.assign(state.cheryl, at);
  state.ui.inputMode = 'pointer';
  state.insideTriggers = (currentRoom(state, world).triggers ?? []).map(({ id }) => id);
  return state;
}
/** The same, one tick on, so that the prompt is up. */
function arrive(...args) {
  const state = visit(...args);
  step(state, world, {});
  assert.ok(isPromptVisible(state));
  return state;
}
const pillOf = (state) => promptRect(state.ui.prompt, state, world);
const outcome = ({ currentRoom: room, mode, notices, script }) => [room, mode, notices.lastInteracted, script?.stack?.[0]?.id ?? null];

/** Everything but what the prompt names that answers a tap: [id, its rect on screen]. */
function othersOf(state) {
  const room = currentRoom(state, world);
  const camera = cameraFor(state, world);
  return [
    ...getVisibleEntities(room, state, world).filter(isInteractive).map((entity) => [entity.id, getHitRect(entity, world)]),
    ...(room.doors ?? []).filter((door) => isDoorOpen(door, state, world)).map((door) => [door.id, door.hitRect ?? door.rect]),
  ].filter(([id]) => id !== state.ui.focusTarget).map(([id, [x, y, w, h]]) => [id, { x: x - camera.x, y: y - camera.y, w, h }]);
}

/** Every newly arrived prompt there is: on a 16 px grid round all that can be dealt with in a room, facing each way. */
function* arrivals(room, phase, item) {
  const base = visit(room, phase, {}, item);
  const here = currentRoom(base, world);
  const grid = buildCollisionGrid(here, base, world);
  const things = [...getVisibleEntities(here, base, world).filter(isInteractive).map((entity) => getFootprint(entity, world)), ...(here.doors ?? []).map((door) => door.rect)];
  const tried = new Set();
  for (const [left, top, w, h] of things) {
    for (let y = (Math.floor(top / 8) - 3) * 8 + 4; y < top + h + 24; y += 8) {
      for (let x = (Math.floor(left / 8) - 3) * 8 + 4; x < left + w + 24; x += 8) {
        if (((x + y) / 8) % 2 || tried.has(`${x},${y}`)) continue;
        tried.add(`${x},${y}`);
        if (!isBodyFree(grid, x, y)) continue;
        for (const facing of ['up', 'down', 'left', 'right']) {
          Object.assign(base.cheryl, { x, y, facing });
          if (!nearbyTarget(base, world)) continue;
          const state = structuredClone(base);
          step(state, world, {});
          if (state.mode === 'play' && state.currentRoom === room && isPromptVisible(state)) yield state;
        }
      }
    }
  }
}

for (const [phase, item] of [['normal', null], ['changed', null], ['saved', null], ['archive-done', null], ['climax', null], ['changed', SHEARS]]) {
  test(`${phase}${item ? ', with something in hand' : ''}: in every room every part of the prompt does what it says, and it covers the middle of nothing`, () => {
    const seen = new Set();
    let count = 0;
    for (const room of Object.keys(world.rooms)) {
      for (const state of arrivals(room, phase, item)) {
        const { x, y, facing } = state.cheryl;
        const where = `${state.ui.prompt}, from ${x},${y} facing ${facing} in ${room}`;
        const pill = pillOf(state);
        const [right, bottom] = [pill.x + pill.w - 1, pill.y + pill.h - 1];
        const points = [[pill.x + (pill.w >> 1), pill.y + (pill.h >> 1)], [pill.x, pill.y], [right, pill.y], [pill.x, bottom], [right, bottom]];
        for (const at of points) assert.equal(hitTestUI(...at, state, world)?.area, 'prompt', where);
        for (const [id, r] of othersOf(state)) assert.ok(!contains(pill, r.x + r.w / 2, r.y + r.h / 2), `${where}, covers ${id}`);

        // A tap does just what the key does. The middle and the corners take turns.
        const [cx, cy] = points[count++ % points.length];
        const [tapped, keyed] = [structuredClone(state), structuredClone(state)];
        step(tapped, world, { click: { x: cx, y: cy } });
        step(keyed, world, { interact: true });
        assert.deepEqual(outcome(tapped), outcome(keyed), `${where}, tapped at ${cx},${cy}`);
        assert.notDeepEqual(outcome(tapped), outcome(state), `${where}: something happens`);
        seen.add(state.ui.prompt);
      }
    }
    assert.ok(count > 1000, `${count} prompts`);
    if (!item && phase !== 'normal') {
      for (const label of ['Go to Relay Hall', 'Gimbal Mirror A', 'Gimbal Mirror B', 'Center Pillar B', 'Optical Bus']) {
        assert.ok([...seen].some((prompt) => prompt.endsWith(label)), label);
      }
    }
  });
}

test('at the north door of U03 all of "Go to Relay Hall" goes to the Relay Hall, though the mirrors line the bottom row', () => {
  for (const phase of ['changed', 'saved', 'archive-done', 'climax']) {
    const state = arrive('selenostat.u03', phase, { x: 272, y: 58, facing: 'up' });
    assert.equal(state.ui.prompt, 'Go to Relay Hall');
    const pill = pillOf(state);
    assert.equal(pill.y, UI_LAYOUT.prompt.upperY);
    for (const [id, r] of othersOf(state)) assert.ok(!overlaps(pill, r), id);
    for (let y = pill.y; y < pill.y + pill.h; y += 3) {
      for (let x = pill.x; x < pill.x + pill.w; x += 3) {
        const tapped = structuredClone(state);
        step(tapped, world, { click: { x, y } });
        assert.notEqual(tapped.currentRoom, 'selenostat.u03', `${x},${y}`);
      }
    }
  }
});

test('the upper row is clear of the HUD, the banner and every toast', () => {
  const upper = { x: 8, y: UI_LAYOUT.prompt.upperY, w: 368, h: UI_LAYOUT.prompt.h };
  const banner = { x: 6, y: 5, w: 300, h: 20 };
  for (const r of [...Object.values(UI_LAYOUT.hud), banner, ...Object.values(world.items).map(({ name }) => toastRect(`Got: ${name}`))]) {
    assert.ok(!overlaps(upper, r), JSON.stringify(r));
  }
});

test('newly at Mirror B, the Optical Bus or the Zenith mirror, a tap to walk south is never taken by the prompt', () => {
  const spots = [];
  for (const [room, label] of [['selenostat.u03', /Gimbal Mirror B$/], ['selenostat.u07', /Optical Bus$/], [CITY, /Zenith mirror$/]]) {
    let found = 0;
    for (const phase of ['changed', 'saved']) {
      for (const state of arrivals(room, phase, null)) {
        if (!label.test(state.ui.prompt) || state.cheryl.facing !== 'up') continue;
        const camera = cameraFor(state, world);
        const [x, y] = [state.cheryl.x - camera.x, state.cheryl.y - camera.y];
        const pill = pillOf(state);
        const lane = { x: x - 48, y, w: 96, h: 216 - y };
        assert.ok(!overlaps(pill, lane), `${state.ui.prompt} from ${state.cheryl.x},${state.cheryl.y}`);
        found++;
        // Straight south, wherever the ground lets her go and nothing else is asking to be tapped.
        const click = { x, y: Math.min(210, y + 40) };
        const goal = [click.x + camera.x, click.y + camera.y];
        const under = worldModule.targetAt(state, world, ...goal) ?? ambientAt(state, world, ...goal);
        if (under || !isBodyFree(buildCollisionGrid(currentRoom(state, world), state, world), state.cheryl.x, state.cheryl.y + 16)) continue;
        const walked = structuredClone(state);
        step(walked, world, { click });
        for (let i = 0; i < 30; i++) step(walked, world, {});
        assert.ok(walked.mode === 'play' && walked.cheryl.y > state.cheryl.y, `south from ${state.cheryl.x},${state.cheryl.y}`);
        spots.push(room);
      }
    }
    assert.ok(found > 0, `${label}`);
  }
  assert.equal(new Set(spots).size, 3, `she walked south in ${[...new Set(spots)]}`);
});

test('on her way somewhere the prompt names that, and a tap on it carries on there and not to what she is passing', () => {
  let passing = 0;
  for (const [room, phase, from, id] of [
    ['selenostat.u03', 'changed', { x: 272, y: 60 }, 'selenostat.u03.mirror_b'],
    ['selenostat.u03', 'changed', { x: 272, y: 100 }, 'selenostat.u03.mirror_c'],
    ['selenostat.u06', 'changed', { x: 168, y: 136 }, 'selenostat.u06.pillar_c'],
    [CITY, 'normal', { x: 700, y: 552 }, 'calavero.postman'],
  ]) {
    const state = visit(room, phase, from);
    step(state, world, {});
    const [hx, hy, w, h] = getHitRect(worldModule.findEntity(state, world, id), world);
    const camera = cameraFor(state, world);
    step(state, world, { click: { x: hx + (w >> 1) - camera.x, y: hy + (h >> 1) - camera.y } });
    assert.equal(state.path?.target, id);
    for (let i = 0; i < 600 && state.path; i++) {
      if (state.ui.focusTarget && state.ui.focusTarget !== state.ui.hoverTarget && isPromptVisible(state)) {
        const tapped = structuredClone(state);
        const pill = pillOf(tapped);
        step(tapped, world, { click: { x: pill.x + (pill.w >> 1), y: pill.y + (pill.h >> 1) } });
        assert.ok(tapped.path?.target === id || tapped.notices.lastInteracted === id, `${state.ui.prompt} while passing ${state.ui.focusTarget}`);
        passing++;
      }
      step(state, world, {});
    }
    assert.equal(state.notices.lastInteracted, id);
  }
  assert.ok(passing > 20, `${passing} ticks beside something else`);
});
