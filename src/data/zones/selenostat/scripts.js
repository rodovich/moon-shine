const VANE = 'selenostat.vane';

export const scripts = {
  // --- Arrivals. The room banner has the first 40 ticks to itself. ---
  'selenostat.first_descent': [
    { set: 'calavero.first_descent_seen' },
    { wait: 40 },
    { if: { room: 'selenostat.u02' }, then: [
      { say: 'Of course. Every charming coastal village keeps a secret Victorian battleship under the bell tower. And it is ticking.' },
    ], else: [
      { say: 'Of course. Every charming coastal village comes with a secret Victorian battleship buried under the bakery.' },
    ] },
    { run: 'calavero.act1.check' },
  ],
  // A condition cannot tell the mezzanine from the floor below it, so that trigger has its own script.
  'selenostat.first_descent.mezzanine': [
    { set: 'calavero.first_descent_seen' },
    { wait: 40 },
    { say: 'Of course. Every charming coastal village keeps a secret Victorian battleship under the lemons.' },
    { run: 'calavero.act1.check' },
  ],
  'selenostat.bottle.reveal': [
    { set: 'selenostat.bottle_seen' },
    { noteDone: 'terrace.note.under_calavero' },
    { note: 'selenostat.note.bottle' },
    { camera: [184, 48], ticks: 40 },
    { wait: 60 },
    { say: "There it is. Aunt Margo's 1974 Moonshine, sitting upright behind half an inch of pressurized plate glass like the crown jewels." },
    { say: 'Wait right there. I am not letting a hundred-year-old plumbing system drink my cordial.' },
    { camera: null, ticks: 30 },
  ],

  // --- Releases. These are the ways out of the one-way drops, so they must never gain a condition. ---
  'selenostat.crash_bar.push': [
    { set: 'calavero.p1_bakery_open' },
    { sfx: 'lever_latch' },
    { wait: 10 },
    { sfx: 'padlock_open' },
    { wait: 14 },
    { sfx: 'puzzle_solve' },
    { say: 'One shove on the bar and both locks let go, the grate and the door above. Whoever built this believed in getting out.' },
  ],
  'selenostat.mezz_ladder.kick': [
    { set: 'calavero.u01_mezzanine_ladder_down' },
    { sfx: 'ladder_drop' },
    { shake: 0.2, ticks: 12 },
    { sfx: 'puzzle_solve' },
    { say: 'One kick and it unfolds all the way to the floor. My knees would like that noted.' },
  ],
  'selenostat.bulkhead.release': [
    { if: { flag: 'calavero.u02_bulkhead_open' }, then: [
      { say: 'The bulkhead is open and staying that way.' },
      { end: true },
    ] },
    { set: 'calavero.u02_bulkhead_open' },
    { sfx: 'bulkhead_open' },
    { wait: 24 },
    { sfx: 'puzzle_solve' },
    { say: 'The lever drops. The bulkhead slides back, and farther off a second door answers it.' },
  ],

  // --- U01, Pneumatic Relay Hall ---
  'selenostat.hatch_zero.look': [
    { if: { flag: 'selenostat.bottle_seen' }, then: [
      { say: "Still there. Still upright. At least the condensation suggests it's chilling nicely." },
    ], else: [
      { run: 'selenostat.bottle.reveal' },
    ] },
  ],
  'selenostat.gear_tooth.take': [
    { set: 'selenostat.gear_tooth_taken' },
    { give: 'selenostat.gear_tooth' },
    { sfx: 'pickup' },
    { say: 'Stamped MERIDIAN, like everything else down here. Somebody liked a matching set.' },
  ],
  'selenostat.telemetry_card.take': [
    { set: 'selenostat.telemetry_card_taken' },
    { give: 'selenostat.telemetry_card' },
    { sfx: 'pickup' },
    { say: 'A brass card, clean as the day it was cut. Dr. Vane labelled her things. I like her already.' },
  ],
  'selenostat.status_board.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'DRY-DOCK CALIBRATION LOCKDOWN ACTIVE. Optical, Acoustic, and Hydraulic alignments required before King Tide.' },
      { end: true },
    ] },
    { note: 'selenostat.note.critical' },
    { say: 'STRUCTURAL RESONANCE CRITICAL.' },
    { say: 'Three interlock lamps: AUX POWER, TELEMETRY, BALLAST. An arrow points to CONTROL GALLERY U04.' },
  ],
  'selenostat.vane_log_1.read': [
    { by: VANE, say: '14 March 1866. The Council laughed. Pure moonshine, said the Mayor, and moved on to olives.' },
    { by: VANE, say: 'Very well. We shall build it quietly, and they may go on arguing on top of it. H. Vane.' },
  ],
  'selenostat.tube_bank.look': [
    { say: "Pneumatic tubes, numbered 0 to 40. Number 0 goes to Margo's patio. She had the cheap seats." },
  ],
  'selenostat.maintenance_desk.look': [
    { say: 'A desk, a lamp, a mug ring. Someone finished a shift here and meant to come back.' },
  ],
  'selenostat.relay_lectern.look': [{ say: 'A reading stand for people who read brass.' }],
  'selenostat.ladder_foot.look': [
    { say: 'A folding ladder, folded. The catch is up on the deck, next to something that glints.' },
  ],
  'selenostat.east_door.look': [{ say: 'Dogged shut from the far side. No handle here at all.' }],

  // --- U02, Acoustic Dampener Gallery ---
  'selenostat.alcove_bulkhead.look': [
    { say: 'Solid bronze. The sign says RELEASE LEVER, with an arrow. I do like a sign.' },
  ],
  'selenostat.west_door.look': [{ run: 'selenostat.alcove_bulkhead.look' }],
  'selenostat.chute_mouth.look': [
    { say: 'Greased from top to bottom. That was a one-way conversation.' },
  ],
  'selenostat.baffle.look': [
    { say: 'Twelve-foot tuning forks bolted to bedrock. Whoever designed this place treated an entire seaside town like an out-of-tune cello.' },
  ],
  'selenostat.horn_cluster.look': [
    { say: 'Bronze horns running up into the rock. One is marked CULVERT, one CISTERN. So that is who has been humming.' },
  ],
  'selenostat.vane_log_2.read': [
    { by: VANE, say: 'The forks take the shake out of the stone before the stone can notice. Each to its own notch.' },
    { by: VANE, say: 'Should they ever fall out of step, you will hear it in the street. No one will mention it. H. Vane.' },
  ],

  // --- M3 Door & Hatch Releases (U01<->U03, U04<->U03, U04 P3 deadbolt) ---
  'selenostat.u01.u03_wheel.turn': [
    { if: { flag: 'selenostat.u03_door_open' }, then: [
      { say: 'The pressure wheel stands open to the Optical Prism Vault.' },
      { end: true },
    ] },
    { set: 'selenostat.u03_door_open' },
    { sfx: 'bulkhead_open' },
    { wait: 18 },
    { sfx: 'puzzle_solve' },
    { say: 'Two full turns of the brass wheel and the seal breaks with a dry hiss. Cold air and faint light drift up from the Optical Prism Vault.' },
  ],
  'selenostat.u04.u03_hatch.open': [
    { if: { flag: 'selenostat.u04_u03_hatch_open' }, then: [
      { say: 'The cross-gallery hatch to U03 is already unlatched.' },
      { end: true },
    ] },
    { set: 'selenostat.u04_u03_hatch_open' },
    { sfx: 'bulkhead_open' },
    { wait: 16 },
    { sfx: 'puzzle_solve' },
    { say: 'The bronze latch clears with a solid clunk. That links the Control Shaft straight through to the Optical Prism Vault.' },
  ],
  'selenostat.u04.p3_deadbolt.unbolt': [
    { if: { flag: 'selenostat.p3_pipefitter_open' }, then: [
      { say: "The deadbolt is drawn back. The passage leads up toward Clockmaker's Lane." },
      { end: true },
    ] },
    { set: 'selenostat.p3_pipefitter_open' },
    { sfx: 'lever_latch' },
    { wait: 12 },
    { sfx: 'puzzle_solve' },
    { say: "A heavy brass deadbolt, oiled well enough to slide on one tug. The stairs beyond smell of damp limestone and Clockmaker's Lane." },
  ],
  'selenostat.u04.p3_stair_door.look': [
    { if: { flag: 'selenostat.p3_pipefitter_open' }, then: [
      { say: "The deadbolt is drawn and the pipefitter's stairs rise toward Clockmaker's Lane. Loose masonry blocks the street grating for now." },
    ], else: [
      { say: "A riveted maintenance door marked CLOCKMAKER'S LANE (P3). Bolted from inside here; the deadbolt is right beside the frame." },
    ] },
  ],

  // --- Shared Cross-Zone Interlock Checks (recomputed when either input changes) ---
  'selenostat.act2.check_aux_power': [
    { if: { all: [
      { flag: 'calavero.awning_retracted' },
      { control: 'selenostat.mirror_a', equals: 'aux' },
      { not: { flag: 'selenostat.act2_aux_power_on' } },
    ] }, then: [
      { set: 'selenostat.act2_aux_power_on' },
      { noteDone: 'selenostat.note.aux_power' },
      { sfx: 'puzzle_solve' },
    ] },
  ],
  'selenostat.act2.check_ballast': [
    { if: { all: [
      { flag: 'selenostat.trim_weight_placed' },
      { flag: 'calavero.harbor_capstan_pulled' },
      { not: { flag: 'selenostat.act2_ballast_ready' } },
    ] }, then: [
      { set: 'selenostat.act2_ballast_ready' },
      { noteDone: 'selenostat.note.ballast' },
      { sfx: 'puzzle_solve' },
    ] },
  ],

  // --- U03, Optical Prism Vault ---
  'selenostat.u03.east_door.look': [
    { say: 'Dogged shut from the far side. There must be a release latch inside the Hydraulic Counterweight Shaft (U04).' },
  ],
  'selenostat.u03.p4_hatch.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'The quartz hatch above has unsealed, letting cool copper dusk mist curl down from Mosaic Plaza. Fallen masonry blocks the upper rung for now.' },
    ], else: [
      { say: 'A quartz-rimmed ceiling hatch marked PLAZA A (P4). Sealed tight from above.' },
    ] },
  ],
  'selenostat.u03.mirror_a.use': [
    { if: { control: 'selenostat.mirror_a', equals: 'lunar' }, then: [
      { say: 'Gimbal Mirror A has locked onto its south lunar track, aimed dead center at the Phase Comparator. Waiting on a clean surface beam from Mosaic Plaza.' },
      { end: true },
    ] },
    { if: { control: 'selenostat.mirror_a', equals: 'aux' }, then: [
      { if: { flag: 'selenostat.act2_aux_power_on' }, then: [
        { say: 'Gimbal Mirror A is locked on the AUXILIARY RELAY notch, pouring clean Shaft A skylight straight into the selenium cell.' },
        { end: true },
      ] },
      { say: 'Gimbal Mirror A sits on the AUXILIARY RELAY notch, aimed west at the selenium relay. Shaft A overhead is still dark.' },
    ], else: [
      { say: 'A rotating brass gimbal mirror directly beneath Optical Shaft A. Two engraved brass stops mark UNALIGNED and AUXILIARY RELAY (west).' },
    ] },
    { choice: [
      {
        text: '(Aim at Auxiliary Power Relay)',
        when: { not: { control: 'selenostat.mirror_a', equals: 'aux' } },
        then: [
          { writeControls: [{ id: 'selenostat.mirror_a', value: 'aux' }] },
          { sfx: 'lever_latch' },
          { run: 'selenostat.act2.check_aux_power' },
          { if: { flag: 'selenostat.act2_aux_power_on' }, then: [
            { say: 'Bright skylight pours down Shaft A, catches the brass mirror, and strikes the selenium relay dead-on. A heavy breaker thumps home: AUX POWER is green.' },
          ], else: [
            { note: 'selenostat.note.aux_power' },
            { say: 'The gimbal clicks into the AUXILIARY RELAY stop, pointing straight at the selenium cell. Only problem: Shaft A is dark. Something up on Mosaic Plaza is blocking the sky.' },
          ] },
        ],
      },
      {
        text: '(Return to Unaligned)',
        when: { control: 'selenostat.mirror_a', equals: 'aux' },
        then: [
          { writeControls: [{ id: 'selenostat.mirror_a', value: 'off' }] },
          { sfx: 'lever_latch' },
          { say: 'The gimbal swings back to its neutral stop.' },
        ],
      },
      { text: '(Leave it)', cancel: true, then: [] },
    ] },
  ],
  'selenostat.u03.aux_power_relay.look': [
    { if: { flag: 'selenostat.act2_aux_power_on' }, then: [
      { say: 'Selenium Auxiliary Power Relay: humming softly with a steady green lamp. Mosaic Plaza skylight is feeding the U04 control bus.' },
    ], else: [
      { note: 'selenostat.note.aux_power' },
      { if: { control: 'selenostat.mirror_a', equals: 'aux' }, then: [
        { say: 'Gimbal Mirror A is aimed squarely at this selenium cell, waiting for skylight down Shaft A from Mosaic Plaza.' },
      ], else: [
        { say: 'A bank of 1866 selenium photo-cells labeled AUXILIARY POWER. Dark and idle; it needs skylight from Shaft A bounced off Gimbal Mirror A.' },
      ] },
    ] },
  ],
  'selenostat.u03.shaft_a_plaque.look': [
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { say: 'SHAFT A: MOSAIC COMPASS -- CLEAR. Clean afternoon light streams straight down from the quartz wedges.' },
    ], else: [
      { note: 'selenostat.note.aux_power' },
      { say: 'SHAFT A: MOSAIC COMPASS -- OBSTRUCTED. Somebody parked a cafe canopy on top of a nineteenth-century solar collector.' },
    ] },
  ],
  'selenostat.u03.phase_comparator.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Selenium Phase Comparator. Three optical wells converge here: A (Plaza), B (Beacon), C (Dome). All three tracking lamps blink amber, awaiting surface mirror alignment.' },
    ], else: [
      { say: 'The central Selenium Phase Comparator. Three shafts bored straight through solid limestone feed this brass drum: Plaza, Beacon, and Conservatory. Clever, utterly deranged, and genuinely impressive.' },
    ] },
  ],
  'selenostat.u03.mirror_b.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Gimbal Mirror B, under the Sea-Beacon Bell-Tower. Faint cyan twilight filters through the newly opened belfry shutter overhead.' },
    ], else: [
      { say: 'Gimbal Mirror B, beneath Shaft B (Sea-Beacon Bell-Tower). Locked out until the upper belfry shutter opens.' },
    ] },
  ],
  'selenostat.u03.mirror_c.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Gimbal Mirror C, under the Glass Conservatory. Pale cyan light shimmers down through the misted dome glass.' },
    ], else: [
      { say: 'Gimbal Mirror C, beneath Shaft C (Glass Conservatory). Faint green light filters down from Signora Vera and her lemon trees.' },
    ] },
  ],
  'selenostat.u03.vane_log_3.read': [
    { by: VANE, say: 'Three lenses disguised as civic ornaments: Plaza, Beacon, Conservatory. By moonlight their selenium cells track the Moon and drive our counter-tide 180 degrees out of phase.' },
    { by: VANE, say: 'Should the council ever cover the compass rose for shade, Auxiliary Power will fail and calibration will drift. Pray they prefer sunlight. H. Vane.' },
  ],
  'selenostat.u03.iris_door.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'The grand bronze Iris Door to U07 (The Selenostat Core). Three master lock lamps glow dark red: OPTICAL, ACOUSTIC, HYDRAULIC. That vault stays sealed until all three master alignments lock.' },
    ], else: [
      { say: 'A monumental bronze Iris Door engraved SELENOSTAT CORE U07. Three master lock rings stand dead dark: OPTICAL, ACOUSTIC, HYDRAULIC.' },
    ] },
  ],

  // --- U04, Hydraulic Counterweight Shaft & Control Gallery ---
  'selenostat.u04.counterweights.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Both colossal cast-iron counterweights sit slammed against the bottom stops eighty feet down. Their chains hum like taut bass strings.' },
    ], else: [
      { say: 'Two cast-iron counterweights the size of municipal buses, hanging over a very long drop on greased link chains.' },
    ] },
  ],
  'selenostat.u04.trim_pan.look': [
    { if: { flag: 'selenostat.trim_weight_placed' }, then: [
      { say: 'The 1866 Meridian 1 kg brass weight sits flush in its engraved ring. The balance beam is dead level.' },
    ], else: [
      { note: 'selenostat.note.ballast' },
      { say: 'A precision brass trim balance pan with a circular recess engraved 1.00 KG MERIDIAN. Empty, and tilted high without its counterweight.' },
    ] },
  ],
  'selenostat.u04.trim_pan.place': [
    { if: { flag: 'selenostat.trim_weight_placed' }, then: [
      { say: 'The trim balance pan already has its 1 kg Meridian weight.' },
      { end: true, success: false },
    ] },
    { take: 'calavero.meridian_brass_weight' },
    { set: 'selenostat.trim_weight_placed' },
    { sfx: 'lever_latch' },
    { run: 'selenostat.act2.check_ballast' },
    { if: { flag: 'selenostat.act2_ballast_ready' }, then: [
      { say: 'The 1866 Meridian brass weight clicks flush into its ring. With the pier clutch already free, the BALLAST lamp on the Control Gallery snaps to green.' },
    ], else: [
      { note: 'selenostat.note.ballast' },
      { say: 'The 1866 Meridian brass weight settles into the engraved ring with a crisp click. The beam levels out, though the clutch gauge beside it still reads ENGAGED.' },
    ] },
  ],
  'selenostat.u04.clutch_gauge.look': [
    { if: { flag: 'calavero.harbor_capstan_pulled' }, then: [
      { if: { flag: 'selenostat.trim_weight_placed' }, then: [
        { say: 'HYDRAULIC CLUTCH GAUGE: DISENGAGED. Trim pan balanced. Ballast interlock ready.' },
      ], else: [
        { note: 'selenostat.note.ballast' },
        { say: 'HYDRAULIC CLUTCH GAUGE: DISENGAGED. Only the missing 1 kg Meridian weight on the trim pan is holding up the ballast interlock.' },
      ] },
    ], else: [
      { note: 'selenostat.note.ballast' },
      { say: 'HYDRAULIC CLUTCH GAUGE: SURFACE SLUICE CLUTCH ENGAGED - PIER CAPSTAN. Somebody needs to pull that harbor-blue winch down on the pier.' },
    ] },
  ],
  'selenostat.u04.interlock_console.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Sub-Harbor Control Gallery. All three Act 2 interlocks stand latched under DRY-DOCK CALIBRATION LOCKDOWN. Dr. Vane would approve of the tidy brass card slot.' },
      { end: true },
    ] },
    { say: 'Sub-Harbor Control Gallery. Three interlock lamps guard the Emergency Lever, beside a narrow slot marked TELEMETRY CARD.' },
    { if: { flag: 'selenostat.act2_aux_power_on' }, then: [
      { say: 'AUX POWER: GREEN.' },
    ], else: [
      { note: 'selenostat.note.aux_power' },
      { say: 'AUX POWER: RED (check Optical Shaft A in U03).' },
    ] },
    { if: { flag: 'selenostat.act2_telemetry_on' }, then: [
      { say: 'TELEMETRY: GREEN (card seated).' },
    ], else: [
      { note: 'selenostat.note.telemetry' },
      { say: 'TELEMETRY: RED (brass card slot empty).' },
    ] },
    { if: { flag: 'selenostat.act2_ballast_ready' }, then: [
      { say: 'BALLAST: GREEN (trim pan and pier clutch ready).' },
    ], else: [
      { note: 'selenostat.note.ballast' },
      { say: 'BALLAST: RED (trim pan and pier capstan clutch required).' },
    ] },
  ],
  'selenostat.u04.interlock_console.slot': [
    { if: { flag: 'selenostat.act2_telemetry_on' }, then: [
      { say: "Dr. Vane's telemetry card is already seated in the slot." },
      { end: true, success: false },
    ] },
    { take: 'selenostat.telemetry_card' },
    { set: 'selenostat.act2_telemetry_on' },
    { noteDone: 'selenostat.note.telemetry' },
    { sfx: 'lever_latch' },
    { wait: 10 },
    { sfx: 'puzzle_solve' },
    { say: "Dr. Vane's punched brass card glides into the slot with a satisfying click. The TELEMETRY lamp flips from red to steady green." },
  ],
  'selenostat.u04.diagnostic_printer.read': [
    { if: { phase: 'changed' }, then: [
      { say: 'DRY-DOCK CALIBRATION LOCKDOWN ACTIVE. HARBOR DRAINED FOR SINGLE CALIBRATION WINDOW BEFORE PERIGEE KING TIDE.' },
      { say: '1. OPTICAL ARRAY (U03): Align Plaza, Beacon, and Conservatory lunar beams onto the Phase Comparator.' },
      { say: '2. ACOUSTIC BAFFLES (U02): Match the three bronze forks to the surface harmonic chord.' },
      { say: '3. HYDRAULIC ARCH (U05/U06): Clear the tidal intake turbine and equalize the pressure pillars to 40 / 40 / 40 BAR.' },
    ], else: [
      { say: 'A brass ticker printer wired into the interlock console. Paper strip loaded, waiting for a dry-dock event.' },
    ] },
  ],
  'selenostat.u04.emergency_lever.pull': [
    { if: { phase: 'changed' }, then: [
      { say: 'Pinned to the bottom stop in DRY-DOCK CALIBRATION LOCKDOWN. One accidental tide-drain per afternoon is plenty.' },
      { end: true },
    ] },
    { if: { all: [
      { flag: 'selenostat.act2_aux_power_on' },
      { flag: 'selenostat.act2_telemetry_on' },
      { flag: 'selenostat.act2_ballast_ready' },
    ] }, then: [
      { run: 'selenostat.act2.great_city_change' },
      { end: true },
    ] },
    { sfx: 'ui_cancel' },
    { say: 'The red EMERGENCY VENT & BALLAST DROP lever refuses to budge. Its interlock pins are still engaged:' },
    { if: { not: { flag: 'selenostat.act2_aux_power_on' } }, then: [
      { note: 'selenostat.note.aux_power' },
      { say: 'AUX POWER lamp is RED -- Optical Shaft A in U03 needs skylight on its relay.' },
    ] },
    { if: { not: { flag: 'selenostat.act2_telemetry_on' } }, then: [
      { note: 'selenostat.note.telemetry' },
      { say: "TELEMETRY lamp is RED -- slot Dr. Vane's brass telemetry card into the console." },
    ] },
    { if: { not: { flag: 'selenostat.act2_ballast_ready' } }, then: [
      { note: 'selenostat.note.ballast' },
      { say: 'BALLAST lamp is RED -- balance the 1 kg Trim Pan and disengage the Harbor Pier Capstan.' },
    ] },
  ],
  // --- PZL-204: THE GREAT CITY CHANGE (Underground Sequence) ---
  'selenostat.act2.great_city_change': [
    { sfx: 'lever_latch' },
    { wait: 12 },
    { sfx: 'wrongness_thrum' },
    { shake: 0.35, ticks: 24 },
    { say: 'All three lamps shine green. The red lever pulls down with a heavy iron clank, and every gauge on the gallery snaps to amber.' },
    { camera: [216, 136], ticks: 35 },
    { sfx: 'shaft_drop' },
    { shake: 0.75, ticks: 48, async: true },
    { wrongness: 0.55, ticks: 48 },
    { say: 'Both colossal iron counterweights break free and plunge eighty feet down the shaft with a boom that rattles my teeth.' },
    { camera: [336, 360], ticks: 35 },
    { sfx: 'shutter_slam' },
    { shake: 0.45, ticks: 32, async: true },
    { wrongness: 0.25, ticks: 32 },
    { writeControls: [{ id: 'selenostat.mirror_a', value: 'lunar' }] },
    { phase: 'changed' },
    { set: 'selenostat.act2_complete' },
    { noteDone: 'selenostat.note.critical' },
    { noteDone: 'selenostat.note.deeper' },
    { note: 'selenostat.note.dry_dock' },
    { say: 'A thunderous suction rips through the lower tunnel. The flooded brine sump beneath the railing empties straight down into the siphon.' },
    { camera: [472, 136], ticks: 30 },
    { sfx: 'magnetic_clack' },
    { wait: 14 },
    { sfx: 'puzzle_solve' },
    { say: 'The brass diagnostic printer clatters to life: DRY-DOCK CALIBRATION LOCKDOWN ACTIVE.' },
    { say: 'Well. That certainly stopped the polite humming. Better check what I just did to the town upstairs.' },
    { camera: null, ticks: 24 },
  ],
  'selenostat.u04.u05_ladder.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'The brine has drained completely out of the Tidal Intake Siphon below, leaving the ladder rungs clear and glistening with kelp. That tunnel is as deep as Calavero goes for now.' },
    ], else: [
      { say: 'A riveted service ladder descending toward the Tidal Intake Siphon (U05). Flooded solid with dark brine lapping against the bottom rungs.' },
    ] },
  ],
};
