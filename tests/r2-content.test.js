// Round 2 of the content fixes (issues 45, 46, 49, 51 and 52): the notebook keeps pace with Cheryl,
// people say what the matter is before a menu does, and set-ups are paid off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { notebookLines } from '../src/engine/ui-layout.js';
import { createWorld, findEntity } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import {
  C, CITY, N, U01, U02, U03, U04, U05, descend, finishAct1, interlocks, leave, masterLocks, phaseLock, pick, pullLever, threads,
  travel, use, walkThrough,
} from './helpers/story.js';

const world = createWorld(CONTENT);
const S = 'selenostat.';
const TOOTH = S + 'gear_tooth';
const BOOT = N + 'left_boot';
const ENVELOPE = N + 'meridian_envelope';

function start({ room = CITY, spawn = 'from_p1', input, flags = [], items = [], phase = 'normal', notes = [] } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  for (const flag of [N + 'arrival_seen', N + 'first_descent_seen', N + 'changed_reveal_seen', S + 'bottle_seen', ...flags]) d.state.flags[flag] = true;
  d.state.inventory.push(...items);
  d.state.notebook.push(...notes.map((id) => ({ id, done: false })));
  return d;
}
/** The start of a real game in the city, with the one tool that Act 0 leaves her. */
function newcomer() {
  const d = createDriver(world, { room: CITY, startMode: 'play' });
  d.state.inventory.push('terrace.pruning_shears');
  d.idle();
  d.read();
  return d;
}
const has = (d, item) => d.state.inventory.includes(item);
const entry = (d, id) => d.state.notebook.find((note) => note.id === id);
/** The notebook as it is drawn. `done` picks one of its halves. */
const page = (d, done) => notebookLines(d.state, world).filter((line) => line.kind === 'note' && (done === undefined || line.done === done))
  .map(({ text }) => text).join(' ');
const reads = (d, id) => notebookLines(d.state, world).filter((line) => line.id === id).map(({ text }) => text).join(' ');
const options = (d) => d.state.script?.choice?.options.map(({ text }) => text) ?? [];

// --- Issue 45 ---

const SPOILERS = /U0\d|trim pan|blueprint cabinet|number dials|1 - 8 - 6|meridian|gimbal|tuning fork|selenostat/i;

test('every surface errand before the bakery cellar is opened leaves the notebook ignorant of what is below', () => {
  const d = newcomer();
  const errands = [
    ['the fig', () => use(d, 'terrace.pruning_shears', C + 'widow_branch')],
    ...['widow', 'tommaso', 'olive_seller', 'postman', 'fisherman', 'tavern_keeper', 'dog_walker', 'bellini', 'waiter', 'vera',
      'ferryman', 'tourist', 'tile_polisher', 'barber', 'aldo'].map((slug) => [slug, () => walkThrough(d, N + slug)]),
    ...['barber_mirror', 'bulletin_board', 'quartz_medallion', 'humming_flagstone', 'archive_door', 'pier_bell', 'harbor_capstan', 'bar_stools',
      'skylight_crank', 'cellar_door'].map((slug) => [slug, () => walkThrough(d, C + slug)]),
    ['the postcard', () => use(d, N + 'auntie_postcard', N + 'laundry_auntie')],
    ['the envelope', () => walkThrough(d, N + 'postman')],
    ['the crumbs', () => use(d, N + 'anise_breadcrumbs', N + 'fisherman')],
    ['the sinker', () => use(d, N + 'lead_sinker', N + 'olive_seller')],
    ['the stamp, shown too soon', () => use(d, N + 'meridian_brass_weight', N + 'aldo')],
    ['the weight', () => use(d, N + 'meridian_brass_weight', N + 'tommaso')],
    ['the mat', () => use(d, N + 'felt_mat', C + 'humming_flagstone')],
    ['nina', () => walkThrough(d, N + 'nina')],
    ['the coil', () => use(d, N + 'copper_coil', N + 'nina')],
    ['the vines', () => use(d, 'terrace.pruning_shears', C + 'conservatory_vines')],
    ['the oil', () => use(d, N + 'oil_can', C + 'skylight_crank')],
    ['the crank', () => walkThrough(d, C + 'skylight_crank')],
    ['the map', () => use(d, N + 'photo_map', N + 'tourist')],
    ['the cork', () => has(d, N + 'cork_pads') || walkThrough(d, C + 'clock_bench')],
    ['the stools', () => use(d, N + 'cork_pads', N + 'tavern_keeper')],
    ['the clapper', () => use(d, N + 'bell_clapper', C + 'pier_bell')],
    ['the bell', () => walkThrough(d, C + 'pier_bell')],
    ['the capstan', () => walkThrough(d, C + 'harbor_capstan')],
  ];
  for (const [name, run] of errands) {
    run();
    if (d.state.script?.choice) { d.press('cancel'); d.read(); }
    assert.equal(d.state.mode, 'play', name);
    assert.doesNotMatch(page(d), SPOILERS, name);
  }
  for (const flag of ['scale_settled', 'p5_conservatory_open', 'p2_tower_chute_open', 'harbor_capstan_pulled', 'envelope_given']) {
    assert.ok(d.state.flags[N + flag], flag);
  }
  assert.ok(!d.state.flags[N + 'p1_bakery_open'] && !d.state.flags[N + 'first_descent_seen']);
  assert.equal(reads(d, S + 'note.ballast'),
    'The pier capstan let go of something heavy, somewhere underneath me. I would like to know what.');
});

test('through a whole game, no open lead names a room that Cheryl has neither visited nor read about', () => {
  // What a sign, a panel, a printout or an engraved door tells her, by lead.
  const READ_ABOUT = { [S + 'note.critical']: 'U04', [S + 'note.aux_power']: 'U03', [S + 'note.dry_dock']: 'U06', [S + 'note.core']: 'U07' };
  const d = newcomer();
  let audited = 0;
  let last = '';
  const { tick } = d;
  d.tick = (intents) => {
    const events = tick(intents);
    const now = `${d.state.notebook.length} ${JSON.stringify(d.state.flags)} ${d.state.inventory}`;
    if (now !== last) {
      last = now;
      for (const { id, done } of d.state.notebook) {
        if (done) continue;
        for (const [code] of reads(d, id).matchAll(/U0\d/g)) {
          audited++;
          // The printout of the lockdown also lists U06, as the way on from U05.
          const isRead = READ_ABOUT[id] === code || (code === 'U06' && d.state.cityPhase === 'changed');
          assert.ok(d.state.visitedRooms.includes(S + code.toLowerCase()) || isRead, `${id}: ${reads(d, id)}`);
        }
      }
    }
    return events;
  };
  finishAct1(d);
  for (const name of ['ballast', 'telemetry', 'aux']) interlocks[name](d);
  pullLever(d);
  for (const name of ['hydraulic', 'acoustic', 'optical']) masterLocks[name](d);
  phaseLock(d);
  assert.ok(audited > 50, `${audited} codes`);
  assert.deepEqual(d.state.notebook.filter(({ done }) => !done).map(({ id }) => id).sort(),
    ['calavero.note.epilogue', ...CONTENT.start.notebook].sort());
});

test('the capstan lead learns about U04 with Cheryl, and not before', () => {
  const d = start({ flags: [N + 'ferryman_awake', N + 'u02_bulkhead_open'], items: [N + 'meridian_brass_weight'] });
  walkThrough(d, C + 'harbor_capstan');
  assert.match(reads(d, S + 'note.ballast'), /^The pier capstan let go/);
  d.state.flags[S + 'u04_entered'] = true;
  assert.match(reads(d, S + 'note.ballast'), /trim pan in U04 Counterweight Shaft/);
});

test('the lead for the ways deeper knows only the rooms she has seen, and whether the wheel door is open', () => {
  const id = S + 'note.deeper';
  const at = (flags) => reads(start({ flags, notes: [id] }), id);
  assert.match(at([]), /wheel door in U01/);
  assert.doesNotMatch(at([]), /U02|fork/);
  assert.match(at([S + 'u03_door_open']), /wheel door in U01 Pneumatic Relay Hall is open/);
  assert.doesNotMatch(at([S + 'u03_door_open']), /U02|fork/);
  assert.match(at([N + 'u02_bulkhead_open']), /Two ways deeper.*U01.*tuning forks in U02/);
  assert.match(at([N + 'u02_bulkhead_open', S + 'u03_door_open']), /U01 Pneumatic Relay Hall is open.*tuning forks in U02/);
  const blind = start({ notes: [id] });
  delete blind.state.flags[S + 'bottle_seen'];
  assert.doesNotMatch(reads(blind, id), /U0\d|wheel|fork/);
});

test('the dials and the digits reach the notebook apart, and nobody but the player puts them together', () => {
  const d = start({ spawn: 'from_p3', flags: [N + 'postcard_taken', N + 'postman_delivered'], items: [TOOTH] });
  use(d, TOOTH, N + 'aldo');
  assert.match(reads(d, N + 'note.archive'), /key opens the Records Annex/);
  assert.doesNotMatch(page(d), /dials|cabinet/);
  use(d, N + 'archive_key', C + 'archive_door');
  assert.doesNotMatch(page(d), /dials|blueprint cabinet/);
  walkThrough(d, C + 'archive_cabinet');
  assert.match(reads(d, N + 'note.archive'), /blueprint cabinet.*three number dials/);

  walkThrough(d, N + 'postman');
  assert.ok(has(d, ENVELOPE) && entry(d, N + 'note.envelope'));
  assert.doesNotMatch(page(d), /1 - 8 - 6/);
  const dial = (...digits) => {
    const prompt = walkThrough(d, C + 'archive_cabinet');
    assert.match(prompt, /Three number dials/);
    assert.doesNotMatch(prompt, /envelope|digits/, 'the first prompt gives nothing away');
    for (const digit of digits) d.choose(digit);
    return d.read().join(' ');
  };
  // A wrong try earns a reminder of the envelope, but never of the numbers.
  const unread = dial('1', '2', '3');
  assert.match(unread, /Nothing\..*brass envelope.*yet to look inside the flap/);
  assert.doesNotMatch(unread + page(d), /1 - 8 - 6/);
  assert.ok(!d.state.flags[N + 'envelope_read']);

  // What looking it over in the satchel sets.
  assert.equal(world.items[ENVELOPE].examineFlag, N + 'envelope_read');
  d.state.flags[N + 'envelope_read'] = true;
  assert.match(reads(d, N + 'note.envelope'), /Stamped inside: 1 - 8 - 6\./);
  assert.match(reads(d, N + 'note.archive'), /three number dials/);
  assert.doesNotMatch(reads(d, N + 'note.archive'), /envelope|digits/);
  const reminded = dial('6', '8', '1');
  assert.match(reminded, /three digits stamped inside that brass envelope/);
  assert.doesNotMatch(reminded, /1 - 8 - 6/);
  dial('1', '8', '6');
  assert.ok(d.state.flags[N + 'archive_cabinet_open']);
});

// --- Issue 46 ---

test('three green lamps point at the lever, in whatever order they came on, until it is pulled', () => {
  const lead = 'All three lamps are green in U04 Counterweight Shaft. The big red lever should move now.';
  const d = newcomer();
  finishAct1(d);
  for (const name of ['ballast', 'telemetry', 'aux']) {
    assert.ok(!page(d, false).includes(lead));
    interlocks[name](d);
  }
  assert.ok(page(d, false).includes(lead), page(d, false));
  pullLever(d);
  assert.ok(!page(d).includes(lead));
  assert.match(reads(d, N + 'note.blueprint'), /40 \/ 40 \/ 40/, 'the drawing has its own words back');
});

for (const input of ['keyboard', 'pointer']) {
  test(`the cellar key has a lead, and the door offers to take it, by ${input}`, () => {
    const id = N + 'note.cellar';
    const d = start({ input, flags: [N + 'met_tommaso'], items: [N + 'meridian_brass_weight'] });
    assert.doesNotMatch(walkThrough(d, C + 'cellar_door'), /key\b.*Tommaso|holding/);
    use(d, N + 'meridian_brass_weight', N + 'tommaso');
    assert.equal(entry(d, id).done, false);
    assert.match(reads(d, id), /cellar key.*bakery in Market Square/);
    assert.match(walkThrough(d, C + 'cellar_door'), /holding Tommaso's key/);
    d.choose('(Not yet)');
    d.read();
    assert.ok(!d.state.flags[N + 'p1_bakery_open'] && has(d, N + 'bakery_cellar_key'));
    pick(d, C + 'cellar_door', '(Unlock the cellar)');
    assert.ok(d.state.flags[N + 'p1_bakery_open'] && !has(d, N + 'bakery_cellar_key'));
    assert.equal(entry(d, id).done, true);
  });
}

test('a cellar opened from below does not leave its key on the list', () => {
  const d = newcomer();
  for (const portal of ['P1', 'P5']) {
    if (portal === 'P5') { threads.P5(d); continue; }
    // Everything of P1 but the door itself.
    use(d, 'terrace.pruning_shears', C + 'widow_branch');
    for (const slug of ['widow', 'tommaso', 'olive_seller']) walkThrough(d, N + slug);
    use(d, N + 'anise_breadcrumbs', N + 'fisherman');
    use(d, N + 'lead_sinker', N + 'olive_seller');
    use(d, N + 'meridian_brass_weight', N + 'tommaso');
  }
  descend(d, 'P5');
  assert.equal(entry(d, N + 'note.grate').done, true, 'down the grate');
  leave(d, 'P5');
  assert.match(reads(d, N + 'note.cellar'), /cellar in Market Square is open/);
  threads.P2(d);
  assert.equal(entry(d, N + 'note.cellar').done, true);
});

test('Vera unlocks the grate, and the notebook says so', () => {
  const d = start({ spawn: 'from_p3', flags: [N + 'conservatory_vines_cut', N + 'crank_oiled'] });
  walkThrough(d, C + 'skylight_crank');
  assert.equal(entry(d, N + 'note.grate').done, false);
  assert.match(reads(d, N + 'note.grate'), /unlocked the floor grate in the Glass Conservatory/);
});

test('the baffles ask for their spanner in the notebook, and the lead follows Bellini until she has it', () => {
  const id = N + 'note.spanner';
  const d = start({ room: U02, spawn: 'from_u01', phase: 'changed', items: [N + 'safety_exemption'],
    flags: [N + 'u02_bulkhead_open', N + 'p1_bakery_open', N + 'bellini_named'] });
  assert.match(walkThrough(d, U02 + '.baffle_low'), /municipal tuning spanner/);
  assert.match(reads(d, id), /forks in U02 Acoustic Dampener Gallery.*municipal tuning spanner/);
  travel(d, CITY);
  pick(d, N + 'bellini', '(Not now)');
  assert.match(reads(d, id), /Bellini.*confiscated/);
  use(d, N + 'safety_exemption', N + 'bellini');
  assert.match(reads(d, id), /set one down behind him/);
  walkThrough(d, C + 'dropped_spanner');
  assert.equal(entry(d, id).done, true);
  // Finding the spanner first leaves no lead for it at all.
  const early = start({ phase: 'changed', flags: [N + 'bellini_outsmarted'] });
  walkThrough(early, C + 'dropped_spanner');
  assert.equal(entry(early, id), undefined);
});

test('the beams advance one step at a time, and end at the mirrors of U03', () => {
  const [a, bc] = [N + 'note.plinth', N + 'note.belfry'];
  const d = start({ phase: 'changed', notes: [bc, a], items: [N + 'oil_can'],
    flags: [N + 'oil_can_lent', N + 'aldo_named', N + 'p5_conservatory_open', N + 'p2_tower_chute_open', N + 'felt_mat_placed',
      N + 'p1_bakery_open', N + 'u02_bulkhead_open', S + 'u03_door_open'] });
  d.state.controls[S + 'mirror_a'] = 'lunar'; // as the Change leaves it
  assert.doesNotMatch(reads(d, a), /crack|Aldo/);
  walkThrough(d, C + 'mosaic_plinth');
  assert.match(reads(d, a), /two halves\. Aldo/);
  use(d, N + 'cracked_prism', N + 'aldo');
  assert.match(reads(d, a), /Aldo has mended the prism.*plinth/);
  use(d, N + 'repaired_prism', C + 'mosaic_plinth');
  assert.equal(entry(d, a).done, true);
  assert.match(reads(d, bc), /belfry.*Signora Vera/);
  walkThrough(d, N + 'vera');
  pick(d, C + 'zenith_mirror', '34 DEG SW');
  assert.match(reads(d, bc), /Beam C is locked\. Beam B/);
  assert.doesNotMatch(reads(d, bc), /Vera|Conservatory/);
  pick(d, C + 'p2_chute', '(Climb belfry stairs)');
  walkThrough(d, 'calavero.belfry.azimuth_mirror');
  d.sight(3);
  d.read();
  assert.equal(entry(d, bc).done, false);
  assert.equal(reads(d, bc), 'All three beams reach U03 Optical Prism Vault. Gimbal Mirrors B and C still need aiming.');
  walkThrough(d, 'calavero.belfry.stair_down');
  travel(d, U03);
  pick(d, U03 + '.mirror_b', 'East');
  assert.match(reads(d, bc), /Gimbal Mirror C still needs aiming/);
  pick(d, U03 + '.mirror_c', 'West');
  assert.equal(entry(d, bc).done, true);
});

test('the bell lead asks for a ring once the clapper is in', () => {
  const id = N + 'note.bell';
  const d = start({ flags: [N + 'met_tavern_keeper'], items: [N + 'cork_pads'] });
  use(d, N + 'cork_pads', N + 'tavern_keeper');
  assert.match(reads(d, id), /I have the clapper/);
  use(d, N + 'bell_clapper', C + 'pier_bell');
  assert.match(reads(d, id), /clapper is back in the bell.*Ring it.*ferryman/);
  walkThrough(d, C + 'pier_bell');
  assert.equal(entry(d, id).done, true);
  assert.doesNotMatch(reads(d, id), /needs|Ring it/);
});

test('the lockdown lead drops each lock as it goes green, in every combination', () => {
  const id = S + 'note.dry_dock';
  const locks = [['optical', 'Optical', /U03/], ['acoustic', 'Acoustic', /U02/], ['hydraulic', 'Hydraulic', /U06/]];
  for (let mask = 0; mask < 8; mask++) {
    const green = locks.filter((_, i) => mask & (1 << i));
    const text = reads(start({ phase: 'changed', notes: [id], flags: green.map(([slug]) => `${S}act3_${slug}_locked`) }), id);
    for (const lock of locks) {
      assert.equal(lock[2].test(text), !green.includes(lock), text);
      assert.equal(new RegExp(`(Green|Lockdown):[^.]*${lock[1]}`).test(text), green.includes(lock), text);
    }
  }
});

// --- Issue 49 ---

const ERRANDS = [
  ['fisherman', N + 'anise_breadcrumbs', '(Hold up anise crumbs)', [N + 'oil_can', 'terrace.pruning_shears', N + 'felt_mat', N + 'auntie_postcard'], 'sinker_traded'],
  ['tavern_keeper', N + 'cork_pads', '(Offer cork pads)', [N + 'oil_can', N + 'felt_mat', N + 'copper_coil', N + 'meridian_brass_weight'], 'clapper_given'],
  ['olive_seller', N + 'lead_sinker', '(Offer lead sinker)', [N + 'oil_can', N + 'felt_mat', 'terrace.pruning_shears', N + 'copper_coil'], 'weight_traded'],
  ['tommaso', N + 'meridian_brass_weight', '(Hold up brass weight)', [N + 'felt_mat', N + 'oil_can', N + 'auntie_postcard', N + 'copper_coil'], 'scale_settled'],
  ['laundry_auntie', N + 'auntie_postcard', '(Hold up postcard)', ['terrace.pruning_shears', N + 'anise_breadcrumbs', N + 'lead_sinker', N + 'oil_can'], 'postman_delivered'],
  ['nina', N + 'copper_coil', '(Hold up copper coil)', [TOOTH, N + 'oil_can', N + 'anise_breadcrumbs', N + 'meridian_brass_weight'], 'p2_tower_chute_open'],
  ['tourist', N + 'photo_map', '(Show photo map)', [N + 'cork_pads', N + 'sunlight_covenant', N + 'oil_can', N + 'felt_mat'], 'tourist_moved'],
  ['bellini', N + 'sunlight_covenant', '(Show sunlight covenant)', [N + 'safety_exemption', N + 'photo_map', N + 'cork_pads'], 'awning_retracted'],
];

for (const [slug, right, label, wrong, done] of ERRANDS) {
  test(`${slug} explains first, then hears out two wrong ideas beside the right one`, () => {
    const flags = [N + 'felt_mat_placed', ...(slug === 'bellini' ? [N + 'tourist_moved'] : [])];
    const d = start({ flags, items: [right, ...wrong] });
    walkThrough(d, N + slug);
    assert.deepEqual([d.state.mode, options(d)], ['play', []], 'nothing is offered the first time');

    const heard = new Set();
    for (let i = 0; i < 2; i++) {
      const before = walkThrough(d, N + slug);
      assert.equal(options(d).length, 4, options(d).join());
      assert.ok(options(d).includes(label) && options(d).indexOf(label) > 0, 'the right one is not under the cursor');
      const guess = options(d).filter((text) => text !== label && !/^\((Not now|Keep walking)\)$/.test(text))[i];
      d.choose(guess);
      const reply = d.read().join(' ');
      assert.ok(reply.length > 20 && !before.includes(reply), guess);
      heard.add(reply);
      assert.equal(d.state.mode, 'play');
      assert.ok(!d.state.flags[N + done] && [right, ...wrong].every((item) => has(d, item)), 'a wrong idea costs nothing');
    }
    assert.equal(heard.size, 2);
    pick(d, N + slug, label);
    assert.equal(d.state.flags[N + done], true);

    // Every one of the wrong ideas has its answer, two or fewer at a time.
    for (const item of wrong) {
      const alone = start({ flags, items: [right, item] });
      walkThrough(alone, N + slug);
      walkThrough(alone, N + slug);
      assert.equal(options(alone).length, 3, item);
      alone.press('cancel');
      assert.equal(alone.state.mode, 'play');
    }
  });
}

test('the cork stays on its tray until the stools have been seen or heard about', () => {
  for (const reason of [C + 'bar_stools', N + 'tavern_keeper']) {
    const d = start({ spawn: 'from_p3' });
    assert.match(walkThrough(d, C + 'clock_bench'), /somebody's cork vibration pads\. No use to me yet\./);
    assert.ok(!has(d, N + 'cork_pads'));
    walkThrough(d, reason);
    assert.match(reads(d, N + 'note.stools'), /tray of cork vibration pads/);
    assert.match(walkThrough(d, C + 'clock_bench'), /FREE VIBRATION PADS/);
    assert.ok(has(d, N + 'cork_pads'));
    assert.match(reads(d, N + 'note.stools'), /I have the cork pads.*ready/);
  }
});

// --- Issues 57 and 65 ---

test('the stools point at cork and a clockmaker, and Aldo offers his tray however she heard of them', () => {
  for (const [reason, words] of [[C + 'bar_stools', /clock would have cork/], [N + 'tavern_keeper', /clockmaker's clocks never creep.*Cork pads/]]) {
    const d = start({ flags: [N + 'oil_can_lent'] });
    assert.match(walkThrough(d, reason), words);
    assert.match(reads(d, N + 'note.stools'), /Harbor Quay.*cork.*clockmaker/);
    assert.doesNotMatch(reads(d, N + 'note.stools'), /soft/);
    assert.match(walkThrough(d, N + 'aldo'), /Stools that walk\?.*cork.*tray/);
    assert.ok(has(d, N + 'cork_pads'));
  }
});

// --- Issue 60 ---

test('whoever is asked about a better view points at the tile-polisher, until he has handed over his map', () => {
  const asks = {
    bellini: [{ items: [N + 'sunlight_covenant'] }, (d) => use(d, N + 'sunlight_covenant', N + 'bellini')],
    tourist: [{ flags: [N + 'met_tourist'] }, (d) => walkThrough(d, N + 'tourist')],
  };
  for (const [slug, [options, ask]] of Object.entries(asks)) {
    const d = start({ ...options, flags: [N + 'felt_mat_placed', N + 'met_widow', N + 'met_nina', ...(options.flags ?? [])] });
    const helpers = ['widow', 'nina'];
    for (const helper of helpers) assert.doesNotMatch(walkThrough(d, N + helper), /polish/, `${helper} is not asked yet`);
    assert.match(ask(d), /polish.*mosaic|mosaic.*polish/, slug);
    d.press('cancel');
    assert.equal(d.state.mode, 'play');
    // They still say what they always do afterwards.
    assert.match(walkThrough(d, N + 'widow'), /tile-polisher.*sun-dial in the plaza.*fig/);
    assert.match(walkThrough(d, N + 'nina'), /polishes the sun-dial in the plaza.*copper coil/);
    walkThrough(d, N + 'tile_polisher');
    assert.ok(has(d, N + 'photo_map'));
    for (const helper of helpers) assert.doesNotMatch(walkThrough(d, N + helper), /polish/, `${helper} has nothing to add`);
  }
  const named = start({ flags: [N + 'felt_mat_placed', N + 'met_nina', N + 'p2_tower_chute_open', N + 'view_wanted'] });
  assert.match(walkThrough(named, N + 'nina'), /LISTENING post.*Don't wake the whale/);
});

test('the crank states the problem, and only what she carries is offered for it', () => {
  for (const [items, offered] of [
    [[], []], [['terrace.pruning_shears'], ['(Cut the vines)', '(Not yet)']],
    [['terrace.pruning_shears', N + 'oil_can'], ['(Cut the vines)', '(Oil the crank)', '(Not yet)']],
  ]) {
    const d = start({ spawn: 'from_p3', items });
    assert.equal(walkThrough(d, C + 'skylight_crank'), 'Half jungle, half rust.');
    assert.deepEqual(options(d), offered);
    assert.doesNotMatch(page(d), /shears|oil/i);
  }
});

test('the zenith mirror asks for its choice along the bottom', () => {
  const step = world.scripts[N + 'zenith_mirror.choose'].find(({ choice }) => choice);
  assert.equal(step.layout, 'bottom');
});

// --- Issue 51 ---

test('the gear-tooth is the wrong wheel in U05, and the right one for Aldo', () => {
  assert.match(world.items[TOOTH].look, /Somebody in town would know that stamp/);
  const gear = start({ room: U05, spawn: 'from_u04', phase: 'changed', items: [TOOTH] });
  assert.equal(use(gear, TOOTH, U05 + '.intake_gear'),
    "Wrong wheel. Somewhere there is a gap exactly this shape, and I'll be thinking about it all week.");
  assert.ok(gear.state.equippedItem === TOOTH && has(gear, TOOTH));

  for (const phase of ['normal', 'changed', 'saved']) {
    const d = start({ spawn: phase === 'saved' ? 'from_epilogue' : 'from_p3', phase, items: [TOOTH],
      flags: [N + 'aldo_named', N + 'oil_can_lent'] });
    assert.match(use(d, TOOTH, N + 'aldo'), /gap exactly this shape.*Listen to it go/, phase);
    assert.ok(!has(d, TOOTH) && d.state.flags[N + 'gear_tooth_returned']);
    assert.equal(d.state.mode, 'play');
  }
  const asked = start({ spawn: 'from_p3', items: [N + 'meridian_brass_weight', TOOTH], flags: [N + 'oil_can_lent'] });
  use(asked, N + 'meridian_brass_weight', N + 'aldo');
  assert.ok(has(asked, TOOTH));
  pick(asked, N + 'aldo', '(Show gear tooth)');
  assert.ok(!has(asked, TOOTH) && has(asked, N + 'meridian_brass_weight'));
});

for (const input of ['keyboard', 'pointer']) {
  test(`the left boot goes from the kelp to its owner, who is dry by nightfall, by ${input}`, () => {
    const d = start({ room: U05, spawn: 'from_p6', phase: 'changed', input });
    assert.match(walkThrough(d, U05 + '.kelp_drift'), /left boot in the middle of it.*take it along/);
    assert.ok(has(d, BOOT));
    assert.match(walkThrough(d, U05 + '.kelp_drift'), /another boot further in/);
    walkThrough(d, U05 + '.p6_door');
    assert.match(walkThrough(d, N + 'fisherman'), /Best Tuesday/);
    d.choose('(Hold up left boot)');
    assert.match(d.read().join(' '), /That's my LEFT!.*sock/);
    assert.ok(!has(d, BOOT) && d.state.flags[N + 'boot_returned']);
    assert.match(walkThrough(d, N + 'fisherman'), /Two boots and a tackle-box/);
    const night = walkThrough(start({ phase: 'saved', spawn: 'from_epilogue', input, flags: [N + 'boot_returned'] }), N + 'fisherman');
    assert.match(night, /matched pair, and DRY/);
    assert.doesNotMatch(night, /grab my left boot/);
  });
}

test('the boot can be handed over directly, or late, and is never needed', () => {
  for (const phase of ['changed', 'saved']) {
    const d = start({ phase, spawn: phase === 'saved' ? 'from_epilogue' : 'from_p1', items: [BOOT] });
    assert.match(use(d, BOOT, N + 'fisherman'), /That's my LEFT!/);
    assert.ok(!has(d, BOOT));
  }
  const needs = JSON.stringify([CONTENT.rooms, CONTENT.scripts]).match(/"item":"calavero\.left_boot"/g);
  assert.equal(needs.length, 2, 'asked for only by the two conversations that offer it');
});

// --- Issue 52 ---

test("everybody's great-grandfather stays a great-grandfather, and Vera stays unnamed until she is introduced", () => {
  for (const [id, steps] of Object.entries(CONTENT.scripts)) {
    if (!id.startsWith(N + 'aldo.')) continue;
    assert.doesNotMatch(JSON.stringify(steps), /(?<!great-)grandfather/i, id);
  }
  for (const [flags, basket] of [[[], /the botanist's garden basket/], [[N + 'p5_conservatory_open'], /Signora Vera's garden basket/]]) {
    const d = start({ items: ['terrace.pruning_shears'], flags: [N + 'conservatory_vines_cut', ...flags] });
    assert.match(use(d, 'terrace.pruning_shears', C + 'widow_branch'), basket);
    assert.ok(!has(d, 'terrace.pruning_shears'));
  }
  const early = start({ phase: 'changed' });
  assert.doesNotMatch(walkThrough(early, C + 'zenith_mirror'), /Vera/);
});

test('the sea rail notices that the ferryman has gone', () => {
  assert.match(walkThrough(start(), C + 'plaza_rail'), /a man asleep against the machinery/);
  assert.doesNotMatch(walkThrough(start({ flags: [N + 'ferryman_awake'] }), C + 'plaza_rail'), /asleep/);
});

test('the Widow and Nina each tell their news once', () => {
  const d = start({ flags: [N + 'felt_mat_placed'] });
  assert.match(walkThrough(d, N + 'widow'), /had you down for Thursday/);
  for (let i = 0; i < 2; i++) {
    const again = walkThrough(d, N + 'widow');
    assert.doesNotMatch(again, /Thursday/);
    assert.match(again, /fig.*Umberto/);
  }
  const nina = start({ phase: 'changed', flags: [N + 'felt_mat_placed', N + 'p2_tower_chute_open'] });
  assert.match(walkThrough(nina, N + 'nina'), /He's AWAKE!.*You turn the mirror/);
  const again = walkThrough(nina, N + 'nina');
  assert.match(again, /^The stairs go all the way up now/);
  nina.state.flags[N + 'beam_b_locked'] = true;
  assert.match(walkThrough(nina, N + 'nina'), /^You got the light right down his blowhole/);
});

test('nothing here has moved anybody', () => {
  // The kelp and the gear keep their places, and their new scripts keep the old answers.
  const d = start({ room: U05, spawn: 'from_u04', phase: 'changed' });
  assert.match(walkThrough(d, U05 + '.intake_gear'), /Seized with salt/);
  assert.match(reads(d, S + 'note.sluice'), /Tidal Logbook/);
  assert.match(walkThrough(d, U05 + '.siphon_log'), /harbor floor/);
  assert.match(reads(d, S + 'note.sluice'), /pin from the Exposed Sea-Bed/);
  assert.ok(findEntity(d.state, world, U05 + '.kelp_drift'));
  assert.ok(findEntity(start({ room: U04, spawn: 'from_u02' }).state, world, U04 + '.emergency_lever'));
  assert.ok(findEntity(start({ room: U01, spawn: 'from_u02' }).state, world, U01 + '.status_board'));
});
