// Writes tools/act2-seeds.json, the saves that the segments of play-act2.mjs start from.
// Usage: node tools/make-act2-seeds.mjs
// The Node driver plays the game from the title through the segments themselves, by keyboard,
// so every seed is a save that a player could have. Run it again when progress changes shape.
import { writeFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from '../tests/helpers/driver.js';
import { CITY, U01, U03, U04, enterCity, finishAct1, finishTerrace, travel, walkThrough } from '../tests/helpers/story.js';
import { SEGMENTS } from './act2-route.mjs';

const world = createWorld(CONTENT);
const d = createDriver(world);
const seeds = {};
const keep = (name) => { seeds[name] = JSON.parse(serialize(d.state)); };

/** The same buttons as chrome-player.mjs, pressed by the driver. */
const view = () => ({
  mode: d.state.mode, inv: d.state.inventory, flags: d.state.flags, phase: d.state.cityPhase, room: d.state.currentRoom,
  camera: d.state.camera, notes: d.state.notebook.map(({ id }) => id),
});
const read = () => { d.read(); return view(); };
const player = {
  read, state: view, shot() {},
  look: (id) => { d.interact(id); return read(); },
  use: (item, id) => { d.use(item, id); return read(); },
  door: (id, to) => {
    d.interact(id);
    d.idle();
    if (d.state.currentRoom !== to) throw new Error(`${id} led to ${d.state.currentRoom}, not ${to}`);
  },
  choose: (text) => d.choose(text),
  until: (done, what) => { d.until(() => done(view()), undefined, what); return view(); },
  check: (ok, what) => { if (!ok) throw new Error(`failed: ${what}`); },
};

finishTerrace(d);
enterCity(d);
finishAct1(d);
keep('act1-done');
for (const [segment, seed] of [
  ['underground', 'underground-done'], ['archive', 'archive-done'], ['harbor', 'harbor-done'], ['plaza', null],
]) {
  await SEGMENTS[segment].play(player);
  if (seed) keep(seed);
}
travel(d, U04);
keep('before-lever');
await SEGMENTS.change.play(player);
keep('changed-lane');

// The other two ways up. Each passage leaves her at its own door.
d.state = deserialize(JSON.stringify(seeds['changed-lane']), world);
travel(d, U03);
walkThrough(d, U03 + '.p4_door');
keep('changed-plaza');
travel(d, U01);
walkThrough(d, U01 + '.p1_ladder');
keep('changed-market');
if (d.state.currentRoom !== CITY) throw new Error('changed-market is not in the city');

const file = new URL('./act2-seeds.json', import.meta.url);
writeFileSync(file, `{\n${Object.entries(seeds).map(([name, save]) => `"${name}": ${JSON.stringify(save)}`).join(',\n')}\n}\n`);
console.log(Object.entries(seeds).map(([name, save]) => `${name}: ${save.currentRoom} at ${save.cheryl.x},${save.cheryl.y}`).join('\n'));
