// R03 Mosaic Sun-Dial Plaza: docs/ACT-1.md sections 4.3, 7, 9.4 and 9.5.
// The named speaker calavero.bellini_named lives in ../shared.js.
import { at, walker } from '../shared.js';

export const entities = [
  {
    // No sprite: the medallion is the middle of the plaza_mosaic tile art.
    id: 'calavero.city.quartz_medallion', name: 'Quartz medallion',
    x: 1256, y: 632, solid: false, reach: [[1256, 664]],
    interact: 'calavero.quartz_medallion.look', useAny: 'calavero.quartz_medallion.look',
  },
  {
    // Overhead, so only its west edge can be examined. The ground beneath stays clickable.
    id: 'calavero.city.plaza_awning', name: 'Awning',
    x: 1256, y: 558, footprint: [1184, 544, 16, 16], hitRect: [1184, 536, 16, 24],
    solid: false, high: true, reach: [[1176, 552]], sprite: 'plaza_awning',
    interact: 'calavero.plaza_awning.look', useAny: 'calavero.plaza_awning.look',
  },
  {
    id: 'calavero.city.awning_crank', name: 'Awning crank',
    x: 1352, y: 552, solid: true, reach: [[1352, 568], [1368, 552]], sprite: 'awning_crank',
    interact: 'calavero.awning_crank.look', useAny: 'calavero.awning_crank.look',
  },
  {
    id: 'calavero.city.cafe_table_a', name: 'Cafe table',
    x: 1384, y: 616, solid: true, sprite: 'cafe_table_a',
    interact: 'calavero.cafe_table.look', useAny: 'calavero.cafe_table.look',
  },
  {
    id: 'calavero.city.cafe_table_b', name: 'Cafe table',
    x: 1416, y: 664, solid: true, sprite: 'cafe_table_b',
    interact: 'calavero.cafe_table.look', useAny: 'calavero.cafe_table.look',
  },
  {
    id: 'calavero.city.tourist_bench', name: 'Bench',
    x: 1336, y: 648, solid: true, sprite: 'tourist_bench',
    interact: 'calavero.tourist_bench.look', useAny: 'calavero.tourist_bench.look',
  },
  {
    id: 'calavero.city.wax_kiosk', name: 'Polish kiosk',
    x: 1112, y: 584, solid: true, reach: [[1112, 600], [1128, 584]], sprite: 'wax_kiosk',
    interact: 'calavero.wax_kiosk.look', useAny: 'calavero.wax_kiosk.look',
  },
  {
    // No sprite: the rail is the east parapet tile.
    id: 'calavero.city.plaza_rail', name: 'Sea rail', verb: 'Look over',
    x: 1480, y: 632, solid: true, reach: [[1464, 632]],
    interact: 'calavero.plaza_rail.look', useAny: 'calavero.plaza_rail.look',
  },
  {
    id: 'calavero.city.stroller_couple', x: 1128, y: 552, facing: 'right', solid: false, sprite: 'walker_couple',
    routine: [
      { wait: 150 },
      { to: [1400, 552], speed: 0.5 }, { wait: 180 },
      { to: [1432, 696], speed: 0.5 }, { face: 'right' }, { wait: 300 },
      { to: [1352, 728], speed: 0.5 }, { wait: 120 },
      { to: [1176, 712], speed: 0.5 }, { wait: 210 },
      { to: [1128, 552], speed: 0.5 }, { wait: 90 },
    ],
  },
  walker('cafe_priest', 'walker_priest', [[83, 44], [86, 42], [88, 38], [85, 36]], { pause: 136 }),
  { id: 'calavero.city.cafe_chair_north', sprite: 'cafe_chair', ...at(85, 38), solid: true },
  { id: 'calavero.city.cafe_chair_south', sprite: 'cafe_chair', ...at(87, 41), solid: true },
  // Its pole rises just behind table B, so the canopy shades the table without hiding it.
  { id: 'calavero.city.cafe_parasol', sprite: 'striped_parasol', x: 1416, y: 650, footprint: [1408, 640, 16, 16], solid: true },
  { id: 'calavero.city.plaza_flowers', sprite: 'flower_planter', ...at(72, 44), solid: true },
];

export const triggers = [];

// An NPC's registry name labels the dialog box. The prompt needs a shorter one, which only
// a sprite state can give it, so this one always applies.
const ALWAYS = { all: [] };

export const npcs = {
  'calavero.bellini': {
    name: 'The Municipal Inspector', portrait: 'bellini', voice: { wave: 'pulse', pitch: 262, speed: 1.15 },
    room: 'calavero.city', x: 1304, y: 584, facing: 'down', solid: true, sprite: 'npc_bellini',
    spriteStates: [
      { when: { flag: 'calavero.bellini_named' }, name: 'Bellini' },
      { when: ALWAYS, name: 'Inspector' },
    ],
    interact: 'calavero.bellini.talk', useAny: 'calavero.bellini.talk',
    routine: [{ face: 'down' }, { wait: 170 }, { face: 'left' }, { wait: 60 }, { face: 'down' }, { wait: 90 }],
  },
  'calavero.waiter': {
    name: 'Overheated Cafe Waiter', portrait: 'waiter', voice: { wave: 'sine', pitch: 415, speed: 1.3 },
    room: 'calavero.city', x: 1400, y: 584, facing: 'left', solid: true, sprite: 'npc_waiter',
    spriteStates: [{ when: ALWAYS, name: 'Waiter' }],
    interact: 'calavero.waiter.talk', useAny: 'calavero.waiter.talk',
    routine: [{ wait: 190 }, { face: 'up' }, { wait: 50 }, { face: 'left' }],
  },
  'calavero.tile_polisher': {
    name: 'Sweaty Tile-Polisher', portrait: 'tile_polisher', voice: { wave: 'triangle', pitch: 247, speed: 0.95 },
    room: 'calavero.city', x: 1208, y: 680, facing: 'up', solid: true, sprite: 'npc_tile_polisher',
    spriteStates: [{ when: ALWAYS, name: 'Tile-Polisher' }],
    interact: 'calavero.tile_polisher.talk', useAny: 'calavero.tile_polisher.talk',
    routine: [{ wait: 230 }, { face: 'left' }, { wait: 30 }, { face: 'up' }],
  },
  'calavero.tourist': {
    name: 'Sunburnt Tourist', portrait: 'tourist', voice: { wave: 'sine', pitch: 523, speed: 1.2 },
    room: 'calavero.city', x: 1320, y: 648, facing: 'left', solid: true, sprite: 'npc_tourist',
    spriteStates: [{ when: ALWAYS, name: 'Tourist' }],
    interact: 'calavero.tourist.talk', useAny: 'calavero.tourist.talk',
    routine: [{ wait: 160 }, { face: 'down' }, { wait: 110 }, { face: 'left' }],
  },
};

export const items = {};

export const scripts = {
  'calavero.bellini.talk': [
    { if: { flag: 'calavero.bellini_named' }, then: [
      { by: 'calavero.bellini_named', say: 'I see you looking at that crank, madam. The crank sees you too.' },
    ], else: [
      { set: 'calavero.bellini_named' },
      { by: 'calavero.bellini', say: 'Halt! Step back from the municipal awning crank, madam!' },
      { by: 'calavero.bellini_named', say: 'Inspector Corrado Bellini, Senior Office of Heritage and Civic Order! That canopy is protected under the Summer Comfort Ordinance.' },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.bellini_named', say: 'We cannot have sunstroke. We have a rating.' },
    ] },
  ],
  // He gets there first, whoever reaches for it.
  'calavero.awning_crank.look': [{ run: 'calavero.bellini.talk' }],
  'calavero.waiter.talk': [
    { by: 'calavero.waiter', say: 'Touch that crank and he fines me half my tips! Only an older bylaw could budge that man, and who reads those?' },
  ],
  'calavero.tile_polisher.talk': [
    { by: 'calavero.tile_polisher', say: "That awning ruins my glaze cure! No sun, no shine. And my wax tin keeps wandering off. Aggressive dew, that's what it is." },
  ],
  'calavero.tourist.talk': [
    { by: 'calavero.tourist', say: "Excuse me, when does the famous Sidewalk Hum start? My guidebook doesn't list hours!" },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { by: 'calavero.tourist', say: 'Wonderful. So authentic!' },
  ],

  'calavero.quartz_medallion.look': [
    { say: "Cobalt glaze, gold leaf, and... wait. Those center wedges aren't marble, they're optical-grade ground quartz. Somebody put a telescope lens in the sidewalk and charged the town for a patio." },
  ],
  'calavero.plaza_awning.look': [
    { say: 'Striped canvas, nine paces wide, parked squarely over a sun-dial. I seem to be the only one who finds that odd.' },
  ],
  'calavero.cafe_table.look': [
    { say: 'The espresso has rings in it. So has the saucer.' },
  ],
  'calavero.tourist_bench.look': [
    { say: 'Bolted down, right where the awning crank would swing. Somebody did not check clearances.' },
  ],
  'calavero.wax_kiosk.look': [
    { say: 'A tin of brass polish is crossing the counter on its own. It has nearly made it.' },
  ],
  // Aimed low, so that the dialog box does not cover the pier head.
  'calavero.plaza_rail.look': [
    { camera: [1024, 1040], ticks: 60 },
    { say: 'One red pier, four boats, and a man asleep against the machinery.', ticks: 90 },
    { camera: null, ticks: 60 },
  ],
};

export const notes = {};
