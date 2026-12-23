// The segments of tools/play-act3.mjs, played by the real tools/chrome-player.mjs on a stand-in
// page. A renamed entity, a stale seed or a segment grown too long is caught here.
// The unbroken game of tools/play-full.mjs is in play-full-*.test.js, so that they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { CONTENT } from '../src/data/index.js';
import { deserialize } from '../src/engine/state.js';
import { createWorld } from '../src/engine/world.js';
import { SEGMENTS } from '../tools/act3-route.mjs';
import { createPlayer } from '../tools/chrome-player.mjs';
import { createFakeChrome } from './helpers/fake-chrome.js';

const world = createWorld(CONTENT);
const seeds = JSON.parse(readFileSync(new URL('../tools/act3-seeds.json', import.meta.url), 'utf8'));
// Real Chrome adds launching, loading and drawing to this.
const BUDGET = 45;

test('every seed is a save this build accepts, at the point it is named for', () => {
  assert.deepEqual(Object.values(SEGMENTS).map(({ seed }) => seed), Object.keys(seeds));
  for (const [name, seed] of Object.entries(seeds)) {
    const state = deserialize(JSON.stringify(seed), world);
    assert.ok(state, name);
    assert.equal(state.mode, 'play', name);
    assert.equal(state.cityPhase, /^(epilogue|finale)/.test(name) ? 'saved' : 'changed', name);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [seed.cheryl.x, seed.cheryl.y], `${name} was not relocated`);
  }
  assert.equal(seeds.climax.currentRoom, 'selenostat.u03');
  assert.ok(seeds.climax.flags['selenostat.core_iris_open'] && !seeds.climax.flags['selenostat.act3_complete']);
});

for (const mode of ['keyboard', 'touch']) {
  for (const [name, { seed, play }] of Object.entries(SEGMENTS)) {
    test(`segment ${name} by ${mode}`, async (t) => {
      const chrome = createFakeChrome();
      const lines = [];
      const player = await createPlayer({
        mode, output: tmpdir(), save: JSON.stringify(seeds[seed]), chromium: chrome.chromium, now: chrome.now,
        print: (...line) => lines.push(line.join(' ')),
      });
      try {
        await player.load();
        await player.enter('continue', (s) => s.mode === 'play');
        await play(player);
      } catch (error) {
        await player.fail(error);
      }
      assert.equal(await player.finish(), 0, lines.join('\n'));
      const seconds = chrome.now() / 1000;
      t.diagnostic(`${name} ${mode}: about ${seconds.toFixed(0)} s`);
      assert.ok(seconds < BUDGET, `${seconds.toFixed(0)} s`);
    });
  }
}
