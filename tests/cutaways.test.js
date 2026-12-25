// Payoffs shown on screen (issue 58): the cutaway step, the Iris Door, the AUX beam and the brass chute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';
import { createState, deserialize, serialize } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createSurface, setCanvasFactory, VIEW_H, VIEW_W } from '../src/gfx/surface.js';
import { configureRenderer, createViewState, propsFor, render } from '../src/gfx/renderer.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, U02, U03, U06, pick, walkThrough } from './helpers/story.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const S = 'selenostat.';
const IRIS = S + 'core_iris_open';
const AUX = S + 'act2_aux_power_on';
const LOCKS = ['optical', 'acoustic', 'hydraulic'].map((name) => `${S}act3_${name}_locked`);
const BEAMS = ['a', 'b', 'c'].map((letter) => `${N}beam_${letter}_locked`);
const AWAY = { room: U03, x: 272, y: 392 };
const LIMIT = 3000;

const world = worldModule.createWorld({
  ...CONTENT,
  scripts: {
    ...CONTENT.scripts,
    'test.round_trip': [{ cutaway: AWAY }, { wait: 30 }, { cutaway: null }, { say: 'Back.' }],
    'test.forgetful': [{ cutaway: AWAY }, { wait: 5 }],
    'test.leaves': [{ cutaway: AWAY }, { goto: U02, spawn: 'from_u01' }, { wait: 5 }],
    'test.nowhere': [{ cutaway: { room: 'selenostat.u99', x: 0, y: 0 } }],
  },
});

function start(room, { input, spawn, phase = 'changed', flags = [], controls = {}, items = [] } = {}) {
  const d = createDriver(world, { input, room, spawn, startMode: 'play' });
  d.state.cityPhase = phase;
  for (const flag of [N + 'arrival_seen', N + 'first_descent_seen', N + 'changed_reveal_seen', S + 'u06_entered', ...flags]) d.state.flags[flag] = true;
  Object.assign(d.state.controls, controls);
  d.state.inventory.push(...items);
  return d;
}

const run = (d, id) => startScript({ state: d.state, world, events: d.events }, id);
const home = ({ currentRoom, cheryl: { x, y } }) => [currentRoom, x, y];
const sounds = (d) => d.events.filter(({ type }) => type === 'sfx').map(({ id }) => id);

/** Read a scene to its end, calling `each` on every tick. */
function watch(d, each) {
  for (let i = 0; d.state.mode === 'script'; i++) {
    assert.ok(i < LIMIT, 'the scene ends');
    each(d.state);
    if (d.state.script.wait.type === 'say') d.confirm();
    else d.tick();
  }
}

/** The scene as it was seen: `[room, ticks]` for each stretch with a cutaway up, and all its lines. */
function record(d) {
  const at = home(d.state);
  const views = [];
  const lines = [];
  let last = null;
  watch(d, (state) => {
    assert.deepEqual(home(state), at, 'she stays where she is');
    const room = state.cutaway?.room ?? null;
    if (views.at(-1)?.[0] !== room) views.push([room, 0]);
    views.at(-1)[1]++;
    const { dialog } = state.script;
    if (dialog && dialog.lines !== last) lines.push(dialog.lines.join(' '));
    last = dialog?.lines ?? null;
  });
  assert.deepEqual([d.state.cutaway, d.state.camera, d.state.screen.fade], [null, null, 0]);
  return { cuts: views.filter(([room]) => room), text: lines.join(' ') };
}

// --- The step -------------------------------------------------------------------------

test('a cutaway changes the view in the dark and nothing else', () => {
  const d = start(U06);
  const before = home(d.state);
  const visited = [...d.state.visitedRooms];
  run(d, 'test.round_trip');
  let shown = null;
  let changes = 0;
  watch(d, (state) => {
    const room = state.cutaway?.room ?? null;
    if (room !== shown) {
      changes++;
      assert.equal(state.screen.fade, 1, 'the cut is made in the dark');
    }
    shown = room;
    assert.deepEqual(home(state), before);
  });
  assert.equal(changes, 2);
  assert.deepEqual(d.state.visitedRooms, visited);
  assert.ok(!d.events.some(({ type }) => type === 'room' || type === 'music'));
});

test('no script can end, or change room, with a cutaway still up', () => {
  for (const [id, room] of [['test.forgetful', U06], ['test.leaves', U02]]) {
    const d = start(U06);
    run(d, id);
    d.read();
    assert.deepEqual([d.state.mode, d.state.currentRoom, d.state.cutaway, d.state.screen.fade], ['play', room, null, 0], id);
  }
  assert.throws(() => run(start(U06), 'test.nowhere'), /Unknown room/);
});

test('a save made on any tick of a cutaway leaves it out, and plays on to her own room', () => {
  const d = start(U06, { flags: [...LOCKS, ...BEAMS] });
  const before = home(d.state);
  run(d, S + 'act3.check_iris');
  let saves = 0;
  watch(d, (state) => {
    const text = serialize(state);
    assert.ok(!Object.hasOwn(JSON.parse(text), 'cutaway'));
    const loaded = deserialize(text, world);
    assert.ok(loaded, 'the save is usable');
    assert.equal(loaded.cutaway, null);
    for (let i = 0; loaded.mode === 'script'; i++) {
      assert.ok(i < LIMIT, 'the loaded scene ends');
      step(loaded, world, { interact: i % 2 === 0 });
    }
    assert.deepEqual(home(loaded), before);
    assert.deepEqual([loaded.flags[IRIS], loaded.cutaway, loaded.camera, loaded.screen.fade], [true, null, null, 0]);
    saves++;
  });
  assert.ok(saves > 150);
});

test('a save cannot bring a cutaway in, nor one on its way to a room this build lacks', () => {
  const d = start(U06);
  const raw = JSON.parse(serialize(d.state));
  assert.equal(deserialize(JSON.stringify({ ...raw, cutaway: AWAY }), world).cutaway, null);
  run(d, 'test.round_trip');
  const midway = JSON.parse(serialize(d.state));
  assert.equal(midway.script.wait.type, 'cutaway');
  assert.ok(deserialize(JSON.stringify(midway), world));
  midway.script.wait.to.room = 'selenostat.u99';
  assert.equal(deserialize(JSON.stringify(midway), world), null);
});

test('the renderer draws the other room between bars, without Cheryl, and does not touch the state', () => {
  const d = start(U06);
  run(d, 'test.round_trip');
  while (d.state.script.wait.type !== 'ticks') d.tick();
  const frame = (state) => {
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, state, world, createViewState());
    return s.ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
  };
  const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
  const before = structuredClone(d.state);
  const away = frame(d.state);
  assert.deepEqual(d.state, before);
  assert.ok(!same(away, frame({ ...d.state, cutaway: null })));
  for (const y of [0, VIEW_H - 1]) assert.deepEqual([...away.slice(y * VIEW_W * 4, y * VIEW_W * 4 + 3)], [0x0b, 0x09, 0x14]);
  // Wherever she stands in her own room, she is not in this one.
  assert.ok(same(away, frame({ ...d.state, cheryl: { ...d.state.cheryl, x: 272, y: 340 } })));
});

// --- The Iris Door --------------------------------------------------------------------

const TURNED = { [S + 'mirror_a']: 'lunar', [S + 'mirror_b']: 'center', [S + 'mirror_c']: 'center' };
const without = (i) => LOCKS.filter((_, at) => at !== i);
/** The last lock from each place it can be set, up to the player's final input. */
const LAST_LOCKS = {
  'U06, by the valves': (input) => {
    const d = start(U06, { input, flags: without(2), controls: { [S + 'pillar_a']: 60, [S + 'pillar_b']: 30, [S + 'pillar_c']: 30 } });
    d.interact(U06 + '.valve_l');
    return d;
  },
  'U02, by the forks': (input) => {
    const d = start(U02, {
      input, spawn: 'from_u04', flags: [...without(1), N + 'u02_bulkhead_open'], items: [N + 'tuning_spanner'],
      controls: { [S + 'baffle_low']: 'III', [S + 'baffle_mid']: 'I' },
    });
    d.interact(U02 + '.baffle_high');
    d.choose('Notch IV');
    return d;
  },
  'the belfry, by the last beam': (input) => {
    const d = start('calavero.belfry', {
      input, spawn: 'from_r04', flags: [...without(0), BEAMS[0], BEAMS[2], N + 'tube_introduced'], controls: TURNED,
    });
    walkThrough(d, 'calavero.belfry.azimuth_mirror');
    d.sight(3);
    return d;
  },
};

for (const [place, setUp] of Object.entries(LAST_LOCKS)) {
  for (const input of ['keyboard', 'pointer']) {
    test(`the Iris Door opens on screen when the last lock is set from ${place}, by ${input}`, () => {
      const d = setUp(input);
      const { cuts, text } = record(d);
      assert.equal(cuts.length, 1, 'one cutaway');
      const [[room, ticks]] = cuts;
      assert.equal(room, U03);
      assert.ok(ticks >= 120 && ticks <= 180, `two to three seconds, not ${ticks} ticks`);
      assert.equal(d.state.flags[IRIS], true);
      assert.equal(sounds(d).filter((id) => id === 'iris_open').length, 1);
      assert.match(text, /The Selenostat Core awaits\.$/);
    });
  }
}

test('the Iris Door is panned to when the last mirror is turned in U03 itself', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = start(U03, { input, flags: [...without(0), ...BEAMS], controls: { ...TURNED, [S + 'mirror_b']: 'left' } });
    d.interact(U03 + '.mirror_b');
    d.choose('Center');
    let held = 0;
    watch(d, (state) => {
      assert.equal(state.cutaway, null);
      assert.equal(state.screen.fade, 0);
      if (state.flags[IRIS] && state.camera?.x === 272 && state.camera.y === 308) held++;
    });
    assert.ok(held >= 100, `the door is in view for ${held} ticks`);
    assert.deepEqual([d.state.currentRoom, d.state.camera, d.state.flags[IRIS]], [U03, null, true]);
  }
});

test('the three lamps turn cyan one by one, then the iris widens frame by frame and stays open for 45 ticks', () => {
  const d = start(U06, { flags: LOCKS });
  run(d, S + 'act3.check_iris');
  const lamps = [];
  const frames = [];
  let open = 0;
  watch(d, (state) => {
    if (!state.cutaway) return;
    const room = worldModule.getRoom(world, U03, 'changed');
    const doors = worldModule.getVisibleEntities(room, state, world).filter(({ id }) => id.startsWith(U03 + '.iris_door'));
    assert.equal(doors.length, 1);
    const props = propsFor(doors[0], state);
    const lit = props.filter(({ name }) => name === 'iris_lamp_cyan').length;
    if (props[0].name === 'iris_door_locked' && lamps.at(-1) !== lit) lamps.push(lit);
    if (props[0].name === 'iris_door_opening' && frames.at(-1) !== props[0].frame) frames.push(props[0].frame);
    if (props[0].name === 'iris_door_open') open++;
  });
  assert.deepEqual(lamps, [0, 1, 2, 3]);
  assert.deepEqual(frames, [0, 1, 2, 3, 4, 5]);
  assert.ok(open >= 45);
});

// --- AUX POWER ------------------------------------------------------------------------

function showCovenant(mirror, input) {
  const d = start(CITY, {
    input, spawn: 'from_p1', phase: 'normal', items: [N + 'sunlight_covenant'], flags: [N + 'bellini_named', N + 'tourist_moved'],
    controls: { [S + 'mirror_a']: mirror },
  });
  d.interact(N + 'bellini');
  d.choose('(Show sunlight covenant)');
  return d;
}

test('with Mirror A aimed, the awning cuts to the sun coming down and lighting the relay', () => {
  for (const input of ['keyboard', 'pointer']) {
    const d = showCovenant('aux', input);
    const stages = [];
    const each = d.tick;
    d.tick = (intents) => {
      const events = each(intents);
      if (d.state.cutaway) {
        assert.equal(d.state.flags[N + 'awning_retracted'], true, 'the awning is up first');
        const room = worldModule.getRoom(world, U03, 'normal');
        const nameOf = (slug) => propsFor(room.entities.find(({ id }) => id === `${U03}.${slug}`), d.state)[0].name;
        const stage = `${nameOf('mirror_a')} ${nameOf('aux_power_relay')}`;
        if (stages.at(-1) !== stage) stages.push(stage);
      }
      return events;
    };
    const { cuts, text } = record(d);
    assert.deepEqual(cuts.map(([room]) => room), [U03]);
    assert.ok(cuts[0][1] >= 90 && cuts[0][1] <= 150, `about two seconds, not ${cuts[0][1]} ticks`);
    assert.deepEqual(stages, [
      'gimbal_mirror_a_aux aux_power_relay', 'gimbal_mirror_a_aux_lit aux_power_relay', 'gimbal_mirror_a_aux_lit aux_power_relay_live',
    ]);
    assert.equal(d.state.flags[AUX], true);
    assert.match(text, /AUX POWER at the bottom/);
  }
});

test('with Mirror A turned away there is nothing to cut to', () => {
  const d = showCovenant('off');
  const { cuts, text } = record(d);
  assert.deepEqual(cuts, []);
  assert.equal(d.state.flags[AUX], undefined);
  assert.match(text, /ought to be a mirror/);
});

test('aiming Mirror A after the awning needs no cutaway: the light is there in front of her', () => {
  const d = start(U03, { phase: 'normal', flags: [N + 'awning_retracted'] });
  d.interact(U03 + '.mirror_a');
  d.choose('(Aim at Auxiliary Power Relay)');
  const relay = () => propsFor(worldModule.findEntity(d.state, world, U03 + '.aux_power_relay'), d.state)[0].name;
  d.tick();
  assert.equal(relay(), 'aux_power_relay_live');
  assert.deepEqual(record(d).cuts, []);
  assert.equal(d.state.flags[AUX], true);
});

// --- The brass chute ------------------------------------------------------------------

test('the chute is a ride every time, and gets its one line the first time', () => {
  for (const input of ['keyboard', 'pointer']) {
    let flags = [N + 'p2_tower_chute_open'];
    for (const isFirst of [true, false]) {
      const d = start(CITY, { input, spawn: 'from_belfry', phase: 'normal', flags });
      walkThrough(d, C + 'p2_chute');
      d.choose('(Slide down)');
      const { x, y } = worldModule.getRoom(world, U02).spawns.from_p2;
      let ticks = 0;
      watch(d, (state) => {
        if (state.script.wait.type !== 'say') ticks++;
        // She stands on the landing throughout: only the picture tumbles.
        if (state.currentRoom === U02) assert.deepEqual(home(state), [U02, x, y]);
      });
      assert.ok(ticks > 90 && ticks <= 150, `brisk, not ${ticks} ticks`);
      assert.ok(sounds(d).includes('chute_slide'));
      assert.deepEqual([d.state.currentRoom, d.state.cheryl.anim, d.state.screen.fade], [U02, null, 0]);
      assert.equal(d.state.flags[S + 'chute_ridden'], true);
      flags = [N + 'p2_tower_chute_open', ...(isFirst ? [S + 'chute_ridden'] : [])];
    }
  }
  const ride = (...flags) => pick(start(CITY, { spawn: 'from_belfry', phase: 'normal', flags: [N + 'p2_tower_chute_open', ...flags] }),
    C + 'p2_chute', '(Slide down)');
  assert.match(ride(), /thank Nina for the polish on that pipe/);
  assert.doesNotMatch(ride(S + 'chute_ridden'), /polish on that pipe/);
});

test('a save made anywhere on the ride down leaves her on the landing', () => {
  const state = createState(world, { room: CITY, startMode: 'play' });
  state.flags[N + 'first_descent_seen'] = true;
  startScript({ state, world, events: [] }, S + 'chute.slide');
  const { x, y } = worldModule.getRoom(world, U02).spawns.from_p2;
  for (let i = 0; state.mode === 'script'; i++) {
    assert.ok(i < LIMIT);
    const loaded = deserialize(serialize(state), world);
    for (let j = 0; loaded.mode === 'script'; j++) {
      assert.ok(j < LIMIT);
      step(loaded, world, { interact: j % 2 === 0 });
    }
    assert.deepEqual(home(loaded), [U02, x, y]);
    step(state, world, { interact: i % 2 === 0 });
  }
});
