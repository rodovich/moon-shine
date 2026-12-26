// Act 3 above ground: the belfry, the surface halves of PZL-301 to PZL-303, the saved night and
// the finale. Everything is done through a player's own input. Layouts: docs/ACT-3.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { MUSIC_TRACKS } from '../src/data/music/index.js';
import { findPath, findPathToEntity, reachPoints } from '../src/engine/pathfinding.js';
import { step } from '../src/engine/simulation.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { noteText } from '../src/engine/ui-layout.js';
import {
  buildCollisionGrid, createWorld, currentRoom, findEntity, getFootprint, getRoom, getVisibleEntities, isBodyFree,
  isDoorOpen, isInteractive, isSolidEntity, isWalker, musicFor,
} from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, T, use, walkThrough } from './helpers/story.js';

const BELFRY = 'calavero.belfry';
const B = BELFRY + '.';
const world = createWorld(CONTENT);
const INPUTS = ['keyboard', 'pointer'];
const tile = (column, row) => [column * 16 + 8, row * 16 + 8];

const SETTLED = Object.fromEntries([
  ...['arrival_seen', 'changed_reveal_seen', 'first_descent_seen', 'act1_complete', 'p1_bakery_open',
    'p2_tower_chute_open', 'p5_conservatory_open', 'conservatory_vines_cut', 'crank_oiled', 'felt_mat_placed',
    'oil_can_lent', 'aldo_named', 'archive_open', 'archive_cabinet_open', 'bellini_named', 'tourist_moved',
    'awning_retracted', 'scale_settled', 'weight_traded', 'clapper_given', 'met_tavern_keeper',
    'bell_clapper_fitted', 'ferryman_awake', 'harbor_capstan_pulled'].map((flag) => [N + flag, true]),
  ...['terrace.act0_complete', 'terrace.terrace_gate_open', 'terrace.coldbox_unlatched', 'terrace.coldbox_padlock_open',
    'terrace.coldbox_shutter_closed', 'selenostat.p3_pipefitter_open', 'selenostat.trim_weight_placed',
    'selenostat.act2_complete'].map((flag) => [flag, true]),
]);

function start({ phase = 'changed', room = CITY, spawn = 'from_p1', input, items = [], flags = {} } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  Object.assign(d.state.flags, SETTLED, flags);
  d.state.inventory = [N + 'oil_can', N + 'safety_exemption', ...items];
  return d;
}
const has = (d, slug) => d.state.inventory.includes(N + slug);
const flag = (d, slug) => d.state.flags[N + slug] === true;
const note = (d, slug) => d.state.notebook.find(({ id }) => id === N + 'note.' + slug);
const reads = (d, slug) => noteText(world.notes[N + 'note.' + slug], d.state, world);
const heard = (d, id) => d.events.some((event) => event.type === 'sfx' && event.id === id);

/** Open a choice at a target, pick from it, and return everything said on the way. */
function pick(d, target, option) {
  const before = walkThrough(d, target);
  d.choose(option);
  return `${before} ${d.read().join(' ')}`;
}

function climb(d) {
  pick(d, C + 'p2_chute', '(Climb belfry stairs)');
  assert.equal(d.state.currentRoom, BELFRY);
}

// --- The belfry ------------------------------------------------------------------------

test('the belfry is 16x14, and everything in it can be reached, stood beside and used', () => {
  const d = start({ room: BELFRY, spawn: 'from_r04' });
  const room = currentRoom(d.state, world);
  assert.equal(room.ground.length, 14);
  assert.ok(room.ground.every((row) => row.length === 16));
  const grid = buildCollisionGrid(room, d.state, world);
  const from = [d.state.cheryl.x, d.state.cheryl.y];
  assert.deepEqual(from, [120, 184]);
  assert.deepEqual(room.entities.map(({ id }) => id.replace(B, '')),
    ['azimuth_mirror', 'speaking_tube', 'belfry_oculus', 'shaft_b_well', 'harbor_bell_frame']);
  for (const entity of room.entities) {
    assert.ok(findPathToEntity(grid, from, { ...entity, footprint: getFootprint(entity, world) }).reached, entity.id);
    for (const at of reachPoints(entity)) assert.deepEqual(findPath(grid, from, at).at(-1) ?? from, at, entity.id);
    if (isSolidEntity(entity, world)) assert.ok(!isBodyFree(grid, entity.x, entity.y), entity.id);
  }
});

for (const input of INPUTS) {
  test(`up the tower, along every detent, and down again by ${input}`, () => {
    const d = start({ input });
    climb(d);
    assert.match(walkThrough(d, B + 'belfry_oculus'), /SEA-MARK III/);
    assert.match(walkThrough(d, B + 'speaking_tube'), /AHOY!.*MILES inland/);
    assert.match(walkThrough(d, B + 'azimuth_mirror'), /AZIMUTH COLLIMATOR/);
    for (const [detent, shout] of [
      [2, /^Detent 2\. Warmer! One more click seaward!$/],
      [4, /^Detent 4\. Whoa, overshot into the bay! One click back landward!$/],
      [1, /^Detent 1\. Too far inland, First Mate! Two clicks seaward!$/],
    ]) {
      d.sight(detent);
      const feedback = d.read().join(' ');
      assert.match(feedback, shout);
      assert.doesNotMatch(feedback, /AZIMUTH COLLIMATOR/);
      assert.equal(d.state.controls['calavero.belfry_mirror'], String(detent));
      assert.ok(!flag(d, 'beam_b_locked'));
      assert.deepEqual([d.state.script.stage.id, d.state.script.stage.data.detent], ['beacons_eye', detent]);
    }
    d.sight(3);
    assert.match(d.read().join(' '), /HOLD IT! Bullseye!/);
    assert.equal(d.state.mode, 'play');
    assert.equal(d.state.controls['calavero.belfry_mirror'], '3');
    assert.ok(flag(d, 'beam_b_locked') && heard(d, 'beam_lock'));
    // It latches: no more choice.
    assert.match(walkThrough(d, B + 'azimuth_mirror'), /Locked on Detent 3/);
    assert.equal(d.state.mode, 'play');
    assert.match(walkThrough(d, B + 'speaking_tube'), /Beam's still on/);
    walkThrough(d, B + 'stair_down');
    assert.equal(d.state.currentRoom, CITY);
    assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y], tile(86, 10));
  });
}

test('the tube reads back every wrong detent, so the answer never depends on the ear or on memory', () => {
  for (const [value, words] of [['1', /Two clicks seaward/], ['2', /One more click seaward/], ['4', /One click back landward/]]) {
    const d = start({ room: BELFRY, spawn: 'from_r04', flags: { [N + 'tube_introduced']: true } });
    d.state.controls['calavero.belfry_mirror'] = value;
    assert.match(walkThrough(d, B + 'speaking_tube'), words);
  }
});

test('the belfry stairs are only on offer after the Change, and the chute still works', () => {
  const options = (phase) => {
    const d = start({ phase });
    walkThrough(d, C + 'p2_chute');
    return d.state.script?.choice?.options.map(({ text }) => text) ?? [];
  };
  assert.deepEqual(options('normal'), ['(Slide down)', '(Not yet)']);
  assert.deepEqual(options('changed'), ['(Climb belfry stairs)', '(Slide down)', '(Not yet)']);
  assert.deepEqual(options('saved'), []);
  const d = start();
  pick(d, C + 'p2_chute', '(Slide down)');
  assert.equal(d.state.currentRoom, 'selenostat.u02');
});

// --- PZL-301, beams A and C ------------------------------------------------------------

test('the Lens Lift is solid and reachable only after the repair during the Change', () => {
  const id = C + 'lens_lift';
  assert.equal(findEntity(start().state, world, id), null);
  const flags = { [N + 'prism_repaired']: true };
  for (const phase of ['normal', 'saved']) assert.equal(findEntity(start({ phase, flags }).state, world, id), null);
  const { state } = start({ spawn: 'from_p3', flags });
  const room = currentRoom(state, world);
  const lift = findEntity(state, world, id);
  const grid = buildCollisionGrid(room, state, world);
  assert.ok(isSolidEntity(lift, world) && !isBodyFree(grid, lift.x, lift.y));
  assert.ok(lift.reach.every(([, y]) => y > lift.y), 'from in front');
  for (const point of lift.reach) {
    assert.deepEqual(findPath(grid, [state.cheryl.x, state.cheryl.y], point).at(-1), point);
  }
});

for (const input of INPUTS) {
  for (const holding of [true, false]) {
    test(`beam A by ${input}, ${holding ? 'using the prism' : 'only by talking'}`, () => {
      const d = start({ input });
      assert.match(walkThrough(d, C + 'mosaic_plinth'), /sheared clean in two/);
      assert.ok(has(d, 'cracked_prism') && note(d, 'plinth'));
      assert.match(walkThrough(d, C + 'mosaic_plinth'), /cradle is empty/);
      if (!holding) {
        walkThrough(d, N + 'aldo');
        d.choose('(Offer cracked prism)');
      }
      const mended = holding ? use(d, N + 'cracked_prism', N + 'aldo') : d.read().join(' ');
      assert.match(mended, /true the collar on my great-grandfather's lathe.*Put it back in the square/);
      assert.match(mended, /Meridian Lens Lift.*1866.*counterweight is humming/);
      assert.ok(!has(d, 'cracked_prism') && has(d, 'repaired_prism') && flag(d, 'prism_repaired'));
      assert.match(walkThrough(d, N + 'aldo'), /brass cradle/);
      if (holding) {
        assert.match(walkThrough(d, C + 'lens_lift'), /The 1866 Commission had priorities/);
        assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y, d.state.cheryl.facing], [1236, 664, 'right']);
        assert.deepEqual(['deadbolt_slide', 'weight_clunk', 'dispatch_ding'].map((id) => heard(d, id)), [true, true, true]);
        assert.doesNotMatch(walkThrough(d, C + 'lens_lift'), /The 1866 Commission had priorities/);
        use(d, N + 'repaired_prism', C + 'mosaic_plinth');
      }
      else walkThrough(d, C + 'mosaic_plinth');
      assert.ok(flag(d, 'beam_a_locked') && !has(d, 'repaired_prism') && heard(d, 'beam_lock'));
      assert.match(walkThrough(d, C + 'mosaic_plinth'), /sits true in its cradle/);
      assert.match(walkThrough(d, N + 'aldo'), /Ferretti repair in a Ferretti mount/);
      assert.deepEqual(d.state.inventory, [N + 'oil_can', N + 'safety_exemption']);
    });
  }

  test(`beam C by ${input}: Vera's sextant, then the zenith mirror`, () => {
    const d = start({ input });
    assert.match(walkThrough(d, C + 'zenith_mirror'), /If anybody here owns a sextant/);
    assert.equal(d.state.mode, 'play', 'no guessing without it');
    const told = walkThrough(d, N + 'vera');
    assert.match(told, /six degrees shy of forty, south-west/);
    assert.doesNotMatch(told + reads(d, 'sextant') + walkThrough(d, N + 'vera'), /34|thirty-four/i, 'a small sum, left for her to do');
    assert.match(reads(d, 'sextant'), /six degrees shy of forty, south-west/);
    assert.ok(has(d, 'botanical_sextant') && note(d, 'sextant') && !note(d, 'sextant').done);
    assert.match(use(d, N + 'botanical_sextant', C + 'zenith_mirror'), /hold the sextant/);
    for (const [value, words] of [['40 DEG SW', /Too steep/], ['28 DEG SW', /Too shallow/]]) {
      d.choose(value);
      const feedback = d.read().join(' ');
      assert.match(feedback, words);
      assert.doesNotMatch(feedback, /hold the sextant/);
      assert.equal(d.state.controls['calavero.conservatory_mirror'], value);
      assert.ok(!flag(d, 'beam_c_locked'));
    }
    d.choose('(Step back)');
    d.read();
    assert.match(reads(d, 'sextant'), /34 DEG SW/, 'spelled out after a miss');
    assert.match(walkThrough(d, N + 'vera'), /Thirty-four degrees south-west/);
    pick(d, C + 'zenith_mirror', '34 DEG SW');
    assert.equal(d.state.mode, 'play');
    assert.equal(d.state.controls['calavero.conservatory_mirror'], '34 DEG SW');
    assert.ok(flag(d, 'beam_c_locked') && !has(d, 'botanical_sextant') && note(d, 'sextant').done);
    assert.match(walkThrough(d, C + 'zenith_mirror'), /Locked at 34 DEG SW/);
    assert.equal(d.state.mode, 'play');
  });
}

test('both surface mirrors can be left after a miss', () => {
  const belfry = start({ room: BELFRY, spawn: 'from_r04' });
  const garden = start({ flags: { [N + 'sextant_lent']: true } });
  walkThrough(belfry, B + 'azimuth_mirror');
  belfry.sight(2);
  belfry.stepBack();
  pick(garden, C + 'zenith_mirror', '40 DEG SW');
  garden.choose('(Step back)');
  for (const d of [belfry, garden]) {
    d.read();
    assert.equal(d.state.mode, 'play');
  }
  assert.equal(belfry.state.controls['calavero.belfry_mirror'], '2');
});

test('the surface controls declare the domains of the build sheet', () => {
  assert.deepEqual(world.controls['calavero.belfry_mirror'],
    { id: 'calavero.belfry_mirror', default: '1', domain: ['1', '2', '3', '4'] });
  assert.deepEqual(world.controls['calavero.conservatory_mirror'],
    { id: 'calavero.conservatory_mirror', default: '28 DEG SW', domain: ['28 DEG SW', '34 DEG SW', '40 DEG SW'] });
});

// --- PZL-302 and PZL-303 ---------------------------------------------------------------

const CULVERT = { slug: 'rain_culvert', cue: 'chord_culvert', half: /LOW voice sits on notch III\b.*HIGH one rings exactly one notch above/, lead: /Upper Terraces: LOW is III, and HIGH is one notch above LOW.*else in town/, other: /\bMID\b|cistern|VIII/i };
const CISTERN = { slug: 'whispering_cistern', cue: 'chord_cistern', half: /THREE VOICES SUM TO VIII\. NO TWO ALIKE\./, lead: /Market Square: three voices sum to VIII, no two alike.*somewhere else in town/, other: /\bLOW\b|\bHIGH\b|\bIII\b|\bIV\b|culvert/ };
/** The two notches that are for her to work out. */
const ANSWER = /\bIV\b|MID (is |= )?I\b|\bnotch I\b/;

for (const [first, second] of [[CULVERT, CISTERN], [CISTERN, CULVERT]]) {
  test(`the ${first.slug} gives its own part of the chord, and the ${second.slug} the rest, after the Change only`, () => {
    const sketch = (d) => noteText(world.notes[N + 'note.chord_sketch'], d.state, world);
    const before = start({ phase: 'normal' });
    for (const { slug } of [first, second]) walkThrough(before, C + slug);
    assert.ok(!flag(before, 'chord_observed') && !note(before, 'chord_sketch'));

    const d = start();
    const chords = () => d.events.filter(({ type, id }) => type === 'sfx' && /^chord_/.test(id)).map(({ id }) => id);
    d.state.notebook.push({ id: N + 'note.chord', done: false });
    assert.doesNotMatch(noteText(world.notes[N + 'note.chord'], d.state, world), /three|notes|culvert|cistern|fork|\bI+V?\b/i, 'she has not heard it yet');
    const half = walkThrough(d, C + first.slug);
    assert.match(half, first.half);
    assert.doesNotMatch(half, first.other);
    assert.ok(!flag(d, 'chord_observed'));
    assert.deepEqual(chords(), [first.cue], 'only its own notes');
    assert.ok(note(d, 'chord').done && !note(d, 'chord_sketch').done, 'heard, and not yet tuned');
    assert.match(sketch(d), first.lead);
    assert.doesNotMatch(sketch(d), first.other);
    d.state.inventory.push(N + 'tuning_spanner');
    assert.match(sketch(d), first.lead, 'the spanner does not fill in the rest');
    d.state.inventory.pop();
    // Hearing the same half again is not hearing the other.
    assert.equal(walkThrough(d, C + first.slug), half);
    assert.ok(!flag(d, 'chord_observed'));
    assert.deepEqual(chords(), [first.cue, first.cue]);

    const rest = walkThrough(d, C + second.slug);
    assert.match(rest, second.half);
    assert.doesNotMatch(half + rest, ANSWER);
    assert.ok(flag(d, 'chord_observed') && !note(d, 'chord_sketch').done);
    assert.deepEqual(chords().slice(2), ['chord_triad'], 'the whole chord, once she has both halves');
    walkThrough(d, C + first.slug);
    assert.equal(chords().at(-1), 'chord_triad', 'and from either landmark after that');
    assert.match(sketch(d), /culvert.*LOW is III.*HIGH is one notch above LOW.*cistern.*sum to VIII, no two alike/);
    d.state.inventory.push(N + 'tuning_spanner');
    assert.match(sketch(d), /spanner.*LOW is III.*HIGH is one notch above LOW.*sum to VIII, no two alike/);
    assert.doesNotMatch(sketch(d), ANSWER);
  });
}

test('the culvert and the cistern share no sentence, and an older save keeps every clue', () => {
  const sentences = (text) => text.split(/(?<=[.:]) /);
  const [culvert, cistern] = [CULVERT, CISTERN].map(({ slug }) => sentences(walkThrough(start(), C + slug)));
  assert.deepEqual(culvert.filter((sentence) => cistern.includes(sentence)), []);
  // Either landmark used to give all of it, and set only this flag.
  const old = start({ flags: { [N + 'chord_observed']: true } });
  assert.match(noteText(world.notes[N + 'note.chord_sketch'], old.state, world), /LOW is III.*one notch above LOW.*sum to VIII/);
  assert.match(walkThrough(old, C + 'rain_culvert'), /notch III.*sum on that valve plate/);
});

for (const input of INPUTS) {
  test(`Bellini drops the spanner for the drains and suspects nothing, by ${input}`, () => {
    const d = start({ input });
    assert.equal(findEntity(d.state, world, C + 'dropped_spanner'), null);
    pick(d, N + 'bellini', '(Not now)');
    assert.match(pick(d, N + 'bellini', '(Not now)'), /stamped exemption/, 'he says what would move him');
    const text = use(d, N + 'safety_exemption', N + 'bellini');
    assert.match(text, /zoning menace returns.*Clause Twelve-G.*routine drain clearance.*stands aside.*remarkably interesting lamppost/);
    assert.doesNotMatch(text, /Twelve feet of harbor/, 'he has said that already');
    assert.ok(flag(d, 'bellini_outsmarted') && has(d, 'safety_exemption'));
    assert.equal(findEntity(d.state, world, N + 'bellini').facing, 'up');
    const { x, y } = findEntity(d.state, world, C + 'dropped_spanner');
    assert.deepEqual([x, y], tile(56, 39));
    assert.match(use(d, N + 'safety_exemption', N + 'bellini'), /on the cobbles/);
    assert.equal(d.state.equippedItem, N + 'safety_exemption');
    d.state.equippedItem = null;
    walkThrough(d, C + 'dropped_spanner');
    assert.ok(has(d, 'tuning_spanner') && flag(d, 'spanner_taken'));
    assert.equal(findEntity(d.state, world, C + 'dropped_spanner'), null);
    assert.match(walkThrough(d, N + 'bellini'), /leave to the drain people/);
  });

  test(`Bellini gets his outburst in even when the stamp comes first, by ${input}`, () => {
    const d = start({ input });
    const text = use(d, N + 'safety_exemption', N + 'bellini');
    assert.match(text, /Twelve feet of harbor, gone! My plaza, on a pedestal!.*tampering with civic masonry.*spanner.*Clause Twelve-G.*lamppost/);
    assert.doesNotMatch(text, /zoning menace returns/);
    assert.ok(flag(d, 'bellini_blamed_her') && flag(d, 'bellini_outsmarted') && has(d, 'safety_exemption'));
    assert.match(walkThrough(d, N + 'bellini'), /VERY busy with this lamppost/);
  });

  test(`the sluice pin lies beside the tackle-box, by ${input}`, () => {
    const d = start({ input });
    assert.match(walkThrough(d, N + 'fisherman'), /Best Tuesday.*bronze pin/);
    walkThrough(d, C + 'sluice_pin');
    assert.ok(has(d, 'sluice_pin') && flag(d, 'sluice_pin_taken'));
    assert.equal(findEntity(d.state, world, C + 'sluice_pin'), null);
    assert.doesNotMatch(walkThrough(d, N + 'fisherman'), /bronze pin/);
  });
}

test('every new pickup is out of the way until the Change', () => {
  const { state } = start({ phase: 'normal', flags: { [N + 'bellini_outsmarted']: true } });
  const seen = getVisibleEntities(currentRoom(state, world), state, world).map(({ id }) => id);
  for (const slug of ['dropped_spanner', 'sluice_pin', 'zenith_mirror', 'mosaic_plinth']) assert.ok(!seen.includes(C + slug), slug);
});

test('Cheryl never says a word to anybody', () => {
  const steps = (list) => list.flatMap((entry) => [
    entry, ...steps(entry.then ?? []), ...steps(entry.else ?? []), ...(entry.choice ?? []).flatMap(({ then }) => steps(then)),
  ]);
  for (const [id, script] of Object.entries(CONTENT.scripts)) {
    for (const { by } of steps(script)) assert.notEqual(by, 'cheryl', id);
  }
});

// --- The saved night -------------------------------------------------------------------

const residents = Object.values(world.npcs).filter(({ room }) => room === CITY).map(({ id }) => id);
const OBLIVIOUS = {
  tommaso: /calm, quiet aura/, bellini: /tide-flushing protocol.*as I scheduled it.*Good evening, madam.*mind the curb/,
  tourist: /Best municipal dinner-theater in Europe/, olive_seller: /already know it's a lovely night/,
  postman: /cancel Umbria/, widow: /Umberto has quite forgiven/, laundry_auntie: /without even making a splash/,
  nina: /mechanical whale went back to sleep/, dog_walker: /decent underfoot manners/, aldo: /chimed on the exact second/,
  barber: /flat as butter knives/, vera: /Rosmarinus Cherylia/, waiter: /Best patio weather of the decade/,
  tile_polisher: /My wax finally took/, fisherman: /grab my left boot/, ferryman: /smooth crossing/,
  tavern_keeper: /met all our stairs/,
};

test('all 17 residents are oblivious in their own way, whatever was left undone', () => {
  assert.deepEqual(residents.map((id) => id.replace(N, '')).sort(), Object.keys(OBLIVIOUS).sort());
  for (const flags of [{}, Object.fromEntries(Object.keys(SETTLED).map((id) => [id, id.startsWith('terrace.')]))]) {
    const d = start({ phase: 'saved', spawn: 'from_epilogue', flags: { ...flags, [N + 'felt_mat_placed']: true, [N + 'arrival_seen']: true } });
    const inventory = [...d.state.inventory];
    for (const [slug, words] of Object.entries(OBLIVIOUS)) assert.match(walkThrough(d, N + slug), words, slug);
    assert.deepEqual(d.state.inventory, inventory, 'nobody hands out a job');
  }
});

test('in no phase does anybody in town suspect what Cheryl is doing, or has done', () => {
  const steps = (list) => list.flatMap((entry) => [
    entry, ...steps(entry.then ?? []), ...steps(entry.else ?? []), ...(entry.choice ?? []).flatMap(({ then }) => steps(then)),
  ]);
  const knowing = new RegExp(['trying to fix', 'you (really )?(fixed|did it)', 'earned it', 'selenostat', 'wrongness',
    'saved (us|the (town|city|day|bay|harbor)|calavero)', 'our secret', 'between us', 'behind my back', 'see a thing', 'not asking'].join('|'), 'i');
  let heard = 0;
  for (const [id, script] of Object.entries(CONTENT.scripts)) {
    for (const { by, say } of steps(script)) {
      // Bellini's own scripts used to have an aside in which he caught her eye.
      if (id.startsWith(N + 'bellini.') && say) assert.ok(by || /quartz|mirror/.test(say), `${id}: ${say}`);
      if (!by || !say || /vane|margo/.test(by)) continue;
      heard++;
      assert.doesNotMatch(say, knowing, id);
    }
  }
  assert.ok(heard > 150, `${heard} lines`);
});

test('on the saved night the bay is back, the hatches are bolted and the way home is open', () => {
  const d = start({ phase: 'saved', spawn: 'from_epilogue' });
  const room = currentRoom(d.state, world);
  assert.equal(room.ground, getRoom(world, CITY, 'normal').ground);
  assert.equal(musicFor(d.state, world), Object.hasOwn(MUSIC_TRACKS, 'music.epilogue') ? 'music.epilogue' : 'music.terrace');
  const open = room.doors.filter((door) => isDoorOpen(door, d.state, world)).map(({ id }) => id);
  assert.deepEqual(open, [C + 'terrace_door']);
  for (const slug of ['p1_cellar', 'p3_door']) assert.match(walkThrough(d, C + slug), /earned its sleep/);
  for (const slug of ['p2_chute', 'p5_grate']) {
    assert.ok(walkThrough(d, C + slug).length > 0);
    assert.equal(d.state.mode, 'play', `${slug} offers no way down`);
  }
  assert.equal(d.state.currentRoom, CITY);

  const grid = buildCollisionGrid(room, d.state, world, isWalker);
  const { x, y } = room.spawns.from_epilogue;
  const visible = getVisibleEntities(room, d.state, world);
  assert.deepEqual(visible.filter(isInteractive).filter((entity) => !findPathToEntity(grid, [x, y],
    { ...entity, footprint: getFootprint(entity, world) }).reached).map(({ id }) => id), []);
  assert.ok(!visible.some(({ sprite }) => sprite?.startsWith('walker_')), 'the strollers are in bed');
  for (const slug of ['seawall_steps', 'skiff_mid', 'skiff_east', 'skiff_pier', 'quartz_medallion']) {
    assert.ok(visible.some(({ id }) => id === C + slug), slug);
  }
});

test('everyone goes to their place for the night, wherever a script or a round last left them', () => {
  const ids = ['tourist', 'ferryman', 'bellini', 'fisherman'];
  const homes = [[52, 35], [63, 65], [50, 35], [54, 57]].map(([c, r]) => tile(c, r));
  // As the climax does it: from another room, in one script, over positions that Act 2 patched.
  const staged = createWorld({
    ...CONTENT,
    scripts: { ...CONTENT.scripts, 'test.climax': [{ phase: 'saved' }, { goto: CITY, spawn: 'from_epilogue' }, { say: 'Home.' }] },
    rooms: {
      ...CONTENT.rooms,
      [BELFRY]: { ...CONTENT.rooms[BELFRY], triggers: [{ id: B + 'test', rect: [0, 0, 256, 224], run: 'test.climax' }] },
    },
  });
  const d = createDriver(staged, { room: BELFRY, spawn: 'from_r04', startMode: 'play' });
  d.state.cityPhase = 'changed';
  Object.assign(d.state.flags, SETTLED);
  d.state.npcStates[N + 'tourist'] = { x: 728, y: 136, facing: 'down', routineAt: 2 };
  d.state.npcStates[N + 'ferryman'] = { x: 408, y: 888, facing: 'down' };
  d.idle();
  d.read();
  assert.deepEqual([d.state.cityPhase, d.state.currentRoom, d.state.mode], ['saved', CITY, 'play']);
  assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y], tile(46, 36));
  assert.deepEqual(ids.map((id) => {
    const { x, y } = findEntity(d.state, staged, N + id);
    return [x, y];
  }), homes);
});

test('cats and pigeons keep to clear ground on the saved night, and keep themselves to themselves', () => {
  const { state } = start({ phase: 'saved', spawn: 'from_r00' });
  const room = currentRoom(state, world);
  const grid = buildCollisionGrid(room, state, world, isWalker);
  const walkers = getVisibleEntities(room, state, world).filter(isWalker);
  assert.equal(walkers.length, 5);
  for (const walker of walkers) {
    assert.ok(['cat', 'pigeons'].includes(walker.ambient) && isSolidEntity(walker, world), walker.id);
    assert.ok(!isInteractive(walker) && !walker.name && !walker.verb && !walker.spriteStates, walker.id);
  }
  for (let i = 0; i < 3000; i++) {
    step(state, world, {});
    for (const { id } of walkers) {
      const { x, y } = findEntity(state, world, id);
      assert.ok(isBodyFree(grid, x, y), `${id} at tick ${i + 1}, ${x},${y}`);
    }
  }
});

// --- No. 4 Terrace ---------------------------------------------------------------------

const CLAIMED = 'terrace.epilogue_moonshine_claimed';
const atHome = (options = {}) => start({ phase: 'saved', room: 'terrace.r00', spawn: 'from_r01', ...options });

test('next door and round the terrace, the saved night has been noticed and not understood', () => {
  const d = atHome();
  // Walking straight past the cold-box leaves Cheryl free to greet the terrace first.
  assert.match(walkThrough(d, T + 'neighbor'), /funny little ding/);
  assert.match(walkThrough(d, T + 'parapet_gull'), /one leg/);
  const cat = atHome({ input: 'pointer' });
  assert.match(walkThrough(cat, T + 'patio_cat'), /Two ears tonight/);
  for (const [slug, words] of [
    ['patio_cat', /Two ears tonight/], ['parapet_gull', /one leg/], ['sea_parapet', /back in its place/],
    ['porch_table_note', /poured, chilled, and thoroughly earned.*Good night, Margo/],
  ]) {
    const other = atHome({ flags: { [CLAIMED]: true } });
    assert.match(walkThrough(other, T + slug), words);
  }
  assert.match(walkThrough(atHome({ flags: { [CLAIMED]: true } }), T + 'neighbor'), /Was that a cork/);
});

for (const input of INPUTS) {
  test(`home, the bottle, the toast, the credits, and the title and back by ${input}`, () => {
    const d = start({ phase: 'saved', spawn: 'from_epilogue', input });
    walkThrough(d, C + 'terrace_door');
    assert.equal(d.state.currentRoom, 'terrace.r00');
    assert.equal(d.state.mode, 'play', 'entering the terrace does not auto-trigger the finale');
    assert.ok(heard(d, 'weight_clunk'), 'gentle non-blocking arrival cue plays on first saved-night entry');
    const overlays = [];
    const tick = d.tick;
    d.tick = (intents) => {
      const events = tick(intents);
      const { overlay } = d.state.screen;
      if (overlay !== overlays.at(-1)) overlays.push(overlay);
      return events;
    };
    const text = walkThrough(d, T + 'garden_coldbox');
    assert.match(text, /CLUNK\. HISS\. DING\..*unbroken.*big brass lever downstairs a tug.*rosemary.*turpentine\. Yep\. Definitely Margo\. To Margo, who kept my glass out of the gulls' reach -- and on the table every Sunday\. To quiet competence/i);
    assert.deepEqual(overlays, [null, 'moonshine_payoff', null, 'moonlit_toast', 'credits_roll']);
    assert.ok(heard(d, 'dispatch_ding') && heard(d, 'cork_pop'));
    assert.equal(d.state.flags[CLAIMED], true);
    assert.ok(note(d, 'epilogue').done && d.state.notebook.find(({ id }) => id === 'selenostat.note.bottle').done);
    assert.deepEqual([d.state.cheryl.x, d.state.cheryl.y], [32, 120]);

    // Stay, then have the whole thing again from the cold-box.
    d.choose('(Stay on the Terrace)');
    d.read();
    assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.camera], ['play', null, null]);
    assert.match(walkThrough(d, T + 'garden_coldbox'), /1974 Bottle of Moonshine/);
    d.choose('(Return to Title)');
    d.idle();
    assert.deepEqual([d.state.mode, d.state.script, d.state.screen.overlay, d.state.camera], ['title', null, null, null]);
    assert.ok(d.events.some(({ type }) => type === 'title'));

    // Continue must come back to the finished game, never to a title that cannot be left.
    assert.equal(deserialize(d.save, world).flags[CLAIMED], true);
    d.resume();
    d.read();
    d.choose('(Stay on the Terrace)');
    d.read();
    assert.deepEqual([d.state.mode, d.state.currentRoom, d.state.cityPhase], ['play', 'terrace.r00', 'saved']);
    assert.equal(d.state.flags[CLAIMED], true);
    assert.equal(serialize(deserialize(serialize(d.state), world)), serialize(d.state));
  });
}

test('Issue #47: walking past the cold-box on the saved night stays free; opening it starts the finale', () => {
  const d = atHome();
  d.idle(2);
  assert.equal(d.state.mode, 'play');
  assert.ok(heard(d, 'weight_clunk'));
  d.walkTo([328, 200]);
  d.idle(5);
  assert.equal(d.state.mode, 'play', 'walking past the cold-box never auto-triggers the finale');
  assert.equal(d.state.flags[CLAIMED], undefined);
  // Cheryl can freely inspect Margo's note before opening the cold-box, then open it when ready.
  assert.match(walkThrough(d, T + 'porch_table_note'), /standing guard on top of it/);
  assert.match(walkThrough(d, T + 'garden_coldbox'), /1974 Bottle of Moonshine/);
  d.choose('(Stay on the Terrace)');
  d.read();
  assert.equal(d.state.flags[CLAIMED], true);
  assert.match(walkThrough(d, T + 'porch_table_note'), /poured, chilled, and thoroughly earned/);
});

test('a new game from the title after the credits starts clean', () => {
  const d = atHome({ flags: { [CLAIMED]: true } });
  walkThrough(d, T + 'garden_coldbox');
  d.choose('(Return to Title)');
  d.idle();
  d.start();
  d.read();
  assert.deepEqual([d.state.mode, d.state.cityPhase, d.state.flags, d.state.inventory], ['play', 'normal', { 'terrace.arrival_seen': true }, []]);
});

test('no other phase of the terrace can start the finale', () => {
  for (const phase of ['normal', 'changed']) {
    const d = atHome({ phase });
    d.walkTo([328, 200]);
    assert.equal(d.state.mode, 'play', phase);
    assert.match(walkThrough(d, T + 'garden_coldbox'), /iron trapdoor/);
  }
});
