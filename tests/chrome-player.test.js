// What tools/chrome-player.mjs says while it starts, so that a stall in real Chrome can be placed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createPlayer } from '../tools/chrome-player.mjs';
import { createFakeChrome } from './helpers/fake-chrome.js';

const seeds = JSON.parse(readFileSync(new URL('../tools/act3-seeds.json', import.meta.url), 'utf8'));

async function begin(save, button, mode) {
  const chrome = createFakeChrome();
  const lines = [];
  const player = await createPlayer({
    mode, output: tmpdir(), save, chromium: chrome.chromium, now: chrome.now, print: (...line) => lines.push(line.join(' ')),
  });
  await player.load();
  await player.enter(button);
  assert.equal(await player.finish(), 0);
  return lines;
}

/** Each pattern is found after the one before it. */
function inOrder(lines, patterns) {
  let at = -1;
  for (const pattern of patterns) {
    const next = lines.findIndex((line, i) => i > at && pattern.test(line));
    assert.ok(next > at, `${pattern} after line ${at} of\n${lines.join('\n')}`);
    at = next;
  }
}

for (const mode of ['keyboard', 'touch']) {
  test(`every milestone of starting from a seed is logged, before and after, by ${mode}`, async () => {
    const lines = await begin(JSON.stringify(seeds.epilogue), 'continue', mode);
    inOrder(lines, [
      /\.\.\.\. launch browser/, /step launch browser: done/, /seed save ready to inject \(\d+ characters\)/, /step page opened/,
      /\.\.\.\. load page/, /step load page .*: done in 1\.5s/, /step wait for the game to boot: done/, /step import engine helpers: done/,
      /\.\.\.\. press title button continue/, /step press title button continue: done/, /step resume the save: done/,
      /gameplay entered: play mode in calavero\.city, saved phase/,
    ]);
    for (const line of lines) assert.match(line, new RegExp(`^${mode} \\d+\\.\\ds `), 'elapsed time on every line');
  });
}

test('a new game says that it has no seed, and what it started', async () => {
  inOrder(await begin(null, 'start', 'touch'), [
    /no seed save: starting with an empty store/, /step press title button start: done/, /step begin a new game: done/,
    /gameplay entered: \w+ mode in terrace\.r00, normal phase/,
  ]);
});
