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

const DOUBLE_CLICK_MS = 350;
const DOUBLE_CLICK_RANGE = 24; // virtual pixels; fingers are not precise, and the view scrolls between taps

/** A complete set of intents with nothing happening. */
export const emptyIntents = () => ({
  move: { x: 0, y: 0 },
  run: false, // this tick's click is the second of a double, so jog there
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
  return { held: {}, tapped: {}, pressed: {}, click: null, isDouble: false, lastClick: null, hover: null };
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
    input.held[code] = true;
    if (!repeat) input.tapped[code] = true;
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
}

/** Forget held keys, for when the window loses focus. */
export function releaseKeys(input) {
  input.held = {};
  input.tapped = {};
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
  const intents = {
    ...emptyIntents(),
    ...input.pressed,
    move: moveForKeys([...held, ...tapped]),
    moveKeys: { held, tapped },
    run: input.isDouble,
    click: input.click,
    hover: input.hover,
  };
  input.isDouble = false;
  input.tapped = {};
  input.pressed = {};
  input.click = null;
  return intents;
}
