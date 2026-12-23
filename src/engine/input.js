// Turns raw key and pointer input into the intents that step() takes. No DOM here:
// browser/input-dom.js feeds this, and tests can too.

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

const BUTTON_KEYS = {
  KeyZ: 'interact', Space: 'interact', Enter: 'interact', NumpadEnter: 'interact',
  KeyX: 'inventory', KeyI: 'inventory', Tab: 'inventory',
  KeyN: 'notebook',
  KeyH: 'help',
  Escape: 'cancel',
  KeyM: 'mute',
};

/** A complete set of intents with nothing happening. */
export const emptyIntents = () => ({
  move: { x: 0, y: 0 },
  interact: false,
  cancel: false,
  inventory: false,
  notebook: false,
  help: false,
  click: null, // { x, y } in virtual screen pixels
  hover: null, // the mouse position, or null for touch
});

/** Fill in whatever a caller left out. */
export const normalizeIntents = (intents) => ({ ...emptyIntents(), ...intents });

export function createInput() {
  return { held: {}, tapped: {}, pressed: {}, click: null, hover: null };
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

export function pointerDown(input, x, y) {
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
  const down = new Set();
  // A key tapped between two ticks still counts for one tick.
  for (const code of [...Object.keys(input.held), ...Object.keys(input.tapped)]) down.add(MOVE_KEYS[code]);
  const intents = {
    ...emptyIntents(),
    ...input.pressed,
    move: {
      x: Number(down.has('right')) - Number(down.has('left')),
      y: Number(down.has('down')) - Number(down.has('up')),
    },
    click: input.click,
    hover: input.hover,
  };
  input.tapped = {};
  input.pressed = {};
  input.click = null;
  return intents;
}
