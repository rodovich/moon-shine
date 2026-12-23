// Draws all Milestone 1 art on the strict software canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { ROOM, WORLD, makeState } from '../tools/m1-room.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES, RAMPS, paletteFor } from '../src/gfx/palette.js';
import { bakeRoom, getTileAtlas, tileKind } from '../src/gfx/tiles.js';
import { CHERYL_FRAMES, SPRITES, getSpriteAtlas, iconName } from '../src/gfx/sprites.js';
import { PORTRAITS, PORTRAIT_SIZE, getPortrait, portraitFor } from '../src/gfx/portraits.js';
import { FALLBACK_LAYOUT, titleMenu, wrapText } from '../src/gfx/ui.js';
import { createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { drawTitle } from '../src/gfx/title.js';
import { measureText } from '../src/gfx/font.js';
import { FACINGS } from '../src/engine/state.js';
import terrace from '../src/data/zones/terrace/rooms/r00.js';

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
const SOLVED = ['got_stopper', 'got_can', 'got_shears', 'got_key', 'pulley_freed', 'coldbox_padlock_open', 'basin_plugged', 'basin_filled', 'coldbox_unlatched'];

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
  assert.deepEqual(names('porch_table_note', { flags: flags('margo_note_read') }), ['porch_table_read']);
  assert.deepEqual(names('rubber_stopper', { flags: flags('got_stopper') }), ['cider_jug_open']);
  assert.deepEqual(names('trellis_vine'), ['laundry_wire', 'vine_snag']);
  assert.deepEqual(names('trellis_vine', { flags: flags('pulley_freed') }), ['laundry_wire', 'vine_cut']);
  assert.deepEqual(names('laundry_pulley'), ['pulley_post', 'hanging_key']);
  assert.deepEqual(names('laundry_pulley', { flags: flags('got_key') }), ['pulley_post', 'empty_hook']);
  assert.deepEqual(names('catch_basin'), ['basin_open']);
  assert.deepEqual(names('catch_basin', { flags: flags('basin_plugged') }), ['basin_plugged']);
  assert.deepEqual(names('catch_basin', { flags: flags('basin_plugged', 'basin_filled') }), ['basin_filled']);
  assert.deepEqual(names('catch_basin', playing('catch_basin', 'water_spill')), ['basin_spill']);
  assert.deepEqual(names('catch_basin', playing('catch_basin', 'water_uphill')), ['basin_uphill']);
  assert.deepEqual(names('garden_coldbox'), ['coldbox_locked']);
  assert.deepEqual(names('garden_coldbox', { flags: flags('coldbox_padlock_open') }), ['coldbox_latched']);
  assert.deepEqual(names('garden_coldbox', { flags: flags('coldbox_padlock_open', 'coldbox_unlatched') }), ['coldbox_unlatched']);
  assert.deepEqual(names('garden_coldbox', playing('garden_coldbox', 'lid_lift')), ['coldbox_open']);
  assert.deepEqual(names('garden_coldbox', { flags: flags('coldbox_shutter_closed') }), ['coldbox_shutter']);
  assert.deepEqual(names('terrace_gate'), ['gate_chained']);
  const openGate = terrace.entities.find((e) => e.id === id('open_gate'));
  assert.deepEqual(propsFor(openGate, makeState()).map((p) => p.name), ['gate_open']);
});

test('the key slides along the wire from the towels to the post', () => {
  const pulley = ROOM.entities.find((e) => e.id === id('laundry_pulley'));
  const keyAt = (age) => propsFor(pulley, makeState({
    tick: 500 + age, npcStates: { [pulley.id]: { anim: 'key_slide', animTick: 500 } },
  })).find((p) => p.name === 'hanging_key').x;
  assert.ok(keyAt(0) < keyAt(12) && keyAt(12) < keyAt(24));
  assert.equal(keyAt(24), keyAt(60));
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
  for (const [overlay, length] of [['bottle_reveal', 120], ['shaft_view', 190], ['m1_end_card', 100]]) {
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
    entities: Array.from({ length: 400 }, (_, i) => ({ id: `test.pot${i}`, sprite: 'cider_jug', x: 16 + (i % 40) * 39, y: 30 + Math.floor(i / 40) * 120 })),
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
  assert.equal(iconName({}, 'terrace.coldbox_key'), 'icon_coldbox_key');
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
