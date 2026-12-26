// Draws all Milestone 1 art on the strict software canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { ROOM, WORLD, makeState } from '../tools/m1-room.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES, RAMPS, UI, paletteFor } from '../src/gfx/palette.js';
import { STREET_GRATES, bakeRoom, getTileAtlas, tileKind } from '../src/gfx/tiles.js';
import { CHERYL_FRAMES, SPRITES, getSpriteAtlas, iconName } from '../src/gfx/sprites.js';
import { PORTRAITS, PORTRAIT_SIZE, getPortrait, portraitFor } from '../src/gfx/portraits.js';
import { FALLBACK_LAYOUT, titleMenu, wrapText } from '../src/gfx/ui.js';
import { createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { drawTitle } from '../src/gfx/title.js';
import { drawText, measureText } from '../src/gfx/font.js';
import { FACINGS } from '../src/engine/state.js';
import { UI_LAYOUT, inventorySlotRect } from '../src/engine/ui-layout.js';
import terrace from '../src/data/zones/terrace/rooms/r00.js';
import cityRoom from '../src/data/zones/calavero/rooms/city.js';
import u01Room from '../src/data/zones/selenostat/rooms/u01.js';
import u02Room from '../src/data/zones/selenostat/rooms/u02.js';
import u03Room from '../src/data/zones/selenostat/rooms/u03.js';
import u04Room from '../src/data/zones/selenostat/rooms/u04.js';
import { SELENOSTAT_TILES } from '../src/data/zones/selenostat/tileset.js';
import { CONTENT } from '../src/data/index.js';
import { createWorld, getRoom, getVisibleEntities } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { CITY_GROUND, CITY_GROUND_CHANGED, CITY_LEGEND, CITY_OVERHEAD, CITY_TILES } from '../src/data/zones/calavero/map.js';

setCanvasFactory(createPixelCanvas);

// The software canvas rounds fractional coordinates but a browser blurs them, so
// every coordinate that reaches it from here on must already be whole.
let calls = 0;
for (const name of ['fillRect', 'drawImage', 'translate']) {
  const draw = PixelContext.prototype[name];
  PixelContext.prototype[name] = function checked(...args) {
    calls++;
    for (const n of args) if (typeof n === 'number' && !Number.isInteger(n)) throw new Error(`${name} got ${n}`);
    return draw.apply(this, args);
  };
}

const flags = (...names) => Object.fromEntries(names.map((n) => [`terrace.${n}`, true]));
const id = (slug) => `terrace.r00.${slug}`;
const SOLVED = ['got_margo_glass', 'got_shears', 'got_cheryl_glass', 'cheryl_glass_full', 'pulley_freed', 'coldbox_ducked'];

function frame(patch = {}, view = createViewState(), world = WORLD) {
  const s = createSurface(VIEW_W, VIEW_H);
  const state = makeState(patch);
  const before = JSON.stringify(state);
  render(s.ctx, state, world, view);
  assert.equal(JSON.stringify(state), before, 'rendering must not change the state');
  for (let i = 3; i < s.canvas.data.length; i += 4) if (s.canvas.data[i] !== 255) assert.fail('the frame has a hole');
  return s.canvas.data;
}

function cellPixels(canvas, x, y, w, h) {
  return canvas.getContext('2d').getImageData(x, y, w, h).data;
}

test('palettes carry the design document swatches', () => {
  assert.deepEqual(RAMPS.limestone, ['#75573b', '#b59264', '#dfc394', '#f4e4c1']);
  assert.deepEqual(RAMPS.terracotta, ['#7e2f1e', '#a84228', '#d96b43', '#e6a84c']);
  assert.deepEqual(RAMPS.sea, ['#183d56', '#286f82', '#4ea8a8', '#9bd9d2']);
  assert.deepEqual(RAMPS.fig, ['#2b4629', '#3f6338', '#6f9954', '#a9c46c']);
  assert.deepEqual(RAMPS.basalt, ['#0d111a', '#1a2233', '#2e3c54', '#4f6482']);
  assert.deepEqual(RAMPS.brass, ['#4d3518', '#7a5828', '#b88a3e', '#e8c568']);
  assert.deepEqual(RAMPS.lunar, ['#144a5c', '#1d7a91', '#4ed8e6', '#c4fbff']);
  assert.deepEqual(RAMPS.vermilion, ['#7a1f1b', '#d94130', '#f29f38', '#ffe082']);
  assert.deepEqual(RAMPS.copperDusk, ['#2d1f3d', '#5e3859', '#b56357', '#e09a6b']);
  const keys = Object.keys(PALETTES.surface).sort();
  for (const P of Object.values(PALETTES)) assert.deepEqual(Object.keys(P).sort(), keys, P.name);
  assert.equal(paletteFor('changed').name, 'changed');
  assert.equal(paletteFor('changed', 'selenostat').name, 'underground');
});

test('every tile and sprite cell has pixels in every palette', () => {
  for (const P of Object.values(PALETTES)) {
    const tiles = getTileAtlas(P);
    for (const [name, c] of Object.entries(tiles.cells)) {
      assert.ok(c.x + c.w <= tiles.canvas.width && c.y + c.h <= tiles.canvas.height, `${name} is outside the atlas`);
      assert.ok(cellPixels(tiles.canvas, c.x, c.y, c.w, c.h).some((v) => v), `${name} is blank`);
    }
    const sprites = getSpriteAtlas(P);
    for (const [name, s] of Object.entries(SPRITES)) {
      assert.equal(sprites.cells[name].length, s.frames);
      for (const c of sprites.cells[name]) assert.ok(cellPixels(sprites.canvas, c.x, c.y, s.w, s.h).some((v) => v), `${name} is blank`);
    }
  }
});

test('Cheryl is 16x24, uses at most 15 colours, and every frame differs', () => {
  const { canvas, cells } = getSpriteAtlas();
  for (const facing of FACINGS) {
    const s = SPRITES[`cheryl_${facing}`];
    assert.deepEqual([s.w, s.h, s.frames], [16, 24, CHERYL_FRAMES]);
    const colours = new Set();
    const frames = cells[`cheryl_${facing}`].map(({ x, y }) => {
      const data = cellPixels(canvas, x, y, 16, 24);
      for (let i = 0; i < data.length; i += 4) if (data[i + 3]) colours.add(data.slice(i, i + 3).join());
      return data.join();
    });
    assert.ok(colours.size <= 15, `${facing} has ${colours.size} colours`);
    assert.equal(new Set(frames.slice(0, 4)).size, 4, `${facing} frames repeat`);
  }
});

test('portraits fill 48x48, and speakers find theirs', () => {
  for (const name of PORTRAITS) {
    const { width, height, data } = getPortrait(name);
    assert.deepEqual([width, height], [PORTRAIT_SIZE, PORTRAIT_SIZE]);
    for (let i = 3; i < data.length; i += 4) assert.equal(data[i], 255, name);
  }
  assert.equal(portraitFor(null), 'cheryl');
  assert.equal(portraitFor('terrace.margo'), 'margo');
  assert.equal(portraitFor('calavero.stranger'), null);
  assert.equal(portraitFor('terrace.r00.neighbor'), 'neighbor');
});

test('no two speakers in the game share a portrait, except one person under two names', () => {
  const people = new Map();
  for (const [speaker, { portrait }] of Object.entries(CONTENT.npcs)) {
    if (!portrait) continue;
    const person = speaker.split('.').pop().replace(/_named$/, '');
    assert.equal(people.get(portrait) ?? person, person, `${portrait} is worn by two people`);
    people.set(portrait, person);
    assert.ok(PORTRAITS.includes(portrait), portrait);
  }
  assert.ok(people.size >= 18, `${people.size} faces`);
  // Nor could the sisters be taken for each other: hardly a pixel is the same.
  const [neighbor, auntie] = ['neighbor', 'laundry_auntie'].map((name) => getPortrait(name).data);
  let same = 0;
  for (let i = 0; i < neighbor.length; i += 4) if ([0, 1, 2].every((c) => neighbor[i + c] === auntie[i + c])) same++;
  assert.ok(same < 48 * 48 * 0.2, `${same} pixels in common`);
});

test('the neighbor and the Tavern-Keeper wear the colors of their portraits, from every side', () => {
  const { canvas, cells } = getSpriteAtlas();
  const colors = (data) => {
    const seen = new Set();
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) seen.add('#' + [0, 1, 2].map((c) => data[i + c].toString(16).padStart(2, '0')).join(''));
    return seen;
  };
  const sprite = (name, frame) => {
    const { x, y } = cells[name][frame];
    return colors(cellPixels(canvas, x, y, SPRITES[name].w, SPRITES[name].h));
  };
  const face = (name) => colors(getPortrait(name).data);
  const wears = (name, frame, portrait, list) => {
    for (const color of list) assert.ok(sprite(name, frame).has(color) && face(portrait).has(color), `${name} ${frame}: ${color}`);
  };
  // Violet scarf, silver hair and mustard sleeves; none of her sister's red kerchief or teal dress.
  for (let frame = 0; frame < 5; frame++) {
    wears('neighbor_wall', frame, 'neighbor', ['#75469a', '#a67ac6', '#c8c2be', '#cc922a']);
    for (const color of ['#d94130', '#286f82']) assert.ok(!sprite('neighbor_wall', frame).has(color), color);
  }
  for (const dir of ['down', 'up', 'left', 'right']) {
    const name = `npc_tavern_keeper_${dir}`;
    assert.deepEqual([SPRITES[name].w, SPRITES[name].h, SPRITES[name].ax, SPRITES[name].ay, SPRITES[name].frames], [16, 24, 8, 23, 4]);
    for (let frame = 0; frame < 4; frame++) {
      assert.ok(sprite(name, frame).size <= 15, name);
      wears(name, frame, 'tavern_keeper', ['#5c4038', '#782838']);
      if (dir !== 'up') wears(name, frame, 'tavern_keeper', ['#fffdf2', '#d94130', '#9bd9d2']);
    }
  }
});

test('tile names from room data resolve to their art', () => {
  const expected = {
    limestone_paving: 'paving', limestone_wall: 'wall', sea_parapet: 'parapet', cottage_roof: 'cottage',
    cottage_front: 'cottage', kitchen_sill: 'cottage', porch_flagstones: 'porch', garden_paving: 'garden',
    copper_pipe_h: 'pipe', copper_pipe_elbow: 'pipe', limestone_steps: 'steps', gate_threshold: 'gate', fig_trellis: 'trellis',
  };
  for (const [name, kind] of Object.entries(expected)) assert.equal(tileKind(name), kind, name);
});

test('the pipe is one continuous run from the basin to the cold-box', () => {
  const { live, cols } = bakeRoom(ROOM);
  const mask = (c, r) => live[r * cols + c] - 16;
  for (let c = 15; c <= 20; c++) {
    assert.equal(mask(c, 9), 10, `column ${c} runs east to west`);
    assert.equal(mask(c, 10), -16, 'the second row of the band stays clear');
  }
  assert.equal(mask(21, 9), 12, 'the elbow joins west and south');
  for (const r of [10, 11, 12]) assert.equal(mask(21, r), 5, `row ${r} runs north to south`);
});

test('props show each state of the puzzle', () => {
  const names = (slug, patch) => {
    const entity = ROOM.entities.find((e) => e.id === id(slug));
    return propsFor(entity, makeState(patch)).map((p) => p.name);
  };
  const playing = (slug, anim) => ({ tick: 105, npcStates: { [id(slug)]: { anim, animTick: 100 } } });
  assert.deepEqual(names('porch_table_note'), ['porch_table']);
  assert.deepEqual(names('porch_table_note', { flags: flags('got_margo_glass') }), ['porch_table_read']);
  assert.deepEqual(names('porch_table_note', { flags: flags('got_margo_glass', 'act0_complete') }), ['porch_table'], 'her glass goes back on the letter');
  assert.deepEqual(names('trellis_vine'), ['laundry_wire', 'vine_snag']);
  assert.deepEqual(names('trellis_vine', { flags: flags('pulley_freed') }), ['laundry_wire', 'vine_cut']);
  assert.deepEqual(names('laundry_pulley'), ['pulley_post', 'wire_basket']);
  assert.deepEqual(names('laundry_pulley', { flags: flags('got_cheryl_glass') }), ['pulley_post', 'wire_basket_empty']);
  assert.deepEqual(names('catch_basin'), ['basin_filled']);
  assert.deepEqual(names('catch_basin', playing('catch_basin', 'water_uphill')), ['basin_uphill']);
  assert.deepEqual(names('garden_coldbox'), ['coldbox_glass'], 'the bottle is in plain view from the start');
  assert.deepEqual(names('garden_coldbox', playing('garden_coldbox', 'lid_lift')), ['coldbox_open']);
  assert.deepEqual(names('garden_coldbox', { flags: flags('coldbox_shutter_closed') }), ['coldbox_shutter']);
  assert.deepEqual(names('terrace_gate'), ['gate_chained']);
  const snapping = (age) => names('terrace_gate', { tick: 100 + age, npcStates: { [id('terrace_gate')]: { anim: 'chain_snap', animTick: 100 } } });
  assert.deepEqual([0, 15, 30].flatMap(snapping), ['gate_burst', 'gate_ajar', 'gate_open']);
  const openGate = terrace.entities.find((e) => e.id === id('open_gate'));
  assert.deepEqual(propsFor(openGate, makeState()).map((p) => p.name), ['gate_open']);
});

test('the basket slides along the wire from the towels to the post', () => {
  const pulley = ROOM.entities.find((e) => e.id === id('laundry_pulley'));
  const basketAt = (age) => propsFor(pulley, makeState({
    tick: 500 + age, npcStates: { [pulley.id]: { anim: 'basket_slide', animTick: 500 } },
  })).find((p) => p.name === 'wire_basket').x;
  assert.ok(basketAt(0) < basketAt(12) && basketAt(12) < basketAt(24));
  assert.equal(basketAt(24), basketAt(60));
});

test('every mode, phase and effect draws a full frame and leaves the state alone', () => {
  const bag = Object.keys(WORLD.items);
  const talk = {
    mode: 'script',
    script: { dialog: { by: null, name: null, lines: ['One line.', 'Two.'], shown: 12, done: true }, choice: { options: [{ text: '(Nod)' }, { text: '(Leave)' }], cursor: 1 } },
  };
  const plain = frame();
  assert.deepEqual(frame(), plain, 'the same state gives the same frame');
  assert.notDeepEqual(frame({ tick: 40 }), plain, 'the terrace moves');
  for (const cityPhase of ['changed', 'saved']) assert.notDeepEqual(frame({ cityPhase }), plain);
  assert.notDeepEqual(frame({ screen: { wrongness: 0.6, shake: 0.4 }, tick: 9 }), frame({ tick: 9 }));
  const patches = [
    { mode: 'title' }, { mode: 'title', ui: { hasSave: true, titleCursor: 1 } }, talk,
    { mode: 'help' }, { mode: 'help', ui: { returnMode: 'title' } },
    { mode: 'inventory' }, { mode: 'inventory', inventory: bag, equippedItem: bag[0], ui: { invCursor: 1, invFocus: 'combine', combineWith: bag[1] } },
    { mode: 'notebook' }, { mode: 'notebook', notebook: Object.keys(WORLD.notes).map((n, i) => ({ id: n, done: i > 0 })) },
    { equippedItem: bag[0], ui: { hoverTarget: id('catch_basin'), prompt: 'Use Pruning Shears on Catch-basin' } },
    { path: { points: [[200, 190]], target: null }, cheryl: { x: 150.5, y: 190.25, facing: 'right', moving: true, moveTicks: 9 } },
    { flags: flags(...SOLVED, 'act0_complete', 'terrace_gate_open', 'coldbox_shutter_closed') },
    { screen: { fade: 0.5 } },
  ];
  for (const patch of patches) assert.notDeepEqual(frame(patch), plain, JSON.stringify(patch));
});

test('cutscene overlays draw at every tick of their authored length', () => {
  for (const [overlay, length] of [['bottle_reveal', 120], ['cold_box', 60], ['shaft_view', 190], ['m1_end_card', 100]]) {
    const bare = frame({ mode: 'script' });
    let drawn = 0;
    for (let overlayTick = 0; overlayTick <= length; overlayTick += 3) {
      const data = frame({ mode: 'script', screen: { overlay, overlayTick, shake: 0.3 } });
      if (data.some((v, i) => v !== bare[i])) drawn++;
    }
    assert.ok(drawn > 15, `${overlay} is visible`);
  }
  frame({ mode: 'script', screen: { overlay: 'not_drawn_yet', overlayTick: 5 } });
});

test('the cold-box draws on whole pixels at every tick of every weighing, by keys and by touch', () => {
  const world = createWorld(CONTENT);
  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { input, startMode: 'play' });
    d.state.inventory.push('terrace.margo_glass', 'terrace.cheryl_glass', 'terrace.pruning_shears');
    const { tick } = d;
    const s = createSurface(VIEW_W, VIEW_H);
    const view = createViewState();
    const pictures = new Set();
    d.tick = (intents) => {
      const events = tick(intents);
      if (d.state.script?.stage || d.state.screen.overlay === 'cold_box') {
        render(s.ctx, d.state, world, view);
        pictures.add(Buffer.from(s.canvas.data).toString('latin1'));
      }
      return events;
    };
    d.interact(id('garden_coldbox'));
    d.read(); // it ducks
    d.interact(id('garden_coldbox'));
    for (const slug of ['margo_glass', 'pruning_shears', 'cheryl_glass']) d.weigh(slug);
    d.stepBack();
    d.read();
    assert.equal(d.state.mode, 'play');
    assert.ok(pictures.size > 60, `${pictures.size} different frames`);
  }
});

test('the jolt and the chain are drawn on the steps and nowhere else, whole pixels all the way', () => {
  const gate = id('terrace_gate');
  const at = { mode: 'script', camera: { x: 328, y: 312 }, cheryl: { x: 344, y: 200, facing: 'down', moving: false } };
  for (const [anim, length] of [['jolt', 44], ['chain_snap', 60]]) {
    let changed = 0;
    for (let age = 0; age < length; age += 2) {
      const still = frame({ ...at, tick: 100 + age });
      const moving = frame({ ...at, tick: 100 + age, npcStates: { [gate]: { anim, animTick: 100 } } });
      for (let i = 0; i < still.length; i += 4) {
        if (still[i] === moving[i] && still[i + 1] === moving[i + 1] && still[i + 2] === moving[i + 2]) continue;
        const [x, y] = [(i >> 2) % VIEW_W + 64, Math.floor((i >> 2) / VIEW_W) + 104];
        assert.ok(x > 270 && x < 402 && y > 210, `${anim} ${age}: ${x},${y}`);
        changed++;
      }
    }
    assert.ok(changed > 2000, `${anim}: ${changed}`);
  }
});

test('Cheryl stands in front of a prop that is level with her', () => {
  // The basin's reach point is beside it, where the art is wider than the tile it blocks.
  const at = { x: 216, y: 152, facing: 'right', moving: false };
  const camera = { x: 224, y: 160 }; // view origin (32, 52)
  const data = frame({ mode: 'script', camera, cheryl: at });
  const atlas = getSpriteAtlas();
  const { x, y } = atlas.cells.cheryl_right[0];
  const sprite = cellPixels(atlas.canvas, x, y, 16, 24);
  // Light beams may tint her by up to a seventh.
  const near = (a, b) => Math.abs(a - b) <= 36;
  let same = 0;
  let total = 0;
  for (let py = 0; py < 24; py++) {
    for (let px = 0; px < 16; px++) {
      const s = (py * 16 + px) * 4;
      if (!sprite[s + 3]) continue;
      const d = ((py + 152 - 23 - 52) * VIEW_W + px + 216 - 8 - 32) * 4;
      total++;
      if ([0, 1, 2].every((c) => near(sprite[s + c], data[d + c]))) same++;
    }
  }
  assert.ok(same / total > 0.95, `only ${same} of ${total} pixels show`);
});

test('the work per frame does not grow with the room', () => {
  const big = {
    id: 'test.district', name: 'District', legend: { '.': 'paving', '~': 'water' },
    ground: Array.from({ length: 80 }, () => '~'.repeat(20) + '.'.repeat(80)),
    entities: Array.from({ length: 400 }, (_, i) => ({ id: `test.pot${i}`, sprite: 'fig_planter', x: 16 + (i % 40) * 39, y: 30 + Math.floor(i / 40) * 120 })),
  };
  const world = { rooms: { [big.id]: big }, items: {}, notes: {} };
  const patch = { currentRoom: big.id, cheryl: { x: 900, y: 640, facing: 'down', moving: false } };
  const view = createViewState();
  frame(patch, view, world); // bakes the room
  calls = 0;
  frame({ ...patch, tick: 1 }, view, world);
  assert.ok(calls < 1200, `${calls} canvas calls`);
});

test('text wraps on whole words, and item icons follow their state', () => {
  const lines = wrapText('Two dents and a soldered seam. Practically new.', 90);
  assert.ok(lines.length > 1 && lines.every((l) => measureText(l) <= 90));
  assert.equal(lines.join(' '), 'Two dents and a soldered seam. Practically new.');
  assert.equal(iconName({ icon: 'watering_can_full' }), 'icon_watering_can_full');
  assert.equal(iconName({ icon: 'watering_can' }, '', flags('watering_can_full')), 'icon_watering_can_full');
  assert.equal(iconName({}, 'terrace.coldbox_key'), 'icon_coldbox_key', 'older saves still carry these');
  assert.equal(iconName({ icon: 'cheryl_glass_full' }), 'icon_cheryl_glass_full');
  assert.equal(iconName({ icon: 'mystery' }), 'icon_unknown');
});

test('the title menu keeps the skyline and marks the chosen button', () => {
  const draw = (cursor) => {
    const s = createSurface(VIEW_W, VIEW_H);
    drawTitle(s.ctx, 0, titleMenu(makeState({ ui: { hasSave: true, titleCursor: cursor } })));
    return s.canvas.data;
  };
  const a = draw(0);
  const b = draw(1);
  const menuTop = 187 * VIEW_W * 4;
  assert.deepEqual(a.slice(0, menuTop), b.slice(0, menuTop));
  assert.notDeepEqual(a, b);
});

const LAYOUT = new URL('../src/engine/ui-layout.js', import.meta.url);
test('the built-in layout matches the engine', { skip: !existsSync(LAYOUT) && 'no engine in this branch' }, async () => {
  const { UI_LAYOUT } = await import(LAYOUT);
  assert.deepEqual(FALLBACK_LAYOUT, UI_LAYOUT);
});

test('E7: exact city and selenostat tile names resolve before pattern matching', () => {
  const exact = {
    street_paving: 'paving', plaza_mosaic: 'plaza_mosaic', limestone_steps: 'steps',
    retaining_wall: 'retaining_wall', town_building: 'town_building', planting_bed: 'planting_bed',
    door_recess: 'door_recess', cliff_parapet_west: 'parapet', cliff_parapet_east: 'parapet_east',
    bay_water: 'water', outfall_water: 'outfall_water', bridge_planks: 'bridge_planks',
    quay_stone: 'quay_stone', pier_planks: 'pier_planks', conservatory_frame: 'conservatory_frame',
    courtyard_tile: 'courtyard_tile', harbor_silt: 'harbor_silt', barnacle_rock: 'barnacle_rock',
    pier_piling: 'pier_piling', basalt_floor: 'basalt_floor', basalt_wall: 'basalt_wall',
    iron_grating: 'iron_grating', mezzanine_deck: 'mezzanine_deck', catwalk_rail: 'catwalk_rail',
    ladder_well: 'ladder_well', door_recess_dark: 'door_recess_dark', deep_shaft: 'deep_shaft',
    baffle_track: 'baffle_track', optical_floor: 'optical_floor', basalt_steps: 'basalt_steps', brine_water: 'brine_water',
    kelp_silt: 'kelp_silt', cavern_wall: 'cavern_wall', arch_stone: 'arch_stone', core_compass: 'core_compass',
    ochre_hipped_roof: 'roof_hip', limestone_roof_terrace: 'roof_deck', honey_limestone_facade: 'facade_honey',
    ochre_stucco_facade: 'facade_ochre', rose_plaster_facade: 'facade_rose', blue_plaster_facade: 'facade_blue',
    arched_shopfront_facade: 'facade_shop', low_garden_wall: 'garden_wall', cobbled_garden_court: 'cobble_court',
    terraced_flowerbed: 'flowerbed', stone_cliff_wall: 'cliff_wall', limestone_steps_east_west: 'steps_ew',
    conservatory_south_glazing: 'glasshouse_front', conservatory_arched_glass_portal: 'glasshouse_portal',
    vaulted_stone_arch: 'stone_arch', vine_pergola: 'pergola', high_balcony_bridge: 'balcony_bridge',
  };
  for (const name of [...Object.keys(CITY_TILES), ...Object.keys(SELENOSTAT_TILES)]) assert.ok(Object.hasOwn(exact, name), `${name} only has fallback art`);
  for (const [name, kind] of Object.entries(exact)) assert.equal(tileKind(name), kind, name);
});

test('E4: district banners update viewState on new district without mutating state', () => {
  const world = { rooms: { 'calavero.city': cityRoom, 'selenostat.u01': u01Room }, items: {}, notes: {} };
  const view = createViewState();
  // Arrive in Upper Terraces (r01)
  frame({ currentRoom: 'calavero.city', tick: 10, cheryl: { x: 760, y: 104, facing: 'down', moving: false } }, view, world);
  assert.equal(view.district, 'r01');
  assert.equal(view.bannerName, 'Upper Terraces');
  assert.equal(view.bannerTick, 10);
  // Step into a connecting street outside all districts: banner does not re-trigger
  frame({ currentRoom: 'calavero.city', tick: 50, cheryl: { x: 480, y: 208, facing: 'down', moving: false } }, view, world);
  assert.equal(view.district, 'r01');
  assert.equal(view.bannerTick, 10);
  // Cross into Market Square (r02): triggers new district banner
  frame({ currentRoom: 'calavero.city', tick: 120, cheryl: { x: 680, y: 480, facing: 'down', moving: false } }, view, world);
  assert.equal(view.district, 'r02');
  assert.equal(view.bannerName, 'Market Square');
  assert.equal(view.bannerTick, 120);
  // Enter U01 (no districts): shows room.name
  frame({ currentRoom: 'selenostat.u01', tick: 200, cheryl: { x: 56, y: 72, facing: 'down', moving: false } }, view, world);
  assert.equal(view.district, null);
  assert.equal(view.bannerName, 'Pneumatic Relay Hall');
  assert.equal(view.bannerTick, 200);
});

test('E5, E6 & E8: high entities, directional walking NPCs/cats, and full-ID PROPS hooks', () => {
  const state = makeState({ tick: 24, flags: { 'calavero.weight_traded': true, 'calavero.felt_mat_placed': true } });
  // E5: high: true passes through
  const [highProp] = propsFor({ id: 'calavero.city.laundry_a', sprite: 'laundry_line', x: 100, y: 100, high: true }, state);
  assert.equal(highProp.high, true);
  // E6: walking NPCs, ambient walkers, and cats pick facing & walk frames
  const [tom] = propsFor({ id: 'calavero.tommaso', sprite: 'npc_tommaso', x: 100, y: 100, facing: 'left', moving: true, moveTicks: 8 }, state);
  assert.equal(tom.name, 'npc_tommaso_left');
  assert.equal(tom.frame, 0);
  const [tomStep] = propsFor({ id: 'calavero.tommaso', sprite: 'npc_tommaso', x: 100, y: 100, facing: 'right', moving: true, moveTicks: 16 }, state);
  assert.equal(tomStep.name, 'npc_tommaso_right');
  assert.equal(tomStep.frame, 2);
  const [cat] = propsFor({ id: 'calavero.city.cat_ginger', sprite: 'cat_ginger', x: 100, y: 100, facing: 'up', moving: true, moveTicks: 1 }, state);
  assert.equal(cat.name, 'cat_ginger_up');
  assert.equal(cat.frame, 1);
  // E8: full-ID hooks react to flags & city entities do not clash with R00 short slugs
  const [stall] = propsFor({ id: 'calavero.city.olive_stall', sprite: 'olive_stall', x: 200, y: 200 }, state);
  assert.equal(stall.name, 'olive_stall_plain');
  const [stone] = propsFor({ id: 'calavero.city.humming_flagstone', sprite: 'humming_flagstone', x: 200, y: 200 }, state);
  assert.equal(stone.name, 'humming_flagstone_matted');
  const [noClash] = propsFor({ id: 'calavero.city.terrace_gate', sprite: 'postbox', x: 200, y: 200 }, state);
  assert.equal(noClash.name, 'postbox');

  // City East & City West scenery sprites, widths, heights (>= 80px landmarks), and script animations
  assert.ok(SPRITES.bell_tower.h >= 80 && SPRITES.conservatory_dome.h >= 80);
  for (const name of [
    'bakery_oven', 'bakery_display', 'bakery_steam', 'cistern_pigeons', 'market_bunting',
    'bell_tower', 'tower_pigeons', 'tower_windsock', 'olive_stall_plain', 'humming_flagstone_matted',
    'conservatory_dome', 'laundry_line_208', 'laundry_line_192', 'laundry_line_64', 'skiff', 'gulls',
  ]) assert.ok(SPRITES[name], `missing ${name}`);
  const [lineWest] = propsFor({ id: 'calavero.city.laundry_line_west', sprite: 'laundry_line', x: 648, y: 200, w: 208, high: true }, state);
  assert.equal(lineWest.name, 'laundry_line_208');
  assert.equal(lineWest.high, true);
  const [lineEast] = propsFor({ id: 'calavero.city.laundry_line_east', sprite: 'laundry_line', x: 896, y: 216, w: 192, high: true }, state);
  assert.equal(lineEast.name, 'laundry_line_192');
  const [lineStair] = propsFor({ id: 'calavero.city.laundry_line_stair', sprite: 'laundry_line', x: 480, y: 392, w: 64, high: true }, state);
  assert.equal(lineStair.name, 'laundry_line_64');
  const basketDownState = makeState({ tick: 130, npcStates: { 'calavero.city.basket_pulley': { anim: 'basket_down', animTick: 100 } } });
  const [bDown] = propsFor({ id: 'calavero.city.basket_pulley', sprite: 'basket_pulley', x: 872, y: 168 }, basketDownState);
  assert.ok(bDown.frame >= 3);
  const domeOpenState = makeState({ tick: 145, npcStates: { 'calavero.city.conservatory_dome': { anim: 'dome_open', animTick: 100 } } });
  const [dome] = propsFor({ id: 'calavero.city.conservatory_dome', sprite: 'conservatory_dome', x: 240, y: 175 }, domeOpenState);
  assert.ok(dome.frame >= 2);
});

test('E8: baking a new phase of a room drops the old cached phase bake', () => {
  const first = bakeRoom(cityRoom, PALETTES.surface);
  const changed = bakeRoom(cityRoom, PALETTES.changed);
  assert.notEqual(first, changed);
  const again = bakeRoom(cityRoom, PALETTES.surface);
  assert.notEqual(again, first, 'the previous phase bake was dropped before baking changed');
});

test('all 18 new portraits, 17 NPCs, 9 ambient actors, and 11 new item icons exist and resolve', () => {
  const expectedPortraits = [
    'tommaso', 'bellini', 'vera', 'aldo', 'nina', 'widow', 'laundry_auntie',
    'olive_seller', 'postman', 'waiter', 'tile_polisher', 'tourist',
    'dog_walker', 'barber', 'fisherman', 'tavern_keeper', 'ferryman', 'vane',
  ];
  for (const name of expectedPortraits) {
    assert.ok(PORTRAITS.includes(name), `missing portrait ${name}`);
    assert.equal(portraitFor(`calavero.${name}`), name);
  }
  assert.equal(portraitFor('calavero.bellini_named'), 'bellini');
  assert.equal(portraitFor('calavero.vera_named'), 'vera');
  assert.equal(portraitFor('calavero.nina_named'), 'nina');
  assert.equal(portraitFor('selenostat.vane'), 'vane');

  const expectedActors = [
    ...expectedPortraits.slice(0, 17).map((n) => `npc_${n}`),
    'walker_basket', 'walker_porter', 'walker_couple', 'walker_child', 'walker_maid', 'walker_priest',
    'cat_ginger', 'cat_grey', 'cat_white',
  ];
  for (const actor of expectedActors) {
    for (const dir of ['down', 'up', 'left', 'right']) {
      assert.ok(SPRITES[`${actor}_${dir}`], `missing ${actor}_${dir}`);
      assert.equal(SPRITES[`${actor}_${dir}`].frames, 4);
    }
  }

  const expectedItems = [
    'anise_breadcrumbs', 'lead_sinker', 'meridian_brass_weight', 'bakery_cellar_key',
    'oil_can', 'auntie_postcard', 'felt_mat', 'copper_coil',
    'meridian_envelope', 'gear_tooth', 'telemetry_card',
  ];
  for (const slug of expectedItems) {
    assert.equal(iconName({ icon: slug }), `icon_${slug}`, `missing icon_${slug}`);
  }
});

test('calavero.city, selenostat.u01 and selenostat.u02 render full frames cleanly', () => {
  const world = { rooms: { 'calavero.city': cityRoom, 'selenostat.u01': u01Room, 'selenostat.u02': u02Room }, items: {}, notes: {} };
  frame({ currentRoom: 'calavero.city', cheryl: { x: 760, y: 104, facing: 'down', moving: false } }, createViewState(), world);
  frame({ currentRoom: 'selenostat.u01', cheryl: { x: 176, y: 96, facing: 'up', moving: false } }, createViewState(), world);
  frame({ currentRoom: 'selenostat.u02', cheryl: { x: 208, y: 160, facing: 'up', moving: false } }, createViewState(), world);
});

test('No. 4 Terrace is never still: towels, gull, neighbor, bay, butterflies, smoke and basin all move', () => {
  const entity = (slug) => terrace.entities.find((e) => e.id === id(slug));
  const frames = (slug, name, patch = {}) => new Set(Array.from({ length: 480 }, (_, tick) => (
    propsFor(entity(slug), makeState({ tick, ...patch })).find((p) => p.name === name).frame % SPRITES[name].frames)));
  assert.equal(frames('trellis_vine', 'laundry_wire').size, SPRITES.laundry_wire.frames);
  assert.equal(frames('parapet_gull', 'parapet_gull').size, 4);
  assert.equal(frames('catch_basin', 'basin_filled').size, 4);
  // She waves, and between waves her eyes follow Cheryl.
  const eyes = (x) => propsFor(entity('neighbor'), makeState({ tick: 100, cheryl: { x, y: 104, facing: 'up', moving: false } }))[0].frame;
  assert.deepEqual([eyes(100), eyes(232), eyes(360)], [1, 0, 2]);
  assert.ok(frames('neighbor', 'neighbor_wall').has(3));

  // The cosmetic groups, by the part of the view each one has to itself.
  const at = (tick) => frame({ tick, mode: 'script', cheryl: { x: 104, y: 104, facing: 'up', moving: false } });
  const region = (data, [x, y, w, h]) => Array.from({ length: h }, (_, r) => data.slice(((y + r) * VIEW_W + x) * 4, ((y + r) * VIEW_W + x + w) * 4).join()).join();
  const [early, late] = [at(0), at(30)];
  for (const [what, rect] of Object.entries({ skiff: [0, 22, 11, 30], smoke: [110, 0, 60, 14], butterflies: [280, 60, 90, 45] })) {
    assert.notEqual(region(early, rect), region(late, rect), what);
  }
});

test('terrace life survives the camera at every edge, in every phase', () => {
  for (const cityPhase of ['normal', 'changed', 'saved']) {
    for (const [x, y] of [[24, 40], [424, 40], [24, 290], [424, 290]]) {
      for (const tick of [0, 77, 1234]) frame({ cityPhase, tick, cheryl: { x, y, facing: 'down', moving: false } });
    }
  }
});

// --- Nothing hangs over Cheryl's head --------------------------------------------
const FACADES = [...'FOPQHgcV'];
const HEAD_ROWS = 14; // crown to shoulders
const isWalkable = (symbol) => symbol !== undefined && !CITY_TILES[CITY_LEGEND[symbol]].solid;

/** The share of Cheryl's head and shoulders that survives in a real frame. */
function headShowing(room, x, y, patch = {}) {
  const world = { rooms: { [room.id]: room }, items: {}, notes: {} };
  const camera = { x: 200, y: 120 };
  const [w, h] = [room.ground[0].length * 16, room.ground.length * 16];
  const cam = { x: Math.max(0, Math.min(w - VIEW_W, x - camera.x)), y: Math.max(0, Math.min(h - VIEW_H, y - camera.y)) };
  const data = frame({
    mode: 'script', currentRoom: room.id, screen: { overlay: 'none' },
    camera: { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H / 2 },
    cheryl: { x, y, facing: 'down', moving: false }, ...patch,
  }, createViewState(), world);
  const atlas = getSpriteAtlas(paletteFor(patch.cityPhase));
  const cell = atlas.cells.cheryl_down[0];
  const sprite = cellPixels(atlas.canvas, cell.x, cell.y, 16, HEAD_ROWS);
  let same = 0;
  let total = 0;
  for (let py = 0; py < HEAD_ROWS; py++) {
    for (let px = 0; px < 16; px++) {
      const s = (py * 16 + px) * 4;
      if (!sprite[s + 3]) continue;
      total++;
      const d = ((y - 23 + py - cam.y) * VIEW_W + x - 8 + px - cam.x) * 4;
      // Light beams and drifting pollen may tint her a little.
      if ([0, 1, 2].every((c) => Math.abs(sprite[s + c] - data[d + c]) <= 40)) same++;
    }
  }
  return same / total;
}

/** Calavero without the people and street furniture that may properly stand in front of her. */
const architecture = {
  ...cityRoom,
  entities: cityRoom.entities.filter((e) => e.high || /\.(conservatory_dome|bell_tower|clock_wall|barber_mirror|archive_door|drain_arch|rain_culvert|market_bunting)$/.test(e.id)),
};

test('no facade, wall or overhead art covers Cheryl on any tile south of one in Calavero', () => {
  const tested = Object.fromEntries(FACADES.map((f) => [f, 0]));
  CITY_GROUND.forEach((row, r) => [...row].forEach((symbol, c) => {
    if (!FACADES.includes(symbol) || !isWalkable(CITY_GROUND[r + 1]?.[c])) return;
    // As close as her 8 px body can get, and at the middle of the tile.
    for (const y of [(r + 1) * 16 + 4, (r + 1) * 16 + 8]) {
      const x = c * 16 + 8;
      const showing = headShowing(architecture, x, y);
      assert.ok(showing > 0.95, `${symbol} at ${c},${r}: only ${Math.round(showing * 100)}% of her head shows at ${x},${y}`);
    }
    tested[symbol]++;
  }));
  assert.ok(Object.values(tested).some((n) => n > 0));
  for (const symbol of ['g', 'c', 'V']) assert.ok(tested[symbol] > 0, `no walkable tile south of ${symbol}`);
});

test('each kind of facade stays behind Cheryl in every phase, under each kind of roof', () => {
  for (const [i, facade] of FACADES.entries()) {
    const roof = 'BRT'[i % 3];
    const pad = (middle) => `##########${middle}##########`;
    const room = {
      id: 'calavero.city', name: 'Test street', legend: CITY_LEGEND, entities: [],
      ground: [
        ...Array.from({ length: 5 }, () => '#'.repeat(26)),
        pad(`c${roof.repeat(4)}c`), pad(`c${roof.repeat(4)}c`), pad(`c${facade.repeat(4)}c`),
        ...Array.from({ length: 8 }, () => '.'.repeat(26)),
      ],
    };
    for (const cityPhase of ['normal', 'changed', 'saved']) {
      for (const x of [184, 200, 216, 232]) {
        const showing = headShowing(room, x, 8 * 16 + 4, { cityPhase });
        assert.ok(showing > 0.95, `${facade} in ${cityPhase}: ${Math.round(showing * 100)}% at ${x}`);
      }
    }
  }
});

test('an overhead span covers whoever is under it and nobody who has come out in front', () => {
  const { spans, overhead, width } = bakeRoom(cityRoom);
  const authored = CITY_OVERHEAD.join('').replaceAll(' ', '').length;
  assert.ok(authored > 0);
  assert.ok(!overhead.data.some((v) => v), 'city spans are sorted with the actors, never pasted over them');
  assert.ok(width > 0);
  const bare = { ...cityRoom, entities: [] };
  CITY_OVERHEAD.forEach((row, r) => [...row].forEach((symbol, c) => {
    if (symbol === ' ' || (CITY_OVERHEAD[r + 1]?.[c] ?? ' ') !== ' ') return;
    const x = c * 16 + 8;
    const base = (r + 1) * 16;
    const span = spans.find((s) => x >= s.x && x < s.x + s.w && s.base === base);
    assert.ok(span, `no art for ${symbol} at ${c},${r}`);
    if (isWalkable(CITY_GROUND[r + 1]?.[c])) assert.ok(headShowing(bare, x, base + 4) > 0.95, `${symbol} at ${c},${r} covers her from behind`);
  }));
  for (const symbol of 'Avb') {
    const r = CITY_OVERHEAD.findIndex((row) => row.includes(symbol));
    const c = CITY_OVERHEAD[r].indexOf(symbol) + 1;
    assert.ok(headShowing(bare, c * 16 + 8, r * 16 + 12) < 0.8, `she passes under ${symbol}`);
  }
});

test('wall art and floor inlays never cover Cheryl', () => {
  const entity = (slug) => cityRoom.entities.find((e) => e.id === `calavero.city.${slug}`);
  const only = (slug) => ({ ...cityRoom, entities: [entity(slug)] });
  for (const slug of ['cistern_inlay', 'promenade_inlay']) {
    const { x, y } = entity(slug);
    assert.equal(propsFor(entity(slug), makeState())[0].floor, true);
    if (slug === 'cistern_inlay') for (const dy of [-12, 0, 12]) assert.ok(headShowing(only(slug), x, y + dy) > 0.95, slug);
  }
  for (const slug of ['market_puddle', 'humming_flagstone', 'p5_grate']) assert.equal(propsFor(entity(slug), makeState())[0].floor, true, slug);
});

test('the ten street props have art of their own, and it is on the map', () => {
  const props = [
    'lemon_urn', 'olive_urn', 'flower_planter', 'stone_bench', 'cafe_chair', 'striped_parasol', 'wall_lantern',
    'mosaic_floor_medallion', 'harbor_barrel_stack', 'mooring_rope_crates',
  ];
  const state = makeState();
  for (const sprite of props) {
    const entity = cityRoom.entities.find((e) => e.sprite === sprite);
    assert.ok(entity, `${sprite} is not placed`);
    assert.equal(propsFor(entity, state)[0].name, sprite);
  }
  for (const entity of cityRoom.entities) {
    for (const p of propsFor(entity, state)) assert.notEqual(p.name, 'icon_unknown', `${entity.id} draws a crate`);
  }
});

test('Calavero moves: smoke, butterflies, laundry, bunting, lanterns and the dome', () => {
  const { life } = bakeRoom(cityRoom);
  assert.ok(life.chimneys.length > 4 && life.flowers.length > 10);
  const entity = (slug) => cityRoom.entities.find((e) => e.id === `calavero.city.${slug}`);
  const frames = (slug) => new Set(Array.from({ length: 300 }, (_, tick) => {
    const [p] = propsFor(entity(slug), makeState({ tick }));
    return p.frame % SPRITES[p.name].frames;
  })).size;
  for (const slug of ['laundry_line_west', 'laundry_line_east', 'market_bunting', 'market_lantern']) assert.equal(frames(slug), 4, slug);
  const { canvas, cells } = getSpriteAtlas();
  const { w, h } = SPRITES.conservatory_dome;
  assert.equal(new Set(cells.conservatory_dome.map(({ x, y }) => cellPixels(canvas, x, y, w, h).join())).size, 4);

  // The cosmetic groups, with every entity taken away.
  const world = { rooms: { 'calavero.city': { ...cityRoom, entities: [] } }, items: {}, notes: {} };
  const still = (x, y, tick) => frame({ currentRoom: 'calavero.city', mode: 'script', camera: { x, y }, cheryl: { x: 24, y: 24, facing: 'down', moving: false }, tick }, createViewState(), world);
  assert.notDeepEqual(still(240, 240, 0), still(240, 240, 30));

  // Drawing stays bounded however much of the city is alive.
  for (const [x, y] of [[240, 240], [700, 300], [1300, 300], [800, 700]]) {
    still(x, y, 60);
    calls = 0;
    still(x, y, 61);
    assert.ok(calls < 1500, `${calls} canvas calls at ${x},${y}`);
  }
});

// --- Milestone 3 underground: U03 and U04 -----------------------------------------
const UNDER = { rooms: { [u03Room.id]: u03Room, [u04Room.id]: u04Room }, items: {}, notes: {} };
const under = (room, slug) => room.entities.find((e) => e.id === `${room.id}.${slug}`);
const on = (...names) => Object.fromEntries(names.map((n) => [n, true]));
const AWNING = 'calavero.awning_retracted';
const [AUX_ON, TEL_ON, BAL_ON] = ['aux_power_on', 'telemetry_on', 'ballast_ready'].map((n) => `selenostat.act2_${n}`);
const UNDER_FLAGS = [
  AWNING, 'calavero.harbor_capstan_pulled', 'selenostat.trim_weight_placed', AUX_ON, TEL_ON, BAL_ON,
  'selenostat.p3_pipefitter_open', 'selenostat.u04_u03_hatch_open',
];

test('no U03 or U04 entity ever draws a crate, in any phase, flag or mirror stop', () => {
  for (const room of [u03Room, u04Room]) {
    for (const entity of room.entities) {
      assert.ok(SPRITES[entity.sprite], `${entity.sprite} has no art of its own`);
      for (const cityPhase of ['normal', 'changed', 'saved']) {
        for (const mirror of ['off', 'aux', 'lunar']) {
          for (let mask = 0; mask < 2 ** UNDER_FLAGS.length; mask++) {
            const state = makeState({
              cityPhase, tick: mask, controls: { 'selenostat.mirror_a': mirror },
              flags: on(...UNDER_FLAGS.filter((_, i) => mask & (1 << i))),
            });
            const props = propsFor(entity, state);
            assert.ok(props.length > 0, `${entity.id} draws nothing`);
            for (const p of props) assert.ok(SPRITES[p.name] && p.name !== 'icon_unknown', `${entity.id} draws ${p.name}`);
          }
        }
      }
    }
  }
});

test('U03 and U04 tiles have art of their own, and the brine moves until it drains', () => {
  const atlas = getTileAtlas(PALETTES.underground);
  const art = (name) => {
    const { x, y, w, h } = atlas.cells[name];
    return cellPixels(atlas.canvas, x, y, w, h).join();
  };
  assert.notEqual(art('optical_floor'), art('basalt_floor'));
  assert.notEqual(art('basalt_steps_ns'), art('basalt_steps_ew'));
  assert.equal(new Set([0, 1, 2, 3].map((f) => art(`brine${f}`))).size, 4);

  const count = (baked, kind) => baked.live.filter((v) => v === kind).length;
  const flooded = bakeRoom(u04Room, PALETTES.underground);
  assert.equal(count(flooded, 7), 32);
  const drained = bakeRoom({ ...u04Room, ...u04Room.variants.changed }, PALETTES.underground);
  assert.equal(count(drained, 7), 0);
  assert.equal(count(drained, 6), count(flooded, 6) + 32);

  // The rotunda carries brass rings and cyan ticks across the joints of its slabs.
  const { ground } = bakeRoom(u03Room, PALETTES.underground);
  const floor = cellPixels(ground, 192, 80, 160, 272);
  const seen = new Set();
  for (let i = 0; i < floor.length; i += 4) seen.add(`#${[0, 1, 2].map((c) => floor[i + c].toString(16).padStart(2, '0')).join('')}`);
  for (const color of [RAMPS.brass[2], RAMPS.brass[1], RAMPS.lunar[2]]) assert.ok(seen.has(color), color);
});

test('U03 and U04 machinery shows each state of the Act 2 puzzle', () => {
  const names = (room, slug, patch) => propsFor(under(room, slug), makeState(patch)).map((p) => p.name);
  const mirror = (stop, ...flagged) => ({ controls: { 'selenostat.mirror_a': stop }, flags: on(...flagged) });
  const changed = { cityPhase: 'changed', ...mirror('lunar', AWNING, AUX_ON) };
  assert.deepEqual(names(u03Room, 'mirror_a', {}), ['gimbal_mirror_a']);
  assert.deepEqual(names(u03Room, 'mirror_a', mirror('aux')), ['gimbal_mirror_a_aux']);
  assert.deepEqual(names(u03Room, 'mirror_a', mirror('aux', AWNING)), ['gimbal_mirror_a_aux_lit']);
  assert.deepEqual(names(u03Room, 'mirror_a', changed), ['gimbal_mirror_a_lunar']);
  assert.deepEqual(names(u03Room, 'aux_power_relay', mirror('aux')), ['aux_power_relay']);
  assert.deepEqual(names(u03Room, 'aux_power_relay', mirror('aux', AWNING, AUX_ON)), ['aux_power_relay_live']);
  assert.deepEqual(names(u03Room, 'shaft_a_plaque', mirror('off', AWNING)), ['shaft_plaque_clear']);
  for (const [slug, before, after] of [
    ['phase_comparator', 'phase_comparator', 'phase_comparator_amber'], ['iris_door', 'iris_door', 'iris_door_locked'],
    ['p4_ceiling_hatch', 'p4_ceiling_hatch', 'p4_ceiling_hatch_open'],
    ['mirror_b', 'gimbal_mirror_b', 'gimbal_mirror_b_moonlit'], ['mirror_c', 'gimbal_mirror_c', 'gimbal_mirror_c_moonlit'],
  ]) assert.deepEqual([names(u03Room, slug, {}), names(u03Room, slug, changed)], [[before], [after]]);

  for (const [slug, flag, before, after] of [
    ['trim_pan', 'selenostat.trim_weight_placed', 'trim_pan', 'trim_pan_level'],
    ['clutch_gauge', 'calavero.harbor_capstan_pulled', 'clutch_gauge', 'clutch_gauge_free'],
    ['p3_deadbolt', 'selenostat.p3_pipefitter_open', 'p3_deadbolt', 'p3_deadbolt_drawn'],
    ['p3_stair_door', 'selenostat.p3_pipefitter_open', 'p3_stair_door', 'p3_stair_door_open'],
  ]) assert.deepEqual([names(u04Room, slug, {}), names(u04Room, slug, { flags: on(flag) })], [[before], [after]]);
  for (const [slug, before, after] of [
    ['emergency_lever', 'emergency_lever', 'emergency_lever_down'], ['u05_ladder', 'u05_ladder', 'u05_ladder_dry'],
    ['diagnostic_printer', 'diagnostic_printer', 'diagnostic_printer_tape'],
  ]) assert.deepEqual([names(u04Room, slug, {}), names(u04Room, slug, changed)], [[before], [after]]);

  // Each lamp answers to its own interlock, and the card appears with its own.
  [AUX_ON, TEL_ON, BAL_ON].forEach((flag, i) => {
    const list = names(u04Room, 'interlock_console', { flags: on(flag) });
    assert.deepEqual(list.slice(1, 4).map((n) => n === 'interlock_lamp_green'), [0, 1, 2].map((n) => n === i), flag);
    assert.equal(list.includes('console_card'), flag === TEL_ON);
  });
});

test('light reaches the relay only with Shaft A clear and Mirror A turned to it', () => {
  const draw = (mirror, ...flagged) => frame({
    currentRoom: u03Room.id, mode: 'script', camera: { x: 272, y: 108 }, screen: { overlay: 'none' },
    cheryl: { x: 40, y: 360, facing: 'down', moving: false }, controls: { 'selenostat.mirror_a': mirror }, flags: on(...flagged),
  }, createViewState(), UNDER);
  // Mean brightness of a patch given in room pixels; the view's corner is at (80, 0).
  const glow = (data, x, y, w, h) => {
    let sum = 0;
    for (let r = y; r < y + h; r++) for (let c = x - 80; c < x - 80 + w; c++) for (const k of [0, 1, 2]) sum += data[(r * VIEW_W + c) * 4 + k];
    return sum / (w * h * 3);
  };
  const ray = (data) => glow(data, 205, 101, 45, 8);
  const column = (data) => glow(data, 262, 60, 20, 26);
  const dark = draw('off');
  const aimed = draw('aux');
  const clear = draw('off', AWNING);
  const lit = draw('aux', AWNING);
  assert.ok(ray(lit) > ray(dark) + 60, `ray ${ray(lit)} against ${ray(dark)}`);
  for (const data of [aimed, clear]) assert.ok(Math.abs(ray(data) - ray(dark)) < 3);
  assert.ok(column(clear) > column(dark) + 25 && column(lit) > column(dark) + 25);
  assert.ok(Math.abs(column(aimed) - column(dark)) < 3);
});

test('in the real City Change the lever drops first, then the weights fall and stay down', () => {
  const d = createDriver(createWorld(CONTENT), { room: u04Room.id, spawn: 'from_u02', startMode: 'play' });
  Object.assign(d.state.flags, on(AUX_ON, TEL_ON, BAL_ON, 'selenostat.u04_entered'));
  const drop = () => propsFor(under(u04Room, 'counterweight_west'), d.state)[0].frame;
  const lever = () => propsFor(under(u04Room, 'emergency_lever'), d.state)[0].name;
  assert.deepEqual([drop(), lever()], [0, 'emergency_lever']);
  d.interact(`${u04Room.id}.emergency_lever`);
  assert.deepEqual([drop(), lever()], [0, 'emergency_lever_down']);
  const seen = [0];
  let landedBeforePhase = false;
  for (let i = 0; d.state.mode === 'script' && i < 3000; i++) {
    const { wait } = d.state.script;
    if (wait.type === 'say' && wait.left === null) d.confirm();
    else d.tick();
    if (drop() !== seen.at(-1)) seen.push(drop());
    if (d.state.cityPhase === 'normal' && drop() === 5) landedBeforePhase = true;
  }
  assert.equal(d.state.cityPhase, 'changed');
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5]);
  assert.ok(landedBeforePhase, 'the weights land while the camera is still on them');
});

test('U03 and U04 draw full frames from every corner, within budget', () => {
  for (const room of [u03Room, u04Room]) {
    const [w, h] = [room.ground[0].length * 16, room.ground.length * 16];
    for (const cityPhase of ['normal', 'changed']) {
      for (const [x, y] of [[24, 60], [w - 24, 60], [24, h - 40], [w - 24, h - 40], [w / 2, h / 2]]) {
        const patch = {
          currentRoom: room.id, cityPhase, cheryl: { x, y, facing: 'down', moving: false },
          controls: { 'selenostat.mirror_a': cityPhase === 'changed' ? 'lunar' : 'aux' }, flags: on(...UNDER_FLAGS),
        };
        const view = createViewState();
        const world = { ...UNDER, rooms: { [room.id]: room } };
        const first = frame({ ...patch, tick: 200 }, view, world);
        calls = 0;
        assert.notDeepEqual(frame({ ...patch, tick: 230 }, view, world), first, `${room.id} is still at ${x},${y}`);
        assert.ok(calls < 1500, `${calls} canvas calls in ${room.id} at ${x},${y}`);
      }
    }
  }
});

// --- Milestone 3 surface: the changed city ------------------------------------------
const CITY = 'calavero.city';
const REAL = createWorld(CONTENT);
const changedCity = getRoom(REAL, CITY, 'changed');
const inTown = (slug, patch = {}) => {
  const state = makeState({ currentRoom: CITY, ...patch });
  const room = patch.cityPhase === 'changed' ? changedCity : cityRoom;
  const entity = room.entities.find((e) => e.id === `${CITY}.${slug}`);
  assert.ok(entity, `${slug} is not on the map`);
  return propsFor(entity, state);
};
const TOWN_FLAGS = [
  AWNING, 'calavero.tourist_moved', 'calavero.ferryman_awake', 'calavero.archive_open', 'calavero.archive_cabinet_open',
  'calavero.harbor_capstan_pulled', 'calavero.bell_clapper_fitted', 'calavero.p5_conservatory_open', 'calavero.felt_mat_placed',
];
const spriteArt = (name, frame = 0, P = PALETTES.changed) => {
  const { canvas, cells } = getSpriteAtlas(P);
  const { x, y } = cells[name][frame];
  return cellPixels(canvas, x, y, SPRITES[name].w, SPRITES[name].h);
};

test('every item in the game has an icon of its own', () => {
  const seen = new Map();
  assert.ok(Object.keys(CONTENT.items).length >= 24);
  for (const [itemId, item] of Object.entries(CONTENT.items)) {
    const name = iconName(item, itemId);
    assert.notEqual(name, 'icon_unknown', `${itemId} draws a crate`);
    assert.deepEqual([SPRITES[name].w, SPRITES[name].h], [16, 16], name);
    const art = spriteArt(name).join();
    assert.ok(!seen.has(art), `${itemId} looks just like ${seen.get(art)}`);
    seen.set(art, itemId);
  }
});

test('nobody and nothing in Calavero draws a crate, in any phase, whatever Act 2 has done', () => {
  for (const cityPhase of ['normal', 'changed', 'saved']) {
    const room = getRoom(REAL, CITY, cityPhase);
    for (const flagged of [[], TOWN_FLAGS, ...TOWN_FLAGS.map((f) => [f])]) {
      const state = makeState({ currentRoom: CITY, cityPhase, flags: on(...flagged), tick: 77 });
      const visible = getVisibleEntities(room, state, REAL);
      assert.ok(visible.length > 60);
      for (const entity of visible) {
        // The chord signs are lettered by the renderer, and are no sprite.
        for (const p of propsFor(entity, state).filter(({ sign }) => !sign)) assert.ok(SPRITES[p.name] && p.name !== 'icon_unknown', `${entity.id} draws ${p.name}`);
      }
    }
  }
});

test('what the Change brings up has its own art, not the stand-ins', () => {
  const own = {
    footbridge_barricade: 'footbridge_barricade', mosaic_plinth: 'mosaic_plinth', tower_shutter: 'tower_shutter', sluice_arch: 'sluice_arch',
    skiff_bella_fortuna: 'skiff_aground_bella', skiff_pier_aground: 'skiff_aground_teal', skiff_east_aground: 'skiff_aground_ochre',
    tackle_box: 'tackle_box', archive_cabinet: 'archive_cabinet',
  };
  for (const [slug, name] of Object.entries(own)) {
    assert.deepEqual(inTown(slug, { cityPhase: 'changed' }).map((p) => p.name), [name]);
    assert.notEqual(changedCity.entities.find((e) => e.id === `${CITY}.${slug}`).sprite, name, 'the content still names the stand-in');
  }
  assert.ok(SPRITES.footbridge_barricade.w >= 64, 'the barricade spans the deck');
  assert.ok(SPRITES.mosaic_plinth.w >= 48 && SPRITES.mosaic_plinth.h >= 48);
  assert.ok(SPRITES.sluice_arch.w >= 32);
  for (const name of ['mosaic_plinth', 'tower_shutter', 'sluice_arch']) {
    assert.equal(new Set([0, 1, 2, 3].map((f) => spriteArt(name, f).join())).size, name === 'mosaic_plinth' ? 4 : SPRITES[name].frames, name);
  }
  assert.equal(inTown('archive_cabinet', { flags: on('calavero.archive_cabinet_open') })[0].name, 'archive_cabinet_open');
  assert.equal(inTown('p5_grate', { cityPhase: 'changed', flags: on('calavero.p5_conservatory_open') })[0].name, 'p5_grate_sealed');
});

test('the ferryman wakes, faces every way, and stays awake after the Change', () => {
  const name = (facing, patch) => propsFor({ id: 'calavero.ferryman', sprite: 'npc_ferryman', x: 0, y: 0, facing }, makeState(patch))[0].name;
  assert.equal(name('down', {}), 'npc_ferryman_down');
  for (const facing of ['down', 'up', 'left', 'right']) {
    assert.equal(name(facing, { flags: on('calavero.ferryman_awake') }), `npc_ferryman_awake_${facing}`);
    assert.equal(name(facing, { cityPhase: 'changed' }), `npc_ferryman_awake_${facing}`);
  }
  assert.notDeepEqual(spriteArt('npc_ferryman_down'), spriteArt('npc_ferryman_awake_down'));
});

test('the awning rolls up as the crank turns, and the crank keeps drawing it once it has gone', () => {
  const cranking = (age, ...flagged) => ({ tick: 500 + age, flags: on(...flagged), npcStates: { [`${CITY}.awning_crank`]: { anim: 'crank_turn', animTick: 500 } } });
  assert.deepEqual(inTown('plaza_awning').map((p) => p.name), ['plaza_awning_shade', 'plaza_awning']);
  const rolled = [15, 25, 38, 49].map((age) => inTown('plaza_awning', cranking(age))[0]);
  for (const p of rolled) assert.equal(p.name, 'plaza_awning_roll');
  assert.ok(rolled[0].frame < rolled.at(-1).frame);
  assert.deepEqual(inTown('awning_crank').map((p) => p.name), ['awning_crank']);
  assert.ok(new Set([0, 4, 8, 12, 16, 20, 24, 28].map((age) => inTown('awning_crank', cranking(age))[0].frame)).size === 8);
  const awning = cityRoom.entities.find((e) => e.id === `${CITY}.plaza_awning`);
  for (const cityPhase of ['normal', 'changed']) {
    const [crank, bar] = inTown('awning_crank', { cityPhase, tick: 9000, flags: on(AWNING) });
    assert.equal(crank.frame, 0);
    assert.deepEqual([bar.name, bar.frame, bar.high, bar.x, bar.y], ['plaza_awning_roll', 3, true, awning.x, awning.y]);
  }
});

test('the pier bell swings and settles, and the capstan stops half a turn on', () => {
  const FITTED = 'calavero.bell_clapper_fitted';
  const PULLED = 'calavero.harbor_capstan_pulled';
  const playing = (slug, anim, age, flag) => inTown(slug, { tick: 500 + age, flags: on(flag), npcStates: { [`${CITY}.${slug}`]: { anim, animTick: 500 } } })[0];
  assert.equal(inTown('pier_bell')[0].name, 'pier_bell');
  assert.deepEqual([inTown('pier_bell', { flags: on(FITTED) })[0].name, inTown('pier_bell', { flags: on(FITTED) })[0].frame], ['pier_bell_fitted', 0]);
  const swing = Array.from({ length: 200 }, (_, age) => playing('pier_bell', 'bell_swing', age, FITTED).frame);
  assert.ok(swing.some((f) => f > 0 && f <= 5) && swing.some((f) => f > 5), 'it goes both ways');
  assert.ok(Math.max(...swing) < SPRITES.pier_bell_fitted.frames);
  assert.ok(swing.slice(110).every((f) => f === 0), 'and comes to rest');

  const turn = Array.from({ length: 100 }, (_, age) => playing('harbor_capstan', 'capstan_turn', age, PULLED).frame);
  assert.equal(new Set(turn).size, 8);
  assert.deepEqual([inTown('harbor_capstan')[0].frame, turn.at(-1), inTown('harbor_capstan', { flags: on(PULLED) })[0].frame], [0, 4, 4]);
});

test('the broken steps are masonry, and the sea-bed is silt, weed and barnacles', () => {
  const { ground } = bakeRoom(changedCity, PALETTES.changed);
  const colours = (x, y, w, h) => {
    const data = cellPixels(ground, x, y, w, h);
    const seen = new Set();
    for (let i = 0; i < data.length; i += 4) seen.add(`#${[0, 1, 2].map((c) => data[i + c].toString(16).padStart(2, '0')).join('')}`);
    return seen;
  };
  const rubble = colours(78 * 16, 48 * 16, 128, 16);
  const seaBed = colours(66 * 16, 62 * 16, 256, 96);
  for (const silt of ['#2e2f26', '#45432f', '#565139']) {
    assert.ok(!rubble.has(silt), `${silt} silt on the plaza stairs`);
    assert.ok(seaBed.has(silt), silt);
  }
  assert.ok(rubble.has(PALETTES.changed.stone[3]) && rubble.has('#fffbe8'));
  assert.ok(!rubble.has(PALETTES.changed.slate[2]), 'no boulders among the marble');
  for (const weed of ['#2f6b4a', '#58a070', '#e8dcc8']) assert.ok(seaBed.has(weed), weed);
});

test('vapor climbs from grates, cistern and plinth after the Change only, within budget', () => {
  for (const [c, r] of STREET_GRATES) {
    for (const rows of [CITY_GROUND, CITY_GROUND_CHANGED]) assert.equal(CITY_LEGEND[rows[r][c]], 'street_paving', `grate at ${c},${r}`);
  }
  const draw = (cityPhase, x, y, tick) => frame({
    currentRoom: CITY, cityPhase, mode: 'script', camera: { x, y }, screen: { overlay: 'none' }, tick, flags: on(...TOWN_FLAGS),
    cheryl: { x: 24, y: 24, facing: 'down', moving: false },
  }, createViewState(), REAL);
  // Cool pixels in a box of room pixels, with the view centred on (x, y). Paving is always warm.
  const cool = (cityPhase, x, y, [bx, by, w, h]) => {
    let most = 0;
    for (const tick of [60, 71, 82]) {
      const data = draw(cityPhase, x, y, tick);
      let n = 0;
      for (let r = by - (y - VIEW_H / 2); r < by - (y - VIEW_H / 2) + h; r++) {
        for (let c = bx - (x - VIEW_W / 2); c < bx - (x - VIEW_W / 2) + w; c++) {
          const i = (r * VIEW_W + c) * 4;
          if (data[i + 1] > data[i] + 15 && data[i + 2] > data[i] + 15) n++;
        }
      }
      most = Math.max(most, n);
    }
    return most;
  };
  const overGrate = [73 * 16, 12 * 16 - 14, 16, 14];
  assert.ok(cool('changed', 1168, 200, overGrate) > 12, 'vapor over the grate');
  assert.equal(cool('normal', 1168, 200, overGrate), 0, 'and none before the Change');
  assert.ok(cool('changed', 752, 520, [728, 484, 48, 26]) > 12, 'vapor over the cistern');
  assert.ok(cool('changed', 1256, 632, [1244, 568, 28, 10]) > 4, 'vapor over the plinth');
  for (const [x, y] of [[752, 520], [1256, 632], [1384, 200], [1232, 980], [944, 700], [200, 660]]) {
    const first = draw('changed', x, y, 60);
    calls = 0;
    assert.notDeepEqual(draw('changed', x, y, 71), first);
    assert.ok(calls < 1500, `${calls} canvas calls at ${x},${y}`);
  }
});

test('Cheryl can be seen over the barricade and in front of everything new', () => {
  const only = (slug) => ({ ...changedCity, variants: undefined, entities: changedCity.entities.filter((e) => e.id === `${CITY}.${slug}`) });
  for (const [slug, tiles] of Object.entries({
    footbridge_barricade: [[57, 43], [58, 43], [59, 43], [60, 43], [58, 45], [59, 45]],
    mosaic_plinth: [[76, 39], [78, 41], [80, 39]],
    archive_cabinet: [[9, 39], [10, 39]], tackle_box: [[74, 66], [73, 65]],
  })) {
    for (const [c, r] of tiles) {
      const showing = headShowing(only(slug), c * 16 + 8, r * 16 + 8, { cityPhase: 'changed', flags: on('calavero.archive_open') });
      assert.ok(showing > 0.85, `${slug} hides her at ${c},${r}: ${Math.round(showing * 100)}%`);
    }
  }
  // The sluice lights whoever stands at it, so its pixels say little. It is drawn before her.
  const [arch] = inTown('sluice_arch', { cityPhase: 'changed' });
  assert.ok(!arch.high && arch.sort < 60 * 16);
});

/** True if `text` is written in `color` with its top left corner at x, y. */
function isWritten(data, text, x, y, color) {
  const s = createSurface(measureText(text), 9);
  drawText(s.ctx, text, 0, 0, color);
  const rgb = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  let drawn = 0;
  for (let i = 0; i < s.canvas.data.length; i += 4) {
    if (!s.canvas.data[i + 3]) continue;
    drawn++;
    const at = ((y + Math.floor(i / 4 / s.canvas.width)) * VIEW_W + x + ((i / 4) % s.canvas.width)) * 4;
    if (rgb.some((v, c) => data[at + c] !== v)) return false;
  }
  return drawn > 0;
}

for (const input of ['keyboard', 'pointer']) {
  test(`the satchel says what is in hand, and its button takes it out again, by ${input}`, () => {
    const world = createWorld(CONTENT);
    const [shears, oil] = ['terrace.pruning_shears', 'calavero.oil_can'];
    const d = createDriver(world, { input, startMode: 'play' });
    d.state.inventory.push(shears, oil);
    const { description, pairButtons } = UI_LAYOUT.inventory;
    const shown = () => {
      const s = createSurface(VIEW_W, VIEW_H);
      render(s.ctx, d.state, world, createViewState());
      const { data } = s.canvas;
      const name = world.items[d.state.inventory[d.state.ui.invCursor]].name;
      const badge = isWritten(data, '[Equipped]', description.x + measureText(name) + 8, description.y, '#8fdc7a');
      const label = ['Equip', 'Unequip', 'Put away'].filter((text) => {
        const { x, y, w, h } = pairButtons.equip;
        return [UI.text, UI.cursor].some((color) => isWritten(data, text, x + ((w - measureText(text)) >> 1), y + ((h - 7) >> 1), color));
      });
      return [label.join(), badge];
    };
    const open = () => (input === 'keyboard' ? d.press('inventory') : d.clickRect(UI_LAYOUT.hud.bag));
    d.equip(shears);
    assert.equal(d.state.mode, 'play', 'equipping goes back to the world');
    open();
    assert.deepEqual(shown(), ['Unequip', true]);

    // Another item under the cursor is not the one in hand.
    if (input === 'keyboard') d.tap(1, 0);
    else d.clickRect(inventorySlotRect(1));
    assert.deepEqual(shown(), ['Equip', false]);
    if (input === 'keyboard') d.tap(-1, 0);
    else { d.clickRect(UI_LAYOUT.hud.bag); open(); }
    assert.deepEqual(shown(), ['Unequip', true]);

    if (input === 'keyboard') { d.tap(0, 1); d.press('interact'); }
    else d.clickRect(pairButtons.equip);
    assert.deepEqual([d.state.equippedItem, d.state.mode], [null, 'inventory'], 'the satchel stays open');
    assert.deepEqual(shown(), ['Equip', false], 'at once');
    if (input === 'keyboard') d.press('interact');
    else d.clickRect(pairButtons.equip);
    assert.deepEqual([d.state.equippedItem, d.state.mode], [shears, 'play']);
  });
}

test('the badge fits beside the name of every item', () => {
  const { items } = createWorld(CONTENT);
  for (const { name } of Object.values(items)) {
    assert.ok(measureText(name) + 8 + measureText('[Equipped]') <= UI_LAYOUT.inventory.description.w, name);
  }
});
