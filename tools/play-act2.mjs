// Plays one segment of Act 2 or of the changed town in real Chrome, using trusted input only.
// Usage: node tools/play-act2.mjs keyboard|touch <segment> [url]
//        node tools/play-act2.mjs list
// Each segment starts from its own save in act2-seeds.json and takes under a minute, so any
// number of them can run at the same time. Screenshots go to out/act2-chrome.
import { readFile } from 'node:fs/promises';
import { SEGMENTS } from './act2-route.mjs';
import { createPlayer } from './chrome-player.mjs';

const [mode, name, url] = process.argv.slice(2);
if (!['keyboard', 'touch'].includes(mode) || !Object.hasOwn(SEGMENTS, name ?? '')) {
  const print = mode === 'list' ? console.log : console.error;
  print('Usage: node tools/play-act2.mjs keyboard|touch <segment> [url]\n\nSegments:');
  for (const [id, { about }] of Object.entries(SEGMENTS)) print(`  ${id.padEnd(12)}${about}`);
  process.exit(mode === 'list' ? 0 : 2);
}

const seeds = JSON.parse(await readFile(new URL('./act2-seeds.json', import.meta.url), 'utf8'));
const { seed, play } = SEGMENTS[name];
const player = await createPlayer({
  mode, url, label: `${mode} ${name}`, output: `out/act2-chrome/${name}`, limit: 120000, save: JSON.stringify(seeds[seed]),
});
try {
  await player.load();
  await player.start('continue');
  await player.until((s) => s.mode === 'play', `the ${seed} save loads`);
  await play(player);
} catch (error) {
  await player.fail(error);
}
process.exitCode = await player.finish() ? 1 : 0;
