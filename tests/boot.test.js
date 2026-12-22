// Boots the real src/main.js against a stubbed DOM backed by the software canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createPixelCanvas } from '../tools/pixel-canvas.js';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

test('index.html uses relative URLs that exist, so it works under /moon-shine/', () => {
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
  assert.ok(urls.length >= 2);
  for (const url of urls) {
    assert.match(url, /^\.\//);
    assert.ok(existsSync(new URL(url, root)), url);
  }
});

test('main.js boots, scales by whole device pixels, and draws a frame', async () => {
  const frames = [];
  const listeners = {};
  let sized = null;
  // A stand-in <canvas>: the shim's size is fixed, so accept only the expected assignment.
  const pixels = createPixelCanvas(384, 216);
  const canvas = {
    style: {},
    set width(w) { sized = [w]; },
    set height(h) { sized.push(h); },
    getContext: (type) => pixels.getContext(type),
  };
  globalThis.document = {
    getElementById: (id) => (html.includes(`id="${id}"`) ? canvas : null),
    createElement: () => {
      // Real canvases are sized by assignment after creation.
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
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);

  await import('../src/main.js');
  assert.deepEqual(sized, [384, 216]);
  // 2000x1400 device pixels fit 5x (1920x1080), which is 960x540 CSS pixels.
  assert.deepEqual([canvas.style.width, canvas.style.height], ['960px', '540px']);

  globalThis.window.innerWidth = 150; // smaller than 1x: shrink rather than overflow
  listeners.resize();
  assert.equal(canvas.style.width, '150px');

  frames.shift()(1000);
  assert.equal(frames.length, 1, 'schedules the next frame');
  assert.ok(pixels.data.every((v, i) => i % 4 !== 3 || v === 255), 'the frame covers the canvas');
});
