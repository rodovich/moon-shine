// Act 3 art: tiles, machinery, the saved town and the four finale overlays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { CITY_STAND_INS, STAND_INS, act3World } from '../tools/render-m4-art.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES, paletteFor } from '../src/gfx/palette.js';
import { bakeRoom, getTileAtlas, tileKind } from '../src/gfx/tiles.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { CREDITS, configureRenderer, createViewState, drawOverlay, propsFor, render } from '../src/gfx/renderer.js';
import { bannerTitle, visitedUndergroundRooms } from '../src/gfx/ui.js';
import { measureText } from '../src/gfx/font.js';
import { createState, deserialize } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { CONTENT } from '../src/data/index.js';
import { createDriver } from './helpers/driver.js';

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

const WORLD = act3World();
const REAL = worldModule.createWorld(CONTENT);
const on = (...names) => Object.fromEntries(names.map((n) => [n, true]));
const BUDGET = 1500;

function stateIn(room, { phase = 'changed', flags = {}, controls = {}, x = 200, y = 200, ...patch } = {}) {
  const state = createState(REAL, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase: phase, tick: 300, ...patch });
  Object.assign(state.flags, flags);
  Object.assign(state.controls, controls);
  Object.assign(state.cheryl, { x, y });
  return state;
}

function frame(room, options, view = createViewState()) {
  const s = createSurface(VIEW_W, VIEW_H);
  const state = stateIn(room, options);
  const before = JSON.stringify(state);
  render(s.ctx, state, WORLD, view);
  assert.equal(JSON.stringify(state), before, 'rendering must not change the state');
  assertOpaque(s.canvas.data, room);
  return s.canvas.data;
}

function assertOpaque(data, what) {
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) assert.fail(`${what} has a hole`);
}

function differing(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  return n;
}

const cell = (name, f = 0, P = PALETTES.changed) => {
  const atlas = getSpriteAtlas(P);
  const { x, y } = atlas.cells[name][f];
  const { w, h } = SPRITES[name];
  return Buffer.from(atlas.canvas.getContext('2d').getImageData(x, y, w, h).data).toString('base64');
};

const standIn = (roomId, slug) => {
  const entity = STAND_INS.find((r) => r.id === roomId).entities.find((e) => e.id === `${roomId}.${slug}`);
  assert.ok(entity, `${roomId}.${slug}`);
  return entity;
};
const props = (entity, options) => propsFor(entity, stateIn('selenostat.u03', options));
const names = (entity, options) => props(entity, options).map((p) => p.name);
const U02 = (which) => ({ id: `selenostat.u02.baffle_${which}`, sprite: `baffle_${which}`, x: 0, y: 72 });
const U03 = (slug, sprite = slug) => ({ id: `selenostat.u03.${slug}`, sprite, x: 272, y: 200 });

test('the four Act 3 tiles have kinds and art of their own in every palette', () => {
  const tiles = ['kelp_silt', 'cavern_wall', 'arch_stone', 'core_compass'];
  for (const name of tiles) assert.equal(tileKind(name), name);
  for (const P of Object.values(PALETTES)) {
    const room = (fill) => ({
      id: `test.${fill}.${P.name}`, tileset: 'selenostat', legend: { x: fill },
      ground: Array.from({ length: 6 }, () => 'xxxxxx'), entities: [], doors: [],
    });
    const seen = new Set(tiles.concat('basalt_floor').map((name) => {
      const baked = bakeRoom(room(name), P);
      return Buffer.from(baked.ground.getContext('2d').getImageData(16, 16, 64, 64).data).toString('base64');
    }));
    assert.equal(seen.size, 5, P.name);
    assert.ok(getTileAtlas(P));
  }
});

test('every Act 3 sprite and icon in the contract exists and is unlike the others', () => {
  const contract = [
    'azimuth_mirror', 'speaking_tube', 'belfry_oculus', 'optical_shaft_well', 'belfry_bell', 'zenith_mirror', 'dropped_spanner', 'sluice_pin_pickup', 'lens_lift',
    'iris_door_open', 'intake_turbine', 'intake_gear', 'siphon_log', 'kelp_drift', 'pressure_pillar', 'pressure_valve', 'reset_chain', 'arch_gauge_board',
    'vane_log_4', 'arch_fig_roots', 'arch_fractures', 'foucault_pendulum', 'lunar_ephemeris', 'vernier_console', 'phaselock_lever', 'epilogue_lift',
  ];
  const icons = ['cracked_prism', 'repaired_prism', 'botanical_sextant', 'tuning_spanner', 'sluice_pin'].map((n) => `icon_${n}`);
  for (const name of [...contract, ...icons]) assert.ok(SPRITES[name], name);
  for (const name of icons) assert.deepEqual([SPRITES[name].w, SPRITES[name].h], [16, 16], name);
  assert.equal(new Set([...contract, ...icons].map((n) => cell(n))).size, contract.length + icons.length);
});

test('nothing in the Act 3 rooms draws a crate or a missing sprite', () => {
  for (const room of STAND_INS) {
    for (const entity of [...room.entities, ...CITY_STAND_INS]) {
      for (const { name } of propsFor(entity, stateIn(room.id))) {
        assert.ok(SPRITES[name], `${entity.id} wants ${name}`);
        assert.notEqual(name, 'crate', entity.id);
      }
    }
  }
});

test('the belfry mirror has four angles, then carries the beam', () => {
  const mirror = standIn('calavero.belfry', 'azimuth_mirror');
  const frames = ['1', '2', '3', '4'].map((stop) => props(mirror, { controls: { 'calavero.belfry_mirror': stop } })[0].frame);
  assert.deepEqual(frames, [0, 1, 2, 3]);
  assert.equal(new Set(frames.map((f) => cell('azimuth_mirror', f))).size, 4);
  assert.deepEqual(names(mirror, { flags: on('calavero.beam_b_locked') }), ['azimuth_mirror_lit']);
  const lit = frame('calavero.belfry', { flags: on('calavero.beam_b_locked') });
  assert.ok(differing(frame('calavero.belfry', {}), lit) > 1500, 'the beam crosses the room');
});

test('the zenith mirror tilts to its three stops, then stands in a beam', () => {
  const [mirror] = CITY_STAND_INS;
  const stops = ['28 DEG SW', '34 DEG SW', '40 DEG SW'].map((stop) => props(mirror, { controls: { 'calavero.conservatory_mirror': stop } })[0].frame);
  assert.deepEqual(stops, [0, 1, 2]);
  assert.equal(new Set(stops.map((f) => cell('zenith_mirror', f))).size, 3);
  assert.deepEqual(names(mirror, { flags: on('calavero.beam_c_locked') }), ['zenith_mirror_lit']);
  const at = { x: 264, y: 232 };
  assert.ok(differing(frame('calavero.city', at), frame('calavero.city', { ...at, flags: on('calavero.beam_c_locked') })) > 1000);
});

test('the surface chord can be read with the sound off: LOW III and the step to HIGH at the culvert, the sum at the cistern', () => {
  for (const [slug, signs, order] of [['rain_culvert', ['LOW III', 'HIGH = LOW + 1'], /0202/], ['whispering_cistern', ['SUM = VIII'], /^1$/]]) {
    const entity = { id: `calavero.city.${slug}`, sprite: slug, x: 300, y: 300 };
    for (const phase of ['normal', 'saved']) assert.ok(!names(entity, { phase }).some((n) => n.startsWith('chord')), `${slug} ${phase}`);
    const lit = [];
    for (let tick = 0; tick < 400; tick++) {
      const all = props(entity, { tick });
      const tags = all.filter((p) => p.sign);
      assert.deepEqual(tags.map((p) => p.sign), signs, 'its own signs, and no others, are always up');
      const now = tags.find((p) => p.lit)?.frame;
      if (now !== undefined && now !== lit.at(-1)) lit.push(now);
      if (now === undefined) assert.ok(!all.some((p) => p.name === 'chord_ring'), 'no ring without its sign');
    }
    assert.match(lit.join(''), order, `${slug} plays in order`);
  }
});

test('each baffle slides over the notch its control names, and calms when the chord locks', () => {
  for (const [which, left] of [['low', 40], ['mid', 168], ['high', 296]]) {
    ['I', 'II', 'III', 'IV'].forEach((notch, i) => {
      const all = props(U02(which), { controls: { [`selenostat.baffle_${which}`]: notch } });
      for (const p of all) assert.equal(p.x, left + 32 * i, `${which} ${notch}`);
      assert.equal(all.find((p) => p.name === 'baffle_notch').frame, i);
    });
    const calm = names(U02(which), { flags: on('selenostat.act3_acoustic_locked') });
    assert.ok(calm.includes(`baffle_${which}_calm`));
    assert.ok(!calm.includes(`baffle_${which}`));
    assert.notEqual(cell(`baffle_${which}_calm`), cell(`baffle_${which}`));
  }
  assert.equal(new Set([0, 1, 2, 3].map((f) => cell('baffle_notch', f))).size, 4);
});

test('a baffle glides to a new notch and arrives; a fresh view shows it already there', () => {
  const view = createViewState();
  const at = (tick, notch, v = view) => frame('selenostat.u02', { tick, x: 232, y: 184, controls: { 'selenostat.baffle_mid': notch } }, v);
  at(300, 'I');
  const moving = at(303, 'IV');
  assert.ok(differing(moving, at(303, 'IV', createViewState())) > 100, 'still on its way');
  for (let t = 304; t < 420; t++) at(t, 'IV');
  const settled = createViewState();
  at(300, 'IV', settled);
  assert.equal(differing(at(420, 'IV'), at(420, 'IV', settled)), 0);
});

test('the comparator counts the beams home, and the iris opens', () => {
  const lamps = (options) => {
    const all = names(U03('phase_comparator'), options);
    return [all.filter((n) => n === 'comparator_lamp_green').length, all.length];
  };
  const locked = on('calavero.beam_a_locked', 'calavero.beam_b_locked', 'calavero.beam_c_locked');
  const both = { 'selenostat.mirror_a': 'lunar', 'selenostat.mirror_b': 'right', 'selenostat.mirror_c': 'left' };
  assert.equal(lamps({})[0], 0);
  assert.equal(lamps({ flags: locked, controls: { ...both, 'selenostat.mirror_b': 'left' } })[0], 2);
  assert.equal(lamps({ flags: locked, controls: both })[0], 3);
  assert.deepEqual(names(U03('iris_door'), {}), ['iris_door_locked']);
  assert.deepEqual(names(U03('iris_door'), { flags: on('selenostat.core_iris_open') }), ['iris_door_open']);
});

test('the intake turns only when freed, and its gear shows the oil and the pin', () => {
  const turbine = standIn('selenostat.u05', 'turbine_paddles');
  const spin = (flags) => new Set(Array.from({ length: 60 }, (_, tick) => { const [p] = props(turbine, { tick, flags }); return `${p.name}${p.frame ?? 0}`; })).size;
  assert.equal(spin({}), 1);
  assert.equal(spin(on('selenostat.sluice_gear_freed')), 6);
  const gear = standIn('selenostat.u05', 'intake_gear');
  const looks = [[], ['sluice_gear_oiled'], ['sluice_pin_fitted'], ['sluice_gear_oiled', 'sluice_pin_fitted'], ['sluice_gear_oiled', 'sluice_pin_fitted', 'sluice_gear_freed']]
    .map((f) => names(gear, { flags: on(...f.map((n) => `selenostat.${n}`)) })[0]);
  assert.equal(new Set(looks.map((n) => cell(n))).size, 5, looks.join());
});

test('pressure pillars read 70/10/40 to begin with and follow their controls', () => {
  const read = (which, options) => {
    const all = props(standIn('selenostat.u06', `pillar_${which}`), options);
    const digits = all.filter((p) => p.name.startsWith('pillar_digit'));
    return { value: digits.map((p) => p.frame).join(''), good: digits.every((p) => p.name.endsWith('_true')), bar: all.find((p) => p.name.startsWith('pillar_bar')).frame };
  };
  assert.deepEqual(['a', 'b', 'c'].map((w) => read(w, {}).value), ['70', '10', '40']);
  let last = -1;
  for (let bar = 0; bar <= 120; bar += 10) {
    const got = read('b', { controls: { 'selenostat.pillar_b': bar } });
    assert.equal(got.value, String(bar));
    assert.equal(got.good, bar === 40);
    assert.ok(got.bar > last, `the column rises at ${bar}`);
    last = got.bar;
  }
  const board = (controls) => props(standIn('selenostat.u06', 'arch_gauge_board'), { controls }).filter((p) => p.name === 'board_bar').map((p) => p.frame);
  assert.deepEqual(board({}), [7, 1, 4]);
  assert.deepEqual(board({ 'selenostat.pillar_a': 40, 'selenostat.pillar_b': 40 }), [4, 4, 4]);
  const done = { flags: on('selenostat.act3_hydraulic_locked') };
  assert.deepEqual(names(standIn('selenostat.u06', 'arch_fractures'), done), ['arch_fractures_calm']);
  assert.ok(names(standIn('selenostat.u06', 'valve_l'), done).includes('pressure_valve_latched'));
});

test('the core pendulum swings, and aligning the vernier puts a crosshair on it', () => {
  const pendulum = standIn('selenostat.u07', 'foucault_pendulum');
  const bob = (tick) => { const p = props(pendulum, { tick }).find((q) => q.name === 'foucault_pendulum'); return `${p.x},${p.y}`; };
  assert.ok(new Set([0, 20, 40, 60, 80].map(bob)).size > 3);
  const aligned = { flags: on('selenostat.vernier_aligned') };
  assert.ok(!names(pendulum, {}).includes('core_crosshair'));
  assert.ok(names(pendulum, aligned).includes('core_crosshair'));
  // No gap anywhere along the rod, at any angle.
  for (let tick = 0; tick < 480; tick += 7) {
    const rod = props(pendulum, { tick }).filter((p) => p.name === 'pendulum_rod');
    for (let i = 1; i < rod.length; i++) {
      assert.ok(Math.abs(rod[i].x - rod[i - 1].x) <= 2 && rod[i].y - rod[i - 1].y <= SPRITES.pendulum_rod.h, `tick ${tick}`);
    }
  }
});

test('the Act 3 rooms draw whole frames from every corner, in every state, within budget', () => {
  const flags = [{}, on('calavero.beam_a_locked', 'calavero.beam_b_locked', 'calavero.beam_c_locked', 'selenostat.act3_optical_locked', 'selenostat.act3_acoustic_locked',
    'selenostat.act3_hydraulic_locked', 'selenostat.sluice_gear_freed', 'selenostat.core_iris_open', 'selenostat.vernier_aligned', 'selenostat.act3_complete')];
  for (const { id, ground } of STAND_INS) {
    const [w, h] = [ground[0].length * 16, ground.length * 16];
    for (const f of flags) {
      for (const [x, y] of [[8, 8], [w - 8, 8], [w >> 1, h >> 1], [8, h - 8], [w - 8, h - 8]]) {
        frame(id, { x, y, flags: f });
        calls = 0;
        frame(id, { x, y, flags: f, tick: 301 });
        assert.ok(calls < BUDGET, `${id} at ${x},${y}: ${calls} calls`);
      }
    }
  }
});

test('the saved town is lit gold and silver with no copper mist, and the bay twinkles', () => {
  const lights = (data, test) => { let n = 0; for (let i = 0; i < data.length; i += 4) if (test(data[i], data[i + 1], data[i + 2])) n++; return n; };
  const golden = (r, g, b) => r > 220 && g > 150 && b < 150 && r - b > 90;
  const street = { x: 744, y: 584 };
  assert.ok(lights(frame('calavero.city', { ...street, phase: 'saved' }), golden) > 150, 'windows glow');
  const mean = (data) => { let [r, b] = [0, 0]; for (let i = 0; i < data.length; i += 4) { r += data[i]; b += data[i + 2]; } return r - b; };
  assert.ok(mean(frame('calavero.city', { ...street, phase: 'saved' })) < 0, 'saved is blue overall');
  assert.ok(mean(frame('calavero.city', { ...street, phase: 'changed' })) > 0, 'changed is copper overall');
  const bay = (tick) => frame('calavero.city', { x: 856, y: 936, phase: 'saved', tick });
  assert.ok(differing(bay(900), bay(920)) > 200, 'the moonlight moves');
  assert.notEqual(paletteFor('saved', 'city'), paletteFor('changed', 'city'));
  for (const [x, y] of [[744, 584], [856, 936], [264, 232], [680, 216]]) {
    frame('calavero.city', { x, y, phase: 'saved' });
    calls = 0;
    frame('calavero.city', { x, y, phase: 'saved', tick: 301 });
    assert.ok(calls < BUDGET, `${x},${y}: ${calls} calls`);
  }
});

const FINALE = ['phaselock_orbit', 'moonshine_payoff', 'moonlit_toast', 'credits_roll'];

function overlay(name, tick) {
  const s = createSurface(VIEW_W, VIEW_H);
  s.ctx.fillStyle = '#000000';
  s.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawOverlay(s.ctx, name, tick);
  assertOpaque(s.canvas.data, `${name} at ${tick}`);
  return s.canvas.data;
}

test('the finale overlays draw at every tick, within budget, and leave the canvas as they found it', () => {
  const s = createSurface(VIEW_W, VIEW_H);
  for (const name of FINALE) {
    drawOverlay(s.ctx, name, 0);
    for (let tick = 0; tick < 200; tick++) {
      // The moment the last plates are painted is a one-off; every other frame must be cheap.
      drawOverlay(s.ctx, name, tick);
      calls = 0;
      drawOverlay(s.ctx, name, tick);
      assert.ok(calls < BUDGET, `${name} at ${tick}: ${calls} calls`);
      assert.equal(s.ctx.globalAlpha, 1);
      assert.equal(s.ctx.globalCompositeOperation, 'source-over');
    }
  }
});

test('the finale overlays are four different, moving, repeatable pictures', () => {
  const stills = FINALE.map((name) => overlay(name, 100));
  for (const [i, name] of FINALE.entries()) {
    assert.equal(differing(stills[i], overlay(name, 100)), 0, `${name} is a function of its tick`);
    assert.ok(differing(stills[i], overlay(name, 127)) > 20, `${name} moves`);
    for (let j = 0; j < i; j++) assert.ok(differing(stills[i], stills[j]) > VIEW_W * VIEW_H * 0.6, `${name} and ${FINALE[j]}`);
  }
});

test('phase-lock goes from amber to silver-cyan', () => {
  const warmth = (data) => { let n = 0; for (let i = 0; i < data.length; i += 4) n += data[i] - data[i + 2]; return n / (data.length / 4); };
  assert.ok(warmth(overlay('phaselock_orbit', 30)) > warmth(overlay('phaselock_orbit', 120)) + 15);
});

test('the credits thank everyone in printable ASCII, scroll a whole pixel at a time, and loop', () => {
  const roll = CREDITS.map(([, s]) => s).join(' ');
  assert.match(roll, /^[\x20-\x7e]*$/);
  for (const who of ['MOONSHINE', 'A Coastal Mystery of Tides, Brass, and Quiet Competence', 'CHERYL Quiet Competence', 'Tommaso', 'Inspector Corrado Bellini', 'Signora Vera',
    'Aldo Ferretti', 'Nina', 'Dr. Helena Vane', 'Aunt Margo', 'The 12 Oblivious Citizens', 'The 1866 Meridian Tidal Commission', 'Umberto the Pigeon', 'Thank you for playing.']) {
    assert.ok(roll.includes(who), who);
  }
  const citizens = CREDITS.filter(([style]) => style === 'line').map(([, s]) => s);
  assert.equal(citizens.length, 12);
  assert.equal(new Set(citizens).size, 12);
  for (const tick of [400, 1000, 2000, 5000]) overlay('credits_roll', tick);
});

test('the credits stop at y = 178, a clear 10 px above the choices', () => {
  const pageAt = (tick) => {
    const s = createSurface(VIEW_W, VIEW_H);
    drawOverlay(s.ctx, 'credits_roll', tick, { showHint: false });
    return s.ctx.getImageData(76, 0, 232, VIEW_H).data;
  };
  const rowsOf = (data, from, to) => data.slice(from * 232 * 4, to * 232 * 4);
  const first = pageAt(0);
  let reached = 0;
  for (let tick = 0; tick < 1200; tick += 26) {
    const page = pageAt(tick);
    assert.equal(differing(rowsOf(page, 178, VIEW_H), rowsOf(first, 178, VIEW_H)), 0, `nothing below at ${tick}`);
    reached += differing(rowsOf(page, 166, 178), rowsOf(first, 166, 178));
  }
  assert.ok(reached > 500, 'and the names do come up from there');
  assert.equal(layout.UI_LAYOUT.creditsChoice.y, 188);
});

test('credits_roll stays unobstructed by dialog and hides its hint badge once choices open', () => {
  const pure = overlay('credits_roll', 180);
  const s = createSurface(VIEW_W, VIEW_H);
  const state = stateIn('terrace.r00', { phase: 'saved', mode: 'script' });
  state.screen.overlay = 'credits_roll';
  state.screen.overlayTick = 180;
  state.script = {
    dialog: { speaker: null, name: null, portrait: null, text: 'MOONSHINE', revealed: 9, total: 9, pages: [['MOONSHINE']], page: 0 },
    choice: null,
  };
  render(s.ctx, state, REAL, createViewState());
  assert.equal(differing(s.canvas.data, pure), 0, 'dialog box must not cover credits_roll');

  // Opening the Return/Stay choice menu removes the bottom hint badge cleanly.
  const withoutHint = createSurface(VIEW_W, VIEW_H);
  drawOverlay(withoutHint.ctx, 'credits_roll', 180, { showHint: false });
  assert.ok(differing(pure, withoutHint.canvas.data) > 500, 'showHint=false hides the continue badge');

  // The choices themselves go below the scrolling names, and their labels fit.
  const labels = ['(Return to Title)', '(Stay on the Terrace)'];
  state.script.choice = { options: labels.map((text, index) => ({ index, text, cancel: index === 1 })), cursor: 0 };
  const open = createSurface(VIEW_W, VIEW_H);
  render(open.ctx, state, REAL, createViewState());
  const rollEnd = 187 * VIEW_W * 4;
  assert.equal(differing(open.canvas.data.slice(0, rollEnd), withoutHint.canvas.data.slice(0, rollEnd)), 0, 'the roll is untouched');
  assert.ok(differing(open.canvas.data, withoutHint.canvas.data) > 3000, 'the choices are drawn');
  layout.choiceRects(state).forEach((r, i) => assert.ok(measureText(labels[i]) <= r.w - 24, labels[i]));
});

test('the satchel draws a Combine button only in a world with something to combine', () => {
  const draw = (world) => {
    const s = createSurface(VIEW_W, VIEW_H);
    const state = stateIn('terrace.r00', { phase: 'normal', mode: 'inventory', inventory: Object.keys(REAL.items).slice(0, 2) });
    render(s.ctx, state, world, createViewState());
    return s.canvas.data;
  };
  const row = (data) => data.slice(184 * VIEW_W * 4, 204 * VIEW_W * 4);
  const real = row(draw(REAL));
  const [a, b] = Object.keys(REAL.items);
  const mixing = row(draw({ ...REAL, combinations: [{ a, b, run: 'none' }] }));
  assert.equal(REAL.combinations.length, 0);
  assert.ok(differing(real, mixing) > 500);
  const { equip, close } = layout.UI_LAYOUT.inventory.pairButtons;
  assert.equal(equip.x + close.x + close.w, VIEW_W, 'the pair is centred');
});

const COLDBOX = 'terrace.r00.garden_coldbox';
const HOME = on('terrace.act0_complete', 'terrace.coldbox_shutter_closed', 'terrace.terrace_gate_open');
/** The finale at the cold-box, `age` ticks into hatch_rise, or before it when `age` is null. */
const hatchScene = (age, patch = {}) => ({
  phase: 'saved', mode: 'script', flags: HOME, x: 344, y: 200, camera: { x: 344, y: 216 }, tick: 300 + (age ?? 0),
  npcStates: age === null ? {} : { [COLDBOX]: { anim: 'hatch_rise', animTick: 300 } }, ...patch,
});

test('hatch_rise lifts the bottle out of the cold-box over its 48 ticks, within budget', () => {
  const [step] = REAL.scripts['terrace.epilogue.finale'].filter((s) => s.play === 'hatch_rise');
  assert.deepEqual([step.anim, step.ticks], [COLDBOX, 48]);
  const coldbox = worldModule.getRoom(REAL, 'terrace.r00', 'saved').entities.find((e) => e.id === COLDBOX);
  const look = (age, patch) => propsFor(coldbox, stateIn('terrace.r00', hatchScene(age, patch)));
  assert.deepEqual(look(null).map((p) => p.name), ['coldbox_shutter']);

  const view = createViewState();
  frame('terrace.r00', hatchScene(0), view);
  const seen = new Set();
  let last = -1;
  for (let age = 0; age < 48; age++) {
    const [prop] = look(age);
    assert.equal(prop.name, 'coldbox_hatch_rise');
    assert.ok(prop.frame === last || prop.frame === last + 1, `no frame is skipped at ${age}`);
    last = prop.frame;
    calls = 0;
    const lit = frame('terrace.r00', hatchScene(age), view);
    assert.ok(calls < BUDGET, `${age}: ${calls} calls`);
    seen.add(cell('coldbox_hatch_rise', prop.frame, PALETTES.saved));
    // The same tick with the box idle, so that only the hatch can differ.
    const idle = frame('terrace.r00', hatchScene(age, { npcStates: {} }));
    if (age >= 6) assert.ok(differing(lit, idle) > 60, `${age} differs from the shuttered box`);
    if (age === 47) assert.ok(differing(lit, idle) > 700, 'the bottle stands clear of the box');
  }
  assert.ok(seen.size >= 12, `${seen.size} distinct frames`);

  // The bottle waits on the tray while she reads, and goes with her when she leaves.
  assert.deepEqual([400, 408, 416, 424].map((age) => look(age)[0].name), Array(4).fill('coldbox_hatch_rise'));
  assert.equal(look(400, { x: 32, y: 120 })[0].name, 'coldbox_hatch_empty');
});

test('in the real finale the hatch opens, gives up its bottle and shuts, every time it is played', () => {
  const d = createDriver(REAL, { room: 'terrace.r00', spawn: 'from_r01', startMode: 'play' });
  d.state.cityPhase = 'saved';
  Object.assign(d.state.flags, HOME);
  const coldbox = worldModule.getRoom(REAL, 'terrace.r00', 'saved').entities.find((e) => e.id === COLDBOX);
  for (const time of ['first', 'again']) {
    const seen = ['coldbox_shutter'];
    const rise = new Set();
    d.interact(COLDBOX);
    for (let i = 0; !d.state.script?.choice && i < 4000; i++) {
      const [{ name, frame: f }] = propsFor(coldbox, d.state);
      if (name !== seen.at(-1)) seen.push(name);
      if (name === 'coldbox_hatch_rise') rise.add(f);
      const { wait } = d.state.script;
      if (wait.type === 'say' && wait.left === null) d.confirm();
      else d.tick();
    }
    assert.deepEqual(seen, ['coldbox_shutter', 'coldbox_hatch_rise', 'coldbox_hatch_empty'], time);
    for (let f = 0; f < 16; f++) assert.ok(rise.has(f), `${time}: frame ${f}`);
    d.choose('(Stay on the Terrace)');
    d.read();
    assert.deepEqual([d.state.mode, propsFor(coldbox, d.state)[0].name], ['play', 'coldbox_shutter']);
  }
});

test('no fig root hangs over a pressure pillar', () => {
  const room = worldModule.getRoom(REAL, 'selenostat.u06', 'changed');
  const roots = room.entities.find((e) => e.sprite === 'arch_fig_roots');
  const { w, h, ax, ay, frames } = SPRITES.arch_fig_roots;
  const atlas = getSpriteAtlas(PALETTES.changed);
  const pillars = room.entities.filter((e) => e.sprite === 'pressure_pillar');
  assert.equal(pillars.length, 3);
  for (let f = 0; f < frames; f++) {
    const at = atlas.cells.arch_fig_roots[f];
    const { data } = atlas.canvas.getContext('2d').getImageData(at.x, at.y, w, h);
    for (const { id, x, y } of pillars) {
      const s = SPRITES.pressure_pillar;
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const [wx, wy] = [roots.x - ax + px, roots.y - ay + py];
          const over = wx >= x - s.ax && wx < x - s.ax + s.w && wy >= y - s.ay && wy < y - s.ay + s.h;
          if (over && data[(py * w + px) * 4 + 3]) assert.fail(`frame ${f} covers ${id} at ${wx},${wy}`);
        }
      }
    }
  }
});

test('the pendulum never crosses the lunar readout, at any tick, before or after the lock', () => {
  const { entities } = worldModule.getRoom(REAL, 'selenostat.u07', 'changed');
  const [pendulum, table] = ['foucault_pendulum', 'lunar_ephemeris'].map((name) => entities.find((e) => e.sprite === name));
  const state = stateIn('selenostat.u07');
  const box = ({ name, x, y }) => { const s = SPRITES[name]; return [x - s.ax, y - s.ay, x - s.ax + s.w, y - s.ay + s.h]; };
  const [x0, y0, x1, y1] = box(propsFor(table, state).find((p) => p.name === 'ephemeris_readout'));
  for (const flags of [{}, on('selenostat.vernier_aligned'), on('selenostat.vernier_aligned', 'selenostat.act3_complete')]) {
    for (let tick = 0; tick < 1000; tick++) {
      for (const p of propsFor(pendulum, { ...state, tick, flags })) {
        const [a0, b0, a1, b1] = box(p);
        if (a0 < x1 && a1 > x0 && b0 < y1 && b1 > y0) assert.fail(`${p.name} covers the readout at ${tick}`);
      }
    }
  }
});

test('cats sit, walk and swish their tails, and the terriers are never still', () => {
  for (const cat of ['ginger', 'grey', 'white', 'black']) {
    for (const dir of ['down', 'up', 'left', 'right']) {
      const name = `cat_${cat}_${dir}`;
      assert.equal(new Set([0, 1, 2, 3].map((f) => cell(name, f, PALETTES.surface))).size, 4, name);
    }
  }
  const cat = (tick, moving) => propsFor({ id: 'terrace.r00.patio_cat', sprite: 'cat_ginger', x: 0, y: 0, facing: 'down', moving, moveTicks: tick }, stateIn('terrace.r00', { tick }))[0].frame;
  const ticks = Array.from({ length: 480 }, (_, t) => t);
  assert.deepEqual([...new Set(ticks.map((t) => cat(t, false)))].sort(), [0, 3]);
  assert.deepEqual([...new Set(ticks.map((t) => cat(t, true)))].sort(), [1, 2], 'it never sits down in mid-stride');
  assert.equal(new Set([0, 1, 2, 3].map((f) => cell('terriers', f, PALETTES.surface))).size, 4);
  assert.notEqual(cell('terriers_resting', 0, PALETTES.surface), cell('terriers_resting', 1, PALETTES.surface));
});

test('U02 tuning forks match their drawn sprite x at all 12 notch positions', () => {
  const room = worldModule.getRoom(REAL, 'selenostat.u02', 'changed');
  for (const slug of ['low', 'mid', 'high']) {
    for (const notch of ['I', 'II', 'III', 'IV']) {
      const state = stateIn('selenostat.u02', {
        phase: 'changed',
        controls: { [`selenostat.baffle_${slug}`]: notch },
      });
      const entity = worldModule.getVisibleEntities(room, state, REAL).find((e) => e.id === `selenostat.u02.baffle_${slug}`);
      const [fork] = propsFor(entity, state);
      assert.equal(entity.x, fork.x, `baffle_${slug} at ${notch}: entity.x=${entity.x} vs sprite.x=${fork.x}`);
    }
  }
});

test('the signpost and the passer-by bubbles have distinct frames in every palette', () => {
  const sizes = { signpost: [16, 24, 1], emote_busy: [16, 14, 3], emote_cat: [16, 14, 2], emote_pigeons: [16, 14, 2] };
  for (const P of Object.values(PALETTES)) {
    const seen = new Set();
    for (const [name, [w, h, frames]] of Object.entries(sizes)) {
      assert.deepEqual([SPRITES[name].w, SPRITES[name].h, SPRITES[name].frames], [w, h, frames], name);
      for (let f = 0; f < frames; f++) seen.add(cell(name, f, P));
    }
    assert.equal(seen.size, 8, P.name);
  }
  const looks = [PALETTES.surface, PALETTES.changed, PALETTES.saved];
  assert.equal(new Set(looks.map((P) => cell('signpost', 0, P))).size, 3, 'the signpost belongs to its phase');
  assert.equal(new Set(looks.map((P) => cell('emote_busy', 2, P))).size, 1, 'a bubble always reads the same');
  const [post] = propsFor({ id: 'calavero.city.signpost', sprite: 'signpost', x: 40, y: 40 }, stateIn('calavero.city'));
  assert.deepEqual([post.name, post.shadow], ['signpost', 'small']);
});

test('a bubble stands over its walker for 75 ticks, unshaded, wherever they are', () => {
  const room = worldModule.getRoom(REAL, 'calavero.city', 'normal');
  const draw = (id, tick, emote) => {
    const s = createSurface(VIEW_W, VIEW_H);
    const { x, y } = room.entities.find((e) => e.id === id);
    const state = stateIn('calavero.city', { phase: 'normal', tick, x, y: y + 40, npcStates: emote ? { [id]: { emote } } : {} });
    render(s.ctx, state, REAL, createViewState());
    return s.canvas.data;
  };
  for (const [id, kind] of [['stroller_basket', 'busy'], ['cat_ginger', 'cat'], ['cat_ginger', 'pigeons']]) {
    const walker = `calavero.city.${id}`;
    for (const age of [0, 5, 40, 74]) {
      const n = differing(draw(walker, 300 + age, { kind, tick: 300 }), draw(walker, 300 + age));
      assert.ok(n > 80 && n <= 16 * 14, `${kind} at ${age}: ${n} pixels`);
    }
    for (const emote of [{ kind, tick: 225 }, { kind, tick: 400 }, { kind: 'odd', tick: 300 }, { kind }]) {
      assert.equal(differing(draw(walker, 300, emote), draw(walker, 300)), 0, JSON.stringify(emote));
    }
  }
});

const { map: MAP } = layout.UI_LAYOUT.notebook;
/** The notebook open at its map, or at the leads. */
const notebook = (room, options = {}, noteTab = 'map') => {
  const state = stateIn(room, { mode: 'notebook', ...options });
  state.ui.noteTab = noteTab;
  const s = createSurface(VIEW_W, VIEW_H);
  const before = JSON.stringify(state);
  render(s.ctx, state, REAL, createViewState());
  assert.equal(JSON.stringify(state), before);
  assertOpaque(s.canvas.data, room);
  return s.canvas.data;
};
const onMap = (data) => {
  const rows = [];
  for (let y = MAP.y; y < MAP.y + MAP.h; y++) rows.push(...data.slice((y * VIEW_W + MAP.x) * 4, (y * VIEW_W + MAP.x + MAP.w) * 4));
  return rows;
};
const at = (data, x, y) => [...data.slice(((MAP.y + y) * VIEW_W + MAP.x + x) * 4, ((MAP.y + y) * VIEW_W + MAP.x + x) * 4 + 3)];

test('the notebook map draws in every phase and below ground, within budget', () => {
  const places = [['calavero.city', 'normal'], ['calavero.city', 'changed'], ['calavero.city', 'saved'], ['selenostat.u04', 'changed'],
    ['selenostat.u01', 'normal'], ['calavero.belfry', 'changed'], ['terrace.r00', 'saved']];
  const pictures = places.map(([room, phase]) => {
    const flags = on('calavero.arrival_seen');
    notebook(room, { phase, flags });
    calls = 0;
    const data = notebook(room, { phase, flags });
    assert.ok(calls < BUDGET, `${room} ${phase}: ${calls} calls`);
    return Buffer.from(onMap(data)).toString('base64');
  });
  assert.equal(new Set(pictures).size, places.length);
  // Nothing on the page depends on puzzles, so the map can give none away.
  const solved = { phase: 'changed', flags: on('calavero.beam_a_locked', 'calavero.beam_b_locked', 'selenostat.core_iris_open') };
  assert.equal(differing(onMap(notebook('calavero.city', solved)), onMap(notebook('calavero.city', { phase: 'changed' }))), 0);
});

test('after the Change the map drains the bay and crosses out the two ways that are shut', () => {
  const [before, after] = ['normal', 'changed'].map((phase) => notebook('calavero.city', { phase, x: 700, y: 480 }));
  const [r, g, b] = at(before, 145, 122);
  assert.ok(b > r, `water: ${[r, g, b]}`);
  const [r2, g2, b2] = at(after, 145, 122);
  assert.ok(r2 > b2 + 30, `silt: ${[r2, g2, b2]}`);
  for (const [x, y] of [[167, 83], [232, 90]]) {
    assert.deepEqual(at(after, x, y), [200, 40, 30], 'a red cross');
    assert.notDeepEqual(at(before, x, y), [200, 40, 30]);
  }
});

test('the pin follows Cheryl to scale, waits at No. 4 and the tower, and marks her room on the underground schematic', () => {
  const PIN = [29, 154, 158];
  const pinned = (room, x, y, options) => assert.deepEqual(at(notebook(room, { phase: 'normal', flags: on('calavero.arrival_seen'), ...options }), x, y), PIN, room);
  for (const [x, y] of [[744, 584], [264, 232], [1300, 700], [1024, 1060]]) {
    pinned('calavero.city', Math.round((x * MAP.w) / 1536), Math.round((y * MAP.h) / 1152), { x, y });
  }
  pinned('terrace.r00', 136, 8);
  pinned('calavero.belfry', 247, 9);
  pinned('selenostat.u04', 171, 62);
});

test('the notebook shows no tabs before Calavero, and leads and map as two pages after it', () => {
  const home = { phase: 'normal', x: 200, y: 160 };
  assert.equal(differing(notebook('terrace.r00', home, 'map'), notebook('terrace.r00', home, 'leads')), 0, 'no map to show yet');
  const out = { ...home, flags: on('calavero.arrival_seen') };
  const leads = notebook('terrace.r00', out, 'leads');
  assert.ok(differing(leads, notebook('terrace.r00', home, 'leads')) > 300, 'tabs appear');
  assert.ok(differing(leads, notebook('terrace.r00', out, 'map')) > 10000);
});

// --- Art direction: streets, faces, the drain, the valves and the saved night (issues 24 to 28) ---

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The pixels of one sprite frame: `at(x, y)` gives [r, g, b, a]. */
function pixelsOf(name, f = 0, P = PALETTES.surface) {
  const atlas = getSpriteAtlas(P);
  const { x, y } = atlas.cells[name][f];
  const { w, h } = SPRITES[name];
  const { data } = atlas.canvas.getContext('2d').getImageData(x, y, w, h);
  return { w, h, at: (px, py) => [...data.slice((py * w + px) * 4, (py * w + px) * 4 + 4)] };
}
/** Columns in which a sprite frame has a colour, one entry for each pixel. */
function columnsWith(name, hex, f) {
  const { w, h, at: pixel } = pixelsOf(name, f);
  const want = rgb(hex).join();
  return Array.from({ length: w * h }, (_, i) => i).filter((i) => pixel(i % w, Math.floor(i / w)).slice(0, 3).join() === want && pixel(i % w, Math.floor(i / w))[3] === 255).map((i) => i % w);
}
/** Which sprites a render draws, as `[name, frame, x, y]` from the sprite's top left on screen. */
function spritesDrawn(state, view, P, world = REAL) {
  const atlas = getSpriteAtlas(P);
  const names = new Map(Object.entries(atlas.cells).flatMap(([name, cells]) => cells.map((c, f) => [`${c.x},${c.y}`, [name, f]])));
  const drawn = [];
  const draw = PixelContext.prototype.drawImage;
  PixelContext.prototype.drawImage = function spy(image, ...args) {
    if (image === atlas.canvas) drawn.push([...names.get(`${args[0]},${args[1]}`), args[4], args[5]]);
    return draw.call(this, image, ...args);
  };
  const s = createSurface(VIEW_W, VIEW_H);
  try { render(s.ctx, state, world, view); } finally { PixelContext.prototype.drawImage = draw; }
  return { drawn, data: s.canvas.data };
}

test('the lane has its great dial and the square its canvas, and neither takes any ground', () => {
  const room = worldModule.getRoom(REAL, 'calavero.city', 'normal');
  const entity = (slug) => room.entities.find((e) => e.id === `calavero.city.${slug}`);
  const [front, shade] = propsFor(entity('clock_wall'), stateIn('calavero.city'));
  assert.deepEqual([front.name, shade.name, shade.floor], ['clock_wall', 'clock_shade', true]);
  assert.ok(SPRITES.clock_wall.h >= 72, 'the dial stands well above the wall');
  assert.equal(front.x - SPRITES.clock_wall.ax + SPRITES.clock_wall.w, 192, 'and stops short of the stairs');

  const state = stateIn('calavero.city', { phase: 'normal' });
  const pitches = ['market_pitch_west', 'market_pitch_east'].map(entity);
  const grid = (entities) => JSON.stringify(worldModule.buildCollisionGrid({ ...room, entities }, state, REAL));
  assert.equal(grid(room.entities), grid(room.entities.filter((e) => !pitches.includes(e))), 'the same way through as before');
  const cistern = entity('whispering_cistern');
  assert.ok(pitches[0].x < cistern.x - 32 && pitches[1].x > cistern.x + 32, 'one each side of the cistern');
  for (const { sprite, x, y } of pitches) {
    const { w, h, ax, ay } = SPRITES[sprite];
    // The bed is three tiles by two. Someone behind it stands no nearer than four pixels, 23 tall.
    assert.ok(x - ax >= x - 26 && x - ax + w <= x + 26 && h <= 50, sprite);
    assert.ok(y - ay - (512 - 4 - 23) >= 8, `${sprite} leaves the head of anyone behind it in view`);
    for (const hex of [PALETTES.surface.sea[2], PALETTES.surface.sea[3]]) assert.equal(columnsWith(sprite, hex).length, 0, 'turquoise belongs to the cistern');
  }
  // The olive stall lifts its valance above head height and keeps a clear open window behind the counter.
  const atlas = getSpriteAtlas(PALETTES.surface);
  for (const name of ['olive_stall', 'olive_stall_lead', 'olive_stall_plain']) {
    const spec = SPRITES[name];
    assert.ok(spec.h <= 48 && spec.ay <= 40, `${name} stays cleanly proportioned`);
    const cell = atlas.cells[name][0];
    const data = atlas.canvas.getContext('2d').getImageData(cell.x + 18, cell.y + 8, 16, 22).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) opaque++;
    assert.equal(opaque, 0, `${name} leaves a clear open viewing window for anyone behind the stall`);
  }
});

test('the notebook map echoes the dial and the canvas in every phase', () => {
  for (const phase of ['normal', 'changed', 'saved']) {
    const page = notebook('calavero.city', { phase, x: 1300, y: 700 });
    assert.deepEqual(at(page, 50, 53), rgb('#2c4aa8'), `${phase}: the blue dial`);
    assert.deepEqual(at(page, 138, 66), rgb('#2fa8a8'), `${phase}: the cistern`);
    assert.deepEqual(at(page, 151, 65), rgb('#e0a030'), `${phase}: the canvas`);
  }
});

test('the postman, the ferryman and Aldo each carry their own marks, whichever way they face', () => {
  for (const dir of ['down', 'up', 'left', 'right']) {
    for (const f of [0, 1, 2, 3]) {
      const [postman, ferryman, awake, aldo] = ['postman', 'ferryman', 'ferryman_awake', 'aldo'].map((n) => `npc_${n}_${dir}`);
      for (const name of [postman, ferryman, awake, aldo]) assert.deepEqual([SPRITES[name].w, SPRITES[name].h, SPRITES[name].ax, SPRITES[name].ay], [16, 24, 8, 23], name);
      // A satchel, and letters that nobody else has.
      assert.ok(columnsWith(postman, '#f7e2b8', f).length >= 14, `${postman} ${f}: satchel`);
      assert.ok(columnsWith(postman, '#ffffff', f).length >= 5, `${postman} ${f}: letters`);
      for (const name of [ferryman, awake]) {
        const collar = columnsWith(name, '#4c86c0', f);
        // Awake and idle, he holds his watch up in front of one shoulder.
        const watch = name === awake && f === 3 && dir === 'down';
        assert.ok(collar.length >= (watch ? 3 : 6), `${name} ${f}: collar`);
        assert.equal(columnsWith(name, '#f7e2b8', f).length, 0);
        if (!watch && (dir === 'down' || dir === 'up')) assert.ok(Math.max(...collar) - Math.min(...collar) >= 13, `${name} ${f} is broad in the shoulder`);
        if (dir !== 'up') assert.ok(columnsWith(name, '#a8a6ae', f).length >= 8, `${name} ${f}: beard`);
      }
      // The pouch is on one hip.
      const pouch = columnsWith(aldo, '#c8703a', f);
      assert.ok(pouch.length >= 10 && (Math.max(...pouch) < 8 || Math.min(...pouch) >= 8), `${aldo} ${f}: pouch`);
      assert.ok(columnsWith(aldo, '#e8c568', f).length >= 6, `${aldo} ${f}: loupe`);
    }
    const outline = (name) => { const { w, h, at: pixel } = pixelsOf(name); return Array.from({ length: w * h }, (_, i) => pixel(i % w, Math.floor(i / w))[3] > 0); };
    const [a, b] = [outline(`npc_postman_${dir}`), outline(`npc_ferryman_awake_${dir}`)];
    assert.ok(a.filter((v, i) => v !== b[i]).length >= 18, `${dir}: two different outlines`);
  }
});

test('the saved night puts a book, a pennant and a latch on three props, and no other phase does', () => {
  const EXTRAS = { tourist_bench: 'bench_guidebook', bakery_display: 'loaf_pennant', harbor_capstan: 'capstan_moored' };
  for (const [slug, extra] of Object.entries(EXTRAS)) {
    for (const phase of ['normal', 'changed', 'saved']) {
      const entity = worldModule.getRoom(REAL, 'calavero.city', phase).entities.find((e) => e.id === `calavero.city.${slug}`);
      assert.deepEqual(propsFor(entity, stateIn('calavero.city', { phase })).map((p) => p.name), phase === 'saved' ? [slug, extra] : [slug], `${slug} ${phase}`);
    }
    const { w, h, at: pixel } = pixelsOf(extra, 0, PALETTES.saved);
    const warm = Array.from({ length: w * h }, (_, i) => pixel(i % w, Math.floor(i / w))).filter(([r, , b, a]) => a === 255 && r > 200 && r - b > 60);
    assert.ok(warm.length >= 12, `${extra} is warm against the blue: ${warm.length}`);
  }
});

/** Play the real reveal, calling `see(state, age)` on each tick; age counts from harbor_drain, or is null before it. */
function playReveal(see) {
  const d = createDriver(REAL, { room: 'calavero.city', spawn: 'from_p3', startMode: 'play' });
  d.state.cityPhase = 'changed';
  Object.assign(d.state.flags, on('calavero.arrival_seen'));
  let age = null;
  for (let i = 0; i < 4000; i++) {
    const wait = d.state.script?.wait;
    const events = d.tick(wait?.type === 'say' && i % 2 ? { interact: true } : {});
    if (events.some((e) => e.id === 'harbor_drain')) age = 0;
    else if (age !== null) age++;
    if (d.state.mode !== 'script') { if (age !== null) return d.state; continue; }
    see(d.state, age);
  }
  throw new Error('the reveal does not end');
}

test('the bay drains in view during the reveal: P6 comes up out of it and the skiff dips and settles', () => {
  const view = createViewState();
  const has = (drawn, name) => drawn.some(([n]) => n === name);
  const skiff = [];
  const wet = [];
  let [archFrom, heldFor] = [null, 0];
  playReveal((state, age) => {
    if (age === null) {
      if (state.camera?.y > 800) assert.ok(!has(spritesDrawn(state, view, PALETTES.changed).drawn, 'sluice_arch'), 'nothing is given away before the cue');
      return;
    }
    if (age > 160 || age % 2) return;
    const before = JSON.stringify(state);
    spritesDrawn(state, view, PALETTES.changed); // lights are baked the first time they shine
    calls = 0;
    const { drawn, data } = spritesDrawn(state, view, PALETTES.changed);
    assert.ok(calls < BUDGET, `${age}: ${calls} calls`);
    assert.equal(JSON.stringify(state), before);
    assertOpaque(data, `the drain at ${age}`);
    const boat = drawn.find(([n]) => /^skiff_(afloat|aground)_teal$/.test(n));
    if (boat && `${boat[0]}${boat[1]}` !== skiff.at(-1)) skiff.push(`${boat[0]}${boat[1]}`);
    if (has(drawn, 'sluice_arch')) archFrom ??= age;
    if (age % 20 === 0 && age >= 60) {
      // The same moment with no reveal running is the finished map.
      const dry = spritesDrawn({ ...state, script: { ...state.script, stack: [] } }, createViewState(), PALETTES.changed).data;
      wet.push(differing(data, dry));
    }
    if (age >= 116 && state.camera.x === 1130) heldFor += 2;
  });
  assert.deepEqual(skiff, ['skiff_afloat_teal0', 'skiff_afloat_teal1', 'skiff_afloat_teal2', 'skiff_aground_teal0'], 'she floats, dips once and goes over');
  assert.ok(archFrom >= 16 && archFrom < 50, `the arch shows from ${archFrom}`);
  assert.ok(wet[0] > 30000 && wet[0] > wet[1] && wet[1] > wet[2], `the water goes down: ${wet}`);
  assert.ok(heldFor >= 30, `the camera rests on P6 for ${heldFor} ticks`);
});

test('once the reveal is over, and on any later visit, the sea-bed is simply dry', () => {
  const after = playReveal(() => {});
  assert.equal(after.script, null);
  const later = stateIn('calavero.city', { x: 1176, y: 1000, tick: after.tick, flags: after.flags });
  // Everyone is put in the same place; what is compared is the bay.
  const [a, b] = [after, later].map((state) => (
    spritesDrawn({ ...state, cheryl: later.cheryl, ui: later.ui, npcStates: {}, movers: {} }, { ...createViewState(), room: 'calavero.city', district: 'r08', bannerTick: -999 }, PALETTES.changed)));
  assert.equal(differing(a.data, b.data), 0);
  for (const name of ['sluice_arch', 'skiff_aground_teal', 'tackle_box']) assert.ok(a.drawn.some(([n]) => n === name), name);
  assert.ok(!a.drawn.some(([n]) => n.startsWith('skiff_afloat')));
});

const U06 = 'selenostat.u06';
const PRESSURES = (a, b, c) => ({ [`selenostat.pillar_a`]: a, [`selenostat.pillar_b`]: b, [`selenostat.pillar_c`]: c });
/** Stand Cheryl at a valve and pull it. Returns the driver, with nothing drawn since the pull. */
function atValve(letter, bars, reach = 0) {
  const d = createDriver(REAL, { room: U06, spawn: 'from_u05', startMode: 'play' });
  d.state.cityPhase = 'changed';
  Object.assign(d.state.flags, on('selenostat.u06_entered'));
  Object.assign(d.state.controls, PRESSURES(...bars));
  const valve = worldModule.getRoom(REAL, U06, 'changed').entities.find((e) => e.id === `${U06}.valve_${letter}`);
  const [x, y] = valve.reach[reach];
  Object.assign(d.state.cheryl, { x, y, facing: ['up', 'down', 'right', 'left'][reach] });
  d.tick();
  return d;
}
const strip = (drawn) => ({
  plates: drawn.filter(([n]) => n === 'repeater_plate'),
  bars: drawn.filter(([n]) => n === 'repeater_bar').map(([, f]) => f),
  arrows: drawn.filter(([n]) => n === 'repeater_arrow').map(([, f]) => f),
});

test('the pressure repeater is whole and clear of Cheryl from every place a valve can be pulled', () => {
  for (const letter of ['l', 'm', 'r']) {
    for (const reach of [0, 1, 2, 3]) {
      const d = atValve(letter, [70, 10, 40], reach);
      const { drawn } = spritesDrawn(d.state, createViewState(), PALETTES.underground);
      const { plates, bars, arrows } = strip(drawn);
      assert.deepEqual(plates.map(([, f]) => f), [0, 1, 2], 'A, B and C');
      assert.deepEqual(bars, [7, 1, 4], 'a lamp for every ten bar');
      assert.deepEqual(arrows, [], 'and at rest');
      const [, , cx, cy] = drawn.find(([n]) => n.startsWith('cheryl_'));
      for (const [, , x, y] of plates) {
        const { w, h } = SPRITES.repeater_plate;
        assert.ok(x >= 0 && x + w <= VIEW_W && y >= 0 && y + h <= 140, `${letter}${reach}: on screen, above the dialog`);
        // Only the empty corners of her cell may come near it.
        assert.ok(cx >= x + w || cx + 16 <= x || cy + 2 >= y + h, `${letter}${reach}: clear of her`);
      }
    }
  }
  const rest = (bar) => cell('repeater_bar', bar / 10, PALETTES.underground);
  assert.equal(new Set(Array.from({ length: 13 }, (_, i) => rest(i * 10))).size, 13);
});

test('a valve sends one channel down and two up, a refusal moves nothing, and neither moves the camera', () => {
  const run = (letter, bars) => {
    const d = atValve(letter, bars);
    const view = createViewState();
    const look = () => strip(spritesDrawn(d.state, view, PALETTES.underground).drawn);
    look();
    d.tick({ interact: true });
    const seen = [];
    for (let i = 0; i < 70; i++) { seen.push(look()); assert.equal(d.state.camera, null); d.tick(); }
    return seen;
  };
  for (const [i, letter] of ['l', 'm', 'r'].entries()) {
    const seen = run(letter, [40, 40, 40]);
    assert.deepEqual(seen[1].bars, [0, 1, 2].map((n) => (n === i ? 2 : 5)), letter);
    assert.deepEqual(seen[1].arrows, [0, 1, 2].map((n) => (n === i ? 0 : 1)), letter);
    assert.ok(seen[4].plates[i][3] > seen.at(-1).plates[i][3], 'the source gives way');
    assert.deepEqual(seen.at(-1).arrows, [], 'and it is brief');
  }
  const refused = run('m', [70, 10, 40]);
  for (const { bars } of refused) assert.deepEqual(bars, [7, 1, 4]);
  assert.deepEqual(refused[1].arrows, [2], 'one stop mark');
  assert.ok(new Set(refused.map(({ plates }) => plates[1][2])).size >= 4, 'the refused plate shakes');
  assert.equal(new Set(refused.map(({ plates }) => plates[0][2])).size, 1, 'and only that one');
  assert.deepEqual(refused.at(-1).arrows, []);
});

test('the repeater does not mistake the reset chain or a new room for a valve', () => {
  const view = createViewState();
  const look = (controls, tick, room = U06) => strip(spritesDrawn(stateIn(room, { controls, tick }), view, PALETTES.underground).drawn);
  look(PRESSURES(50, 20, 50), 300);
  assert.deepEqual(look(PRESSURES(70, 10, 40), 301).arrows, [], 'reset');
  look({}, 302, 'selenostat.u05');
  assert.deepEqual(look(PRESSURES(50, 20, 50), 303).arrows, [], 'coming back');
  assert.deepEqual(look(PRESSURES(60, 30, 30), 304).arrows, [1, 1, 0]);
});

test('Issue #32: underground arrival banners prefix U01-U07 and Map tab draws the visited Selenostat schematic', () => {
  // Banner title prefixes underground rooms without altering surface rooms or room.name.
  assert.equal(bannerTitle({ currentRoom: 'selenostat.u01' }, 'Pneumatic Relay Hall'), 'U01 Pneumatic Relay Hall');
  assert.equal(bannerTitle({ currentRoom: 'selenostat.u03' }, 'Optical Prism Vault'), 'U03 Optical Prism Vault');
  assert.equal(bannerTitle({ currentRoom: 'selenostat.u07' }, 'The Selenostat Core'), 'U07 The Selenostat Core');
  assert.equal(bannerTitle({ currentRoom: 'calavero.city' }, 'Market Square'), 'Market Square');
  assert.equal(REAL.rooms['selenostat.u03'].name, 'Optical Prism Vault');

  // Legacy saves without visitedRooms infer visited rooms from entry/progress flags + currentRoom.
  const inferred = visitedUndergroundRooms({
    currentRoom: 'selenostat.u04',
    visitedRooms: [],
    flags: { 'calavero.u02_bulkhead_open': true, 'selenostat.u03_door_open': true },
  });
  assert.deepEqual([...inferred].sort(), ['selenostat.u01', 'selenostat.u02', 'selenostat.u03', 'selenostat.u04']);

  // Old save lacking visitedRooms keeps all inferred rooms even after walking into a new room.
  const oldSave = createState(REAL, { room: 'selenostat.u03', spawn: 'from_u01', startMode: 'play' });
  oldSave.cityPhase = 'changed';
  oldSave.flags = {
    'selenostat.act2_telemetry_on': true,
    'calavero.u02_bulkhead_open': true,
    'selenostat.act3_optical_locked': true,
    'selenostat.act3_acoustic_locked': true,
    'selenostat.act2_complete': true,
    'selenostat.sluice_gear_freed': true,
    'selenostat.act3_hydraulic_locked': true,
    'selenostat.core_iris_open': true,
  };
  const legacyJson = JSON.parse(JSON.stringify(oldSave));
  delete legacyJson.visitedRooms;
  const loaded = deserialize(JSON.stringify(legacyJson), REAL);
  assert.deepEqual([...visitedUndergroundRooms(loaded)].sort(), [
    'selenostat.u01', 'selenostat.u02', 'selenostat.u03', 'selenostat.u04', 'selenostat.u05', 'selenostat.u06',
  ]);
  // Stepping into U07 records U07 without forgetting U01-U06.
  loaded.currentRoom = 'selenostat.u07';
  loaded.visitedRooms.push('selenostat.u07');
  assert.deepEqual([...visitedUndergroundRooms(loaded)].sort(), [
    'selenostat.u01', 'selenostat.u02', 'selenostat.u03', 'selenostat.u04', 'selenostat.u05', 'selenostat.u06', 'selenostat.u07',
  ]);

  // Underground Map tab replaces the surface city map with the Selenostat schematic and grows as rooms are visited.
  const surface = notebook('calavero.city', { phase: 'changed', x: 744, y: 584 });
  const early = notebook('selenostat.u01', { phase: 'normal', visitedRooms: ['selenostat.u01'] });
  const late = notebook('selenostat.u03', {
    phase: 'changed',
    visitedRooms: ['selenostat.u01', 'selenostat.u02', 'selenostat.u03', 'selenostat.u04', 'selenostat.u05', 'selenostat.u06', 'selenostat.u07'],
  });
  assert.notDeepEqual(early, surface, 'underground map replaces the surface city map');
  assert.notDeepEqual(late, early, 'visiting more rooms adds boxes and corridors to the schematic');

  // Clean unclipped footer legend matches the surface map legend (no clipped "Below: Pneumatic R..." text).
  let footerDiff = 0;
  for (let y = 188; y < 200; y++) {
    for (let x = 232; x < 316; x++) {
      const i = (y * VIEW_W + x) * 4;
      if (surface[i] !== late[i] || surface[i + 1] !== late[i + 1] || surface[i + 2] !== late[i + 2]) footerDiff++;
    }
  }
  assert.equal(footerDiff, 0, 'underground footer reuses the clean unclipped "You are here" pin legend');
});

test('every interactive entity accepts a tap on its visible primary sprite center', () => {
  // Four intentional exceptions where a decorative wire, pot, or overhead canopy sits off the interactive target.
  const INTENTIONAL = new Set([
    'terrace.r00.trellis_vine',
    'terrace.r00.laundry_pulley',
    'terrace.r00.fig_planter',
    'calavero.city.plaza_awning',
  ]);
  const misses = [];
  for (const roomId of Object.keys(REAL.rooms)) {
    for (const phase of ['normal', 'changed', 'saved']) {
      const state = stateIn(roomId, { phase });
      const room = worldModule.getRoom(REAL, roomId, phase);
      for (const entity of room.entities ?? []) {
        if ((!entity.interact && !entity.use) || INTENTIONAL.has(entity.id)) continue;
        const primary = propsFor(entity, state).filter((p) => !p.floor && SPRITES[p.name]);
        if (primary.length === 0) continue;
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const p of primary) {
          const s = SPRITES[p.name];
          x0 = Math.min(x0, p.x - s.ax);
          y0 = Math.min(y0, p.y - s.ay);
          x1 = Math.max(x1, p.x - s.ax + s.w);
          y1 = Math.max(y1, p.y - s.ay + s.h);
        }
        const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
        const [hx, hy, hw, hh] = worldModule.getHitRect(entity, REAL);
        if (!(mx >= hx && mx < hx + hw && my >= hy && my < hy + hh)) {
          misses.push(`${roomId} (${phase}) ${entity.id}: middle [${mx}, ${my}] sprite [${x0},${y0},${x1 - x0},${y1 - y0}] outside hitRect [${hx},${hy},${hw},${hh}]`);
        }
      }
    }
  }
  assert.deepEqual(misses, []);

  // The cold-box answers taps from its top lid rim (15%) down through its front (80%),
  // and intake_gear + awning_crank answer targetAt at their painted centers.
  const ready = stateIn('terrace.r00', { phase: 'normal' });
  for (const frac of [0.15, 0.3, 0.5, 0.8]) {
    const ty = Math.round(197 + 27 * frac);
    assert.equal(worldModule.targetAt(ready, REAL, 352, ty)?.id, 'terrace.r00.garden_coldbox', `cold-box at ${frac * 100}% (y=${ty})`);
  }
  const u05 = stateIn('selenostat.u05', { phase: 'changed' });
  assert.equal(worldModule.targetAt(u05, REAL, 271, 215)?.id, 'selenostat.u05.intake_gear');
  const plaza = stateIn('calavero.city', { phase: 'normal' });
  assert.equal(worldModule.targetAt(plaza, REAL, 1352, 543)?.id, 'calavero.city.awning_crank');
});

test('plain art defects: saved conservatory is cool moonlit glass, U07 readout clears NW beam, U06 lectern clears Valve M', () => {
  // #77: Saved-night conservatory dome uses cool moonlit sea-glass (blue > red overall), while cottage windows keep warm gold.
  const dome = pixelsOf('conservatory_dome', 3, PALETTES.saved);
  let coolGlass = 0, blazingYellow = 0;
  for (let y = 0; y < dome.h; y++) {
    for (let x = 0; x < dome.w; x++) {
      const [r, g, b, a] = dome.at(x, y);
      if (a !== 255) continue;
      if (b > r + 25 && b > 80) coolGlass++;
      // Match SAVED.glass[2/3] (#f5c76b / #fff0c0) blinding yellow without counting brass rivets (#e8c568, r=232).
      if (r >= 244 && g >= 195 && b < 130) blazingYellow++;
    }
  }
  assert.ok(coolGlass > 1500, `saved conservatory dome has cool sea-glass (${coolGlass} px)`);
  assert.ok(blazingYellow < 40, `saved conservatory dome is not blinding yellow (${blazingYellow} px)`);
  assert.equal(PALETTES.saved.glass[2], '#f5c76b', 'cottage windows keep warm lamp-gold');

  // #75a: Upper Terraces chord signs stay clear of the top-right HUD buttons (x=262..380, y=4..26).
  const terraceChanged = stateIn('calavero.city', { phase: 'changed', tick: 90, x: 670, y: 204 });
  const surface = createSurface(VIEW_W, VIEW_H);
  render(surface.ctx, terraceChanged, REAL, createViewState());
  const hudBand = surface.ctx.getImageData(262, 4, 118, 24).data;
  let chordBorderInHud = 0;
  for (let i = 0; i < hudBand.length; i += 4) {
    // Active HIGH chord sign border is #c4fbff (196,251,255).
    if (hudBand[i] === 196 && hudBand[i + 1] === 251 && hudBand[i + 2] === 255) chordBorderInHud++;
  }
  assert.equal(chordBorderInHud, 0, 'Upper Terraces HIGH = LOW + 1 chord box does not intrude into HUD band');

  // #75b: U07 Lunar Readout stays cleanly clear of the northwest beam path (118,34)->(288,188).
  const u07 = worldModule.getRoom(REAL, 'selenostat.u07', 'changed');
  const readout = u07.entities.find((e) => e.id === 'selenostat.u07.lunar_ephemeris');
  const s = SPRITES.lunar_ephemeris;
  const [rx0, ry0, rx1, ry1] = [readout.x - s.ax, readout.y - s.ay, readout.x - s.ax + s.w, readout.y - s.ay + s.h];
  const beamY = (x) => 34 + ((188 - 34) / (288 - 118)) * (x - 118);
  assert.ok(ry1 + 10 < beamY(rx0), `U07 readout bottom (${ry1}) clears NW beam (${beamY(rx0).toFixed(1)}) at x=${rx0}`);

  // #76: U06 vane_log_4 stays cleanly clear of Pillar B spotlight and Valve M.
  const u06 = worldModule.getRoom(REAL, 'selenostat.u06', 'changed');
  const log4 = u06.entities.find((e) => e.id === 'selenostat.u06.vane_log_4');
  const pillarB = u06.entities.find((e) => e.id === 'selenostat.u06.pillar_b');
  const valveM = u06.entities.find((e) => e.id === 'selenostat.u06.valve_m');
  assert.ok(Math.abs(log4.x - pillarB.x) >= 64, 'vane_log_4 is clear of Pillar B spotlight');
  assert.ok(Math.abs(log4.x - valveM.x) >= 64, 'vane_log_4 is clear of Cheryl at Valve M');
});
