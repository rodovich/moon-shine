// What tools/chrome-player.mjs says while it starts, so that a stall in real Chrome can be placed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { PASSERBY_LIMIT, createPlayer } from '../tools/chrome-player.mjs';
import { createFakeChrome } from './helpers/fake-chrome.js';

const act2 = JSON.parse(readFileSync(new URL('../tools/act2-seeds.json', import.meta.url), 'utf8'));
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

for (const askMs of [4, 45, 90]) {
  test(`with ${askMs} ms to reach the page, a key is let go of as she comes level, not whenever word gets back`, async () => {
    const chrome = createFakeChrome({ askMs });
    const player = await createPlayer({
      mode: 'keyboard', output: tmpdir(), save: JSON.stringify(act2['archive-done']), chromium: chrome.chromium, now: chrome.now, print() {},
    });
    try {
      await player.load();
      await player.enter('continue', (s) => s.mode === 'play');
      Object.assign(chrome.state().cheryl, { x: 1000, y: 888, facing: 'right' });
      let reached = null;
      const { press } = player.page.keyboard;
      player.page.keyboard.press = (code, options) => {
        if (code === 'Enter') reached ??= { ...chrome.state().cheryl };
        return press(code, options);
      };
      await player.interact('calavero.city.pier_bell');
      // One tick of walking past the point, at most, on either axis.
      const [x, y] = [[1064, 1048], [1048, 1032]].reduce((a, b) => (Math.hypot(a[0] - reached.x, a[1] - reached.y) <= Math.hypot(b[0] - reached.x, b[1] - reached.y) ? a : b));
      assert.ok(Math.abs(reached.x - x) <= 5 && Math.abs(reached.y - y) <= 5, `stopped at ${reached.x},${reached.y}`);
    } finally {
      await player.finish();
    }
  });
}

// --- Passers-by ---

const PORTER = 'calavero.city.stroller_porter';
// Whom she is after, and where she starts. A passer-by never takes the key from anyone, so only a tap can
// miss: whoever covers the target gets it, shows a bubble and opens nothing.
const SOUGHT = {
  touch: { id: 'calavero.city.pier_bell', script: 'calavero.pier_bell.look', from: { x: 1064, y: 1064 } },
  keyboard: { id: 'calavero.postman', script: 'calavero.postman.talk', from: { x: 564, y: 556 } },
};
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const AWAY = { x: 184, y: 888 };

/** Cheryl close to what she is after. The porter jumps in just ahead of each of her first `times` tries, and takes the tap. */
async function onThePier(mode, times) {
  const chrome = createFakeChrome();
  const lines = [];
  const player = await createPlayer({
    mode, output: tmpdir(), save: JSON.stringify(act2['archive-done']), chromium: chrome.chromium, now: chrome.now,
    print: (...line) => lines.push(line.join(' ')),
  });
  const putPorter = (spot) => { chrome.state().npcStates[PORTER] = { ...spot, routineWait: 1e6 }; };
  await player.load();
  await player.enter('continue', (s) => s.mode === 'play');
  Object.assign(chrome.state().cheryl, { ...SOUGHT[mode].from, facing: 'up' });
  putPorter(AWAY);
  await player.sleep(50);

  let left = times;
  const stepIn = () => {
    const { mode: now, cheryl } = chrome.state();
    if (now !== 'play' || times === 0) return false;
    const [dx, dy] = STEP[cheryl.facing] ?? STEP.up;
    // On a screen he covers the bell. By key he is what she faces.
    const inTheWay = mode === 'touch' ? { x: 1064, y: 1034 } : { x: cheryl.x + dx * 9, y: cheryl.y + dy * 9 };
    const isIn = left-- > 0;
    putPorter(isIn ? inTheWay : AWAY);
    return isIn;
  };
  const { touchscreen, keyboard } = player.page;
  const { tap } = touchscreen;
  const { press } = keyboard;
  touchscreen.tap = async (...at) => { if (!stepIn()) await tap(...at); };
  keyboard.press = (code, options) => { if (code === 'Enter') stepIn(); return press(code, options); };
  return { chrome, player, putPorter, notes: () => lines.filter((line) => /stepped in the way/.test(line)) };
}

for (const mode of ['keyboard', 'touch']) {
  for (const times of mode === 'touch' ? [0, 1, 2] : [0, 1, 2, Infinity]) {
    test(`she gets to what she is after although a passer-by steps in ${times} times, by ${mode}`, async () => {
      const { chrome, player, notes } = await onThePier(mode, times);
      try {
        await player.interact(SOUGHT[mode].id);
        assert.equal(chrome.state().script?.stack[0].id, SOUGHT[mode].script);
        assert.equal(notes().length, mode === 'touch' ? times : 0, notes().join('\n'));
        for (const line of notes()) assert.ok(line.includes(`passer-by stroller_porter stepped in the way of ${SOUGHT[mode].id}`), line);
        assert.equal((await player.read()).mode, 'play');
      } finally {
        await player.finish();
      }
    });
  }
}

test('a passer-by who never gives way to a tap is reported in the end', async () => {
  const { player, notes } = await onThePier('touch', Infinity);
  try {
    await assert.rejects(player.interact(SOUGHT.touch.id), /passers-by kept getting in the way of calavero/);
    assert.equal(notes().length, PASSERBY_LIMIT);
  } finally {
    await player.finish();
  }
});
