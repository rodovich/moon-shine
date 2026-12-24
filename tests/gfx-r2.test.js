// Art direction, round two: symptoms that stop, a relay hall that reacts, the same boats, the same bottle (issues 38, 40, 41, 42).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { ACT2, ACT3 } from '../tools/render-art-r2.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES } from '../src/gfx/palette.js';
import { SHORE_FRAMES, bakeRoom } from '../src/gfx/tiles.js';
import { SPRITES, SYMPTOMS, getSpriteAtlas } from '../src/gfx/sprites.js';
import { configureRenderer, createViewState, drawOverlay, propsFor, render } from '../src/gfx/renderer.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { CONTENT } from '../src/data/index.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

// A browser blurs what the software canvas would round, so every coordinate must be whole.
let calls = 0;
for (const name of ['fillRect', 'drawImage', 'translate']) {
  const draw = PixelContext.prototype[name];
  PixelContext.prototype[name] = function checked(...args) {
    calls++;
    for (const n of args) if (typeof n === 'number' && !Number.isInteger(n)) throw new Error(`${name} got ${n}`);
    return draw.apply(this, args);
  };
}

const BUDGET = 1500;
const PULSE = 840;
const PHASES = ['normal', 'changed', 'saved'];
const CITY = 'calavero.city';
const U01 = 'selenostat.u01';
const U02 = 'selenostat.u02';
const CORKED = 'calavero.clapper_given';
const REAL = worldModule.createWorld(CONTENT);
const on = (...names) => Object.fromEntries(names.map((n) => [n, true]));

function stateIn(room, { phase = 'normal', flags = {}, x = 200, y = 200, ...patch } = {}) {
  const state = createState(REAL, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase: phase, tick: 1300, ...patch });
  Object.assign(state.flags, flags);
  Object.assign(state.cheryl, { x, y });
  return state;
}
const roomIn = (room, phase) => worldModule.getRoom(REAL, room, phase);
const props = (room, slug, options = {}) => propsFor(roomIn(room, options.phase).entities.find((e) => e.id === `${room}.${slug}`), stateIn(room, options));
/** Each different frame that a prop shows in two whole pulses. */
const framesOver = (slug, options, from = 0, to = PULSE * 2) => {
  const seen = new Set();
  for (let tick = from; tick < to; tick++) seen.add(props(CITY, slug, { ...options, tick })[0].frame);
  return [...seen].sort((a, b) => a - b);
};

function frame(room, options) {
  const state = stateIn(room, options);
  const view = createViewState();
  const s = createSurface(VIEW_W, VIEW_H);
  render(s.ctx, state, REAL, view); // bakes, and lights that are painted once
  const before = JSON.stringify(state);
  calls = 0;
  render(s.ctx, state, REAL, view);
  assert.ok(calls < BUDGET, `${room} ${options.phase}: ${calls} calls`);
  assert.equal(JSON.stringify(state), before, 'rendering must not change the state');
  const { data } = s.canvas;
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) assert.fail(`${room} has a hole`);
  return data;
}
const differing = (a, b, [x0, y0, w, h] = [0, 0, VIEW_W, VIEW_H]) => {
  let n = 0;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * VIEW_W + x) * 4;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
    }
  }
  return n;
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function cellOf(name, f = 0, P = PALETTES.surface) {
  const atlas = getSpriteAtlas(P);
  const { x, y } = atlas.cells[name][f];
  const { w, h } = SPRITES[name];
  return { w, h, data: atlas.canvas.getContext('2d').getImageData(x, y, w, h).data };
}
const count = ({ data }, hex) => {
  const [r, g, b] = rgb(hex);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] === r && data[i + 1] === g && data[i + 2] === b && data[i + 3] === 255) n++;
  return n;
};
const artOf = (name, f, P) => Buffer.from(cellOf(name, f, P).data).toString('base64');

// --- 38 --------------------------------------------------------------------------------
test('38: the fourteen-second pulse runs by day only, and nothing in the saved town keeps time with it', () => {
  const { cistern, puddle, stools } = SYMPTOMS;
  assert.deepEqual(framesOver('market_puddle', {}), [0, 1, 2, 3]);
  assert.deepEqual(framesOver('market_puddle', { phase: 'changed' }), [puddle.changed]);
  assert.deepEqual(framesOver('market_puddle', { phase: 'saved' }), [puddle.saved, puddle.saved + 1]);
  assert.ok(framesOver('whispering_cistern', {}).includes(cistern.burp));
  assert.deepEqual(framesOver('whispering_cistern', { phase: 'changed' }), [cistern.changed]);
  assert.deepEqual(framesOver('whispering_cistern', { phase: 'saved' }), [cistern.saved, cistern.saved + 1]);
  assert.deepEqual(framesOver('bar_stools', {}), [stools.rest, stools.jitter, stools.jitter + 1]);
  // During the start of a pulse and well clear of one, the saved night shows the same frames.
  for (const slug of ['market_puddle', 'whispering_cistern', 'bar_stools', 'rain_culvert', 'wax_kiosk']) {
    const night = { phase: 'saved' };
    assert.deepEqual(framesOver(slug, night, PULSE, PULSE + 140), framesOver(slug, night, PULSE + 300, PULSE + 440), slug);
  }
});

test('38: the stools stop for good, on pale cork, once the pads are handed over or the town is saved', () => {
  const { rest, corked } = SYMPTOMS.stools;
  for (const phase of PHASES) assert.deepEqual(framesOver('bar_stools', { phase, flags: on(CORKED) }), [corked], phase);
  assert.deepEqual(framesOver('bar_stools', { phase: 'saved' }), [corked]);
  assert.ok(count(cellOf('bar_stools', corked), '#ffe6b4') >= 40, 'twelve feet of cork');
  assert.equal(count(cellOf('bar_stools', rest), '#ffe6b4'), 0);
  const [, scrapes] = props(CITY, 'bar_stools');
  assert.deepEqual([scrapes.name, scrapes.floor], ['stool_scrapes', true]);
  assert.ok(scrapes.y - SPRITES.stool_scrapes.ay + SPRITES.stool_scrapes.h > 856 + 24, 'the marks lead on toward the sea');
});

test('38: the clocks stick at 3:14, swing wide together in the Change, and agree on another hour once saved', () => {
  const { unison, reach, night } = SYMPTOMS.clocks;
  assert.ok(framesOver('clock_wall', {}).every((f) => f < unison));
  assert.deepEqual(framesOver('clock_wall', { phase: 'changed' }), Array.from({ length: reach * 2 + 1 }, (_, i) => unison + i));
  assert.deepEqual(framesOver('clock_wall', { phase: 'saved' }), [night, night + 1, night + 2]);
  assert.deepEqual(PHASES.map((phase) => props(CITY, 'clock_wall', { phase })[1].frame), [0, 0, 1], 'the shadow on the paving tells the same time');
  // Ink on the white of the great dial, by quarter: right of the pin by day, above it at night.
  const ink = (f, [x0, y0, x1, y1]) => {
    const { w, data } = cellOf('clock_wall', f);
    const want = rgb(PALETTES.surface.ink).join();
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if ([...data.slice((y * w + x) * 4, (y * w + x) * 4 + 3)].join() === want) n++;
    return n;
  };
  const [above, right] = [[14, 12, 30, 19], [27, 19, 32, 25]];
  for (const f of [0, unison]) assert.ok(ink(f, above) === 0 && ink(f, right) >= 6, `frame ${f} reads 3:14`);
  assert.ok(ink(night, above) >= 8 && ink(night, right) === 0, '10:05');
});

test('38: the bread swells only in the Change, and the oven is out, cold, then properly lit', () => {
  const { bread, oven } = SYMPTOMS;
  assert.deepEqual(PHASES.map((phase) => props(CITY, 'bakery_display', { phase })[0].frame), [bread.day, bread.puffed, bread.day]);
  assert.equal(props(CITY, 'bakery_display', { phase: 'saved' })[1].name, 'loaf_pennant');
  const width = (f) => {
    const { w, h, data } = cellOf('bakery_display', f, PALETTES.changed);
    return Array.from({ length: w }, (_, x) => x).filter((x) => Array.from({ length: h }, (_, y) => data[(y * w + x) * 4 + 3]).some(Boolean)).length;
  };
  assert.ok(width(bread.puffed) >= width(bread.day) * 1.8, 'over both ends of the table');
  assert.deepEqual(framesOver('bakery_oven', {}), [0, 1, 2]);
  assert.deepEqual(framesOver('bakery_oven', { phase: 'changed' }), [oven.cold]);
  assert.deepEqual(framesOver('bakery_oven', { phase: 'saved' }), [oven.lit, oven.lit + 1]);
  for (let f = 0; f < SPRITES.bakery_oven.frames; f++) assert.equal(count(cellOf('bakery_oven', f, PALETTES.saved), '#ffd35a') > 0, f >= oven.lit, `frame ${f}`);
});

// --- 40 --------------------------------------------------------------------------------
test('40: the status board lights one lamp for each interlock, then one symbol for each lock', () => {
  const board = (options) => props(U01, 'status_board', { tick: 48, ...options })[0];
  const seen = new Set();
  for (const [phase, name, flags] of [['normal', 'status_board', ACT2], ['changed', 'status_board_lockdown', ACT3]]) {
    for (let set = 0; set < 8; set++) {
      const drawn = board({ phase, flags: on(...flags.filter((_, i) => (set >> i) & 1)) });
      assert.equal(drawn.name, name);
      // What is left of Cheryl at the reach point [24, 184]: the board's first 18 columns.
      const { w, h, data } = cellOf(drawn.name, drawn.frame, PALETTES.underground);
      const left = Array.from({ length: h }, (_, y) => Buffer.from(data.slice(y * w * 4, (y * w + 18) * 4)).toString('base64')).join();
      assert.ok(!seen.has(left), `${phase} ${set} can be told from the rest past her shoulder`);
      seen.add(left);
    }
  }
  assert.equal(board({ phase: 'changed', flags: on(...ACT2) }).frame, 0, 'the Act 2 interlocks light nothing on the lockdown board');
});

test('40: the relay hall and the gallery wake with the Change and calm with every lock, clear of Hatch #0', () => {
  for (const [room, x, y] of [[U01, 184, 72], [U01, 24, 184], [U02, 232, 168]]) {
    const flags = on('selenostat.bottle_seen', ...ACT2);
    const states = [
      frame(room, { x, y, flags }), frame(room, { x, y, flags, phase: 'changed' }),
      ...[1, 2, 3].map((n) => frame(room, { x, y, phase: 'changed', flags: { ...flags, ...on(...ACT3.slice(0, n)) } })),
    ];
    states.forEach((a, i) => states.slice(i + 1).forEach((b, j) => {
      assert.ok(differing(a, b) > 250, `${room} at ${x},${y}: state ${i} against ${i + j + 1}`);
    }));
    // Each lock is seen on the rails from here, and not only on the status board at the west wall.
    states.slice(2).forEach((after, i) => assert.ok(differing(states[i + 1], after, [80, 0, 260, 120]) > 100, `${room} at ${x},${y}: beacon ${i}`));
    // The hatch in its surround, from [144, 22] to [224, 70].
    if (room === U01 && y === 72) for (const after of states.slice(1)) assert.equal(differing(states[0], after, [144, 22, 80, 48]), 0, 'nothing touches the bottle');
  }
});

// --- 41 --------------------------------------------------------------------------------
test('41: the same three skiffs float by day and on the saved night, close to where they settle', () => {
  const fleet = [['skiff_mid', 'skiff_bella_fortuna', 'bella'], ['skiff_pier', 'skiff_pier_aground', 'teal'], ['skiff_east', 'skiff_east_aground', 'ochre']];
  for (const [afloat, aground, paint] of fleet) {
    const [settled] = props(CITY, aground, { phase: 'changed' });
    assert.equal(settled.name, `skiff_aground_${paint}`);
    for (const phase of ['normal', 'saved']) {
      const drawn = props(CITY, afloat, { phase });
      assert.equal(drawn[0].name, `skiff_afloat_${paint}`);
      assert.ok(Math.abs(drawn[0].x - settled.x) <= 16 && Math.abs(drawn[0].y - settled.y) <= 40, `${paint} is moored near by`);
      assert.deepEqual(drawn.slice(1).map((p) => p.name), paint === 'bella' && phase === 'saved' ? ['bella_kelp'] : [], `${paint} ${phase}`);
      for (const p of drawn) assert.deepEqual([p.x, p.y], [drawn[0].x, drawn[0].y]);
    }
  }
  // Her paint shows above the water, and in the mud, in every palette.
  for (const [paint, hexes] of Object.entries({ bella: ['#d94130', '#fdf4dc'], teal: ['#4ea8a8', '#f5c76b'], ochre: ['#e0a040', '#286f82'] })) {
    for (const hex of hexes) for (const P of [PALETTES.surface, PALETTES.saved]) assert.ok(count(cellOf(`skiff_afloat_${paint}`, 0, P), hex) >= 15, `${paint} afloat ${hex}`);
    for (const hex of hexes) assert.ok(count(cellOf(`skiff_aground_${paint}`, 0, PALETTES.changed), hex) >= 15, `${paint} aground ${hex}`);
  }
});

test('41: the edge of the drained bay is a ragged shore, and only a picture of one', () => {
  const room = roomIn(CITY, 'changed');
  const { shore } = bakeRoom(room, PALETTES.changed);
  assert.equal(shore.frames.length, SHORE_FRAMES);
  const { data } = shore.frames[1];
  const w = shore.frames[1].width;
  const foam = rgb('#fff3e0').join();
  /** Where foam crosses a row, in room pixels. */
  const foamAt = (y, x0, x1) => {
    for (let x = x0; x < x1; x++) { const i = ((y - shore.y) * w + x - shore.x) * 4; if (data[i + 3] && [...data.slice(i, i + 3)].join() === foam) return x; }
    return null;
  };
  for (const [name, x0, x1] of [['west', 520, 700], ['east', 1290, 1480]]) {
    const line = Array.from({ length: 90 }, (_, i) => foamAt(966 + i, x0, x1)).filter((x) => x !== null);
    assert.ok(line.length > 50, `${name}: foam on ${line.length} rows of 90`);
    assert.ok(new Set(line).size >= 15, `${name}: the line wanders`);
    const jumps = line.slice(1).filter((x, i) => Math.abs(x - line[i]) >= 12).length;
    assert.ok(jumps <= 4, `${name}: ${jumps} tile-sized steps`);
  }
  for (const [phase, P] of [['normal', PALETTES.surface], ['saved', PALETTES.saved]]) assert.equal(bakeRoom(roomIn(CITY, phase), P).shore, null, phase);
  for (const [x, y] of [[600, 912], [640, 1040], [1330, 1010], [1136, 1040]]) for (const phase of PHASES) frame(CITY, { phase, x, y });
});

// --- 42 --------------------------------------------------------------------------------
function overlay(name, tick) {
  const s = createSurface(VIEW_W, VIEW_H);
  drawOverlay(s.ctx, name, tick);
  return s.canvas.data;
}

test('42: the finale holds up the bottle of the opening: one outline, one label', () => {
  const [opening, finale] = [overlay('bottle_reveal', 40), overlay('moonshine_payoff', 60)];
  // The finale is lit from in front, so a colour may be a little brighter there.
  const near = (i, j) => [0, 1, 2].every((c) => Math.abs(opening[i + c] - finale[j + c]) < 64);
  // The middle of the cap's top row, in each: art and frame offsets from paintBottleScene and paintPayoff.
  const [a, b] = [[192, 22 + 21], [40 + 172, 7 + 2]];
  const same = ([x0, y0, w, h]) => {
    let n = 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (near(((a[1] + y) * VIEW_W + a[0] + x) * 4, ((b[1] + y) * VIEW_W + b[0] + x) * 4)) n++;
    return n / (w * h);
  };
  assert.ok(same([-29, 70, 58, 9]) > 0.8, 'MOONSHINE');
  assert.ok(same([-29, 85, 14, 16]) > 0.8, 'the quince');
  assert.ok(same([14, 82, 14, 18]) > 0.8, 'the rosemary');
  assert.ok(same([-12, 86, 24, 14]) > 0.8, "'74");
});

test('42: the far-off bottles keep an orange quince and a green sprig on a cream label', () => {
  const hatch = cellOf('hatch_zero', 0, PALETTES.underground);
  assert.ok(count(hatch, '#f0962a') >= 4 && count(hatch, '#3f8a38') >= 4 && count(hatch, '#fdf4dc') >= 30);
  const rising = cellOf('coldbox_hatch_rise', SPRITES.coldbox_hatch_rise.frames - 1, PALETTES.saved);
  assert.ok(count(rising, '#f0962a') >= 3 && count(rising, '#3f8a38') >= 3);
  const toast = { data: overlay('moonlit_toast', 60) };
  assert.ok(count(toast, '#f0962a') >= 6 && count(toast, '#3f8a38') >= 3);
});

test('42: the P.S. is dark ink on clean paper, clear of the bottle and of the dialog box', () => {
  const data = overlay('moonshine_payoff', 60);
  const luma = (x, y) => { const i = (y * VIEW_W + x) * 4; return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; };
  // The writing, with a margin of bare paper: left, top, right and bottom in screen pixels.
  const [x0, y0, x1, y1] = [57, 57, 166, 122];
  assert.ok(x1 < 212 - 35 && y1 < layout.UI_LAYOUT.dialog.name.y, 'short of the glass, and above the name plate');
  let [ink, paper] = [0, 0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (luma(x, y) < 110) ink++; else if (luma(x, y) > 215) paper++; }
  assert.ok(ink > 500, `${ink} pixels of ink`);
  assert.equal(ink + paper, (x1 - x0) * (y1 - y0), 'only ink and paper, with no shadow across the words');
  for (let y = y0; y < y1; y++) for (const x of [x0, x1 - 1]) assert.ok(luma(x, y) > 215, 'no word runs off the edge');
});

test('every new sprite frame is drawn, and drawn differently, in every palette', () => {
  for (const P of Object.values(PALETTES)) {
    for (const name of ['clock_wall', 'clock_shade', 'whispering_cistern', 'market_puddle', 'bakery_oven', 'bakery_display', 'bar_stools', 'status_board', 'status_board_lockdown']) {
      const art = Array.from({ length: SPRITES[name].frames }, (_, f) => artOf(name, f, P));
      // Nothing blinks on the lockdown board once all three are locked.
      assert.equal(new Set(art).size, art.length - (name === 'status_board_lockdown' ? 1 : 0), `${name} in ${P.name}`);
    }
  }
});
