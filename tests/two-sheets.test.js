// "Two Sheets of Linen": the drawings in the Records Annex cabinet (PZL-201).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createInput, keyDown, keyUp, pointerDown, takeIntents } from '../src/engine/input.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { STEP_BACK } from '../src/engine/stage-frame.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import {
  ALIGN_GUARD, ALIGN_HOLD, LINEN_MARGIN, REACH, SLIDE, TOWN_PLAN, TWO_SHEETS_TABS, cornerLifted, linenCorner,
} from '../src/engine/two-sheets.js';
import { UI_LAYOUT, noteText } from '../src/engine/ui-layout.js';
import { createWorld } from '../src/engine/world.js';
import { render } from '../src/gfx/renderer.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { ARCH_INSET, LANDMARKS, LINEN_TAGS, TALK_RISE, TOWN_LABELS, linenTagRect, townLabelRect } from '../src/gfx/two-sheets.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';
import { testContent } from './helpers/fixture.js';
import { walkThrough } from './helpers/story.js';

const CLOSEUP = {
  stage: 'two_sheets',
  on: { done: [{ set: 'done' }], back: [{ set: 'back' }] },
};
const [UP, , LEFT, RIGHT] = TWO_SHEETS_TABS;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function play(steps = [CLOSEUP], flags = {}) {
  const content = testContent();
  content.scripts['test.linen'] = steps;
  const world = createWorld(content);
  const state = createState(world, { startMode: 'play' });
  Object.assign(state.flags, flags);
  const input = createInput();
  const events = [];
  const tick = () => events.push(...step(state, world, takeIntents(input)));
  startScript({ state, world, events }, 'test.linen');
  return {
    state, world, events, tick, input,
    data: () => state.script.stage.data,
    idle(ticks) { for (let i = 0; i < ticks; i++) tick(); },
    press(code) {
      keyDown(input, { code });
      tick();
      keyUp(input, code);
      tick();
    },
    tap({ x, y, w, h }) {
      pointerDown(input, x + (w >> 1), y + (h >> 1));
      tick();
      tick();
    },
  };
}
/** Flip the linen and slide it home by taps. */
function align(p) {
  p.tap(linenCorner(p.data()));
  for (const tab of [LEFT, UP, LEFT]) p.tap(tab);
  assert.notEqual(p.data().alignedTicks, null);
}

// --- The puzzle ---

test('every reachable unflipped offset stays open, including the one that nearly fits', () => {
  const p = play();
  const visited = new Set();
  for (let i = 0; i < 2; i++) p.press('ArrowRight');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 7; col++) {
      assert.deepEqual([p.data().flipped, p.data().alignedTicks], [false, null]);
      visited.add(`${p.data().dx},${p.data().dy}`);
      p.press(row % 2 ? 'ArrowRight' : 'ArrowLeft');
    }
    p.press('ArrowUp');
  }
  assert.equal(visited.size, 21);
  assert.ok(visited.has('0,0'));
  assert.ok(!p.events.some(({ id }) => id === 'puzzle_solve'));
});

test('by keys or by taps: a flip and three slides lock the sheet, and a press goes on once it has been seen', () => {
  for (const mode of ['keys', 'taps', 'waiting']) {
    const p = play();
    if (mode === 'keys') {
      p.idle(20);
      for (const key of ['KeyZ', 'ArrowLeft', 'ArrowLeft', 'ArrowUp']) p.press(key);
    } else align(p);
    assert.equal(p.events.filter(({ id }) => id === 'puzzle_solve').length, 1);
    const go = () => (mode === 'keys' ? p.press('Enter') : p.tap(TOWN_PLAN));
    if (mode === 'waiting') {
      p.idle(ALIGN_HOLD);
    } else {
      go();
      assert.equal(p.state.flags.done, undefined, 'a second tap does not skip the picture');
      p.idle(ALIGN_GUARD);
      go();
    }
    assert.deepEqual(p.state.flags, { done: true }, mode);
    assert.equal(p.state.screen.overlay, null);
  }
});

test('the fold lifts after eight unflipped slides and stays lifted until flipped', () => {
  const p = play();
  for (let i = 0; i < 7; i++) p.tap(i % 2 ? RIGHT : LEFT);
  assert.equal(cornerLifted(p.data()), false);
  p.tap(RIGHT);
  assert.equal(cornerLifted(p.data()), true);
  p.tap(linenCorner(p.data()));
  assert.equal(cornerLifted(p.data()), false);
});

test('Esc and Step back leave an unsolved sheet as unsolved, and a locked one as solved', () => {
  for (const leave of [(p) => p.press('Escape'), (p) => p.tap(STEP_BACK)]) {
    const p = play();
    p.tap(LEFT);
    leave(p);
    assert.deepEqual(p.state.flags, { back: true });
    const solved = play();
    align(solved);
    solved.idle(ALIGN_GUARD);
    leave(solved);
    assert.deepEqual(solved.state.flags, { done: true });
  }
  const p = play();
  align(p);
  p.press('Escape');
  assert.deepEqual(p.state.flags, { done: true }, 'even at once');
});

test('the entry confirm and a held arrow cannot flip or slide the linen', () => {
  const p = play([{ say: 'Look closer.' }, CLOSEUP]);
  keyDown(p.input, { code: 'ArrowLeft' });
  for (const key of ['Enter', 'Enter', 'Space']) p.press(key);
  p.idle(28);
  assert.deepEqual([p.data().flipped, p.data().dx], [false, 24]);
  keyUp(p.input, 'ArrowLeft');
  p.tick();
  p.press('ArrowLeft');
  assert.equal(p.data().dx, 12);
  p.press('Space');
  assert.equal(p.data().flipped, true);
});

test('looked at again, the sheets lie aligned for as long as anyone likes', () => {
  const p = play([CLOSEUP], { 'calavero.blueprint_aligned': true });
  p.idle(2000);
  assert.deepEqual([p.data().dx, p.data().dy, p.data().flipped], [0, 0, true]);
  assert.ok(!p.events.some(({ id }) => id === 'puzzle_solve'));
  p.tap(STEP_BACK);
  assert.equal(p.state.mode, 'play');
});

// --- The cabinet ---

const CABINET = 'calavero.city.archive_cabinet';
const COVENANT = 'calavero.sunlight_covenant';
const STAMP = 'calavero.safety_exemption';
const world = createWorld(CONTENT);

function annex(input) {
  const d = createDriver(world, { room: 'calavero.city', spawn: 'from_p3', input, startMode: 'play' });
  for (const flag of ['arrival_seen', 'first_descent_seen', 'archive_open']) d.state.flags[`calavero.${flag}`] = true;
  d.state.inventory.push('calavero.meridian_envelope');
  return d;
}
/** Read on only as far as the close-up. */
function toSheets(d) {
  for (let i = 0; !d.state.script?.stage; i++) {
    assert.ok(i < 2000 && d.state.mode === 'script', 'the sheets come out');
    if (d.state.script.wait?.type === 'say') d.confirm();
    else d.tick();
  }
  return d.state.script.stage;
}
const lead = (d, id) => d.state.notebook.find((note) => note.id === id);
const reads = (d, id) => noteText(world.notes[id], d.state, world);

for (const input of ['keyboard', 'pointer']) {
  test(`stepping back never skips the sheets or locks them away, by ${input}`, () => {
    const d = annex(input);
    d.interact(CABINET);
    for (const digit of '186') d.choose(digit);
    for (let visit = 0; visit < 3; visit++) {
      if (visit > 0) d.interact(CABINET);
      const { data } = toSheets(d);
      assert.deepEqual([data.flipped, data.alignedTicks], [false, null]);
      d.stepBack();
      assert.match(d.read().join(' '), /sheets can wait/);
      assert.equal(d.state.mode, 'play');
      assert.ok(d.state.flags['calavero.archive_cabinet_open'] && !d.state.flags['calavero.blueprint_aligned']);
      assert.deepEqual(d.state.inventory, [], 'the envelope is spent, and nothing is handed over yet');
      assert.equal(lead(d, 'calavero.note.archive').done, false);
      assert.match(reads(d, 'calavero.note.archive'), /town plan and her linen tracing.*lining up/);
      assert.equal(lead(d, 'calavero.note.blueprint'), undefined);
      d.state = deserialize(serialize(d.state), world); // and a reload is no way past it either
    }

    // Solved at last: the arch first, with nothing in hand, and then the paperwork.
    d.interact(CABINET);
    const spoken = [];
    const { tick } = d;
    d.tick = (intents) => {
      const events = tick(intents);
      const { script, screen, inventory } = d.state;
      const line = script?.dialog?.lines.join(' ');
      if (line && line !== spoken.at(-1)?.line) spoken.push({ line, overlay: screen.overlay, holds: inventory.includes(COVENANT) });
      return events;
    };
    d.read();
    d.tick = tick;
    const said = spoken.filter(({ line }) => !/where I left them/.test(line));
    assert.match(said[0].line, /hollow sea-arch.*Dr\. Vane's machine/);
    assert.match(said[1].line, /stools creep, clocks run slow and paving stones hum/);
    assert.match(said[2].line, /Civic Sunlight Covenant and a Safety Exemption stamp/);
    assert.deepEqual(said.map(({ overlay }) => overlay).slice(0, 3), ['two_sheets', 'two_sheets', null]);
    assert.deepEqual(said.map(({ holds }) => holds).slice(0, 3), [false, false, true]);
    assert.deepEqual(d.state.inventory, [COVENANT, STAMP]);
    assert.equal(lead(d, 'calavero.note.archive').done, true);
    assert.equal(lead(d, 'calavero.note.blueprint').done, false);
    assert.match(reads(d, 'calavero.note.blueprint'), /hollow sea-arch.*Three light shafts.*40 \/ 40 \/ 40 bar/);

    // And the drawing is there to be looked at again, giving nothing twice.
    for (let visit = 0; visit < 2; visit++) {
      d.interact(CABINET);
      const { data } = toSheets(d);
      assert.deepEqual([data.review, data.dx, data.dy, data.flipped], [true, 0, 0, true]);
      d.stepBack();
      d.read();
      assert.equal(d.state.mode, 'play');
      assert.deepEqual(d.state.inventory, [COVENANT, STAMP]);
    }
  });
}

test('a save from before the sheets keeps its paperwork, and can still line them up', () => {
  const d = annex();
  d.state.flags['calavero.archive_cabinet_open'] = true;
  d.state.inventory = [COVENANT, STAMP];
  const text = walkThrough(d, CABINET);
  assert.match(text, /hollow sea-arch/);
  assert.doesNotMatch(text, /Civic Sunlight Covenant/);
  assert.deepEqual(d.state.inventory, [COVENANT, STAMP]);
  assert.ok(d.state.flags['calavero.blueprint_aligned']);
});

// --- The drawing ---

test('no position of the linen, either way up, lays one label over another', () => {
  const towns = TOWN_LABELS.map(townLabelRect);
  const tags = LINEN_TAGS.map(linenTagRect);
  for (const set of [towns, tags]) set.forEach((a, i) => set.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b))));
  let positions = 0;
  for (let dx = -REACH.x; dx <= REACH.x; dx += SLIDE) {
    for (let dy = -REACH.y; dy <= REACH.y; dy += SLIDE) {
      for (const mirrored of [false, true]) {
        positions++;
        tags.forEach((tag, i) => {
          const x = mirrored ? TOWN_PLAN.w + 1 - tag.x - tag.w : tag.x;
          for (const [j, town] of towns.entries()) {
            const at = { ...tag, x: x + dx, y: tag.y + dy };
            assert.ok(!overlap(at, town), `${LINEN_TAGS[i].text} on ${TOWN_LABELS[j].text} at ${dx},${dy}`);
          }
        });
      }
    }
  }
  assert.equal(positions, 42);
});

test('the arch opens below the shafts, clear of every label, and of the dialog once Cheryl speaks', () => {
  for (const r of [...TOWN_LABELS.map(townLabelRect), ...LINEN_TAGS.map(linenTagRect)]) assert.ok(!overlap(ARCH_INSET, r));
  for (const [x, y] of LANDMARKS) assert.ok(!overlap(ARCH_INSET, { x: x - 7, y: y - 7, w: 14, h: 14 }));
  const top = TOWN_PLAN.y - TALK_RISE;
  assert.ok(top - LINEN_MARGIN >= 0);
  assert.ok(top + ARCH_INSET.y + ARCH_INSET.h <= UI_LAYOUT.dialog.name.y);
  for (const { x, y, w, h } of [STEP_BACK, ...TWO_SHEETS_TABS]) assert.ok(w >= 24 && h >= 24 && x >= 0 && y >= 0 && x + w <= VIEW_W && y + h <= VIEW_H);
  for (const tab of TWO_SHEETS_TABS) assert.ok(!overlap(tab, STEP_BACK) && !overlap(tab, UI_LAYOUT.hud.mute));
});

test('each view draws the same twice at 1x, unlike the others, and leaves the state alone', () => {
  setCanvasFactory(createPixelCanvas);
  const p = play([CLOSEUP, { overlay: 'two_sheets' }, { say: 'So that is why.' }]);
  const images = [];
  const capture = () => {
    const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
    const before = serialize(p.state);
    render(ctx, p.state, p.world);
    const first = Buffer.from(canvas.data);
    render(ctx, p.state, p.world);
    assert.ok(first.equals(Buffer.from(canvas.data)));
    assert.equal(serialize(p.state), before);
    assert.ok(images.every((pixels) => !pixels.equals(first)));
    images.push(first);
    return (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  };
  capture();
  p.tap(linenCorner(p.data()));
  capture();
  for (const tab of [LEFT, UP, LEFT]) p.tap(tab);
  const aligned = capture();
  for (const [x, y] of LANDMARKS) assert.deepEqual(aligned(TOWN_PLAN.x + x, TOWN_PLAN.y + y), [234, 255, 255, 255]);
  p.idle(80);
  const risen = capture();
  for (const [x, y] of LANDMARKS) assert.deepEqual(risen(TOWN_PLAN.x + x, TOWN_PLAN.y + y - TALK_RISE), [234, 255, 255, 255]);
  p.press('Enter');
  assert.equal(p.state.screen.overlay, 'two_sheets');
  const talking = capture();
  for (const [x, y] of LANDMARKS) assert.deepEqual(talking(TOWN_PLAN.x + x, TOWN_PLAN.y + y - TALK_RISE), [234, 255, 255, 255], 'the sheets do not jump');
});
