// Act 3, the saved night and the finale in short segments, in the order a player could do them.
// Each starts from its own seed save. The steps suit any player that can press the game's own
// buttons: real Chrome in play-act3.mjs and play-full.mjs, a stand-in page in tests/play-act3.test.js,
// and the Node driver that makes the seeds.
import { visit } from './act2-route.mjs';

const N = 'calavero.', C = 'calavero.city.', CITY = 'calavero.city', B = 'calavero.belfry.';
const S = 'selenostat.', U01 = S + 'u01', U02 = S + 'u02', U03 = S + 'u03', U04 = S + 'u04';
const U05 = S + 'u05', U06 = S + 'u06', U07 = S + 'u07', HOME = 'terrace.r00';
const CLAIMED = 'terrace.epilogue_moonshine_claimed';
const LONG = 60000; // The climax and the finale outlast the usual limit on a script.

/** Open a choice at a target and pick from it, and from any choice that leads to. */
async function pick({ look, choose, read }, target, ...options) {
  await look(target);
  let s;
  for (const option of options) {
    await choose(option);
    s = await read(LONG);
  }
  return s;
}

/** Through a door. A scene on the far side only starts a moment later, so wait for its flag, then read it. */
async function pass({ door, until, read }, id, to, scene) {
  await door(id, to);
  if (scene) await until((s) => s.flags[scene], `the scene in ${to} starts`);
  await read();
  return until((s) => s.fade === 0, `${to} fades in`);
}

/** The credits are up and waiting for an answer. */
const atCredits = (s) => s.overlay === 'credits_roll' && s.choice?.includes('(Return to Title)');

/** Lift the cold-box lid and see the bottle, the toast and the credits through. */
async function payoff({ interact, read, sleep, check, shot }, name) {
  await interact(HOME + '.garden_coldbox');
  // Each picture is given a moment to open before it is taken.
  for (const [overlay, ms] of [['moonshine_payoff', 500], ['moonlit_toast', 500], ['credits_roll', 2500]]) {
    const s = await read(LONG, (now) => now.overlay === overlay);
    check(s.overlay === overlay, `${name}: ${overlay}`);
    await sleep(ms);
    await shot(`${name}-${overlay}`);
  }
  const s = await read(LONG);
  check(atCredits(s), `${name}: the credits offer the title or the terrace`);
  return s;
}

async function stay({ choose, until, check }) {
  await choose('(Stay on the Terrace)');
  const s = await until((q) => q.mode === 'play', 'stay on the terrace');
  check(s.overlay === null && s.camera === null, 'the terrace is hers again');
}

/**
 * `seed` names an entry in act3-seeds.json, made where the segment before it ends and `approach`,
 * if there is one, has been walked. The unbroken game walks the same approaches.
 */
export const SEGMENTS = {
  // --- PZL-301, the optical lock ---
  'optical-dome': {
    about: "Beam C: Vera's sextant and the conservatory zenith mirror", seed: 'optical-dome',
    async play(player) {
      const { look, choose, read, check, shot } = player;
      let s = await look(N + 'vera');
      check(s.inv.includes(N + 'botanical_sextant'), 'Vera lends the sextant');
      s = await pick(player, C + 'zenith_mirror', '28 DEG SW');
      check(!s.flags[N + 'beam_c_locked'], '28 DEG SW misses the well');
      await shot('dome-choice');
      await choose('34 DEG SW');
      s = await read();
      check(s.flags[N + 'beam_c_locked'] && !s.inv.includes(N + 'botanical_sextant'), 'beam C locked and the sextant is stowed');
      await shot('dome-locked');
    },
  },
  'optical-prism': {
    about: 'Beam A: the cracked prism, to Aldo and back by the Meridian Lens Lift', seed: 'optical-prism',
    async approach(player) {
      await pass(player, C + 'p3_door', U04);
      await pass(player, U04 + '.west_door', U03);
      await pass(player, U03 + '.p4_door', CITY);
    },
    async play(player) {
      const { look, use, check, shot } = player;
      let s = await look(C + 'mosaic_plinth');
      check(s.inv.includes(N + 'cracked_prism'), 'the cracked prism comes out');
      await shot('plinth-empty');
      await pass(player, C + 'p4_door', U03);
      await pass(player, U03 + '.east_door', U04);
      await pass(player, U04 + '.p3_door', CITY);
      s = await use(N + 'cracked_prism', N + 'aldo');
      check(s.inv.includes(N + 'repaired_prism') && !s.inv.includes(N + 'cracked_prism'), 'Aldo mends the prism');
      await shot('aldo');
      s = await look(C + 'lens_lift');
      check(s.flags[N + 'lens_lift_ridden'] && s.mode === 'play', 'the Lens Lift returns Cheryl to the plaza');
      s = await use(N + 'repaired_prism', C + 'mosaic_plinth');
      check(s.flags[N + 'beam_a_locked'] && !s.inv.includes(N + 'repaired_prism'), 'beam A locked');
      await shot('plinth-locked');
    },
  },
  'optical-belfry': {
    about: 'Beam B: up the belfry, Nina on the tube, detent 3', seed: 'optical-belfry',
    async play(player) {
      const { until, look, choose, sight, read, check, shot } = player;
      await look(C + 'p2_chute');
      await choose('(Climb belfry stairs)');
      await until((q) => q.room === 'calavero.belfry' && q.mode === 'play', 'climb to the belfry');
      await visit(player, [[B + 'belfry_oculus', 'oculus'], [B + 'speaking_tube', 'speaking-tube']]);
      await look(B + 'azimuth_mirror');
      await sight(2);
      let s = await read();
      check(!s.flags[N + 'beam_b_locked'] && s.stage?.id === 'beacons_eye', 'detent 2 is one click short');
      await shot('detent-2');
      await sight(3);
      s = await read();
      check(s.flags[N + 'beam_b_locked'], 'beam B locked');
      await shot('detent-3');
      await pass(player, B + 'stair_down', CITY);
      s = await read();
      check(s.mode === 'play', 'back down at the foot of the tower');
    },
  },

  // --- PZL-302, the acoustic lock ---
  acoustic: {
    about: "Both sets of clues to the chord, Bellini's spanner and the three baffles of U02", seed: 'acoustic',
    async play(player) {
      const { look, use, check, shot } = player;
      let s = await look(C + 'rain_culvert');
      check(s.flags[N + 'culvert_heard'] && !s.flags[N + 'chord_observed'] && s.notes.includes(N + 'note.chord_sketch'),
        'the culvert gives LOW and the step up to HIGH, and both are written down');
      await shot('culvert-chord');
      s = await use(N + 'safety_exemption', N + 'bellini', LONG);
      check(s.flags[N + 'bellini_outsmarted'] && s.inv.includes(N + 'safety_exemption'), 'Bellini takes up lampposts');
      await shot('bellini');
      s = await look(C + 'dropped_spanner');
      check(s.inv.includes(N + 'tuning_spanner'), 'the spanner is picked up');
      s = await look(C + 'whispering_cistern');
      check(s.flags[N + 'cistern_heard'] && s.flags[N + 'chord_observed'], 'the cistern has the sum: together they leave only III - I - IV');
      await shot('cistern-chord');
      await pass(player, C + 'p1_cellar', U01);
      await pass(player, U01 + '.east_door', U02);
      await shot('baffles-before');
      await pick(player, U02 + '.baffle_low', 'Notch III');
      await pick(player, U02 + '.baffle_mid', 'Notch I');
      s = await pick(player, U02 + '.baffle_high', 'Notch IV');
      check(s.flags[S + 'act3_acoustic_locked'] && !s.inv.includes(N + 'tuning_spanner'), 'ACOUSTIC is green and the spanner is stowed');
      await shot('baffles-locked');
    },
  },
  'optical-mirrors': {
    about: 'U03: mirror B East and mirror C West, onto their receivers, and the optical lock', seed: 'optical-mirrors',
    async approach(player) {
      await pass(player, U02 + '.south_door', U04);
      await pass(player, U04 + '.west_door', U03);
    },
    async play(player) {
      const { look, check, shot } = player;
      await look(U03 + '.phase_comparator');
      await shot('comparator-amber');
      let s = await pick(player, U03 + '.mirror_b', 'East');
      check(!s.flags[S + 'act3_optical_locked'], 'one mirror is not enough');
      s = await pick(player, U03 + '.mirror_c', 'West');
      check(s.flags[S + 'act3_optical_locked'], 'OPTICAL is green');
      await look(U03 + '.phase_comparator');
      await shot('comparator-green');
    },
  },

  // --- PZL-303, the hydraulic lock ---
  hydraulic: {
    about: 'The sluice pin, the U05 turbine and the pillars of U06', seed: 'hydraulic',
    async approach(player) {
      await pass(player, U03 + '.east_door', U04);
      await pass(player, U04 + '.u05_door', U05);
      await pass(player, U05 + '.p6_door', CITY);
    },
    async play(player) {
      const { look, use, check, shot } = player;
      await visit(player, [[N + 'fisherman', 'fisherman']]);
      let s = await look(C + 'sluice_pin');
      check(s.inv.includes(N + 'sluice_pin'), 'the sluice pin is picked up');
      await pass(player, C + 'p6_door', U05);
      await use(N + 'oil_can', U05 + '.intake_gear');
      s = await use(N + 'sluice_pin', U05 + '.intake_gear');
      check(!s.inv.includes(N + 'sluice_pin') && !s.flags[S + 'sluice_gear_freed'], 'pinned and oiled');
      await shot('gear-ready');
      s = await look(U05 + '.intake_gear');
      check(s.flags[S + 'sluice_gear_freed'], 'the turbine is free');
      await shot('turbine');
      await pass(player, U05 + '.east_door', U06, S + 'u06_entered');
      await look(U06 + '.arch_gauge_board');
      await shot('pillars-70-10-40');
      await look(U06 + '.valve_m');
      await shot('limit-alarm');
      for (const valve of ['l', 'l']) await look(`${U06}.valve_${valve}`);
      s = await look(U06 + '.valve_r');
      check(s.flags[S + 'act3_hydraulic_locked'], 'HYDRAULIC is green at 40/40/40');
      await shot('pillars-40-40-40');
    },
  },

  // --- PZL-304 ---
  climax: {
    about: 'Through the iris to the Core, the live vernier rings and the lever', seed: 'climax',
    async approach(player) {
      await pass(player, U06 + '.west_door', U05);
      await pass(player, U05 + '.north_door', U04);
      await pass(player, U04 + '.west_door', U03);
    },
    async play(player) {
      const { state, look, interact, read, until, sleep, check, shot } = player;
      check((await state()).flags[S + 'core_iris_open'], 'three green locks have opened the iris');
      await shot('iris');
      await pass(player, U03 + '.south_door', U07, S + 'u07_entered');
      await visit(player, [[U07 + '.lunar_ephemeris', 'lunar-readout']]);
      let s = await look(U07 + '.phaselock_lever');
      check(s.phase === 'changed', 'the lever waits for the rings');
      await interact(U07 + '.vernier_console');
      s = await read(LONG, (q) => q.stage?.id === 'live_core');
      check(s.stage?.data.locked.every((locked) => !locked), 'the console opens with every ring off its line');
      await shot('vernier-hunting');
      s = await read(LONG, (q) => q.stage && q.stage.data.surge !== null);
      check(s.stage?.data.locked.filter(Boolean).length >= 2, 'the second ring to lock brings the gates');
      await shot('vernier-surge');
      s = await read(LONG, (q) => q.stage && q.stage.data.calm !== null);
      check(s.stage?.data.locked.every(Boolean), 'the third calms the pendulum');
      await shot('vernier-calm');
      s = await read(LONG);
      check(s.flags[S + 'vernier_aligned'] && s.mode === 'play', 'all three rings are in step and the console closes');
      await shot('vernier');
      await interact(U07 + '.phaselock_lever');
      s = await read(LONG, (q) => q.overlay === 'phaselock_orbit');
      check(s.overlay === 'phaselock_orbit', 'the pendulum finds its orbit');
      await sleep(2000);
      await shot('phaselock-orbit');
      await read(LONG, (q) => q.room === CITY && q.say);
      await sleep(2500);
      await shot('bay-returns');
      s = await read(LONG);
      check(s.phase === 'saved' && s.room === CITY && s.flags[S + 'act3_complete'], 'Calavero is saved');
      s = await until((q) => q.mode === 'play' && q.camera === null, 'the stroll begins');
      await shot('saved-night');
    },
  },

  // --- The saved night ---
  epilogue: {
    about: 'Market Square, then Mosaic Plaza, on the saved night', seed: 'epilogue',
    async play(player) {
      await visit(player, [
        [N + 'bellini', 'bellini'], [N + 'tourist', 'tourist'], [C + 'whispering_cistern', 'cistern'],
        [N + 'postman', 'postman'], [N + 'tommaso', 'tommaso'], [N + 'olive_seller', 'olive-seller'],
        [N + 'waiter', 'waiter'], [C + 'plaza_rail', 'sea-rail'], [N + 'tile_polisher', 'tile-polisher'],
      ]);
    },
  },
  'epilogue-harbor': {
    about: 'The refilled harbor, by the South Steps', seed: 'epilogue-harbor',
    async play(player) {
      await visit(player, [
        [N + 'ferryman', 'ferryman'], [C + 'harbor_capstan', 'capstan'], [N + 'fisherman', 'fisherman'],
        [C + 'seawall_steps', 'seawall-steps'], [N + 'tavern_keeper', 'tavern-keeper'],
      ]);
    },
  },
  'epilogue-lane': {
    about: "Clockmaker's Lane, the bolted P3 and P5, and the lemons", seed: 'epilogue-lane',
    async play(player) {
      await visit(player, [
        [N + 'barber', 'barber'], [C + 'p3_door', 'p3-bolted'], [N + 'aldo', 'aldo'],
        [N + 'vera', 'vera'], [C + 'p5_grate', 'p5-shut'],
      ]);
      player.check((await player.state()).room === CITY, 'nothing leads down tonight');
    },
  },
  'epilogue-heights': {
    about: 'Upper Terraces, Bell-Tower Alley and the quiet chute', seed: 'epilogue-heights',
    async play(player) {
      await visit(player, [
        [N + 'laundry_auntie', 'laundry-auntie'], [C + 'rain_culvert', 'culvert'], [N + 'widow', 'widow'],
        [N + 'dog_walker', 'dog-walker'], [N + 'nina', 'nina'], [C + 'p2_chute', 'p2-shut'],
      ]);
    },
  },
  finale: {
    about: 'Home, the bottle, the toast, the credits, and stay', seed: 'finale',
    async play(player) {
      const { door, until, check, shot } = player;
      await door(C + 'terrace_door', HOME);
      await until((q) => q.fade === 0, 'the terrace fades in');
      await shot('home');
      // Walking through the gate leaves Cheryl free to greet the terrace before opening the cold-box.
      await visit(player, [[HOME + '.neighbor', 'neighbor-before']]);
      const s = await payoff(player, 'first');
      check(s.flags[CLAIMED], 'the bottle is home');
      await stay(player);
      await visit(player, [
        [HOME + '.neighbor', 'neighbor'], [HOME + '.parapet_gull', 'gull'], [HOME + '.sea_parapet', 'parapet'],
        [HOME + '.porch_table_note', 'margo-note'],
      ]);
    },
  },
  'finale-replay': {
    about: 'The finale again, the title, Continue, and a clean new game', seed: 'finale-replay',
    async play(player) {
      const { state, read, choose, until, enter, check, shot } = player;
      await payoff(player, 'replay');
      await choose('(Return to Title)');
      let s = await until((q) => q.mode === 'title', 'return to the title');
      check(s.overlay === null && s.camera === null, 'the title is clear of the credits');
      await shot('title');

      // Continue comes back to the credits, and Stay leads out of them.
      await enter('continue');
      s = await read(LONG);
      check(atCredits(s) && s.phase === 'saved' && s.room === HOME, 'Continue returns to the finished game');
      await stay(player);
      await payoff(player, 'last');
      await choose('(Return to Title)');
      await until((q) => q.mode === 'title', 'return to the title again');

      await enter('start');
      await read();
      s = await state();
      check(s.phase === 'normal' && s.room === HOME && s.inv.length === 0 && Object.keys(s.flags).join() === 'terrace.arrival_seen',
        'a new game starts clean');
      await shot('new-game');
    },
  },
};
