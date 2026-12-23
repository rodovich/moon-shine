// The segments of tools/play-act2.mjs, played by the real tools/chrome-player.mjs on a
// stand-in page. A renamed entity, a stale seed or a segment grown too long is caught here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { CONTENT } from '../src/data/index.js';
import { deserialize } from '../src/engine/state.js';
import { createWorld, getRoom } from '../src/engine/world.js';
import { SEGMENTS } from '../tools/act2-route.mjs';
import { createPlayer } from '../tools/chrome-player.mjs';
import { createFakeChrome } from './helpers/fake-chrome.js';

const world = createWorld(CONTENT);
const seeds = JSON.parse(readFileSync(new URL('../tools/act2-seeds.json', import.meta.url), 'utf8'));
// Real Chrome adds launching, loading and drawing to this.
const BUDGET = 45;

test('every seed is a save this build accepts, at the point it is named for', () => {
  assert.deepEqual([...new Set(Object.values(SEGMENTS).map(({ seed }) => seed))].sort(), Object.keys(seeds).sort());
  for (const [name, seed] of Object.entries(seeds)) {
    const state = deserialize(JSON.stringify(seed), world);
    assert.ok(state, name);
    assert.equal(state.mode, 'play', name);
    assert.equal(state.cityPhase, name.startsWith('changed') ? 'changed' : 'normal', name);
    assert.deepEqual([state.cheryl.x, state.cheryl.y], [seed.cheryl.x, seed.cheryl.y], `${name} was not relocated`);
  }
  const { flags, currentRoom } = seeds['before-lever'];
  assert.equal(currentRoom, 'selenostat.u04');
  for (const lamp of ['aux_power_on', 'telemetry_on', 'ballast_ready']) assert.ok(flags['selenostat.act2_' + lamp], lamp);
  for (const [name, spawn] of [['lane', 'from_p3'], ['plaza', 'from_p4'], ['market', 'from_p1']]) {
    const { x, y } = getRoom(world, 'calavero.city', 'changed').spawns[spawn];
    assert.deepEqual([seeds['changed-' + name].cheryl.x, seeds['changed-' + name].cheryl.y], [x, y], name);
  }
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
        await player.start('continue');
        await player.until((s) => s.mode === 'play', 'the save loads');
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
