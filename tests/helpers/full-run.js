// One whole game by tools/play-full.mjs's route on the stand-in page. Each input has a test file of
// its own, so that the long runs go side by side.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { createPlayer } from '../../tools/chrome-player.mjs';
import { CHAPTERS, playFull } from '../../tools/full-route.mjs';
import { createFakeChrome } from './fake-chrome.js';

export async function runFull(t, mode, options) {
  const chrome = createFakeChrome(options);
  const lines = [];
  const player = await createPlayer({
    mode, output: tmpdir(), chromium: chrome.chromium, now: chrome.now, print: (...line) => lines.push(line.join(' ')),
  });
  try {
    await playFull(player, { now: chrome.now });
  } catch (error) {
    await player.fail(error);
  }
  const text = lines.join('\n');
  assert.equal(await player.finish(), 0, text);
  assert.match(text, /no seed save: starting with an empty store/);
  const done = lines.filter((line) => line.includes('chapter done'));
  assert.equal(done.length, CHAPTERS.length);
  assert.equal(lines.filter((line) => line.includes('.... load page')).length, 1, 'the page is loaded once');
  // The first Continue comes after the credits, so no part of the game was reached from a save.
  const credits = text.indexOf('first: the credits offer');
  assert.ok(credits > 0 && text.indexOf('.... press title button continue') > credits);
  for (const line of done) t.diagnostic(line);
  t.diagnostic(`${mode}: about ${(chrome.now() / 1000).toFixed(0)} s in all`);
}
