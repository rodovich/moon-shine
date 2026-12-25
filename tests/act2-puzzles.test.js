// The surface halves of PZL-201 and PZL-203, one rule at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { createWorld, findEntity } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { C, CITY, N, openCabinet, pullCapstan, use, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);

/** Cheryl by the bakery with these calavero.* flags, and items by full id. */
function start({ flags = [], items = [], spawn = 'from_p1', input = 'keyboard' } = {}) {
  const d = createDriver(world, { room: CITY, spawn, input, startMode: 'play' });
  for (const flag of ['arrival_seen', 'first_descent_seen', ...flags]) d.state.flags[N + flag] = true;
  d.state.inventory.push(...items);
  return d;
}
const has = (d, item) => d.state.inventory.includes(item);
const whereIs = (d, id) => { const { x, y } = findEntity(d.state, world, id); return [x, y]; };

for (const [proof, option] of [
  [N + 'meridian_brass_weight', '(Show brass weight)'],
  ['selenostat.gear_tooth', '(Show gear tooth)'],
  [N + 'meridian_envelope', '(Show Meridian envelope)'],
]) {
  test(`Aldo knows the stamp on ${proof}, shown by choice or equipped use`, () => {
    for (const direct of [true, false]) {
      const d = start({ items: [proof], spawn: 'from_p3' });
      if (direct) {
        assert.match(use(d, proof, N + 'aldo'), /Forty-two clocks.*Aldo Ferretti/);
      } else {
        assert.match(walkThrough(d, N + 'aldo'), /Forty-two clocks/);
        assert.equal(d.state.mode, 'play', 'the first visit is for listening');
        assert.match(walkThrough(d, N + 'aldo'), /Four minutes and twelve seconds/);
        d.choose('(Not now)');
        d.read();
        assert.ok(!has(d, N + 'archive_key'));
        assert.match(walkThrough(d, N + 'aldo'), /Four minutes and twelve seconds/);
        d.choose(option);
        assert.match(d.read().join(' '), /Aldo Ferretti/);
      }
      assert.ok(has(d, N + 'archive_key') && has(d, N + 'oil_can') && has(d, proof));
      assert.equal(findEntity(d.state, world, N + 'aldo').name, 'Aldo');
      // Asking again gives nothing twice.
      const inventory = [...d.state.inventory];
      assert.doesNotMatch(walkThrough(d, N + 'aldo'), /Aldo Ferretti/);
      // Now that he knows the stamp, the tooth has somewhere to go.
      if (proof === 'selenostat.gear_tooth') d.choose('(Not now)');
      assert.deepEqual(d.state.inventory, inventory);
    }
  });
}

test('before the first descent the stamp gets a glimmer, and the oil can all the same', () => {
  const d = start({ items: [N + 'meridian_brass_weight'], spawn: 'from_p3' });
  delete d.state.flags[N + 'first_descent_seen'];
  assert.match(use(d, N + 'meridian_brass_weight', N + 'aldo'), /Give me a moment/);
  assert.ok(has(d, N + 'oil_can') && !has(d, N + 'archive_key'));
});

for (const input of ['keyboard', 'pointer']) {
  test(`the archive cabinet wants 1-8-6, and forgives anything else, by ${input}`, () => {
    const d = start({ flags: ['aldo_named', 'oil_can_lent'], spawn: 'from_p3', input });
    assert.match(walkThrough(d, C + 'archive_door'), /Locked, naturally/);
    d.state.inventory.push(N + 'archive_key');
    use(d, N + 'archive_key', C + 'archive_door');
    assert.ok(!has(d, N + 'archive_key'));
    assert.match(walkThrough(d, C + 'archive_cabinet'), /in writing/);
    assert.equal(d.state.mode, 'play');
    d.state.inventory.push(N + 'meridian_envelope');
    for (const digits of ['', '0', '08']) {
      walkThrough(d, C + 'archive_cabinet');
      for (const digit of digits) d.choose(digit);
      d.read();
      if (input === 'keyboard') d.press('cancel');
      else d.choose('(Step back)');
      assert.equal(d.state.mode, 'play');
      assert.ok(has(d, N + 'meridian_envelope'));
      assert.ok(!d.state.flags[N + 'archive_cabinet_open']);
    }
    for (const code of ['086', '196', '180']) {
      walkThrough(d, C + 'archive_cabinet');
      for (const digit of code) d.choose(digit);
      assert.match(d.read().join(' '), /drop back to zero/, code);
      assert.ok(!d.state.flags[N + 'archive_cabinet_open'], code);
    }
    use(d, N + 'meridian_envelope', C + 'archive_cabinet');
    for (const digit of '186') d.choose(digit);
    assert.match(d.read().join(' '), /Sunlight Covenant/);
    assert.ok(has(d, N + 'sunlight_covenant') && has(d, N + 'safety_exemption') && !has(d, N + 'meridian_envelope'));
    assert.match(walkThrough(d, C + 'archive_cabinet'), /better order than I found it/);
  });
}

for (const input of ['keyboard', 'pointer']) {
  test(`the Annex gate opens to its key from the satchel as well as from the hand, by ${input}`, () => {
    const said = [false, true].map((inHand) => {
      const d = start({ items: [N + 'meridian_envelope', N + 'archive_key'], flags: ['aldo_named', 'oil_can_lent'], spawn: 'from_p3', input });
      const text = inHand ? use(d, N + 'archive_key', C + 'archive_door') : walkThrough(d, C + 'archive_door');
      assert.deepEqual([d.state.flags[N + 'archive_open'], has(d, N + 'archive_key'), d.state.equippedItem, d.state.mode], [true, false, null, 'play']);
      assert.ok(findEntity(d.state, world, C + 'archive_cabinet') && !findEntity(d.state, world, C + 'archive_door'));
      assert.equal(d.events.filter(({ id }) => id === 'archive_unlock').length, 1);
      return text;
    });
    assert.match(said[0], /^The key turns/);
    assert.equal(said[0], said[1]);
  });
}

test('Bellini will not move until the bench is clear, then Section 4-B moves him', () => {
  const covenant = N + 'sunlight_covenant';
  const d = start({ items: [covenant] });
  const refusal = use(d, covenant, N + 'bellini');
  assert.match(refusal, /Halt!.*seated visitor/);
  assert.equal(d.state.equippedItem, covenant);
  assert.ok(!d.state.flags[N + 'awning_retracted']);

  walkThrough(d, N + 'tile_polisher');
  assert.ok(has(d, N + 'photo_map'));
  use(d, N + 'photo_map', N + 'tourist');
  assert.ok(!has(d, N + 'photo_map'));
  assert.deepEqual(whereIs(d, N + 'tourist'), [728, 136]);

  assert.ok(findEntity(d.state, world, C + 'plaza_awning'));
  // Reaching for the crank is as good as asking him, once he has introduced himself.
  walkThrough(d, C + 'awning_crank');
  d.choose('(Show sunlight covenant)');
  assert.match(d.read().join(' '), /Section 4-B/);
  assert.equal(d.state.flags[N + 'awning_retracted'], true);
  assert.equal(findEntity(d.state, world, C + 'plaza_awning'), null);
  assert.ok(has(d, covenant), 'shown, not handed over');
  assert.ok(d.events.some(({ type, id }) => type === 'sfx' && id === 'awning_retract'));
  assert.match(walkThrough(d, C + 'awning_crank'), /handle still warm/);
  assert.match(use(d, covenant, N + 'bellini'), /in the dark/);
});

test('retracting the awning lights AUX POWER at once if Mirror A is already aimed', () => {
  for (const aimed of [false, true]) {
    const d = start({ items: [N + 'sunlight_covenant'], flags: ['bellini_named', 'tourist_moved'] });
    if (aimed) d.state.controls['selenostat.mirror_a'] = 'aux';
    walkThrough(d, N + 'bellini');
    d.choose('(Show sunlight covenant)');
    const text = d.read().join(' ');
    assert.equal(Boolean(d.state.flags['selenostat.act2_aux_power_on']), aimed);
    assert.match(text, aimed ? /AUX POWER/ : /ought to be a mirror/);
  }
});

test('the cork, the clapper, the bell and the capstan each wait for the one before', () => {
  const d = start({ spawn: 'from_p3' });
  assert.match(walkThrough(d, C + 'pier_bell'), /no clapper/);
  assert.match(walkThrough(d, C + 'harbor_capstan'), /Painted charming/);
  assert.ok(!d.state.flags[N + 'harbor_capstan_pulled']);
  assert.match(walkThrough(d, N + 'tavern_keeper'), /stools moved/);
  // Told about the stools, Aldo offers the cork himself.
  walkThrough(d, N + 'aldo');
  assert.ok(has(d, N + 'cork_pads'));
  assert.doesNotMatch(walkThrough(d, C + 'clock_bench'), /FREE VIBRATION PADS/);
  pullCapstan(d);
  assert.ok(!has(d, N + 'cork_pads') && !has(d, N + 'bell_clapper'));
  assert.ok(!d.state.flags['selenostat.act2_ballast_ready']);
  assert.deepEqual(whereIs(d, N + 'ferryman'), [408, 888]);
  assert.match(walkThrough(d, N + 'ferryman'), /I'm early/);
});

test('the capstan completes BALLAST at once if the weight is already on its pan', () => {
  const d = start({ flags: ['ferryman_awake'], spawn: 'from_p3' });
  d.state.flags['selenostat.trim_weight_placed'] = true;
  assert.match(walkThrough(d, C + 'harbor_capstan'), /that is BALLAST/);
  assert.equal(d.state.flags['selenostat.act2_ballast_ready'], true);
});

for (const [npc, item, intro, offer, done, flags = []] of [
  ['fisherman', 'anise_breadcrumbs', /anise crumbs/, '(Hold up anise crumbs)', 'sinker_traded'],
  ['tourist', 'photo_map', /Sidewalk Hum/, '(Show photo map)', 'tourist_moved'],
  ['laundry_auntie', 'auntie_postcard', /You've her walk/, '(Hold up postcard)', 'postman_delivered'],
  ['tavern_keeper', 'cork_pads', /stools moved/, '(Offer cork pads)', 'clapper_given'],
  ['olive_seller', 'lead_sinker', /SUPPOSED to be salty/, '(Offer lead sinker)', 'weight_traded'],
  ['tommaso', 'meridian_brass_weight', /ancestral yeast/, '(Hold up brass weight)', 'scale_settled'],
  ['nina', 'copper_coil', /acoustic perimeter/, '(Hold up copper coil)', 'p2_tower_chute_open', ['felt_mat_placed']],
  ['bellini', 'sunlight_covenant', /Summer Comfort Ordinance/, '(Show sunlight covenant)', 'awning_retracted', ['tourist_moved']],
]) {
  test(`${npc} introduces the problem before a carried item can be offered`, () => {
    const target = N + npc;
    const options = { items: [N + item], flags };

    const talk = start(options);
    assert.match(walkThrough(talk, target), intro);
    assert.ok(has(talk, N + item));
    assert.ok(!talk.state.flags[N + done]);
    assert.equal(talk.state.mode, 'play', 'and leaves her to think about it');
    assert.ok(has(talk, N + item));
    assert.ok(!talk.state.flags[N + done]);
    walkThrough(talk, target);
    talk.choose(offer);
    talk.read();
    assert.equal(talk.state.flags[N + done], true);

    const direct = start(options);
    assert.match(use(direct, N + item, target), intro);
    assert.equal(direct.state.mode, 'play');
    assert.equal(direct.state.flags[N + done], true);
  });
}

test('the Postman favor stays in the notebook until he rewards the delivery', () => {
  const d = start();
  const favor = () => d.state.notebook.find(({ id }) => id === N + 'note.postman_favor');
  walkThrough(d, N + 'postman');
  assert.equal(favor(), undefined);
  use(d, N + 'auntie_postcard', N + 'laundry_auntie');
  assert.equal(favor().done, false);
  walkThrough(d, N + 'postman');
  assert.ok(has(d, N + 'meridian_envelope'));
  assert.equal(favor().done, true);
});

test('wrong items given to the new trade NPCs use up nothing', () => {
  const items = ['terrace.pruning_shears', N + 'cork_pads', N + 'photo_map'];
  const d = start({ items, spawn: 'from_p3' });
  for (const target of ['tavern_keeper', 'tourist']) {
    use(d, 'terrace.pruning_shears', N + target);
    assert.deepEqual(d.state.inventory, items);
    assert.equal(d.state.equippedItem, 'terrace.pruning_shears');
  }
});

test('the tourist and the ferryman are where they belong after a reload at any point of their exits', () => {
  for (const [flags, item, go, id, at] of [
    [['met_tourist'], N + 'photo_map', N + 'tourist', N + 'tourist', [728, 136]],
    [['bell_clapper_fitted'], null, C + 'pier_bell', N + 'ferryman', [408, 888]],
  ]) {
    const d = start({ flags, items: item ? [item] : [], spawn: 'from_p3' });
    d.interact(go);
    while (d.state.mode === 'script') {
      const save = serialize(d.state);
      d.state = deserialize(save, world);
      assert.equal(serialize(d.state), save);
      if (d.state.script.choice) d.choose('(Show photo map)');
      else if (d.state.script.wait.type === 'say' && d.state.script.wait.left === null) d.confirm();
      else d.idle(7);
    }
    assert.deepEqual(whereIs(d, id), at);
  }
});

test('putting the weight on its pan before Tommaso sees it does not strand his job', () => {
  for (const phase of ['normal', 'changed']) {
    const d = start({ flags: ['met_tommaso', 'changed_reveal_seen'] });
    d.state.cityPhase = phase;
    d.state.flags['selenostat.trim_weight_placed'] = true;
    d.state.flags[N + 'p1_bakery_open'] = true;
    assert.match(walkThrough(d, N + 'tommaso'), /found my own weight/);
    assert.equal(d.state.flags[N + 'scale_settled'], true);
    assert.ok(!has(d, N + 'bakery_cellar_key'));
    assert.doesNotMatch(walkThrough(d, N + 'tommaso'), /found my own weight/);
  }
});

test('the archive works with its three items in hand and nothing else', () => {
  const d = start({ items: [N + 'meridian_envelope'], spawn: 'from_p3' });
  openCabinet(d);
});
