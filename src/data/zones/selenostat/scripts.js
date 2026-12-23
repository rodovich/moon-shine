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
    { note: 'selenostat.note.critical' },
    { say: 'STRUCTURAL RESONANCE CRITICAL.' },
    { say: 'Three red lamps: AUX POWER, TELEMETRY, BALLAST. An arrow points to CONTROL GALLERY U04.' },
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

  // The end of M2: U03 and U04 become doors in M3.
  'selenostat.frontier.look': [
    { if: { flag: 'calavero.act1_complete' }, then: [
      { say: 'It gives a quarter turn and stops. Something behind it is turning too, slowly, the other way.' },
      { say: 'This is as deep as Calavero goes for now. The town is still open, and so is the bakery.' },
    ], else: [
      { say: 'It gives a quarter turn and stops. There is more to do upstairs before this lets anyone by.' },
    ] },
  ],
};
