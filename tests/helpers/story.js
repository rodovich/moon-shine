// The jobs of the whole game as steps for a driver from ./driver.js. Everything here goes
// through the player's own input.
import assert from 'node:assert/strict';
import { getRoom, isDoorOpen } from '../../src/engine/world.js';

export const CITY = 'calavero.city';
export const U01 = 'selenostat.u01';
export const U02 = 'selenostat.u02';
export const U03 = 'selenostat.u03';
export const U04 = 'selenostat.u04';
export const T = 'terrace.r00.';
export const C = CITY + '.';
export const N = 'calavero.';

export function walkThrough(d, id) {
  d.interact(id);
  d.idle();
  return d.read().join(' ');
}

export function use(d, item, target) {
  d.use(item, target);
  return d.read().join(' ');
}

// --- Acts 0 and 1 ---

export function finishTerrace(d) {
  d.start();
  d.read();
  for (const id of ['porch_table_note', 'rubber_stopper', 'watering_can', 'pruning_shears']) {
    walkThrough(d, T + id);
  }
  use(d, 'terrace.pruning_shears', T + 'trellis_vine');
  walkThrough(d, T + 'laundry_pulley');
  use(d, 'terrace.coldbox_key', T + 'garden_coldbox');
  use(d, 'terrace.rubber_stopper', T + 'catch_basin');
  use(d, 'terrace.watering_can', T + 'terrace_tap');
  use(d, 'terrace.watering_can', T + 'catch_basin');
  walkThrough(d, T + 'garden_coldbox');
  assert.equal(d.state.flags['terrace.act0_complete'], true);
  assert.equal(d.state.screen.overlay, null);
}

export function enterCity(d) {
  walkThrough(d, T + 'city_door');
  assert.equal(d.state.currentRoom, CITY);
  assert.equal(d.state.flags[N + 'arrival_seen'], true);
  assert.ok(!d.state.inventory.includes('terrace.watering_can'));
  assert.equal(d.state.camera, null);
}

function post(d) {
  walkThrough(d, N + 'postman');
  use(d, N + 'auntie_postcard', N + 'laundry_auntie');
  walkThrough(d, N + 'postman');
}

/** The barber offers the coil, and Cheryl pulls it out of the radio in his window. */
export function pullCoil(d) {
  walkThrough(d, N + 'barber');
  const text = walkThrough(d, C + 'barber_mirror');
  assert.ok(d.state.inventory.includes(N + 'copper_coil'));
  return text;
}

export const threads = {
  P1(d) {
    use(d, 'terrace.pruning_shears', C + 'widow_branch');
    walkThrough(d, N + 'widow');
    walkThrough(d, N + 'tommaso');
    walkThrough(d, N + 'olive_seller');
    if (!d.state.flags[N + 'envelope_given']) post(d);
    use(d, N + 'anise_breadcrumbs', N + 'fisherman');
    use(d, N + 'lead_sinker', N + 'olive_seller');
    use(d, N + 'meridian_brass_weight', N + 'tommaso');
    if (!d.state.flags[N + 'p1_bakery_open']) {
      use(d, N + 'bakery_cellar_key', C + 'cellar_door');
    }
    assert.ok(!d.state.inventory.includes(N + 'bakery_cellar_key'));
    assert.equal(d.state.flags[N + 'scale_settled'], true);
  },
  P5(d) {
    walkThrough(d, N + 'aldo');
    if (d.state.script?.choice) {
      d.choose('(Not now)');
      d.read();
    }
    if (d.state.flags[N + 'coil_taken']) walkThrough(d, N + 'barber');
    else pullCoil(d);
    use(d, 'terrace.pruning_shears', C + 'conservatory_vines');
    use(d, N + 'oil_can', C + 'skylight_crank');
    walkThrough(d, C + 'skylight_crank');
    assert.equal(d.state.flags[N + 'p5_conservatory_open'], true);
  },
  P2(d) {
    if (!d.state.flags[N + 'envelope_given']) post(d);
    if (!d.state.inventory.includes(N + 'copper_coil')) pullCoil(d);
    use(d, N + 'felt_mat', C + 'humming_flagstone');
    use(d, N + 'copper_coil', N + 'nina');
    assert.equal(d.state.flags[N + 'p2_tower_chute_open'], true);
  },
};

export const drops = { P2: C + 'p2_chute', P5: C + 'p5_grate' };

export function descend(d, portal, decline = false) {
  walkThrough(d, drops[portal] ?? C + 'p1_cellar');
  if (drops[portal]) {
    d.choose(decline ? '(Not yet)' : 0);
    d.read();
    d.idle();
    d.read();
  }
  assert.equal(d.state.currentRoom, decline ? CITY : portal === 'P2' ? U02 : U01);
}

/** Back up to the city. `released` is called after each new way out, with its flag. */
export function leave(d, portal, released = () => {}) {
  const release = (target, flag) => {
    const bottleSeen = d.state.flags['selenostat.bottle_seen'];
    walkThrough(d, target);
    if (!bottleSeen && d.state.flags['selenostat.bottle_seen'] && !d.state.flags[N + flag]) {
      walkThrough(d, target);
    }
    assert.equal(d.state.flags[N + flag], true);
    released(flag);
  };
  if (portal === 'P2') {
    release(U02 + '.bulkhead_lever', 'u02_bulkhead_open');
    walkThrough(d, U02 + '.west_door');
  }
  assert.equal(d.state.currentRoom, U01);
  if (portal === 'P5') {
    walkThrough(d, U01 + '.telemetry_card');
    release(U01 + '.mezz_ladder', 'u01_mezzanine_ladder_down');
  }
  if (!d.state.flags[N + 'p1_bakery_open']) release(U01 + '.crash_bar', 'p1_bakery_open');
  if (!d.state.flags['selenostat.bottle_seen']) walkThrough(d, U01 + '.hatch_zero');
  if (!d.state.inventory.includes('selenostat.gear_tooth')) walkThrough(d, U01 + '.gear_tooth');
  walkThrough(d, U01 + '.p1_ladder');
  assert.equal(d.state.currentRoom, CITY);
}

export function finishAct1(d) {
  for (const portal of ['P1', 'P5', 'P2']) {
    threads[portal](d);
    descend(d, portal);
    leave(d, portal);
  }
  assert.equal(d.state.flags[N + 'act1_complete'], true);
}

// --- Act 2 ---

/** Walk to another room by the fewest doors that are open now. */
export function travel(d, to) {
  const { state, world } = d;
  const seen = new Set([state.currentRoom]);
  const queue = [{ room: state.currentRoom, route: [] }];
  for (const { room, route } of queue) {
    if (room === to) {
      for (const door of route) walkThrough(d, door);
      assert.equal(d.state.currentRoom, to);
      return;
    }
    for (const door of getRoom(world, room, state.cityPhase).doors) {
      if (seen.has(door.to) || !isDoorOpen(door, state, world)) continue;
      seen.add(door.to);
      queue.push({ room: door.to, route: [...route, door.id] });
    }
  }
  assert.fail(`no open way from ${state.currentRoom} to ${to}`);
}

export function openCabinet(d) {
  if (!d.state.flags[N + 'aldo_named']) use(d, N + 'meridian_envelope', N + 'aldo');
  use(d, N + 'archive_key', C + 'archive_door');
  walkThrough(d, C + 'archive_cabinet');
  for (const digit of ['1', '8', '6']) d.choose(digit);
  const text = d.read().join(' ');
  assert.ok(d.state.inventory.includes(N + 'sunlight_covenant'));
  assert.ok(d.state.inventory.includes(N + 'safety_exemption'));
  return text;
}

export function retractAwning(d) {
  openCabinet(d);
  walkThrough(d, N + 'tile_polisher');
  use(d, N + 'photo_map', N + 'tourist');
  const text = use(d, N + 'sunlight_covenant', N + 'bellini');
  assert.equal(d.state.flags[N + 'awning_retracted'], true);
  return text;
}

export function pullCapstan(d) {
  if (!d.state.inventory.includes(N + 'cork_pads')) {
    walkThrough(d, C + 'bar_stools'); // or she sees no use for the cork
    walkThrough(d, C + 'clock_bench');
  }
  use(d, N + 'cork_pads', N + 'tavern_keeper');
  use(d, N + 'bell_clapper', C + 'pier_bell');
  walkThrough(d, C + 'pier_bell');
  assert.equal(d.state.flags[N + 'ferryman_awake'], true);
  walkThrough(d, C + 'harbor_capstan');
  assert.equal(d.state.flags[N + 'harbor_capstan_pulled'], true);
}

/** The three interlocks, each finished from wherever Cheryl happens to be. */
export const interlocks = {
  aux(d) {
    travel(d, CITY);
    retractAwning(d);
    travel(d, U01);
    walkThrough(d, U01 + '.u03_wheel');
    travel(d, U03);
    walkThrough(d, U03 + '.mirror_a');
    d.choose('(Aim at Auxiliary Power Relay)');
    d.read();
    assert.equal(d.state.flags['selenostat.act2_aux_power_on'], true);
  },
  telemetry(d) {
    travel(d, U04);
    use(d, 'selenostat.telemetry_card', U04 + '.interlock_console');
    assert.equal(d.state.flags['selenostat.act2_telemetry_on'], true);
  },
  ballast(d) {
    travel(d, CITY);
    pullCapstan(d);
    travel(d, U04);
    use(d, N + 'meridian_brass_weight', U04 + '.trim_pan');
    assert.equal(d.state.flags['selenostat.act2_ballast_ready'], true);
  },
};

export function pullLever(d) {
  travel(d, U04);
  walkThrough(d, U04 + '.emergency_lever');
  assert.equal(d.state.cityPhase, 'changed');
}

// --- Act 3 ---

export const U05 = 'selenostat.u05';
export const U06 = 'selenostat.u06';
export const U07 = 'selenostat.u07';

/** Interact, then pick options in turn. Returns everything said. */
export function pick(d, target, ...options) {
  const lines = [walkThrough(d, target)];
  for (const option of options) {
    d.choose(option);
    lines.push(d.read().join(' '));
  }
  return lines.join(' ');
}

/** The three master locks, surface halves included, from wherever Cheryl happens to be. */
export const masterLocks = {
  optical(d) {
    travel(d, CITY);
    walkThrough(d, N + 'vera');
    pick(d, C + 'zenith_mirror', '34 DEG SW');
    walkThrough(d, C + 'mosaic_plinth');
    use(d, N + 'cracked_prism', N + 'aldo');
    walkThrough(d, C + 'lens_lift');
    use(d, N + 'repaired_prism', C + 'mosaic_plinth');
    pick(d, C + 'p2_chute', '(Climb belfry stairs)');
    walkThrough(d, 'calavero.belfry.azimuth_mirror');
    d.sight(3);
    d.read();
    walkThrough(d, 'calavero.belfry.stair_down');
    travel(d, U03);
    pick(d, U03 + '.mirror_b', 'Center');
    pick(d, U03 + '.mirror_c', 'Center');
    assert.equal(d.state.flags['selenostat.act3_optical_locked'], true);
  },
  acoustic(d) {
    travel(d, CITY);
    use(d, N + 'safety_exemption', N + 'bellini');
    walkThrough(d, C + 'dropped_spanner');
    for (const slug of ['whispering_cistern', 'rain_culvert']) walkThrough(d, C + slug);
    assert.equal(d.state.flags[N + 'chord_observed'], true);
    travel(d, U02);
    for (const [slug, notch] of [['low', 'III'], ['mid', 'I'], ['high', 'IV']]) pick(d, `${U02}.baffle_${slug}`, `Notch ${notch}`);
    assert.equal(d.state.flags['selenostat.act3_acoustic_locked'], true);
  },
  hydraulic(d, { pinFirst = false } = {}) {
    travel(d, CITY);
    walkThrough(d, C + 'sluice_pin');
    travel(d, U05);
    const parts = [N + 'oil_can', N + 'sluice_pin'];
    for (const item of pinFirst ? parts.reverse() : parts) use(d, item, U05 + '.intake_gear');
    walkThrough(d, U05 + '.intake_gear');
    assert.equal(d.state.flags['selenostat.sluice_gear_freed'], true);
    travel(d, U06);
    for (const letter of ['l', 'l', 'r']) walkThrough(d, `${U06}.valve_${letter}`);
    assert.equal(d.state.flags['selenostat.act3_hydraulic_locked'], true);
  },
};

/** The rings of the Vernier Console as the lever names them, and the stop each wants. */
export const RINGS = [
  ['Outer Ring (Optical)', '34 DEG SW'], ['Middle Ring (Acoustic)', 'III-I-IV'], ['Inner Ring (Hydraulic)', '40 BAR'],
];

/** Walk up to the Vernier Console and read as far as its rings. */
export function openConsole(d) {
  d.interact(U07 + '.vernier_console');
  while (!d.state.script?.stage) {
    assert.equal(d.state.mode, 'script', 'the console opens');
    if (d.state.script.wait?.type === 'say') d.confirm();
    else d.tick();
  }
}

/** Through the open iris, round the rings and down with the lever. Returns what is said after it. */
export function phaseLock(d) {
  travel(d, U07);
  walkThrough(d, U07 + '.vernier_console');
  assert.equal(d.state.flags['selenostat.vernier_aligned'], true);
  const text = walkThrough(d, U07 + '.phaselock_lever');
  assert.deepEqual([d.state.cityPhase, d.state.currentRoom, d.state.mode], ['saved', CITY, 'play']);
  return text;
}
