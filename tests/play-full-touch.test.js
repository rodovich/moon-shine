// tools/play-full.mjs, the unbroken game, by touch on the stand-in page.
import test from 'node:test';
import { runFull } from './helpers/full-run.js';

test('the whole game in one sitting by touch', (t) => runFull(t, 'touch'));
test('and on a slow machine by touch', (t) => runFull(t, 'touch', { askMs: 15 }));
