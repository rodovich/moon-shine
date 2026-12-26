import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { facingToward, findPath, findPathToEntity, reachPoints } from '../src/engine/pathfinding.js';
import { step } from '../src/engine/simulation.js';
import { createState } from '../src/engine/state.js';
import { UI_LAYOUT } from '../src/engine/ui-layout.js';
import {
  BODY, CELL, buildCollisionGrid, controlValue, createWorld, getFootprint, getRoom,
  getVisibleEntities, isBodyFree, isDoorOpen, isInteractive, isSolidEntity, rectCenter,
} from '../src/engine/world.js';
import { measureText } from '../src/gfx/font.js';
import { createViewState, render } from '../src/gfx/renderer.js';
import { VIEW_H, VIEW_W, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { createDriver } from './helpers/driver.js';

const world = createWorld(CONTENT);
const U01 = 'selenostat.u01';
const U02 = 'selenostat.u02';
const U03 = 'selenostat.u03';
const U04 = 'selenostat.u04';
const feet = ({ x, y }) => [x, y];
/** In U04, past the moment in which the notebook catches up with her. */
const inU04 = () => {
  const d = createDriver(world, { room: U04, spawn: 'from_u02', startMode: 'play' });
  d.state.flags['selenostat.u04_entered'] = true;
  return d;
};
const pointAt = (grid, from, to) => findPath(grid, from, to).at(-1) ?? from;

const allReleased = {
  'calavero.p1_bakery_open': true,
  'calavero.u01_mezzanine_ladder_down': true,
  'calavero.u02_bulkhead_open': true,
  'selenostat.u03_door_open': true,
  'selenostat.u04_u03_hatch_open': true,
  'selenostat.p3_pipefitter_open': true,
  'selenostat.core_iris_open': true,
};

function layout(id, flags = {}, { phase = 'normal', spawn } = {}) {
  const state = createState(world, { room: id, spawn, startMode: 'play' });
  state.cityPhase = phase;
  Object.assign(state.flags, flags);
  const room = getRoom(world, id, phase);
  return {
    room,
    state,
    grid: buildCollisionGrid(room, state, world),
    entities: getVisibleEntities(room, state, world),
  };
}

function reachable(grid, from, entity) {
  return findPathToEntity(grid, from, { ...entity, footprint: getFootprint(entity, world) }).reached;
}

function walkThrough(d, id) {
  d.interact(id);
  d.idle();
  return d.read().join(' ');
}

function useItem(d, item, target) {
  d.use(item, target);
  return d.read().join(' ');
}

test('U03 (34x26) and U04 (36x26) have exact dimensions and U04 sump drains in changed phase', () => {
  const u03 = getRoom(world, U03, 'normal');
  assert.equal(u03.ground.length, 26);
  assert.ok(u03.ground.every((row) => row.length === 34));

  const u04Normal = getRoom(world, U04, 'normal');
  const u04Changed = getRoom(world, U04, 'changed');
  assert.equal(u04Normal.ground.length, 26);
  assert.ok(u04Normal.ground.every((row) => row.length === 36));
  assert.equal(u04Changed.ground.length, 26);
  assert.ok(u04Changed.ground.every((row) => row.length === 36));
  assert.ok(u04Normal.ground[22].includes('wwwwwwwwwwwwwwww'));
  assert.ok(!u04Changed.ground[22].includes('w'));
  assert.ok(u04Changed.ground[22].includes('vvvvvvvvvvvvvvvv'));
});

for (const id of [U01, U02, U03, U04]) {
  for (const phase of ['normal', 'changed']) {
    test(`${id} (${phase}) connects every spawn to every visible target and open doorway`, () => {
      const { room, state, grid, entities } = layout(id, allReleased, { phase });
      for (const [spawn, at] of Object.entries(room.spawns)) {
        assert.ok(isBodyFree(grid, ...feet(at)), `${id} ${phase} ${spawn}`);
        const failures = entities.filter(isInteractive)
          .filter((entity) => !reachable(grid, feet(at), entity))
          .map(({ id: eid }) => eid);
        assert.deepEqual(failures, [], `${id} ${phase} ${spawn}`);
        // The ladder down to U05 is under water until the Change.
        for (const door of room.doors.filter((door) => isDoorOpen(door, state, world))) {
          const to = rectCenter(door.rect);
          assert.deepEqual(pointAt(grid, feet(at), to), to, `${id} ${phase} ${spawn} -> ${door.id}`);
        }
      }
    });
  }
}

const mountedOrFlat = new Set(['shaft_plaque']);

for (const roomId of [U03, U04]) {
  test(`${roomId} standing props block Cheryl and answer keyboard interaction from every walkable side`, () => {
    const solidFailures = new Set();
    const keyFailures = new Set();
    const cardinalSpots = ([x, y, w, h]) => {
      w = Math.ceil((x + w) / CELL) * CELL - Math.floor(x / CELL) * CELL;
      h = Math.ceil((y + h) / CELL) * CELL - Math.floor(y / CELL) * CELL;
      x = Math.floor(x / CELL) * CELL;
      y = Math.floor(y / CELL) * CELL;
      return [
        ['down', Array.from({ length: w - 1 }, (_, i) => [x + i + 1, y - BODY])],
        ['up', Array.from({ length: w - 1 }, (_, i) => [x + i + 1, y + h + BODY])],
        ['right', Array.from({ length: h - 1 }, (_, i) => [x - BODY, y + i + 1])],
        ['left', Array.from({ length: h - 1 }, (_, i) => [x + w + BODY, y + i + 1])],
      ];
    };
    for (const phase of ['normal', 'changed']) {
      for (const flags of [{}, allReleased]) {
        const { state, grid, entities } = layout(roomId, { 'selenostat.u04_entered': true, ...flags }, { phase });
        for (const entity of entities) {
          const slug = entity.id.split('.').at(-1);
          if (isSolidEntity(entity, world)) {
            const [x, y, w, h] = getFootprint(entity, world);
            for (let sx = x; sx < x + w; sx++) {
              for (let sy = y; sy < y + h; sy++) {
                if (isBodyFree(grid, sx, sy)) solidFailures.add(entity.id);
              }
            }
          }
          if (!isInteractive(entity)) continue;
          const footprint = getFootprint(entity, world);
          const answers = (facing, [x, y]) => {
            const probe = structuredClone(state);
            Object.assign(probe.cheryl, { x, y, facing });
            step(probe, world, {});
            if (probe.ui.focusTarget !== entity.id) return false;
            step(probe, world, { interact: true });
            return probe.script?.stack[0].id === entity.interact;
          };
          if (mountedOrFlat.has(slug)) {
            const reaches = reachPoints(entity);
            const ok = reaches.some((at) => isBodyFree(grid, ...at) &&
              answers(facingToward(at, rectCenter(footprint)), at));
            if (!ok) keyFailures.add(`${entity.id} (${phase})`);
          } else {
            let answered = false;
            for (const [facing, points] of cardinalSpots(footprint)) {
              const free = points.filter((at) => isBodyFree(grid, ...at));
              if (free.length === 0) continue;
              const found = free.some((at) => answers(facing, at));
              if (!found) keyFailures.add(`${entity.id} (${phase}), facing ${facing}`);
              answered ||= found;
            }
            if (!answered) keyFailures.add(`${entity.id} (${phase}), no answer`);
          }
        }
      }
    }
    assert.deepEqual([...solidFailures], []);
    assert.deepEqual([...keyFailures], []);
  });
}

test('all 19 carried items fit the Use prompt on every U03 and U04 target', () => {
  const items = Object.values(world.items)
    .filter(({ id }) => !['terrace.rubber_stopper', 'terrace.coldbox_key', 'terrace.margo_glass', 'terrace.cheryl_glass'].includes(id));
  for (const roomId of [U03, U04]) {
    for (const target of getRoom(world, roomId).entities.filter(isInteractive)) {
      for (const item of items) {
        const prompt = `Use ${item.name} on ${target.name}`;
        assert.ok(measureText(prompt) <= UI_LAYOUT.prompt.w - 12, prompt);
      }
    }
  }
});

for (const input of ['keyboard', 'pointer']) {
  test(`full U01 <-> U03 <-> U04 <-> U02 underground loop works by ${input} alone`, () => {
    const d = createDriver(world, { input, room: U01, spawn: 'from_p1', startMode: 'play' });
    Object.assign(d.state.flags, {
      'calavero.first_descent_seen': true,
      'selenostat.bottle_seen': true,
      'calavero.p1_bakery_open': true,
      'calavero.u02_bulkhead_open': true,
    });

    // Open U01 -> U03 wheel door and enter U03.
    const wheelLine = walkThrough(d, U01 + '.u03_wheel');
    assert.match(wheelLine, /Optical Prism Vault/);
    assert.equal(d.state.flags['selenostat.u03_door_open'], true);
    walkThrough(d, U01 + '.south_door');
    assert.equal(d.state.currentRoom, U03);

    // East door to U04 is locked from the U03 side before unlatching inside U04.
    assert.match(walkThrough(d, U03 + '.east_door'), /Dogged shut from the far side/);
    assert.equal(d.state.currentRoom, U03);

    // Return north to U01, cross east to U02, descend south into U04.
    walkThrough(d, U03 + '.north_door');
    assert.equal(d.state.currentRoom, U01);
    walkThrough(d, U01 + '.east_door');
    assert.equal(d.state.currentRoom, U02);
    walkThrough(d, U02 + '.south_door');
    assert.equal(d.state.currentRoom, U04);

    // Unbolt P3 inner deadbolt and unlatch U04 <-> U03 cross-gallery hatch.
    assert.match(walkThrough(d, U04 + '.p3_deadbolt'), /heavy brass deadbolt/);
    assert.equal(d.state.flags['selenostat.p3_pipefitter_open'], true);
    walkThrough(d, U04 + '.p3_door');
    assert.equal(d.state.currentRoom, 'calavero.city');
    walkThrough(d, 'calavero.city.p3_door');
    assert.equal(d.state.currentRoom, U04);

    assert.match(walkThrough(d, U04 + '.u03_hatch'), /bronze latch clears/);
    assert.equal(d.state.flags['selenostat.u04_u03_hatch_open'], true);
    walkThrough(d, U04 + '.west_door');
    assert.equal(d.state.currentRoom, U03);
    walkThrough(d, U03 + '.east_door');
    assert.equal(d.state.currentRoom, U04);
  });
}

test('PZL-201 underground: Mirror A control and awning retraction resolve in either order', () => {
  // Order 1: Mirror A aligned first while Shaft A is dark, then awning retracts.
  const d1 = createDriver(world, { room: U03, spawn: 'from_u01', startMode: 'play' });
  assert.equal(controlValue(d1.state, world, 'selenostat.mirror_a'), 'off');
  d1.interact(U03 + '.mirror_a');
  d1.read();
  assert.equal(d1.state.script.choice.layout, 'bottom');
  assert.equal(d1.state.script.choice.options[d1.state.script.choice.cursor].text, '(Aim at Auxiliary Power Relay)');
  d1.choose('(Aim at Auxiliary Power Relay)');
  const darkLine = d1.read().join(' ');
  assert.match(darkLine, /Shaft A is dark/);
  assert.equal(d1.state.mode, 'play', 'menu closes once aimed so an extra Z cannot undo it');
  assert.equal(controlValue(d1.state, world, 'selenostat.mirror_a'), 'aux');
  assert.ok(!d1.state.flags['selenostat.act2_aux_power_on']);
  // Reopening while already aligned defaults cursor to (Step back), never (Return to Unaligned).
  d1.interact(U03 + '.mirror_a');
  d1.read();
  assert.equal(d1.state.script.choice.options[d1.state.script.choice.cursor].text, '(Step back)');
  // Returning to unaligned still works when deliberately selected.
  d1.choose('(Return to Unaligned)');
  const neutral = d1.read().join(' ');
  assert.match(neutral, /neutral stop/);
  assert.doesNotMatch(neutral, /rotating brass gimbal/);
  assert.equal(controlValue(d1.state, world, 'selenostat.mirror_a'), 'off');
  d1.choose('(Step back)');
  d1.read();
  assert.equal(d1.state.mode, 'play');

  // Order 2: Awning already retracted before rotating Mirror A.
  const d2 = createDriver(world, { room: U03, spawn: 'from_u01', startMode: 'play' });
  d2.state.flags['calavero.awning_retracted'] = true;
  d2.interact(U03 + '.mirror_a');
  d2.read();
  d2.choose('(Aim at Auxiliary Power Relay)');
  const litLine = d2.read().join(' ');
  assert.match(litLine, /AUX POWER is green/);
  assert.equal(d2.state.mode, 'play');
  assert.equal(d2.state.flags['selenostat.act2_aux_power_on'], true);
  assert.match(walkThrough(d2, U03 + '.aux_power_relay'), /steady green lamp/);
});

test('PZL-202 and PZL-203 underground: telemetry card slot and trim pan balance work through intents', () => {
  const d = inU04();
  d.state.inventory.push('selenostat.telemetry_card', 'calavero.meridian_brass_weight');

  // PZL-202: slot Dr. Vane's brass telemetry card into the Control Gallery console.
  const slotLine = useItem(d, 'selenostat.telemetry_card', U04 + '.interlock_console');
  assert.match(slotLine, /TELEMETRY lamp flips from red to steady green/);
  assert.equal(d.state.flags['selenostat.act2_telemetry_on'], true);
  assert.ok(!d.state.inventory.includes('selenostat.telemetry_card'));

  // PZL-203: place the 1 kg Meridian weight onto the Trim Balance Pan with capstan already pulled.
  d.state.flags['calavero.harbor_capstan_pulled'] = true;
  const panLine = useItem(d, 'calavero.meridian_brass_weight', U04 + '.trim_pan');
  assert.match(panLine, /BALLAST lamp on the Control Gallery snaps to green/);
  assert.equal(d.state.flags['selenostat.trim_weight_placed'], true);
  assert.equal(d.state.flags['selenostat.act2_ballast_ready'], true);
  assert.ok(!d.state.inventory.includes('calavero.meridian_brass_weight'));
});

test('PZL-204: blocked emergency lever names each missing interlock, then fires the Great City Change', () => {
  const interlocks = [
    ['selenostat.act2_aux_power_on', /AUX POWER lamp is RED/],
    ['selenostat.act2_telemetry_on', /TELEMETRY lamp is RED/],
    ['selenostat.act2_ballast_ready', /BALLAST lamp is RED/],
  ];

  // Test each single missing interlock in turn.
  for (const [missing, pattern] of interlocks) {
    const d = inU04();
    for (const [flag] of interlocks) if (flag !== missing) d.state.flags[flag] = true;
    const text = walkThrough(d, U04 + '.emergency_lever');
    assert.match(text, pattern, missing);
    for (const [other, otherPattern] of interlocks) {
      if (other !== missing) assert.doesNotMatch(text, otherPattern, other);
    }
    assert.equal(d.state.cityPhase, 'normal');
  }

  // Now enable all three interlocks and pull the red Emergency Lever!
  const d = inU04();
  d.state.flags['selenostat.act2_aux_power_on'] = true;
  d.state.flags['selenostat.act2_telemetry_on'] = true;
  d.state.flags['selenostat.act2_ballast_ready'] = true;
  d.state.flags['selenostat.u04_u03_hatch_open'] = true;

  assert.match(walkThrough(d, U04 + '.u05_door'), /Flooded solid/);
  const climax = walkThrough(d, U04 + '.emergency_lever');
  assert.match(climax, /DRY-DOCK CALIBRATION LOCKDOWN ACTIVE/);
  assert.equal(d.state.cityPhase, 'changed');
  assert.equal(d.state.flags['selenostat.act2_complete'], true);
  assert.equal(controlValue(d.state, world, 'selenostat.mirror_a'), 'lunar');
  assert.ok(d.state.notebook.some((n) => n.id === 'selenostat.note.dry_dock'));

  // Post-Change diagnostic printer, drained ladder to U05 and back, and idempotent lever.
  assert.match(walkThrough(d, U04 + '.diagnostic_printer'), /40 \/ 40 \/ 40 BAR/);
  walkThrough(d, U04 + '.u05_door');
  assert.equal(d.state.currentRoom, 'selenostat.u05');
  walkThrough(d, 'selenostat.u05.north_door');
  assert.equal(d.state.currentRoom, U04);
  assert.match(walkThrough(d, U04 + '.emergency_lever'), /One accidental tide-drain per afternoon/);

  // Cross into U03 to confirm Mirror A locked on lunar track and Iris Door frontier text.
  walkThrough(d, U04 + '.west_door');
  assert.equal(d.state.currentRoom, U03);
  assert.match(walkThrough(d, U03 + '.mirror_a'), /south lunar track/);
  assert.match(walkThrough(d, U03 + '.iris_door'), /U07 \(The Selenostat Core\)/);
  assert.match(walkThrough(d, U03 + '.vane_log_3'), /180 degrees out of phase/);
});

test('U03 and U04 render full frames cleanly in normal and changed phases', () => {
  setCanvasFactory(createPixelCanvas);
  for (const roomId of [U03, U04]) {
    for (const phase of ['normal', 'changed']) {
      const state = createState(world, { room: roomId, startMode: 'play' });
      state.cityPhase = phase;
      const surface = createSurface(VIEW_W, VIEW_H);
      render(surface.ctx, state, world, createViewState());
      for (let i = 3; i < surface.canvas.data.length; i += 4) {
        if (surface.canvas.data[i] !== 255) assert.fail(`${roomId} (${phase}) has a transparent pixel`);
      }
    }
  }
});
