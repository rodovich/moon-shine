// A small made-up world for engine tests. It mirrors the shapes of the real Act 0
// puzzle (overlapping parts, reach points, a two-part latch) without depending on it.

const tile = (c, r) => [c * 16 + 8, r * 16 + 8];
const at = (c, r) => ({ x: c * 16 + 8, y: r * 16 + 8 });

// 30x18 tiles, so it scrolls both ways. The far-right pocket is sealed off.
const YARD = [
  '##############################',
  '#..........................#.#',
  '#..........................#.#',
  '#..........................###',
  '#......#####.................#',
  '#..........#.................#',
  '#..........#.................#',
  '#......#####.................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '##############################',
];

const HALL = [
  '##########',
  '#........#',
  '#........#',
  '#........#',
  '##########',
];

const RECHECK = {
  if: { all: [{ flag: 'lab.lock_open' }, { flag: 'lab.basin_filled' }] },
  then: [{ set: 'lab.unlatched' }, { say: 'The latch moved.' }],
};

/** A fresh copy each call, so a test may alter it before createWorld. */
export const testContent = () => ({
  start: { room: 'lab.yard', spawn: 'start', notebook: ['lab.note.drink'] },
  tilesets: { lab: { floor: { solid: false }, wall: { solid: true }, ledge: { solid: '1100' } } },
  verticalSliceEnd: { flag: 'lab.done', camera: [328, 280] },
  rooms: {
    'lab.yard': {
      name: 'The Yard',
      tileset: 'lab',
      music: 'music.yard',
      legend: { '.': 'floor', '#': 'wall', '=': 'ledge' },
      ground: YARD,
      spawns: {
        start: { ...at(4, 10), facing: 'up' },
        from_hall: { ...at(20, 15), facing: 'up' },
      },
      doors: [
        { id: 'lab.yard.hall_door', rect: [20 * 16, 17 * 16, 16, 16], to: 'lab.hall', spawn: 'south',
          when: { flag: 'lab.hall_open' }, blocked: 'lab.hall.locked' },
      ],
      entities: [
        { id: 'lab.yard.sign', name: 'sign', sprite: 'sign', ...at(4, 8), solid: true, interact: 'lab.sign.look' },
        { id: 'lab.yard.plug', name: 'plug', sprite: 'plug', ...at(8, 12), reach: [tile(8, 13)],
          interact: 'lab.plug.get', when: { not: { flag: 'lab.got_plug' } } },
        { id: 'lab.yard.can', name: 'can', sprite: 'can', ...at(10, 12), reach: [tile(10, 13)],
          interact: 'lab.can.get', when: { not: { flag: 'lab.got_can' } } },
        { id: 'lab.yard.tap', name: 'tap', sprite: 'tap', ...at(27, 9), solid: true, reach: [tile(26, 9)],
          interact: 'lab.tap.look', use: { 'lab.can': 'lab.tap.fill' } },
        // The basin and its drain share an anchor and differ by hit region and reach.
        { id: 'lab.yard.basin', name: 'basin', sprite: 'basin', ...at(14, 10), solid: true, reach: [tile(13, 10)],
          hitRect: [14 * 16, 10 * 16 - 8, 16, 14], interact: 'lab.basin.look',
          use: { 'lab.can': 'lab.basin.pour', 'lab.plug': 'lab.drain.plug' },
          spriteStates: [
            { when: { flag: 'lab.basin_filled' }, sprite: 'basin_full' },
            { when: { flag: 'lab.plugged' }, sprite: 'basin_plugged' },
          ] },
        { id: 'lab.yard.drain', name: 'drain', sprite: 'drain', ...at(14, 10), reach: [tile(14, 11)],
          hitRect: [14 * 16 + 4, 10 * 16 + 6, 8, 10], interact: 'lab.drain.look',
          use: { 'lab.can': 'lab.basin.pour', 'lab.plug': 'lab.drain.plug' } },
        { id: 'lab.yard.box', name: 'box', sprite: 'box', x: 22 * 16, y: 12 * 16 + 8, w: 32, solid: true,
          reach: [tile(21, 11)], interact: 'lab.box.open', use: { 'lab.key': 'lab.lock.open' } },
        { id: 'lab.yard.lock', name: 'padlock', sprite: 'lock', ...at(22, 12), reach: [tile(22, 11)],
          hitRect: [22 * 16 + 4, 12 * 16, 8, 8], interact: 'lab.lock.look', use: { 'lab.key': 'lab.lock.open' },
          when: { not: { flag: 'lab.lock_open' } } },
      ],
      triggers: [
        { id: 'lab.yard.corner_seen', rect: [16, 15 * 16, 32, 32], once: true, run: 'lab.corner' },
      ],
      variants: { changed: { music: 'music.uneasy' } },
    },
    'lab.hall': {
      name: 'The Hall',
      tileset: 'lab',
      music: 'music.hall',
      legend: { '.': 'floor', '#': 'wall' },
      ground: HALL,
      spawns: { south: { ...at(5, 3), facing: 'up' } },
      doors: [{ id: 'lab.hall.yard_door', rect: [5 * 16, 4 * 16, 16, 16], to: 'lab.yard', spawn: 'from_hall' }],
      entities: [],
    },
  },
  npcs: {
    'lab.pat': { name: 'Pat', portrait: 'pat', voice: 'low', sprite: 'pat', room: 'lab.hall', ...at(3, 2),
      facing: 'down', interact: 'lab.pat.talk', useAny: 'lab.pat.refuse' },
  },
  items: {
    'lab.plug': { name: 'Plug', icon: 'plug', look: 'Rubber.' },
    'lab.can': { name: 'Can', icon: 'can', look: 'Empty.',
      states: [{ when: { flag: 'lab.can_full' }, look: 'Full of water.', icon: 'can_full' }] },
    'lab.key': { name: 'Key', icon: 'key', look: 'Brass.' },
    'lab.wire': { name: 'Wire', icon: 'wire', look: 'Bent.' },
    'lab.hook': { name: 'Hook', icon: 'hook', look: 'Sharp.' },
  },
  combinations: [{ a: 'lab.wire', b: 'lab.hook', run: 'lab.make_key' }],
  controls: {
    'lab.dial': { default: 'left', domain: ['left', 'center', 'right'] },
    'lab.gauge_a': { default: 40, domain: { min: 0, max: 100 } },
    'lab.gauge_b': { default: 60, domain: { min: 0, max: 100 } },
  },
  notes: {
    'lab.note.drink': { text: 'Find the bottle and have a quiet drink.' },
    'lab.note.key': { text: 'There is a key somewhere.' },
  },
  scripts: {
    'lab.sign.look': [{ say: 'It says to mind the step.' }],
    'lab.plug.get': [{ give: 'lab.plug' }, { set: 'lab.got_plug' }, { say: 'A plug.' }],
    'lab.can.get': [{ give: 'lab.can' }, { set: 'lab.got_can' }, { say: 'A can.' }],
    'lab.tap.look': [{ say: 'It drips.' }],
    'lab.tap.fill': [{ set: 'lab.can_full' }, { say: 'Full.' }],
    'lab.basin.look': [{ say: 'A dry basin.' }],
    'lab.drain.look': [{ say: 'An open drain.' }],
    'lab.drain.plug': [{ take: 'lab.plug' }, { set: 'lab.plugged' }, { say: 'It fits.' }],
    'lab.basin.pour': [
      { if: { not: { flag: 'lab.can_full' } }, then: [{ say: 'The can is empty.' }, { end: true, success: false }] },
      { unset: 'lab.can_full' },
      { if: { flag: 'lab.plugged' },
        then: [{ set: 'lab.basin_filled' }, { say: 'It holds.' }, { run: 'lab.recheck' }],
        else: [{ say: 'It all ran out.' }] },
    ],
    'lab.lock.look': [{ say: 'A padlock.' }],
    'lab.lock.open': [{ take: 'lab.key' }, { set: 'lab.lock_open' }, { say: 'Click.' }, { run: 'lab.recheck' }],
    'lab.recheck': [RECHECK],
    'lab.box.open': [
      { if: { not: { flag: 'lab.unlatched' } }, then: [{ say: 'Still shut.' }, { end: true }] },
      { camera: [22 * 16, 12 * 16], ticks: 60 },
      { overlay: 'bottle_reveal', ticks: 60 },
      { shake: 0.5, ticks: 90, async: true },
      { overlay: 'shaft_view', ticks: 180 },
      { overlay: null },
      { say: 'So much for a quiet afternoon.', ticks: 30 },
      { camera: null, ticks: 60 },
      { set: 'lab.done' },
      { noteDone: 'lab.note.drink' },
    ],
    'lab.hall.locked': [{ say: 'Locked.' }],
    'lab.corner': [{ say: 'A corner.' }],
    'lab.pat.talk': [
      { say: 'Tea or coffee?', by: 'lab.pat' },
      { choice: [
        { text: '(Tea)', then: [{ set: 'lab.drink', value: 'tea' }, { say: 'Good.', by: 'lab.pat' }] },
        { text: '(Coffee)', then: [{ set: 'lab.drink', value: 'coffee' }] },
        { text: '(Wine)', when: { flag: 'lab.done' }, then: [] },
        { text: '(Leave)', cancel: true, then: [{ end: true }] },
      ] },
      { set: 'lab.pat_met' },
    ],
    'lab.pat.refuse': [{ say: 'No, thank you.', by: 'lab.pat' }],
    'lab.make_key': [{ take: 'lab.wire' }, { take: 'lab.hook' }, { give: 'lab.key' }, { say: 'A key, near enough.' }],
  },
});
