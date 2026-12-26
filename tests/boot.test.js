// Boots the real src/main.js against a stubbed DOM backed by the software canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createPixelCanvas } from '../tools/pixel-canvas.js';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const bootScript = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];

test('index.html uses relative URLs that exist, so it works under /moon-shine/', () => {
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
  assert.ok(urls.length >= 2);
  for (const url of urls) {
    assert.match(url, /^\.\//);
    assert.ok(existsSync(new URL(url, root)), url);
  }
});

test('main.js boots with a stale save, scales by whole device pixels, and starts Act 0', async () => {
  const frames = [];
  const winListeners = {};
  const canvasListeners = {};
  const docListeners = {};
  const stored = new Map([['moonshine.save', JSON.stringify({
    version: 1, mode: 'play', currentRoom: 'terrace.r00', inventory: ['removed.item'],
  })]]);
  let removedSave = false;
  let sized = null;
  const pixels = createPixelCanvas(384, 216);
  const canvas = {
    style: {},
    set width(w) { sized = [w]; },
    set height(h) { sized.push(h); },
    getContext: (type) => pixels.getContext(type),
    addEventListener: (type, fn) => { canvasListeners[type] = fn; },
    removeEventListener: (type) => { delete canvasListeners[type]; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 768, height: 432 }),
  };
  globalThis.document = {
    hidden: false,
    getElementById: (id) => (html.includes(`id="${id}"`) ? canvas : null),
    addEventListener: (type, fn) => { docListeners[type] = fn; },
    createElement: () => {
      let w, h, c;
      return {
        set width(v) { w = v; }, get width() { return w; },
        set height(v) { h = v; }, get height() { return h; },
        getContext(type) { return (c ??= createPixelCanvas(w, h)).getContext(type); },
        get data() { return c.data; },
      };
    },
  };
  globalThis.window = {
    innerWidth: 1000,
    innerHeight: 700,
    devicePixelRatio: 2,
    localStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => { removedSave = stored.delete(key); },
    },
    addEventListener: (type, fn) => { winListeners[type] = fn; },
    removeEventListener: (type) => { delete winListeners[type]; },
  };
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);

  await import('../src/main.js');
  assert.deepEqual(sized, [384, 216]);
  // 2000x1400 device pixels fit 5x (1920x1080), which is 960x540 CSS pixels.
  assert.deepEqual([canvas.style.width, canvas.style.height], ['960px', '540px']);

  globalThis.window.innerWidth = 150; // smaller than 1x: shrink rather than overflow
  winListeners.resize();
  assert.equal(canvas.style.width, '150px');

  // Render first title frame.
  frames.shift()(1000);
  assert.equal(frames.length, 1, 'schedules the next frame');
  assert.ok(pixels.data.every((v, i) => i % 4 !== 3 || v === 255), 'the frame covers the canvas');
  const titleSnapshot = Buffer.from(pixels.data);

  // Press Enter to start Act 0 from the title screen and advance a frame.
  winListeners.keydown({ code: 'Enter', repeat: false, preventDefault() {} });
  frames.shift()(1020);
  assert.equal(frames.length, 1);
  assert.notEqual(Buffer.compare(titleSnapshot, Buffer.from(pixels.data)), 0, 'pressing Enter transitions from title to gameplay');
  // The old save is replaced as soon as the arrival is over.
  for (let i = 0; i < 1500 && JSON.parse(stored.get('moonshine.save')).inventory.length > 0; i++) {
    if (i % 4 === 0) winListeners.keydown({ code: 'Enter', repeat: false, preventDefault() {} });
    if (i % 4 === 2) winListeners.keyup({ code: 'Enter', preventDefault() {} });
    frames.shift()(1040 + i * 20);
  }
  assert.equal(removedSave, false);
  assert.deepEqual(JSON.parse(stored.get('moonshine.save')).inventory, []);
});

/** Execute index.html's inline boot script against a mock DOM, storage, location, and dynamic import. */
async function runBoot({ load, session = new Map(), throwStorage = false }) {
  assert.ok(bootScript, 'index.html must contain the inline boot module script');
  let reloads = 0;
  let focused = false;
  let clickHandler = null;
  const elements = {
    game: { hidden: false },
    'boot-error': { hidden: true },
    'boot-retry': {
      addEventListener(event, fn) { if (event === 'click') clickHandler = fn; },
      focus() { focused = true; },
    },
  };
  const document = { getElementById: (id) => elements[id] };
  const location = { reload() { reloads++; } };
  const sessionStorage = throwStorage
    ? {
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
      removeItem() { throw new Error('blocked'); },
    }
    : {
      getItem: (k) => (session.has(k) ? session.get(k) : null),
      setItem: (k, v) => session.set(k, String(v)),
      removeItem: (k) => session.delete(k),
    };
  let localTouched = false;
  const localStorage = new Proxy({}, {
    get() { localTouched = true; throw new Error('boot script must not touch localStorage'); },
  });

  const body = bootScript.replace("import('./src/main.js')", 'loadMain()');
  const fn = new Function('document', 'location', 'sessionStorage', 'localStorage', 'loadMain', body);
  fn(document, location, sessionStorage, localStorage, load);
  await new Promise((r) => setTimeout(r, 0));

  return {
    reloads: () => reloads,
    focused: () => focused,
    elements,
    session,
    localTouched: () => localTouched,
    clickRetry: () => clickHandler?.(),
  };
}

test('boot recovery loads ./src/main.js normally, clears any prior retry flag, and never touches saves', async () => {
  const session = new Map([['moonshine.boot.retried', '1']]);
  const res = await runBoot({ load: () => Promise.resolve({}), session });
  assert.equal(res.reloads(), 0);
  assert.equal(res.elements.game.hidden, false);
  assert.equal(res.elements['boot-error'].hidden, true);
  assert.equal(session.has('moonshine.boot.retried'), false);
  assert.equal(res.localTouched(), false);
});

test('boot recovery auto-reloads once on a first module failure, then shows the fallback without looping', async () => {
  const session = new Map();
  const first = await runBoot({ load: () => Promise.reject(new TypeError('503')), session });
  assert.equal(first.reloads(), 1);
  assert.equal(session.get('moonshine.boot.retried'), '1');
  assert.equal(first.elements['boot-error'].hidden, true);
  assert.equal(first.localTouched(), false);

  const second = await runBoot({ load: () => Promise.reject(new TypeError('503')), session });
  assert.equal(second.reloads(), 0);
  assert.equal(second.elements.game.hidden, true);
  assert.equal(second.elements['boot-error'].hidden, false);
  assert.equal(second.focused(), true);
  assert.equal(second.localTouched(), false);

  second.clickRetry();
  assert.equal(second.reloads(), 1);
});

test('boot recovery never loops when sessionStorage is blocked', async () => {
  const res = await runBoot({ load: () => Promise.reject(new TypeError('503')), throwStorage: true });
  assert.equal(res.reloads(), 0);
  assert.equal(res.elements.game.hidden, true);
  assert.equal(res.elements['boot-error'].hidden, false);
  assert.equal(res.focused(), true);
  assert.equal(res.localTouched(), false);
});
