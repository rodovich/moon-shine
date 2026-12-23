// tools/play-full.mjs, the unbroken game, by keyboard on the stand-in page.
import test from 'node:test';
import { runFull } from './helpers/full-run.js';

test('the whole game in one sitting by keyboard', (t) => runFull(t, 'keyboard'));
test('and on a slow machine by keyboard', (t) => runFull(t, 'keyboard', { askMs: 15 }));
