import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { cameraFor, createWorld } from '../src/engine/world.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { UI_LAYOUT, choiceRects } from '../src/engine/ui-layout.js';
import { testContent } from './helpers/fixture.js';

/** Start `steps` as a script in play mode. `more` adds scripts by id. */
function play(steps, more = {}, opts = {}) {
  const content = testContent();
  Object.assign(content.scripts, { 'lab.test': steps }, more);
  const world = createWorld(content);
  const state = createState(world, { startMode: 'play', ...opts });
  const events = [];
  startScript({ state, world, events }, 'lab.test');
  const run = {
    world,
    state,
    events,
    tick: (intents = {}) => events.push(...step(run.state, world, intents)),
    ticks: (n) => { for (let i = 0; i < n; i++) run.tick(); },
    /** Ticks until the script ends. */
    finish(limit = 2000) {
      let n = 0;
      for (; run.state.script; n++) {
        assert.ok(n < limit, 'script ends');
        run.tick();
      }
      return n;
    },
  };
  return run;
}
const confirm = { interact: true };
const clickOn = (r) => ({ click: { x: r.x + 3, y: r.y + 3 } });

test('say types itself out; the first confirm completes it and the second moves on', () => {
  const run = play([{ say: 'Hello there, moon.' }, { set: 'lab.after' }]);
  const { dialog } = run.state.script;
  assert.equal(run.state.mode, 'script');
  assert.deepEqual([dialog.shown, dialog.done, dialog.by, dialog.portrait], [0, false, null, 'cheryl']);
  run.ticks(5);
  assert.equal(dialog.shown, 5);
  assert.ok(run.events.some((e) => e.type === 'blip'));
  run.tick(confirm);
  assert.deepEqual([dialog.shown, dialog.done], [18, true]);
  assert.ok(!run.state.flags['lab.after']);
  run.tick(confirm);
  assert.equal(run.state.flags['lab.after'], true);
  assert.equal(run.state.mode, 'play');
  assert.equal(run.events.at(-1).type, 'save');
});

test('clicking anywhere but the speaker button also advances a line', () => {
  const run = play([{ say: 'One.' }, { say: 'Two.' }]);
  run.tick(clickOn(UI_LAYOUT.hud.mute));
  assert.equal(run.state.script.dialog.done, false);
  run.tick(clickOn(UI_LAYOUT.dialog.box));
  run.tick({ click: { x: 10, y: 50 } });
  assert.deepEqual(run.state.script.dialog.lines, ['Two.']);
});

test('long lines wrap by whole words into pages of three', () => {
  const text = Array(60).fill('barnacle').join(' ');
  const run = play([{ say: text, by: 'lab.pat' }]);
  const { dialog } = run.state.script;
  assert.deepEqual([dialog.name, dialog.portrait, dialog.voice], ['Pat', 'pat', 'low']);
  assert.ok(dialog.pages.length > 1);
  assert.ok(dialog.pages.every((p) => p.length <= 3));
  assert.equal(dialog.pages.flat().join(' '), text);
  assert.equal(dialog.more, true);
  run.tick(confirm);
  run.tick(confirm);
  assert.deepEqual([dialog.page, dialog.shown], [1, 0]);
});

test('a timed line shows in full, ignores confirms and lasts exactly its ticks', () => {
  const run = play([{ say: '...Right. So much for a quiet afternoon.', ticks: 30 }, { set: 'lab.after' }]);
  const { shown, total, done } = run.state.script.dialog;
  assert.deepEqual([shown, done], [total, true], 'whole from the first tick');
  for (let i = 0; i < 29; i++) run.tick(confirm);
  assert.ok(run.state.script.dialog);
  run.tick();
  assert.equal(run.state.script, null);
});

test('choices work by keyboard, honour when, and remember only the picked branch', () => {
  const steps = testContent().scripts['lab.pat.talk'];
  const run = play(steps);
  run.tick(confirm);
  run.tick(confirm);
  const { choice, dialog } = run.state.script;
  assert.deepEqual(choice.options.map((o) => o.text), ['(Tea)', '(Coffee)', '(Leave)']);
  assert.ok(dialog, 'the question stays on screen');
  run.tick({ move: { x: 0, y: 1 } });
  run.tick({ move: { x: 0, y: 1 } });
  assert.equal(choice.cursor, 1, 'holding a direction moves once');
  run.tick(confirm);
  assert.equal(run.state.flags['lab.drink'], 'coffee');
  assert.equal(run.state.flags['lab.pat_met'], true, 'continues after the choice');
  assert.equal(run.state.script, null);
});

test('choices work by click, and clicks elsewhere do not pick', () => {
  const run = play(testContent().scripts['lab.pat.talk']);
  run.tick(confirm);
  run.tick(confirm);
  run.tick({ click: { x: 5, y: 60 } });
  assert.ok(run.state.script.choice);
  run.tick(clickOn(choiceRects(run.state)[0]));
  assert.equal(run.state.flags['lab.drink'], 'tea');
  assert.deepEqual(run.state.script.dialog.lines, ['Good.']);
});

test('cancel takes the option marked for it, and end stops the whole script', () => {
  const run = play([{ run: 'lab.pat.talk' }, { set: 'lab.never' }]);
  run.tick(confirm);
  run.tick(confirm);
  run.tick({ cancel: true });
  assert.equal(run.state.script, null);
  assert.deepEqual(run.state.flags, {});
});

test('ten choices fit on screen in a grid that all four directions cross', () => {
  const options = Array.from({ length: 10 }, (_, i) => ({ text: String(i), then: [{ set: 'lab.digit', value: i }] }));
  const run = play([{ choice: options }]);
  const rects = choiceRects(run.state);
  assert.ok(rects.every((r) => r.y >= 0 && r.h >= 20 && r.y + r.h <= UI_LAYOUT.dialog.name.y));
  run.tick({ move: { x: 0, y: 1 } });
  run.tick();
  run.tick({ move: { x: 1, y: 0 } });
  run.tick(confirm);
  assert.equal(run.state.flags['lab.digit'], 3);
});

test('branches nest, and scripts resume in the right place afterwards', () => {
  const push = (n) => ({ writeControls: [{ id: 'lab.gauge_a', delta: n }] });
  const run = play([
    { if: { flag: 'lab.no' }, then: [push(50)] },
    { if: { not: { flag: 'lab.no' } }, then: [
      { if: { flag: 'lab.no' }, then: [push(50)], else: [push(1), { run: 'lab.sub' }, push(4)] },
      push(8),
    ] },
    push(16),
  ], { 'lab.sub': [push(2), { if: { flag: 'lab.no' }, then: [] }] });
  assert.equal(run.state.controls['lab.gauge_a'], 40 + 1 + 2 + 4 + 8 + 16);
});

test('flags hold true, numbers or strings, and equals compares them', () => {
  const run = play([
    { set: 'lab.a' }, { set: 'lab.n', value: 3 }, { set: 'lab.s', value: 'mid' }, { set: 'lab.zero', value: 0 },
    { set: 'lab.gone' }, { unset: 'lab.gone' },
    { if: { all: [{ flag: 'lab.n', equals: 3 }, { flag: 'lab.s', equals: 'mid' }, { flag: 'lab.zero', equals: 0 }] },
      then: [{ set: 'lab.ok' }] },
    { if: { any: [{ flag: 'lab.n', equals: 4 }, { flag: 'lab.zero' }] }, then: [{ set: 'lab.bad' }] },
  ]);
  assert.deepEqual(run.state.flags, { 'lab.a': true, 'lab.n': 3, 'lab.s': 'mid', 'lab.zero': 0, 'lab.ok': true });
});

test('control writes apply together or not at all', () => {
  const shift = (n) => ({
    writeControls: [{ id: 'lab.gauge_a', delta: n }, { id: 'lab.gauge_b', delta: -n }],
    else: [{ set: 'lab.limit' }],
  });
  const run = play([shift(50), shift(30), { writeControls: [{ id: 'lab.dial', value: 'center' }] },
    { if: { control: 'lab.dial', equals: 'center' }, then: [{ set: 'lab.centered' }] }]);
  assert.deepEqual(run.state.controls, { 'lab.gauge_a': 90, 'lab.gauge_b': 10, 'lab.dial': 'center' });
  assert.deepEqual(run.state.flags, { 'lab.limit': true, 'lab.centered': true });
});

test('items and notes change once, and taking an item puts it away', () => {
  const run = play([
    { give: 'lab.key' }, { give: 'lab.key' }, { note: 'lab.note.key' }, { note: 'lab.note.key' },
    { noteDone: 'lab.note.drink' }, { wait: 1 }, { take: 'lab.key' },
  ]);
  assert.deepEqual(run.state.inventory, ['lab.key']);
  assert.deepEqual(run.state.notebook, [{ id: 'lab.note.drink', done: true }, { id: 'lab.note.key', done: false }]);
  run.state.equippedItem = 'lab.key';
  run.finish();
  assert.deepEqual([run.state.inventory, run.state.equippedItem], [[], null]);
});

test('waits and blocking effects add up to exact ticks; async ones do not count', () => {
  const run = play([
    { wait: 10 }, { fade: 1, ticks: 20 }, { shake: 0.5, ticks: 15, async: true }, { wrongness: 0.5, ticks: 5 },
    { overlay: 'shaft_view', ticks: 40 }, { camera: [300, 200], ticks: 25 },
  ]);
  run.ticks(20);
  assert.equal(run.state.screen.fade, 0.5);
  run.ticks(20);
  assert.deepEqual([run.state.screen.fade, run.state.screen.shake, run.state.screen.wrongness], [1, 0.5, 0.5]);
  assert.deepEqual([run.state.screen.overlay, run.state.screen.overlayTick], ['shaft_view', 5]);
  run.ticks(10);
  assert.equal(run.state.screen.shake, 0, 'a timed shake stops by itself');
  assert.equal(run.finish(), 100 - 50);
  assert.deepEqual(run.state.screen, { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 });
  assert.equal(run.state.camera, null);
});

test('the camera pans smoothly to a clamped point and back to Cheryl', () => {
  const run = play([{ camera: [9999, 200], ticks: 30 }, { wait: 5 }, { camera: null, ticks: 30 }]);
  const start = cameraFor(run.state, run.world);
  const seen = [];
  for (let i = 0; i < 30; i++) {
    run.tick();
    seen.push(cameraFor(run.state, run.world).x);
  }
  assert.ok(seen.every((x, i) => i === 0 || x >= seen[i - 1]), 'moves one way');
  assert.equal(seen.at(-1), 30 * 16 - 384);
  assert.ok(seen.every(Number.isInteger));
  run.finish();
  assert.deepEqual(cameraFor(run.state, run.world), start);
});

test('walk goes around obstacles and waits; an impossible one still arrives', () => {
  const run = play([{ walk: 'cheryl', to: [72, 120], dir: 'left' }, { set: 'lab.after' }]);
  assert.equal(run.finish() > 20, true);
  const { cheryl } = run.state;
  assert.deepEqual([cheryl.x, cheryl.y, cheryl.facing, cheryl.moving], [72, 120, 'left', false]);

  const sealed = play([{ walk: 'cheryl', to: [28 * 16 + 8, 24] }]);
  sealed.finish();
  assert.deepEqual([sealed.state.cheryl.x, sealed.state.cheryl.y], [456, 24]);

  const limited = play([{ walk: 'cheryl', to: [400, 200], ticks: 10 }]);
  assert.equal(limited.finish(), 10);
  assert.equal(limited.state.cheryl.x, 400);
});

test('actors can be turned, animated, patched and walked in the background', () => {
  const run = play([
    { goto: 'lab.hall', spawn: 'south' },
    { face: 'cheryl', dir: 'left' },
    { anim: 'cheryl', play: 'reach' },
    { walk: 'lab.pat', to: [104, 40], async: true },
    { wait: 5 },
    { npc: 'lab.pat', patch: { sprite: 'pat_hat' } },
  ]);
  assert.deepEqual([run.state.cheryl.facing, run.state.cheryl.anim], ['left', 'reach']);
  run.finish();
  assert.equal(run.state.cheryl.anim, null, 'animations end with the script');
  assert.equal(run.state.npcStates['lab.pat'].x, 61);
  run.ticks(60);
  assert.deepEqual([run.state.npcStates['lab.pat'].x, run.state.npcStates['lab.pat'].sprite], [104, 'pat_hat']);
});

test('sound, music, phase and room steps emit events and change state', () => {
  const run = play([{ sfx: 'click' }, { music: 'music.tense' }, { phase: 'changed' }, { goto: 'lab.hall', spawn: 'south' }]);
  assert.deepEqual(run.events.filter((e) => e.type !== 'save'), [
    { type: 'sfx', id: 'click' },
    { type: 'music', id: 'music.tense' },
    { type: 'phase', id: 'changed' },
    { type: 'music', id: 'music.uneasy' },
    { type: 'room', from: 'lab.yard', to: 'lab.hall' },
    { type: 'music', id: 'music.hall' },
  ]);
  assert.deepEqual([run.state.cityPhase, run.state.currentRoom], ['changed', 'lab.hall']);
});

test('a script saved partway resumes exactly where it was', () => {
  const steps = [{ camera: [300, 200], ticks: 20 }, { say: 'Hello.' }, { choice: [
    { text: 'a', then: [{ wait: 3 }, { set: 'lab.a' }] }, { text: 'b' },
  ] }, { walk: 'cheryl', to: [100, 200] }];
  const inputs = Array.from({ length: 120 }, (_, i) => (i % 15 === 14 ? confirm : {}));
  const straight = play(steps);
  inputs.forEach((intents) => straight.tick(intents));
  const reloaded = play(steps);
  for (const intents of inputs) {
    reloaded.state = deserialize(serialize(reloaded.state), reloaded.world);
    assert.ok(reloaded.state);
    reloaded.tick(intents);
  }
  assert.equal(serialize(reloaded.state), serialize(straight.state));
  assert.equal(straight.state.flags['lab.a'], true);
});

test('content mistakes throw instead of passing silently', () => {
  assert.throws(() => play([{ sey: 'x' }]), /Unknown step/);
  assert.throws(() => play([{ run: 'lab.missing' }]), /Unknown script/);
  assert.throws(() => play([{ give: 'lab.missing' }]), /Unknown item/);
  assert.throws(() => play([{ note: 'lab.missing' }]), /Unknown note/);
  assert.throws(() => play([{ if: { flg: 'x' }, then: [] }]), /Unknown condition/);
  assert.throws(() => play([{ run: 'lab.test' }]), /never waits/);
});
