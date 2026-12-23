// R05 Clockmaker's Lane. docs/ACT-1.md sections 4.5, 7, 9.2, 9.3 and 9.5.
import { at, promptName, tile, walker } from '../shared.js';

export const entities = [
  {
    id: 'calavero.city.clock_wall', name: 'Wall of clocks', sprite: 'clock_wall',
    ...at(11, 28), reach: [tile(11, 29)], solid: false, hitRect: [144, 440, 48, 24],
    interact: 'calavero.clock_wall.look', useAny: 'calavero.clock_wall.look',
  },
  {
    id: 'calavero.city.clock_bench', name: 'Workbench', sprite: 'clock_bench',
    x: 272, y: 488, footprint: [256, 480, 32, 16], hitRect: [256, 472, 32, 24],
    reach: [tile(16, 31), tile(17, 31)], solid: true,
    interact: 'calavero.clock_bench.look', useAny: 'calavero.clock_bench.look',
  },
  {
    id: 'calavero.city.barber_mirror', name: "Barber's shelf", sprite: 'barber_mirror',
    ...at(21, 38), footprint: [328, 608, 32, 16], reach: [tile(21, 39)], solid: true, hitRect: [328, 600, 32, 24],
    interact: 'calavero.barber_mirror.look', useAny: 'calavero.barber_mirror.look',
  },
  {
    id: 'calavero.city.archive_door', name: 'Archive gate', sprite: 'archive_door',
    x: 160, y: 616, footprint: [144, 608, 32, 16], hitRect: [144, 596, 32, 28],
    reach: [tile(9, 39), tile(10, 39)], solid: true,
    when: { not: { flag: 'calavero.archive_open' } },
    interact: 'calavero.archive_door.look', useAny: 'calavero.archive_door.look',
  },
  {
    id: 'calavero.city.drain_arch', name: 'Drainage arch', sprite: 'drain_arch',
    ...at(5, 41), reach: [tile(6, 41)], solid: false, hitRect: [80, 648, 16, 24],
    interact: 'calavero.drain_arch.look', useAny: 'calavero.drain_arch.look',
  },
  walker('clock_porter', 'walker_porter', [[12, 29], [13, 33], [18, 35], [21, 36]], { pause: 83 }),
  walker('archive_cat', 'cat_grey', [[8, 41], [12, 40], [15, 41], [14, 43]], { speed: 1, pause: 215 }),
  { id: 'calavero.city.archive_olive', sprite: 'olive_urn', ...at(11, 37), solid: true },
  { id: 'calavero.city.archive_bench', sprite: 'stone_bench', ...at(17, 42), solid: true },
  { id: 'calavero.city.archive_lantern', sprite: 'wall_lantern', ...at(8, 38), solid: true },
];

export const triggers = [];

export const npcs = {
  // He gives his name in M3, when he recognizes the Meridian stamp (PZL-201).
  'calavero.aldo': {
    room: 'calavero.city', name: 'The Old Clockmaker', spriteStates: [promptName('Clockmaker')],
    sprite: 'npc_aldo', portrait: 'aldo', voice: 'aldo',
    ...at(15, 31), facing: 'right', reach: [tile(15, 32), tile(15, 30), tile(14, 31), tile(16, 31)],
    routine: [{ wait: 260 }, { face: 'down' }, { wait: 80 }, { face: 'right' }],
    interact: 'calavero.aldo.talk',
    use: {
      'calavero.meridian_brass_weight': 'calavero.aldo.meridian',
      'calavero.meridian_envelope': 'calavero.aldo.meridian',
    },
    useAny: 'calavero.aldo.talk',
  },
  'calavero.barber': {
    room: 'calavero.city', name: 'Magnetic Barber', spriteStates: [promptName('Barber')],
    sprite: 'npc_barber', portrait: 'barber', voice: 'barber',
    ...at(20, 40), facing: 'right', reach: [tile(20, 41), tile(20, 39), tile(19, 40), tile(21, 40)],
    routine: [{ wait: 140 }, { face: 'left' }, { wait: 50 }, { face: 'right' }],
    interact: 'calavero.barber.talk', useAny: 'calavero.barber.talk',
  },
};

export const items = {};
export const notes = {};

export const scripts = {
  'calavero.aldo.talk': [
    { if: { flag: 'calavero.oil_can_lent' }, then: [
      { by: 'calavero.aldo', say: 'Four minutes and twelve seconds, all of them. My gears are not wrong, signora. The tide is running behind.' },
      { end: true },
    ] },
    { set: 'calavero.oil_can_lent' },
    { give: 'calavero.oil_can' },
    { noteDone: 'calavero.note.oil' },
    { by: 'calavero.aldo', say: 'Come in, come in. Do not trust the time. Forty-two clocks, and every one is four minutes twelve seconds slow.' },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'calavero.aldo', say: 'I have checked each gear. It is not the gears. Someone has stolen four minutes out of the bay.' },
    { sfx: 'pickup' },
    { by: 'calavero.aldo', say: 'You have a squeak to see to? Take my oil can. Only keep it away from the barber. His magnets are terrible gossips.' },
  ],
  // A first glimmer only: the recognition itself belongs to PZL-201 in M3. Cheryl keeps the
  // item, and the ordinary talk follows, so showing him something never hides the oil can.
  'calavero.aldo.meridian': [
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.aldo', say: 'Meridian. Eighteen sixty-six. Now where have I seen that stamp? Give me a moment, signora. I am four minutes behind.' },
    { run: 'calavero.aldo.talk' },
  ],

  'calavero.barber.talk': [
    { if: { flag: 'calavero.coil_taken' }, then: [
      { by: 'calavero.barber', say: 'Look! They go where I point them! Though I still blame the tonic.' },
      { end: true },
    ] },
    { set: 'calavero.coil_taken' },
    { give: 'calavero.copper_coil' },
    { by: 'calavero.barber', say: "Sit, sit! No, don't sit, the scissors are in a mood." },
    { by: 'calavero.barber', say: "It's this Milanese tonic. Excessive dietary iron. Or it's that cursed coil in my radio." },
    { anim: 'cheryl', play: 'hands_on_hips', ticks: 30 },
    { sfx: 'pickup' },
    { by: 'calavero.barber', say: 'Take it! Take it before my clippers shave the doorframe!' },
  ],

  'calavero.clock_wall.look': [
    { say: 'Forty-two meticulously maintained timepieces, all agreeing it is 3:14 when my wristwatch reads 3:18:12. Either every mainspring went on strike together, or gravity is having a mood.' },
  ],
  'calavero.clock_bench.look': [
    { say: 'Every tool square to the edge of the bench. I could retire here.' },
  ],
  'calavero.barber_mirror.look': [
    { if: { flag: 'calavero.coil_taken' }, then: [
      { say: 'The scissors are resting. One pair still twitches in its sleep.' },
    ], else: [
      { note: 'calavero.note.coil' },
      { say: "Every pair of shears on the shelf is pointing at the radio with religious conviction. Good thing I wasn't planning on a trim." },
    ] },
  ],
  'calavero.archive_door.look': [
    { say: 'MUNICIPAL RECORDS ANNEX, 1866. Locked, naturally. Nothing guards a secret like a filing system.' },
  ],
  'calavero.drain_arch.look': [
    { say: 'A storm drain with a machined bronze frame and a deadbolt on the inside. That is a lot of door for some rain.' },
  ],
};
