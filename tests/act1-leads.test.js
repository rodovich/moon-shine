// What the notebook says as jobs are half done, and what Cheryl says to a sensible wrong idea
// (issues 29 to 33). Everything is done through a player's own input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { REFUSALS, createWorld, evaluateCondition, findEntity, getRoom, isInteractive } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, T, U01, U02, U03, U04, U05, enterCity, finishTerrace, travel, use, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);
const S = 'selenostat.';
const ENVELOPE = N + 'meridian_envelope';
const PADS = N + 'cork_pads';

function start({ room = CITY, spawn = 'from_p1', input, flags = [], items = [], phase = 'normal' } = {}) {
  const d = createDriver(world, { room, spawn, input, startMode: 'play' });
  d.state.cityPhase = phase;
  for (const flag of ['calavero.arrival_seen', 'calavero.first_descent_seen', 'calavero.changed_reveal_seen', S + 'u04_entered',
    S + 'bottle_seen', ...flags]) d.state.flags[flag] = true;
  d.state.inventory.push(...items);
  return d;
}
const entry = (d, id) => d.state.notebook.find((note) => note.id === id);
/** What a lead says now: the first of its states that holds, or its plain text. */
const reads = (d, id) => {
  const note = world.notes[id];
  return (note.states?.find(({ when }) => evaluateCondition(when, d.state, world)) ?? note).text;
};

// --- Issue 29 ---

test('the terrace hints that the cold-box is no porch cooler, and keeps the bottle and the shaft to itself', () => {
  const d = createDriver(world, { startMode: 'play' });
  assert.match(walkThrough(d, T + 'brass_pipe'), /stamped 1866.*Far too serious for a porch cooler/);
  walkThrough(d, T + 'neighbor');
  d.choose('(Wave politely)');
  d.read();
  const letter = walkThrough(d, T + 'porch_table_note');
  assert.match(letter, /in the cold-box: one glass for you, one for me/);
  walkThrough(d, T + 'pruning_shears');
  use(d, 'terrace.pruning_shears', T + 'trellis_vine');
  walkThrough(d, T + 'laundry_pulley');
  const gossip = walkThrough(d, T + 'neighbor');
  assert.match(gossip, /every Sunday/);
  const clunk = walkThrough(d, T + 'garden_coldbox');
  assert.match(clunk, /avoided by experts.*that same clunk/);
  assert.doesNotMatch(letter + gossip + clunk, /shaft|selenostat|machine|under the town/i);
});

// --- Issue 30 ---

test('Calavero opens with one lead that follows the brass pipe, and the plaza lens sharpens it', () => {
  const d = createDriver(world);
  finishTerrace(d);
  d.interact(T + 'city_door');
  d.idle();
  assert.deepEqual(d.read(), ["Margo's bottle and my glass are somewhere down that 1866 pipe, and I want both back. Somebody in Market Square or the harbor knew what she was up to."]);
  const pipe = N + 'note.pipe';
  assert.equal(entry(d, pipe).done, false);
  assert.equal(d.state.notebook.at(-1).id, pipe, 'it heads the list');
  assert.match(reads(d, pipe), /Number Four's.*1866.*Market Square and the harbor/);
  walkThrough(d, C + 'quartz_medallion');
  assert.match(reads(d, pipe), /1866.*lens in the sun-dial plaza/);
  assert.equal(entry(d, pipe).done, false);
});

test('the first way down closes the lead of the pipe', () => {
  for (const [room, spawn] of [[U01, 'from_p1'], [U01, 'from_p5'], [U02, 'from_p2']]) {
    const d = createDriver(world, { room, spawn, startMode: 'play' });
    d.state.notebook.push({ id: N + 'note.pipe', done: false });
    d.idle();
    d.read();
    assert.equal(entry(d, N + 'note.pipe').done, true, `${room} ${spawn}`);
  }
});

// --- Issue 31 ---

for (const input of ['keyboard', 'pointer']) {
  test(`cork pads on the bar stools are as good as cork pads to the Tavern-Keeper, by ${input}`, () => {
    const d = start({ input, items: [PADS] });
    assert.match(use(d, PADS, C + 'bar_stools'), /stools moved.*Under each leg.*The rod/);
    assert.ok(d.state.inventory.includes(N + 'bell_clapper') && !d.state.inventory.includes(PADS));
    assert.equal(entry(d, N + 'note.stools').done, true);
    assert.match(walkThrough(d, C + 'bar_stools'), /four sets of cork/);
  });

  test(`the good near misses are told why, and keep the item in hand, by ${input}`, () => {
    for (const [item, target, words] of [
      [PADS, C + 'humming_flagstone', /wrong size.*thick and heavy/],
      [PADS, C + 'terriers', /wrong size/],
      [PADS, N + 'dog_walker', /wrong size/],
      [ENVELOPE, C + 'archive_door', /Three stamped digits.*no dial on this gate.*wants a key/],
      [ENVELOPE, N + 'bellini', /Halt!.*that is an envelope, madam/],
      [ENVELOPE, C + 'awning_crank', /Halt!.*nowhere on a cafe crank to post an envelope/],
    ]) {
      const d = start({ input, items: [item] });
      const text = use(d, item, target);
      assert.match(text, words, target);
      assert.equal(d.state.mode, 'play');
      assert.equal(d.state.equippedItem, item, target);
      assert.notEqual(text, walkThrough(start({ input }), target), `${target} says something new`);
    }
  });
}

test('the envelope never brings back the awning once it is gone', () => {
  const d = start({ items: [ENVELOPE], flags: [N + 'bellini_named', N + 'awning_retracted'] });
  assert.match(use(d, ENVELOPE, C + 'awning_crank'), /still warm/);
  assert.match(use(d, ENVELOPE, N + 'bellini'), /still watching you/);
});

/** Things that work, or matter, whatever is in hand. Signposts are here so that nobody is ever lost for holding a mat. */
const WORKS_ANYWAY = [
  'skylight_crank', 'conservatory_vines', 'p5_grate', 'zenith_mirror', 'lens_lift', 'archive_cabinet', 'sign_market_west',
  'sign_market_bridge', 'sign_terraces', 'sign_quay', 'dropped_spanner', 'p2_chute', 'pier_bell', 'harbor_capstan', 'sluice_pin',
  'awning_crank', 'mosaic_plinth', 'azimuth_mirror', 'speaking_tube', 'crash_bar', 'gear_tooth', 'mezz_ladder', 'telemetry_card',
  'u03_wheel', 'bulkhead_lever', 'baffle_low', 'baffle_mid', 'baffle_high', 'mirror_a', 'mirror_b', 'mirror_c', 'iris_door',
  'u03_hatch', 'p3_deadbolt', 'emergency_lever', 'intake_gear', 'valve_l', 'valve_m', 'valve_r', 'reset_chain', 'vernier_console',
  'phaselock_lever',
];

test('only controls, pickups, passages and signposts answer an unrelated item as they answer a bare hand', () => {
  const same = new Set();
  for (const id of Object.keys(world.rooms).filter((id) => !id.startsWith('terrace.'))) {
    for (const phase of ['normal', 'changed', 'saved']) {
      for (const entity of getRoom(world, id, phase).entities.filter(isInteractive)) {
        if (entity.useAny === entity.interact) same.add(entity.id.split('.').at(-1));
      }
    }
  }
  assert.deepEqual([...same].sort(), [...WORKS_ANYWAY].sort());
});

test('a wrong item on scenery is refused in words, and stays in hand', () => {
  const [item] = ['terrace.pruning_shears'];
  for (const [room, spawn, targets] of [
    [CITY, 'from_p1', ['bakery_oven', 'whispering_cistern', 'postbox', 'rain_culvert', 'cafe_table_a', 'bar_stools', 'fish_crates',
      'clock_wall', 'archive_door', 'lemon_tree', 'humming_flagstone']],
    [U01, 'from_u02', ['tube_bank', 'status_board', 'maintenance_desk']],
    [U03, 'from_u01', ['phase_comparator', 'shaft_a_plaque']],
    [U04, 'from_u02', ['trim_pan', 'clutch_gauge', 'interlock_console']],
    [U05, 'from_u04', ['siphon_plaque', 'kelp_drift']],
  ]) {
    const d = start({ room, spawn, items: [item] });
    for (const slug of targets) {
      const text = use(d, item, `${room}.${slug}`);
      assert.ok(REFUSALS.use.includes(text), `${slug}: ${text}`);
      assert.equal(d.state.equippedItem, item, slug);
    }
  }
});

test('nothing in hand gets between Cheryl and the chord, or the cork', () => {
  const item = 'terrace.pruning_shears';
  for (const [slug, part] of [['rain_culvert', /LOW voice sits on notch III.*one notch above/], ['whispering_cistern', /THREE VOICES SUM TO VIII/]]) {
    const d = start({ items: [item], phase: 'changed' });
    assert.match(use(d, item, C + slug), part);
    assert.equal(entry(d, N + 'note.chord').done, true);
    assert.equal(entry(d, N + 'note.chord_sketch').done, false);
  }
  const d = start({ items: [item], flags: [N + 'met_tavern_keeper'] });
  assert.match(use(d, item, C + 'clock_bench'), /FREE VIBRATION PADS/);
  assert.ok(REFUSALS.use.includes(use(d, item, C + 'clock_bench')));
});

// --- Issue 32 ---

test('every lead that gives a room code gives its name as well, as the banner has it', () => {
  let codes = 0;
  for (const [id, note] of Object.entries(world.notes)) {
    for (const { text } of [note, ...(note.states ?? [])]) {
      for (const { 0: code, index } of text.matchAll(/U0\d/g)) {
        codes++;
        const rest = text.slice(index + code.length + 1);
        const { name } = getRoom(world, S + code.toLowerCase());
        const short = [name, name.replace(/^The /, ''), name.replace(/^Hydraulic /, '')];
        assert.ok(short.some((words) => rest.startsWith(words)), `${id}: ${code} ${rest}`);
      }
    }
  }
  assert.ok(codes > 20, `${codes} codes`);
});

// --- Issue 33 ---

test('the skylight lead asks only for what is left, in either order', () => {
  for (const [first, half, other] of [['shears', /clear of vines\. It still wants good oil/, 'oil'], ['oil', /oiled\. It still wants shears/, 'shears']]) {
    const d = start({ spawn: 'from_p3', items: ['terrace.pruning_shears', N + 'oil_can'] });
    const id = N + 'note.skylight';
    walkThrough(d, C + 'skylight_crank');
    d.choose('(Not yet)');
    d.read();
    assert.match(reads(d, id), /half jungle, half rust\. It will not turn until both are dealt with/);
    const does = { shears: 'terrace.pruning_shears', oil: N + 'oil_can' };
    use(d, does[first], C + 'skylight_crank');
    assert.match(reads(d, id), half);
    use(d, does[other], C + 'skylight_crank');
    assert.match(reads(d, id), /cleared and oiled, ready to turn/);
    walkThrough(d, C + 'skylight_crank');
    assert.equal(entry(d, id).done, true);
    assert.doesNotMatch(reads(d, id), /ready to turn|wants/);
  }
});

test('the coil lead waits to meet the girl before it mentions her, then turns into a delivery', () => {
  const id = N + 'note.coil';
  const d = start({ spawn: 'from_p3', flags: [N + 'felt_mat_placed'] });
  walkThrough(d, N + 'barber');
  assert.equal(entry(d, id).done, false);
  assert.equal(reads(d, id), "The barber in Clockmaker's Lane says the coil in his radio is mine, if I can pry it out from behind the shears.");
  walkThrough(d, C + 'barber_mirror');
  assert.match(reads(d, id), /I have the copper coil/);
  assert.doesNotMatch(reads(d, id), /girl|Nina/i);
  walkThrough(d, N + 'nina');
  d.press('cancel');
  assert.match(reads(d, id), /I have the copper coil.*girl in Bell-Tower Alley/);
  use(d, N + 'copper_coil', N + 'nina');
  assert.equal(entry(d, id).done, true);

  const asked = start({ spawn: 'from_p3', flags: [N + 'felt_mat_placed'] });
  walkThrough(asked, N + 'nina');
  assert.match(reads(asked, id), /girl in Bell-Tower Alley wants a copper coil\. The barber/);
  walkThrough(asked, N + 'barber');
  assert.match(reads(asked, id), /girl in Bell-Tower Alley wants a copper coil\..*says I can have his/);
});

test('a lead that asks for an item becomes its delivery once Cheryl has it, and not after', () => {
  for (const [slug, item, words, done] of [
    ['stools', 'cork_pads', /I have the cork pads.*ready.*tavern stools on Harbor Quay/],
    ['anise', 'anise_breadcrumbs', /I have a jar.*fisherman on Harbor Quay/],
    ['plain_lead', 'lead_sinker', /I have a kilo of plain lead.*olive-seller in Market Square/],
    ['bakery', 'meridian_brass_weight', /I have a 1 kg brass weight\. Tommaso/, 'scale_settled'],
    ['awning', 'sunlight_covenant', /I have the Civic Sunlight Covenant.*Bellini/, 'awning_retracted'],
  ]) {
    const id = `${N}note.${slug}`;
    const d = start();
    assert.equal(reads(d, id), world.notes[id].text);
    d.state.inventory.push(N + item);
    assert.match(reads(d, id), words);
    if (done) d.state.flags[N + done] = true; // these two are only shown, and stay in the bag
    else d.state.inventory.pop();
    assert.equal(reads(d, id), world.notes[id].text);
  }
});

test('the ballast lead asks only for the half that is left', () => {
  const id = S + 'note.ballast';
  const pier = start({ flags: [N + 'ferryman_awake'], items: [N + 'meridian_brass_weight'] });
  walkThrough(pier, C + 'harbor_capstan');
  assert.equal(entry(pier, id).done, false);
  assert.match(reads(pier, id), /clutch is disengaged.*U04 Counterweight Shaft still wants the 1 kg Meridian weight/);

  const pan = start({ room: U04, spawn: 'from_u02', items: [N + 'meridian_brass_weight'] });
  use(pan, N + 'meridian_brass_weight', U04 + '.trim_pan');
  assert.equal(entry(pan, id).done, false);
  assert.match(reads(pan, id), /weight is on its trim pan.*capstan clutch on the Harbor Quay tide-pier still wants disengaging/);
});

test('coming into U04 by any door closes the leads that pointed there, once the door has faded in', () => {
  for (const spawn of ['from_u02', 'from_u03', 'from_p3', 'from_u05']) {
    const d = createDriver(world, { room: U04, spawn, startMode: 'play' });
    for (const slug of ['critical', 'deeper']) d.state.notebook.push({ id: `${S}note.${slug}`, done: false });
    d.idle();
    assert.deepEqual(d.read(), [], 'nothing is said');
    assert.equal(d.state.mode, 'play');
    for (const slug of ['critical', 'deeper']) assert.equal(entry(d, `${S}note.${slug}`).done, true, `${spawn}: ${slug}`);
  }
  const d = start({ room: U02, spawn: 'from_u01', flags: [N + 'u02_bulkhead_open'] });
  delete d.state.flags[S + 'u04_entered'];
  d.interact(U02 + '.south_door');
  let last = 1;
  for (let i = 0; i < 30; i++) {
    d.idle();
    const { fade } = d.state.screen;
    assert.ok(fade <= last && last - fade < 0.2, `the fade goes from ${last} to ${fade}`);
    last = fade;
  }
  assert.deepEqual([last, d.state.mode, d.state.flags[S + 'u04_entered']], [0, 'play', true]);
  // Coming back brings no second pause.
  travel(d, U02);
  travel(d, U04);
  d.idle(2);
  assert.equal(d.state.mode, 'play');
});

for (const order of [['bellini', 'gate'], ['gate', 'bellini'], ['waiter', 'gate']]) {
  test(`${order.join(', then ')}: only both together say where old bylaws are kept`, () => {
    const id = N + 'note.records';
    const d = start({ spawn: 'from_p3', items: ['selenostat.gear_tooth'] });
    const visits = { bellini: N + 'bellini', waiter: N + 'waiter', gate: C + 'archive_door' };
    const text = walkThrough(d, visits[order[0]]);
    if (order[0] !== 'gate') assert.match(text, /older bylaw/);
    assert.equal(entry(d, id), undefined);
    walkThrough(d, visits[order[1]]);
    assert.equal(entry(d, id).done, false);
    assert.equal(reads(d, id), "The Records Annex holds the old bylaws. Someone in Clockmaker's Lane might know who kept the key.");
    use(d, 'selenostat.gear_tooth', N + 'aldo');
    assert.equal(entry(d, id).done, true, 'Aldo kept it');
  });
}

test('with the key already in hand nobody needs telling who kept it', () => {
  const d = start({ spawn: 'from_p3', items: ['selenostat.gear_tooth'] });
  use(d, 'selenostat.gear_tooth', N + 'aldo');
  walkThrough(d, N + 'bellini');
  walkThrough(d, C + 'archive_door');
  assert.equal(entry(d, N + 'note.records'), undefined);
  assert.ok(findEntity(d.state, world, C + 'archive_cabinet'), 'it opens the gate');
});
