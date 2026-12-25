// Turns raw key and pointer input into the intents that step() takes. No DOM here:
// browser/input-dom.js feeds this, and tests can too.

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

/** Movement for a set of physical keys, including taps between ticks. */
export function moveForKeys(keys) {
  const down = new Set(keys.map((code) => MOVE_KEYS[code]));
  return {
    x: Number(down.has('right')) - Number(down.has('left')),
    y: Number(down.has('down')) - Number(down.has('up')),
  };
}

/** Direction keys represented by callers that supply only a movement vector. */
export function keysForMove({ x, y }) {
  const keys = [];
  if (x) keys.push(x < 0 ? 'ArrowLeft' : 'ArrowRight');
  if (y) keys.push(y < 0 ? 'ArrowUp' : 'ArrowDown');
  return keys;
}

const BUTTON_KEYS = {
  KeyZ: 'interact', Space: 'interact', Enter: 'interact', NumpadEnter: 'interact',
  KeyX: 'inventory', KeyI: 'inventory', Tab: 'inventory',
  KeyN: 'notebook',
  KeyH: 'help',
  Escape: 'cancel',
  KeyM: 'mute',
};

const DOUBLE_TAP_TICKS = 20; // from one press of a direction to the next, about a third of a second
const DOUBLE_CLICK_MS = 350;
const DOUBLE_CLICK_RANGE = 24; // virtual pixels; fingers are not precise, and the view scrolls between taps

/** A complete set of intents with nothing happening. */
export const emptyIntents = () => ({
  move: { x: 0, y: 0 },
  run: false, // jog: this tick's click is the second of a double, or a double-tapped direction is still held
  interact: false,
  cancel: false,
  inventory: false,
  notebook: false,
  help: false,
  click: null, // { x, y } in virtual screen pixels
  hover: null, // the mouse position, or null for touch
});

/** Fill in whatever a caller left out. */
export const normalizeIntents = (intents) => ({ ...emptyIntents(), ...intents, run: Boolean(intents?.run) });

export function createInput() {
  return {
    held: {}, tapped: {}, pressed: {}, click: null, isDouble: false, lastClick: null, hover: null,
    tick: 0, lastTap: null, isJogging: false,
  };
}

/**
 * Note a fresh press of a movement key. The second press of one direction soon after the first starts a jog,
 * which lasts, whichever way she is steered, until every movement key is up.
 */
function tapDirection(input, code) {
  const direction = MOVE_KEYS[code];
  // An arrow and its letter pressed together are one press of that direction, not two.
  if (Object.keys(input.held).some((held) => MOVE_KEYS[held] === direction)) return;
  const { lastTap, tick } = input;
  if (lastTap?.direction === direction && tick - lastTap.tick <= DOUBLE_TAP_TICKS) input.isJogging = true;
  input.lastTap = { direction, tick };
}

/**
 * Record a key press, `{ code, repeat, ctrlKey, metaKey, altKey }`. Returns
 * `{ handled, mute }`: `handled` asks the caller to prevent the browser default,
 * and `mute` is true on a press of the mute key, which never becomes an intent.
 */
export function keyDown(input, { code, repeat = false, ctrlKey = false, metaKey = false, altKey = false }) {
  if (ctrlKey || metaKey || altKey) {
    // macOS sends no keyup for keys released during a Cmd shortcut.
    releaseKeys(input);
    return { handled: false, mute: false };
  }
  if (Object.hasOwn(MOVE_KEYS, code)) {
    if (!repeat) {
      tapDirection(input, code);
      input.tapped[code] = true;
    }
    input.held[code] = true;
    return { handled: true, mute: false };
  }
  if (!Object.hasOwn(BUTTON_KEYS, code)) return { handled: false, mute: false };
  const button = BUTTON_KEYS[code];
  if (button === 'mute') return { handled: true, mute: !repeat };
  if (!repeat) input.pressed[button] = true;
  return { handled: true, mute: false };
}

export function keyUp(input, code) {
  delete input.held[code];
  if (Object.keys(input.held).length === 0) input.isJogging = false;
}

/** Forget held keys, for when the window loses focus. */
export function releaseKeys(input) {
  input.held = {};
  input.tapped = {};
  input.lastTap = null;
  input.isJogging = false;
}

/** Record a click. With `time` in milliseconds, a second one soon after and close by asks for a jog. */
export function pointerDown(input, x, y, time = null) {
  const { lastClick } = input;
  input.isDouble = time !== null && lastClick !== null && time - lastClick.time <= DOUBLE_CLICK_MS &&
    Math.abs(x - lastClick.x) <= DOUBLE_CLICK_RANGE && Math.abs(y - lastClick.y) <= DOUBLE_CLICK_RANGE;
  input.lastClick = time === null ? null : { x, y, time };
  input.click = { x, y };
}

export function pointerMove(input, x, y) {
  input.hover = { x, y };
}

export function pointerLeave(input) {
  input.hover = null;
}

/** The intents for one tick. Presses and clicks are delivered once; held keys persist. */
export function takeIntents(input) {
  const held = Object.keys(input.held);
  const tapped = Object.keys(input.tapped);
  const move = moveForKeys([...held, ...tapped]);
  const intents = {
    ...emptyIntents(),
    ...input.pressed,
    move,
    moveKeys: { held, tapped },
    // A click says for itself whether it is a jog, whatever keys are down.
    run: input.click ? input.isDouble : input.isJogging && (move.x !== 0 || move.y !== 0),
    click: input.click,
    hover: input.hover,
  };
  input.tick++;
  input.isDouble = false;
  input.tapped = {};
  input.pressed = {};
  input.click = null;
  return intents;
}
