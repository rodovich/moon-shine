// R04 Bell-Tower Alley and the Sea-Beacon: docs/ACT-1.md sections 4.4, 7, 9.3 and 9.5.
// Items, notes and the named speaker calavero.nina_named live in ../shared.js.
import { passerby } from '../passersby.js';
import { BY_DAY, SEEKS_VIEW, afterChange, afterSaved, at, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    id: 'calavero.city.humming_flagstone', name: 'Humming flagstone',
    x: 1288, y: 200, solid: false, reach: [[1272, 200]], sprite: 'humming_flagstone',
    spriteStates: [{ when: { flag: 'calavero.felt_mat_placed' }, sprite: 'humming_flagstone_matted', name: 'Quiet flagstone' }],
    interact: 'calavero.humming_flagstone.look',
    use: {
      'calavero.felt_mat': 'calavero.humming_flagstone.muffle',
      'calavero.cork_pads': 'calavero.humming_flagstone.cork',
    },
  },
  {
    // The steps to the forecourt only. The piazza and the alley south stay open.
    id: 'calavero.city.terriers', name: 'Three terriers',
    x: 1312, y: 208, footprint: [1296, 192, 32, 32], solid: true, reach: [[1288, 216]],
    sprite: 'terriers', when: { not: { flag: 'calavero.felt_mat_placed' } },
    interact: 'calavero.terriers.look',
    use: {
      'calavero.felt_mat': 'calavero.humming_flagstone.muffle',
      'calavero.cork_pads': 'calavero.humming_flagstone.cork',
    },
  },
  {
    id: 'calavero.city.terriers_resting',
    x: 1224, y: 232, footprint: [1208, 224, 32, 16], solid: true,
    sprite: 'terriers_resting', when: { flag: 'calavero.felt_mat_placed' },
  },

  // The doors share the tower's y and sort after it by id, so they are drawn on its face.
  { id: 'calavero.city.bell_tower', x: 1392, y: 160, solid: false, sprite: 'bell_tower' },
  {
    id: 'calavero.city.tower_door', name: 'Tower door',
    x: 1392, y: 160, footprint: [1376, 144, 32, 16], solid: true, reach: [[1384, 168], [1400, 168]],
    sprite: 'tower_door', when: { not: { flag: 'calavero.p2_tower_chute_open' } },
    interact: 'calavero.tower_door.look',
  },
  {
    // An entity with a choice rather than a door, so nobody falls in by brushing past. After the
    // Change it is also the way up to calavero.belfry.
    id: 'calavero.city.p2_chute', name: 'Brass chute',
    x: 1392, y: 160, footprint: [1376, 144, 32, 16], solid: true, reach: [[1384, 168], [1400, 168]],
    sprite: 'p2_chute', when: { flag: 'calavero.p2_tower_chute_open' },
    spriteStates: [
      { when: { phase: 'changed' }, name: 'Tower door', verb: 'Enter' },
      { when: { phase: 'saved' }, name: 'Tower door', sprite: 'tower_door_shh' },
    ],
    interact: 'calavero.p2_chute.use', useAny: 'calavero.p2_chute.use',
  },
  {
    id: 'calavero.city.tower_plaque', name: 'Tower plaque', verb: 'Read',
    x: 1360, y: 150, footprint: [1352, 144, 16, 16], hitRect: [1351, 139, 18, 20],
    solid: true, reach: [[1360, 168]], sprite: 'tower_plaque',
    interact: 'calavero.tower_plaque.look',
  },
  { id: 'calavero.city.tower_pigeons', x: 1376, y: 96, solid: false, high: true, sprite: 'tower_pigeons' },
  { id: 'calavero.city.tower_windsock', x: 1424, y: 64, solid: false, high: true, sprite: 'tower_windsock' },

  {
    id: 'calavero.city.stroller_priest', when: BY_DAY, x: 1112, y: 184, facing: 'down', sprite: 'walker_priest',
    ...passerby('stroller_priest'),
    routine: [
      { wait: 210 },
      { to: tile(74, 27), speed: 0.5 }, { wait: 90 },
      { to: [1192, 536], speed: 0.5 }, { face: 'down' }, { wait: 240 },
      { to: [1048, 568], speed: 0.5 }, { wait: 120 },
      { to: [1048, 536], speed: 0.5 }, { wait: 180 },
      { to: [1144, 328], speed: 0.5 }, { wait: 90 },
      { to: [1112, 184], speed: 0.5 }, { face: 'right' }, { wait: 270 },
    ],
  },
  walker('bell_porter', 'walker_porter', [[75, 10], [77, 11], [75, 14], [72, 15]], { pause: 101 }),
  { id: 'calavero.city.bell_bench', sprite: 'stone_bench', ...at(70, 14), solid: true },
  { id: 'calavero.city.bell_olive', sprite: 'olive_urn', ...at(79, 10), solid: true },
  // In the corner by the north wall, clear of the dog-walker: any nearer and it hides her or her dogs.
  { id: 'calavero.city.bell_lantern', sprite: 'wall_lantern', ...at(76, 9), solid: true },
];

export const changedEntities = [
  {
    // Up in the belfry, and examined from the foot of the tower.
    id: 'calavero.city.tower_shutter', name: 'Belfry shutter',
    x: 1392, y: 76, footprint: [1408, 144, 16, 16], hitRect: [1376, 62, 32, 28], reach: [tile(88, 10)],
    solid: false, high: true, sprite: 'p5_grate_open',
    interact: 'calavero.tower_shutter.look',
  },
];

export const triggers = [];

// An NPC's registry name labels the dialog box. The prompt needs a shorter one, which only
// a sprite state can give it, so this one always applies.
const ALWAYS = { all: [] };

export const npcs = {
  'calavero.dog_walker': {
    name: 'Suspicious Dog-Walker', portrait: 'dog_walker', voice: 'dog_walker',
    // Against the south wall, a tile clear of the way from the piazza to the foot of the steps.
    room: 'calavero.city', x: 1256, y: 232, facing: 'right', solid: true, sprite: 'npc_dog_walker',
    spriteStates: [
      {
        when: { flag: 'calavero.felt_mat_placed' }, name: 'Dog-Walker', facing: 'left',
        routine: [{ wait: 220 }, { face: 'down' }, { wait: 60 }, { face: 'left' }],
      },
      { when: ALWAYS, name: 'Dog-Walker' },
    ],
    interact: 'calavero.dog_walker.talk',
    use: {
      'calavero.felt_mat': 'calavero.humming_flagstone.muffle',
      'calavero.cork_pads': 'calavero.humming_flagstone.cork',
    },
    useAny: 'calavero.dog_walker.talk',
    routine: [{ wait: 220 }, { face: 'up' }, { wait: 60 }, { face: 'right' }],
  },
  'calavero.nina': {
    name: 'The Bell-Tower Girl', portrait: 'nina', voice: 'nina',
    room: 'calavero.city', x: 1368, y: 184, facing: 'left', solid: true, sprite: 'npc_nina',
    spriteStates: [
      { when: { flag: 'calavero.p2_tower_chute_open' }, name: 'Nina' },
      { when: ALWAYS, name: 'Bell-Tower Girl' },
    ],
    interact: 'calavero.nina.talk',
    use: { 'calavero.copper_coil': 'calavero.nina.coil' },
    routine: [{ face: 'down' }, { wait: 180 }, { face: 'left' }, { wait: 80 }, { face: 'right' }, { wait: 80 }],
  },
};

export const items = {};

const NO_VIEWS_HERE = "A VIEW? This is a LISTENING post, lady. Go ask the man who polishes the sun-dial in the plaza. He's got a VIEW about everything.";

const NOTICED = 'calavero.flagstone_noticed';
/** The mat and a wrong idea, at the stone, the dogs or their walker. Not at the first of the three she comes to. */
const offerMat = (verb) => ({ if: { flag: NOTICED }, then: [
  offerItem('calavero.felt_mat', `(${verb} felt mat)`, 'calavero.humming_flagstone.muffle', { others: [
    { item: 'calavero.cork_pads', text: `(${verb} cork pads)`, run: 'calavero.humming_flagstone.cork' },
  ] }),
], else: [{ set: NOTICED }] });

export const scripts = {
  'calavero.humming_flagstone.look': [
    afterSaved({ say: 'One paving stone under one mat, neither of them humming. I leave the mat. The terriers have got used to it.' }),
    afterChange(
      { say: 'The mat is still in place. The stone underneath has stopped humming, which I find I like less.' },
    ),
    { if: { flag: 'calavero.felt_mat_placed' }, then: [
      { say: 'Not a murmur. The mat has earned its keep.' },
    ], else: [
      { note: 'calavero.note.terriers' },
      { sfx: 'stone_hum' },
      { say: 'One paving stone, humming. The gravel on it is walking in circles. Something thick would settle it.' },
      offerMat('Lay down'),
    ] },
  ],
  'calavero.humming_flagstone.cork': [
    { if: { flag: 'calavero.felt_mat_placed' }, then: [
      { say: 'The mat has it in hand. The cork can go and be useful to something smaller.' },
      { end: true, success: false },
    ] },
    { note: 'calavero.note.terriers' },
    { say: 'Right idea, wrong size. A few thin cork rounds under that whole roaring flagstone would be crumbs by supper. It wants something thick and heavy.' },
    { end: true, success: false },
  ],
  'calavero.humming_flagstone.muffle': [
    { take: 'calavero.felt_mat' },
    { set: 'calavero.felt_mat_placed' },
    { face: 'calavero.dog_walker', dir: 'left' },
    { noteDone: 'calavero.note.terriers' },
    { sfx: 'mat_thud' },
    { wait: 18 },
    { sfx: 'puzzle_solve' },
    { say: 'The hum goes out like a lamp.' },
    { by: 'calavero.dog_walker', say: "Barnaby! He's walking! At last, somebody in this town understands underfloor manners!" },
  ],
  'calavero.terriers.look': [
    { note: 'calavero.note.terriers' },
    { say: 'Three terriers, one opinion. They are looking at that flagstone the way I look at a time-share.' },
    offerMat('Lay down'),
  ],
  'calavero.dog_walker.talk': [
    afterSaved(
      { by: 'calavero.dog_walker', say: 'Finally, a town with decent underfoot manners! Barnaby trotted the whole length of the alley without a single critique.' },
    ),
    afterChange(
      { by: 'calavero.dog_walker', say: 'You see? I TOLD the council this alley lacked structural poise!' },
      { by: 'calavero.dog_walker', say: 'Barnaby has been lying down in protest since lunchtime. He is never wrong about masonry.' },
    ),
    { if: { flag: 'calavero.felt_mat_placed' }, then: [
      { by: 'calavero.dog_walker', say: "They've gone to sit in the sun. They so rarely approve of anything." },
    ], else: [
      { note: 'calavero.note.terriers' },
      { by: 'calavero.dog_walker', say: "Look at Barnaby's ears! He simply cannot abide sloppy masonry." },
      { by: 'calavero.dog_walker', say: "They'll not cross that stone, and I'll not drag them. A good thick pad over the dreadful thing might settle their paws." },
      offerMat('Offer'),
    ] },
  ],

  'calavero.nina.talk': [
    afterSaved(
      { say: 'She has her tin can pressed to the cobbles and one finger in the air.' },
      { by: 'calavero.nina_named', say: 'Shh... hear that? Nothing. The mechanical whale went back to sleep. I think he just got bored. Good listening, First Mate.' },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { by: 'calavero.nina_named', say: "And if anybody says 'hydraulics' to me, I'm not listening. I KNOW a snore when I hear one." },
    ),
    afterChange(
      { note: 'calavero.note.belfry' },
      { if: { not: { flag: 'calavero.nina_whale_news' } }, then: [
        { set: 'calavero.nina_whale_news' },
        { by: 'calavero.nina_named', say: "He's AWAKE! Lady, did you feel him roll over? He drank the WHOLE HARBOR!" },
        { anim: 'cheryl', play: 'nod', ticks: 30 },
        { by: 'calavero.nina_named', say: "And the big shutter up top opened all by itself! I'm writing it down. 'Whale. Very thirsty. Not cross with us.'" },
      ] },
      { if: { flag: 'calavero.beam_b_locked' }, then: [
        { by: 'calavero.nina_named', mood: 'grin', say: "You got the light right down his blowhole, First Mate! He LOVED it!" },
      ], else: [
        { by: 'calavero.nina_named', say: "The stairs go all the way up now. There's a speaking tube at the top. You turn the mirror, First Mate, and I'll shout where it's pointing!" },
      ] },
    ),
    { if: { all: [SEEKS_VIEW, { flag: 'calavero.met_nina' }] }, then: [
      // She has given her name by the time the tower is open.
      { if: { flag: 'calavero.p2_tower_chute_open' }, then: [
        { by: 'calavero.nina_named', say: NO_VIEWS_HERE },
      ], else: [
        { by: 'calavero.nina', say: NO_VIEWS_HERE },
      ] },
    ] },
    { if: { flag: 'calavero.p2_tower_chute_open' }, then: [
      { by: 'calavero.nina_named', say: "Don't wake the whale, lady. Just poke its ribs gently." },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_nina' }, then: [
      { by: 'calavero.nina', say: "I'm still listening. Have you found a copper coil?" },
      offerItem('calavero.copper_coil', '(Hold up copper coil)', 'calavero.nina.coil', { others: [
        { item: 'selenostat.gear_tooth', text: '(Hold up gear tooth)', by: 'calavero.nina', say: "That's a TOOTH! He's lost a TOOTH! Don't show anyone. He'll be embarrassed." },
        { item: 'calavero.oil_can', text: '(Hold up oil can)', by: 'calavero.nina', say: "Lady. You can't bring OIL to a WHALE. That's really rude." },
        { item: 'calavero.anise_breadcrumbs', text: '(Hold up anise crumbs)', by: 'calavero.nina', say: "That's pigeon food. This is a WHALE post. Pigeons are two streets that way." },
        { item: 'calavero.meridian_brass_weight', text: '(Hold up brass weight)', by: 'calavero.nina', say: "That's just heavy. A coil has to go ROUND and ROUND, or the listening falls out." },
      ] }),
    ], else: [
      { run: 'calavero.nina.introduce' },
    ] },
  ],
  'calavero.nina.introduce': [
    { if: { not: { flag: 'calavero.met_nina' } }, then: [
      { set: 'calavero.met_nina' },
      { note: 'calavero.note.coil' },
      { by: 'calavero.nina', say: "Hey! Watch where you put your sensible shoes! You're on my acoustic perimeter!" },
      { by: 'calavero.nina', say: "This is a sea-monster listening post. Nobody goes in, not without a proper copper coil. The barber's got one in his radio and he HATES it." },
    ] },
  ],
  'calavero.nina.coil': [
    { run: 'calavero.nina.introduce' },
    { take: 'calavero.copper_coil' },
    { set: 'calavero.p2_tower_chute_open' },
    { noteDone: 'calavero.note.coil' },
    { sfx: 'pickup' },
    { by: 'calavero.nina', say: 'Whoa. Is that real triple-wound copper? Hand it here, let me clip it on the sardine can...' },
    // The renderer draws three rings for this animation, so the thump reads without sound.
    { sfx: 'whale_thump' },
    { anim: 'calavero.nina', play: 'pulse_rings', ticks: 60 },
    { by: 'calavero.nina', mood: 'grin', say: "Thump, thump, HISS! See? I KNEW it! They all say it's pure moonshine, but there's a giant clockwork whale under the cobbles and its stomach's upset!" },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { sfx: 'puzzle_solve' },
    { by: 'calavero.nina_named', mood: 'grin', say: "Name's Nina. You've got good quiet-spy energy. Tower's open. There's a slick brass slide inside, if you're brave." },
    { run: 'calavero.act1.check' },
  ],

  'calavero.tower_door.look': [
    { say: 'Locked, with a hand-lettered sign: DANGER, WHALE. It is the most honest notice in town.' },
  ],
  'calavero.p2_chute.use': [
    afterSaved({ say: 'The chute is quiet, and so are the stairs. There is a new sign on the door: SHH. WHALE.' }),
    { if: { phase: 'changed' }, then: [
      { note: 'calavero.note.belfry' },
      { say: 'A brass chute going down, and behind it a stone stair going up. There is cold moonlight on the top steps, where the belfry shutter has opened.' },
    ], else: [
      { say: 'A brass chute, greased with tallow and polished by falling weights. Down only, by the look of it.' },
    ] },
    { choice: [
      { text: '(Climb belfry stairs)', when: { phase: 'changed' }, then: [
        { sfx: 'door' },
        { fade: 1, ticks: 16 },
        { goto: 'calavero.belfry', spawn: 'from_r04' },
        { sfx: 'step_stair' },
        { fade: 0, ticks: 16 },
      ] },
      { text: '(Slide down)', then: [
        { run: 'selenostat.chute.slide' },
      ] },
      { text: '(Not yet)', cancel: true, then: [] },
    ] },
  ],
  'calavero.tower_shutter.look': [
    { if: { flag: 'calavero.beam_b_locked' }, then: [
      { say: 'Wide open, with a cyan light standing in it as steady as a candle in church. That was me. Well, me and Nina.' },
      { end: true },
    ] },
    { note: 'calavero.note.belfry' },
    { say: 'The big iron shutter up in the belfry has cranked itself wide open. There is a mirror behind it, turning a little, as if it were looking for somebody.' },
  ],
  'calavero.tower_plaque.look': [
    { say: 'SEA-BEACON, GIFT OF THE MERIDIAN COMMISSION, 1871. Generous people. They gave this town a remarkable number of holes.' },
  ],
};

export const notes = {};
