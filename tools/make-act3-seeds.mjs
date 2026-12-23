// Writes tools/act3-seeds.json, the saves that the segments of play-act3.mjs start from.
// Usage: node tools/make-act3-seeds.mjs
// The Node driver plays one game by keyboard from New Game, through the segments of Acts 2 and 3
// themselves, so every seed is a save that a player could have. Run it again when progress changes shape.
import { writeFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { serialize } from '../src/engine/state.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from '../tests/helpers/driver.js';
import { createRoutePlayer } from '../tests/helpers/route-player.js';
import { U04, enterCity, finishAct1, finishTerrace, travel } from '../tests/helpers/story.js';
import { SEGMENTS as ACT_2 } from './act2-route.mjs';
import { SEGMENTS } from './act3-route.mjs';

const d = createDriver(createWorld(CONTENT));
const player = createRoutePlayer(d);
const seeds = {};

finishTerrace(d);
enterCity(d);
finishAct1(d);
for (const segment of ['underground', 'archive', 'harbor', 'plaza']) await ACT_2[segment].play(player);
travel(d, U04);
await ACT_2.change.play(player);

for (const [name, { seed, approach, play }] of Object.entries(SEGMENTS)) {
  await approach?.(player);
  seeds[seed] = JSON.parse(serialize(d.state));
  if (name === 'finale-replay') break; // it starts from here, and nothing starts from its end
  await play(player);
}

const file = new URL('./act3-seeds.json', import.meta.url);
writeFileSync(file, `{\n${Object.entries(seeds).map(([name, save]) => `"${name}": ${JSON.stringify(save)}`).join(',\n')}\n}\n`);
console.log(Object.entries(seeds).map(([name, save]) => `${name}: ${save.currentRoom} at ${save.cheryl.x},${save.cheryl.y}`).join('\n'));
