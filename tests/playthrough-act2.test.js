// Acts 0, 1 and 2 from the title to the frontier on the sea-bed, by one kind of input each.
// Orders of the interlocks are in act2-puzzles.test.js; the changed town is in changed-city.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import {
  C, CITY, N, T, U03, U04, enterCity, finishAct1, finishTerrace, interlocks, pullLever, travel, walkThrough,
} from './helpers/story.js';

const world = createWorld(CONTENT);
const notes = (d) => d.state.notebook.map(({ id }) => id);

for (const input of ['keyboard', 'pointer']) {
  test(`Acts 0 to 2, the Change, the Reveal and every new passage by ${input} alone`, () => {
    const d = createDriver(world, { input });
    finishTerrace(d);
    enterCity(d);
    finishAct1(d);
    for (const name of ['telemetry', 'ballast', 'aux']) interlocks[name](d);
    pullLever(d);
    assert.equal(d.state.flags[N + 'changed_reveal_seen'], undefined);

    // P3, opened from below. The Reveal waits at the top.
    walkThrough(d, U04 + '.p3_deadbolt');
    const reveal = walkThrough(d, U04 + '.p3_door');
    assert.equal(d.state.currentRoom, CITY);
    assert.match(reveal, /not unplug the Mediterranean/);
    assert.equal(d.state.flags[N + 'changed_reveal_seen'], true);
    assert.deepEqual([d.state.mode, d.state.camera], ['play', null]);
    for (const slug of ['chord', 'belfry', 'plinth', 'seabed']) assert.ok(notes(d).includes(N + 'note.' + slug), slug);

    // A reload keeps the changed town, and does not play the scene again.
    const save = serialize(d.state);
    d.state = deserialize(save, world);
    assert.equal(serialize(d.state), save);
    d.idle(5);
    assert.equal(d.state.mode, 'play');

    // R08 on foot, by Clockmaker's Stairs and the seawall steps, through P6 into U05 and back.
    assert.match(walkThrough(d, N + 'fisherman'), /Best Tuesday/);
    assert.ok(d.state.cheryl.y > 960, 'she is standing on the sea-bed');
    walkThrough(d, C + 'p6_door');
    assert.equal(d.state.currentRoom, 'selenostat.u05');
    walkThrough(d, 'selenostat.u05.p6_door');
    assert.equal(d.state.currentRoom, CITY);

    // P4 both ways, then P3 both ways, with no second Reveal.
    walkThrough(d, C + 'p4_door');
    assert.equal(d.state.currentRoom, U03);
    assert.equal(walkThrough(d, U03 + '.p4_door'), '');
    assert.equal(d.state.currentRoom, CITY);
    walkThrough(d, C + 'p3_door');
    assert.equal(d.state.currentRoom, U04);
    travel(d, CITY);

    // Home, where the neighbor has noticed.
    walkThrough(d, C + 'terrace_door');
    assert.equal(d.state.currentRoom, 'terrace.r00');
    assert.match(walkThrough(d, T + 'neighbor'), /see the sea go out/);
  });
}
