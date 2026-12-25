// "The Beacon's Eye": the azimuth collimator as a stage (PZL-301, beam B).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createInput, keyDown, keyUp, takeIntents } from '../src/engine/input.js';
import { step } from '../src/engine/simulation.js';
import { STEP_BACK } from '../src/engine/stage-frame.js';
import { deserialize, serialize } from '../src/engine/state.js';
import * as layout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { configureRenderer, render } from '../src/gfx/renderer.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';
import { walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const world = worldModule.createWorld(CONTENT);
const MIRROR = 'calavero.belfry.azimuth_mirror';
const TUBE = 'calavero.belfry.speaking_tube';
const { beaconsEye: EYE, dialog: DIALOG, hud: HUD } = layout.UI_LAYOUT;

function belfry(input) {
  const d = createDriver(world, { room: 'calavero.belfry', spawn: 'from_r04', input, startMode: 'play' });
  d.state.cityPhase = 'changed';
  d.state.flags['calavero.tube_introduced'] = true;
  return d;
}
function atTheEye(input) {
  const d = belfry(input);
  assert.match(walkThrough(d, MIRROR), /AZIMUTH COLLIMATOR, MERIDIAN 1871/);
  assert.equal(d.state.script.stage.id, 'beacons_eye');
  return d;
}
const control = (d) => worldModule.controlValue(d.state, world, 'calavero.belfry_mirror');
const locked = (d) => d.state.flags['calavero.beam_b_locked'] === true;
const count = (d, id) => d.events.filter((event) => event.type === 'sfx' && event.id === id).length;
const middle = ({ x, y, w, h }) => ({ x: x + (w >> 1), y: y + (h >> 1) });

const WRONG = {
  1: 'Detent 1. Too far inland, First Mate! Two clicks seaward!',
  2: 'Detent 2. Warmer! One more click seaward!',
  4: 'Detent 4. Whoa, overshot into the bay! One click back landward!',
};

test('by keyboard alone: every detent, Nina on each wrong one, and the lock on detent 3', () => {
  const d = atTheEye('keyboard');
  for (const detent of [1, 2, 3, 4]) {
    if (detent > 1) {
      const turns = count(d, 'mirror_turn');
      d.tick({ move: { x: 1, y: 0 } });
      assert.equal(control(d), String(detent), 'written on the very tick');
      assert.equal(count(d, 'mirror_turn'), turns + 1);
      d.tick();
    }
    if (detent === 3) continue;
    d.sight(detent);
    assert.equal(d.state.screen.overlay, 'beacons_eye', 'the eyepiece stays up behind the line');
    assert.deepEqual(d.read(), [WRONG[detent]]);
    const { stage } = d.state.script;
    assert.deepEqual([stage.id, stage.data.detent, stage.data.pan], ['beacons_eye', detent, (detent - 1) * EYE.spacing]);
    assert.equal(control(d), String(detent));
    assert.ok(!locked(d));
    assert.equal(d.state.script.stack.length, 2, 'attempts do not pile up');
  }
  d.sight(3);
  assert.ok(locked(d));
  assert.deepEqual(d.read(), ['HOLD IT! Bullseye! The cyan beam just shot straight down the tower like a lighthouse!']);
  assert.deepEqual([d.state.mode, d.state.screen.overlay, control(d)], ['play', null, '3']);
  assert.deepEqual([count(d, 'beam_lock'), count(d, 'puzzle_solve')], [1, 1]);
  assert.match(walkThrough(d, MIRROR), /Locked on Detent 3 \(Harbor Horizon\)/);
  assert.equal(d.state.mode, 'play');
});

test('by taps alone: miss, sweep and lock', () => {
  const d = atTheEye('pointer');
  d.sight(1);
  assert.deepEqual(d.read(), [WRONG[1]]);
  d.sight(4);
  assert.deepEqual(d.read(), [WRONG[4]]);
  d.sight(3);
  assert.match(d.read().join(' '), /Bullseye/);
  assert.ok(locked(d));
  assert.equal(d.state.mode, 'play');
});

for (const input of ['keyboard', 'pointer']) {
  test(`stepping back leaves the mirror where it is, and the tube agrees, by ${input}`, () => {
    for (const [detent, words] of [[2, /harbor roofs/], [4, /annoying a cloud/], [1, /laundry/]]) {
      const d = atTheEye(input);
      if (detent === 1) d.sweep(2);
      d.sweep(detent);
      d.stepBack();
      d.read();
      assert.deepEqual([d.state.mode, d.state.screen.overlay, control(d)], ['play', null, String(detent)]);
      assert.equal(deserialize(d.save, world).controls['calavero.belfry_mirror'], String(detent), 'saved');
      assert.match(walkThrough(d, TUBE), words);
      walkThrough(d, MIRROR);
      assert.equal(d.state.script.stage.data.detent, detent, 'and it opens there again');
    }
  });
}

test('keys held on the way in neither turn nor lock', () => {
  const d = belfry('keyboard');
  d.interact(MIRROR);
  const input = createInput();
  const frame = () => step(d.state, world, takeIntents(input));
  keyDown(input, { code: 'ArrowRight' });
  for (let i = 0; !d.state.script.stage; i++) {
    assert.ok(i < 60, 'the stage opens');
    keyDown(input, { code: 'KeyZ' });
    frame();
    keyUp(input, 'KeyZ');
  }
  for (let i = 0; i < 20; i++) {
    keyDown(input, { code: 'KeyZ' });
    frame();
    keyUp(input, 'KeyZ');
  }
  for (let i = 0; i < 60; i++) frame();
  assert.deepEqual([d.state.script.stage.id, d.state.script.stage.data.detent], ['beacons_eye', 1]);
  keyUp(input, 'ArrowRight');
  keyDown(input, { code: 'ArrowRight' });
  frame();
  assert.equal(control(d), '2', 'a fresh press turns it');
});

test('a double tap on Nina\'s line does not lock the same wrong detent again', () => {
  const d = atTheEye('pointer');
  d.sight(1);
  d.read();
  d.clickRect(EYE.eye);
  assert.equal(d.state.script.stage?.id, 'beacons_eye');
});

test('the mirror stops at both ends, and the view eases by whole pixels', () => {
  const d = atTheEye('keyboard');
  d.tap(-1, 0);
  assert.equal(control(d), '1');
  assert.equal(count(d, 'mirror_turn'), 0);
  const pans = [];
  d.tick({ move: { x: 1, y: 0 } });
  for (let i = 0; i < 40; i++) {
    pans.push(d.state.script.stage.data.pan);
    d.tick();
  }
  assert.ok(pans.every(Number.isInteger));
  assert.ok(pans.every((pan, i) => i === 0 || pan >= pans[i - 1]));
  assert.ok(new Set(pans).size > 8, 'it slides');
  assert.equal(pans.at(-1), EYE.spacing);
  d.sweep(4);
  const turns = count(d, 'mirror_turn');
  d.tap(1, 0);
  assert.deepEqual([control(d), count(d, 'mirror_turn')], ['4', turns]);
});

test('every target is big enough to tap, on screen, and the glass is clear of Nina and of mute', () => {
  const targets = [EYE.eye, EYE.left.hit, EYE.right.hit, STEP_BACK];
  for (const { x, y, w, h } of targets) {
    assert.ok(w >= 24 && h >= 24 && x >= 0 && y >= 0 && x + w <= VIEW_W && y + h <= VIEW_H);
  }
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  targets.forEach((a, i) => targets.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b))));
  assert.ok(EYE.eye.y + EYE.eye.h <= DIALOG.name.y && EYE.scale.y + EYE.scale.h <= DIALOG.name.y);
  assert.ok(!overlap(EYE.eye, HUD.mute));
  const d = atTheEye('pointer');
  d.clickRect(HUD.mute);
  assert.equal(d.state.script.stage.data.detent, 1, 'mute is not the seaward wheel');
});

test('all four detents draw at 1x, each its own picture, without touching the state', () => {
  const d = atTheEye('keyboard');
  const { ctx } = createSurface(VIEW_W, VIEW_H);
  const draw = () => {
    const before = serialize(d.state);
    render(ctx, d.state, world);
    assert.equal(serialize(d.state), before);
    return Buffer.from(ctx.getImageData(0, 0, VIEW_W, VIEW_H).data);
  };
  const pixel = (data, x, y) => [...data.subarray((y * VIEW_W + x) * 4, (y * VIEW_W + x) * 4 + 3)];
  const at = middle(EYE.eye);
  const glasses = [];
  for (const detent of [1, 2, 3, 4]) {
    d.sweep(detent);
    d.idle(40);
    const data = draw();
    assert.ok(data.equals(draw()), 'the same tick is the same picture');
    glasses.push(data.subarray(EYE.eye.y * VIEW_W * 4, (EYE.eye.y + EYE.eye.h) * VIEW_W * 4).toString('base64'));
    if (detent === 3) {
      // The three strokes on the stone stand directly below the three ticks on the bezel.
      for (const x of [-7, -1, 5]) {
        const [tick, stroke, beside] = [pixel(data, at.x + x, EYE.eye.y - 5), pixel(data, at.x + x, at.y), pixel(data, at.x + x - 1, at.y)];
        assert.deepEqual(tick, [0xc4, 0xfb, 0xff], 'lit when lined up');
        assert.notDeepEqual(stroke, beside);
      }
    }
    d.idle(9);
    assert.ok(!data.equals(draw()), 'and it moves');
  }
  assert.equal(new Set(glasses).size, 4);

  // The same glass stays up, unmoved, while Nina speaks.
  d.sight(4);
  draw();
  d.sight(3);
  draw();
  assert.ok(locked(d));
});
