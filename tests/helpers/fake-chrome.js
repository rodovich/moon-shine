// Stands in for Playwright and the page, so that tools/chrome-player.mjs can be tested without
// a browser. The game, its key and touch handling and its saves are real. There is no drawing
// or sound, and time is virtual: it only passes when the player waits or asks something.
import { attachInput } from '../../src/browser/input-dom.js';
import { SAVE_KEY } from '../../src/browser/storage.js';
import { CONTENT } from '../../src/data/index.js';
import { createInput, takeIntents } from '../../src/engine/input.js';
import { step } from '../../src/engine/simulation.js';
import { createState, deserialize, serialize } from '../../src/engine/state.js';
import { createWorld } from '../../src/engine/world.js';

const TICK_MS = 1000 / 60;
const SHOT_MS = 150;
const LOAD_MS = 1500;
const BOX = { x: 0, y: 0, left: 0, top: 0, width: 768, height: 432 };

/** `askMs` is a round trip to the page. A slow machine takes longer over each. */
export function createFakeChrome({ askMs = 4 } = {}) {
  const world = createWorld(CONTENT);
  const store = new Map();
  const saved = {};
  let time = 0;
  let ticked = 0;
  let game = null;
  const inits = [];
  let frames = []; // waiting for requestAnimationFrame

  const pass = (ms) => {
    time += ms;
    for (; game && ticked + TICK_MS <= time; ticked += TICK_MS) {
      for (const { type } of step(game.state, world, takeIntents(game.input))) {
        if (type === 'save') store.set(SAVE_KEY, serialize(game.state));
        if (type === 'load') game.state = deserialize(store.get(SAVE_KEY), world);
      }
      const due = frames;
      frames = [];
      for (const fn of due) fn();
    }
  };
  const send = (type, event) => game.listeners[type]?.({ preventDefault() {}, isPrimary: true, button: 0, ...event });

  const page = {
    on() {},
    async route() {},
    async addInitScript(fn, arg) { inits.push([fn, arg]); },
    async goto() {
      // Audio is not here to be measured, so only the seed's script applies.
      for (const [fn, arg] of inits) if (arg !== undefined) fn(arg);
      const listeners = {};
      const canvas = {
        getBoundingClientRect: () => BOX, addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener() {},
      };
      const input = createInput();
      game = {
        input, listeners, canvas,
        state: createState(world, { hasSave: Boolean(deserialize(store.get(SAVE_KEY) ?? null, world)) }),
      };
      attachInput(input, { canvas, win: canvas });
      const loaded = game;
      globalThis.window = {
        __g: { get state() { return loaded.state; }, world }, dispatchEvent: (event) => listeners[event.type]?.(event),
      };
      time += LOAD_MS;
      ticked = time;
    },
    async waitForFunction(fn) { if (!fn()) throw new Error('the page never became ready'); },
    async evaluate(what, arg) {
      pass(askMs);
      const result = await (typeof what === 'string' ? (0, eval)(what) : what(arg));
      return result === undefined ? undefined : structuredClone(result);
    },
    async waitForTimeout(ms) { pass(ms); },
    async screenshot() { pass(SHOT_MS); },
    keyboard: {
      async down(code) { send('keydown', { code }); },
      async up(code) { send('keyup', { code }); },
      async press(code, { delay = 0 } = {}) { send('keydown', { code }); pass(delay); send('keyup', { code }); },
    },
    touchscreen: {
      async tap(clientX, clientY) {
        for (const type of ['pointerdown', 'pointerup']) send(type, { clientX, clientY, pointerType: 'touch' });
        pass(askMs);
      },
    },
  };

  const fakes = {
    requestAnimationFrame: (fn) => frames.push(fn),
    KeyboardEvent: class { constructor(type, init) { Object.assign(this, init, { type }); } },
    localStorage: {
      getItem: (key) => store.get(key) ?? null, setItem: (key, text) => store.set(key, text),
    },
    document: { baseURI: new URL('../../', import.meta.url).href, querySelector: () => game.canvas },
  };
  for (const [name, value] of Object.entries({ ...fakes, window: undefined })) {
    saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  }

  return {
    now: () => time,
    chromium: {
      launch: async () => ({
        newContext: async () => ({ newPage: async () => page }),
        async close() {
          for (const [name, descriptor] of Object.entries(saved)) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
          }
        },
      }),
    },
    state: () => game.state,
  };
}
