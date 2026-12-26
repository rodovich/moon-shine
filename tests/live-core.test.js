// "The Live Core": the Vernier Console as a stage (PZL-304), and the King Tide that answers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createInput, keyDown, keyUp, takeIntents } from '../src/engine/input.js';
import {
  BANDS, CALM_GUARD, CALM_HOLD, CORE_RINGS, CORE_WINDOW, DIAL, RING_TABS, SOLVE_SFX_DELAY, SURGE_FLAG, SURGE_SFX_DELAY, SURGE_TICKS, TURN_LEFT, TURN_RIGHT, TIDE, canTurn,
} from '../src/engine/live-core.js';
import { step } from '../src/engine/simulation.js';
import { HINT_BAR, STEP_BACK } from '../src/engine/stage-frame.js';
import { deserialize, serialize } from '../src/engine/state.js';
import * as layout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { measureText } from '../src/gfx/font.js';
import { CAPTION, RED_ZONE, bobAt, captionFor, hintFor } from '../src/gfx/live-core.js';
import { configureRenderer, render } from '../src/gfx/renderer.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';
import { U07, openConsole, walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const world = worldModule.createWorld(CONTENT);
const ALIGNED = 'selenostat.vernier_aligned';
const TARGETS = CORE_RINGS.map(({ stops, target }) => stops[target]);
const LOCK_SFX = CORE_RINGS.map(({ lockSfx }) => lockSfx);

function inCore(input, controls = {}) {
  const d = createDriver(world, { room: U07, input, startMode: 'play' });
  d.state.cityPhase = 'changed';
  for (const slug of ['act3_optical_locked', 'act3_acoustic_locked', 'act3_hydraulic_locked', 'core_iris_open', 'u07_entered']) {
    d.state.flags[`selenostat.${slug}`] = true;
  }
  Object.assign(d.state.controls, controls);
  return d;
}
function atTheRings(input, controls) {
  const d = inCore(input, controls);
  openConsole(d);
  assert.equal(d.state.script.stage.id, 'live_core');
  d.idle(25); // past the guard on the way in
  return d;
}
const data = (d) => d.state.script.stage.data;
const values = (d) => CORE_RINGS.map(({ id }) => worldModule.controlValue(d.state, world, id));
const count = (d, id) => d.events.filter((event) => event.type === 'sfx' && event.id === id).length;

test('the rings have the same stops and defaults as their controls', () => {
  for (const { id, stops, start, target } of CORE_RINGS) {
    assert.deepEqual(world.controls[id], { ...world.controls[id], default: stops[start], domain: stops });
    assert.equal(stops.length, 5);
    assert.notEqual(start, target);
  }
  assert.deepEqual(TARGETS, ['34 DEG SW', 'III-I-IV', '40 BAR']);
});

for (const input of ['keyboard', 'pointer']) {
  test(`by ${input} alone: three rings, one surge on the second, and out to the lever`, () => {
    const d = atTheRings(input);
    assert.deepEqual([data(d).locked, data(d).tide, data(d).calm], [[false, false, false], TIDE.rest, null]);

    d.setRing(0, TARGETS[0]);
    assert.deepEqual(data(d).locked, [true, false, false]);
    assert.deepEqual([count(d, LOCK_SFX[0]), count(d, 'wrongness_thrum'), data(d).surge], [1, 0, null]);
    d.idle(20);
    assert.equal(data(d).tide, TIDE.one, 'one ring only lifts the sea');

    d.setRing(1, TARGETS[1]);
    assert.deepEqual(data(d).locked, [true, true, false]);
    assert.deepEqual([count(d, LOCK_SFX[1]), count(d, 'wrongness_thrum')], [1, 1]);
    assert.ok(data(d).surge !== null && data(d).tide > TIDE.one);
    assert.equal(captionFor(data(d)), 'Sea-gates shudder -- they hold!');
    d.idle(SURGE_TICKS);
    assert.equal(data(d).surge, null, 'it is brief');
    d.idle(TIDE.peak - TIDE.high);
    assert.equal(data(d).tide, TIDE.high, 'and the water stays up');
    assert.ok(TIDE.high / 100 <= RED_ZONE - 0.05, 'plainly short of the red');
    for (let i = 0; i < 2000; i++) {
      d.idle(1);
      assert.equal(data(d).tide, TIDE.high, 'it does not creep, however long she takes');
    }
    assert.deepEqual([data(d).calm, d.state.mode], [null, 'script'], 'no clock runs out');

    d.setRing(2, TARGETS[2]);
    assert.ok(data(d).calm !== null);
    assert.deepEqual([count(d, LOCK_SFX[2]), count(d, 'puzzle_solve'), count(d, 'wrongness_thrum')], [1, 1, 1]);
    assert.equal(d.state.flags[ALIGNED], undefined, 'not until the stage is done');
    const lines = d.read().join(' ');
    assert.match(lines, /Phase-Lock Lever has let go/);
    assert.equal(d.state.flags[ALIGNED], true);
    assert.deepEqual(values(d), TARGETS);
    d.tick();
    assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.ui.focusTarget], ['play', null, U07 + '.phaselock_lever']);
  });

  test(`stepping back by ${input} keeps every ring where it was, and the sea is not heard twice`, () => {
    const d = atTheRings(input);
    d.setRing(1, 'III-I-IV');
    d.setRing(2, '40 BAR');
    d.setRing(0, '22 DEG SW');
    d.stepBack();
    d.read();
    const kept = ['22 DEG SW', 'III-I-IV', '40 BAR'];
    assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.flags[ALIGNED]], ['play', null, undefined]);
    assert.deepEqual(values(d), kept);
    const saved = deserialize(d.save, world);
    assert.deepEqual(CORE_RINGS.map(({ id }) => saved.controls[id]), kept, 'saved');
    assert.equal(saved.flags[SURGE_FLAG], true);

    openConsole(d);
    d.idle(25);
    assert.deepEqual([data(d).at, data(d).locked, data(d).selected, data(d).tide], [[0, 3, 1], [false, true, true], 0, TIDE.high]);
    d.setRing(1, 'IV-I-III');
    d.setRing(1, 'III-I-IV');
    assert.equal(count(d, 'wrongness_thrum'), 1);
    d.read();
    assert.equal(d.state.flags[ALIGNED], true);
  });
}

test('the whole dial answers taps: rings and tabs to pick, wheels to turn, the window to check', () => {
  const d = atTheRings('pointer');
  for (const i of [2, 1, 0]) {
    const [inner, outer] = BANDS[i];
    const r = (inner + outer) / 2;
    for (const angle of [0.3, 2, 4]) {
      d.clickRect(RING_TABS[(i + 1) % 3]);
      d.click(Math.round(DIAL.x + Math.cos(angle) * r), Math.round(DIAL.y + Math.sin(angle) * r));
      assert.equal(data(d).selected, i);
    }
    d.clickRect(RING_TABS[i]);
    assert.equal(data(d).selected, i);
  }
  d.clickRect(TURN_LEFT);
  assert.equal(values(d)[0], '40 DEG SW');
  d.clickRect(TURN_RIGHT);
  assert.equal(values(d)[0], '46 DEG SW');
  d.clickRect(CORE_WINDOW);
  assert.match(captionFor(data(d)), /OPTICAL is still off its line/);
  assert.equal(count(d, 'ui_cancel'), 1);
  d.clickRect(layout.UI_LAYOUT.hud.mute);
  assert.deepEqual([data(d).selected, values(d)[0]], [0, '46 DEG SW'], 'mute turns nothing');
});

test('keys stop at both ends, and Z too soon only points at a ring that is off', () => {
  const d = atTheRings('keyboard');
  d.tap(0, -1);
  assert.equal(data(d).selected, 0);
  for (let i = 0; i < 4; i++) d.tap(0, 1);
  assert.equal(data(d).selected, 2);
  for (let i = 0; i < 6; i++) d.tap(-1, 0);
  assert.equal(values(d)[2], '30 BAR');
  assert.equal(count(d, 'mirror_turn'), 3);
  d.setRing(2, '40 BAR');
  d.press('interact');
  assert.equal(data(d).selected, 0, 'from a ring that is true to one that is not');
  assert.deepEqual([d.state.mode, data(d).calm], ['script', null]);
});

test('the King Tide climbs a hundredth at a time: 45, 68, red at 92 for the shudder, and calm after the third', () => {
  const d = atTheRings('keyboard');
  const seen = [];
  const watch = (done, moves = () => ({})) => {
    for (let i = 0; !done(); i++) {
      assert.ok(i < 600);
      const before = data(d).tide;
      d.tick(moves(i));
      if (!d.state.script.stage) break;
      assert.ok(Math.abs(data(d).tide - before) <= 1, `from ${before} to ${data(d).tide}`);
      seen.push(data(d).tide);
    }
  };
  /** Presses one direction, letting go in between. */
  const turnTo = (stop, x) => watch(() => data(d).at[data(d).selected] === stop, (i) => (i % 2 ? {} : { move: { x, y: 0 } }));
  const down = () => { d.tick({ move: { x: 0, y: 1 } }); d.tick(); };
  assert.equal(data(d).tide, 45);
  turnTo(2, -1);
  watch(() => data(d).tide === 68);
  down();
  turnTo(3, 1);
  watch(() => data(d).tide === 92);
  assert.ok(data(d).surge !== null, 'at its height while the gates still shudder');
  watch(() => data(d).surge === null);
  down();
  turnTo(1, -1);
  watch(() => data(d).calm !== null);
  watch(() => data(d).tide === TIDE.calm);
  assert.ok(data(d).calm < CALM_HOLD, 'before it goes on by itself');
  assert.equal(Math.max(...seen), 92);
});

test('a turning arrow is dark where its ring has no stop left, and both are once it is calm', () => {
  const d = atTheRings('keyboard');
  const { ctx } = createSurface(VIEW_W, VIEW_H);
  const lit = ({ x, y, w, h }) => {
    render(ctx, d.state, world);
    const px = ctx.getImageData(x + (w >> 1) - 5, y + (h >> 1) - 1, 10, 1).data;
    return [...px].some((_, i) => i % 4 === 0 && px[i] === 255 && px[i + 1] > 230);
  };
  const arrows = () => [lit(TURN_LEFT), lit(TURN_RIGHT)];
  for (const [ring, { stops, start }] of CORE_RINGS.entries()) {
    while (data(d).selected !== ring) d.tap(0, 1);
    assert.deepEqual(arrows(), [start > 0, start < 4], `ring ${ring} at its default`);
    // The order keeps the rings off their marks, so that nothing surges or calms.
    for (const stop of [0, 4, ring === 0 ? 1 : 2]) {
      d.setRing(ring, stops[stop]);
      assert.deepEqual(arrows(), [stop > 0, stop < 4], `ring ${ring} at stop ${stop}`);
      assert.deepEqual([canTurn(data(d), -1), canTurn(data(d), 1)], arrows());
    }
  }
  CORE_RINGS.forEach((_, i) => d.setRing(i, TARGETS[i]));
  d.until(() => data(d).calm !== null, undefined, 'calm');
  assert.deepEqual(arrows(), [false, false]);
});

test('a ring swept past its mark does not lock on the way', () => {
  const d = atTheRings('keyboard', { 'selenostat.vernier_outer': '34 DEG SW' });
  const { target } = CORE_RINGS[2];
  d.setRing(2, '60 BAR');
  d.events.length = 0;
  while (data(d).selected !== 2) d.tap(0, 1);
  for (let i = 0; i < 3; i++) d.tap(-1, 0);
  d.idle(30);
  assert.equal(data(d).at[2], target - 1);
  assert.deepEqual([count(d, LOCK_SFX[2]), count(d, 'wrongness_thrum')], [0, 0]);
});

test('the third ring waits for the gates, then calms the pendulum, and goes on by itself or by a press', () => {
  const almost = { 'selenostat.vernier_outer': '34 DEG SW', 'selenostat.vernier_middle': 'I-III-IV' };
  for (const how of ['alone', 'press', 'cancel']) {
    const d = atTheRings('keyboard', almost);
    d.setRing(1, 'III-I-IV');
    d.setRing(2, '40 BAR');
    assert.ok(data(d).locked.every(Boolean) && data(d).calm === null && data(d).surge !== null, 'still shaking');
    d.until(() => data(d).calm !== null, undefined, 'calm');
    if (how === 'press') {
      d.press('interact');
      assert.ok(d.state.script.stage, 'a press too soon cuts nothing short');
      d.idle(CALM_GUARD);
      d.press('interact');
    } else if (how === 'cancel') d.press('cancel');
    else {
      d.idle(CALM_HOLD - 1);
      assert.ok(d.state.script.stage);
      d.tick();
    }
    assert.equal(d.state.script.stage, null, how);
    d.read();
    assert.equal(d.state.flags[ALIGNED], true, how);
  }
});

test('once calm it can be looked at again, and nothing can be put out of step', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = atTheRings(input);
    d.read();
    openConsole(d);
    assert.deepEqual([data(d).review, data(d).calm !== null], [true, true]);
    d.idle(400);
    if (input === 'keyboard') d.tap(1, 0);
    assert.deepEqual(values(d), TARGETS);
    d.stepBack();
    d.read();
    assert.deepEqual([d.state.mode, d.state.flags[ALIGNED]], ['play', true]);
    assert.match(walkThrough(d, U07 + '.lunar_ephemeris'), /OPTICAL: STEADY\. ACOUSTIC: STEADY\. HYDRAULIC: STEADY\./);
  }
});

test('keys held on the way in neither turn a ring nor check it', () => {
  const d = inCore('keyboard');
  d.interact(U07 + '.vernier_console');
  const input = createInput();
  const frame = () => step(d.state, world, takeIntents(input));
  keyDown(input, { code: 'ArrowLeft' });
  for (let i = 0; !d.state.script.stage; i++) {
    assert.ok(i < 60, 'the stage opens');
    keyDown(input, { code: 'KeyZ' });
    frame();
    keyUp(input, 'KeyZ');
  }
  for (let i = 0; i < 60; i++) frame();
  assert.equal(values(d)[0], '46 DEG SW');
  keyUp(input, 'ArrowLeft');
  keyDown(input, { code: 'ArrowLeft' });
  frame();
  assert.equal(values(d)[0], '40 DEG SW', 'a fresh press turns it');
});

test('every target is big enough to tap, on screen, and clear of the others and of mute', () => {
  const dial = { x: DIAL.x - BANDS[0][1], y: DIAL.y - BANDS[0][1], w: BANDS[0][1] * 2, h: BANDS[0][1] * 2 };
  const targets = [STEP_BACK, TURN_LEFT, TURN_RIGHT, ...RING_TABS, dial, layout.UI_LAYOUT.hud.mute];
  for (const { x, y, w, h } of targets) {
    assert.ok(w >= 22 && h >= 22 && x >= 0 && y >= 0 && x + w <= VIEW_W && y + h <= VIEW_H);
  }
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  targets.forEach((a, i) => targets.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b), JSON.stringify([a, b]))));
});

test('every caption is printable ASCII and fits its plate', () => {
  const base = { at: [0, 0, 0], selected: 0, nudge: 0, surge: null, calm: null };
  const captions = [captionFor({ ...base, surge: 1 }), captionFor({ ...base, calm: 1 })];
  CORE_RINGS.forEach(({ stops }, selected) => {
    captions.push(captionFor({ ...base, selected, nudge: 1 }));
    stops.forEach((_, stop) => captions.push(captionFor({ ...base, selected, at: [stop, stop, stop] })));
  });
  for (const text of captions) {
    assert.doesNotMatch(text, /[^\x20-\x7e]/);
    assert.ok(measureText(text) <= CAPTION.w - 8, text);
  }
  for (const wheel of [TURN_LEFT, TURN_RIGHT]) {
    assert.ok(CAPTION.x >= wheel.x + wheel.w || CAPTION.x + CAPTION.w <= wheel.x, 'clear of the wheels');
  }
});

test('the pendulum keeps inside its window at any wobble, and orbits smoothly once it is calm', () => {
  for (let tick = 0; tick < 2000; tick++) {
    for (const wobble of [0, 0.3, 0.6, 1]) assert.ok(Math.hypot(...bobAt(tick, wobble)) < 23, `${tick} ${wobble}`);
    const [[ax, ay], [bx, by]] = [bobAt(tick, 0), bobAt(tick + 1, 0)];
    assert.ok(Math.hypot(ax - bx, ay - by) < 2.5, `calm at ${tick}`);
  }
});

test('hunting, surging and calm each draw their own picture, opaque, the same every time, and leave the state alone', () => {
  const d = atTheRings('keyboard');
  const { ctx } = createSurface(VIEW_W, VIEW_H);
  const draw = () => {
    const before = serialize(d.state);
    render(ctx, d.state, world);
    assert.equal(serialize(d.state), before);
    return Buffer.from(ctx.getImageData(0, 0, VIEW_W, VIEW_H).data);
  };
  const near = (px, [x, y], reach) => {
    let cyan = 0, amber = 0;
    for (let yy = y - reach; yy <= y + reach; yy++) {
      for (let xx = x - reach; xx <= x + reach; xx++) {
        const i = (yy * VIEW_W + xx) * 4;
        if (px[i + 2] > px[i] + 40 && px[i + 1] > 90) cyan++;
        if (px[i] > px[i + 2] + 80) amber++;
      }
    }
    return { cyan, amber };
  };
  const crown = [DIAL.x, DIAL.y - 40]; // of the spirit level
  const pictures = [draw()];
  assert.ok(pictures[0].equals(draw()), 'the same tick is the same picture');
  assert.equal(near(pictures[0], crown, 3).cyan, 0);
  d.setRing(0, TARGETS[0]);
  d.setRing(1, TARGETS[1]);
  pictures.push(draw());
  assert.ok(data(d).surge !== null);
  d.idle(SURGE_TICKS);
  d.setRing(2, TARGETS[2]);
  d.idle(60);
  assert.ok(data(d).calm !== null);
  pictures.push(draw());
  assert.ok(near(pictures[2], crown, 3).cyan > 20, 'the bubble is cyan at the crown');
  assert.equal(new Set(pictures.map((p) => p.toString('base64'))).size, 3);
  for (const picture of pictures) for (let i = 3; i < picture.length; i += 4) if (picture[i] !== 255) assert.fail('a hole');
});

test('by pointer the hint strip never names a key, from the first ring until the pendulum has settled and it closes', () => {
  const d = atTheRings('pointer');
  const { ctx } = createSurface(VIEW_W, VIEW_H);
  const strip = (inputMode) => {
    render(ctx, { ...d.state, ui: { ...d.state.ui, inputMode } }, world);
    return Buffer.from(ctx.getImageData(HINT_BAR.x, HINT_BAR.y, HINT_BAR.w, HINT_BAR.h).data);
  };
  const [turning, going] = [hintFor({ calm: null, review: false }, true), hintFor({ calm: 0, review: false }, true)];
  const drawn = new Map(); // the strip as drawn for each thing it says
  let ticks = 0;
  const watch = () => {
    assert.equal(d.state.ui.inputMode, 'pointer');
    const hint = hintFor(data(d), true);
    assert.doesNotMatch(hint, /\bZ\b|\bEsc\b|check/);
    if (ticks++ % 8 && drawn.has(hint)) return;
    const own = strip('pointer');
    assert.ok(!own.equals(strip('keyboard')), `not the strip for keys: ${hint}`);
    if (drawn.has(hint)) assert.ok(own.equals(drawn.get(hint)), hint);
    drawn.set(hint, own);
  };
  watch();
  TARGETS.forEach((target, i) => { d.setRing(i, target); if (d.state.script.stage) watch(); });
  while (d.state.script.stage) { watch(); d.tick(); }
  assert.deepEqual([...drawn.keys()], [turning, going]);
  assert.ok(ticks > CALM_HOLD, `${ticks} ticks watched`);
});

test('the second ring lockSfx fires cleanly before wrongness_thrum instead of on the same tick', () => {
  const d = atTheRings('keyboard', { 'selenostat.vernier_outer': '34 DEG SW' });
  while (data(d).selected !== 1) d.tap(0, 1);
  let lockTick = null;
  let thrumTick = null;
  for (let i = 0; i < 3; i++) d.tap(1, 0);
  for (let i = 0; i < 60 && (lockTick === null || thrumTick === null); i++) {
    const events = d.tick();
    if (events.some((e) => e.type === 'sfx' && e.id === LOCK_SFX[1])) lockTick = d.state.tick;
    if (events.some((e) => e.type === 'sfx' && e.id === 'wrongness_thrum')) thrumTick = d.state.tick;
  }
  assert.ok(lockTick !== null && thrumTick !== null);
  assert.equal(thrumTick - lockTick, SURGE_SFX_DELAY);
});

test('stepping back during the 2nd-ring surge delay does not suppress wrongness_thrum on reopen', () => {
  const d = atTheRings('keyboard', { 'selenostat.vernier_outer': '34 DEG SW' });
  while (data(d).selected !== 1) d.tap(0, 1);
  for (let i = 0; i < 3; i++) d.tap(1, 0);
  // Wait just until the 2nd ring locks and starts the surge delay, then immediately step back before wrongness_thrum.
  d.until(() => data(d).surge !== null, undefined, 'surge delay starts');
  assert.equal(count(d, 'wrongness_thrum'), 0);
  assert.equal(d.state.flags[SURGE_FLAG], undefined, 'SURGE_FLAG is not set before wrongness_thrum fires');
  d.stepBack();
  d.read();
  assert.equal(d.state.flags[SURGE_FLAG], undefined, 'stepping back mid-delay leaves SURGE_FLAG unset');

  // Reopening the console lets the sea-gates shudder fire and then records SURGE_FLAG.
  openConsole(d);
  d.idle(SURGE_SFX_DELAY + 5);
  assert.equal(count(d, 'wrongness_thrum'), 1, 'wrongness_thrum still fires after reopening');
  assert.equal(d.state.flags[SURGE_FLAG], true, 'SURGE_FLAG is set once wrongness_thrum fires');
});

test('locking the third ring separates lockSfx and puzzle_solve onto distinct ticks', () => {
  const d = atTheRings('keyboard', { 'selenostat.vernier_outer': '34 DEG SW', 'selenostat.vernier_middle': 'III-I-IV' });
  // Let the 2nd-ring surge complete first so the 3rd ring enters calm immediately upon locking.
  d.idle(SURGE_TICKS + 10);
  assert.equal(data(d).surge, null);
  while (data(d).selected !== 2) d.tap(0, 1);
  let lockTick = null;
  let solveTick = null;
  for (let i = 0; i < 2; i++) d.tap(-1, 0);
  for (let i = 0; i < 60 && (lockTick === null || solveTick === null); i++) {
    const events = d.tick();
    if (events.some((e) => e.type === 'sfx' && e.id === LOCK_SFX[2])) lockTick = d.state.tick;
    if (events.some((e) => e.type === 'sfx' && e.id === 'puzzle_solve')) solveTick = d.state.tick;
  }
  assert.ok(lockTick !== null && solveTick !== null);
  assert.equal(solveTick - lockTick, SOLVE_SFX_DELAY);
});

test('the fisherman and Aldo notice the gates once the tide is leaning on them, and not before', () => {
  for (const [who, words] of [['calavero.fisherman', /trickle by the outer wall/], ['calavero.aldo', /a forty-third/]]) {
    for (const leaning of [false, true]) {
      const d = createDriver(world, { room: 'calavero.city', spawn: 'from_p3', startMode: 'play' });
      d.state.cityPhase = 'changed';
      for (const flag of ['calavero.arrival_seen', 'calavero.changed_reveal_seen', 'calavero.first_descent_seen']) d.state.flags[flag] = true;
      if (leaning) d.state.flags['selenostat.tide_leaning'] = true;
      const { reach: [[x, y]] } = worldModule.findEntity(d.state, world, who);
      Object.assign(d.state.cheryl, { x, y });
      const text = walkThrough(d, who);
      assert.equal(words.test(text), leaning, text);
      assert.doesNotMatch(text, /minutes left|hurry/);
    }
  }
});
