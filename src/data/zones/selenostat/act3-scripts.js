// Act 3 underground, PZL-301 to PZL-304: docs/ACT-3.md section 3.
//
// The shared checks (selenostat.act3.check_*) are run by other scripts, here and in calavero, so
// they must never use `end`: that would also stop the script that called them.
import { trackOr } from '../../track-or.js';

const VANE = 'selenostat.vane';
const SPANNER = 'calavero.tuning_spanner';
const OPTICAL = 'selenostat.act3_optical_locked';
const ACOUSTIC = 'selenostat.act3_acoustic_locked';
const HYDRAULIC = 'selenostat.act3_hydraulic_locked';
const VANE_LOG_READ = 'selenostat.vane_log_4_read';

const flag = (id) => ({ flag: id });
const not = (condition) => ({ not: condition });
const control = (id, equals) => ({ control: id, equals });
const all = (...conditions) => ({ all: conditions });
const any = (...conditions) => ({ any: conditions });

/** Say something and stop, when `condition` holds. */
const onlySay = (condition, say) => ({ if: condition, then: [{ say }, { end: true }] });

// --- PZL-302: the baffles of U02 ---

const NOTCHES = ['I', 'II', 'III', 'IV'];

function baffle(slug, name) {
  const id = `selenostat.baffle_${slug}`;
  const script = `selenostat.u02.baffle_${slug}`;
  const latched = onlySay(flag(ACOUSTIC), `The ${name} baffle has latched in place. Its hum is so even that I can only feel it through my boots.`);
  const reading = NOTCHES.map((notch) => ({
    if: control(id, notch), then: [{ say: `The ${name} baffle stands at Notch ${notch}. The rail is numbered I to IV.` }],
  }));
  return {
    [`${script}.use`]: [
      latched,
      { if: { phase: 'changed' }, then: [
        { if: { item: SPANNER }, then: [
          { run: `${script}.tune` },
        ], else: [
          ...reading,
          { say: 'The Change has let its collar loose, but the nut takes a municipal tuning spanner. My fingers are not municipal.' },
        ] },
      ], else: [
        { run: 'selenostat.baffle.look' },
      ] },
    ],
    [`${script}.tune`]: [
      latched,
      { if: not({ phase: 'changed' }), then: [
        { say: 'The collar is locked solid. Nothing down here will let me tune it yet.' },
        { end: true, success: false },
      ] },
      ...reading,
      { layout: 'bottom', choice: [ // along the bottom, to keep the fork in view
        ...NOTCHES.map((notch) => ({ text: `Notch ${notch}`, then: [
          { writeControls: [{ id, value: notch }] },
          { sfx: 'baffle_slide' },
          { say: `The ${name} baffle glides along its rail and settles at Notch ${notch}.` },
          { run: 'selenostat.act3.check_acoustic' },
        ] })),
        { text: '(Step back)', cancel: true, then: [] },
      ] },
    ],
  };
}

// --- PZL-301: the gimbals of U03 ---

const OPTICAL_READY = [
  flag('calavero.beam_a_locked'), flag('calavero.beam_b_locked'), flag('calavero.beam_c_locked'),
  control('selenostat.mirror_a', 'lunar'), control('selenostat.mirror_b', 'right'), control('selenostat.mirror_c', 'left'),
];

// Each stop is named for the way its beam is drawn across the floor.
const MIRROR_STOPS = [['left', 'West'], ['center', 'Center'], ['right', 'East']];

/**
 * `home` is the stop whose tick carries this mirror's brass receiver, and `lands` says where the beam falls at
 * each. Nothing said at another stop may name the home one: the receiver is there on the floor to be seen.
 */
function gimbal(letter, { beam, home, lands, before, dark, lit }) {
  const id = `selenostat.mirror_${letter}`;
  const name = `Gimbal Mirror ${letter.toUpperCase()}`;
  const choose = `selenostat.u03.mirror_${letter}.choose`;
  const [, homeName] = MIRROR_STOPS.find(([value]) => value === home);
  const report = (value, text) => ({ if: flag(beam), then: [{ say: lands[value] }], else: [
    { say: value === home ? `${name} points ${text}, square at its brass receiver. All it wants now is a beam.`
      : `${name} points ${text}, into empty stone. A tarnished brass receiver sits on the floor in this bay.` },
  ] });
  const reportOrMeet = (value, text) => ({ if: all(...OPTICAL_READY), then: [
    { say: 'Plaza, Beacon and Dome. Three cyan beams meet in one brass drum, and all three lamps go green together.' },
  ], else: [report(value, text)] });
  return {
    [`selenostat.u03.mirror_${letter}.use`]: [
      onlySay(not({ phase: 'changed' }), before),
      onlySay(flag(OPTICAL), `${name} has latched on ${homeName}. Its beam goes through the brass receiver and into the Phase Comparator without a flicker.`),
      // Older saves can have both mirrors home already, from when these were wrong stops, and no lock yet.
      { if: control(id, home), then: [
        reportOrMeet(home, homeName),
        { run: 'selenostat.act3.check_optical' },
        { end: true },
      ] },
      { if: flag(beam), then: [{ say: lit }], else: [{ say: dark }] },
      ...MIRROR_STOPS.filter(([value]) => value !== home).map(([value, text]) => ({ if: control(id, value), then: [report(value, text)] })),
      { run: choose },
    ],
    [choose]: [
      { layout: 'bottom', choice: [
        ...MIRROR_STOPS.map(([value, text]) => ({ text, then: [
          { writeControls: [{ id, value }] },
          { sfx: 'mirror_turn' },
          reportOrMeet(value, text),
          { run: 'selenostat.act3.check_optical' },
          ...(value === home ? [] : [{ run: choose, tail: true }]),
        ] })),
        { text: '(Step back)', cancel: true, then: [] },
      ] },
    ],
  };
}

/** One lamp of the Phase Comparator. It wants both the surface beam and its own mirror. */
const beamLamp = (label, beam, mirror, target) => ({
  if: flag(beam),
  then: [{ if: control(`selenostat.mirror_${mirror}`, target), then: [
    { say: `${label}: GREEN. Beam locked, dead on.` },
  ], else: [
    { say: `${label}: AMBER. The beam is coming down, but Mirror ${mirror.toUpperCase()} is sending it wide.` },
  ] }],
  else: [{ say: `${label}: AMBER. No beam from the surface yet.` }],
});

const lockLamp = (label, id, hint) => ({
  if: flag(id), then: [{ say: `${label}: GREEN.` }], else: [{ say: `${label}: RED. ${hint}` }],
});

// --- PZL-303: the gear of U05 ---

const NEEDS_OIL = all({ item: 'calavero.oil_can' }, not(flag('selenostat.sluice_gear_oiled')));
const NEEDS_PIN = all({ item: 'calavero.sluice_pin' }, not(flag('selenostat.sluice_pin_fitted')));

// --- PZL-303: the pillars of U06 ---

const PILLARS = ['a', 'b', 'c'].map((letter) => `selenostat.pillar_${letter}`);
const TOTAL_BAR = 120;
const BARS = Array.from({ length: TOTAL_BAR / 10 + 1 }, (_, i) => i * 10);

// Lines are static text, so there is one for every pressure. The total never changes, which gives
// the third reading from the first two and keeps the report to a single line.
const reportPressures = BARS.map((a) => ({
  if: control(PILLARS[0], a),
  then: BARS.filter((b) => a + b <= TOTAL_BAR).map((b) => ({
    if: control(PILLARS[1], b),
    then: [{ say: `Pillar A: ${a} BAR. Pillar B: ${b} BAR. Pillar C: ${TOTAL_BAR - a - b} BAR.` }],
  })),
}));

/** Bleed 20 bar out of one pillar, 10 into each of the others, or change nothing at all. */
const valve = (from) => [
  onlySay(flag(HYDRAULIC), 'The valve has latched. Forty, forty and forty, and it means to keep them.'),
  {
    writeControls: PILLARS.map((id) => ({ id, delta: id === from ? -20 : 10 })),
    then: [
      { sfx: 'valve_bleed' },
      { run: 'selenostat.u06.report_pressures' },
      { run: 'selenostat.act3.check_hydraulic' },
    ],
    else: [
      { sfx: 'ui_cancel' },
      { say: 'Limit alarm flashes red! That pillar cannot bleed below 0 bar or exceed 120 bar. Pull the Reset Chain if you want a clean start.' },
      { run: 'selenostat.u06.report_pressures' },
    ],
  },
];

const inspectPillar = (name) => [
  { say: `${name}, a brass piston as wide as a bakery oven, with one shoulder under Calavero. The green line on its gauge is at 40 BAR.` },
  { run: 'selenostat.u06.report_pressures' },
];

// --- PZL-304: the vernier rings of U07 ---

const RINGS = [
  { id: 'selenostat.vernier_outer', name: 'Outer Ring (Optical)', label: 'OPTICAL', target: '34 DEG SW' },
  { id: 'selenostat.vernier_middle', name: 'Middle Ring (Acoustic)', label: 'ACOUSTIC', target: 'III-I-IV' },
  { id: 'selenostat.vernier_inner', name: 'Inner Ring (Hydraulic)', label: 'HYDRAULIC', target: '40 BAR' },
];

const VERNIER_ALIGNED = 'selenostat.vernier_aligned';

/** Which rings are wrong, but not what would be right: that is for the rings themselves and the notebook. */
const ringComplaints = RINGS.map(({ id, name, target }) => ({ if: not(control(id, target)), then: [
  { say: `${name} is still off its line.` },
] }));

/** The lamps on the cracked readout, on one line. Lines are static text, so there is one for each way they can stand. */
const lampReport = (rings = RINGS, said = []) => {
  if (rings.length === 0) return [{ say: said.join(' ') }];
  const [{ id, label, target }, ...rest] = rings;
  return [{
    if: control(id, target),
    then: lampReport(rest, [...said, `${label}: STEADY.`]),
    else: lampReport(rest, [...said, `${label}: HUNTING.`]),
  }];
};

// --- The King Tide, as the locks go green ---

const TIDE_LEANING = 'selenostat.tide_leaning';
const TWO_LOCKS = { any: [all(flag(OPTICAL), flag(ACOUSTIC)), all(flag(OPTICAL), flag(HYDRAULIC)), all(flag(ACOUSTIC), flag(HYDRAULIC))] };
const ALL_LOCKS = all(flag(OPTICAL), flag(ACOUSTIC), flag(HYDRAULIC));

export const act3Scripts = {
  // --- Shared checks ---
  'selenostat.act3.check_optical': [
    { if: all(...OPTICAL_READY, not(flag(OPTICAL))), then: [
      { set: OPTICAL },
      { noteDone: 'calavero.note.plinth' },
      { noteDone: 'calavero.note.belfry' },
      { noteDone: 'calavero.note.sextant' },
      { sfx: 'beam_lock' },
      { wait: 22 },
      { sfx: 'puzzle_solve' },
      { run: 'selenostat.act3.check_iris' },
      { run: 'selenostat.act3.check_tide' },
    ] },
  ],
  'selenostat.act3.check_acoustic': [
    { if: all(
      control('selenostat.baffle_low', 'III'), control('selenostat.baffle_mid', 'I'), control('selenostat.baffle_high', 'IV'),
      not(flag(ACOUSTIC)),
    ), then: [
      { set: ACOUSTIC },
      { take: 'calavero.tuning_spanner' },
      { say: 'I leave the spanner hanging on the latched baffle rack.' },
      { noteDone: 'calavero.note.chord' },
      { noteDone: 'calavero.note.chord_sketch' },
      { sfx: 'chord_resolve' },
      { wait: 22 },
      { sfx: 'puzzle_solve' },
      { say: 'Three, one, four. The angry red arcs between the forks flatten out into slow cyan waves, and the whole gallery breathes out.' },
      { run: 'selenostat.act3.check_iris' },
      { run: 'selenostat.act3.check_tide' },
    ] },
  ],
  'selenostat.act3.check_hydraulic': [
    { if: all(...PILLARS.map((id) => control(id, 40)), not(flag(HYDRAULIC))), then: [
      // Up to the ceiling first: the cracks are drawn from the flag, and calm while she looks.
      { camera: [264, 40], ticks: 40 },
      { wait: 24 },
      { set: 'selenostat.pillars_equalized' },
      { set: HYDRAULIC },
      { noteDone: 'calavero.note.seabed' },
      { noteDone: 'selenostat.note.sluice' },
      { sfx: 'hydraulic_equalize' },
      { wait: 22 },
      { sfx: 'puzzle_solve' },
      { wait: 40 },
      { say: 'Forty, forty, forty. The valves latch, and overhead the cracks fade from amber to a quiet blue-gray. The arch has stopped holding its breath.' },
      { camera: null, ticks: 40 },
      // Everyone hears the heart of her last log. The rest of it stays on the lectern.
      { if: flag(VANE_LOG_READ), then: [
        { say: 'Forty bar, Doctor, just as you asked. And not a word to anybody.' },
      ], else: [
        { say: "Over on the west walkway, an engraved plate sits by the arch wall. Dr. Vane's last." },
        { by: VANE, say: 'A town that fears the stone beneath its feet stops being a home. Tell nobody.' },
        { say: '...Right, Doctor. Not a word.' },
      ] },
      { run: 'selenostat.act3.check_iris' },
      { run: 'selenostat.act3.check_tide' },
    ] },
  ],
  'selenostat.act3.check_iris': [
    { if: all(flag(OPTICAL), flag(ACOUSTIC), flag(HYDRAULIC), not(flag('selenostat.core_iris_open'))), then: [
      // Whichever lock was last, and wherever she is: the lamps, the door, and back to her.
      { cutaway: { room: 'selenostat.u03', x: 272, y: 392 } },
      { anim: 'selenostat.u03.iris_door', play: 'iris_lamps', ticks: 22 },
      { set: 'selenostat.core_iris_open' },
      { noteDone: 'selenostat.note.dry_dock' },
      { note: 'selenostat.note.core' },
      { anim: 'selenostat.u03.iris_door_open', play: 'iris_opening', async: true },
      { sfx: 'iris_open' },
      { shake: 0.25, ticks: 24, async: true },
      { wait: 66 },
      { sfx: 'puzzle_solve' },
      { wait: 45 },
      { cutaway: null },
      { say: 'So that is what all three locks were sitting on. The Selenostat Core awaits.' },
    ] },
  ],
  // The second lock of the three, whichever it is. The sea has noticed. Nothing here is a clock.
  'selenostat.act3.check_tide': [
    { if: all(TWO_LOCKS, not(ALL_LOCKS), not(flag(TIDE_LEANING))), then: [
      { set: TIDE_LEANING },
      { wait: 20 },
      { sfx: 'wrongness_thrum' },
      { shake: 0.2, ticks: 30 },
      { say: 'A boom, a long way out. The King Tide has put its shoulder to the outer gates. One lock to go.' },
    ] },
  ],
  // The flag follows the rings both ways, so the lever always agrees with what they show.
  'selenostat.act3.check_vernier': [
    { if: all(...RINGS.map(({ id, target }) => control(id, target))), then: [
      { if: not(flag(VERNIER_ALIGNED)), then: [
        { set: VERNIER_ALIGNED },
        { sfx: 'lever_latch' },
        { walk: 'cheryl', to: [288, 360], dir: 'up' },
        { say: 'Three beams, one white-gold crosshair on the bob. And the Phase-Lock Lever has let go of its catch.' },
      ] },
    ], else: [
      { unset: VERNIER_ALIGNED },
    ] },
  ],

  // --- U02 ---
  ...baffle('low', 'bass'),
  ...baffle('mid', 'tenor'),
  ...baffle('high', 'treble'),

  // --- U03 ---
  ...gimbal('b', {
    beam: 'calavero.beam_b_locked',
    home: 'right',
    lands: {
      left: 'The cyan beam hits the West floor mark and misses the brass receiver.',
      center: 'The cyan beam runs straight down the middle, short of the brass receiver.',
      right: 'The cyan beam swings East, square onto the brass receiver, and runs on from there into the Phase Comparator.',
    },
    before: 'Gimbal Mirror B, beneath Shaft B (Sea-Beacon Bell-Tower). Locked out until the upper belfry shutter opens.',
    dark: 'Gimbal Mirror B, under the Sea-Beacon Bell-Tower. Its brass stops have come free, but only faint twilight falls from the belfry.',
    lit: 'Gimbal Mirror B, under the Sea-Beacon Bell-Tower. A crisp cyan beam drops straight down from the belfry.',
  }),
  ...gimbal('c', {
    beam: 'calavero.beam_c_locked',
    home: 'left',
    lands: {
      left: 'The cyan beam swings West, square onto the brass receiver, and runs on from there into the Phase Comparator.',
      center: 'The cyan beam runs straight down the middle, short of the brass receiver.',
      right: 'The cyan beam hits the East floor mark and misses the brass receiver.',
    },
    before: 'Gimbal Mirror C, beneath Shaft C (Glass Conservatory). Faint green light filters down from Signora Vera and her lemon trees.',
    dark: 'Gimbal Mirror C, under the Glass Conservatory. Its brass stops have come free, but only a pale shimmer falls from the dome.',
    lit: 'Gimbal Mirror C, under the Glass Conservatory. A crisp cyan beam drops straight down from the dome.',
  }),
  'selenostat.u03.phase_comparator.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'Selenium Phase Comparator. Three tracking lamps -- A, B, and C -- one for each optical well.' },
      beamLamp('A (PLAZA)', 'calavero.beam_a_locked', 'a', 'lunar'),
      beamLamp('B (BEACON)', 'calavero.beam_b_locked', 'b', 'right'),
      beamLamp('C (DOME)', 'calavero.beam_c_locked', 'c', 'left'),
      { run: 'selenostat.act3.check_optical' }, // for the same older saves as in gimbal
      { if: flag(OPTICAL), then: [{ say: 'OPTICAL LOCK: GREEN.' }], else: [{ say: 'OPTICAL LOCK: OPEN.' }] },
    ], else: [
      { say: 'The central Selenium Phase Comparator. Three shafts bored straight through solid limestone feed this brass drum: Plaza, Beacon, and Conservatory. Clever, utterly deranged, and genuinely impressive.' },
    ] },
  ],
  'selenostat.u03.iris_door.look': [
    { if: { phase: 'changed' }, then: [
      { say: 'The grand bronze Iris Door to U07 (The Selenostat Core). It stays sealed until all three master locks are green.' },
      lockLamp('OPTICAL', OPTICAL, 'Three beams on the Phase Comparator.'),
      lockLamp('ACOUSTIC', ACOUSTIC, 'Three baffles in U02.'),
      lockLamp('HYDRAULIC', HYDRAULIC, 'Three pillars in U06, at 40 BAR each.'),
    ], else: [
      { say: 'A monumental bronze Iris Door engraved SELENOSTAT CORE U07. Three master lock rings stand dead dark: OPTICAL, ACOUSTIC, HYDRAULIC.' },
    ] },
  ],

  // --- U05 ---
  'selenostat.u05.intake_gear.turn': [
    onlySay(flag('selenostat.sluice_gear_freed'), 'It turns with one finger now. The paddles behind it idle in neutral.'),
    { if: all(flag('selenostat.sluice_gear_oiled'), flag('selenostat.sluice_pin_fitted')), then: [
      { run: 'selenostat.u05.intake_gear.free' },
      { end: true },
    ] },
    // Whatever she carries for it goes on. The turn that frees it is still hers to make.
    { if: any(NEEDS_OIL, NEEDS_PIN), then: [
      { if: NEEDS_PIN, then: [{ run: 'selenostat.u05.intake_gear.pin' }] },
      { if: NEEDS_OIL, then: [{ run: 'selenostat.u05.intake_gear.oil' }] },
      { end: true },
    ] },
    { note: 'selenostat.note.sluice' },
    { sfx: 'ui_cancel' },
    { if: flag('selenostat.sluice_gear_oiled'), then: [
      { say: 'The gear rocks freely in its oil, but the crank spins loose on the shaft. The hole through it wants a bronze pin.' },
    ], else: [
      { if: flag('selenostat.sluice_pin_fitted'), then: [
        { say: 'The pin holds the crank square to the shaft. Now it is only the salt and barnacles saying no. Good oil would change their minds.' },
      ], else: [
        { say: 'Seized with salt, and wearing a fine coat of barnacles. The crank is missing its bronze pin as well. It wants oil and a pin, in whatever order I find them.' },
      ] },
    ] },
  ],
  'selenostat.u05.intake_gear.oil': [
    { if: flag('selenostat.sluice_gear_oiled'), then: [
      { say: 'It is swimming in oil already. Any more and I will be the one who slips.' },
      { end: true, success: false },
    ] },
    { set: 'selenostat.sluice_gear_oiled' },
    { sfx: 'oil_squirt' },
    { if: flag('selenostat.sluice_pin_fitted'), then: [
      { say: 'The oil creeps in behind the barnacles and the salt lets go with a crackle. Pinned and oiled. One good turn should do it.' },
    ], else: [
      { note: 'selenostat.note.sluice' },
      { say: 'The oil creeps in behind the barnacles and the salt lets go with a crackle. The crank still has no pin to drive it.' },
    ] },
  ],
  'selenostat.u05.intake_gear.pin': [
    { take: 'calavero.sluice_pin' },
    { set: 'selenostat.sluice_pin_fitted' },
    { sfx: 'lever_latch' },
    { if: flag('selenostat.sluice_gear_oiled'), then: [
      { say: 'The bronze pin slides through crank and shaft and seats with a click. Pinned and oiled. One good turn should do it.' },
    ], else: [
      { note: 'selenostat.note.sluice' },
      { say: 'The bronze pin slides through crank and shaft and seats with a click. The gear behind it is still seized solid with salt.' },
    ] },
  ],
  'selenostat.u05.intake_gear.free': [
    { set: 'selenostat.sluice_gear_freed' },
    { sfx: 'capstan_turn' },
    { wait: 16 },
    { sfx: 'bulkhead_open' },
    { shake: 0.25, ticks: 20 },
    { sfx: 'puzzle_solve' },
    { say: 'The gear groans, sheds a hundred years of barnacles, and turns. The great paddles swing round into neutral, and the eastern Arch Bulkhead slides open.' },
  ],
  'selenostat.u05.east_bulkhead.look': [
    { say: 'ARCH VAULT U06. The bulkhead is held shut by the intake interlock. It will not open while the turbine is jammed.' },
  ],
  'selenostat.u05.siphon_plaque.look': [
    { say: 'TIDAL INTAKE SIPHON. The Arch Vault, U06, is sealed whenever the intake turbine is under load. Return the turbine to neutral at the Intake Gear.' },
    { say: 'So a jammed wheel counts as a loaded one. A cautious design. I would have signed it off.' },
  ],
  'selenostat.u05.siphon_log.read': [
    { say: 'Tidal Logbook, 1882. "Dry-dock, third day. The bronze crank pin has worked out of the Intake Gear again and washed through the arch."' },
    { say: '"Found it on the harbor floor by the fishing boats, as usual. Oiled the gear, refitted the pin, one turn. Somebody ought to tie it on."' },
  ],
  'selenostat.u05.kelp_drift.look': [
    { say: "A drift of damp kelp, with a fisherman's left boot in the middle of it. I believe I know a man with only the right one." },
  ],

  // --- U06 ---
  'selenostat.u06.arrival': [
    { set: 'selenostat.u06_entered' },
    { wait: 40 },
    { camera: [264, 40], ticks: 50 },
    { wait: 24 },
    { say: 'Eighty feet overhead, little pale fig roots dangling right through the limestone arch. Everybody up there is arguing about olive prices on top of an eggshell.' },
    { camera: null, ticks: 40 },
  ],
  'selenostat.u06.vane_log_4.read': [
    { set: VANE_LOG_READ },
    { by: VANE, say: '19 October 1898. The harbor warehouse burned last night, taking our surface records with it. The Council will forget us by spring.' },
    { by: VANE, say: 'That is as it should be. Let them argue over olive prices beneath their fig trees. A town that fears the stone beneath its feet stops being a home.' },
    { by: VANE, say: 'If you are reading this beneath the roots, stranger, then the arch has finally asked for another pair of hands. Keep the three pillars at forty bar, trust the Moon, and tell nobody. -- H. Vane.' },
  ],
  'selenostat.u06.fig_roots.look': [
    { if: flag(HYDRAULIC), then: [
      { say: 'The roots hang perfectly still. Somewhere above them is a fig tree, and somebody complaining about the shade.' },
    ], else: [
      { say: 'Pale living fig roots, come down through the ceiling looking for water. They tremble whenever the cracks beside them glow.' },
    ] },
  ],
  'selenostat.u06.report_pressures': reportPressures,
  'selenostat.u06.pillar_a.look': inspectPillar('West Pillar A'),
  'selenostat.u06.pillar_b.look': inspectPillar('Center Pillar B'),
  'selenostat.u06.pillar_c.look': inspectPillar('East Pillar C'),
  'selenostat.u06.arch_gauge_board.read': [
    { run: 'selenostat.u06.report_pressures' },
    { say: 'TARGET: 40 / 40 / 40 BAR.' },
    { if: flag(HYDRAULIC), then: [
      { say: 'HYDRAULIC LOCK: GREEN.' },
    ], else: [
      { say: 'Each valve bleeds 20 BAR out of its own pillar and sends 10 to each of the others. VALVE L bleeds A, VALVE M bleeds B, VALVE R bleeds C.' },
      { say: 'RESET CHAIN returns the pillars to 70 / 10 / 40 BAR.' },
    ] },
  ],
  'selenostat.u06.valve_l.pull': valve(PILLARS[0]),
  'selenostat.u06.valve_m.pull': valve(PILLARS[1]),
  'selenostat.u06.valve_r.pull': valve(PILLARS[2]),
  'selenostat.u06.reset_chain.pull': [
    onlySay(flag(HYDRAULIC), 'The chain has latched with the valves. Nobody is undoing this by accident, least of all me.'),
    { writeControls: [
      { id: 'selenostat.pillar_a', value: 70 },
      { id: 'selenostat.pillar_b', value: 10 },
      { id: 'selenostat.pillar_c', value: 40 },
    ] },
    { sfx: 'valve_bleed' },
    { say: 'One long pull, one long hiss, and the pillars settle back where they started.' },
    { run: 'selenostat.u06.report_pressures' },
  ],

  // --- U07 ---
  'selenostat.u07.arrival': [
    { set: 'selenostat.u07_entered' },
    { wait: 40 },
    { camera: [288, 208], ticks: 50 },
    { wait: 40 },
    { say: 'A forty-foot pendulum, swinging over a brass map of the Moon. It is off its line, and it knows it.' },
    { camera: null, ticks: 30 },
  ],
  'selenostat.u07.lunar_ephemeris.read': [
    { say: 'LUNAR READOUT. The glass is cracked right across, and the figures have gone to fog. Only the three lamps still work.' },
    ...lampReport(),
    { if: not(flag(VERNIER_ALIGNED)), then: [
      { say: 'Three locks, and I set every one of them myself tonight. It will be in my notebook. Or I could just watch what the pendulum thinks.' },
    ] },
  ],
  // Turning a ring writes its control inside the stage: see src/engine/live-core.js.
  'selenostat.u07.vernier_console.use': [
    { if: not(flag(VERNIER_ALIGNED)), then: [
      { say: 'MASTER VERNIER CONSOLE, MERIDIAN 1866. Three brass rings round the live pendulum, and none of them on speaking terms.' },
    ] },
    { stage: 'live_core', on: {
      done: [{ run: 'selenostat.act3.check_vernier' }],
      back: [],
    } },
  ],
  'selenostat.u07.phaselock_lever.pull': [
    { if: flag(VERNIER_ALIGNED), then: [
      { run: 'selenostat.act3.climax' },
      { end: true },
    ] },
    { sfx: 'ui_cancel' },
    { say: 'The Master Phase-Lock Lever will not move while the pendulum is off its line.' },
    ...ringComplaints,
  ],
  'selenostat.u07.epilogue_lift.look': [
    { say: 'A brass maintenance lift. The plate says MARKET SQUARE. It is waiting on the Phase-Lock, and so is everybody else.' },
  ],
  'selenostat.u07.west_pier_plaque.look': [
    { say: 'OPTICAL BUS. Plaza, Beacon and Dome, carried through from U03. Three cyan shafts, all of them steady.' },
  ],
  'selenostat.u07.east_pier_plaque.look': [
    { say: 'KING TIDE GAUGE. Perigee surge, straining at the outer gates. The gates are holding -- I would rather not find out for how long.' },
  ],

  // Everything from the lever to Market Square is one script, so no save can fall between the
  // new phase and the room it belongs to. The script's end saves the game.
  'selenostat.act3.climax': [
    { sfx: 'wrongness_thrum' },
    { shake: 0.3, ticks: 30 },
    { say: 'Something enormous hammers on the outer sea-gates. The King Tide Gauge jumps, and its needle pins against the red stop.' },
    { say: 'Three beams, three baffles, forty bar, and one very tired tourist. Hold together, Calavero.' },
    { sfx: 'lever_latch' },
    { wait: 14 },
    { sfx: 'phaselock_surge' },
    { camera: [288, 208], ticks: 40 },
    { shake: 0.35, ticks: 36, async: true },
    { overlay: 'phaselock_orbit' },
    { wait: 160 },
    { overlay: null },
    { say: 'The great pendulum catches the Moon and glides into silent orbit. Beneath my boots, the stone stops fighting the sea.' },
    { fade: 1, ticks: 45 },
    { set: 'selenostat.act3_complete' },
    // The drawings have nothing left to ask for. Nothing else ticks this one off.
    { noteDone: 'calavero.note.blueprint' },
    { noteDone: 'selenostat.note.dry_dock' },
    { noteDone: 'selenostat.note.core' },
    { noteDone: 'selenostat.note.bottle' },
    { note: 'calavero.note.epilogue' },
    { phase: 'saved' },
    { goto: 'calavero.city', spawn: 'from_epilogue' },
    { music: trackOr('music.epilogue', 'music.terrace') },
    { fade: 0, ticks: 45 },
    { camera: [944, 1000], ticks: 60 },
    { wait: 45 },
    { say: 'The bay has come quietly back to its wall. The copper fog is gone. Up and down the terraces, warm lamps are lighting in the windows.' },
    { camera: null, ticks: 55 },
    { say: "That is the town seen to. Now to walk home to No. 4 Terrace, and see whether Margo's cold-box has finally given up my bottle." },
  ],
};
