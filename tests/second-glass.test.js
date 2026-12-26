// "The Second Glass" (issue #88): what the opening tells everybody, and the balance in Margo's cold-box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTENT } from '../src/data/index.js';
import { LEVEL, SAUCER, TRAY, isReady } from '../src/engine/cold-box.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import { STEP_BACK } from '../src/engine/stage-frame.js';
import { UI_LAYOUT } from '../src/engine/ui-layout.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { T, enterCity, finishTerrace, use, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);
const I = 'terrace.';
const BOX = T + 'garden_coldbox';
const INPUTS = ['keyboard', 'pointer'];
const middle = ({ x, y, w, h }) => [x + (w >> 1), y + (h >> 1)];

/** Cheryl on the terrace with some things in her satchel, the bottle having ducked already unless told otherwise. */
function onTerrace({ input = 'keyboard', items = [], flags = ['coldbox_ducked'] } = {}) {
  const d = createDriver(world, { input, startMode: 'play' });
  d.state.inventory.push(...items.map((slug) => I + slug));
  for (const flag of flags) d.state.flags[I + flag] = true;
  return d;
}
const ALL = ['margo_glass', 'cheryl_glass', 'pruning_shears'];

/** Open the lid and wait until it can be used. */
function open(d) {
  d.interact(BOX);
  d.until(() => d.state.script.stage && isReady(d.state.script.stage.data), undefined, 'the box');
  return d.state.script.stage.data;
}

for (const input of INPUTS) {
  test(`somebody in a hurry still learns who, what and why, by ${input}`, () => {
    const d = createDriver(world, { input });
    const said = [];
    const { tick } = d;
    let last;
    d.tick = (intents) => {
      const events = tick(intents);
      const lines = d.state.script?.dialog?.lines;
      if (lines && lines !== last) said.push(lines.join(' '));
      last = lines;
      return events;
    };
    finishTerrace(d); // nothing optional in it
    const story = said.join(' ');
    for (const fact of [
      /Thirty years of municipal code, and one quiet week to settle my great-aunt's cottage/,
      /Margo passed in March\. She left me the house, the cat, and the 1974 bottle I helped cork at age eight/,
      /every Sunday right up to March.*Two glasses on the porch, one for her and one for the girl.*I never did see a girl\./,
      /the cottage is yours.*one glass for you, one for me.*Your glass is up the wire.*I kept it in use/,
      /I was eight, got a lecture, and evidently she kept the evidence/,
      /exact size of a child's glass\. Every Sunday/,
      /It just took the bottle\. And my glass\. Straight down into the rock\. Fifty years she kept those two for me, and the floor just walked off with both\. All right, Margo -- let's see what you were sitting on\./,
    ]) assert.match(story, fact);
    assert.deepEqual(d.state.inventory, [I + 'pruning_shears']);
    assert.equal(d.state.flags[I + 'terrace_gate_open'], true);
    assert.equal(d.state.notebook.find(({ id }) => id === 'terrace.note.under_calavero')?.done, false);
    assert.deepEqual(d.state.notebook.filter(({ done }) => !done).length, 1);
    enterCity(d);
  });

  test(`every verdict of the balance, one after another without shutting the lid, by ${input}`, () => {
    const d = onTerrace({ input, items: ALL });
    const before = [...d.state.inventory];
    assert.equal(open(d).level, LEVEL.sunk, 'with nothing in the saucer it is out of reach');
    for (const [slug, level, words] of [
      ['margo_glass', LEVEL.jammed, /Too much\. People said that about her as well\./],
      ['pruning_shears', LEVEL.jammed, /Definitely too heavy, and I still need those\./],
      ['cheryl_glass', LEVEL.short, /^Almost level -- just a few ounces shy\.$/],
    ]) {
      d.weigh(slug);
      assert.equal(d.state.screen.overlay, 'cold_box', 'the arm stays in view behind the line');
      assert.match(d.read((stage) => stage.id === 'cold_box').join(' '), words);
      const { data } = d.state.script.stage;
      assert.deepEqual([data.on, data.level], [slug, level], 'and it is where she left it');
    }
    d.stepBack();
    d.read();
    assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.flags[I + 'saucer']], ['play', null, undefined]);
    assert.deepEqual(d.state.inventory, before, 'nothing stays in the box');
    assert.ok(!d.state.flags[I + 'act0_complete']);
  });

  test(`something in hand goes straight on to the saucer, by ${input}`, () => {
    for (const [slug, words] of [['margo_glass', /Too much/], ['pruning_shears', /too heavy/], ['cheryl_glass', /ounces shy/]]) {
      assert.match(use(onTerrace({ input, items: ALL }), I + slug, BOX), words);
    }
    const d = onTerrace({ input, items: ALL, flags: ['coldbox_ducked', 'cheryl_glass_full'] });
    assert.match(use(d, I + 'cheryl_glass', BOX), /exact size of a child's glass.*sitting on\.$/);
    assert.deepEqual([d.state.flags[I + 'act0_complete'], d.state.inventory], [true, [I + 'pruning_shears']]);
    assert.ok(!('terrace.saucer' in d.state.flags) && !('terrace.cheryl_glass_full' in d.state.flags));
  });
}

test('by touch: the tray sets down, the saucer gives back, and Step back shuts the lid', () => {
  const d = onTerrace({ input: 'pointer', items: ALL });
  const data = open(d);
  d.click(...middle(TRAY[1]));
  assert.equal(data.on, 'cheryl_glass');
  for (const at of [SAUCER, TRAY[1], STEP_BACK]) d.click(...middle(at));
  assert.ok(data.on === 'cheryl_glass' && !data.closing, 'while it moves there is nothing on show to tap, and nothing to hit');
  for (const at of [SAUCER, TRAY[1]]) { // either gives it back
    d.read(({ data: now }) => isReady(now));
    const { data: now } = d.state.script.stage;
    assert.equal(now.on, 'cheryl_glass');
    d.click(...middle(at));
    assert.equal(now.on, null);
    d.until(() => isReady(now), undefined, 'the arm');
    assert.equal(now.level, LEVEL.sunk);
    d.click(...middle(TRAY[1]));
    d.until(() => !d.state.script.stage, undefined, 'the verdict');
  }
  d.read(({ data: now }) => isReady(now));
  const { data: last } = d.state.script.stage;
  d.click(...middle(STEP_BACK));
  assert.ok(last.closing);
  d.idle(40);
  assert.equal(d.state.mode, 'play');
});

test('the first opening takes its time, and every one after it is ready within a dozen ticks', () => {
  for (const input of INPUTS) {
    const d = onTerrace({ input, items: ALL, flags: [] });
    const openings = [0, 1].map(() => {
      d.interact(BOX);
      d.until(() => d.state.script?.stage, undefined, 'the box');
      const { stage } = d.state.script;
      let ticks = 0;
      while (d.state.script.stage === stage && !isReady(stage.data)) { d.tick(); ticks++; }
      d.read();
      return ticks;
    });
    assert.ok(openings[0] > 45, `the joke: ${openings[0]}`);
    assert.ok(openings[1] <= 12, `and after: ${openings[1]}`);
  }
});

test('the first press after the tray appears always counts, and none before it does', () => {
  for (const early of [false, true]) {
    const d = onTerrace({ items: ALL });
    d.interact(BOX);
    d.until(() => d.state.script?.stage, undefined, 'the box');
    const { data } = d.state.script.stage;
    while (!isReady(data)) d.tick(early ? { interact: true } : {});
    assert.equal(data.on, null);
    d.tick();
    d.tick({ interact: true });
    assert.equal(data.on, 'margo_glass');
  }
});

test('with an empty satchel there is nothing to do in the box but shut it', () => {
  for (const input of INPUTS) {
    const d = onTerrace({ input });
    assert.deepEqual(open(d).items, []);
    if (input === 'keyboard') d.press('interact'); // the cursor is on Step back
    else d.stepBack();
    d.idle(40);
    assert.equal(d.state.mode, 'play');
  }
});

test('the first lid cannot be hurried, and the joke and the gossip over the wall come once', () => {
  for (const input of INPUTS) {
    const d = onTerrace({ input, items: ALL, flags: ['cheryl_glass_full'] });
    d.use(I + 'cheryl_glass', BOX); // even with the answer in her hand
    for (let i = 0; i < 20; i++) d.tick(input === 'keyboard' ? { cancel: i % 2 === 0 } : { click: { x: STEP_BACK.x + 4, y: STEP_BACK.y + 4 } });
    const text = d.read().join(' ');
    assert.match(text, /^I have been avoided by experts\. That was very good\. Is that the box, dear\? .*I never did see a girl\.$/);
    assert.deepEqual([d.state.mode, d.state.flags[I + 'act0_complete']], ['play', undefined]);
    assert.equal(d.state.equippedItem, I + 'cheryl_glass', 'and it is still in her hand');
    d.interact(BOX);
    assert.doesNotMatch(d.read().join(' '), /avoided by experts|Is that the box/);
  }
});

test("Cheryl has not one word for the neighbor: only an eyebrow", () => {
  const steps = world.scripts['terrace.neighbor.clunk'];
  assert.ok(steps.filter(({ say }) => say).every(({ by }) => by === T + 'neighbor'));
  assert.ok(steps.some(({ anim, play }) => anim === 'cheryl' && play === 'eyebrow'));
});

test("nobody gets the small glass without Margo's letter, and the table gives letter and glass together", () => {
  const d = onTerrace({ items: ['pruning_shears'], flags: ['pulley_freed', 'got_shears'] });
  assert.match(walkThrough(d, T + 'laundry_pulley'), /LETTER FIRST\. PORCH TABLE\./);
  assert.ok(!d.state.inventory.includes(I + 'cheryl_glass'));
  for (const slug of ['porch_table_note', 'margo_glass']) {
    const other = onTerrace();
    assert.match(walkThrough(other, T + slug), /Yep\. Definitely Margo\. Cheryl -- I am done arguing/);
    assert.deepEqual(other.state.inventory, [I + 'margo_glass']);
    assert.match(walkThrough(other, T + 'porch_table_note'), /^Cheryl --/, 'it can be read again');
    assert.equal(other.state.inventory.length, 1);
  }
});

test('the arrival plays for a new game, once, and not for Continue', () => {
  const d = createDriver(world);
  d.start();
  assert.equal(d.state.mode, 'script');
  const lines = d.read();
  assert.match(lines.join(' '), /^Thirty years of municipal code.*at age eight\.$/);
  assert.deepEqual([d.state.mode, d.state.cheryl.x, d.state.cheryl.y, d.state.camera], ['play', 104, 104, null]);
  assert.deepEqual(d.state.notebook.map(({ id }) => world.notes[id].text), ["Get late Great-Aunt Margo's 1974 bottle out of the garden cold-box."]);
  const again = createDriver(world, { hasSave: true });
  again.save = d.save;
  again.resume();
  again.idle(5);
  assert.equal(again.state.mode, 'play');
});

// --- Saves from before the balance ----------------------------------------------------------------

// Written by that build, after each step of two ways through it: see tools/make-act0-saves.mjs.
const OLD_SAVES = JSON.parse(readFileSync(new URL('../tools/act0-saves.json', import.meta.url), 'utf8'));

for (const [name, save] of Object.entries(OLD_SAVES)) {
  test(`an old save resumes and is finished -- ${name}`, () => {
    for (const input of INPUTS) {
      const d = resumeFrom(JSON.stringify(save), input);
      assert.deepEqual(d.state.inventory, save.inventory, 'nothing she had is lost');
      const has = (flag) => Boolean(d.state.flags[I + flag]);
      if (!has('act0_complete')) {
        if (d.state.equippedItem && input === 'keyboard') d.press('cancel'); // whatever she was holding, away with it
        else if (d.state.equippedItem) d.clickRect(UI_LAYOUT.hud.equipped);
        walkThrough(d, BOX);
        assert.ok(has('coldbox_ducked'));
        walkThrough(d, T + 'porch_table_note');
        if (!has('got_shears')) walkThrough(d, T + 'pruning_shears');
        if (!has('pulley_freed')) use(d, I + 'pruning_shears', T + 'trellis_vine');
        walkThrough(d, T + 'laundry_pulley');
        use(d, I + 'cheryl_glass', T + 'terrace_tap');
        use(d, I + 'cheryl_glass', BOX);
      }
      assert.ok(has('act0_complete') && has('terrace_gate_open'));
      const { inventory } = d.state;
      assert.ok(inventory.includes(I + 'pruning_shears'));
      assert.ok(inventory.every((id) => [I + 'pruning_shears', I + 'watering_can'].includes(id)), inventory.join());
      assert.deepEqual(d.state.notebook.filter(({ done }) => !done).map(({ id }) => id), ['terrace.note.under_calavero']);
      enterCity(d); // where the can has always been left behind
    }
  });
}

/** A save as the last build wrote it, by the flags and items that it used. */
function oldSave({ flags, items, notebook = [], ...patch }) {
  const state = createState(world, { startMode: 'play' });
  for (const flag of flags) state.flags[I + flag] = true;
  state.inventory.push(...items.map((slug) => I + slug));
  state.notebook.push(...notebook);
  return serialize(Object.assign(state, patch));
}
function resumeFrom(save, input) {
  const d = createDriver(world, { input, hasSave: true });
  d.save = save;
  d.resume();
  assert.equal(d.state.mode, 'play');
  return d;
}

test('a save from after the old Act 0 finds the terrace as it left it, shuttered and with nothing new to pick up', () => {
  const flags = ['margo_note_read', 'got_stopper', 'got_can', 'got_shears', 'got_key', 'pulley_freed', 'coldbox_padlock_open', 'basin_plugged',
    'basin_filled', 'coldbox_unlatched', 'coldbox_shutter_closed', 'terrace_gate_open', 'act0_complete'];
  for (const cityPhase of ['normal', 'changed']) {
    const d = resumeFrom(oldSave({ flags, items: ['pruning_shears'], cityPhase }));
    assert.match(walkThrough(d, BOX), /iron trapdoor/);
    assert.match(walkThrough(d, T + 'porch_table_note'), /glass standing guard/);
    assert.match(walkThrough(d, T + 'laundry_pulley'), /empty basket/);
    assert.deepEqual(d.state.inventory, [I + 'pruning_shears']);
    assert.ok(deserialize(serialize(d.state), world));
  }
});
