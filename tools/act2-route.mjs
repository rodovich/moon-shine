// Act 2 and the changed town in short segments, each from its own seed save. The steps suit
// any player that can press the game's own buttons: real Chrome in play-act2.mjs, a stand-in
// page in tests/play-act2.test.js, and the Node driver that makes the seeds.
const N = 'calavero.', C = 'calavero.city.', CITY = 'calavero.city';
const S = 'selenostat.', U01 = S + 'u01', U02 = S + 'u02', U03 = S + 'u03', U04 = S + 'u04';
const LONG = 45000; // The big scenes outlast the usual limit on a script.

/** Talk to or examine each thing in turn, and keep a picture of it. */
export async function visit({ look, choose, read, shot, check }, stops) {
  for (const [id, name] of stops) {
    let s = await look(id);
    if (s.choice?.includes('(Not now)')) {
      await choose('(Not now)');
      s = await read();
    }
    check(s.mode === 'play', name);
    await shot(name);
  }
}

// Each `seed` names an entry in act2-seeds.json.
export const SEGMENTS = {
  // --- Before the Change ---
  underground: {
    about: 'U03 mirror, U04 card and weight, and out by P3', seed: 'act1-done',
    async play({ look, use, door, until, choose, read, check, shot }) {
      await door(C + 'p1_cellar', U01);
      await look(U01 + '.u03_wheel');
      await door(U01 + '.south_door', U03);
      await look(U03 + '.mirror_a');
      await choose('(Aim at Auxiliary Power Relay)');
      let s = await read();
      check(!s.flags[S + 'act2_aux_power_on'] && s.mode === 'play', 'Mirror A aligns and closes cleanly while waiting for daylight');
      await door(U03 + '.north_door', U01);
      await door(U01 + '.east_door', U02);
      await door(U02 + '.south_door', U04);
      await until((q) => q.flags[S + 'u04_entered'], 'the arrival in U04 starts');
      await read();
      await look(U04 + '.u03_hatch');
      s = await use(S + 'telemetry_card', U04 + '.interlock_console');
      check(s.flags[S + 'act2_telemetry_on'], 'TELEMETRY is green');
      s = await use(N + 'meridian_brass_weight', U04 + '.trim_pan');
      check(s.flags[S + 'trim_weight_placed'] && !s.flags[S + 'act2_ballast_ready'], 'the pan waits for the capstan');
      await look(U04 + '.p3_deadbolt');
      await door(U04 + '.p3_door', CITY);
      await shot('lane');
    },
  },
  archive: {
    about: 'Aldo, the stools and the cork, the archive gate, its three dials and the two sheets', seed: 'underground-done',
    async play({ state, look, use, choose, read, check, shot }) {
      if (!(await state()).flags[N + 'aldo_named']) await use(N + 'meridian_envelope', N + 'aldo');
      await look(C + 'bar_stools');
      check((await look(C + 'clock_bench')).inv.includes(N + 'cork_pads'), 'the cork is worth taking once the stools are seen');
      await use(N + 'archive_key', C + 'archive_door');
      await look(C + 'archive_cabinet');
      await shot('dials');
      for (const digit of ['1', '8', '6']) await choose(digit);
      let s = await read(20000, (q) => (q.stage?.data.alignedTicks ?? null) !== null);
      check(s.stage?.id === 'two_sheets' && !s.inv.includes(N + 'sunlight_covenant'), 'the tracing lies true over the town plan');
      await shot('two-sheets');
      s = await read();
      check(s.inv.includes(N + 'sunlight_covenant') && s.inv.includes(N + 'safety_exemption'), 'and then the paperwork');
      await shot('cabinet');
    },
  },
  harbor: {
    about: 'Tavern, pier bell, ferryman and capstan', seed: 'archive-done',
    async play({ look, use, check, shot }) {
      await use(N + 'cork_pads', N + 'tavern_keeper');
      await use(N + 'bell_clapper', C + 'pier_bell');
      let s = await look(C + 'pier_bell');
      check(s.flags[N + 'ferryman_awake'], 'the ferryman is awake');
      s = await look(C + 'harbor_capstan');
      check(s.flags[S + 'act2_ballast_ready'], 'BALLAST is green');
      await shot('capstan');
    },
  },
  plaza: {
    about: 'Photo map, tourist, Bellini and the awning', seed: 'harbor-done',
    async play({ look, use, check, shot }) {
      await look(N + 'tile_polisher');
      await use(N + 'photo_map', N + 'tourist');
      await shot('awning-before');
      const s = await use(N + 'sunlight_covenant', N + 'bellini', LONG);
      check(s.flags[N + 'awning_retracted'] && s.flags[S + 'act2_aux_power_on'], 'awning back, AUX POWER is green');
      await shot('awning-after');
    },
  },

  // --- The Change ---
  change: {
    about: 'All three lamps green: pull the lever, climb out, see the Reveal', seed: 'before-lever',
    async play({ look, door, until, read, check, shot, state }) {
      let s = await state();
      check(s.phase === 'normal' && ['aux_power_on', 'telemetry_on', 'ballast_ready']
        .every((lamp) => s.flags[S + 'act2_' + lamp]), 'three green lamps, before the lever');
      await shot('before');
      s = await look(U04 + '.emergency_lever', LONG);
      check(s.phase === 'changed' && s.flags[S + 'act2_complete'], 'the Great City Change');
      await shot('u04-after');
      await door(U04 + '.p3_door', CITY);
      await until((q) => q.flags[N + 'changed_reveal_seen'], 'the Reveal starts');
      // Stop at the line over the drained bay for its picture.
      await read(LONG, (q) => q.say && q.camera?.y > 990 && q.camera.x < 900);
      await shot('reveal-bay');
      s = await read(LONG);
      check(s.mode === 'play' && s.camera === null && s.flags[N + 'changed_reveal_seen'], 'the Reveal returns control');
      check(['chord', 'belfry', 'plinth', 'seabed'].every((slug) => s.notes.includes(N + 'note.' + slug)),
        'four leads for Act 3');
      await shot('lane');
    },
  },

  // --- After the Change ---
  seabed: {
    about: "Down Clockmaker's Stairs to the Quay, the sea-bed and P6", seed: 'changed-lane',
    async play(player) {
      await visit(player, [
        [N + 'ferryman', 'ferryman'], [N + 'tavern_keeper', 'tavern-keeper'], [C + 'skiff_bella_fortuna', 'bella-fortuna'],
        [N + 'fisherman', 'fisherman'], [C + 'tackle_box', 'tackle-box'],
      ]);
      await player.door(C + 'p6_door', 'selenostat.u05');
      await player.shot('u05-from-p6');
      await player.door('selenostat.u05.p6_door', CITY);
    },
  },
  lane: {
    about: "Clockmaker's Lane, the conservatory and its sealed P5", seed: 'changed-lane',
    async play(player) {
      await visit(player, [
        [N + 'barber', 'barber'], [N + 'aldo', 'aldo'], [C + 'clock_wall', 'clock-wall'],
        [N + 'vera', 'vera'], [C + 'p5_grate', 'p5-sealed'],
      ]);
    },
  },
  plinth: {
    about: 'P4 down and up, the plinth, and the broken South Steps', seed: 'changed-plaza',
    async play(player) {
      const { door, state, check, shot } = player;
      await shot('from-p4');
      await visit(player, [
        [N + 'tile_polisher', 'tile-polisher'], [C + 'cracked_steps', 'cracked-steps'], [N + 'waiter', 'waiter'],
        [C + 'plaza_rail', 'sea-rail'], [C + 'mosaic_plinth', 'mosaic-plinth'],
      ]);
      await door(C + 'p4_door', U03);
      await shot('u03');
      await door(U03 + '.p4_door', CITY);
      const s = await state();
      check(s.mode === 'play' && s.phase === 'changed', 'P4 goes both ways, with no second Reveal');
    },
  },
  market: {
    about: 'Market residents, Bellini and the barricaded footbridge', seed: 'changed-market',
    async play(player) {
      await visit(player, [
        [N + 'tommaso', 'tommaso'], [N + 'postman', 'postman'], [C + 'whispering_cistern', 'cistern'],
        [N + 'olive_seller', 'olive-seller'], [N + 'bellini', 'bellini'], [C + 'footbridge_barricade', 'barricade'],
      ]);
    },
  },
  heights: {
    about: 'Upper Terraces, then home to the neighbor', seed: 'changed-market',
    async play(player) {
      const { door } = player;
      await visit(player, [
        [N + 'laundry_auntie', 'laundry-auntie'], [N + 'widow', 'widow'], [N + 'tourist', 'tourist'],
      ]);
      await door(C + 'terrace_door', 'terrace.r00');
      await visit(player, [
        ['terrace.r00.neighbor', 'neighbor'], ['terrace.r00.parapet_gull', 'gull'], ['terrace.r00.sea_parapet', 'terrace-bay'],
      ]);
    },
  },
  belfry: {
    about: 'Bell-Tower Alley, Nina and the open shutter', seed: 'changed-plaza',
    async play(player) {
      await visit(player, [
        [N + 'dog_walker', 'dog-walker'], [N + 'nina', 'nina'], [C + 'tower_shutter', 'belfry-shutter'],
      ]);
    },
  },
  shortcut: {
    about: 'P3 down to U04 and back up to the lane', seed: 'changed-lane',
    async play({ door, state, check, shot }) {
      await door(C + 'p3_door', U04);
      await shot('u04');
      await door(U04 + '.p3_door', CITY);
      const s = await state();
      check(s.mode === 'play' && s.phase === 'changed', 'P3 goes both ways, with no second Reveal');
      await shot('lane');
    },
  },
};
