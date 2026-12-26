// The script interpreter, and the effects scripts share with the simulation:
// room changes, scripted walks and screen tweens. See docs/ARCHITECTURE.md section 7.
//
// `ctx` is `{ state, world, events }` throughout. All progress lives in `state`:
//   script.stack    frames of { id, at }, where `at` is a path of keys into the script
//   script.wait     what the script is waiting for, or null
//   script.dialog   the line on screen
//   script.choice   the open choice
import {
  blockBody, bodiesTouch, buildCollisionGrid, clampFocus, controlValue, currentRoom, evaluateCondition, findEntity,
  getItem, getRoom, getVisibleEntities, inRect, isBodyFree, isNpc, isOnStairs, isSolidEntity, isWalker, musicFor,
  updateMusicZone, BODY, CELL,
} from './world.js';
import { findPath, hasClearLine, walkToward } from './pathfinding.js';
import { CARDINALS, DIRECTIONS, FACINGS } from './state.js';
import { keysForMove } from './input.js';
import { getStage } from './stages.js';
import { UI_LAYOUT, choiceGrid, hitTestUI, isCreditsChoice, wrapText } from './ui-layout.js';

export const WALK_SPEED = 1.5;
const NPC_SPEED = 1;
export const STAIR_PACE = 0.8; // of anyone's usual speed
const PATIENCE = 45; // ticks a walker waits for Cheryl to move before looking for a way round her
const MAX_DETOURS = 4; // failed looks before giving up on that leg of the round
const ASIDE_REACH = 5; // cells a walker will go to clear the way
const ASIDE_WAIT = 40; // ticks spent there
const STEP_TICKS = 16; // ticks of walking per footstep
const BLIP_CHARS = 4; // characters per dialog blip
const MAX_INSTANT_STEPS = 1000;
const STAGE_GUARD_TICKS = 20;
const CUTAWAY_FADE = 10; // ticks to black, and as many back up
const CUTAWAY_PAN = 30; // when the place to show is in the room she is in

const TOAST_TICKS = 150;
const TOAST_READ_TICKS = 45; // enough to have read one
const PULSE_TICKS = 150;
const TAP_GRACE = 25; // after a script, long enough for the tap that follows the one that closed it

export const sfx = (ctx, id) => ctx.events.push({ type: 'sfx', id });

/**
 * Say something in passing, without stopping play, and point out the HUD button it is about. A pickup names its
 * `item`. It takes the place of any from before this script, and goes ahead of whatever else is waiting, so that
 * it is seen while it is news. Things picked up together take turns.
 */
export function announce({ notices }, text, button, item = null) {
  const toast = { text, left: TOAST_TICKS, ...(item && { item }) };
  if (item) {
    notices.toasts = notices.toasts.filter((old) => !old.item || !old.isOld);
    const waiting = notices.toasts.findIndex((old) => !old.item);
    notices.toasts.splice(waiting < 0 ? notices.toasts.length : waiting, 0, toast);
  } else notices.toasts.push(toast);
  notices.pulse[button] = PULSE_TICKS;
}

/** Forget the news of anything she no longer has, and the lit satchel with it if there was no other. */
export function dropSpentToasts({ notices, inventory }) {
  const left = notices.toasts.filter(({ item }) => !item || inventory.includes(item));
  if (left.length === notices.toasts.length) return;
  notices.toasts = left;
  if (!left.some(({ item }) => item)) delete notices.pulse.bag;
}

/** Something else is happening: a pickup she has had time to read of is over, and the rest are old news. */
function agePickups({ notices }) {
  notices.toasts = notices.toasts.filter(({ item, left }) => !item || left > TOAST_TICKS - TOAST_READ_TICKS);
  for (const toast of notices.toasts) if (toast.item) toast.isOld = true;
}

export function syncMusic({ state, world, events }, before = musicFor(state, world)) {
  updateMusicZone(state, world);
  const after = musicFor(state, world);
  if (after !== before) events.push({ type: 'music', id: after });
}

// --- Actors --------------------------------------------------------------------

/** Move an actor or change its look. Cheryl keeps her own record; others are overrides. */
function patchActor(state, id, patch) {
  if (id === 'cheryl') Object.assign(state.cheryl, patch);
  else state.npcStates[id] = { ...state.npcStates[id], ...patch };
}

/** Count one tick of Cheryl walking. Jogging counts three for every two, so her legs keep up with her. */
export function markWalking(ctx, isJogging = false) {
  const { cheryl, stats, tick } = ctx.state;
  const before = cheryl.moveTicks;
  cheryl.moving = true;
  cheryl.moveTicks += isJogging && tick % 2 === 0 ? 2 : 1;
  if (Math.floor(cheryl.moveTicks / STEP_TICKS) > Math.floor(before / STEP_TICKS)) {
    stats.steps++;
    sfx(ctx, isOnStairs(ctx.state, ctx.world, cheryl.x, cheryl.y) ? 'step_stair' : 'step_stone');
  }
}

export function markStanding(cheryl) {
  cheryl.moving = false;
  cheryl.moveTicks = 0;
}

/** Put Cheryl at a spawn. Doors she arrives in stay quiet until she steps out of them. */
export function changeRoom(ctx, to, spawnName) {
  const { state, world, events } = ctx;
  const from = state.currentRoom;
  const oldMusic = musicFor(state, world);
  const room = getRoom(world, to, state.cityPhase);
  const spawn = room.spawns?.[spawnName];
  if (!spawn) throw new Error(`Unknown spawn: ${to} ${spawnName}`);
  state.currentRoom = to;
  state.visitedRooms ??= [];
  if (!state.visitedRooms.includes(to)) state.visitedRooms.push(to);
  if (from !== to) state.musicZone = null;
  Object.assign(state.cheryl, { x: spawn.x, y: spawn.y, facing: spawn.facing ?? state.cheryl.facing });
  markStanding(state.cheryl);
  state.path = null;
  // Finish walks in the room being left; nobody is there to see them.
  for (const [id, mover] of Object.entries(state.movers)) {
    if (id !== 'cheryl') patchActor(state, id, { x: mover.to[0], y: mover.to[1], moving: false });
  }
  state.movers = {};
  state.camera = null;
  state.cutaway = null;
  state.tweens = state.tweens.filter((t) => t.kind !== 'camera');
  state.insideTriggers = [];
  state.doorLatch = (room.doors ?? []).find((d) => inRect(d.rect, spawn.x, spawn.y))?.id ?? null;
  // Whatever direction brought her here was not meant for this room: see updateDoorHold.
  const { x, y } = state.ui.nav;
  state.doorHold = x !== 0 || y !== 0
    ? { x, y, at: [spawn.x, spawn.y], into: DIRECTIONS[state.cheryl.facing].map(Math.sign) } : null;
  events.push({ type: 'room', from, to });
  syncMusic(ctx, oldMusic);
}

/** Walkers do not get in each other's way; only Cheryl and whatever stands still can block one. */
const gridFor = (state, world, id) =>
  buildCollisionGrid(currentRoom(state, world), state, world, (entity) => entity.id === id || isWalker(entity));

const endsAt = (points, from, to) => {
  const end = points.at(-1) ?? from;
  return end[0] === to[0] && end[1] === to[1];
};

/**
 * Send an actor walking. The time limit guarantees that a scripted walk arrives. A `routine`
 * walk has none: it waits for Cheryl or goes round her, and is never seen to jump.
 */
export function startWalk(ctx, id, to, { speed, ticks, dir, routine = false } = {}) {
  const { state, world } = ctx;
  const actor = id === 'cheryl' ? state.cheryl : findEntity(state, world, id);
  if (!actor) {
    // Not in this room (or not anywhere): no walk to see.
    patchActor(state, id, { x: to[0], y: to[1] });
    return;
  }
  const from = [actor.x, actor.y];
  let points = findPath(gridFor(state, world, id), from, to) ?? [];
  if (!endsAt(points, from, to)) {
    if (routine) return;
    // Scripts may send someone where walkers cannot go, such as through a wall gap.
    points = [[...to]];
  }
  const pace = speed ?? (id === 'cheryl' ? WALK_SPEED : NPC_SPEED);
  let length = 0;
  [from, ...points].reduce((a, b) => {
    length += Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
    return b;
  });
  state.movers[id] = {
    to: [...to], points, speed: pace, left: ticks ?? Math.ceil(length / (pace * STAIR_PACE)) + 120, dir: dir ?? null,
    ...(routine ? { routine, waited: 0 } : {}),
  };
}

/** Whether a walker is standing still for Cheryl: she is on her way to them, or talking with them. */
export const isAttending = (state, id) => state.path?.target === id || state.script?.partner === id;

/** Whether a body going straight from one point to another would touch a standing one. */
function passesThrough([ax, ay], [bx, by], body) {
  const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)));
  for (let i = 1; i <= steps; i++) {
    if (bodiesTouch({ x: ax + ((bx - ax) * i) / steps, y: ay + ((by - ay) * i) / steps }, body)) return true;
  }
  return false;
}

/** Cell centres within `reach` cells that a walker could go straight to without touching Cheryl, nearest first. */
function clearSpots(grid, { x, y }, cheryl, reach) {
  const spots = [];
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const to = [(Math.floor(x / CELL) + dx) * CELL + BODY, (Math.floor(y / CELL) + dy) * CELL + BODY];
      if (!isBodyFree(grid, ...to) || passesThrough([x, y], to, cheryl) || !hasClearLine(grid, [x, y], to)) continue;
      spots.push({ to, distance: (to[0] - x) ** 2 + (to[1] - y) ** 2 });
    }
  }
  return spots.sort((a, b) => a.distance - b.distance);
}

/** A routine walk that Cheryl is standing in: wait a little, then go round her, or else give up on it. */
function waitForCheryl(ctx, id, actor, mover) {
  const { state, world } = ctx;
  patchActor(state, id, { moving: false, moveTicks: 0 });
  if (++mover.waited % PATIENCE !== 0) return;
  // Up against her there may be no cell of the grid between them, so step back before setting off.
  const grid = gridFor(state, world, id);
  const spots = clearSpots(grid, actor, state.cheryl, 2);
  blockBody(grid, state.cheryl);
  const [start] = spots.filter(({ to }) => isBodyFree(grid, ...to));
  const points = start && findPath(grid, start.to, mover.to);
  if (points && endsAt(points, start.to, mover.to)) mover.points = [start.to, ...points];
  else if (mover.waited >= PATIENCE * MAX_DETOURS) delete state.movers[id];
}

/**
 * Have a walker clear the way for Cheryl, who is pushing along `dir`: to the nearest spot that is
 * off her line, or if there is none, ahead of her. The interrupted leg starts again afterwards.
 */
export function stepAside(ctx, walker, dir) {
  const { state, world } = ctx;
  const { cheryl } = state;
  const width = BODY * 2 * (Math.abs(dir[0]) + Math.abs(dir[1]));
  const ahead = ([x, y]) => (x - cheryl.x) * dir[0] + (y - cheryl.y) * dir[1];
  const across = ([x, y]) => Math.abs((x - cheryl.x) * dir[1] - (y - cheryl.y) * dir[0]);
  const spots = clearSpots(gridFor(state, world, walker.id), walker, cheryl, ASIDE_REACH).map(({ to }) => to);
  const to = spots.find((at) => across(at) >= width || ahead(at) <= -BODY * 2) ??
    spots.reduce((best, at) => (best && ahead(best) >= ahead(at) ? best : at), null);
  if (!to) return;
  const own = (state.npcStates[walker.id] ??= {});
  const { [walker.id]: mover } = state.movers;
  if (mover && !mover.aside) own.routineAt = ((own.routineAt ?? 1) + walker.routine.length - 1) % walker.routine.length;
  own.routineWait = Math.max(own.routineWait ?? 0, ASIDE_WAIT);
  state.movers[walker.id] = {
    to, points: [to], speed: NPC_SPEED, left: 0, dir: null, routine: true, aside: true, waited: 0,
  };
}

function finishWalk(ctx, id) {
  const { state } = ctx;
  const { to, dir } = state.movers[id];
  delete state.movers[id];
  const patch = { x: to[0], y: to[1], moving: false, moveTicks: 0 };
  if (dir) patch.facing = dir;
  patchActor(state, id, patch);
  if (id === 'cheryl') syncMusic(ctx);
}

/** Advance every scripted or routine walk by one tick. */
export function updateMovers(ctx) {
  const { state, world } = ctx;
  const movers = Object.entries(state.movers);
  if (movers.length === 0) return;
  // Looked up once: each of them only changes their own record below.
  const present = new Map(getVisibleEntities(currentRoom(state, world), state, world).map((entity) => [entity.id, entity]));
  for (const [id, mover] of movers) {
    const actor = id === 'cheryl' ? state.cheryl : present.get(id);
    if (!actor || mover.points.length === 0) {
      finishWalk(ctx, id);
      continue;
    }
    if (mover.routine && isAttending(state, id)) {
      patchActor(state, id, { moving: false, moveTicks: 0 });
      continue;
    }
    const speed = mover.speed * (isOnStairs(state, world, actor.x, actor.y) ? STAIR_PACE : 1);
    const next = walkToward({ facing: 'down', ...actor }, mover.points[0], speed, id === 'cheryl' ? FACINGS : CARDINALS);
    // NPCs give way to Cheryl. During play that has no time limit, so none can land on her.
    const obstructed = (at) => id !== 'cheryl' && isSolidEntity(actor, world) && bodiesTouch(at, state.cheryl);
    const timedOut = !mover.routine && --mover.left <= 0;
    if (timedOut && (state.mode === 'script' || !obstructed({ x: mover.to[0], y: mover.to[1] }))) {
      finishWalk(ctx, id);
      continue;
    }
    if (obstructed(next) && !bodiesTouch(actor, state.cheryl)) {
      if (mover.routine) waitForCheryl(ctx, id, actor, mover);
      else patchActor(state, id, { moving: false, moveTicks: 0 });
      continue;
    }
    if (mover.routine) mover.waited = 0;
    if (next.arrived) mover.points.shift();
    patchActor(state, id, { x: next.x, y: next.y, facing: next.facing });
    if (id === 'cheryl') markWalking(ctx);
    else patchActor(state, id, { moving: true, moveTicks: (actor.moveTicks ?? 0) + 1 });
    if (mover.points.length === 0) finishWalk(ctx, id);
    else if (id === 'cheryl') syncMusic(ctx);
  }
}

// --- Screen effects ----------------------------------------------------------------

function startTween(state, tween) {
  state.tweens = state.tweens.filter((t) => t.kind !== tween.kind);
  if (tween.ticks > 0) state.tweens.push({ ...tween, elapsed: 0 });
}

/** Change a screen level now, or over `ticks`. A timed shake holds, then stops. */
export function setLevel(state, kind, level, ticks = 0) {
  const from = state.screen[kind];
  if (kind === 'shake' || ticks <= 0) state.screen[kind] = level;
  startTween(state, kind === 'shake' ? { kind, from: level, to: level, end: 0, ticks } : { kind, from, to: level, end: level, ticks });
}

/** Pan to centre on a room point, or back to Cheryl for null. */
function panCamera(ctx, to, ticks = 0) {
  const { state, world } = ctx;
  const room = currentRoom(state, world);
  const at = state.camera ?? state.cheryl;
  // Clamped at both ends, so no part of the pan is spent beyond the room's edge.
  const from = clampFocus(room, at.x, at.y);
  const target = to && clampFocus(room, to[0], to[1]);
  state.camera = ticks > 0 ? from : target;
  startTween(state, { kind: 'camera', from, to: target, ticks });
}

export function updateTweens(ctx) {
  const { state, world } = ctx;
  for (const tween of state.tweens) {
    tween.elapsed++;
    const done = tween.elapsed >= tween.ticks;
    const t = tween.elapsed / tween.ticks;
    if (tween.kind === 'camera') {
      const to = tween.to ?? clampFocus(currentRoom(state, world), state.cheryl.x, state.cheryl.y);
      const ease = t * t * (3 - 2 * t);
      state.camera = done
        ? tween.to
        : { x: tween.from.x + (to.x - tween.from.x) * ease, y: tween.from.y + (to.y - tween.from.y) * ease };
    } else {
      state.screen[tween.kind] = done ? tween.end : tween.from + (tween.to - tween.from) * t;
    }
  }
  state.tweens = state.tweens.filter((t) => t.elapsed < t.ticks);
}

// --- Dialog ---------------------------------------------------------------------------

function openDialog(ctx, step) {
  const { world } = ctx;
  const { text, lines: perPage } = UI_LAYOUT.dialog;
  const pages = [];
  for (const passage of [].concat(step.say)) {
    const lines = wrapText(passage, text.w);
    for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  }
  const speaker = world.npcs[step.by];
  const by = step.by ?? null;
  const dialog = {
    by,
    name: by === null ? null : speaker?.name ?? (by === 'cheryl' ? 'Cheryl' : by),
    portrait: step.portrait ?? speaker?.portrait ?? by ?? 'cheryl',
    ...(step.mood ? { mood: step.mood } : {}),
    voice: speaker?.voice ?? 'cheryl',
    pages, page: 0, lines: [], shown: 0, total: 0, done: false, more: false,
  };
  showPage(dialog, 0);
  return dialog;
}

function showPage(dialog, page) {
  dialog.page = page;
  dialog.lines = dialog.pages[page];
  dialog.total = dialog.lines.reduce((n, line) => n + line.length, 0);
  dialog.more = page < dialog.pages.length - 1;
  dialog.shown = 0;
  dialog.done = dialog.total === 0;
}

function typeOn(ctx, dialog, count) {
  if (dialog.done) return;
  const before = dialog.shown;
  dialog.shown = Math.min(dialog.total, before + count);
  dialog.done = dialog.shown === dialog.total;
  if (Math.floor(before / BLIP_CHARS) !== Math.floor(dialog.shown / BLIP_CHARS)) {
    ctx.events.push({ type: 'blip', voice: dialog.voice });
  }
}

// --- Steps -----------------------------------------------------------------------------

/** Wait for a step's `ticks`, unless it is `async`. */
const waitTicks = (step, ticks = step.ticks) => (ticks > 0 && !step.async ? { type: 'ticks', left: ticks } : null);

const topFrame = (script) => script.stack[script.stack.length - 1];

/** Enter the nested step list at `keys` below the current step, or skip the step if absent. */
function enter(ctx, step, ...keys) {
  const frame = topFrame(ctx.state.script);
  const block = keys.reduce((node, key) => node?.[key], step);
  if (block?.length > 0) frame.at = [...frame.at, ...keys, 0];
  else frame.at[frame.at.length - 1]++;
}

/** Apply every update or none of them. Returns whether they were applied. */
function writeControls(state, world, updates) {
  const next = {};
  for (const { id, value, delta } of updates) {
    const old = controlValue(state, world, id);
    if (Object.hasOwn(next, id)) throw new Error(`Control written twice: ${id}`);
    next[id] = delta === undefined ? value : old + delta;
    const { domain } = world.controls[id];
    const allowed = Array.isArray(domain)
      ? domain.includes(next[id])
      : Number.isInteger(next[id]) && next[id] >= domain.min && next[id] <= domain.max;
    if (!allowed) return false;
  }
  Object.assign(state.controls, next);
  return true;
}

// Each handler applies a step and returns what to wait for, if anything. Those that
// move the script position themselves are listed in BRANCHING.
const STEPS = {
  if(ctx, step) {
    enter(ctx, step, evaluateCondition(step.if, ctx.state, ctx.world) ? 'then' : 'else');
  },
  choice(ctx, step) {
    const { state, world } = ctx;
    const options = step.choice
      .map(({ text, when, cancel, default: def }, index) => ({
        index, text, when, cancel: Boolean(cancel),
        isDefault: def === true || (Boolean(def) && evaluateCondition(def, state, world)),
      }))
      .filter(({ when }) => evaluateCondition(when, state, world));
    if (options.length === 0) {
      enter(ctx, step, 'nothing');
      return null;
    }
    const defaultIndex = options.findIndex((o) => o.isDefault);
    const layout = step.layout ?? null;
    if (layout === 'bottom') state.script.dialog = null;
    state.script.choice = {
      options: options.map(({ index, text, cancel }) => ({ index, text, cancel })),
      cursor: defaultIndex >= 0 ? defaultIndex : 0,
      ...(layout ? { layout } : {}),
    };
    return { type: 'choice' };
  },
  stage({ state, world, intents }, step) {
    const id = step.stage;
    const def = getStage(id);
    if (!def) throw new Error(`Unknown stage: ${id}`);
    const held = intents?.moveKeys?.held ?? keysForMove(intents?.move ?? state.ui.nav);
    state.script.stage = {
      id, tick: 0, guardTicks: def.guardTicks ?? STAGE_GUARD_TICKS,
      held: held.length ? [...held] : null,
      data: def.init(state, world, step),
    };
    state.ui.nav = { x: 0, y: 0, ticks: 0 };
    state.screen.overlay = `stage:${id}`;
    state.screen.overlayTick = 0;
    return { type: 'stage', id };
  },
  writeControls(ctx, step) {
    const applied = writeControls(ctx.state, ctx.world, step.writeControls);
    enter(ctx, step, applied ? 'then' : 'else');
  },
  say({ state, world, events }, step) {
    const dialog = openDialog({ state, world, events }, step);
    state.script.dialog = dialog;
    // A timed line is short-lived, so show it whole to leave all its time for reading.
    // On the scrolling credits the dialog box is hidden, so reveal immediately for one-press continue.
    if (step.ticks) typeOn({ events }, dialog, dialog.total);
    else if (state.screen.overlay === 'credits_roll') dialog.revealed = dialog.total;
    return { type: 'say', left: step.ticks ?? null };
  },
  walk(ctx, step) {
    startWalk(ctx, step.walk, step.to, step);
    return step.async ? null : { type: 'walk', actor: step.walk };
  },
  anim({ state }, step) {
    patchActor(state, step.anim, { anim: step.play ?? null, animTick: state.tick });
    if (!state.script.anims.includes(step.anim)) state.script.anims.push(step.anim);
    return waitTicks(step);
  },
  face({ state }, step) {
    patchActor(state, step.face, { facing: step.dir });
  },
  npc({ state }, step) {
    patchActor(state, step.npc, step.patch);
    if ('x' in step.patch || 'y' in step.patch) delete state.movers[step.npc];
  },
  set({ state }, step) {
    const value = step.value ?? true;
    if (value === false) delete state.flags[step.set]; // absent means false
    else state.flags[step.set] = value;
  },
  unset({ state }, step) {
    delete state.flags[step.unset];
  },
  give({ state, world, events }, step) {
    const { name } = getItem(world, step.give, state); // throws for an unknown item
    if (state.inventory.includes(step.give)) return;
    state.inventory.push(step.give);
    events.push({ type: 'give', id: step.give });
    announce(state, `Got: ${name}`, 'bag', step.give);
  },
  take({ state }, step) {
    state.inventory = state.inventory.filter((id) => id !== step.take);
    if (state.equippedItem === step.take) state.equippedItem = null;
    dropSpentToasts(state);
    // Nor is the satchel lit for it, if she had already read that she had it.
    if (!state.notices.toasts.some(({ item }) => item)) delete state.notices.pulse.bag;
    state.ui.invCursor = Math.min(state.ui.invCursor, Math.max(0, state.inventory.length - 1));
  },
  /**
   * `{ equip: itemId }` puts a carried item in Cheryl's hand. Using an item deselects it, so a script
   * that changes a tool in place, such as filling a can, says this to keep it out. Without the item it
   * does nothing.
   */
  equip({ state }, step) {
    if (state.inventory.includes(step.equip)) state.equippedItem = step.equip;
  },
  note({ state, world, events }, step) {
    if (!Object.hasOwn(world.notes, step.note)) throw new Error(`Unknown note: ${step.note}`);
    if (state.notebook.some((n) => n.id === step.note)) return;
    state.notebook.push({ id: step.note, done: false });
    events.push({ type: 'note', id: step.note });
  },
  noteDone({ state, world, events }, step) {
    if (!Object.hasOwn(world.notes, step.noteDone)) throw new Error(`Unknown note: ${step.noteDone}`);
    const entry = state.notebook.find((n) => n.id === step.noteDone);
    if (entry?.done) return;
    // Solving something before hearing of it still records it, already ticked off.
    if (entry) entry.done = true;
    else state.notebook.push({ id: step.noteDone, done: true });
    state.stats.puzzles++;
    events.push({ type: 'noteDone', id: step.noteDone });
  },
  camera(ctx, step) {
    ctx.state.script.touchedScreen = true;
    panCamera(ctx, step.camera, step.ticks);
    return waitTicks(step);
  },
  /**
   * `{ cutaway: { room, x, y } }` shows a point of another room through a short fade, and
   * `{ cutaway: null }` comes back. Only the view goes: Cheryl, her room, her camera and the music stay
   * as they are, so nothing that happens meanwhile can leave her there. In the room she is already in
   * it pans instead.
   */
  cutaway(ctx, { cutaway: to }) {
    const { state, world } = ctx;
    if (to) getRoom(world, to.room, state.cityPhase); // throws for an unknown room
    state.script.touchedScreen = true;
    if (!state.cutaway && (!to || to.room === state.currentRoom)) {
      if (!to && !state.camera) return null; // back already, as after loading a save made meanwhile
      panCamera(ctx, to && [to.x, to.y], CUTAWAY_PAN);
      return { type: 'ticks', left: CUTAWAY_PAN };
    }
    setLevel(state, 'fade', 1, CUTAWAY_FADE);
    return { type: 'cutaway', to: to && { room: to.room, x: to.x, y: to.y }, left: CUTAWAY_FADE, isCut: false };
  },
  // `save: true` is a checkpoint: a save made here takes the script up again from this wait.
  wait(ctx, step) {
    if (step.save) ctx.events.push({ type: 'save' });
    return waitTicks(step, step.wait);
  },
  fade({ state }, step) {
    state.script.touchedScreen = true;
    setLevel(state, 'fade', step.fade, step.ticks);
    return waitTicks(step);
  },
  shake({ state }, step) {
    state.script.touchedScreen = true;
    setLevel(state, 'shake', step.shake, step.ticks);
    return waitTicks(step);
  },
  wrongness({ state }, step) {
    state.script.touchedScreen = true;
    setLevel(state, 'wrongness', step.wrongness, step.ticks);
    return waitTicks(step);
  },
  overlay({ state }, step) {
    state.script.touchedScreen = true;
    state.screen.overlay = step.overlay;
    state.screen.overlayTick = 0;
    return waitTicks(step);
  },
  sfx(ctx, step) {
    sfx(ctx, step.sfx);
  },
  music({ events }, step) {
    events.push({ type: 'music', id: step.music });
  },
  phase(ctx, step) {
    const { state, world, events } = ctx;
    const before = musicFor(state, world);
    // Out of sight, everyone goes to wherever the new phase puts them, and not where a script
    // or their round last left them.
    const seen = new Set(getVisibleEntities(currentRoom(state, world), state, world).map(({ id }) => id));
    for (const [id, own] of Object.entries(state.npcStates)) {
      if (seen.has(id)) continue;
      for (const key of ['x', 'y', 'facing', 'moving', 'moveTicks', 'routineAt', 'routineWait']) delete own[key];
    }
    state.cityPhase = step.phase;
    events.push({ type: 'phase', id: step.phase });
    syncMusic(ctx, before);
  },
  goto(ctx, step) {
    changeRoom(ctx, step.goto, step.spawn);
  },
  run({ state, world }, step) {
    // A menu can restart itself after a choice without keeping a frame for each attempt.
    if (step.tail) state.script.stack.pop();
    pushFrame(state, world, step.run);
  },
  end({ state }, step) {
    // A use that turned out not to help leaves the item in hand for another try.
    const { item } = state.script;
    if (step.success === false && state.inventory.includes(item)) state.equippedItem = item;
    state.script.stack = [];
  },
  /**
   * Leave the game for the title screen. It does not save: a save is loaded in the mode it was
   * made in, so one made here would lead Continue straight back to the title. Put a
   * `{ wait, save: true }` before it.
   */
  title({ state, events }) {
    state.script.stack = [];
    state.mode = 'title';
    state.path = null;
    state.equippedItem = null;
    markStanding(state.cheryl);
    state.ui.hasSave = true;
    state.ui.titleCursor = 1;
    events.push({ type: 'title' });
  },
};

const BRANCHING = new Set(['if', 'choice', 'stage', 'writeControls']);
export const STEP_NAMES = Object.freeze(Object.keys(STEPS));

// --- Running ----------------------------------------------------------------------------

function pushFrame(state, world, id) {
  if (!Object.hasOwn(world.scripts, id)) throw new Error(`Unknown script: ${id}`);
  state.script.stack.push({ id, at: [0] });
}

/**
 * Begin a script and run it up to its first wait. Queued movement is dropped.
 * `item` is the item whose use started it; it is deselected unless the script
 * finishes with `{ end: true, success: false }`. `partner` is a walker who stops for it.
 * `tried` is `[itemId, entityId]` for an item that the entity has no use for, which stays in hand.
 */
export function startScript(ctx, id, { item = null, partner = null, tried = null } = {}) {
  const { state, world } = ctx;
  const savedPath = state.path;
  agePickups(state);
  state.mode = 'script';
  state.path = null;
  state.ui.combineWith = null;
  if (item !== null) state.equippedItem = null;
  state.script = {
    stack: [], wait: null, dialog: null, choice: null, stage: null, anims: [], item, partner,
    waited: false, touchedScreen: false, savedPath,
    ...(tried ? { tried } : {}),
  };
  pushFrame(state, world, id);
  run(ctx);
  if (state.script) markStanding(state.cheryl);
}

/** Leave a finished nested list and step past the `if` or `choice` that held it. */
function leaveBlock(at) {
  at.pop();
  while (typeof at.at(-1) === 'string') {
    const key = at.pop();
    // Paths look like [2, 'choice', 0, 'then', 1]: the option number is not a step.
    if (key === 'then' && at.at(-2) === 'choice') at.pop();
  }
  at[at.length - 1]++;
}

function run(ctx) {
  const { state, world } = ctx;
  const { script } = state;
  script.wait = null;
  for (let budget = MAX_INSTANT_STEPS; budget > 0; budget--) {
    const frame = topFrame(script);
    if (!frame) {
      finishScript(ctx);
      return;
    }
    const block = frame.at.slice(0, -1).reduce((node, key) => node[key], world.scripts[frame.id]);
    const step = block[frame.at.at(-1)];
    if (step === undefined) {
      if (frame.at.length === 1) script.stack.pop();
      else leaveBlock(frame.at);
      continue;
    }
    const name = STEP_NAMES.find((key) => key in step);
    if (!name) throw new Error(`Unknown step in ${frame.id}: ${JSON.stringify(step)}`);
    if (!BRANCHING.has(name)) frame.at[frame.at.length - 1]++;
    const wait = STEPS[name](ctx, step);
    if (wait) {
      script.wait = wait;
      script.waited = true;
      delete script.savedPath;
      // A line stays up behind the choice that answers it, but not through anything else.
      if (wait.type !== 'say' && wait.type !== 'choice') script.dialog = null;
      return;
    }
  }
  throw new Error(`Script never waits or ends: ${topFrame(script)?.id}`);
}

function finishScript(ctx) {
  const { state, events } = ctx;
  const { anims, waited, touchedScreen, savedPath } = state.script;
  for (const id of anims) patchActor(state, id, { anim: null });
  if (state.movers.cheryl) finishWalk(ctx, 'cheryl');
  state.script = null;
  const isLeaving = state.mode === 'title';
  if (!isLeaving) state.mode = 'play';
  if (waited !== false) state.notices.tapGrace = TAP_GRACE;
  // A cutscene that forgot to clean up must not leave the screen black, while an instant
  // non-blocking cue (like an arrival sound) leaves an active door fade-in and walk undisturbed.
  if (waited !== false || touchedScreen) {
    state.camera = null;
    state.cutaway = null;
    state.tweens = [];
    Object.assign(state.screen, { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 });
  } else if (!isLeaving && savedPath) {
    state.path = savedPath;
  }
  if (!isLeaving) events.push({ type: 'save' });
}

/** Advance the running script by one tick. `nav` is this tick's menu direction. */
export function updateScript(ctx, intents, nav) {
  const { state, world } = ctx;
  const { script } = state;
  const { wait } = script;
  const hit = intents.click && hitTestUI(intents.click.x, intents.click.y, state, world);

  if (wait?.type === 'ticks') {
    if (--wait.left > 0) return;
  } else if (wait?.type === 'cutaway') {
    if (--wait.left > 0) return;
    if (!wait.isCut) {
      state.cutaway = wait.to;
      setLevel(state, 'fade', 0, CUTAWAY_FADE);
      Object.assign(wait, { isCut: true, left: CUTAWAY_FADE });
      return;
    }
  } else if (wait?.type === 'walk') {
    if (state.movers[wait.actor]) return;
  } else if (wait?.type === 'say') {
    if (!updateSay(ctx, intents.interact || hit?.area === 'dialog' || hit?.area === 'outside')) return;
  } else if (wait?.type === 'choice') {
    if (!updateChoice(ctx, intents, nav, hit)) return;
  } else if (wait?.type === 'stage') {
    if (!updateStage(ctx, intents, nav, hit)) return;
  }
  run(ctx);
}

/** Returns true when the stage has selected an outcome. */
function updateStage(ctx, intents, nav, hit) {
  const { state, world } = ctx;
  const { script } = state;
  const { stage } = script;
  const def = getStage(stage.id);
  const interact = stage.tick >= stage.guardTicks && intents.interact;
  stage.tick++;
  const result = intents.cancel && !def.handlesCancel
    ? { outcome: 'back' }
    : def.step(stage.data, {
      nav, interact, cancel: intents.cancel, click: hit ? null : intents.click,
    }, { state, world, sfx: (id) => sfx(ctx, id) });
  if (!result) return false;

  const frame = topFrame(script);
  const step = frame.at.reduce((node, key) => node[key], world.scripts[frame.id]);
  script.stage = null;
  script.wait = null;
  state.screen.overlay = null;
  state.screen.overlayTick = 0;
  if (step.on && Object.hasOwn(step.on, result.outcome)) enter(ctx, step, 'on', result.outcome);
  else enter(ctx, step);
  return true;
}

/** Returns true when the line has been read. */
function updateSay(ctx, confirm) {
  const { dialog, wait } = ctx.state.script;
  if (wait.left !== null) {
    // Timed lines cannot be skipped, so the cutscene keeps time.
    return --wait.left <= 0;
  }
  if (!confirm) {
    typeOn(ctx, dialog, 1);
    return false;
  }
  if (!dialog.done) {
    dialog.shown = dialog.total;
    dialog.done = true;
    return false;
  }
  if (!dialog.more) return true;
  showPage(dialog, dialog.page + 1);
  return false;
}

/** Returns true when an option has been chosen. */
function updateChoice(ctx, intents, nav, hit) {
  const { script } = ctx.state;
  const { choice } = script;
  const count = choice.options.length;
  let picked = -1;
  if (hit?.area === 'choice') picked = hit.index;
  else if (intents.interact) picked = choice.cursor;
  else if (intents.cancel) picked = choice.options.findIndex((o) => o.cancel);
  if (picked < 0) {
    const { columns, rows } = choiceGrid(ctx.state);
    let next = choice.cursor;
    if (rows <= 1 || isCreditsChoice(ctx.state)) {
      // Along a single horizontal row every direction steps across it.
      const move = nav.x || nav.y;
      if (move) next = (choice.cursor + move + count) % count;
    } else if (columns === 1) {
      if (nav.y) next = (choice.cursor + nav.y + count) % count;
    } else {
      const move = nav.y * columns + nav.x;
      const candidate = choice.cursor + move;
      if (candidate >= 0 && candidate < count) {
        next = candidate;
      } else if (nav.y > 0 && nav.x === 0 && Math.floor(choice.cursor / columns) < rows - 1) {
        // Stepping down from the last full row onto a shorter final row lands on its last option.
        next = count - 1;
      }
    }
    if (next !== choice.cursor && next >= 0 && next < count) {
      choice.cursor = next;
      sfx(ctx, 'ui_move');
    }
    return false;
  }
  sfx(ctx, 'ui_confirm');
  const frame = topFrame(script);
  const step = frame.at.reduce((node, key) => node[key], ctx.world.scripts[frame.id]);
  enter(ctx, step, 'choice', choice.options[picked].index, 'then');
  script.choice = null;
  script.dialog = null;
  return true;
}
