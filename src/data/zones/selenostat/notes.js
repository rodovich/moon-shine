// A lead never runs ahead of Cheryl: each `text` says only what she knows whenever the note can be
// added, and a state names a room, an object or an answer once she has come across it.
const flag = (id) => ({ flag: id });
const not = (condition) => ({ not: condition });
const all = (...conditions) => ({ all: conditions });
const any = (...conditions) => ({ any: conditions });

const WHEEL_OPEN = flag('selenostat.u03_door_open');
// Only U04 has an arrival flag that these can ask for. The others are known by what is done in them.
const KNOWS_U01 = any({ room: 'selenostat.u01' }, flag('selenostat.bottle_seen'), flag('calavero.u01_mezzanine_ladder_down'),
  flag('selenostat.gear_tooth_taken'), flag('selenostat.telemetry_card_taken'), WHEEL_OPEN);
const KNOWS_U02 = any({ room: 'selenostat.u02' }, flag('calavero.u02_bulkhead_open'));
const KNOWS_U03 = any({ room: 'selenostat.u03' }, WHEEL_OPEN, flag('selenostat.u04_u03_hatch_open'));
const KNOWS_GEAR = any(flag('calavero.intake_gear_seen'), flag('selenostat.sluice_gear_oiled'), flag('selenostat.sluice_pin_fitted'));

// --- The three master locks of the lockdown ---

const LOCKS = [
  ['Optical', 'selenostat.act3_optical_locked', 'align 3 lunar beams in U03 Optical Prism Vault'],
  ['Acoustic', 'selenostat.act3_acoustic_locked', 'tune 3 baffles in U02 Acoustic Dampener Gallery'],
  ['Hydraulic', 'selenostat.act3_hydraulic_locked', 'equalize the pillars in U06 Limestone Arch Vault'],
];
const list = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/** One state for every set of green locks, the fullest first, since the first that holds is shown. */
const lockdownStates = Array.from({ length: 2 ** LOCKS.length - 1 }, (_, i) => LOCKS.filter((_, bit) => (i + 1) & (1 << bit)))
  .sort((a, b) => b.length - a.length)
  .map((green) => {
    const red = LOCKS.filter((lock) => !green.includes(lock));
    return {
      when: all(...green.map(([, id]) => flag(id))),
      text: red.length === 0
        ? `Dry-Dock Calibration Lockdown: ${list(green.map(([name]) => name))} are all green.`
        : `Dry-Dock Calibration Lockdown. Green: ${list(green.map(([name]) => name))}. Still red: ${list(red.map(([, , job]) => job))}.`,
    };
  });

export const notes = {
  // Ticked off by the climax, when the walk home takes over.
  'selenostat.note.bottle': {
    text: "Margo's bottle is behind Hatch #0. The way to it is the machine itself.",
    states: [
      {
        when: flag('selenostat.act3_complete'),
        text: "Margo's bottle was behind Hatch #0, and the way to it was the machine itself.",
      },
    ],
  },
  'selenostat.note.critical': {
    text: 'The status board says STRUCTURAL RESONANCE CRITICAL and points to a gallery in U04 Counterweight Shaft.',
  },
  // Added by calavero.act1.check, from wherever the last of the three ways down was opened.
  'selenostat.note.deeper': {
    text: 'Three ways under one small town, and I doubt any of them stops at the first floor. I should see how far down they go.',
    states: [
      {
        when: flag('selenostat.u04_entered'),
        text: 'The way deeper led to U04 Counterweight Shaft and its control gallery.',
      },
      {
        when: all(KNOWS_U01, KNOWS_U02, WHEEL_OPEN),
        text: 'The wheel door in U01 Pneumatic Relay Hall is open and leads on down. So does the bulkhead past the tuning forks in U02 Acoustic Dampener Gallery.',
      },
      {
        when: all(KNOWS_U01, KNOWS_U02),
        text: 'Two ways deeper: the wheel door in U01 Pneumatic Relay Hall, and the bulkhead past the tuning forks in U02 Acoustic Dampener Gallery.',
      },
      {
        when: KNOWS_U02,
        text: 'The bulkhead past the tuning forks in U02 Acoustic Dampener Gallery goes deeper.',
      },
      {
        when: all(KNOWS_U01, WHEEL_OPEN),
        text: 'The wheel door in U01 Pneumatic Relay Hall is open and leads on down. The brass chute in Bell-Tower Alley must come out somewhere, too.',
      },
      {
        when: KNOWS_U01,
        text: 'The wheel door in U01 Pneumatic Relay Hall goes deeper. The brass chute in Bell-Tower Alley must come out somewhere, too.',
      },
    ],
  },
  // Act 2 interlock leads.
  'selenostat.note.aux_power': {
    text: 'AUX POWER is red in U04 Counterweight Shaft. Optical Shaft A, in U03 Optical Prism Vault, wants daylight from Mosaic Sun-Dial Plaza.',
    states: [
      {
        when: flag('selenostat.act2_aux_power_on'),
        text: 'AUX POWER is green: daylight from Mosaic Sun-Dial Plaza comes down Shaft A into U03 Optical Prism Vault and reaches the relay.',
      },
      {
        when: all(flag('calavero.awning_retracted'), KNOWS_U03),
        text: 'The awning is off Shaft A in Mosaic Sun-Dial Plaza. Aim Gimbal Mirror A at the Auxiliary Power Relay in U03 Optical Prism Vault.',
      },
      {
        when: flag('calavero.awning_retracted'),
        text: 'The awning is off, and the sun goes straight down through the quartz in Mosaic Sun-Dial Plaza. There ought to be a mirror at the bottom to catch it.',
      },
      {
        when: { control: 'selenostat.mirror_a', equals: 'aux' },
        text: 'Gimbal Mirror A in U03 Optical Prism Vault is aimed at its relay. The cafe awning in Mosaic Sun-Dial Plaza is still in the way of the daylight.',
      },
      {
        when: KNOWS_U03,
        text: 'Shaft A in U03 Optical Prism Vault is dark beneath Mosaic Sun-Dial Plaza. Retract the cafe awning up there and aim Gimbal Mirror A at the Auxiliary Power Relay.',
      },
    ],
  },
  'selenostat.note.telemetry': {
    text: 'The console in U04 Counterweight Shaft has an empty slot marked TELEMETRY CARD. I have not come across a card yet.',
    states: [
      {
        when: flag('selenostat.act2_telemetry_on'),
        text: "TELEMETRY is green: Dr. Vane's card is in the Control Gallery console in U04 Counterweight Shaft.",
      },
      {
        when: { item: 'selenostat.telemetry_card' },
        text: "I have Dr. Vane's telemetry card. Slot it into the Control Gallery console in U04 Counterweight Shaft.",
      },
      {
        when: flag('calavero.u01_mezzanine_ladder_down'),
        text: 'The console in U04 Counterweight Shaft wants a telemetry card. I left a brass one on the U01 Pneumatic Relay Hall mezzanine.',
      },
      {
        when: KNOWS_U01,
        text: 'The console in U04 Counterweight Shaft wants a telemetry card. I have not been up on the raised deck in U01 Pneumatic Relay Hall yet.',
      },
    ],
  },
  // The pier capstan can add this before Cheryl knows there is anything under the pier.
  'selenostat.note.ballast': {
    text: 'Ballast in U04 Counterweight Shaft needs the 1 kg Meridian weight on its trim pan and the capstan clutch on the Harbor Quay tide-pier disengaged.',
    states: [
      {
        when: flag('selenostat.act2_ballast_ready'),
        text: 'BALLAST is green in U04 Counterweight Shaft: the weight is on its pan and the pier clutch is free.',
      },
      {
        when: flag('selenostat.trim_weight_placed'),
        text: 'The weight is on its trim pan in U04 Counterweight Shaft. The capstan clutch on the Harbor Quay tide-pier still wants disengaging.',
      },
      {
        when: all(flag('calavero.harbor_capstan_pulled'), not(flag('selenostat.u04_entered'))),
        text: 'The pier capstan let go of something heavy, somewhere underneath me. I would like to know what.',
      },
      {
        when: flag('calavero.harbor_capstan_pulled'),
        text: 'The Harbor Quay capstan clutch is disengaged. The trim pan in U04 Counterweight Shaft still wants the 1 kg Meridian weight.',
      },
    ],
  },
  // The printer in U04 gives her this list, room codes and all.
  'selenostat.note.dry_dock': {
    text: 'Dry-Dock Calibration Lockdown. Before King Tide: align 3 lunar beams in U03 Optical Prism Vault, tune 3 baffles in U02 Acoustic Dampener Gallery, and equalize the pillars in U06 Limestone Arch Vault.',
    states: lockdownStates,
  },
  // Act 3. The sea-bed pin in calavero adds the first of these too, perhaps before she has seen the gear.
  'selenostat.note.sluice': {
    text: 'The turbine in U05 Tidal Intake Siphon is salt-seized, and its crank has lost a bronze pin. It wants good oil. The Tidal Logbook in there may say where pins go.',
    states: [
      {
        when: flag('selenostat.act3_hydraulic_locked'),
        text: 'The turbine in U05 Tidal Intake Siphon turns, and the pillars in U06 Limestone Arch Vault stand at 40 BAR each.',
      },
      {
        when: flag('selenostat.sluice_gear_freed'),
        text: 'The turbine in U05 Tidal Intake Siphon is free, and U06 Limestone Arch Vault is open. The three pillars in there want 40 BAR each.',
      },
      {
        when: all(flag('selenostat.sluice_gear_oiled'), flag('selenostat.sluice_pin_fitted')),
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled and pinned, ready to turn.',
      },
      {
        when: flag('selenostat.sluice_pin_fitted'),
        text: 'The Intake Gear in U05 Tidal Intake Siphon has its bronze pin. It is still salt-seized, and wants good oil.',
      },
      {
        when: all(flag('selenostat.sluice_gear_oiled'), { item: 'calavero.sluice_pin' }),
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled, and I have the bronze pin that fits it.',
      },
      {
        when: all(flag('selenostat.sluice_gear_oiled'), flag('calavero.pin_mentioned')),
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled. It still wants its bronze pin, from the Exposed Sea-Bed below Harbor Quay.',
      },
      {
        when: flag('selenostat.sluice_gear_oiled'),
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled. It still wants its bronze pin. The Tidal Logbook in there may say where pins go.',
      },
      {
        when: all({ item: 'calavero.sluice_pin' }, KNOWS_GEAR),
        text: 'I have the bronze pin for the Intake Gear in U05 Tidal Intake Siphon. The gear is salt-seized, and wants good oil as well.',
      },
      {
        when: { item: 'calavero.sluice_pin' },
        text: 'I have a bronze crank pin with TIDAL INTAKE stamped on it. The bronze arch in the seawall, on the Exposed Sea-Bed, looks the likeliest place for one.',
      },
      {
        when: flag('calavero.pin_mentioned'),
        text: 'The turbine in U05 Tidal Intake Siphon is salt-seized and missing its bronze pin. Oil it, and fit the pin from the Exposed Sea-Bed below Harbor Quay.',
      },
    ],
  },
  'selenostat.note.core': {
    text: "All three master locks are green, and U03 Optical Prism Vault's bronze Iris Door has opened. The way on is U07 Selenostat Core.",
    states: [
      {
        when: flag('selenostat.vernier_aligned'),
        text: 'The three rings in U07 Selenostat Core are in step, and the pendulum runs true. The Phase-Lock Lever should move now.',
      },
      {
        when: flag('selenostat.u07_entered'),
        text: 'In U07 Selenostat Core the Lunar Readout is cracked. Set the three rings of the Vernier Console to the Moon, the chord and the pressure I set for the three locks, or turn each until it settles. Then pull the Phase-Lock Lever.',
      },
    ],
  },
};
