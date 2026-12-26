// GameState: one plain JSON object. See docs/ARCHITECTURE.md section 3.

import { reconcileRoomLayouts, updateMusicZone } from './world.js';
import { hasStage } from './stages.js';

export const STATE_VERSION = 2;

const MODES = ['title', 'play', 'script', 'inventory', 'notebook', 'help'];
const PHASES = ['normal', 'changed', 'saved'];

const D = Math.SQRT1_2;
/** Unit vectors by facing, the four cardinals first. Only Cheryl uses the diagonals. */
export const DIRECTIONS = {
  down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0],
  'down-left': [-D, D], 'down-right': [D, D], 'up-left': [-D, -D], 'up-right': [D, -D],
};
export const FACINGS = Object.keys(DIRECTIONS);
export const CARDINALS = FACINGS.slice(0, 4);

const defaultCheryl = () => ({
  x: 0, y: 0, facing: 'down', moving: false, moveTicks: 0, anim: null, animTick: 0,
  turnDelay: 0, // ticks a diagonal facing may still outlast the release of one of its keys
});
const defaultScreen = () => ({ fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 });
const defaultUi = () => ({
  titleCursor: 0,
  invCursor: 0,
  invFocus: 'items', // 'items' | 'equip' | 'combine' | 'close'
  combineWith: null, // first item of a combination in progress
  noteScroll: 0,
  noteTab: 'leads', // 'leads' | 'map', once there is a map to show
  hoverTarget: null, // entity or door to highlight
  focusTarget: null, // entity or door the interact key would use now
  prompt: null,
  inputMode: 'keyboard', // 'keyboard' | 'pointer', whichever she was last played by; never saved
  hasSave: false,
  returnMode: 'play', // where closing help goes
  nav: { x: 0, y: 0, ticks: 0 }, // held direction, for menu key repeat
});

/** What is only worth a moment's attention, and so is never saved: see announce and finishScript. */
const defaultNotices = () => ({
  toasts: [], // { text, left } in ticks, and the `item` if it is a pickup. Shown one at a time from the front
  pulse: {}, // ticks left to highlight a HUD button, by its id
  tapGrace: 0, // ticks in which a tap on the prompt for `lastInteracted` is meant for the ground beneath it
  lastInteracted: null, // what Cheryl has just dealt with, until she moves, changes what is in her hand or attends to something else: see isPromptVisible
});

const defaultState = () => ({
  version: STATE_VERSION,
  tick: 0,
  rng: 1,
  mode: 'title',
  currentRoom: '',
  visitedRooms: [],
  roomLayouts: {},
  musicZone: null,
  cheryl: defaultCheryl(),
  path: null,
  push: null, // the walker in Cheryl's way, as { id, ticks }, while she is walking into them
  inventory: [],
  equippedItem: null,
  flags: {},
  controls: {},
  notebook: [],
  npcStates: {},
  cityPhase: 'normal',
  script: null,
  camera: null, // cutscene focus: the room point the view centres on
  cutaway: null, // another room on screen for a moment, as { room, x, y }; Cheryl has not moved, and it is never saved
  screen: defaultScreen(),
  tweens: [], // running screen and camera effects
  movers: {}, // scripted and routine walks by actor id
  doorLatch: null, // the door just used; it cannot fire again until Cheryl leaves it
  doorHold: null, // the direction held since arriving in this room, as { x, y, at, into }; never saved
  insideTriggers: [],
  notices: defaultNotices(),
  ui: defaultUi(),
  stats: { steps: 0, talks: 0, puzzles: 0 },
});

/**
 * A fresh game. Options: `seed`, `startMode` (default 'title'), `room`, `spawn`, `hasSave`.
 * With a save available the title cursor starts on Continue, so a stray confirm cannot overwrite it.
 */
export function createState(world, opts = {}) {
  const start = world.start;
  const currentRoom = opts.room ?? start.room;
  const room = world.rooms[currentRoom];
  if (!room) throw new Error(`Unknown start room: ${currentRoom}`);
  const spawnName = opts.spawn ?? (currentRoom === start.room ? start.spawn : undefined) ?? Object.keys(room.spawns ?? {})[0];
  const spawn = room.spawns?.[spawnName];
  if (!spawn) throw new Error(`Unknown spawn: ${currentRoom} ${spawnName}`);

  const state = defaultState();
  state.rng = (opts.seed ?? 1) >>> 0;
  state.mode = opts.startMode ?? 'title';
  if (!MODES.includes(state.mode)) throw new Error(`Unknown mode: ${state.mode}`);
  state.currentRoom = currentRoom;
  state.visitedRooms = [currentRoom];
  state.roomLayouts = { ...world.roomLayouts };
  state.cheryl.x = spawn.x;
  state.cheryl.y = spawn.y;
  state.cheryl.facing = spawn.facing ?? 'down';
  updateMusicZone(state, world);
  state.inventory = [...(start.inventory ?? [])];
  state.notebook = (start.notebook ?? []).map((id) => ({ id, done: false }));
  state.ui.hasSave = Boolean(opts.hasSave);
  state.ui.titleCursor = state.ui.hasSave ? 1 : 0;
  return state;
}

/** Save text. Bubbles over passers-by, notices and cutaways last a moment, a held key only as long as it is held, and the next sitting may be on another device, so all are left out. */
export function serialize({ doorHold, notices, cutaway, ...state }) {
  const npcStates = Object.fromEntries(Object.entries(state.npcStates).map(([id, { emote, ...own }]) => [id, own]));
  const { inputMode, ...ui } = state.ui;
  return JSON.stringify({ ...state, ui, npcStates });
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStrings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');

// Each entry upgrades a state from that version to the next.
const MIGRATIONS = {
  1: (state) => {
    if (state.screen !== undefined && !isObject(state.screen)) return null;
    return {
      ...state,
      version: 2,
      camera: null,
      screen: { ...state.screen, overlay: null, overlayTick: 0 },
      musicZone: null,
    };
  },
};

/**
 * Parse a save. Returns null for anything unusable. Pass `world` to also reject
 * saves that name rooms, items, notes or scripts this build does not have and
 * reconcile room layouts that changed since the save.
 */
export function deserialize(text, world = null) {
  if (typeof text !== 'string') return null;
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(raw) || !Number.isInteger(raw.version) || raw.version < 1) return null;
  while (raw.version < STATE_VERSION) {
    const migrate = MIGRATIONS[raw.version];
    if (!migrate) return null;
    raw = migrate(raw);
    if (!raw) return null;
  }
  if (raw.version !== STATE_VERSION) return null;

  const base = defaultState();
  const state = { ...base, ...raw, cutaway: null, doorHold: null, notices: defaultNotices() };
  if (raw.visitedRooms === undefined && typeof state.currentRoom === 'string' && state.currentRoom !== '') {
    state.visitedRooms = [state.currentRoom];
  }
  for (const key of ['cheryl', 'screen', 'ui', 'stats']) {
    if (raw[key] !== undefined && !isObject(raw[key])) return null;
    state[key] = { ...base[key], ...raw[key] };
  }
  state.ui.inputMode = base.ui.inputMode;
  if (!isUsable(state)) return null;
  if (world) {
    if (!isKnownTo(state, world)) return null;
    reconcileRoomLayouts(state, world);
  }
  return state;
}

function isUsable(s) {
  return MODES.includes(s.mode) && PHASES.includes(s.cityPhase) &&
    Number.isInteger(s.tick) && s.tick >= 0 && Number.isInteger(s.rng) &&
    typeof s.currentRoom === 'string' && s.currentRoom !== '' &&
    isObject(s.roomLayouts) && Object.values(s.roomLayouts).every((revision) => typeof revision === 'string') &&
    (s.musicZone === null || (typeof s.musicZone === 'string' && s.musicZone !== '')) &&
    Number.isFinite(s.cheryl.x) && Number.isFinite(s.cheryl.y) && FACINGS.includes(s.cheryl.facing) &&
    isStrings(s.inventory) && isStrings(s.insideTriggers) && isStrings(s.visitedRooms) &&
    (s.equippedItem === null || s.inventory.includes(s.equippedItem)) &&
    isObject(s.flags) && isObject(s.controls) && isObject(s.npcStates) && isObject(s.movers) &&
    Object.values(s.npcStates).every(isObject) &&
    Array.isArray(s.tweens) && s.tweens.every(isObject) &&
    Array.isArray(s.notebook) && s.notebook.every((n) => isObject(n) && typeof n.id === 'string') &&
    isObject(s.ui.nav) &&
    (s.path === null || (isObject(s.path) && Array.isArray(s.path.points))) &&
    (s.camera === null || (isObject(s.camera) && Number.isFinite(s.camera.x) && Number.isFinite(s.camera.y))) &&
    (s.script === null ? s.mode !== 'script' :
      isObject(s.script) && Array.isArray(s.script.stack) &&
      isUsableStage(s.script) &&
      s.script.stack.every((frame) => isObject(frame) && typeof frame.id === 'string'));
}

function isUsableStage({ stage, wait }) {
  if (stage == null) return wait?.type !== 'stage';
  return isObject(stage) && hasStage(stage.id) &&
    Number.isInteger(stage.tick) && stage.tick >= 0 &&
    Number.isInteger(stage.guardTicks) && stage.guardTicks >= 0 &&
    (stage.held === null || isStrings(stage.held)) && isObject(stage.data) &&
    wait?.type === 'stage' && wait.id === stage.id;
}

function isKnownTo(s, world) {
  return Object.hasOwn(world.rooms, s.currentRoom) &&
    s.inventory.every((id) => Object.hasOwn(world.items, id)) &&
    s.notebook.every((n) => Object.hasOwn(world.notes, n.id)) &&
    (s.script === null || s.script.stack.every((f) => Object.hasOwn(world.scripts, f.id))) &&
    (s.script?.wait?.type !== 'cutaway' || !s.script.wait.to || Object.hasOwn(world.rooms, s.script.wait.to.room));
}

/** Advance the seeded generator (mulberry32) and return a number in [0, 1). */
export function random(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
