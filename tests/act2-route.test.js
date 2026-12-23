// The route that tools/play-act2.mjs takes in real Chrome, walked here by the Node driver, so
// that a renamed entity or a changed step is caught without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createWorld } from '../src/engine/world.js';
import { playAct2 } from '../tools/act2-route.mjs';
import { createDriver } from './helpers/driver.js';
import { CITY, finishAct1 } from './helpers/story.js';

test('the Chrome route through Act 2 works from the end of Act 1', async () => {
  const d = createDriver(createWorld(CONTENT), { room: CITY, startMode: 'play' });
  d.state.inventory.push('terrace.pruning_shears');
  d.idle();
  d.read();
  finishAct1(d);

  const state = () => ({
    mode: d.state.mode, inv: d.state.inventory, flags: d.state.flags, phase: d.state.cityPhase,
    camera: d.state.camera, notes: d.state.notebook.map(({ id }) => id),
  });
  const read = () => { d.read(); return state(); };
  const shots = [];
  await playAct2({
    state, read,
    look: (id) => { d.interact(id); return read(); },
    use: (item, id) => { d.use(item, id); return read(); },
    door: (id, to) => { d.interact(id); d.idle(); assert.equal(d.state.currentRoom, to); },
    choose: (text) => d.choose(text),
    until: (done, what) => { d.until(() => done(state()), undefined, what); return state(); },
    check: (ok, what) => assert.ok(ok, what),
    shot: (name) => shots.push(name),
  });
  assert.equal(new Set(shots).size, shots.length);
});
