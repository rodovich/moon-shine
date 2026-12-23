// The Sea-Beacon Belfry, up the tower stairs once the Change has cranked its shutter open.
// Layout and puzzle: docs/ACT-3.md sections 2.1 and 3.1 (PZL-301, beam B).
import { trackOr } from '../../../track-or.js';
import { CITY_LEGEND } from '../map.js';
import { tile } from '../shared.js';

const NINA = 'calavero.nina_named';

export default {
  id: 'calavero.belfry',
  name: 'Sea-Beacon Belfry',
  tileset: 'city',
  legend: CITY_LEGEND,
  music: 'music.calavero',
  ground: [
    '################',
    '################',
    '##............##',
    '##..ffffffff..##',
    '##..ffffffff..##',
    '##..ffffffff..ii',
    '##..ffffffff..ii',
    '##..ffffffff..ii',
    '##..ffffffff..ii',
    '##..ffffffff..##',
    '##............##',
    '##............##',
    '#######DD#######',
    '################',
  ],
  spawns: { from_r04: { x: 120, y: 184, facing: 'up' } },
  doors: [
    {
      // One-way for the data's sake: the way up is a choice at the tower door, not a door.
      id: 'calavero.belfry.stair_down', name: 'Tower steps', rect: [112, 192, 32, 16],
      to: 'calavero.city', spawn: 'from_belfry', oneWay: true, reach: [tile(7, 11), tile(8, 11)],
    },
  ],
  entities: [
    {
      id: 'calavero.belfry.azimuth_mirror', name: 'Azimuth Mirror', verb: 'Turn', sprite: 'azimuth_mirror',
      x: 128, y: 104, footprint: [112, 96, 32, 16], solid: true,
      reach: [tile(7, 7), tile(8, 7), tile(7, 5), tile(8, 5), tile(6, 6), tile(9, 6)],
      interact: 'calavero.azimuth_mirror.turn', useAny: 'calavero.azimuth_mirror.turn',
    },
    {
      id: 'calavero.belfry.speaking_tube', name: 'Speaking Tube', verb: 'Call', sprite: 'speaking_tube',
      x: 72, y: 152, solid: true, reach: [tile(4, 10), tile(4, 8), tile(3, 9), tile(5, 9)],
      interact: 'calavero.speaking_tube.call', useAny: 'calavero.speaking_tube.call',
    },
    {
      id: 'calavero.belfry.belfry_oculus', name: 'Open Oculus', sprite: 'belfry_oculus',
      x: 216, y: 112, footprint: [208, 96, 16, 32], solid: false, reach: [tile(12, 6), tile(12, 7)],
      interact: 'calavero.belfry_oculus.look', useAny: 'calavero.belfry_oculus.look',
    },
    {
      id: 'calavero.belfry.shaft_b_well', name: 'Optical Shaft B', sprite: 'optical_shaft_well',
      x: 120, y: 56, solid: true, reach: [tile(7, 4), tile(6, 3), tile(8, 3), tile(7, 2)],
      interact: 'calavero.shaft_b_well.look', useAny: 'calavero.shaft_b_well.look',
    },
    {
      id: 'calavero.belfry.harbor_bell_frame', name: 'Harbor Bell', sprite: 'belfry_bell',
      x: 184, y: 56, solid: true, reach: [tile(11, 4), tile(10, 3), tile(12, 3), tile(11, 2)],
      interact: 'calavero.harbor_bell_frame.look', useAny: 'calavero.harbor_bell_frame.look',
    },
  ],
  triggers: [],
  variants: {
    changed: { music: trackOr('music.calavero_changed', 'music.calavero') },
    saved: { music: trackOr('music.epilogue', 'music.terrace') },
  },
};

/** One detent of the mirror, and what Nina shouts up the tube about it. */
const detent = (value, text, ...steps) => ({
  text, then: [
    { writeControls: [{ id: 'calavero.belfry_mirror', value }] },
    { sfx: 'mirror_turn' },
    ...steps,
  ],
});
const shouts = (say) => ({ by: NINA, say });
const tryAgain = (value, text, feedback) => detent(value, text,
  shouts(`Detent ${value}. ${feedback}`),
  { run: 'calavero.azimuth_mirror.choose', tail: true });

export const scripts = {
  'calavero.azimuth_mirror.turn': [
    { if: { flag: 'calavero.beam_b_locked' }, then: [
      { say: 'Locked on Detent 3 (Harbor Horizon). A crisp cyan shaft drops straight down Optical Shaft B.' },
      { end: true },
    ] },
    { note: 'calavero.note.belfry' },
    { say: 'AZIMUTH COLLIMATOR, MERIDIAN 1871. Four brass detents, landward to seaward, and oil in the bearing. It wants pointing at something.' },
    { run: 'calavero.azimuth_mirror.choose' },
  ],
  'calavero.azimuth_mirror.choose': [
    { choice: [
      tryAgain('1', 'Detent 1 (Far Landward)', 'Too far inland, First Mate! Two clicks seaward!'),
      tryAgain('2', 'Detent 2 (Mid Landward)', 'Warmer! One more click seaward!'),
      detent('3', 'Detent 3 (Harbor Horizon)',
        { set: 'calavero.beam_b_locked' },
        { sfx: 'beam_lock' },
        { sfx: 'puzzle_solve' },
        shouts('HOLD IT! Bullseye! The cyan beam just shot straight down the tower like a lighthouse!'),
        { run: 'calavero.act3.check_optical' }),
      tryAgain('4', 'Detent 4 (Far Seaward)', 'Whoa, overshot into the bay! One click back landward!'),
      { text: '(Step back)', cancel: true, then: [] },
    ] },
  ],

  // Nina reads the live detent back, so the tube is a second way to the answer.
  'calavero.speaking_tube.call': [
    { if: { flag: 'calavero.beam_b_locked' }, then: [
      shouts("Belfry, this is Alley! Beam's still on! Three pigeons have flown through it and they all looked VERY surprised! Over!"),
      { end: true },
    ] },
    { if: { not: { flag: 'calavero.tube_introduced' } }, then: [
      { set: 'calavero.tube_introduced' },
      { sfx: 'whale_thump' },
      shouts('AHOY! ...Sorry. Ahoy. Is that the First Mate? You have to say OVER when you stop, or the pipe gets confused. Over!'),
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      shouts("I can't hear an eyebrow, lady. Tap once for yes. Over!"),
      { sfx: 'weight_clunk' },
      shouts('That was a yes! I can see the whole tower from down here. You turn the mirror, and I shout which way. Teamwork! Over!'),
    ] },
    { if: { control: 'calavero.belfry_mirror', equals: '1' }, then: [
      shouts("You're lighting up somebody's laundry! It's MILES inland! Two clicks seaward! Over!"),
    ] },
    { if: { control: 'calavero.belfry_mirror', equals: '2' }, then: [
      shouts("It's on the harbor roofs! Nearly! One more click seaward! Over!"),
    ] },
    { if: { control: 'calavero.belfry_mirror', equals: '4' }, then: [
      shouts("Now it's out past the pier, annoying a cloud! One click back landward! Over!"),
    ] },
  ],

  'calavero.belfry_oculus.look': [
    { if: { flag: 'calavero.beam_b_locked' }, then: [
      { say: 'SEA-MARK III, engraved on the brass sill, and the mirror squarely in line with it. The Moon could not miss if she tried.' },
      { end: true },
    ] },
    { say: 'An iron shutter, folded back to the bare horizon. There is a sight-line cut in the brass sill: SEA-MARK III. Three strokes, very deep. Somebody was tired of being asked.' },
  ],
  'calavero.shaft_b_well.look': [
    { if: { flag: 'calavero.beam_b_locked' }, then: [
      { say: 'The beam goes in at the top and does not touch the sides. All that way down to U03, and dead straight. I could watch it for an hour.' },
      { end: true },
    ] },
    { say: 'OPTICAL SHAFT B. A glazed well, polished like a gun barrel, going down through the tower and a good deal farther. It is dark, for want of a mirror pointed at the sea.' },
  ],
  'calavero.harbor_bell_frame.look': [
    { say: "MERIDIAN 1871. A warning bell, with 'RING ONLY IF CERTAIN' cast round the rim. I have never been that certain of anything." },
  ],
};
