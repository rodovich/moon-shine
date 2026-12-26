// Indexes the content and answers questions about it for a given state.
// The world is read-only after createWorld. Rects are absolute room pixels [x, y, w, h].
import { VIEW_W, VIEW_H } from './ui-layout.js';

export const TILE = 16;
export const CELL = 8;
/** Half the side of an actor's square body, centred on its feet. */
export const BODY = 4;

/** Script ids the engine supplies itself. Content may override the lines with `refusals`. */
export const REFUSALS = {
  use: [
    'No. That is not what this is for, and we both know it. Best look the thing over again first.',
    'I could force it, but then I would own two broken things. Something else in the bag, perhaps.',
    'Those two have nothing to say to each other. I will keep it for something it fits.',
  ],
  combine: [
    'I held them together and waited. Nothing. They must each be meant for something else.',
    'That makes two separate things in one hand. Better to try them on the world than on each other.',
  ],
};

export const OUT_OF_REACH_LINE = 'Too far to reach from here.';

/** Accept content lists as arrays of `{ id }` or as objects keyed by id. */
function index(list, kind) {
  const out = {};
  const entries = Array.isArray(list) ? list.map((v) => [v.id, v]) : Object.entries(list ?? {});
  for (const [id, value] of entries) {
    if (!id) throw new Error(`A ${kind} has no id`);
    if (Object.hasOwn(out, id)) throw new Error(`Duplicate ${kind} id: ${id}`);
    out[id] = Array.isArray(value) ? value : typeof value === 'string' ? { id, text: value } : { ...value, id };
  }
  return out;
}

export function createWorld(content) {
  const rooms = index(content.rooms, 'room');
  const scripts = { ...index(content.scripts, 'script') };
  const refusals = {};
  for (const kind of Object.keys(REFUSALS)) {
    refusals[kind] = (content.refusals?.[kind] ?? REFUSALS[kind]).map((say, i) => {
      const id = `engine.refuse.${kind}.${i}`;
      scripts[id] = [{ say }];
      return id;
    });
  }
  scripts['engine.out_of_reach'] = [{ say: OUT_OF_REACH_LINE }];
  const outOfReachScripts = new Map();
  const registerOutOfReach = (spec) => {
    if (spec === undefined || spec === null) return;
    if (typeof spec === 'string' && Object.hasOwn(scripts, spec)) return;
    const key = JSON.stringify(spec);
    if (outOfReachScripts.has(key)) return;
    const id = `engine.out_of_reach.${outOfReachScripts.size}`;
    scripts[id] = Array.isArray(spec) ? spec : [{ say: String(spec) }];
    outOfReachScripts.set(key, id);
  };
  const registerEntity = (entity) => {
    if (!entity) return;
    // Visible entities can share this template when no state overrides apply.
    Object.freeze(entity);
    registerOutOfReach(entity.outOfReach);
    for (const variant of entity.spriteStates ?? []) registerOutOfReach(variant.outOfReach);
  };
  const npcs = index(content.npcs, 'npc');
  for (const room of Object.values(rooms)) {
    for (const entity of room.entities ?? []) registerEntity(entity);
    for (const variant of Object.values(room.variants ?? {})) {
      for (const entity of variant?.entities ?? []) registerEntity(entity);
    }
  }
  for (const npc of Object.values(npcs)) registerEntity(npc);
  const start = { room: Object.keys(rooms)[0], ...content.start };
  return {
    rooms,
    npcs,
    items: index(content.items, 'item'),
    combinations: content.combinations ?? [],
    scripts,
    notes: index(content.notes, 'note'),
    controls: index(content.controls, 'control'),
    tilesets: content.tilesets ?? {},
    tileSolidity: content.tileSolidity ?? {},
    refusals,
    outOfReachScripts,
    start,
    verticalSliceEnd: content.verticalSliceEnd ?? null,
    roomLayouts: Object.fromEntries(Object.values(rooms)
      .filter(({ saveLayout }) => saveLayout)
      .map(({ id, saveLayout }) => [id, saveLayout])),
  };
}

// --- Conditions --------------------------------------------------------------

const CONDITIONS = {
  flag: (c, state) => ('equals' in c ? (state.flags[c.flag] ?? false) === c.equals : Boolean(state.flags[c.flag])),
  control: (c, state, world) => controlValue(state, world, c.control) === c.equals,
  item: (c, state) => state.inventory.includes(c.item),
  phase: (c, state) => state.cityPhase === c.phase,
  room: (c, state) => state.currentRoom === c.room,
  // `{ tried: [itemId, entityId] }`: in a `useAny` script, what was just held up to what. It lets a
  // shared refusal give a better answer to a near miss.
  tried: (c, state) => c.tried.every((id, i) => state.script?.tried?.[i] === id),
  all: (c, state, world) => c.all.every((sub) => evaluateCondition(sub, state, world)),
  any: (c, state, world) => c.any.some((sub) => evaluateCondition(sub, state, world)),
  not: (c, state, world) => !evaluateCondition(c.not, state, world),
};

/** A missing condition is true. Anything malformed throws, so typos cannot pass as false. */
export function evaluateCondition(cond, state, world) {
  if (cond === undefined || cond === null) return true;
  let kind;
  for (const key in cond) {
    if (key === 'equals' || !Object.hasOwn(cond, key)) continue;
    if (kind !== undefined || !Object.hasOwn(CONDITIONS, key)) {
      throw new Error(`Unknown condition: ${JSON.stringify(cond)}`);
    }
    kind = key;
  }
  if (kind === undefined) throw new Error(`Unknown condition: ${JSON.stringify(cond)}`);
  const takesEquals = kind === 'flag' || kind === 'control';
  if ('equals' in cond ? !takesEquals : kind === 'control') {
    throw new Error(`Misused equals in condition: ${JSON.stringify(cond)}`);
  }
  return CONDITIONS[kind](cond, state, world);
}

export function controlValue(state, world, id) {
  const control = world.controls[id];
  if (!control) throw new Error(`Unknown control: ${id}`);
  return state.controls[id] ?? control.default;
}

/** Merge the first entry of `states` whose condition holds over the definition. */
function applyStates(def, states, state, world) {
  const match = states?.find((s) => evaluateCondition(s.when, state, world));
  if (!match) return def;
  const { when, ...patch } = match;
  return { ...def, ...patch };
}

/** An item definition with any state-dependent name, look or icon applied. */
export function getItem(world, id, state) {
  const item = world.items[id];
  if (!item) throw new Error(`Unknown item: ${id}`);
  const resolved = applyStates(item, item.states, state, world);
  return resolved === item ? { ...item } : resolved;
}

// --- Rooms and entities --------------------------------------------------------

const roomCache = new WeakMap(); // world -> Map of resolved rooms
const roomDefinition = (world, id) => world?.rooms instanceof Map ? world.rooms.get(id) : world?.rooms?.[id];

export function getRoom(world, roomId, cityPhase = 'normal') {
  if (!roomCache.has(world)) roomCache.set(world, new Map());
  const cache = roomCache.get(world);
  const key = `${cityPhase} ${roomId}`;
  if (!cache.has(key)) {
    const base = roomDefinition(world, roomId);
    if (!base) throw new Error(`Unknown room: ${roomId}`);
    cache.set(key, { ...base, ...base.variants?.[cityPhase] });
  }
  return cache.get(key);
}

export const currentRoom = (state, world) => getRoom(world, state.currentRoom, state.cityPhase);

export function musicFor(state, world) {
  if (!roomDefinition(world, state.currentRoom)) return null;
  const room = currentRoom(state, world);
  const zone = room.musicZones?.find(({ id }) => id === state.musicZone);
  return (zone ? zone.music : room.music) ?? null;
}

/** Keep the previous zone across the gaps between zones in the same room. */
export function updateMusicZone(state, world) {
  const zones = currentRoom(state, world).musicZones ?? [];
  const { x, y } = state.cheryl;
  const zone = zones.find(({ rect }) => inRect(rect, x, y));
  state.musicZone = zone?.id ?? (zones.some(({ id }) => id === state.musicZone) ? state.musicZone : null);
}

export function roomSize(room) {
  return { w: room.ground[0].length * TILE, h: room.ground.length * TILE };
}

export const isNpc = (world, id) => Object.hasOwn(world.npcs, id);

/** Read-only entities and NPCs present in `room`, with sprite states and runtime overrides applied. */
export function getVisibleEntities(room, state, world) {
  const out = [];
  const add = (def) => {
    const override = state.npcStates[def.id];
    if (override?.hidden || (override?.room ?? def.room ?? room.id) !== room.id) return;
    if (!evaluateCondition(def.when, state, world)) return;
    const entity = applyStates(def, def.spriteStates, state, world);
    out.push(override ? { ...entity, ...override } : entity);
  };
  let own;
  for (const entity of room.entities ?? []) {
    if (isNpc(world, entity.id)) {
      (own ??= new Set()).add(entity.id);
      add({ ...world.npcs[entity.id], room: undefined, ...entity });
    } else {
      add(entity);
    }
  }
  for (const npc of Object.values(world.npcs)) {
    // NPC entries without a home room only describe a speaker.
    const home = state.npcStates[npc.id]?.room;
    if ((home || npc.room) && (home ?? npc.room) === room.id && !own?.has(npc.id)) add(npc);
  }
  return out;
}

export function findEntity(state, world, id) {
  return getVisibleEntities(currentRoom(state, world), state, world).find((e) => e.id === id) ?? null;
}

/** The floor an entity stands on: what it blocks when solid. */
export function getFootprint(entity, world) {
  if (entity.footprint) return entity.footprint;
  const size = isNpc(world, entity.id) || isWalker(entity) ? BODY * 2 : TILE;
  const w = entity.w ?? size;
  const h = entity.h ?? size;
  return [entity.x - w / 2, entity.y - h / 2, w, h];
}

/** The area that accepts a click. Kept tight so nearby ground stays clickable. */
export function getHitRect(entity, world) {
  if (entity.hitRect) return entity.hitRect;
  if (isNpc(world, entity.id) || isWalker(entity)) return [entity.x - 8, entity.y - 20, 16, 24];
  const [x, y, w, h] = getFootprint(entity, world);
  return [x, y - 8, w, h + 8];
}

/** Someone who goes about: a person or animal whose routine takes them from place to place. */
export const isWalker = (entity) => Boolean(entity.routine?.some(({ to }) => to));

/** Whether two bodies overlap. Walkers rarely stand square on the grid, so theirs are compared exactly. */
export const bodiesTouch = (a, b) => Math.abs(a.x - b.x) < BODY * 2 && Math.abs(a.y - b.y) < BODY * 2;

export const isSolidEntity = (entity, world) => entity.solid ?? isNpc(world, entity.id);

export const isInteractive = (e) => Boolean(e.interact || e.use || e.useAny);

/** Resolve the script id to run when an interactive entity is tapped out of reach. */
export function outOfReachScript(world, entity) {
  const spec = entity?.outOfReach;
  if (spec === undefined || spec === null) return 'engine.out_of_reach';
  if (typeof spec === 'string' && Object.hasOwn(world.scripts, spec)) return spec;
  return world.outOfReachScripts?.get(JSON.stringify(spec)) ?? 'engine.out_of_reach';
}

export const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;

export const rectCenter = ([x, y, w, h]) => [x + w / 2, y + h / 2];

/** A door is passable when its condition holds and its destination is in this build. */
export function isDoorOpen(door, state, world) {
  return Object.hasOwn(world.rooms, door.to ?? '') && evaluateCondition(door.when, state, world);
}

/** What a click at room position (x, y) lands on: an entity, a door, or null for ground. */
export function targetAt(state, world, x, y, visible) {
  const room = currentRoom(state, world);
  const area = (e) => getHitRect(e, world)[2] * getHitRect(e, world)[3];
  // Small parts win over the object they sit on; otherwise the one in front does.
  const [entity] = (visible ?? getVisibleEntities(room, state, world))
    .filter((e) => isInteractive(e) && inRect(getHitRect(e, world), x, y))
    .sort((a, b) => area(a) - area(b) || b.y - a.y);
  if (entity) return { kind: 'entity', id: entity.id, entity };
  const door = (room.doors ?? []).find((d) => inRect(d.hitRect ?? d.rect, x, y));
  return door ? { kind: 'door', id: door.id, door } : null;
}

// --- Collision -------------------------------------------------------------------

/** Returns four booleans: top-left, top-right, bottom-left, bottom-right. */
function tileQuadrants(world, room, tile, layer) {
  let solid;
  if (tile !== null && typeof tile === 'object') ({ solid } = tile);
  const name = typeof tile === 'string' ? tile : tile?.tile ?? tile?.name;
  if (solid === undefined) {
    const set = world.tilesets[room.tileset];
    const def = (set?.tiles ?? set)?.[name] ?? world.tileSolidity[name];
    solid = def !== null && typeof def === 'object' ? def.solid ?? false : def;
  }
  if (solid === undefined) {
    if (layer === 'fringe') return [false, false, false, false];
    throw new Error(`Tile ${name} in ${room.id} is not in tileset ${room.tileset}`);
  }
  if (typeof solid === 'string') {
    if (!/^[01]{4}$/.test(solid)) throw new Error(`Bad solidity for tile ${name}: ${solid}`);
    return [...solid].map((c) => c === '1');
  }
  return Array(4).fill(Boolean(solid));
}

const tileGrids = new WeakMap(); // resolved room -> { world, grid }

function buildTileGrid(room, world) {
  const cached = tileGrids.get(room);
  if (cached?.world === world) return cached.grid;
  const cols = room.ground[0].length * 2;
  const rows = room.ground.length * 2;
  const solid = new Uint8Array(cols * rows);
  for (const layer of ['ground', 'fringe']) {
    (room[layer] ?? []).forEach((line, ty) => {
      [...line].forEach((ch, tx) => {
        const tile = room.legend[ch];
        if (tile === undefined) {
          if (layer === 'fringe' && ch === ' ') return;
          throw new Error(`No legend entry for '${ch}' in ${room.id}`);
        }
        tileQuadrants(world, room, tile, layer).forEach((q, i) => {
          if (q) solid[(ty * 2 + (i >> 1)) * cols + tx * 2 + (i & 1)] = 1;
        });
      });
    });
  }
  const grid = { cols, rows, cell: CELL, solid };
  tileGrids.set(room, { world, grid });
  return grid;
}

function fillRect(grid, [x, y, w, h], value) {
  const x1 = Math.min(grid.cols, Math.ceil((x + w) / CELL));
  const y1 = Math.min(grid.rows, Math.ceil((y + h) / CELL));
  for (let cy = Math.max(0, Math.floor(y / CELL)); cy < y1; cy++) {
    for (let cx = Math.max(0, Math.floor(x / CELL)); cx < x1; cx++) grid.solid[cy * grid.cols + cx] = value;
  }
}

/**
 * Walkability in 8x8 cells: `{ cols, rows, cell, solid }`, with `solid` 1 where blocked.
 * Doors override the tiles beneath them, so a door can be set into a solid wall.
 * `ignore` leaves out one actor by id, for planning that actor's own walk, or every entity
 * that a function picks out.
 */
export function buildCollisionGrid(room, state, world, ignore = null, visible = getVisibleEntities(room, state, world)) {
  const base = buildTileGrid(room, world);
  const grid = { ...base, solid: base.solid.slice() };
  const isIgnored = typeof ignore === 'function' ? ignore : ({ id }) => id === ignore;
  for (const door of room.doors ?? []) fillRect(grid, door.rect, isDoorOpen(door, state, world) ? 0 : 1);
  for (const entity of visible) {
    if (isSolidEntity(entity, world) && !isIgnored(entity)) fillRect(grid, getFootprint(entity, world), 1);
  }
  return grid;
}

/** Block the cells under a body, such as Cheryl's when somebody is to walk round her. */
export const blockBody = (grid, { x, y }) => fillRect(grid, [x - BODY, y - BODY, BODY * 2, BODY * 2], 1);

/** Everyone in the current room who walks about and cannot be walked through. */
export const solidWalkers = (state, world, visible = getVisibleEntities(currentRoom(state, world), state, world)) => visible
  .filter((entity) => isWalker(entity) && isSolidEntity(entity, world));

/** Whether the ground at (x, y) is a flight of stairs. Tiles say so with `stairs: true`. */
export function isOnStairs(state, world, x, y) {
  const room = currentRoom(state, world);
  const tile = room.legend[room.ground[Math.floor(y / TILE)]?.[Math.floor(x / TILE)]];
  const set = world.tilesets[room.tileset];
  return Boolean((set?.tiles ?? set)?.[typeof tile === 'string' ? tile : tile?.tile ?? tile?.name]?.stairs);
}

export function isSolidCell(grid, cx, cy) {
  return cx < 0 || cy < 0 || cx >= grid.cols || cy >= grid.rows || grid.solid[cy * grid.cols + cx] === 1;
}

/** Whether an actor's body standing at (x, y) touches no solid cell. */
export function isBodyFree(grid, x, y) {
  const x1 = Math.ceil((x + BODY) / CELL);
  const y1 = Math.ceil((y + BODY) / CELL);
  for (let cy = Math.floor((y - BODY) / CELL); cy < y1; cy++) {
    for (let cx = Math.floor((x - BODY) / CELL); cx < x1; cx++) if (isSolidCell(grid, cx, cy)) return false;
  }
  return true;
}

/** Restore saves against the current collision layout of rooms that opt in. */
export function reconcileRoomLayouts(state, world) {
  for (const [id, layout] of Object.entries(world.roomLayouts ?? {})) {
    const room = getRoom(world, id, state.cityPhase);
    const revised = state.roomLayouts[id] !== layout;
    if (revised) {
      const localIds = new Set((room.entities ?? []).map((entity) => entity.id));
      const actors = new Set([...Object.keys(state.npcStates), ...Object.keys(state.movers)]);
      for (const actorId of actors) {
        const actor = state.npcStates[actorId];
        const home = world.npcs[actorId]?.room ?? (localIds.has(actorId) ? id : null);
        if ((actor?.room ?? home) !== id) continue;
        // Keep scripted visibility and appearance. Only movement belonged to the old map.
        if (actor) {
          for (const key of ['x', 'y', 'moving', 'moveTicks', 'routineAt', 'routineWait']) delete actor[key];
        }
        delete state.movers[actorId];
      }
      state.roomLayouts[id] = layout;
    }
    if (id !== state.currentRoom) continue;
    const relocated = relocateIfBlocked(state, room, world);
    if (revised || relocated) {
      state.path = null;
      state.camera = null;
      state.tweens = state.tweens.filter(({ kind }) => kind !== 'camera');
      state.doorLatch = null;
      state.insideTriggers = [];
      state.cheryl.moving = false;
      delete state.movers.cheryl;
      updateMusicZone(state, world);
    }
  }
}

function relocateIfBlocked(state, room, world) {
  // Walkers come and go, so they matter only if one is standing right on her.
  const grid = buildCollisionGrid(room, state, world, isWalker);
  const walkers = solidWalkers(state, world);
  const isClear = (at) => !walkers.some((walker) => bodiesTouch(walker, at));
  const { x, y } = state.cheryl;
  const spawn = Object.values(room.spawns).find((at) => isBodyFree(grid, at.x, at.y));
  if (!spawn) return false;
  const queue = [];
  const seen = new Uint8Array(grid.solid.length);
  const enqueue = (cx, cy) => {
    if (isSolidCell(grid, cx, cy)) return;
    const index = cy * grid.cols + cx;
    if (seen[index]) return;
    seen[index] = 1;
    queue.push(index);
  };
  const savedCell = Math.floor(y / CELL) * grid.cols + Math.floor(x / CELL);
  const savedFits = isBodyFree(grid, x, y) && isClear(state.cheryl);
  enqueue(Math.floor(spawn.x / CELL), Math.floor(spawn.y / CELL));
  let nearestDistance = Infinity;
  let nearest;
  // Diagonal paths also require both cardinal neighbors to be clear, so a flood
  // through cardinal neighbors covers the same component as the pathfinder.
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    if (savedFits && index === savedCell) return false;
    const cx = index % grid.cols;
    const cy = Math.floor(index / grid.cols);
    const px = cx * CELL + BODY;
    const py = cy * CELL + BODY;
    const distance = (px - x) ** 2 + (py - y) ** 2;
    if (distance < nearestDistance && isClear({ x: px, y: py })) {
      nearestDistance = distance;
      nearest = { x: px, y: py };
    }
    enqueue(cx - 1, cy);
    enqueue(cx + 1, cy);
    enqueue(cx, cy - 1);
    enqueue(cx, cy + 1);
  }
  Object.assign(state.cheryl, nearest ?? { x: spawn.x, y: spawn.y });
  return true;
}

// --- Camera ------------------------------------------------------------------------

/** Move a point so that a view centred on it stays inside the room. */
export function clampFocus(room, x, y) {
  const { w, h } = roomSize(room);
  const clamp = (v, size, view) => (size <= view ? size / 2 : Math.min(Math.max(v, view / 2), size - view / 2));
  return { x: clamp(x, w, VIEW_W), y: clamp(y, h, VIEW_H) };
}

/** Top-left of the view in whole room pixels, centred on `state.camera` or on Cheryl. */
export function cameraFor(state, world) {
  const at = state.camera ?? state.cheryl;
  const focus = clampFocus(currentRoom(state, world), at.x, at.y);
  return { x: Math.round(focus.x - VIEW_W / 2), y: Math.round(focus.y - VIEW_H / 2) };
}
