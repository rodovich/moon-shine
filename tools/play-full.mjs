// Plays the entire game in real Chrome, from New Game to the credits and back to the title, using
// trusted input only. One unbroken sitting: it never starts from a seed save. Run it in the background.
// Usage: node tools/play-full.mjs keyboard|touch [url]
// Progress is logged by chapter. Screenshots go to out/full-chrome.
import { createPlayer } from './chrome-player.mjs';
import { playFull } from './full-route.mjs';

const [mode, url] = process.argv.slice(2);
if (!['keyboard', 'touch'].includes(mode)) {
  console.error('Usage: node tools/play-full.mjs keyboard|touch [url]');
  process.exit(2);
}
const LIMIT = 1800000; // It takes ten or eleven minutes at full speed; tests/play-full-*.test.js say how long.
const player = await createPlayer({ mode, url, label: `${mode} full`, output: 'out/full-chrome', limit: LIMIT });
try {
  await playFull(player);
} catch (error) {
  await player.fail(error);
}
process.exitCode = await player.finish() ? 1 : 0;
