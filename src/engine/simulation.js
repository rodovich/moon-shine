// step(): one 60 Hz tick of the whole game. See docs/ARCHITECTURE.md section 4.
import { CARDINALS, DIRECTIONS, createState, random } from './state.js';
import {
  BODY, CELL, REFUSALS, bodiesTouch, buildCollisionGrid, cameraFor, currentRoom, evaluateCondition, findEntity, getFootprint,
  getHitRect, getItem, getVisibleEntities, inRect, isBodyFree, isDoorOpen, isInteractive, isNpc, isOnStairs,
  isSolidCell, isSolidEntity, isWalker, musicFor, outOfReachScript, rectCenter, solidWalkers, targetAt,
} from './world.js';
import { facingToward, findPath, findPathToEntity, reachPoints, reachableNear, walkToward } from './pathfinding.js';
import {
  WALK_SPEED, announce, changeRoom, isAttending, markStanding, markWalking, setLevel, sfx, startScript, startWalk, stepAside, syncMusic,
  dropSpentToasts, updateMovers, updateScript, updateTweens,
} from './script.js';
import {
  END_CARD, UI_LAYOUT, hasCalaveroMap, hitTestUI, inventoryButtons, maxNoteScroll, noteTabOf, titleButtons, visibleToast,
} from './ui-layout.js';
import { keysForMove, moveForKeys, normalizeIntents } from './input.js';

// Pixels a tick, `diagonal` being on each axis when walking by keys. Climbing is about four fifths of the
// pace on the flat. All are in sixteenths of a pixel so that positions stay exact.
const WALK = { flat: { straight: WALK_SPEED, diagonal: 1 }, stairs: { straight: 1.1875, diagonal: 0.8125 } };
// The city is 96 tiles across, so she steps out there.
const CITY = 'calavero.city';
const CITY_WALK = { flat: { straight: 1.875, diagonal: 1.3125 }, stairs: { straight: 1.4375, diagonal: 1 } };
// She jogs in any room, by keys or along a path. Paths go straight at any angle, so only keys use `diagonal`.
const JOG = { flat: { straight: 2.25, diagonal: 1.5625 }, stairs: { straight: 1.75, diagonal: 1.1875 } };
const CITY_JOG = { flat: { straight: 2.5, diagonal: 1.75 }, stairs: { straight: 1.875, diagonal: 1.3125 } };
const DETOUR_RATIO = 2.5; // a click on the ground will not take her farther round than this, times the
const DETOUR_SLACK = 160; // straight distance, or this many pixels more than it, whichever allows more
const TAP_REACH = 24; // pixels from a tap on a wall or a planter to ground that will do instead
const BARRIER_STEP = 2; // pixels between places tried when backing off to the near side of a barrier
const PUSH_TICKS = 18; // of walking into somebody before they step aside
const MAX_WAIT = 180; // ticks a path waits for walkers to clear it
const REACH_RADIUS = 8; // from an authored reach point
const TOUCH_RANGE = 14; // from her body to a footprint in front of her
const TOUCH_SLACK = 3; // how far to one side of her body still counts as in front
const NEAR_RANGE = 16; // from her feet to a footprint only roughly in front of her
const TARGET_RANGE = Math.max(NEAR_RANGE, TOUCH_RANGE + BODY + TOUCH_SLACK);
const NEAR_CONE = 0.6428; // cosine of the 50 degrees either side within which that may be
const BESIDE_RANGE = 8; // from the side of her body to a footprint she stands shoulder to shoulder with
const PROBE = 8; // from her feet to the spot she is attending to
const HALF_TURN = Math.SQRT1_2; // cosine of the 45 degrees either side that count as facing something
const TURN_DELAY = 6; // ticks in which two keys count as released together
const MAX_REPATHS = 3;
const DOOR_FADE_TICKS = 16;
const DOOR_CLEARANCE = 32; // pixels from where she arrived, past the door she came by
const EMOTE_TICKS = 75; // that the renderer shows a passer-by's bubble for
const NAV_DELAY = 24; // ticks before a held direction repeats in menus
const NAV_REPEAT = 8;
const END_CARD_DELAY = 30; // so a confirm meant for the cutscene does not dismiss the card

/** Advance the game by one tick. Mutates `state` and returns the events it caused. */
export function step(state, world, rawIntents) {
  const intents = normalizeIntents(rawIntents);
  const ctx = { state, world, events: [], intents };
  state.tick++;
  if (state.screen.overlay !== null) state.screen.overlayTick++;
  const hadMap = hasCalaveroMap(state);
  const nav = updateNav(state, stageMove(state.script?.stage, intents));
  updateDoorHold(state, intents.move);

  switch (state.mode) {
    case 'title': stepTitle(ctx, intents, nav); break;
    case 'inventory': stepInventory(ctx, intents, nav); break;
    case 'notebook': stepNotebook(ctx, intents, nav); break;
    case 'help': stepHelp(ctx, intents); break;
    case 'script': {
      const { currentRoom: room, cheryl: { x, y } } = state;
      updateTweens(ctx);
      updateMovers(ctx);
      updateScript(ctx, intents, nav);
      // A script may walk her off, or take her elsewhere in the same room.
      if (state.currentRoom !== room || state.cheryl.x !== x || state.cheryl.y !== y) state.notices.lastInteracted = null;
      break;
    }
    default:
      updateTweens(ctx);
      stepPlay(ctx, intents);
  }

  // Update inputMode after hit-testing so a tap always hits the prompt that was drawn on screen.
  updateInputMode(state, intents);

  if (!hadMap && hasCalaveroMap(state)) announce(state, 'Map added to Notebook', 'notebook');
  updateNotices(state);
  updateEndCard(state, world);
  updateHighlights(state, world, intents);
  // A checkpoint earlier in this tick would serialize the active stage.
  if (state.script?.stage) return ctx.events.filter(({ type }) => type !== 'save');
  return ctx.events;
}

const KEY_INTENTS = ['interact', 'cancel', 'inventory', 'notebook', 'help'];

/** Note which hand the player is using, so that hints name keys only to somebody pressing them. */
function updateInputMode({ ui }, intents) {
  if (intents.click) ui.inputMode = 'pointer';
  else if (intents.move.x || intents.move.y || KEY_INTENTS.some((key) => intents[key])) ui.inputMode = 'keyboard';
}

/** Toasts and lit buttons run down only while they can be seen, so none is spent behind a script, a picture or a menu. */
function updateNotices(state) {
  dropSpentToasts(state);
  const { toasts, pulse } = state.notices;
  const toast = visibleToast(state);
  if (toast && --toast.left <= 0) toasts.splice(toasts.indexOf(toast), 1);
  if (state.mode !== 'play' || state.screen.overlay !== null) return;
  for (const id of Object.keys(pulse)) if (--pulse[id] <= 0) delete pulse[id];
}

/** Only keys held at entry are blocked. Other keys can navigate immediately. */
function stageMove(stage, intents) {
  if (!stage?.held) return intents.move;
  const { held, tapped } = intents.moveKeys ?? { held: keysForMove(intents.move), tapped: [] };
  const blocked = stage.held.filter((key) => held.includes(key) && !tapped.includes(key));
  stage.held = blocked.length ? blocked : null;
  return moveForKeys([...held.filter((key) => !blocked.includes(key)), ...tapped]);
}

/** Turn a held direction into single menu moves with key repeat. */
function updateNav(state, move) {
  const { nav } = state.ui;
  if (move.x !== nav.x || move.y !== nav.y) {
    state.ui.nav = { x: move.x, y: move.y, ticks: 0 };
    // Rolling off a diagonal releases one key; it is not a new press of the other.
    return { x: move.x === nav.x ? 0 : move.x, y: move.y === nav.y ? 0 : move.y };
  }
  if (move.x === 0 && move.y === 0) return { x: 0, y: 0 };
  nav.ticks++;
  const repeats = nav.ticks >= NAV_DELAY && (nav.ticks - NAV_DELAY) % NAV_REPEAT === 0;
  return repeats ? { x: move.x, y: move.y } : { x: 0, y: 0 };
}

/** Whether the held direction on an axis (0 or 1) leads back to the door she arrived by. */
const pointsBack = ({ x, y, into }, axis) => [x, y][axis] * into[axis] < 0;

/**
 * Two doors that face the same way would pass her back and forth for as long as one key was down. So a
 * direction held through a room change cannot use a door here, and does not move her if it leads back,
 * until it is let go. One that leads on into the room walks as usual, and is free again once clear.
 */
function updateDoorHold(state, move) {
  const { doorHold: hold, cheryl } = state;
  if (!hold) return;
  const isNear = lengthOf(cheryl.x - hold.at[0], cheryl.y - hold.at[1]) <= DOOR_CLEARANCE;
  if (move.x !== hold.x || !(isNear || pointsBack(hold, 0))) hold.x = 0;
  if (move.y !== hold.y || !(isNear || pointsBack(hold, 1))) hold.y = 0;
  if (hold.x === 0 && hold.y === 0) state.doorHold = null;
}

/** The held direction without any part of it that leads back to the door she arrived by. */
const onward = ({ doorHold: hold }, move) => (hold
  ? { x: pointsBack(hold, 0) ? 0 : move.x, y: pointsBack(hold, 1) ? 0 : move.y } : move);

const uiHit = ({ state, world }, { click }) => (click ? hitTestUI(click.x, click.y, state, world) : null);

// --- Title and end card ------------------------------------------------------------

function stepTitle(ctx, intents, nav) {
  const { state } = ctx;
  const { ui } = state;
  const buttons = titleButtons(state);
  ui.titleCursor = Math.min(ui.titleCursor, buttons.length - 1);
  const move = nav.x || nav.y;
  if (move) {
    ui.titleCursor = (ui.titleCursor + move + buttons.length) % buttons.length;
    sfx(ctx, 'ui_move');
  }
  const hit = uiHit(ctx, intents);
  let chosen = null;
  if (hit?.area === 'title') {
    ui.titleCursor = hit.index;
    chosen = hit.id;
  } else if (intents.interact) {
    chosen = buttons[ui.titleCursor].id;
  } else if (intents.help) {
    chosen = 'help';
  }
  if (chosen === null) return;
  sfx(ctx, 'ui_confirm');
  if (chosen === 'help') openMenu(ctx, 'help');
  else if (chosen === 'continue') ctx.events.push({ type: 'load' }); // the glue owns the save
  else startNewGame(ctx);
}

function startNewGame(ctx) {
  const { state, world, events } = ctx;
  random(state); // so a second game in one sitting differs from the first
  const fresh = createState(world, { seed: state.rng, startMode: 'play' });
  fresh.ui.inputMode = state.ui.inputMode;
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh);
  const { start } = world;
  changeRoom(ctx, state.currentRoom, start.spawn ?? Object.keys(currentRoom(state, world).spawns)[0]);
  events.push({ type: 'music', id: musicFor(state, world) });
  if (start.script) startScript(ctx, start.script);
  else events.push({ type: 'save' });
}

/** Whether this build ends here: the slice's final flag is set and nothing is playing. */
function isSliceOver(state, world) {
  const end = world.verticalSliceEnd;
  if (!end || state.mode !== 'play') return false;
  return evaluateCondition(typeof end === 'string' ? { flag: end } : { flag: end.flag }, state, world);
}

function updateEndCard(state, world) {
  if (!isSliceOver(state, world) || state.screen.overlay === END_CARD) return;
  state.screen.overlay = END_CARD;
  state.screen.overlayTick = 0;
  // Hold the view on what the ending revealed, on resume as well.
  const { camera } = world.verticalSliceEnd;
  if (camera) state.camera = { x: camera[0], y: camera[1] };
}

function returnToTitle(ctx) {
  const { state } = ctx;
  sfx(ctx, 'ui_confirm');
  state.mode = 'title';
  state.path = null;
  state.camera = null;
  state.equippedItem = null;
  markStanding(state.cheryl);
  Object.assign(state.screen, { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 });
  state.ui.hasSave = true; // the script that reached the end card saved
  state.ui.titleCursor = 1;
  ctx.events.push({ type: 'title' });
}

// --- Menus --------------------------------------------------------------------------

function openMenu(ctx, mode) {
  const { state } = ctx;
  const { ui } = state;
  if (state.mode === 'inventory' && mode !== 'inventory') markExaminedItem(state, ctx.world);
  // Switching between menus keeps the place to return to.
  if (state.mode === 'play' || state.mode === 'title') ui.returnMode = state.mode;
  state.mode = mode;
  delete state.notices.pulse[{ inventory: 'bag', notebook: 'notebook' }[mode]]; // it has been noticed
  if (mode === 'notebook') state.notices.toasts = state.notices.toasts.filter(({ item }) => item); // as has the map in it
  state.path = null;
  markStanding(state.cheryl);
  ui.combineWith = null;
  ui.invFocus = 'items';
  ui.noteScroll = 0;
  ui.noteTab = 'leads';
  const equipped = state.inventory.indexOf(state.equippedItem);
  // With empty hands, start on the newest item: it is the likeliest to be wanted.
  ui.invCursor = equipped >= 0 ? equipped : Math.max(0, state.inventory.length - 1);
  sfx(ctx, 'ui_open');
}

/** Record that the item currently displayed in the satchel has been examined. */
function markExaminedItem(state, world) {
  const id = state.inventory[state.ui.invCursor];
  if (id === undefined) return;
  const item = getItem(world, id, state);
  if (item.examineFlag) state.flags[item.examineFlag] = true;
}

function closeMenu(ctx) {
  const { state } = ctx;
  if (state.mode === 'inventory') markExaminedItem(state, ctx.world);
  state.mode = state.ui.returnMode;
  state.ui.combineWith = null;
  sfx(ctx, 'ui_close');
}

/** Handle the keys and buttons shared by all menus. Returns true if the tick is spent. */
function stepMenuFrame(ctx, intents, hit) {
  const { state } = ctx;
  const onTitle = state.ui.returnMode === 'title';
  const requested = (['inventory', 'notebook', 'help'].find((m) => intents[m])) ??
    (hit?.area === 'hud' ? { bag: 'inventory', notebook: 'notebook', help: 'help' }[hit.id] : undefined);
  if (requested === state.mode || (requested && onTitle)) {
    closeMenu(ctx);
    return true;
  }
  if (requested) {
    openMenu(ctx, requested);
    return true;
  }
  if (hit?.area === 'hud' && hit.id === 'equipped') {
    unequip(ctx);
    return true;
  }
  if (hit?.area === 'outside' || (hit?.area === 'button' && hit.id === 'close')) {
    closeMenu(ctx);
    return true;
  }
  if (intents.cancel) {
    if (state.ui.combineWith === null) {
      closeMenu(ctx);
    } else {
      state.ui.combineWith = null;
      sfx(ctx, 'ui_cancel');
    }
    return true;
  }
  return false;
}

function stepHelp(ctx, intents) {
  if (!stepMenuFrame(ctx, intents, uiHit(ctx, intents)) && intents.interact) closeMenu(ctx);
}

function stepNotebook(ctx, intents, nav) {
  const { state, world } = ctx;
  const hit = uiHit(ctx, intents);
  if (stepMenuFrame(ctx, intents, hit)) return;
  if (intents.interact) {
    closeMenu(ctx);
    return;
  }
  const open = noteTabOf(state);
  const other = open === 'leads' ? 'map' : 'leads';
  const tab = hit?.area === 'tab' ? hit.id : nav.x !== 0 && hasCalaveroMap(state) ? other : open;
  if (tab !== open) {
    state.ui.noteTab = tab;
    sfx(ctx, 'ui_move');
    return;
  }
  if (open === 'map') return; // it fits on its page
  const page = UI_LAYOUT.notebook.rows - 2;
  const move = hit?.id === 'up' ? -page : hit?.id === 'down' ? page : nav.y;
  const next = Math.min(Math.max(state.ui.noteScroll + move, 0), maxNoteScroll(state, world));
  if (next !== state.ui.noteScroll) sfx(ctx, 'ui_move');
  state.ui.noteScroll = next;
}

function stepInventory(ctx, intents, nav) {
  const { state, world } = ctx;
  const { ui } = state;
  const hit = uiHit(ctx, intents);
  if (stepMenuFrame(ctx, intents, hit)) return;

  if (nav.x || nav.y) {
    moveInventoryCursor(state, nav, Object.keys(inventoryButtons(world)));
    sfx(ctx, 'ui_move');
  }
  if (hit?.area === 'slot') {
    // A first tap shows what the item is; a second selects it.
    const again = ui.invCursor === hit.index;
    ui.invCursor = hit.index;
    ui.invFocus = 'items';
    markExaminedItem(state, world);
    if (again || ui.combineWith !== null) confirmItem(ctx);
    else sfx(ctx, 'ui_move');
  } else if (hit?.area === 'button') {
    pressInventoryButton(ctx, hit.id);
  } else if (intents.interact) {
    if (ui.invFocus === 'items') confirmItem(ctx);
    else pressInventoryButton(ctx, ui.invFocus);
  }
}

function moveInventoryCursor({ ui, inventory }, nav, buttons) {
  if (ui.invFocus !== 'items') {
    const at = buttons.indexOf(ui.invFocus) + nav.x;
    ui.invFocus = nav.y < 0 ? 'items' : buttons[Math.min(Math.max(at, 0), buttons.length - 1)];
    return;
  }
  const { columns } = UI_LAYOUT.inventory;
  const last = Math.max(0, inventory.length - 1);
  if (nav.x) ui.invCursor = Math.min(Math.max(ui.invCursor + nav.x, 0), last);
  if (nav.y < 0 && ui.invCursor >= columns) ui.invCursor -= columns;
  if (nav.y > 0) {
    if (Math.floor(ui.invCursor / columns) === Math.floor(last / columns)) ui.invFocus = 'equip';
    else ui.invCursor = Math.min(ui.invCursor + columns, last);
  }
}

/** Confirm on the item under the cursor: select it, or finish a combination. */
function confirmItem(ctx) {
  const { state } = ctx;
  const item = state.inventory[state.ui.invCursor];
  if (item === undefined) return;
  markExaminedItem(state, ctx.world);
  const first = state.ui.combineWith;
  if (first === null) {
    toggleEquipped(ctx, item);
  } else if (first === item) {
    state.ui.combineWith = null;
    sfx(ctx, 'ui_cancel');
  } else {
    combine(ctx, first, item);
  }
}

function pressInventoryButton(ctx, id) {
  const { state } = ctx;
  const item = state.inventory[state.ui.invCursor];
  if (id === 'close') {
    closeMenu(ctx);
  } else if (item === undefined) {
    sfx(ctx, 'ui_cancel');
  } else if (id === 'equip') {
    toggleEquipped(ctx, item);
  } else {
    // Now choose what to combine it with; pressing again calls it off.
    state.ui.combineWith = state.ui.combineWith === null ? item : null;
    state.ui.invFocus = 'items';
    sfx(ctx, 'ui_confirm');
  }
}

/** Select an item and return to the world with it in hand, or put it away. */
function toggleEquipped(ctx, item) {
  const { state } = ctx;
  if (state.equippedItem === item) {
    unequip(ctx);
    return;
  }
  state.equippedItem = item;
  state.notices.lastInteracted = null; // there is something new to try on it
  closeMenu(ctx);
}

function unequip(ctx) {
  ctx.state.equippedItem = null;
  ctx.state.notices.lastInteracted = null;
  sfx(ctx, 'ui_cancel');
}

function combine(ctx, a, b) {
  const { state, world } = ctx;
  const recipe = world.combinations.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  if (recipe) state.equippedItem = null;
  startScript(ctx, recipe ? recipe.run : refusal(state, world, 'combine'));
}

const refusal = (state, world, kind) => {
  const lines = world.refusals[kind] ?? REFUSALS[kind];
  return lines[Math.floor(random(state) * lines.length)];
};

// --- Play -----------------------------------------------------------------------------

function stepPlay(ctx, intents) {
  const { state, world } = ctx;
  const inGrace = state.notices.tapGrace > 0;
  if (inGrace) state.notices.tapGrace--;
  const uiTarget = uiHit(ctx, intents);
  // Right after a script the prompt for what she has just dealt with is back where she would tap to walk away, so
  // the tap goes through it. A prompt for anything else is news, and does what it says.
  const isWalkingOff = inGrace && uiTarget?.area === 'prompt' && state.notices.lastInteracted === state.ui.focusTarget;
  const hit = isWalkingOff ? null : uiTarget;
  // The first tap of a double has just taken her through a door, so the second is not meant for this room.
  const isSpent = Boolean(intents.click) && intents.run && state.screen.fade > 0;

  if (isSliceOver(state, world)) {
    markStanding(state.cheryl);
    const dismissed = intents.interact || intents.cancel || hit?.area === 'endCard';
    if (dismissed && state.screen.overlay === END_CARD && state.screen.overlayTick >= END_CARD_DELAY) returnToTitle(ctx);
    return;
  }

  const menu = ['inventory', 'notebook', 'help'].find((m) => intents[m]) ??
    (hit?.area === 'hud' ? { bag: 'inventory', notebook: 'notebook', help: 'help' }[hit.id] : undefined);
  if (menu) {
    openMenu(ctx, menu);
    return;
  }
  if (hit?.id === 'equipped' || (intents.cancel && state.equippedItem !== null)) unequip(ctx);
  else if (intents.cancel) state.path = null;

  const isPressed = hit?.area === 'prompt' && !isSpent;
  let visible;
  if (intents.interact || isPressed) {
    visible = getVisibleEntities(currentRoom(state, world), state, world);
    const target = nearbyTarget(state, world, visible);
    // On her way somewhere the prompt names that, and then pressing it means that and not what she is passing.
    const labelled = isPressed ? resolveTarget(state, world, state.ui.hoverTarget, visible) : null;
    if (labelled && labelled.id !== target?.id) {
      headFor(ctx, labelled, intents.run);
    } else if (target) {
      interactWith(ctx, target);
      if (state.mode !== 'play') return;
      visible = undefined;
    } else {
      const walker = ambientAhead(state, world, visible);
      if (walker) {
        triggerAmbientEmote(ctx, walker);
        visible = undefined;
      }
    }
  }
  if (intents.click && !hit && !isSpent) {
    clickWorld(ctx, intents.click, intents.run, isWalkingOff ? state.ui.focusTarget : null);
    if (state.mode !== 'play') return;
    visible = undefined;
  }

  const { x, y } = state.cheryl;
  const move = onward(state, intents.move);
  let grid;
  if (move.x || move.y || state.path) {
    // Walkers are compared body to body. Cells would let her into whatever part of theirs she already touched.
    const room = currentRoom(state, world);
    visible ??= getVisibleEntities(room, state, world);
    grid = buildCollisionGrid(room, state, world, isWalker, visible);
    grid.walkers = solidWalkers(state, world, visible);
  }
  const heading = headingOf(state, move);
  let arrived = null;
  let nudgeBlocker = null;
  if (move.x || move.y) {
    state.path = null;
    nudgeBlocker = walkByKeys(ctx, grid, move, intents.run);
  } else if (state.path) {
    arrived = walkPath(ctx, grid);
  } else {
    state.cheryl.turnDelay = 0;
    markStanding(state.cheryl);
  }

  if (state.cheryl.x !== x || state.cheryl.y !== y) {
    state.notices.lastInteracted = null;
    syncMusic(ctx);
  }
  const blockedHeading = state.cheryl.x === x && state.cheryl.y === y ? heading : null;
  updatePush(ctx, grid, blockedHeading, nudgeBlocker);
  if (blockedHeading) visible = undefined; // A bump can change a walker's state.
  if (checkDoors(ctx, move, arrived)) return;
  if (checkTriggers(ctx)) return;
  if (arrived) {
    visible = undefined;
    if (arrived.outOfReach) {
      const target = resolveTarget(state, world, arrived.outOfReach);
      if (target?.kind === 'entity') {
        if (arrived.facing) state.cheryl.facing = arrived.facing;
        state.notices.lastInteracted = target.id;
        startScript(ctx, outOfReachScript(world, target.entity));
        if (state.mode !== 'play') return;
      }
    } else {
      const target = resolveTarget(state, world, arrived.target);
      if (target) {
        state.cheryl.facing = arrived.facing;
        interactWith(ctx, target);
        if (state.mode !== 'play') return;
      }
    }
  }
  updateRoutines(ctx, visible);
  updateMovers(ctx);
}

// Movement ------------------------------------------------------------------------------

/** The unit direction Cheryl is trying to go, by keys or along her path, or null. */
function headingOf({ cheryl, path }, move) {
  const [point] = path?.points ?? [];
  const isKeyed = move.x !== 0 || move.y !== 0;
  if (!isKeyed && !point) return null;
  const [dx, dy] = isKeyed ? [move.x, move.y] : [point[0] - cheryl.x, point[1] - cheryl.y];
  const length = lengthOf(dx, dy);
  return length > 0 ? [dx / length, dy / length] : null;
}

/** Walkers wait for Cheryl, so when she leans on one it is they who must move, or neither ever would. */
function updatePush(ctx, grid, heading, nudgeBlocker = null) {
  const { state } = ctx;
  const { cheryl } = state;
  const at = heading && { x: cheryl.x + heading[0] * 2, y: cheryl.y + heading[1] * 2 };
  const walker = (at && grid.walkers.find((other) => bodiesTouch(other, at))) ?? (heading && nudgeBlocker);
  if (!walker) {
    state.push = null;
    return;
  }
  const ticks = state.push?.id === walker.id ? state.push.ticks + 1 : 1;
  state.push = { id: walker.id, ticks };
  if (ticks === 1 && walker.ambient) triggerAmbientEmote(ctx, walker, true);
  if (ticks < PUSH_TICKS) return;
  state.push = null;
  stepAside(ctx, walker, heading);
}

/** Cheryl's speeds where she stands, `{ straight, diagonal }`. */
function paceOf(state, world, isJogging = false) {
  const [walk, jog] = state.currentRoom === CITY ? [CITY_WALK, CITY_JOG] : [WALK, JOG];
  return (isJogging ? jog : walk)[isOnStairs(state, world, state.cheryl.x, state.cheryl.y) ? 'stairs' : 'flat'];
}

function walkByKeys(ctx, grid, move, isJogging) {
  const { cheryl } = ctx.state;
  const { straight, diagonal } = paceOf(ctx.state, ctx.world, isJogging);
  const isInDoorway = (...at) => (currentRoom(ctx.state, ctx.world).doors ?? []).some(({ rect }) => inRect(rect, ...at));
  const speed = move.x !== 0 && move.y !== 0 ? diagonal : straight;
  const { x, y } = cheryl;
  let blocker = null;
  turnByKeys(cheryl, move);

  cheryl.x = slide(grid, cheryl.x, move.x * speed, (at) => [at, cheryl.y]);
  cheryl.y = slide(grid, cheryl.y, move.y * speed, (at) => [cheryl.x, at]);
  if (cheryl.x === x && cheryl.y === y) {
    if (move.y === 0) {
      ({ at: cheryl.y, blocker } = nudge(grid, cheryl.y, (at) => [cheryl.x + move.x, at], (at) => [cheryl.x, at], isInDoorway));
    } else if (move.x === 0) {
      ({ at: cheryl.x, blocker } = nudge(grid, cheryl.x, (at) => [at, cheryl.y + move.y], (at) => [at, cheryl.y], isInDoorway));
    }
  }
  if (cheryl.x !== x || cheryl.y !== y) markWalking(ctx, isJogging);
  else markStanding(cheryl);
  return cheryl.x === x && cheryl.y === y ? blocker : null;
}

/** Face the held direction. Nobody lifts two keys on the same tick, so a diagonal lingers briefly. */
function turnByKeys(cheryl, move) {
  const vertical = move.y < 0 ? 'up' : move.y > 0 ? 'down' : '';
  const horizontal = move.x < 0 ? 'left' : move.x > 0 ? 'right' : '';
  if (vertical && horizontal) {
    cheryl.facing = `${vertical}-${horizontal}`;
    cheryl.turnDelay = TURN_DELAY;
  } else if (cheryl.turnDelay > 0 && cheryl.facing.split('-').includes(vertical || horizontal)) {
    cheryl.turnDelay--;
  } else {
    cheryl.facing = vertical || horizontal;
    cheryl.turnDelay = 0;
  }
}

/** The walker that a body would run into by moving from one place to another. */
const walkerBetween = (grid, [x, y], [tx, ty]) =>
  grid.walkers.find((walker) => bodiesTouch(walker, { x: tx, y: ty }) && !bodiesTouch(walker, { x, y }));

/** Whether moving a body from one place to another enters a solid cell it was not already in. */
function isSolidBlocked(grid, from, to) {
  if (isBodyFree(grid, to[0], to[1])) return false;
  for (let cy = Math.floor((to[1] - BODY) / CELL); cy < (to[1] + BODY) / CELL; cy++) {
    for (let cx = Math.floor((to[0] - BODY) / CELL); cx < (to[0] + BODY) / CELL; cx++) {
      if (!isSolidCell(grid, cx, cy)) continue;
      const wasIn = from[0] + BODY > cx * CELL && from[0] - BODY < (cx + 1) * CELL &&
        from[1] + BODY > cy * CELL && from[1] - BODY < (cy + 1) * CELL;
      if (!wasIn) return true;
    }
  }
  return false;
}

/** Whether moving a body from one place to another enters a walker or a solid cell it was not already in. */
function isBlocked(grid, from, to) {
  return Boolean(walkerBetween(grid, from, to)) || isSolidBlocked(grid, from, to);
}

/** Move along one axis by `delta`, stopping flush against whatever is in the way. */
function slide(grid, at, delta, place) {
  if (delta === 0) return at;
  if (!isBlocked(grid, place(at), place(at + delta))) return at + delta;
  const flush = delta > 0
    ? Math.floor((at + delta + BODY) / CELL) * CELL - BODY
    : Math.ceil((at + delta - BODY) / CELL) * CELL + BODY;
  const isForward = delta > 0 ? flush > at : flush < at;
  return isForward && !isBlocked(grid, place(at), place(flush)) ? flush : at;
}

/**
 * Slip sideways, a pixel a tick, when that would clear a corner: the nearer way if both would. Anything that
 * only part of her body meets counts as a corner. Meeting it with her whole width, she has walked up to it.
 * `ahead` and `here` map to [x, y]. She never slips sideways into a doorway, as she was not making for it.
 */
function nudge(grid, at, ahead, here, isInDoorway) {
  const before = Math.floor((at - BODY) / CELL) * CELL + BODY;
  const options = [before, before + CELL]
    .map((aligned) => aligned - at)
    .filter((d) => d !== 0 && Math.abs(d) < CELL)
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  let blocker = null;
  for (const d of options) {
    const next = at + Math.sign(d) * Math.min(1, Math.abs(d));
    if (!isBodyFree(grid, ...ahead(at + d)) || isSolidBlocked(grid, here(at), here(next))) continue;
    if (isInDoorway(...here(at + d)) && !isInDoorway(...here(at))) continue;
    const walker = walkerBetween(grid, here(at), here(next)) ?? walkerBetween(grid, here(at), ahead(at + d));
    if (!walker) return { at: next, blocker: null };
    blocker ??= walker;
  }
  return { at, blocker };
}

// Paths -----------------------------------------------------------------------------------

/** The door or entity with this id, if it is present now. */
function resolveTarget(state, world, id, visible) {
  if (id === null) return null;
  const door = (currentRoom(state, world).doors ?? []).find((d) => d.id === id);
  if (door) return { kind: 'door', id, door };
  const entity = visible ? visible.find((e) => e.id === id) : findEntity(state, world, id);
  return entity && isInteractive(entity) ? { kind: 'entity', id, entity } : null;
}

/**
 * Plan a walk to a target or to a ground point. Returns `{ points, target, facing, goal, fails, waits }`,
 * to which clickWorld adds `run` for a jog.
 * It goes round people where it can. Where they fill the way it goes up to them, and they step aside.
 */
function planPath(state, world, target, goal) {
  const room = currentRoom(state, world);
  const around = planOn(buildCollisionGrid(room, state, world), state, world, target, goal);
  if (around.reached) return around.path;
  const through = planOn(buildCollisionGrid(room, state, world, isWalker), state, world, target, goal);
  const shortfall = ({ end }) => lengthOf(end[0] - goal[0], end[1] - goal[1]);
  return through.reached || shortfall(through) < shortfall(around) - CELL ? through.path : around.path;
}

/** How far it is from a position along a list of points. */
function lengthAlong([x, y], points) {
  let length = 0;
  for (const [px, py] of points) {
    length += lengthOf(px - x, py - y);
    [x, y] = [px, py];
  }
  return length;
}

const isDetour = (length, direct) => length > Math.max(direct * DETOUR_RATIO, direct + DETOUR_SLACK);

/**
 * Plan a walk to a clicked spot of ground. A spot just across a barrier can be districts away on foot,
 * and nobody clicking there means that, so she goes straight up to the near side of the barrier instead.
 * If she is there already she goes along it, provided that brings her nearer without going far.
 */
function planGroundWalk(state, world, goal) {
  const { x, y } = state.cheryl;
  const [dx, dy] = [goal[0] - x, goal[1] - y];
  const distance = lengthOf(dx, dy);
  const isLong = ({ points }, direct) => isDetour(lengthAlong([x, y], points), direct);
  // People do not count as a barrier, because they step aside.
  const grid = buildCollisionGrid(currentRoom(state, world), state, world, isWalker);

  // Nobody can stand on a wall lip, a planter or a railing, but a tap there means the ground beside it.
  if (isSolidCell(grid, Math.floor(goal[0] / CELL), Math.floor(goal[1] / CELL))) {
    const limit = Math.max(distance * DETOUR_RATIO, distance + DETOUR_SLACK);
    const [spot] = reachableNear(grid, [x, y], goal, TAP_REACH, limit);
    if (spot) {
      const beside = planPath(state, world, null, spot);
      if (!isLong(beside, distance)) return beside;
    }
  }

  const path = planPath(state, world, null, goal);
  if (!isLong(path, distance)) return path;

  // Back along the straight line from the goal to the first place that is not a detour.
  let shuffle = null; // a step or two that would hardly be noticed
  let tried = null; // the last cell looked at, as the way to anywhere in one cell is the same
  for (let left = distance; left > 0; left -= BARRIER_STEP) {
    const spot = [x + (dx * left) / distance, y + (dy * left) / distance].map(Math.round);
    const cell = `${Math.floor(spot[0] / CELL)},${Math.floor(spot[1] / CELL)}`;
    if (cell === tried || !isBodyFree(grid, ...spot)) continue;
    tried = cell;
    const near = planOn(grid, state, world, null, spot);
    if (!near.reached || isLong(near.path, left)) continue;
    const around = planPath(state, world, null, spot);
    const straight = isLong(around, left) ? near.path : around;
    if (left >= CELL) return straight;
    shuffle = straight;
    break;
  }

  // She is up against it already. Go along it only as far as the tap is away, and only to get nearer.
  const [beside] = reachableNear(grid, [x, y], goal, distance - CELL, distance);
  if (beside) {
    const along = planPath(state, world, null, beside);
    if (!isLong(along, distance)) return along;
  }
  return shuffle ?? { ...path, points: [] };
}

function planOn(grid, state, world, target, goal) {
  const from = [state.cheryl.x, state.cheryl.y];
  const plan = (points, reached, id = null, facing = null, outOfReach = null) =>
    ({ path: { points, target: id, outOfReach, facing, goal, fails: 0, waits: 0 }, reached, end: points.at(-1) ?? from });
  if (!target) {
    const points = findPath(grid, from, goal) ?? [];
    const [x, y] = points.at(-1) ?? from;
    return plan(points, lengthOf(x - goal[0], y - goal[1]) < CELL);
  }

  let place;
  if (target.kind === 'entity') place = { ...target.entity, footprint: getFootprint(target.entity, world) };
  else if (isDoorOpen(target.door, state, world)) place = { reach: rectCenter(target.door.rect), footprint: target.door.rect };
  else place = { reach: target.door.reach, footprint: target.door.rect };
  const { points, facing, reached } = findPathToEntity(grid, from, place) ?? { points: [], reached: false };
  // Something in the way: walk up as close as possible, then respond instead of standing silently.
  const outOfReach = !reached && target.kind === 'entity' ? target.id : null;
  return plan(points, reached, reached ? target.id : null, reached || outOfReach ? facing : null, outOfReach);
}

/** Set off for a door or an entity, or carry on if she is on her way there already. */
function headFor({ state, world }, target, run) {
  if (state.path && [state.path.target, state.path.outOfReach].includes(target.id)) {
    state.path.run ||= run;
    return;
  }
  const { x, y } = state.cheryl;
  state.path = { ...planPath(state, world, target, target.door ? rectCenter(target.door.rect) : [target.entity.x ?? x, target.entity.y ?? y]), run };
}

/** `except` is the id of a thing that this click cannot be meant for, whatever it lands on. */
function clickWorld(ctx, click, run, except = null) {
  const { state, world } = ctx;
  if (run) {
    // The view scrolls between the taps of a double, so the second says how to go and the first said where.
    if (state.path && (state.path.target !== null || state.path.outOfReach)) {
      state.path.run = true;
      return;
    }
  }
  const camera = cameraFor(state, world);
  const goal = [click.x + camera.x, click.y + camera.y];
  const found = targetAt(state, world, ...goal);
  const target = found?.id === except ? null : found;
  const walker = ambientAt(state, world, ...goal);
  const targetY = target?.kind === 'entity' ? (target.entity.y ?? -Infinity) : -Infinity;
  const behindWalker = target?.kind === 'entity' && !isNpc(world, target.id)
    && (walker?.y >= targetY || target.entity.solid === false);
  if (walker && (!target || behindWalker)) {
    triggerAmbientEmote(ctx, walker);
    return;
  }
  const path = target ? planPath(state, world, target, goal) : planGroundWalk(state, world, goal);
  state.path = path.points.length > 0 || path.target !== null || path.outOfReach !== null ? { ...path, run } : null;
}

/** Follow the path for one tick. Returns the path on the tick it reaches its target. */
function walkPath(ctx, grid) {
  const { state, world } = ctx;
  const { cheryl } = state;
  if (state.path.points.length > 0) {
    const from = [cheryl.x, cheryl.y];
    const isJogging = Boolean(state.path.run);
    const next = walkToward(cheryl, state.path.points[0], paceOf(state, world, isJogging).straight);
    if (isBlocked(grid, from, [next.x, next.y])) {
      const { target, outOfReach = null, goal, fails, waits = 0, run = false } = state.path;
      markStanding(cheryl);
      const targetId = target ?? outOfReach;
      const found = targetId === null ? null : resolveTarget(state, world, targetId);
      const walker = walkerBetween(grid, from, [next.x, next.y]);
      if (walker && walker.id === target) {
        const done = { ...state.path, facing: facingToward(from, [walker.x, walker.y]) };
        state.path = null;
        return done; // close enough to touch is close enough to talk
      }
      if (walker) {
        // Look for a way round now and then. Otherwise stand there until they step aside.
        const round = waits % 10 === 0 ? planPath(state, world, found, goal) : state.path;
        const isTooFar = targetId === null && isDetour(lengthAlong(from, round.points), lengthAlong(from, state.path.points));
        state.path = waits >= MAX_WAIT ? null : { ...(isTooFar ? state.path : round), fails, waits: waits + 1, run };
        return null;
      }
      const path = planPath(state, world, found, goal);
      const givesUp = fails + 1 >= MAX_REPATHS || (path.points.length === 0 && path.target === null && path.outOfReach === null);
      state.path = givesUp ? null : { ...path, fails: fails + 1, run };
      return null;
    }
    Object.assign(cheryl, { x: next.x, y: next.y, facing: next.facing });
    markWalking(ctx, isJogging);
    if (next.arrived) state.path.points.shift();
  }
  if (state.path.points.length > 0) return null;
  const done = state.path;
  state.path = null;
  return done.target !== null || done.outOfReach ? done : null;
}

// Doors and triggers ------------------------------------------------------------------------

/** Go through an open door Cheryl is standing in, or try a shut one she walks into. */
function checkDoors(ctx, move, arrived) {
  const { state, world } = ctx;
  const { cheryl } = state;
  const doors = currentRoom(state, world).doors ?? [];
  const pushX = cheryl.x + move.x * (BODY + 1);
  const pushY = cheryl.y + move.y * (BODY + 1);
  const isTouching = (door) => {
    if (inRect(door.rect, cheryl.x, cheryl.y)) return true;
    if (isDoorOpen(door, state, world)) return false;
    // Walk squarely into it: brushing past on a diagonal does not count.
    return (move.x === 0) !== (move.y === 0) && inRect(door.rect, pushX, pushY);
  };
  const door = doors.find(isTouching);
  if (!door) {
    state.doorLatch = null;
    return false;
  }
  if (door.id === state.doorLatch || (state.doorHold && !arrived)) return false;
  // A path only uses the door it was sent to, even if it ends inside another.
  if (move.x === 0 && move.y === 0 && arrived?.target !== door.id) return false;
  useDoor(ctx, door);
  return true;
}

function useDoor(ctx, door) {
  const { state, world, events } = ctx;
  if (!isDoorOpen(door, state, world)) {
    state.doorLatch = door.id;
    if (door.blocked) {
      state.notices.lastInteracted = door.id;
      startScript(ctx, door.blocked);
    }
    return;
  }
  sfx(ctx, door.sfx ?? 'door');
  changeRoom(ctx, door.to, door.spawn);
  setLevel(state, 'fade', 1);
  setLevel(state, 'fade', 0, DOOR_FADE_TICKS);
  events.push({ type: 'save' });
}

function checkTriggers(ctx) {
  const { state, world } = ctx;
  const { cheryl, flags } = state;
  const active = (currentRoom(state, world).triggers ?? []).filter((t) =>
    inRect(t.rect, cheryl.x, cheryl.y) && !(t.once && flags[t.id]) && evaluateCondition(t.when, state, world));
  const entered = active.find((t) => !state.insideTriggers.includes(t.id));
  state.insideTriggers = active.map((t) => t.id).filter((id) => state.insideTriggers.includes(id));
  if (!entered) return false;
  // One at a time: any other is still unvisited and fires after this script.
  state.insideTriggers.push(entered.id);
  if (entered.once) flags[entered.id] = true;
  startScript(ctx, entered.run);
  return true;
}

// Interaction ----------------------------------------------------------------------------------

// Not Math.hypot, whose rounding differs between browsers.
const lengthOf = (dx, dy) => Math.sqrt(dx * dx + dy * dy);

const distanceTo = ([x, y, w, h], [px, py]) =>
  lengthOf(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h));

const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** Whether a body at `at` would meet `rect` within TOUCH_RANGE if it slid along `dir`. */
function isInFront(at, dir, rect) {
  let enter = -Infinity;
  let exit = TOUCH_RANGE;
  let grazes = false; // only within the slack to one side
  for (const axis of [0, 1]) {
    const lo = rect[axis] - BODY - at[axis];
    const hi = rect[axis] + rect[axis + 2] + BODY - at[axis];
    if (dir[axis] === 0) {
      if (lo >= TOUCH_SLACK || hi <= -TOUCH_SLACK) return false;
      grazes = lo >= 0 || hi <= 0;
      continue;
    }
    enter = Math.max(enter, Math.min(lo / dir[axis], hi / dir[axis]));
    exit = Math.min(exit, Math.max(lo / dir[axis], hi / dir[axis]));
  }
  // The slack is for things still ahead, not for a wall she is walking along.
  return exit > Math.max(enter, 0) && !(grazes && enter < 0);
}

/**
 * What the interact key would act on. A thing is in range from its reach points, or from any
 * side when it is in front of Cheryl. The one nearest the spot she is attending to wins, and
 * between parts of one object, such as a basin and its drain, the one whose reach is nearest.
 * Only when that finds nothing, not even a door, will a person or thing do that is close by and
 * roughly in front, so that standing a little to one side of it is no miss. Failing that too, it is
 * whoever or whatever she stands shoulder to shoulder with, but never a door, which she must face.
 */
export function nearbyTarget(state, world, visible) {
  const { cheryl } = state;
  const room = currentRoom(state, world);
  const at = [cheryl.x, cheryl.y];
  const dir = DIRECTIONS[cheryl.facing];
  const probe = [at[0] + dir[0] * PROBE, at[1] + dir[1] * PROBE];
  /** Cosine of the angle between her facing and the way from one point to another. */
  const aim = (from, to) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    return (dir[0] * dx + dir[1] * dy) / (lengthOf(dx, dy) || 1);
  };

  const reachTo = (points, rect) => (points.length > 0
    ? Math.min(...points.map((p) => lengthOf(p[0] - at[0], p[1] - at[1])))
    : distanceTo(rect, at));

  const nearestOf = (rect) => [0, 1].map((axis) => Math.min(Math.max(at[axis], rect[axis]), rect[axis] + rect[axis + 2]));

  const consider = (target, thing, rect) => {
    const points = reachPoints(thing);
    const reach = reachTo(points, rect);
    // Facing as from the reach point also counts, as she may stand a little to one side.
    const center = rectCenter(rect);
    const aims = points.filter((p) => lengthOf(p[0] - at[0], p[1] - at[1]) <= REACH_RADIUS)
      .map((p) => Math.max(aim(p, center), aim(at, center)));
    const best = Math.max(-1, ...aims);
    // An authored spot beats whatever is nearer, so that things can be reached across a counter.
    if (best > HALF_TURN + 1e-6) return { target, rect, reach, ahead: 0 };
    if (best < HALF_TURN - 1e-6 && !isInFront(at, dir, rect)) return null;
    return { target, rect, reach, ahead: distanceTo(rect, probe) };
  };
  /** The same for a thing off to one side, by the way to its middle or to the nearest part of it. */
  const considerNear = (target, thing, rect) => {
    if (distanceTo(rect, at) > NEAR_RANGE) return null;
    const toMiddle = aim(at, rectCenter(rect));
    // At the corner of something wide she may face its edge and yet be turned away from it.
    if (toMiddle < 1e-6 || Math.max(toMiddle, aim(at, nearestOf(rect))) < NEAR_CONE) return null;
    return { target, rect, reach: reachTo(reachPoints(thing), rect), ahead: distanceTo(rect, probe) };
  };
  /** The same for a thing right beside her, or that she is on a reach point of, unless it is all behind her. */
  const considerBeside = (target, thing, rect) => {
    const farthest = [0, 1].reduce((sum, axis) => sum + Math.max(
      dir[axis] * (rect[axis] - at[axis]), dir[axis] * (rect[axis] + rect[axis + 2] - at[axis])), 0);
    if (farthest < 1e-6 || aim(at, nearestOf(rect)) < -1e-6 || distanceTo(rect, at) > NEAR_RANGE) return null;
    const gaps = [0, 1].map((axis) => Math.max(rect[axis] - BODY - at[axis], at[axis] - BODY - rect[axis] - rect[axis + 2]));
    const isAlongside = Math.min(...gaps) < 0 && Math.max(...gaps) <= BESIDE_RANGE; // not corner to corner
    const points = reachPoints(thing);
    if (!isAlongside && !points.some((p) => lengthOf(p[0] - at[0], p[1] - at[1]) <= REACH_RADIUS)) return null;
    return { target, away: distanceTo(rect, at), aim: aim(at, rectCenter(rect)), reach: reachTo(points, rect) };
  };
  const closest = (found) => found.filter(Boolean)
    .sort((a, b) => a.away - b.away || b.aim - a.aim || a.reach - b.reach)[0]?.target ?? null;
  const pick = (found) => {
    const inRange = found.filter(Boolean);
    if (inRange.length === 0) return null;
    const front = inRange.reduce((a, b) => (b.ahead < a.ahead || (b.ahead === a.ahead && b.reach < a.reach) ? b : a));
    return inRange.filter((c) => overlap(c.rect, front.rect)).reduce((a, b) => (b.reach < a.reach ? b : a)).target;
  };

  // An object in front of a door, such as a gate's chain, is the thing to look at first.
  visible ??= getVisibleEntities(room, state, world);
  const entities = [];
  for (const entity of visible) {
    if (!isInteractive(entity) || entity.ambient) continue;
    const rect = getFootprint(entity, world);
    const [x, y, w, h] = rect;
    // Authored reach points can put something in range even when its footprint is far away.
    if ((x - at[0] > TARGET_RANGE || at[0] - x - w > TARGET_RANGE ||
         y - at[1] > TARGET_RANGE || at[1] - y - h > TARGET_RANGE) &&
        (!entity.reach || !reachPoints(entity).some(([rx, ry]) => lengthOf(rx - at[0], ry - at[1]) <= REACH_RADIUS))) continue;
    entities.push({ entity, rect });
  }
  const among = (test, choose = pick) => choose(entities
    .map(({ entity, rect }) => test({ kind: 'entity', id: entity.id, entity }, entity, rect)));
  return among(consider) ??
    pick((room.doors ?? []).map((door) => consider({ kind: 'door', id: door.id, door }, door, door.rect))) ??
    among(considerNear) ??
      // A passer-by in front of her is who she is facing, though there is nothing to say to them.
      (ambientAhead(state, world, visible) ? null : among(considerBeside, closest));
}

/** Use the selected item on a target, or examine it empty-handed. */
function interactWith(ctx, target) {
  const { state, world } = ctx;
  if (target.kind === 'door') {
    useDoor(ctx, target.door);
    return;
  }
  const { entity } = target;
  const item = state.equippedItem;
  if (item === null && !entity.interact) return;
  state.notices.lastInteracted = entity.id;
  const partner = isWalker(entity) ? entity.id : null;
  if (partner) turnToCheryl(state, entity);
  if (item !== null) {
    const script = entity.use?.[item];
    if (script) startScript(ctx, script, { item, partner });
    else startScript(ctx, entity.useAny ?? refusal(state, world, 'use'), { partner, tried: [item, entity.id] });
    return;
  }
  if (isNpc(world, entity.id)) state.stats.talks++;
  startScript(ctx, entity.interact, { partner });
}

// Passers-by ------------------------------------------------------------------------------------
// An entity with `ambient` ('busy', 'cat' or 'pigeons') is scenery that walks. It has nothing to
// say, so it is never a target; clicking, pressing or bumping it only raises a bubble over it.

const ambientIn = (state, world) => getVisibleEntities(currentRoom(state, world), state, world).filter((e) => e.ambient);

/** The passer-by drawn at a room position, the one in front if there are several, or null. */
export const ambientAt = (state, world, wx, wy) => ambientIn(state, world)
  .filter((entity) => inRect(getHitRect(entity, world), wx, wy))
  .reduce((front, entity) => (front && front.y >= entity.y ? front : entity), null);

/** The nearest passer-by in front of Cheryl and close enough to touch, or null. */
function ambientAhead(state, world, visible) {
  const { cheryl } = state;
  const at = [cheryl.x, cheryl.y];
  const away = (entity) => distanceTo(getFootprint(entity, world), at);
  return (visible ?? getVisibleEntities(currentRoom(state, world), state, world))
    .filter((entity) => entity.ambient && isInFront(at, DIRECTIONS[cheryl.facing], getFootprint(entity, world)))
    .reduce((near, entity) => (near && away(near) <= away(entity) ? near : entity), null);
}

/** Raise a passer-by's bubble. A `quiet` one, from a bump, makes no sound and never restarts one that is up. */
export function triggerAmbientEmote(ctx, walker, quiet = false) {
  const { state } = ctx;
  const own = state.npcStates[walker.id];
  if (quiet && own?.emote && state.tick - own.emote.tick < EMOTE_TICKS) return;
  state.npcStates[walker.id] = { ...own, emote: { kind: walker.ambient, tick: state.tick } };
  if (!quiet) sfx(ctx, 'ui_move');
}

/** Someone on their way somewhere stops and looks round when spoken to. They go on afterwards. */
function turnToCheryl({ cheryl, npcStates }, { id, x, y }) {
  const facing = CARDINALS.reduce((best, dir) => {
    const toward = ([dx, dy]) => dx * (cheryl.x - x) + dy * (cheryl.y - y);
    return toward(DIRECTIONS[dir]) > toward(DIRECTIONS[best]) ? dir : best;
  });
  npcStates[id] = { ...npcStates[id], facing, moving: false, moveTicks: 0 };
}

const hoverReachability = new WeakMap();

/** Check the inputs of the last hover search, including the resolved effects of state conditions. */
function isHoverUnreachable(state, world, room, visible, entity) {
  const { x, y } = state.cheryl;
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  const footprint = getFootprint(entity, world);
  // Door passability and resolved footprints capture flag, control, inventory and NPC changes
  // that affect collision. Walkers are omitted from the hover grid, but the target's reach can move.
  const inputs = [...footprint];
  for (const [rx, ry] of reachPoints(entity)) inputs.push(rx, ry);
  inputs.push(null);
  for (const door of room.doors ?? []) inputs.push(isDoorOpen(door, state, world), ...door.rect);
  for (const other of visible) {
    if (isSolidEntity(other, world) && !isWalker(other)) inputs.push(...getFootprint(other, world));
  }
  const last = hoverReachability.get(state);
  if (last?.world === world && last.room === room && last.phase === state.cityPhase &&
      last.cx === cx && last.cy === cy && last.id === entity.id &&
      last.inputs.length === inputs.length && inputs.every((value, i) => value === last.inputs[i])) {
    return last.unreachable;
  }
  const grid = buildCollisionGrid(room, state, world, isWalker, visible);
  const unreachable = !findPathToEntity(grid, [x, y], { footprint, reach: entity.reach })?.reached;
  hoverReachability.set(state, { world, room, phase: state.cityPhase, cx, cy, id: entity.id, inputs, unreachable });
  return unreachable;
}

/** Work out what to highlight and what the prompt says. */
function updateHighlights(state, world, { hover }) {
  const { ui } = state;
  ui.hoverTarget = null;
  ui.focusTarget = null;
  ui.prompt = null;
  if (state.mode !== 'play' || state.screen.overlay !== null) return;
  const room = currentRoom(state, world);
  const visible = getVisibleEntities(room, state, world);
  const near = nearbyTarget(state, world, visible);
  ui.focusTarget = near?.id ?? null;
  if (state.notices.lastInteracted !== ui.focusTarget) state.notices.lastInteracted = null;

  let shown = near;
  // While the mouse is on the prompt for what is before her, it is not on whatever lies under that.
  if (near) ui.prompt = promptFor(state, world, near);
  if (hover && !hitTestUI(hover.x, hover.y, state, world)) {
    const camera = cameraFor(state, world);
    shown = targetAt(state, world, hover.x + camera.x, hover.y + camera.y, visible) ?? near;
  }
  // A walk in progress shows where it is going, which is the only cue on a touch screen.
  if (state.path?.target) shown = resolveTarget(state, world, state.path.target, visible) ?? shown;
  else if (state.path?.outOfReach) shown = resolveTarget(state, world, state.path.outOfReach, visible) ?? shown;
  ui.hoverTarget = shown?.id ?? null;
  ui.prompt = null;
  if (shown) {
    let unreachable = Boolean(state.path?.outOfReach && shown.id === state.path.outOfReach);
    if (!unreachable && shown.kind === 'entity' && shown.id !== near?.id && shown.id !== state.path?.target) {
      unreachable = isHoverUnreachable(state, world, room, visible, shown.entity);
    }
    ui.prompt = promptFor(state, world, shown, unreachable);
  }
}

function promptFor(state, world, target, unreachable = false) {
  const thing = target.entity ?? target.door;
  const name = thing.name ?? '';
  if (target.kind === 'door') return `${thing.verb ?? (name ? 'Go to' : 'Go through')} ${name}`.trim();
  if (unreachable) return `Look at ${name}`.trim();
  if (state.equippedItem !== null) {
    const item = getItem(world, state.equippedItem, state).name;
    return name ? `Use ${item} on ${name}` : `Use ${item}`;
  }
  return `${thing.verb ?? (isNpc(world, thing.id) ? 'Talk to' : 'Examine')} ${name}`.trim();
}

// NPC routines ------------------------------------------------------------------------------------

/**
 * Loop each NPC in the room through its `routine`: `{ to: [x, y] }`, `{ wait: ticks }` or
 * `{ face: dir }` steps. Progress is kept in `npcStates` as `routineAt` and `routineWait`.
 */
function updateRoutines(ctx, visible) {
  const { state, world } = ctx;
  for (const npc of visible ?? getVisibleEntities(currentRoom(state, world), state, world)) {
    if (!npc.routine?.length || state.movers[npc.id] || (isWalker(npc) && isAttending(state, npc.id))) continue;
    const own = (state.npcStates[npc.id] ??= {});
    if (own.routineWait > 0) {
      own.routineWait--;
      continue;
    }
    const at = (own.routineAt ?? 0) % npc.routine.length;
    const action = npc.routine[at];
    own.routineAt = (at + 1) % npc.routine.length;
    if (action.to) startWalk(ctx, npc.id, action.to, { ...action, routine: true });
    else if (action.face) own.facing = action.face;
    else own.routineWait = action.wait;
  }
}
