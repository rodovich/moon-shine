// The two Act 3 locks that used to be told and then picked back (issues #54 and #56): the forks of U02,
// worked out from two sets of clues, and Mirrors B and C of U03, aimed by where their beams are seen to land.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import * as layout from '../src/engine/ui-layout.js';
import * as worldModule from '../src/engine/world.js';
import { TICK_REACH, beamLanding, beamsHome, configureRenderer, createViewState, harmonicSum, propsFor, receiverAt, render } from '../src/gfx/renderer.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { createDriver } from './helpers/driver.js';
import { CITY, U02, U03, masterLocks, phaseLock, pick, walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });
const world = worldModule.createWorld(CONTENT);
const { findEntity, getRoom } = worldModule;

const N = 'calavero.', S = 'selenostat.', C = CITY + '.';
const SPANNER = N + 'tuning_spanner';
const [OPTICAL, ACOUSTIC] = [S + 'act3_optical_locked', S + 'act3_acoustic_locked'];
const BEAMS = ['a', 'b', 'c'].map((k) => `${N}beam_${k}_locked`);
const NOTCHES = ['I', 'II', 'III', 'IV'];
const INPUTS = ['keyboard', 'pointer'];
const SEEN = ['arrival_seen', 'changed_reveal_seen', 'first_descent_seen', 'u02_bulkhead_open'].map((id) => N + id);

function start(room, { input, spawn, flags = [], items = [], controls = {} } = {}) {
  const d = createDriver(world, { input, room, spawn, startMode: 'play' });
  d.state.cityPhase = 'changed';
  for (const id of [...SEEN, ...flags]) d.state.flags[id] = true;
  Object.assign(d.state.controls, { [S + 'mirror_a']: 'lunar', ...controls });
  d.state.inventory.push(...items);
  return d;
}
const signs = (d, slug) => propsFor(findEntity(d.state, world, C + slug), d.state).filter((p) => p.sign).map((p) => p.sign);
const sketch = (d) => layout.noteText(world.notes[N + 'note.chord_sketch'], d.state, world);
const mirrorFrame = (state, letter) => propsFor(findEntity(state, world, `${U03}.mirror_${letter}`), state)[0].frame;
function picture(state) {
  const { ctx, canvas } = createSurface(VIEW_W, VIEW_H);
  render(ctx, state, world, { ...createViewState(), room: state.currentRoom, bannerTick: -999 });
  return canvas.data;
}
/** How many pixels of a rectangle of the screen pass `is(r, g, b)`. */
function count(data, [x0, y0, w, h], is) {
  let n = 0;
  for (let y = Math.max(0, y0); y < Math.min(VIEW_H, y0 + h); y++) {
    for (let x = Math.max(0, x0); x < Math.min(VIEW_W, x0 + w); x++) {
      const i = (y * VIEW_W + x) * 4;
      if (is(data[i], data[i + 1], data[i + 2])) n++;
    }
  }
  return n;
}
/** How many pixels of a rectangle differ between two pictures. */
function changed(a, b, [x0, y0, w, h]) {
  let n = 0;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const i = (y * VIEW_W + x) * 4;
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  }
  return n;
}
const red = (r, g, b) => r === 0xe6 && g === 0x46 && b === 0x30;
const cyan = (r, g, b) => b > 200 && g > 190 && r < 230;
/** Interact, and read on as far as the choice. */
function open(d, target) {
  walkThrough(d, target);
  assert.ok(d.state.script?.choice, `${target} offers a choice`);
}

// --- PZL-302 ---

test('the two places leave exactly one chord between them, and neither does alone', () => {
  const all = NOTCHES.flatMap((_, l) => NOTCHES.flatMap((__, m) => NOTCHES.map((___, h) => [l + 1, m + 1, h + 1])));
  const culvert = ([l, , h]) => l === 3 && h === l + 1;
  const cistern = ([l, m, h]) => l + m + h === 8 && new Set([l, m, h]).size === 3;
  assert.deepEqual(all.filter((set) => culvert(set) && cistern(set)), [[3, 1, 4]]);
  assert.equal(all.filter(culvert).length, 4);
  assert.equal(all.filter(cistern).length, 6);
});

for (const input of INPUTS) {
  for (const order of [['rain_culvert', 'whispering_cistern'], ['whispering_cistern', 'rain_culvert']]) {
    test(`the ${order[0]} first: every clue is seen, said and written down, the answer never is, and the forks lock, by ${input}`, () => {
      const d = start(CITY, { input, spawn: 'from_p1' });
      assert.deepEqual(signs(d, 'rain_culvert'), ['LOW III', 'HIGH = LOW + 1']);
      assert.deepEqual(signs(d, 'whispering_cistern'), ['SUM = VIII']);
      const told = [];
      for (const slug of order) told.push(walkThrough(d, C + slug), sketch(d));
      d.state.inventory.push(SPANNER);
      told.push(sketch(d));
      assert.match(told.join(' '), /LOW voice sits on notch III\b/);
      assert.match(told.join(' '), /HIGH one rings exactly one notch above it/);
      assert.match(told.join(' '), /THREE VOICES SUM TO VIII\. NO TWO ALIKE\./);
      assert.match(sketch(d), /LOW is III.*HIGH is one notch above LOW.*sum to VIII, no two alike/);
      for (const text of told) assert.doesNotMatch(text, /\bIV\b|\bMID\b|(notch|is|at|=) I\b|III, I/, 'the answer is hers to find');

      const below = start(U02, { input, spawn: 'from_u04', items: [SPANNER], flags: ['culvert_heard', 'cistern_heard', 'chord_observed'].map((id) => N + id) });
      for (const [slug, notch] of [['low', 'III'], ['mid', 'I'], ['high', 'IV']]) {
        assert.equal(below.state.flags[ACOUSTIC], undefined);
        pick(below, `${U02}.baffle_${slug}`, `Notch ${notch}`);
      }
      assert.equal(below.state.flags[ACOUSTIC], true);
      assert.match(sketch(below), /stand at III, I and IV/, 'and now the notebook may say so');
    });
  }
}

for (const input of INPUTS) {
  test(`neither the prompt nor the arrow covers a clue while she stands at it, by ${input}`, () => {
    for (const slug of ['rain_culvert', 'whispering_cistern']) {
      const d = start(CITY, { input, spawn: 'from_p1' });
      walkThrough(d, C + slug);
      d.idle(20);
      const entity = findEntity(d.state, world, C + slug);
      const cam = worldModule.cameraFor(d.state, world);
      const pill = layout.isPromptVisible(d.state) ? layout.promptRect(d.state.ui.prompt, d.state, world) : null;
      const [, hitTop] = worldModule.getHitRect(entity, world);
      for (const { sign, x, y, w, h } of propsFor(entity, d.state).filter((p) => p.sign)) {
        const [left, top] = [x - (w >> 1) - cam.x, y - h - cam.y];
        assert.ok(left >= 0 && top >= 0 && left + w <= VIEW_W, `${sign} is on screen`);
        if (pill) assert.ok(pill.x >= left + w || pill.x + pill.w <= left || pill.y >= top + h || pill.y + pill.h <= top, `${sign} is clear of the prompt`);
        // The arrow comes down to 3 px above the hit box from 16 px above it.
        if (slug === 'rain_culvert') assert.ok(y <= hitTop - 16, `${sign} is clear of the arrow`);
      }
    }
  });
}

test('the gauge follows every setting of the forks, and only the true chord turns it cyan', () => {
  const d = start(U02, { spawn: 'from_u04' });
  const { state } = d;
  assert.deepEqual(harmonicSum(state), { sum: 6, locked: false, hasTarget: false, text: 'SUM: VI' });
  const roman = ['III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  for (const [l, low] of NOTCHES.entries()) for (const [m, mid] of NOTCHES.entries()) for (const [h, high] of NOTCHES.entries()) {
    Object.assign(state.controls, { [S + 'baffle_low']: low, [S + 'baffle_mid']: mid, [S + 'baffle_high']: high });
    for (const hasTarget of [false, true]) {
      state.flags[N + 'cistern_heard'] = hasTarget;
      assert.deepEqual(harmonicSum(state), {
        sum: l + m + h + 3, locked: false, hasTarget, text: `SUM: ${roman[l + m + h]}${hasTarget ? ' / VIII' : ''}`,
      });
    }
  }
  state.flags[N + 'cistern_heard'] = false;
  state.flags[ACOUSTIC] = true;
  assert.deepEqual(harmonicSum(state), { sum: 8, locked: true, hasTarget: true, text: 'SUM: VIII / VIII' });
});

for (const input of INPUTS) {
  test(`the gauge names the target only once the cistern's valve plate is read, by ${input}`, () => {
    const d = start(CITY, { input, spawn: 'from_p1' });
    walkThrough(d, C + 'rain_culvert');
    assert.equal(harmonicSum(d.state).text, 'SUM: VI', 'the culvert says nothing of a sum');
    walkThrough(d, C + 'whispering_cistern');
    assert.equal(harmonicSum(d.state).text, 'SUM: VI / VIII');
  });
}

test('an older save that has the whole chord has the target too', () => {
  const { state } = start(U02, { spawn: 'from_u04', flags: [N + 'chord_observed'] });
  assert.equal(harmonicSum(state).text, 'SUM: VI / VIII');
});

test('until the plate is read the trace beats alike at every sum, so it is no hint either, and then the target appears', () => {
  const setTo = (low, mid, high, flags = []) => {
    const { state } = start(U02, { spawn: 'from_u04', flags, controls: { [S + 'baffle_low']: low, [S + 'baffle_mid']: mid, [S + 'baffle_high']: high } });
    Object.assign(state.cheryl, { x: 200, y: 168 });
    return state;
  };
  const shots = (flags) => [setTo('I', 'I', 'I', flags), setTo('IV', 'III', 'I', flags)].map((state) => {
    const cam = worldModule.cameraFor(state, world);
    return { sum: harmonicSum(state).sum, data: picture(state), gauge: [166 - cam.x, 70 - cam.y, 92, 29] };
  });
  const [far, near] = shots();
  const [farRead, nearRead] = shots([N + 'cistern_heard']);
  assert.deepEqual([far.sum, near.sum], [3, 8]);
  const [x, y, w] = near.gauge;
  const trace = [x, y + 14, w, 13]; // below the lettering
  assert.equal(changed(far.data, near.data, trace), 0);
  assert.ok(changed(farRead.data, nearRead.data, trace) > 20, 'with the target, nearer beats less');
  assert.ok(changed(near.data, nearRead.data, [x, y, w, 14]) > 20, 'and the target is drawn');
});

for (const input of INPUTS) {
  test(`the gauge and the fork are in full view, clear of the choice bar and the HUD, beside every notch, by ${input}`, () => {
    const d = start(U02, { input, spawn: 'from_u04', items: [SPANNER] });
    for (const slug of ['low', 'mid', 'high']) {
      for (const notch of ['II', 'IV', 'I', 'III']) {
        open(d, `${U02}.baffle_${slug}`);
        const cam = worldModule.cameraFor(d.state, world);
        const gauge = [212 - 46 - cam.x, 70 - cam.y, 92, 29];
        const [x, y, w, h] = gauge;
        assert.ok(x >= 0 && y >= 0 && x + w <= VIEW_W, `${slug} ${notch}: gauge at ${x},${y}`);
        const top = Math.min(...layout.choiceRects(d.state).map((r) => r.y ?? r[1]));
        const fork = findEntity(d.state, world, `${U02}.baffle_${slug}`);
        assert.ok(top > y + h && top > fork.y - cam.y, `${slug} ${notch}: the choice bar starts at ${top}`);
        const mute = layout.UI_LAYOUT.hud.mute;
        assert.ok(x + w <= (mute.x ?? mute[0]), 'clear of the one HUD button that stays up');
        // The trace itself is on screen, and red.
        assert.ok(count(picture(d.state), gauge, red) > 60, `${slug} ${notch}: a ragged red trace`);
        d.choose(`Notch ${notch}`);
        d.read();
      }
    }
    // III, III, III: no lock, and the right sum in the wrong order is no lock either.
    pick(d, U02 + '.baffle_low', 'Notch IV');
    pick(d, U02 + '.baffle_high', 'Notch I');
    assert.equal(harmonicSum(d.state).sum, 8);
    assert.equal(d.state.flags[ACOUSTIC], undefined);
    const cam = () => worldModule.cameraFor(d.state, world);
    const gauge = () => [166 - cam().x, 70 - cam().y, 92, 29];
    assert.ok(count(picture(d.state), gauge(), red) > 60, 'still beating');
    pick(d, U02 + '.baffle_low', 'Notch III');
    pick(d, U02 + '.baffle_high', 'Notch IV');
    pick(d, U02 + '.baffle_mid', 'Notch I');
    assert.equal(d.state.flags[ACOUSTIC], true);
    d.idle(30);
    const calm = picture(d.state);
    assert.equal(count(calm, gauge(), red), 0);
    assert.ok(count(calm, gauge(), cyan) > 150, 'a cyan wave in a cyan frame');
  });
}

test('there is no gauge before the Change', () => {
  const d = start(U02, { spawn: 'from_u04' });
  const cam = worldModule.cameraFor(Object.assign(d.state, { cheryl: { ...d.state.cheryl, x: 200, y: 168 } }), world);
  const area = [166 - cam.x, 70 - cam.y, 92, 29];
  assert.ok(count(picture(d.state), area, red) > 60);
  d.state.cityPhase = 'normal';
  assert.equal(count(picture(d.state), area, red), 0);
});

// --- PZL-301 ---

const STOPS = [['left', 'West', -1], ['center', 'Center', 0], ['right', 'East', 1]];
const MIRRORS = [
  { i: 1, letter: 'b', x: 408, from: 'left', home: 'right', name: 'East' },
  { i: 2, letter: 'c', x: 136, from: 'right', home: 'left', name: 'West' },
];

test('Mirrors B and C are solved at different stops, neither of them Center nor where it starts', () => {
  for (const { letter, from, home } of MIRRORS) {
    assert.equal(world.controls[`${S}mirror_${letter}`].default, from);
    assert.ok(home !== from && home !== 'center');
  }
  assert.notEqual(MIRRORS[0].home, MIRRORS[1].home);
});

for (const input of INPUTS) {
  for (const { i, letter, x, home, name } of MIRRORS) {
    test(`Mirror ${letter.toUpperCase()}: what is picked, what is said and where the beam is drawn all agree, by ${input}`, () => {
      const d = start(U03, { input, spawn: 'from_u04', flags: BEAMS.filter((_, at) => at !== 3 - i) });
      open(d, `${U03}.mirror_${letter}`);
      assert.deepEqual(d.state.script.choice.options.map((o) => o.text), ['West', 'Center', 'East', '(Step back)']);
      // The receiver is last.
      for (const [value, text, side] of [...STOPS].sort(([a], [b]) => (a === home) - (b === home))) {
        d.choose(text);
        const said = d.read().join(' ');
        assert.equal(d.state.controls[`${S}mirror_${letter}`], value);
        const [bx, by] = beamLanding(d.state, i);
        assert.equal(Math.sign(bx - x), side, `${text} is drawn ${text}`);
        assert.ok(by > 216, 'on the floor in front of the mirror');
        assert.match(said, new RegExp(`^The cyan beam .*\\b${value === 'center' ? 'middle' : text}\\b`));
        if (value !== home) assert.match(said, value === 'center' ? /short of the brass receiver\.$/ : /misses the brass receiver\.$/);
        assert.equal(/square onto the brass receiver/.test(said), value === home);
        assert.equal(beamsHome(d.state)[i], value === home);
        assert.deepEqual(String([bx, by]) === String(receiverAt(i)), value === home, 'home is where the receiver is');
        // The light itself is on that tick and no other, in view above the choice bar.
        const cam = worldModule.cameraFor(d.state, world);
        const [sx, sy] = [bx - cam.x, by - cam.y];
        if (value !== home) assert.ok(sy + 6 < Math.min(...layout.choiceRects(d.state).map((r) => r.y ?? r[1])));
        assert.ok(sx > 0 && sx < VIEW_W);
        const lit = picture(d.state);
        const dark = picture({ ...d.state, flags: { ...d.state.flags, [BEAMS[i]]: false } });
        for (const [, tick, at] of STOPS) {
          const tx = x + at * TICK_REACH - cam.x;
          if (tx - 6 < 0 || tx + 6 > VIEW_W) continue;
          assert.equal(changed(lit, dark, [tx - 6, sy - 5, 12, 10]) > 60, tick === text, `light on the ${tick} tick at ${text}`);
        }
      }
      assert.equal(d.state.mode, 'play', 'the receiver ends the turning');
      assert.equal(d.state.flags[OPTICAL], undefined, 'the other beam is still missing');
      assert.match(walkThrough(d, `${U03}.mirror_${letter}`), new RegExp(`${name}, square onto the brass receiver`));
      assert.equal(d.state.mode, 'play');
    });
  }
}

test('with no beam from the surface a mirror still turns, points out its receiver, and claims no light', () => {
  const d = start(U03, { spawn: 'from_u04' });
  open(d, U03 + '.mirror_b');
  d.choose('Center');
  assert.match(d.read().join(' '), /^Gimbal Mirror B points Center, into empty stone\. A tarnished brass receiver sits on the floor in this bay\.$/);
  d.choose('East');
  assert.match(d.read().join(' '), /^Gimbal Mirror B points East, square at its brass receiver\. All it wants now is a beam\.$/);
  assert.deepEqual(beamsHome(d.state), [false, false, false]);
});

for (const { i, letter, home, name } of MIRRORS) {
  test(`Mirror ${letter.toUpperCase()}: nothing said away from its receiver gives the way, with a beam or without, but the floor shows it`, () => {
    const names = new RegExp(`\\b${name}(ern|ward)?\\b|${home === 'right' ? 'right' : 'left'}\\b`, 'i');
    for (const flags of [[], BEAMS.filter((_, at) => at !== 3 - i)]) {
      for (const [value, text] of STOPS.filter(([stop]) => stop !== home)) {
        const d = start(U03, { spawn: 'from_u04', flags, controls: { [`${S}mirror_${letter}`]: value } });
        const said = [walkThrough(d, `${U03}.mirror_${letter}`)]; // walking up to it
        d.choose(text); // and turning it
        said.push(d.read().join(' '));
        for (const line of said) {
          assert.match(line, /brass receiver/);
          assert.doesNotMatch(line, names, `${text}, ${flags.length} beams`);
        }
        d.press('cancel');
        assert.equal(d.state.mode, 'play');
        // Of the three ticks on the floor, the one with the answer has the most brass on it.
        const cam = worldModule.cameraFor(d.state, world);
        const brass = STOPS.map(([, , side]) => {
          const [rx, ry] = [receiverAt(i)[0] + (side - (home === 'right' ? 1 : -1)) * TICK_REACH - cam.x, receiverAt(i)[1] - cam.y];
          return count(picture(d.state), [rx - 7, ry - 7, 14, 14], (r, g, b) => r > 150 && r > b + 60);
        });
        const at = STOPS.findIndex(([stop]) => stop === home);
        assert.ok(brass.every((n, stop) => stop === at || n < brass[at]), `${text}: brass ${brass}`);
      }
    }
  });
}

test('older saves load: a finished optical lock shows both beams home, and an unfinished one can be finished', () => {
  const centred = { [S + 'mirror_b']: 'center', [S + 'mirror_c']: 'center' };
  const reload = (d) => deserialize(serialize(d.state), world);
  const done = reload(start(U03, { spawn: 'from_u04', flags: [...BEAMS, OPTICAL], controls: centred }));
  assert.ok(done, 'the values are still in their domains');
  assert.deepEqual(beamsHome(done), [true, true, true]);
  for (const { i, letter, home } of MIRRORS) {
    assert.deepEqual(beamLanding(done, i), receiverAt(i));
    assert.equal(mirrorFrame(done, letter), STOPS.findIndex(([value]) => value === home));
  }

  const d = start(U03, { spawn: 'from_u04', flags: BEAMS, controls: centred });
  assert.deepEqual(beamsHome(reload(d)), [true, false, false]);
  for (const { letter, name } of MIRRORS) pick(d, `${U03}.mirror_${letter}`, name);
  assert.equal(d.state.flags[OPTICAL], true);
});

for (const input of INPUTS) {
  test(`an older save with B East and C West, wrong stops in its day, gets its lock from either mirror or the comparator, by ${input}`, () => {
    const seeds = JSON.parse(readFileSync(new URL('../tools/act3-seeds.json', import.meta.url), 'utf8'));
    for (const slug of ['mirror_b', 'mirror_c', 'phase_comparator']) {
      const old = structuredClone(seeds['optical-mirrors']); // a played game with all three beams down, at the vault
      Object.assign(old.controls, { [S + 'mirror_a']: 'lunar', [S + 'mirror_b']: 'right', [S + 'mirror_c']: 'left' });
      const d = createDriver(world, { input, room: U03, spawn: 'from_u04', startMode: 'play' });
      d.state = deserialize(JSON.stringify(old), world);
      assert.deepEqual([d.state.cityPhase, d.state.flags[OPTICAL], ...BEAMS.map((id) => d.state.flags[id])], ['changed', undefined, true, true, true]);

      const said = walkThrough(d, `${U03}.${slug}`);
      assert.match(said, slug === 'phase_comparator' ? /B \(BEACON\): GREEN.*C \(DOME\): GREEN.*OPTICAL LOCK: GREEN\./ : /^Plaza, Beacon and Dome\. Three cyan beams meet/);
      assert.deepEqual([d.state.mode, d.state.flags[OPTICAL]], ['play', true], slug);
      assert.equal(d.events.filter(({ id }) => id === 'beam_lock').length, 1);
      assert.equal(deserialize(d.save, world).flags[OPTICAL], true, 'and it is saved');
      walkThrough(d, `${U03}.mirror_b`);
      walkThrough(d, `${U03}.phase_comparator`);
      assert.equal(d.events.filter(({ id }) => id === 'beam_lock').length, 1, 'once only');
      // On to the end of the act, once each way in, shared between the two hands.
      if ((slug === 'mirror_c') !== (input === 'pointer')) continue;
      masterLocks.hydraulic(d);
      assert.equal(d.state.flags[S + 'core_iris_open'], true);
      phaseLock(d);
      assert.equal(d.state.flags[S + 'act3_complete'], true);
    }
  });
}

test('an older save that only knows it has the whole chord still has every clue', () => {
  const d = start(CITY, { spawn: 'from_p1', flags: [N + 'chord_observed'] });
  assert.match(sketch(d), /LOW is III.*one notch above LOW.*sum to VIII, no two alike/);
  assert.match(walkThrough(d, C + 'whispering_cistern'), /SUM TO VIII/);
  assert.equal(d.state.flags[N + 'chord_observed'], true);
});

test('the ticks of U03 are laid on open floor, clear of everything solid', () => {
  const { entities } = getRoom(world, U03, 'changed');
  for (const { i, x } of MIRRORS) {
    for (const dx of [-TICK_REACH, 0, TICK_REACH]) {
      const [tx, ty] = [x + dx, receiverAt(i)[1]];
      for (const e of entities.filter(({ solid }) => solid)) {
        const [fx, fy, fw, fh] = worldModule.getFootprint(e, world);
        assert.ok(tx + 7 <= fx || tx - 7 >= fx + fw || ty + 5 <= fy || ty - 5 >= fy + fh, e.id);
      }
    }
  }
});
