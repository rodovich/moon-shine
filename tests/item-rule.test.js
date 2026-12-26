// The rule for items (docs/PUZZLES.md section 1.3). In No. 4 Terrace she takes things in hand. Everywhere
// else, whatever works from the hand also works by just talking or examining: a lock, slot or machine
// takes its own part or offers to, and people and choice props offer once they have made themselves clear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, T, U02, U04, U05, pick, use, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);
const S = 'selenostat.';
const SHEARS = 'terrace.pruning_shears';
const TOOTH = S + 'gear_tooth';
const CARD = S + 'telemetry_card';
const [OIL, PADS, MAT, PIN, WEIGHT] = ['oil_can', 'cork_pads', 'felt_mat', 'sluice_pin', 'meridian_brass_weight'].map((slug) => N + slug);
const [COVENANT, STAMP, CRACKED, MENDED] = ['sunlight_covenant', 'safety_exemption', 'cracked_prism', 'repaired_prism'].map((slug) => N + slug);

function start({ room = CITY, spawn = 'from_p1', input, flags = [], items = [], phase = 'normal' } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  for (const flag of [N + 'arrival_seen', N + 'first_descent_seen', N + 'changed_reveal_seen', S + 'bottle_seen', S + 'u04_entered', ...flags]) {
    d.state.flags[flag] = true;
  }
  d.state.inventory.push(...items);
  return d;
}
const has = (d, item) => d.state.inventory.includes(item);
const options = (d) => d.state.script?.choice?.options.map(({ text }) => text) ?? [];

// --- Every `use` in the city and underground ---

const CHANGED = { phase: 'changed', flags: [N + 'aldo_named', N + 'oil_can_lent', N + 'bellini_named', N + 'p2_tower_chute_open', N + 'felt_mat_placed'] };
const AT_U04 = { room: U04, spawn: 'from_u02' };
const AT_U05 = { ...CHANGED, room: U05, spawn: 'from_u04' };
const LANE = { spawn: 'from_p3' };

/**
 * [target, item, flag it sets, how it goes without the item in hand, setup]. `how` is null where it goes straight
 * in, or the option that is offered. `after` visits come first: people and choice props explain themselves.
 */
const WORKS = [
  // Locks, slots, machines and dedicated tools.
  [C + 'cellar_door', N + 'bakery_cellar_key', N + 'p1_bakery_open', '(Unlock the cellar)'],
  [C + 'archive_door', N + 'archive_key', N + 'archive_open', null, LANE],
  [C + 'widow_branch', SHEARS, N + 'widow_branch_cut', '(Snip the branch)'],
  [C + 'skylight_crank', SHEARS, N + 'conservatory_vines_cut', '(Cut the vines)', LANE],
  [C + 'skylight_crank', OIL, N + 'crank_oiled', '(Oil the crank)', LANE],
  [C + 'conservatory_vines', SHEARS, N + 'conservatory_vines_cut', '(Cut the vines)', LANE],
  [C + 'conservatory_vines', OIL, N + 'crank_oiled', '(Oil the crank)', LANE],
  [C + 'pier_bell', N + 'bell_clapper', N + 'bell_clapper_fitted', null],
  [C + 'mosaic_plinth', MENDED, N + 'beam_a_locked', null, { ...CHANGED, flags: [...CHANGED.flags, N + 'cracked_prism_taken'] }],
  [C + 'zenith_mirror', N + 'botanical_sextant', N + 'beam_c_locked', '34 DEG SW', { ...CHANGED, spawn: 'from_p3', flags: [...CHANGED.flags, N + 'sextant_lent'] }],
  [U04 + '.interlock_console', CARD, S + 'act2_telemetry_on', null, AT_U04],
  [U04 + '.trim_pan', WEIGHT, S + 'trim_weight_placed', null, AT_U04],
  [U05 + '.intake_gear', OIL, S + 'sluice_gear_oiled', null, AT_U05],
  [U05 + '.intake_gear', PIN, S + 'sluice_pin_fitted', null, AT_U05],
  // People, and the props that are a puzzle to match.
  [N + 'fisherman', N + 'anise_breadcrumbs', N + 'sinker_traded', '(Hold up anise crumbs)', { after: 1 }],
  [N + 'fisherman', N + 'left_boot', N + 'boot_returned', '(Hold up left boot)', CHANGED],
  [N + 'olive_seller', N + 'lead_sinker', N + 'weight_traded', '(Offer lead sinker)', { after: 1 }],
  [N + 'tommaso', WEIGHT, N + 'scale_settled', '(Hold up brass weight)', { after: 1 }],
  [N + 'laundry_auntie', N + 'auntie_postcard', N + 'postman_delivered', '(Hold up postcard)', { after: 1 }],
  [N + 'nina', N + 'copper_coil', N + 'p2_tower_chute_open', '(Hold up copper coil)', { after: 1, flags: [N + 'felt_mat_placed'] }],
  [N + 'tourist', N + 'photo_map', N + 'tourist_moved', '(Show photo map)', { after: 1 }],
  [N + 'tavern_keeper', PADS, N + 'clapper_given', '(Offer cork pads)', { after: 1 }],
  [C + 'bar_stools', PADS, N + 'clapper_given', '(Fit cork pads)', { after: 1 }],
  [C + 'humming_flagstone', MAT, N + 'felt_mat_placed', '(Lay down felt mat)', { after: 1 }],
  [C + 'terriers', MAT, N + 'felt_mat_placed', '(Lay down felt mat)', { after: 1 }],
  [N + 'dog_walker', MAT, N + 'felt_mat_placed', '(Offer felt mat)', { after: 1 }],
  [N + 'bellini', COVENANT, N + 'awning_retracted', '(Show sunlight covenant)', { after: 1, flags: [N + 'tourist_moved'] }],
  [N + 'bellini', STAMP, N + 'bellini_outsmarted', '(Show exemption stamp)', CHANGED],
  [N + 'aldo', WEIGHT, N + 'aldo_named', '(Show brass weight)', { ...LANE, after: 1 }],
  [N + 'aldo', N + 'meridian_envelope', N + 'aldo_named', '(Show Meridian envelope)', { ...LANE, after: 1 }],
  [N + 'aldo', TOOTH, N + 'gear_tooth_returned', '(Show gear tooth)', { ...LANE, flags: [N + 'aldo_named', N + 'oil_can_lent'] }],
  [N + 'aldo', CRACKED, N + 'prism_repaired', '(Offer cracked prism)', { ...CHANGED, ...LANE }],
  ...['low', 'mid', 'high'].map((slug) => [
    `${U02}.baffle_${slug}`, N + 'tuning_spanner', null, 'Notch III', { ...CHANGED, room: U02, spawn: 'from_u01', flags: [...CHANGED.flags, N + 'u02_bulkhead_open', N + 'p1_bakery_open'] },
  ]),
];

/** What is only ever a wrong idea or a remark, and so asks for nothing without the item in hand. */
const REMARKS = [
  [C + 'awning_crank', N + 'meridian_envelope'], [C + 'archive_door', N + 'meridian_envelope'],
  [N + 'bellini', N + 'meridian_envelope'], [C + 'humming_flagstone', PADS], [C + 'terriers', PADS], [N + 'dog_walker', PADS],
  [U05 + '.intake_gear', TOOTH],
  // These run the same script as examining or talking does.
  [C + 'archive_cabinet', N + 'meridian_envelope'], [N + 'aldo', MENDED],
];

test('every use of an item outside No. 4 Terrace is accounted for here', () => {
  const found = new Set();
  const collect = (node, id) => {
    if (node === null || typeof node !== 'object') return;
    const own = node.id ?? id;
    for (const item of Object.keys(node.use ?? {})) found.add(`${own} + ${item}`);
    for (const value of Object.values(node)) collect(value, own);
  };
  for (const [id, room] of Object.entries(CONTENT.rooms)) if (!id.startsWith('terrace.')) collect(room, id);
  for (const [id, npc] of Object.entries(CONTENT.npcs)) if (!id.startsWith('terrace.')) collect(npc, id);
  const listed = [...WORKS, ...REMARKS].map(([target, item]) => `${target} + ${item}`);
  assert.deepEqual([...found].sort(), [...new Set(listed)].sort());
});

for (const [target, item, flag, how, { after = 0, ...setup } = {}] of WORKS) {
  test(`${target} takes ${item} from the hand at once, and from the satchel too`, () => {
    const done = (d) => (flag ? d.state.flags[flag] === true : d.state.controls[target.replace('u02.', '')] === 'III');
    for (const input of ['keyboard', 'pointer']) {
      const options_ = { ...setup, input, items: [item] };
      const direct = start(options_);
      use(direct, item, target);
      if (/^\d|^Notch/.test(how ?? '')) { direct.choose(how); direct.read(); }
      assert.ok(done(direct), 'from the hand, on the first try');
      assert.equal(direct.state.mode, 'play');

      const d = start(options_);
      for (let i = 0; i < after; i++) {
        walkThrough(d, target);
        assert.deepEqual([d.state.mode, options(d), done(d)], ['play', [], false], 'nothing is offered on first sight');
        assert.ok(has(d, item));
      }
      walkThrough(d, target);
      if (how) {
        assert.ok(options(d).includes(how), `${how} in ${options(d)}`);
        assert.ok(!done(d), 'not without being asked');
        d.choose(how);
        d.read();
      }
      assert.ok(done(d), 'from the satchel');
      assert.deepEqual([d.state.mode, d.state.equippedItem], ['play', null]);
    }
  });
}

test('No. 4 Terrace still teaches the satchel: only the vine, the tap and the cold-box help themselves', () => {
  for (const [target, item, own = {}] of [
    // The cold-box has a tray of its own: see second-glass.test.js. The vine and the tap are in ux-pacing.test.js.
    ['laundry_pulley', SHEARS, { 'terrace.pulley_tried': true }], ['catch_basin', 'terrace.cheryl_glass'],
  ]) {
    const d = createDriver(world, { startMode: 'play' });
    d.state.inventory.push(item);
    const flags = { ...d.state.flags, ...own };
    walkThrough(d, T + target);
    assert.deepEqual([d.state.mode, d.state.flags, d.state.inventory], ['play', flags, [item]], target);
  }
});

// --- The ones that playtesters tripped over ---

for (const input of ['keyboard', 'pointer']) {
  test(`Bellini at the barricade offers to look at the stamp as soon as he has complained, by ${input}`, () => {
    const d = start({ ...CHANGED, input, items: [COVENANT, STAMP] });
    const complaint = walkThrough(d, N + 'bellini');
    assert.match(complaint, /Twelve feet of harbor.*confiscated a bronze spanner/);
    assert.deepEqual(options(d), ['(Show sunlight covenant)', '(Show exemption stamp)', '(Not now)']);
    d.choose('(Show sunlight covenant)');
    assert.match(d.read().join(' '), /several times, in the dark/);
    assert.ok(!d.state.flags[N + 'bellini_outsmarted']);

    assert.match(walkThrough(d, N + 'bellini'), /spanner stays confiscated.*stamped exemption/);
    d.choose('(Show exemption stamp)');
    const answer = d.read().join(' ');
    assert.match(answer, /^\.\.\.Clause Twelve-G.*interesting lamppost/, 'he does not complain twice over');
    assert.ok(d.state.flags[N + 'bellini_outsmarted'] && has(d, STAMP) && has(d, COVENANT));
    walkThrough(d, N + 'bellini');
    assert.deepEqual(options(d), [], 'and after that there is nothing to ask');
  });
}

test('Bellini at the awning takes the Covenant by talk, by the crank and from the hand', () => {
  const setup = { flags: [N + 'tourist_moved'], items: [COVENANT, STAMP] };
  for (const target of [N + 'bellini', C + 'awning_crank']) {
    const d = start(setup);
    assert.match(walkThrough(d, target), /Halt!.*older bylaw/);
    assert.equal(d.state.mode, 'play');
    pick(d, target, '(Show exemption stamp)');
    assert.ok(!d.state.flags[N + 'awning_retracted']);
    assert.match(pick(d, target, '(Show sunlight covenant)'), /Section 4-B/);
    assert.ok(d.state.flags[N + 'awning_retracted']);
  }
  assert.match(use(start(setup), COVENANT, N + 'bellini'), /Halt!.*Section 4-B/);
  // The wrong paper first, before he has said who he is.
  assert.match(use(start(setup), STAMP, N + 'bellini'), /Halt!.*Corrado Bellini.*no emergency in Calavero/);
});

test('Aldo takes the gear-tooth by talk in every state he can be in once he knows the stamp', () => {
  const known = [N + 'aldo_named', N + 'oil_can_lent'];
  for (const [name, setup] of Object.entries({
    'before the Change': { spawn: 'from_p3', flags: known },
    'with cork to give away': { spawn: 'from_p3', flags: [...known, N + 'stools_noticed'] },
    'after the Change': { spawn: 'from_p3', phase: 'changed', flags: known },
    'with two locks green': { spawn: 'from_p3', phase: 'changed', flags: [...known, S + 'act3_optical_locked', S + 'act3_acoustic_locked'] },
    'with the prism mended': { spawn: 'from_p3', phase: 'changed', flags: [...known, N + 'prism_repaired'] },
    'with beam A locked': { spawn: 'from_p3', phase: 'changed', flags: [...known, N + 'prism_repaired', N + 'beam_a_locked'] },
    'on the saved night': { spawn: 'from_epilogue', phase: 'saved', flags: known },
  })) {
    const d = start({ ...setup, items: [TOOTH] });
    pick(d, N + 'aldo', '(Not now)');
    assert.ok(has(d, TOOTH), name);
    assert.match(pick(d, N + 'aldo', '(Show gear tooth)'), /gap exactly this shape/, name);
    assert.ok(!has(d, TOOTH) && d.state.flags[N + 'gear_tooth_returned'], name);
    walkThrough(d, N + 'aldo');
    assert.equal(d.state.mode, 'play', name);
  }
});

test('Aldo is offered the prism and the tooth side by side, in either order', () => {
  for (const [first, second] of [['(Offer cracked prism)', '(Show gear tooth)'], ['(Show gear tooth)', '(Offer cracked prism)']]) {
    const d = start({ ...CHANGED, spawn: 'from_p3', items: [TOOTH, CRACKED] });
    walkThrough(d, N + 'aldo');
    assert.deepEqual(options(d), ['(Offer cracked prism)', '(Show gear tooth)', '(Not now)']);
    d.choose(first);
    d.read();
    pick(d, N + 'aldo', second);
    assert.deepEqual(d.state.inventory, [MENDED]);
  }
});

test('the U04 console takes the card itself, and then reads its lamps', () => {
  const d = start({ ...AT_U04, items: [CARD] });
  assert.match(walkThrough(d, U04 + '.interlock_console'), /slot marked TELEMETRY CARD.*satisfying click.*AUX POWER: RED.*TELEMETRY: GREEN.*BALLAST: RED/);
  assert.ok(d.state.flags[S + 'act2_telemetry_on'] && !has(d, CARD));
  assert.doesNotMatch(walkThrough(d, U04 + '.interlock_console'), /satisfying click/);

  const direct = start({ ...AT_U04, items: [CARD] });
  assert.match(use(direct, CARD, U04 + '.interlock_console'), /satisfying click/);
  assert.ok(direct.state.flags[S + 'act2_telemetry_on'] && !has(direct, CARD));

  assert.match(walkThrough(start(AT_U04), U04 + '.interlock_console'), /TELEMETRY: RED/);
});

test('the skylight opens without a single trip to the satchel, in either order', () => {
  for (const order of [['(Cut the vines)', '(Oil the crank)'], ['(Oil the crank)', '(Cut the vines)']]) {
    const d = start({ spawn: 'from_p3', items: [SHEARS, OIL] });
    for (const gesture of order) pick(d, C + 'skylight_crank', gesture);
    assert.ok(!d.state.flags[N + 'p5_conservatory_open'], 'the turn is still hers to make');
    walkThrough(d, C + 'skylight_crank');
    assert.ok(d.state.flags[N + 'p5_conservatory_open'] && has(d, OIL));
  }
});

test('the U05 gear takes pin and oil together, and waits to be turned', () => {
  const d = start({ ...AT_U05, items: [OIL, PIN] });
  assert.match(walkThrough(d, U05 + '.intake_gear'), /pin slides.*still seized.*oil creeps.*One good turn/);
  assert.ok(!d.state.flags[S + 'sluice_gear_freed'] && has(d, OIL) && !has(d, PIN));
  walkThrough(d, U05 + '.intake_gear');
  assert.ok(d.state.flags[S + 'sluice_gear_freed']);
});

test('the hum, the dogs and their walker count as one problem, and cork is still the wrong idea', () => {
  const d = start({ items: [MAT, PADS] });
  walkThrough(d, N + 'dog_walker');
  assert.equal(d.state.mode, 'play');
  walkThrough(d, C + 'humming_flagstone');
  assert.deepEqual(options(d), ['(Lay down cork pads)', '(Lay down felt mat)', '(Not now)']);
  d.choose('(Lay down cork pads)');
  assert.match(d.read().join(' '), /wrong size/);
  assert.ok(has(d, PADS) && has(d, MAT));
});

test('the stools offer the cork at first sight only if their owner has explained them', () => {
  const told = start({ items: [PADS], flags: [N + 'met_tavern_keeper'] });
  assert.match(pick(told, C + 'bar_stools', '(Fit cork pads)'), /It's out of the pier bell/);
  // With the clapper in the satchel, the bell takes it, and then it can be rung.
  assert.match(walkThrough(told, C + 'pier_bell'), /hooks on.*wants ringing/);
  walkThrough(told, C + 'pier_bell');
  assert.ok(told.state.flags[N + 'ferryman_awake']);
});

// --- What is over and done with ---

test('Aldo never asks for the gear-tooth again once he has seen it, and older saves go by the open annex', () => {
  const offers = (d) => { walkThrough(d, N + 'aldo'); const found = options(d); if (found.length) { d.choose('(Not now)'); d.read(); } return found; };
  for (const direct of [true, false]) {
    const d = start({ ...LANE, flags: [N + 'oil_can_lent'], items: [TOOTH] });
    if (direct) use(d, TOOTH, N + 'aldo');
    else pick(d, N + 'aldo', '(Show gear tooth)');
    assert.ok(d.state.flags[N + 'aldo_named'] && d.state.flags[N + 'aldo_tooth_shown'] && has(d, N + 'archive_key') && has(d, TOOTH));
    assert.deepEqual(offers(d), [], 'before the Change');
    d.state.cityPhase = 'changed';
    assert.deepEqual(offers(d), [], 'after it');
    d.state.inventory.push(CRACKED);
    assert.deepEqual(offers(d), ['(Offer cracked prism)', '(Not now)'], 'nor beside the prism');
    d.state.inventory.pop();
    for (const flag of ['prism_repaired', 'beam_a_locked']) {
      d.state.flags[N + flag] = true;
      assert.deepEqual(offers(d), [], flag);
    }
    // From the hand, it still finds the gap in the watch.
    assert.match(use(d, TOOTH, N + 'aldo'), /gap exactly this shape/);
    assert.ok(!has(d, TOOTH));
  }
  for (const phase of ['normal', 'changed', 'saved']) {
    const legacy = start({ spawn: phase === 'saved' ? 'from_epilogue' : 'from_p3', phase, items: [TOOTH, ...(phase === 'changed' ? [CRACKED] : [])],
      flags: ['aldo_named', 'oil_can_lent', 'archive_open'].map((slug) => N + slug) });
    assert.ok(!offers(legacy).includes('(Show gear tooth)'), phase);
  }
  // A glimpse before the first descent proves nothing, so then it is asked for as before.
  const early = start({ ...LANE, items: [TOOTH] });
  delete early.state.flags[N + 'first_descent_seen'];
  use(early, TOOTH, N + 'aldo');
  assert.ok(!early.state.flags[N + 'aldo_tooth_shown']);
  early.state.flags[N + 'first_descent_seen'] = true;
  assert.ok(offers(early).includes('(Show gear tooth)'));
});

test('Bellini never asks for the Covenant once the awning is back, nor for the stamp once he has stood aside', () => {
  const setup = { ...CHANGED, flags: [...CHANGED.flags, N + 'awning_retracted'], items: [COVENANT, STAMP] };
  const d = start(setup);
  for (let i = 0; i < 2; i++) {
    walkThrough(d, N + 'bellini');
    assert.deepEqual(options(d), ['(Show exemption stamp)', '(Not now)']);
    d.choose(i ? '(Show exemption stamp)' : '(Not now)');
    d.read();
  }
  assert.ok(d.state.flags[N + 'bellini_outsmarted']);
  walkThrough(d, N + 'bellini');
  assert.deepEqual([options(d), d.state.mode], [[], 'play']);
  for (const [phase, spawn, ...flags] of [
    ['normal', 'from_p1', 'awning_retracted', 'bellini_named'], ['changed', 'from_p1', 'awning_retracted', 'spanner_taken'],
    ['saved', 'from_epilogue', 'awning_retracted', 'bellini_outsmarted', 'spanner_taken'],
  ]) {
    const done = start({ spawn, phase, flags: flags.map((slug) => N + slug), items: [COVENANT, STAMP] });
    walkThrough(done, N + 'bellini');
    assert.deepEqual([options(done), done.state.mode], [[], 'play'], phase);
  }
});
