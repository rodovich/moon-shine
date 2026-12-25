// The last round of polish: hints for whichever hand is playing, and small things the blind playtests tripped on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { HINT_BAR } from '../src/engine/stage-frame.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import * as layout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import * as beaconsEye from '../src/gfx/beacons-eye.js';
import * as liveCore from '../src/gfx/live-core.js';
import * as twoSheets from '../src/gfx/two-sheets.js';
import { measureText } from '../src/gfx/font.js';
import { PALETTES } from '../src/gfx/palette.js';
import { CREDITS, configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, U05, use, walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const { UI_LAYOUT, choiceRects, promptRect } = layout;
const world = worldModule.createWorld(CONTENT);
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SEEN = ['arrival_seen', 'changed_reveal_seen', 'first_descent_seen'].map((flag) => N + flag);

function play(room, at, { phase = 'normal', flags = [] } = {}) {
  const state = createState(world, { startMode: 'play', room });
  Object.assign(state.cheryl, at);
  state.cityPhase = phase;
  for (const flag of [...SEEN, ...flags]) state.flags[flag] = true;
  state.insideTriggers = (worldModule.currentRoom(state, world).triggers ?? []).map(({ id }) => id);
  return state;
}

// --- The Annex dials ----------------------------------------------------------------------------

test('no list of choices, however tall, touches the speaker, and every option stays a fair target', () => {
  const { mute } = UI_LAYOUT.hud;
  for (let count = 1; count <= 12; count++) {
    const options = Array.from({ length: count }, (_, i) => ({ index: i, text: String(i) }));
    const state = { screen: { overlay: null }, mode: 'script', script: { choice: { options, cursor: 0 } } };
    const rects = choiceRects(state);
    assert.equal(rects.length, count);
    rects.forEach((r, i) => {
      assert.ok(!overlaps(r, mute), `${i} of ${count}`);
      assert.ok(r.x >= 0 && r.y >= 0 && r.w >= 100 && r.h >= 20, `${i} of ${count}`);
      assert.ok(rects.slice(i + 1).every((other) => !overlaps(r, other)));
      assert.deepEqual(layout.hitTestUI(r.x + r.w - 1, r.y, state, world), { area: 'choice', index: i, rect: r });
    });
    // A dial and its Step back make eleven.
    if (rects[0].y < 28) assert.ok(Math.max(...rects.map((r) => r.x + r.w)) <= 354, `${count}`);
    else assert.ok(count < 11);
  }
});

// --- Keyboard or pointer --------------------------------------------------------------------------

test('the last thing pressed says which hand is playing, and it is never saved', () => {
  const state = createState(world, { startMode: 'play' });
  const mode = (intents) => { step(state, world, intents); return state.ui.inputMode; };
  assert.equal(state.ui.inputMode, 'keyboard');
  const click = { x: 192, y: 180 };
  for (const intents of [{ move: { x: 1, y: 0 } }, { interact: true }, { cancel: true }, { inventory: true }, { notebook: true }, { help: true }]) {
    assert.equal(mode({ click }), 'pointer');
    assert.equal(mode({ hover: { x: 5, y: 5 } }), 'pointer', 'moving the mouse or waiting changes nothing');
    assert.equal(mode(intents), 'keyboard', JSON.stringify(intents));
    assert.equal(mode({}), 'keyboard');
  }
  mode({ click });
  assert.doesNotMatch(serialize(state), /inputMode/);
  assert.equal(deserialize(serialize(state), world).ui.inputMode, 'keyboard');
  assert.equal(deserialize(JSON.stringify(state), world).ui.inputMode, 'keyboard', 'not even from a save that has it');
});

test('tapping Start goes straight into a game without keycaps', () => {
  for (const [input, expected] of [['pointer', 'pointer'], ['keyboard', 'keyboard']]) {
    const d = createDriver(world, { input });
    d.start();
    assert.equal(d.state.ui.inputMode, expected);
  }
});

test('by pointer the prompt has no keycap, fits its words, and is drawn just where it is tapped', () => {
  const NOTE = "Read Margo's note";
  const state = play('terrace.r00', { x: 104, y: 88, facing: 'up' });
  step(state, world, {});
  assert.equal(state.ui.prompt, NOTE);
  const draw = (prompt) => {
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, { ...state, ui: { ...state.ui, prompt } }, world, { ...createViewState(), room: state.currentRoom, bannerTick: -999 });
    return s.canvas.data;
  };
  const KEYCAP = [0xfd, 0xf4, 0xdc].join();
  for (const [inputMode, pad, hasKey] of [['keyboard', 25, true], ['pointer', 16, false]]) {
    state.ui.inputMode = inputMode;
    assert.ok(layout.isPromptVisible(state));
    const pill = promptRect(NOTE, state, world);
    assert.equal(pill.w, measureText(NOTE) + pad);
    assert.ok(Math.abs(pill.x + pill.w / 2 - VIEW_W / 2) <= 1, 'still in the middle');
    assert.equal(layout.hitTestUI(pill.x, pill.y + 9, state, world).area, 'prompt');
    assert.equal(layout.hitTestUI(pill.x - 1, pill.y + 9, state, world), null);
    const [plain, prompted] = [draw(null), draw(NOTE)];
    const box = [VIEW_W, VIEW_H, 0, 0];
    let keycap = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (plain[i] === prompted[i] && plain[i + 1] === prompted[i + 1] && plain[i + 2] === prompted[i + 2]) continue;
      const [x, y] = [(i >> 2) % VIEW_W, Math.floor((i >> 2) / VIEW_W)];
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1);
      if (prompted.slice(i, i + 3).join() === KEYCAP) keycap++;
    }
    assert.deepEqual(box, [pill.x, pill.y, pill.x + pill.w, pill.y + pill.h], inputMode);
    assert.equal(keycap > 30, hasKey, `${keycap} pixels of keycap by ${inputMode}`);
  }
  // Even the longest thing to say is cut to fit.
  assert.ok(promptRect('m'.repeat(200), state, world).w <= UI_LAYOUT.prompt.w);
});

test('switching from keyboard to touch on a visible prompt pill hits the drawn pill instead of walking', () => {
  // Exact regression caught in review: keyboard mode draws a wider pill, and in the middle whatever is there;
  // tapping its center must interact with the cold-box before switching inputMode to pointer.
  const state = play('terrace.r00', { x: 332, y: 212, facing: 'right' });
  state.ui.inputMode = 'keyboard';
  step(state, world, {});
  assert.equal(state.ui.prompt, 'Examine Garden cold-box');
  const pill = promptRect(state.ui.prompt, state, world);
  const cx = Math.floor(pill.x + pill.w / 2);
  const cy = Math.floor(pill.y + pill.h / 2);
  step(state, world, { click: { x: cx, y: cy } });
  assert.equal(state.mode, 'script', 'center tap on drawn keyboard pill interacts with cold-box');
  assert.equal(state.ui.inputMode, 'pointer', 'inputMode updates to pointer after hit-testing');
});

test('the close-ups name keys only to somebody pressing them, and every hint fits its strip', () => {
  const hints = (byPointer) => [
    beaconsEye.hintFor(byPointer),
    ...[[null, false], [40, false], [40, true]].flatMap(([at, review]) => [
      twoSheets.hintFor({ alignedTicks: at, review }, byPointer), liveCore.hintFor({ calm: at, review }, byPointer),
    ]),
  ];
  const [keys, taps] = [hints(false), hints(true)];
  keys.forEach((hint) => assert.match(hint, /\bZ\b/));
  taps.forEach((hint) => {
    assert.match(hint, /\bTap\b/);
    assert.doesNotMatch(hint, /\bZ\b|\bEsc\b|Arrows|Up \/ Down|Left \/ Right/);
  });
  for (const hint of [...keys, ...taps]) {
    assert.match(hint, /^[\x20-\x7e]+$/);
    assert.ok(measureText(hint) <= HINT_BAR.w - 8, hint);
  }
});

test('each open close-up changes its hint strip, and nothing else, with the hand', () => {
  const content = { ...CONTENT, scripts: { ...CONTENT.scripts } };
  const stages = { two_sheets: CITY, beacons_eye: 'calavero.belfry', live_core: 'selenostat.u07' };
  for (const id of Object.keys(stages)) content.scripts[`calavero.test.${id}`] = [{ stage: id, on: {} }];
  const opened = worldModule.createWorld(content);
  for (const [id, room] of Object.entries(stages)) {
    const state = createState(opened, { startMode: 'play', room });
    startScript({ state, world: opened, events: [] }, `calavero.test.${id}`);
    assert.equal(state.script?.stage?.id, id);
    const draw = (inputMode) => {
      const s = createSurface(VIEW_W, VIEW_H);
      render(s.ctx, { ...state, ui: { ...state.ui, inputMode } }, opened);
      return s.canvas.data;
    };
    const [keyed, tapped] = [draw('keyboard'), draw('pointer')];
    const rows = new Set();
    for (let i = 0; i < keyed.length; i++) if (keyed[i] !== tapped[i]) rows.add(Math.floor((i >> 2) / VIEW_W));
    assert.ok(rows.size > 0 && [...rows].every((y) => y >= HINT_BAR.y), `${id}: ${[...rows]}`);
  }
});

// --- Clockmaker's Lane ------------------------------------------------------------------------------

test('she stands on open ground in front of the Lens Lift, clear of the workbench, and no art hides her', () => {
  const state = play(CITY, { x: 120, y: 664 }, { phase: 'changed', flags: [N + 'prism_repaired', N + 'aldo_named'] });
  const lift = worldModule.findEntity(state, world, C + 'lens_lift');
  const bench = worldModule.findEntity(state, world, C + 'clock_bench');
  const [[x, y]] = lift.reach;
  assert.deepEqual([x, y], [lift.x, lift.y + 16]);
  const grid = worldModule.buildCollisionGrid(worldModule.currentRoom(state, world), state, world);
  for (let dx = -40; dx <= 0; dx += 4) {
    for (let dy = 0; dy <= 16; dy += 4) assert.ok(worldModule.isBodyFree(grid, x + dx, y + dy), `open at ${dx},${dy}`);
  }
  const boxOf = (entity) => propsFor(entity, state).map((p) => {
    const { w, h, ax, ay } = SPRITES[p.name];
    return { x: (p.x ?? entity.x) - ax, y: (p.y ?? entity.y) - ay, w, h };
  });
  const cheryl = { x: x - 8, y: y - 28, w: 16, h: 30 };
  const hidden = (r) => Math.max(0, Math.min(r.x + r.w, cheryl.x + cheryl.w) - Math.max(r.x, cheryl.x)) *
    Math.max(0, Math.min(r.y + r.h, cheryl.y + cheryl.h) - Math.max(r.y, cheryl.y));
  assert.ok(boxOf(bench).every((r) => hidden(r) <= 4), 'the bench does not cover her');
  assert.ok(!overlaps({ x: lift.hitRect[0], y: lift.hitRect[1], w: lift.hitRect[2], h: lift.hitRect[3] },
    { x: bench.hitRect[0], y: bench.hitRect[1], w: bench.hitRect[2], h: bench.hitRect[3] }), 'each can be tapped');

  for (const input of ['keyboard', 'pointer']) {
    const d = createDriver(world, { room: CITY, spawn: 'from_p3', startMode: 'play', input });
    Object.assign(d.state, { cityPhase: 'changed', flags: { ...state.flags } });
    d.interact(C + 'lens_lift');
    assert.equal(d.state.script?.stack[0].id, 'calavero.lens_lift.ride');
    assert.deepEqual([d.state.cheryl.facing, d.state.cheryl.y > lift.y], ['up', true], input);
  }
});

// --- Banners -----------------------------------------------------------------------------------------

test('the sea-bed is announced only once it is one, and the whole pier is Harbor Quay', () => {
  const surface = createSurface(VIEW_W, VIEW_H);
  const banner = (phase, x, y, view = createViewState()) => {
    render(surface.ctx, play(CITY, { x, y }, { phase }), world, view);
    return view.bannerName;
  };
  const SEA_BED = 'The Exposed Sea-Bed';
  for (const phase of ['normal', 'saved', 'changed']) {
    const state = play(CITY, {}, { phase });
    const room = worldModule.currentRoom(state, world);
    const isPier = (x, y) => room.legend[room.ground[y >> 4]?.[x >> 4]] === 'pier_planks';
    let planks = 0;
    for (let y = 944; y < 1136; y += 16) {
      for (let x = 928; x < 1120; x += 16) {
        if (!isPier(x + 8, y + 8)) continue;
        planks++;
        assert.equal(banner(phase, x + 8, y + 8), 'Harbor Quay', `${phase} ${x},${y}`);
      }
    }
    assert.ok(planks > 50);
  }
  for (const phase of ['normal', 'saved']) {
    // On the seawall steps, coming from the quay.
    const view = createViewState();
    assert.equal(banner(phase, 760, 904, view), 'Harbor Quay');
    for (const y of [936, 952, 968]) assert.equal(banner(phase, 760, y, view), 'Harbor Quay');
  }
  for (const [x, y] of [[760, 1000], [1224, 984], [1064, 1008], [944, 1064], [1112, 1064]]) assert.equal(banner('changed', x, y), SEA_BED, `${x},${y}`);
});

// --- The boot, the bell and the words -------------------------------------------------------------------

test('the kelp of U05 shows its boot until she takes it', () => {
  const d = createDriver(world, { room: U05, spawn: 'from_p6', startMode: 'play' });
  d.state.cityPhase = 'changed';
  const kelp = () => propsFor(worldModule.findEntity(d.state, world, U05 + '.kelp_drift'), d.state).map(({ name }) => name);
  assert.deepEqual(kelp(), ['kelp_drift']);
  walkThrough(d, U05 + '.kelp_drift');
  assert.ok(d.state.inventory.includes(N + 'left_boot'));
  assert.deepEqual(kelp(), ['kelp_drift_bare']);
  d.state.inventory = [];
  assert.deepEqual(kelp(), ['kelp_drift_bare'], 'and it does not come back once given away');

  const { canvas, cells } = getSpriteAtlas(PALETTES.underground);
  const yellow = (name) => {
    const { w, h } = SPRITES[name];
    const { x, y } = cells[name][0];
    const px = canvas.getContext('2d').getImageData(x, y, w, h).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (['217,169,58', '247,216,134', '138,100,48'].includes(px.slice(i, i + 3).join())) n++;
    return n;
  };
  assert.ok(yellow('kelp_drift') > 60);
  assert.equal(yellow('kelp_drift_bare'), 0);
});

test('the pier bell is there to ring once it has its clapper and somebody to wake', () => {
  const d = createDriver(world, { room: CITY, spawn: 'from_p1', startMode: 'play' });
  for (const flag of SEEN) d.state.flags[flag] = true;
  d.state.inventory.push(N + 'bell_clapper');
  const prompt = () => {
    const { reach: [[x, y]] } = worldModule.findEntity(d.state, world, C + 'pier_bell');
    Object.assign(d.state.cheryl, { x, y, facing: 'up' });
    d.tick();
    return d.state.ui.prompt;
  };
  assert.equal(prompt(), 'Examine Pier bell');
  use(d, N + 'bell_clapper', C + 'pier_bell');
  assert.equal(prompt(), 'Ring Pier bell');
  assert.match(walkThrough(d, C + 'pier_bell'), /All aboard/);
  assert.equal(prompt(), 'Examine Pier bell');
});

test('a mechanism that is finished with is there to look at, not to work', () => {
  const S = 'selenostat.';
  for (const [room, slug, working, before, after] of [
    [CITY, 'skylight_crank', 'Turn', {}, { flags: [N + 'p5_conservatory_open'] }],
    [CITY, 'zenith_mirror', 'Adjust', { phase: 'changed' }, { phase: 'changed', flags: [N + 'beam_c_locked'] }],
    [U05, 'intake_gear', 'Turn', { phase: 'changed' }, { phase: 'changed', flags: [S + 'sluice_gear_freed'] }],
    [S + 'u03', 'mirror_a', 'Rotate', {}, { flags: [S + 'act2_aux_power_on'] }],
    [S + 'u03', 'mirror_a', 'Rotate', {}, { phase: 'changed' }],
    [S + 'u03', 'mirror_b', 'Rotate', { phase: 'changed' }, { phase: 'changed', flags: [S + 'act3_optical_locked'] }],
    [S + 'u03', 'mirror_c', 'Rotate', { phase: 'changed' }, { phase: 'changed', flags: [S + 'act3_optical_locked'] }],
  ]) {
    const prompt = (setting) => {
      const state = play(room, {}, setting);
      const entity = worldModule.findEntity(state, world, `${room}.${slug}`);
      const [[x, y]] = entity.reach;
      Object.assign(state.cheryl, { x, y, facing: y > entity.y ? 'up' : 'down' });
      // The rosemary is over the crank until it is cut.
      state.flags[N + 'conservatory_vines_cut'] = true;
      step(state, world, {});
      return [state.ui.prompt, entity.name];
    };
    const [[ready, name], [solved]] = [prompt(before), prompt(after)];
    assert.deepEqual([ready, solved], [`${working} ${name}`, `Examine ${name}`]);
  }
});

test('the first look at a baffle says that it cannot be moved yet, on one page', () => {
  const [{ say }] = world.scripts['selenostat.baffle.look'];
  assert.match(say, /collars bolted solid to the rails for now/);
  assert.match(say, /^[\x20-\x7e]+$/);
  assert.ok(layout.wrapText(say, UI_LAYOUT.dialog.text.w).length <= UI_LAYOUT.dialog.lines);
});

test('three slips of the pen are put right, and Nina has her command', () => {
  const words = JSON.stringify(CONTENT.scripts);
  assert.match(words, /PLANE IT IN AUGUST/);
  assert.match(words, /nobody up there has noticed any of them/);
  assert.doesNotMatch(words, /PLAN IT IN AUGUST|nobody up here has noticed/);
  assert.deepEqual(CREDITS[CREDITS.findIndex(([, text]) => text === 'Nina') + 1], ['role', 'Captain of the Bell-Tower']);
  for (const [, text] of CREDITS) assert.ok(measureText(text) <= 232, text);
});
