// Writes tools/act0-saves.json: saves from part-way through the opening as it was before the cold-box had a
// balance in it. They are made by that build itself, read straight out of git and played by its own driver.
//   node tools/make-act0-saves.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const OLD = '1bddc21171778d686d9d8c2030d4a165e2bc0538';

// `git:///path` is that file as it was in OLD, and so is whatever it imports.
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith('git:') && !(context.parentURL?.startsWith('git:') && specifier.startsWith('.'))) return next(specifier, context);
    return { url: new URL(specifier, context.parentURL).href, format: 'module', shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.startsWith('git:')) return next(url, context);
    const source = execFileSync('git', ['show', `${OLD}:${new URL(url).pathname.slice(1)}`], { encoding: 'utf8' });
    return { format: 'module', source, shortCircuit: true };
  },
});

const { CONTENT } = await import('git:///src/data/index.js');
const { createWorld } = await import('git:///src/engine/world.js');
const { createDriver } = await import('git:///tests/helpers/driver.js');
const { T, use, walkThrough } = await import('git:///tests/helpers/story.js');

const look = (slug) => [slug, (d) => walkThrough(d, T + slug)];
const put = (item, slug) => [`${item} on ${slug}`, (d) => use(d, `terrace.${item}`, T + slug)];
const ROUTES = {
  'key first': [
    look('porch_table_note'), look('rubber_stopper'), look('watering_can'), look('pruning_shears'),
    put('pruning_shears', 'trellis_vine'), look('laundry_pulley'), put('coldbox_key', 'garden_coldbox'),
    put('rubber_stopper', 'catch_basin'), put('watering_can', 'terrace_tap'), put('watering_can', 'catch_basin'), look('garden_coldbox'),
  ],
  'basin first': [
    look('watering_can'), look('rubber_stopper'), put('watering_can', 'terrace_tap'), put('rubber_stopper', 'basin_drain'),
    put('watering_can', 'basin_drain'), look('pruning_shears'), put('pruning_shears', 'trellis_vine'), look('laundry_pulley'),
    look('porch_table_note'), put('coldbox_key', 'coldbox_padlock'),
  ],
};

const saves = {};
for (const [route, steps] of Object.entries(ROUTES)) {
  const d = createDriver(createWorld(CONTENT), { seed: 74 });
  d.start();
  d.read();
  steps.forEach(([name, play], i) => {
    play(d);
    saves[`${route} ${i + 1}: ${name}`] = JSON.parse(d.save);
  });
}
writeFileSync(new URL('./act0-saves.json', import.meta.url),
  `{\n${Object.entries(saves).map(([name, save]) => `${JSON.stringify(name)}: ${JSON.stringify(save)}`).join(',\n')}\n}\n`);
console.log(`${Object.keys(saves).length} saves`);
