import assert from 'node:assert/strict';
import test from 'node:test';
import { BALLAST } from '../src/engine/cold-box.js';
import { CONTENT } from '../src/data/index.js';
import { MUSIC_TRACKS } from '../src/data/music/index.js';
import { UI_LAYOUT, choiceRects, wrapText } from '../src/engine/ui-layout.js';
import { measureText } from '../src/gfx/font.js';
import { FACINGS, createState } from '../src/engine/state.js';
import { buildCollisionGrid, createWorld, currentRoom, evaluateCondition, isBodyFree } from '../src/engine/world.js';

const { rooms, npcs, items, scripts, notes, tilesets } = CONTENT;
const world = createWorld(CONTENT);
const idPattern = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const localIdPattern = /^[a-z][a-z0-9_]*$/;

function reference(registry, id, context) {
  assert.ok(Object.hasOwn(registry, id), `${context}: unknown reference ${id}`);
  return registry[id];
}

function condition(when, context) {
  if (when === undefined || when === null) return;
  assert.ok(when && typeof when === 'object' && !Array.isArray(when), context);
  const keys = Object.keys(when).filter(key => key !== 'equals');
  assert.equal(keys.length, 1, context);
  const [key] = keys;
  const value = when[key];
  if (Object.hasOwn(when, 'equals')) assert.ok(['flag', 'control'].includes(key), context);
  switch (key) {
    case 'all':
    case 'any':
      assert.ok(Array.isArray(value), context);
      for (const child of value) condition(child, context);
      break;
    case 'not':
      condition(value, context);
      break;
    case 'item':
      reference(items, value, context);
      break;
    case 'room':
      reference(rooms, value, context);
      break;
    case 'control':
      reference(CONTENT.controls ?? {}, value, context);
      assert.ok(Object.hasOwn(when, 'equals'), context);
      break;
    case 'phase':
      assert.ok(['normal', 'changed', 'saved'].includes(value), context);
      break;
    case 'flag':
      assert.match(value, idPattern, context);
      break;
    case 'tried': {
      assert.equal(value.length, 2, context);
      reference(items, value[0], context);
      const placed = Object.values(rooms).flatMap((room) => [room, ...Object.values(room.variants ?? {})])
        .some((room) => (room.entities ?? []).some(({ id }) => id === value[1]));
      assert.ok(placed || Object.hasOwn(npcs, value[1]), `${context}: unknown entity ${value[1]}`);
      break;
    }
    default:
      assert.fail(`${context}: unknown condition ${key}`);
  }
}

function roomFor(id, phase) {
  const room = reference(rooms, id, 'room');
  return { ...room, ...room.variants?.[phase] };
}

function overlaps([x, y, w, h], [left, top, width, height]) {
  return x < left + width && x + w > left && y < top + height && y + h > top;
}

function solidRect(entity) {
  const { x, y, w = 16, h = 16 } = entity;
  return entity.footprint ?? [x - w / 2, y - h / 2, w, h];
}

function walkable(room, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const body = [x - 4, y - 4, 8, 8];
  for (let row = Math.floor((y - 4) / 8); row < (y + 4) / 8; row++) {
    for (let col = Math.floor((x - 4) / 8); col < (x + 4) / 8; col++) {
      const ty = Math.floor(row / 2);
      const tx = Math.floor(col / 2);
      const ground = room.ground[ty]?.[tx];
      if (!ground) return false;
      const fringe = room.fringe?.[ty]?.[tx];
      const quadrant = (row % 2) * 2 + col % 2;
      for (const tile of [ground, fringe]) {
        if (!tile || tile === ' ') continue;
        const { solid } = tilesets[room.tileset][room.legend[tile]];
        if (solid === true || (typeof solid === 'string' && solid[quadrant] === '1')) return false;
      }
    }
  }
  return !(room.entities ?? []).some(entity => entity.solid && overlaps(body, solidRect(entity)));
}

function validateObjectReferences(object, id) {
  condition(object.when, id);
  for (const key of ['interact', 'useAny', 'blocked', 'run']) {
    if (object[key] !== undefined) reference(scripts, object[key], id);
  }
  if (object.outOfReach !== undefined) {
    if (Array.isArray(object.outOfReach)) validateSteps(object.outOfReach, `${id}.outOfReach`);
    else {
      assert.equal(typeof object.outOfReach, 'string', `${id}.outOfReach`);
      assert.ok(object.outOfReach.length > 0, `${id}.outOfReach`);
    }
  }
  for (const [item, script] of Object.entries(object.use ?? {})) {
    reference(items, item, id);
    reference(scripts, script, id);
  }
  if (object.spriteStates !== undefined) assert.ok(Array.isArray(object.spriteStates), id);
  for (const variant of object.spriteStates ?? []) {
    assert.ok(variant.when, `${id}: missing sprite state condition`);
    validateObjectReferences(variant, id);
  }
}

function validateRegions(room, width, height, context) {
  if (room.music != null) reference(MUSIC_TRACKS, room.music, context);
  for (const kind of ['musicZones', 'districts']) {
    if (room[kind] === undefined) continue;
    assert.ok(Array.isArray(room[kind]), `${context}: ${kind}`);
    const ids = new Map();
    for (const region of room[kind]) {
      const at = `${context}: ${kind} ${region.id}`;
      assert.match(region.id, localIdPattern, at);
      assert.ok(Array.isArray(region.rect) && region.rect.length === 4 && region.rect.every(Number.isFinite), at);
      const [x, y, w, h] = region.rect;
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, at);
      if (kind === 'musicZones') {
        assert.ok(!ids.has(region.id), `${at}: duplicate music zone`);
        reference(MUSIC_TRACKS, region.music, at);
      } else {
        assert.ok(typeof region.name === 'string' && region.name.trim(), `${at}: missing banner name`);
        // Connected pieces such as the quay and pier share a district id.
        assert.equal(ids.get(region.id) ?? region.name, region.name, at);
      }
      ids.set(region.id, region.name);
    }
  }
}

/** False only when a phase in `when` rules it out: flags may still go either way. */
function possibleIn(when, phase) {
  if (when?.phase !== undefined) return when.phase === phase;
  if (when?.not?.phase !== undefined) return when.not.phase !== phase;
  if (when?.all) return when.all.every((child) => possibleIn(child, phase));
  if (when?.any) return when.any.some((child) => possibleIn(child, phase));
  return true;
}

function validatePlacements(room, phase, context) {
  const placed = (room.entities ?? []).map((entity) => ({ ...npcs[entity.id], ...entity }));
  const ids = new Set(placed.map(({ id }) => id));
  for (const [id, npc] of Object.entries(npcs)) {
    if (npc.room === room.id && !ids.has(id)) placed.push({ ...npc, id });
  }
  const state = createState(world, { room: room.id, startMode: 'play' });
  state.cityPhase = phase;
  // Where everyone stands when the phase is all there is to go by.
  const standing = (entity) => ({
    ...entity, ...entity.spriteStates?.find(({ when }) => evaluateCondition(when, state, world)),
  });
  const withNpcs = {
    ...room,
    entities: placed.map((entity) => ({ ...standing(entity), solid: entity.solid ?? Object.hasOwn(npcs, entity.id) })),
  };
  for (const entity of placed) {
    const at = `${context}: ${entity.id}`;
    validateObjectReferences(entity, at);
    const appearances = (entity.spriteStates ?? []).filter(({ when }) => possibleIn(when, phase))
      .map((variant) => ({ ...entity, ...variant }));
    // In a phase that has its own state for somebody, nobody ever sees them without it.
    const always = appearances.some(({ when }) => when.phase === phase);
    for (const appearance of [...(always ? [] : [entity]), ...appearances]) {
      if (Object.hasOwn(npcs, entity.id)) {
        const { x, y } = appearance;
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && room.ground[Math.floor(y / 16)]?.[Math.floor(x / 16)],
          `${at}: invalid placement tile ${x},${y}`);
      }
      if (appearance.sprite !== undefined) assert.ok(typeof appearance.sprite === 'string' && appearance.sprite, at);
      for (const point of appearance.reach ?? []) {
        assert.ok(walkable(withNpcs, ...point), `${at}: blocked reach at ${point}`);
      }
      const destinations = (appearance.routine ?? []).flatMap(({ to }) => to === undefined ? [] : [to]);
      if (destinations.length === 0) continue;
      const grid = buildCollisionGrid(currentRoom(state, world), state, world, entity.id);
      for (const point of destinations) {
        assert.ok(Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && isBodyFree(grid, ...point),
          `${at}: blocked routine waypoint at ${point}`);
      }
    }
  }
}

function validateRoom(room, phase) {
  const context = `${room.id} (${phase})`;
  const tileDefinitions = reference(tilesets, room.tileset, context);
  const height = room.ground.length;
  const width = room.ground[0]?.length;
  assert.ok(width && height, `${context}: empty ground`);
  validateRegions(room, width * 16, height * 16, context);
  for (const id of Object.values(room.legend)) {
    const { solid } = reference(tileDefinitions, id, context);
    assert.ok(typeof solid === 'boolean' || /^[01]{4}$/.test(solid), `${context}: ${id} solidity`);
  }
  for (const layer of ['ground', 'fringe', 'overhead']) {
    if (layer !== 'ground' && room[layer] === undefined) continue;
    assert.equal(room[layer].length, height, `${context}: ${layer} height`);
    for (const [row, line] of room[layer].entries()) {
      assert.equal(typeof line, 'string', `${context}: ${layer} row ${row}`);
      assert.equal(line.length, width, `${context}: ${layer} row ${row} width`);
      for (const symbol of line) {
        if (symbol === ' ' && layer !== 'ground') continue;
        reference(room.legend, symbol, `${context}: ${layer} row ${row}`);
      }
    }
  }
  for (const [id, spawn] of Object.entries(room.spawns)) {
    assert.ok(walkable(room, spawn.x, spawn.y), `${context}: blocked spawn ${id}`);
    assert.ok(FACINGS.includes(spawn.facing), `${context}: spawn ${id} facing`);
  }

  const localIds = new Set();
  for (const object of [...(room.entities ?? []), ...(room.doors ?? []), ...(room.triggers ?? [])]) {
    assert.match(object.id, idPattern, context);
    assert.ok(object.id.startsWith(`${room.id}.`), `Wrong room namespace: ${object.id}`);
    assert.ok(!localIds.has(object.id), `Duplicate room object: ${object.id}`);
    localIds.add(object.id);
  }
  validatePlacements(room, phase, context);
  for (const object of [...(room.doors ?? []), ...(room.triggers ?? [])]) {
    validateObjectReferences(object, object.id);
    for (const point of object.reach ?? []) {
      assert.ok(walkable(room, ...point), `${context}: blocked reach ${object.id} at ${point}`);
    }
  }
  for (const door of room.doors ?? []) {
    const destination = roomFor(door.to, phase);
    reference(destination.spawns, door.spawn, door.id);
    if (door.oneWay === true) continue;
    assert.ok(destination.doors?.some(other => other.to === room.id && other.oneWay !== true),
      `${door.id}: missing return door in ${phase}`);
  }
}

const ALLOWED_OPS = [
  'say', 'choice', 'if', 'set', 'unset', 'writeControls', 'give', 'take', 'equip', 'note', 'noteDone',
  'walk', 'face', 'anim', 'npc', 'camera', 'wait', 'fade', 'shake', 'wrongness', 'overlay',
  'sfx', 'music', 'phase', 'goto', 'run', 'end', 'title', 'stage', 'cutaway',
];

function validateSteps(steps, context) {
  assert.ok(Array.isArray(steps), `${context}: missing steps`);
  for (const [index, step] of steps.entries()) {
    const at = `${context}[${index}]`;
    const keys = ALLOWED_OPS.filter(key => Object.hasOwn(step, key));
    assert.equal(keys.length, 1, `${at}: expected one script operation`);
    const [key] = keys;
    const value = step[key];
    switch (key) {
      case 'say': {
        assert.equal(typeof value, 'string', at);
        const { text, lines: perPage } = UI_LAYOUT.dialog;
        const lines = wrapText(value, text.w);
        const lastPage = lines.slice(Math.floor((lines.length - 1) / perPage) * perPage);
        assert.ok(lines.length <= perPage || (lastPage.join(' ').match(/\S+/g) ?? []).length > 3,
          `${at}: orphan dialogue page: ${lastPage.join(' ')}`);
        if (step.by !== undefined && step.by !== 'cheryl') reference(npcs, step.by, at);
        break;
      }
      case 'choice':
        assert.ok(Array.isArray(value) && value.length > 0, at);
        if (step.layout !== undefined) assert.equal(step.layout, 'bottom', at);
        for (const option of value) {
          assert.equal(typeof option.text, 'string', at);
          condition(option.when, at);
          if (option.default !== undefined && typeof option.default !== 'boolean') condition(option.default, at);
          validateSteps(option.then, at);
        }
        if (step.layout === 'bottom') {
          const sample = { script: { choice: { options: value.map(({ text }, i) => ({ index: i, text })), layout: 'bottom' } }, screen: { overlay: null } };
          const rects = choiceRects(sample);
          rects.forEach((r, i) => {
            assert.ok(measureText(value[i].text) <= r.w - 24, `${at}: bottom choice truncated: ${value[i].text}`);
          });
        }
        break;
      case 'stage':
        assert.ok(typeof value === 'string' && value.trim().length > 0, at);
        assert.ok(step.on && typeof step.on === 'object' && !Array.isArray(step.on), at);
        for (const branch of Object.values(step.on)) validateSteps(branch, at);
        break;
      case 'if':
        condition(value, at);
        validateSteps(step.then, at);
        break;
      case 'give':
      case 'take':
      case 'equip':
        reference(items, value, at);
        break;
      case 'note':
      case 'noteDone':
        reference(notes, value, at);
        break;
      case 'run':
        reference(scripts, value, at);
        if (step.tail !== undefined) assert.equal(typeof step.tail, 'boolean', at);
        break;
      case 'cutaway':
        if (value === null) break;
        reference(rooms, value.room, at);
        assert.deepEqual(Object.keys(value).sort(), ['room', 'x', 'y'], at);
        assert.ok(Number.isFinite(value.x) && Number.isFinite(value.y), at);
        break;
      case 'goto':
        reference(reference(rooms, value, at).spawns, step.spawn, at);
        break;
    }
    if (step.else !== undefined) validateSteps(step.else, at);
  }
}

test('content contains only plain data and printable ASCII strings', () => {
  function visit(value, path) {
    if (typeof value === 'string') {
      assert.doesNotMatch(value, /[^\x20-\x7e]/, path);
    } else if (Array.isArray(value)) {
      for (const [index, child] of value.entries()) visit(child, `${path}[${index}]`);
    } else if (value !== null && typeof value === 'object') {
      assert.equal(Object.getPrototypeOf(value), Object.prototype, path);
      for (const [key, child] of Object.entries(value)) {
        assert.doesNotMatch(key, /[^\x20-\x7e]/, path);
        visit(child, `${path}.${key}`);
      }
    } else {
      assert.ok(value === null || typeof value === 'boolean' || Number.isFinite(value), path);
    }
  }
  visit(CONTENT, 'CONTENT');
});

test('room layers, spawns, reach points and room references are valid in every phase', () => {
  for (const [id, room] of Object.entries(rooms)) {
    assert.equal(room.id, id);
    assert.match(id, idPattern);
    for (const phase of ['normal', 'changed', 'saved']) validateRoom(roomFor(id, phase), phase);
  }
  const start = reference(rooms, CONTENT.start.room, 'start room');
  reference(start.spawns, CONTENT.start.spawn, 'start spawn');
  if (CONTENT.start.script !== undefined) reference(scripts, CONTENT.start.script, 'start script');
});

test('script, item and notebook references resolve', () => {
  for (const registry of [items, notes, npcs, scripts]) {
    for (const id of Object.keys(registry)) assert.match(id, idPattern);
  }
  for (const [id, steps] of Object.entries(scripts)) validateSteps(steps, id);
  for (const [id, npc] of Object.entries(npcs)) {
    validateObjectReferences(npc, id);
    if (npc.room !== undefined) reference(rooms, npc.room, id);
  }
  for (const [id, item] of Object.entries(items)) {
    assert.equal(typeof item.name, 'string', id);
    assert.equal(typeof item.look, 'string', id);
    assert.equal(typeof item.icon, 'string', id);
    if (item.examineFlag !== undefined) assert.match(item.examineFlag, idPattern, id);
    for (const variant of item.states ?? []) condition(variant.when, id);
  }
  for (const [id, note] of Object.entries(notes)) {
    assert.equal(typeof note.text, 'string', id);
    for (const state of note.states ?? []) {
      assert.deepEqual(Object.keys(state).sort(), ['text', 'when'], id);
      assert.ok(state.when && typeof state.text === 'string' && state.text, id);
      condition(state.when, id);
    }
  }
  for (const id of CONTENT.start.notebook) reference(notes, id, 'initial notebook');
  for (const { a, b, run } of CONTENT.combinations) {
    reference(items, a, 'item combination');
    reference(items, b, 'item combination');
    reference(scripts, run, 'item combination');
  }
});

test('No. 4 Terrace has a route from the start to every authored reach point', () => {
  const room = rooms['terrace.r00'];
  assert.equal(room.ground.length, 20);
  assert.equal(room.ground[0].length, 28);
  assert.deepEqual(room.spawns.start, { x: 104, y: 104, facing: 'up' });
  assert.deepEqual(room.spawns.from_r01, { x: 328, y: 280, facing: 'up' });
  const queue = [[104, 104]];
  const reached = new Set([queue[0].join(',')]);
  for (const [x, y] of queue) {
    for (const [dx, dy] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) {
      const next = [x + dx, y + dy];
      const key = next.join(',');
      if (reached.has(key) || !walkable(room, x + dx / 2, y + dy / 2) || !walkable(room, ...next)) continue;
      reached.add(key);
      queue.push(next);
    }
  }
  for (const entity of room.entities.filter(e => e.interact)) {
    assert.ok(entity.reach.length > 0, entity.id);
    for (const point of entity.reach) assert.ok(reached.has(point.join(',')), `${entity.id}: ${point}`);
  }
});

test('the glass on the letter and the letter under it are told apart, and come to the same thing', () => {
  const { entities } = rooms['terrace.r00'];
  const find = (slug) => entities.find(({ id }) => id === `terrace.r00.${slug}`);
  const [table, glass] = [find('porch_table_note'), find('margo_glass')];
  assert.ok(glass.hitRect[2] * glass.hitRect[3] < table.hitRect[2] * table.hitRect[3], 'the glass must win on overlap');
  assert.equal(glass.interact, table.interact);
  for (const [x, y] of [...table.reach, ...glass.reach]) {
    for (const { hitRect } of [table, glass]) assert.ok(!overlaps([x, y, 1, 1], hitRect), `${x},${y} is ground`);
  }
  // Whatever can go in the saucer can be offered by hand as well as from the tray.
  assert.deepEqual(Object.keys(find('garden_coldbox').use).sort(), BALLAST.map((slug) => `terrace.${slug}`).sort());
});

test('the Act 0 climax keeps its time: the loss, her line, the jolt, the chain, a long look, and only then her last word', () => {
  const steps = scripts['terrace.act0.climax'];
  const at = {};
  const lines = [];
  let tick = 0;
  for (const step of steps.slice(steps.findIndex(step => step.camera))) {
    const what = step.overlay ?? step.sfx ?? step.set ?? (step.anim === 'terrace.r00.terrace_gate' ? step.play : null);
    if (what) at[what] = tick;
    if (step.say) {
      assert.equal(step.ticks, undefined, 'she can take as long as she likes');
      lines.push([tick, step.say]);
    }
    if (step.camera === null) assert.equal(lines.length, 2, 'the camera stays for the lines');
    assert.ok(!Object.hasOwn(step, 'goto'), 'The shaft is a view inside R00');
    tick += step.async ? 0 : step.wait ?? step.ticks ?? 0;
  }
  assert.deepEqual([at.bottle_reveal, at.wrongness_thrum, at.shaft_view, at.shutter_slam], [0, 60, 120, 300]);
  assert.deepEqual([at.jolt, at.chain_snap, at['terrace.terrace_gate_open'], at['terrace.act0_complete']], [342, 386, 422, 502]);
  assert.deepEqual(lines, [
    [342, 'It just took the bottle. And my glass. Straight down into the rock.'],
    [502, "Fifty years she kept those two for me, and the floor just walked off with both. All right, Margo -- let's see what you were sitting on."],
  ]);
});
