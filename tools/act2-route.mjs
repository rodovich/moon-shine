// Act 2 from the end of Act 1 to the sea-bed, as steps for any player that can press the
// game's own buttons: real Chrome in play-act2.mjs, the Node driver in act2-route.test.js.
const N = 'calavero.', C = 'calavero.city.', CITY = 'calavero.city';
const S = 'selenostat.', U01 = S + 'u01', U02 = S + 'u02', U03 = S + 'u03', U04 = S + 'u04';
const LONG = 90000; // The two big scenes outlast the usual limit on a script.

export async function playAct2({ look, use, door, choose, read, until, check, shot, state }) {
  // Under the bakery first: the mirror, the card and the weight, and the way out by P3.
  await door(C + 'p1_cellar', U01);
  await look(U01 + '.u03_wheel');
  await door(U01 + '.south_door', U03);
  await look(U03 + '.mirror_a');
  await choose('(Aim at Auxiliary Power Relay)');
  let s = await read();
  check(!s.flags[S + 'act2_aux_power_on'], 'Mirror A waits for daylight');
  await door(U03 + '.north_door', U01);
  await door(U01 + '.east_door', U02);
  await door(U02 + '.south_door', U04);
  await look(U04 + '.u03_hatch');
  s = await use(S + 'telemetry_card', U04 + '.interlock_console');
  check(s.flags[S + 'act2_telemetry_on'], 'TELEMETRY is green');
  s = await use(N + 'meridian_brass_weight', U04 + '.trim_pan');
  check(s.flags[S + 'trim_weight_placed'] && !s.flags[S + 'act2_ballast_ready'], 'the pan waits for the capstan');
  await look(U04 + '.emergency_lever');
  await shot('lever-blocked');
  await look(U04 + '.p3_deadbolt');
  await door(U04 + '.p3_door', CITY);

  // The archive. The gear tooth is proof enough for Aldo.
  if (!(await state()).flags[N + 'aldo_named']) await look(N + 'aldo');
  await look(C + 'clock_bench');
  await use(N + 'archive_key', C + 'archive_door');
  await look(C + 'archive_cabinet');
  await shot('dials');
  for (const digit of ['1', '8', '6']) await choose(digit);
  s = await read();
  check(s.inv.includes(N + 'sunlight_covenant') && s.inv.includes(N + 'safety_exemption'), 'archive cabinet open');

  // The harbor.
  await use(N + 'cork_pads', N + 'tavern_keeper');
  await use(N + 'bell_clapper', C + 'pier_bell');
  s = await look(C + 'pier_bell');
  check(s.flags[N + 'ferryman_awake'], 'the ferryman is awake');
  s = await look(C + 'harbor_capstan');
  check(s.flags[S + 'act2_ballast_ready'], 'BALLAST is green');
  await shot('capstan');

  // The plaza.
  await look(N + 'tile_polisher');
  await use(N + 'photo_map', N + 'tourist');
  await shot('awning-before');
  s = await use(N + 'sunlight_covenant', N + 'bellini', LONG);
  check(s.flags[N + 'awning_retracted'] && s.flags[S + 'act2_aux_power_on'], 'awning back, AUX POWER is green');
  await shot('awning-after');

  // The lever.
  await door(C + 'p1_cellar', U01);
  await door(U01 + '.south_door', U03);
  await door(U03 + '.east_door', U04);
  s = await look(U04 + '.emergency_lever', LONG);
  check(s.phase === 'changed' && s.flags[S + 'act2_complete'], 'the Great City Change');
  await shot('changed-u04');

  // Up by P3 to the Reveal, then down to the water. To where the water was.
  await door(U04 + '.p3_door', CITY);
  await until((q) => q.flags[N + 'changed_reveal_seen'], 'the Reveal starts');
  s = await read(LONG);
  check(s.mode === 'play' && s.camera === null, 'the Reveal returns control');
  check(['chord', 'belfry', 'plinth', 'seabed'].every((slug) => s.notes.includes(N + 'note.' + slug)), 'four leads for Act 3');
  await shot('changed-lane');
  await look(N + 'fisherman');
  await shot('sea-bed');
  await look(C + 'sluice_arch');
  await shot('sluice-arch');
  await look(C + 'cracked_steps');
  await look(N + 'bellini');
  await look(C + 'footbridge_barricade');
  await shot('barricade');
  await look(C + 'tower_shutter');
  await shot('belfry');
  await door(C + 'p4_door', U03);
  await door(U03 + '.p4_door', CITY);
  await shot('plinth');
  s = await state();
  check(s.mode === 'play' && s.phase === 'changed', 'P4 goes both ways, with no second Reveal');
}
