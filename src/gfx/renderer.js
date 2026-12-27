// Draws one frame from the game state. Reads state, never writes it.
//
// All work per frame depends on the 384x216 view, not on the size of the room:
// still layers are one cropped copy each, and animated cells and props are culled.
import { createSurface, VIEW_W, VIEW_H } from './surface.js';
import { PALETTES, RAMPS, UI, VAPOUR, paletteFor } from './palette.js';
import { ORGAN_PIT, STREET_GRATES, TILE, bakeRoom, brush, disc, dither, drawWaterCell, foliage, getTileAtlas, hash, paintOrganPit } from './tiles.js';
import { PILLAR, READOUT, REPEATER, SPRITES, SYMPTOMS, VERNIER, actorFrame, cherylFrame, drawSprite, getSpriteAtlas } from './sprites.js';
import { drawText, measureText } from './font.js';
import { drawBeaconsEye } from './beacons-eye.js';
import { CORE_RINGS } from '../engine/live-core.js';
import { settledBox } from '../engine/cold-box.js';
import { drawColdBox } from './cold-box.js';
import { drawLiveCore } from './live-core.js';
import { drawRestingSheets, drawTwoSheets } from './two-sheets.js';
import { SKYLINE_PALETTES, drawCalaveroSkyline, drawClockDial, drawConservatoryDome, drawTitle } from './title.js';
import { configureUI, drawMute, drawPanel, drawUI, fromTitle, holds, titleMenu, uiLayout } from './ui.js';

// --- Wiring --------------------------------------------------------------------
// The glue passes the engine's own query functions, so that what is drawn always
// matches what is simulated. The defaults let art be rendered with no engine.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const engine = {
  getRoom(world, id, phase) {
    const room = world.rooms[id];
    return room?.variants?.[phase] ? { ...room, ...room.variants[phase] } : room;
  },
  getVisibleEntities: (room, state, world) => (room.entities ?? []).filter((e) => holds(e.when, state, world)),
  cameraFor(state, world) {
    const room = engine.getRoom(world, state.currentRoom, state.cityPhase);
    const w = room.ground[0].length * TILE;
    const h = room.ground.length * TILE;
    const focus = state.camera ?? state.cheryl;
    const axis = (size, view, at) => (size <= view ? Math.floor((size - view) / 2) : clamp(Math.round(at - view / 2), 0, size - view));
    return { x: axis(w, VIEW_W, focus.x), y: axis(h, VIEW_H, focus.y) };
  },
  isOnStairs: () => false,
};

/**
 * Connect the renderer to the engine. Call once at boot:
 * `configureRenderer({ ...worldModule, layout: uiLayoutModule })`.
 */
export function configureRenderer({ getRoom, getVisibleEntities, cameraFor, isOnStairs, evaluateCondition, layout } = {}) {
  if (getRoom) engine.getRoom = getRoom;
  if (getVisibleEntities) engine.getVisibleEntities = getVisibleEntities;
  if (cameraFor) engine.cameraFor = cameraFor;
  if (isOnStairs) engine.isOnStairs = isOnStairs;
  configureUI({ ...layout, evaluateCondition });
}

/** Cosmetic state only. Losing it restarts the room/district banner and nothing else. */
export function createViewState() {
  return { muted: false, room: null, district: null, bannerName: null, bannerTick: 0, glides: {}, pressure: null };
}

/** How long the jolt from the shutter takes to run down the steps to the gate. */
const JOLT_TICKS = 40;

// --- Props -----------------------------------------------------------------------
// Each slug maps the state to what is drawn. `high` props hang above Cheryl's head.
const WIRE = { x0: 300, x1: 392, y: 64 };
const BASKET_REST = 54;
const BASKET_HOME = 80;
const BASKET_SLIDE_TICKS = 24;
const NEIGHBOR_X = 232;
// Bob, bob, look back for snacks, ruffle: one entry per 9 ticks.
const GULL_BEATS = [0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 3, 0, 3, 0, 0, 0, 1, 0, 0];

/** The animation playing on an entity and how long ago it began. */
function animOf(state, id) {
  const { anim = null, animTick = state.tick } = state.npcStates?.[id] ?? {};
  return { anim, age: state.tick - animTick };
}

// A washing line hides whoever is behind it, up to this far south of its anchor.
const LINE_BASE = 8;

/** Laundry and flags lift, hold and settle: four frames, unevenly timed. */
const sway = (tick) => [0, 1, 2, 3, 2, 1, 0, 0][Math.floor(tick / 13) % 8];

/** Only once the town has been saved: the thing that a prop's inspection text is smiling about. */
const onSavedNight = (state, prop) => (state.cityPhase === 'saved' ? [prop] : []);

const mirrorA = (state) => state.controls?.['selenostat.mirror_a'] ?? 'off';
const cityChanged = (state) => Boolean(state.cityPhase) && state.cityPhase !== 'normal';
const MIRROR_A = 'selenostat.u03.mirror_a';
/**
 * How far the daylight has got, 0..1 down Shaft A and then along to the relay. It is there already
 * except in the cutaway from the plaza, where beam_drop starts just before the picture does.
 */
function daylight(state) {
  const { anim, age } = animOf(state, MIRROR_A);
  if (anim !== 'beam_drop') return { shaft: 1, ray: 1 };
  return { shaft: clamp((age - 18) / 14, 0, 1), ray: clamp((age - 36) / 14, 0, 1) };
}
/** Shaft A's daylight is off the mirror and on its way to the relay: the awning is back and the mirror is turned to it. */
const relayBeam = (state) => !cityChanged(state) && Boolean(state.flags['calavero.awning_retracted']) && mirrorA(state) === 'aux'
  && daylight(state).ray > 0;
/** That light has arrived, or the relay has latched. */
const relayLive = (state) => flagged(state, 'selenostat.act2_aux_power_on') || (relayBeam(state) && daylight(state).ray === 1);
const CITY_CHANGE = 'selenostat.act2.great_city_change';
/** The lever is down from the moment its cutscene starts, some way before the phase flips. */
const leverPulled = (state) => cityChanged(state) || Boolean(state.script?.stack?.some((f) => f.id === CITY_CHANGE));

/**
 * How far the counterweights have fallen, 0..1. The cutscene's Wrongness starts with
 * the plunge, peaks at 0.55 and then holds at 0.25, so they land early and stay down.
 */
function weightDrop(state) {
  if (cityChanged(state)) return 1;
  return leverPulled(state) ? clamp((state.screen.wrongness ?? 0) / 0.24, 0, 1) ** 2 : 0;
}

const counterweight = ({ state }) => [{ name: 'counterweight', frame: Math.floor(weightDrop(state) * 5) }];
const INTERLOCKS = ['selenostat.act2_aux_power_on', 'selenostat.act2_telemetry_on', 'selenostat.act2_ballast_ready'];
// Lamp centres on the console, from its anchor.
const LAMP_X = [-20, 0, 20];
const LAMP_Y = -24;

const AWNING_CRANK = 'calavero.city.awning_crank';
const AWNING_AT = { x: 1256, y: 558 };
const CRANK_TICKS = 50; // the script retracts the awning this long after the crank starts
/** Ticks since the waiter took hold of the crank, or null when nobody is turning it. */
function crankAge(state) {
  const { anim, age } = animOf(state, AWNING_CRANK);
  return anim === 'crank_turn' && age >= 0 && age < CRANK_TICKS + 10 ? age : null;
}

const BELL_TICKS = 110;
/** Frame of the pier bell: a swing that dies away. */
function bellFrame({ anim, age }) {
  if (anim !== 'bell_swing' || age < 0 || age >= BELL_TICKS) return 0;
  const swing = Math.round(5 * Math.sin(age / 5) * (1 - age / BELL_TICKS));
  return swing >= 0 ? swing : 5 - swing;
}

/** Half a turn is where the clutch lets go, so the bar goes once round and then on to there. */
function capstanFrame({ anim, age }, pulled) {
  if (anim === 'capstan_turn' && age >= 0 && age < 48) return Math.floor(age / 4) % 8;
  return pulled ? 4 : 0;
}

const HATCH_TICKS = 48; // as long as the script gives hatch_rise
const HATCH_STEP = 3;
const AT_COLDBOX = 320; // west of this, Cheryl has left the cold-box and has the bottle with her

/**
 * Hatch No. 0 bringing the bottle up, then holding it in the mist. Once Cheryl has walked off
 * with the bottle the tray is empty. The engine ends the animation, and so shuts the box, with the script.
 */
function hatchRise(state, age) {
  const smoke = Math.floor(age / 8) % 4;
  if (state.cheryl.x < AT_COLDBOX) return { name: 'coldbox_hatch_empty', frame: smoke, shadow: 'large' };
  return { name: 'coldbox_hatch_rise', frame: age < HATCH_TICKS ? Math.floor(age / HATCH_STEP) : HATCH_TICKS / HATCH_STEP + smoke, shadow: 'large' };
}

/** Aground, each of the three skiffs has its own paint and its own way of lying. */
const aground = (paint) => () => [{ name: `skiff_aground_${paint}` }];
/** Afloat, before the Change and after it: each at her mooring off the wall, over where she will settle, in view of the quay. */
const moored = (paint, x, y, beat) => ({ state, tick }) => {
  const at = { x, y: y + Math.round(Math.sin((tick + beat) / 34)) };
  return [
    { name: `skiff_afloat_${paint}`, ...at },
    // Bella came home with a souvenir. Nobody but Cheryl would know what it means.
    ...(paint === 'bella' ? onSavedNight(state, { name: 'bella_kelp', ...at }) : []),
  ];
};

// The fourteen-second pulse that the machine sends up through the town, and how it shows in each phase.
const PULSE = 840;
/** The frame of a prop that shows the pulse by day, stands changed, and is itself again once the town is saved. */
const symptom = ({ state, tick }, { changed, saved }, byDay) => {
  if (state.cityPhase === 'saved') return saved + (Math.floor(tick / 48) % 2);
  return state.cityPhase === 'changed' ? changed : byDay(tick % PULSE);
};
const { clocks: CLOCKS, stools: STOOLS, oven: OVEN, bread: BREAD } = SYMPTOMS;
/** Handing over the cork pads sets this. The stools have not moved since. */
const STOOLS_CORKED = 'calavero.clapper_given';

const LOCKS = ['optical', 'acoustic', 'hydraulic'].map((lock) => `selenostat.act3_${lock}_locked`);
/** One bit for each flag that is set, the first lowest. */
const bits = (state, flags) => flags.reduce((sum, flag, i) => sum + (state.flags[flag] ? 1 << i : 0), 0);

/** How far something at the end of a jammed wire has been dragged along: two hard pulls, each of them lost again. */
const tugged = (age) => [0, 1, 2, 3, 3, 2, 0, -1, 0, 1, 2, 3, 2, 1, 0][Math.floor(age / 2)] ?? 0;

const PROPS = {
  // Her glass goes back on the letter once the box has had its way.
  porch_table_note: ({ flag }) => [{ name: flag('got_margo_glass') && !flag('act0_complete') ? 'porch_table_read' : 'porch_table', shadow: 'large' }],
  margo_glass: () => [],
  fig_planter: () => [{ name: 'fig_planter', shadow: 'large' }],
  pruning_shears: () => [{ name: 'shears_on_lip', lift: 1 }],
  neighbor: ({ state, tick }) => {
    // On the saved night she has something better to look at.
    if (state.cityPhase === 'saved') return [{ name: 'neighbor_wall_night', frame: [0, 1, 0, 2, 0, 3, 1][Math.floor(tick / 11) % 7] }];
    // Nosy: she watches Cheryl wherever she goes, and waves every few seconds.
    const beat = tick % 280;
    if (state.mode === 'play' && beat < 64) return [{ name: 'neighbor_wall', frame: 3 + (Math.floor(beat / 8) % 2) }];
    const away = state.cheryl.x - NEIGHBOR_X;
    return [{ name: 'neighbor_wall', frame: Math.abs(away) < 40 ? 0 : away < 0 ? 1 : 2 }];
  },
  parapet_gull: ({ state, tick }) => (state.cityPhase === 'saved'
    ? [{ name: 'parapet_gull_asleep' }]
    : [{ name: 'parapet_gull', frame: GULL_BEATS[Math.floor(tick / 9) % GULL_BEATS.length] }]),
  trellis_vine: ({ flag, entity, tick, anim }) => [
    { name: 'laundry_wire', x: entity.x + 4, y: entity.y - 10, frame: Math.floor(tick / 18), high: true },
    // Pulled at from the other end of the wire, it gives a little and holds on.
    { name: flag('pulley_freed') ? 'vine_cut' : 'vine_snag', x: entity.x + (anim.anim === 'tug' ? tugged(anim.age) : 0), high: true },
  ],
  laundry_pulley: ({ flag, anim, tick, entity }) => {
    const list = [{ name: 'pulley_post', shadow: 'small' }];
    const wireX = entity.x - (WIRE.x1 - WIRE.x0);
    const wireY = entity.y - 24;
    if (flag('got_cheryl_glass') && anim.anim !== 'basket_slide') list.push({ name: 'wire_basket_empty', x: wireX + BASKET_HOME, y: wireY + 1, high: true });
    else {
      const t = anim.anim === 'basket_slide' ? Math.min(1, anim.age / BASKET_SLIDE_TICKS) : 0;
      const x = wireX + Math.round(BASKET_REST + (BASKET_HOME - BASKET_REST) * t * t) + (anim.anim === 'stuck' ? tugged(anim.age) : 0);
      const beat = Math.floor(tick / 7) % 14;
      list.push({ name: 'wire_basket', x, y: wireY + 1, frame: beat < 4 ? beat : 0, high: true });
    }
    return list;
  },
  terrace_tap: ({ tick }) => {
    const t = tick % 84;
    return [{ name: 'terrace_tap', frame: t < 52 ? 0 : t < 66 ? 1 : t < 74 ? 2 : 3, shadow: 'small' }];
  },
  catch_basin: ({ anim, tick }) => [
    { name: anim.anim === 'water_uphill' ? 'basin_uphill' : 'basin_filled', frame: Math.floor(tick / 12), shadow: 'large' },
  ],
  garden_coldbox: ({ state, flag, anim, tick }) => {
    let name = 'coldbox_glass';
    if (anim.anim === 'lid_lift') name = 'coldbox_open';
    if (flag('coldbox_shutter_closed') || flag('act0_complete')) name = 'coldbox_shutter';
    if (anim.anim === 'hatch_rise' && anim.age >= 0) return [hatchRise(state, anim.age)];
    return [{ name, frame: Math.floor(tick / 10), shadow: 'large' }];
  },
  terrace_gate: ({ flag, entity, anim: { anim, age } }) => {
    if (flag('terrace_gate_open') || flag('act0_complete')) return [{ name: 'gate_open' }];
    if (anim === 'chain_snap') return [{ name: age < 12 ? 'gate_burst' : age < 22 ? 'gate_ajar' : 'gate_open' }];
    // It rattles as the jolt gets to it.
    const rattle = anim === 'jolt' && age > JOLT_TICKS - 14 ? [0, 1, 0, -1][Math.floor(age / 2) % 4] : 0;
    return [{ name: 'gate_chained', x: entity.x + rattle }];
  },

  // E8: All new city and Selenostat hooks keyed by FULL entity ID so slugs never clash with R00.
  'calavero.city.widow_branch': ({ hasFlag }) => [
    { name: 'widow_fig_tree', shadow: 'small' },
    { name: hasFlag('calavero.widow_branch_cut') ? 'widow_branch_cut' : 'widow_branch', high: true, base: 14 },
  ],
  'calavero.city.basket_pulley': ({ anim, state, tick }) => {
    if (anim.anim === 'basket_down') return [{ name: 'basket_pulley', frame: Math.min(4, Math.floor((anim.age / 40) * 4.99)), shadow: 'small' }];
    if (anim.anim === 'basket_up') return [{ name: 'basket_pulley', frame: Math.max(0, 4 - Math.floor((anim.age / 40) * 4.99)), shadow: 'small' }];
    if (anim.anim) return [{ name: 'basket_pulley', frame: 2, shadow: 'small' }];
    if (state.cityPhase === 'changed') return [{ name: 'basket_pulley_sway', frame: Math.floor(tick / 12) % 4, shadow: 'small' }];
    if (state.cityPhase === 'saved') return [{ name: 'basket_pulley_saved', frame: 0, shadow: 'small' }];
    return [{ name: 'basket_pulley', frame: 0, shadow: 'small' }];
  },
  'calavero.city.laundry_line_west': ({ state, tick }) => [{ name: 'laundry_line_208', frame: state.cityPhase === 'normal' ? sway(tick) : 0, high: true, base: 4 }],
  'calavero.city.laundry_line_east': ({ state, tick }) => [{ name: 'laundry_line_192', frame: state.cityPhase === 'normal' ? sway(tick + 20) : 0, high: true, base: 16 }],
  'calavero.city.laundry_line_stair': ({ state, tick }) => [{ name: 'laundry_line_64', frame: state.cityPhase === 'normal' ? sway(tick + 45) : 0, high: true, base: 4 }],
  // Strung between poles that stand in the square, so it sorts by their feet.
  'calavero.city.market_bunting': ({ tick }) => [{ name: 'market_bunting', frame: Math.floor(tick / 11), high: false, base: 36 }],
  'calavero.city.conservatory_dome': ({ hasFlag, anim }) => {
    let frame = hasFlag('calavero.p5_conservatory_open') ? 3 : 0;
    if (anim.anim === 'dome_open') frame = Math.min(3, Math.floor((anim.age / 60) * 3.99));
    return [{ name: 'conservatory_dome', frame }];
  },
  'calavero.city.bell_tower': () => [{ name: 'bell_tower', lift: -1 }],
  'calavero.city.tower_plaque': () => [{ name: 'tower_plaque', base: 10 }],
  'calavero.city.rain_culvert': ({ entity, state, tick }) => {
    const beat = tick % PULSE;
    const frame = beat < 150 && state.cityPhase !== 'saved' ? (Math.floor(beat / 14) % 2) + 1 : 0;
    return [{ name: 'rain_culvert', frame }, ...chordCue(entity, state, { dy: -2, top: -36, beats: [0, 2] })];
  },
  'calavero.city.flour_shelf': ({ tick }) => [{ name: 'flour_shelf', frame: Math.floor(tick / 18) % 2, shadow: 'large' }],
  'calavero.city.whispering_cistern': (at) => {
    const { entity, state, tick } = at;
    const frame = symptom(at, SYMPTOMS.cistern, (beat) => (beat < 96 ? SYMPTOMS.cistern.burp : Math.floor(tick / 12) % 3));
    return [{ name: 'whispering_cistern', frame }, ...chordCue(entity, state, { dy: -14, top: -66, beats: [1] })];
  },
  'calavero.city.market_puddle': (at) => [{
    name: 'market_puddle', floor: true,
    frame: symptom(at, SYMPTOMS.puddle, (beat) => (beat < 140 ? (Math.floor(beat / 12) % 3) + 1 : 0)),
  }],
  'calavero.city.bakery_oven': ({ state, tick }) => {
    if (state.cityPhase === 'changed') return [{ name: 'bakery_oven', frame: OVEN.cold }];
    if (state.cityPhase === 'saved') return [{ name: 'bakery_oven', frame: OVEN.lit + (Math.floor(tick / 9) % 2) }];
    return [{ name: 'bakery_oven', frame: OVEN.shimmer + (Math.floor(tick / 14) % 3) }];
  },
  'calavero.city.olive_stall': ({ entity, hasFlag }) => [{
    name: entity.sprite === 'olive_stall_plain' || hasFlag('calavero.weight_traded') ? 'olive_stall_plain' : 'olive_stall',
    shadow: 'large',
  }],
  'calavero.city.plaza_awning': ({ state }) => {
    if (state.flags['calavero.awning_retracted']) return [{ name: 'plaza_awning_roll', frame: 3, high: true }];
    const age = crankAge(state);
    const step = age === null ? -1 : Math.min(2, Math.floor((age / CRANK_TICKS) * 4) - 1);
    if (step >= 0) return [{ name: 'plaza_awning_roll', frame: step, high: true }];
    return [{ name: 'plaza_awning_shade', high: false, floor: true }, { name: 'plaza_awning', high: true }];
  },
  // The awning leaves the room when it is wound back, so the crank draws what is left on the bar.
  [AWNING_CRANK]: ({ state, hasFlag }) => {
    const age = crankAge(state);
    return [
      { name: 'awning_crank', frame: age === null ? 0 : Math.floor(age / 4) % 8, shadow: 'small' },
      ...(hasFlag('calavero.awning_retracted') ? [{ name: 'plaza_awning_roll', frame: 3, ...AWNING_AT, high: true }] : []),
    ];
  },
  'calavero.city.pier_bell': ({ hasFlag, anim }) => [
    hasFlag('calavero.bell_clapper_fitted') ? { name: 'pier_bell_fitted', frame: bellFrame(anim) } : { name: 'pier_bell' },
  ],
  'calavero.city.harbor_capstan': ({ entity, state, hasFlag, anim }) => [
    { name: 'harbor_capstan', frame: capstanFrame(anim, hasFlag('calavero.harbor_capstan_pulled')) },
    ...onSavedNight(state, { name: 'capstan_moored', y: entity.y - 16 }),
  ],
  'calavero.city.tourist_bench': ({ entity, state }) => [
    { name: 'tourist_bench' }, ...onSavedNight(state, { name: 'bench_guidebook', y: entity.y - 3 }),
  ],
  'calavero.city.bakery_display': ({ entity, state, tick }) => [
    { name: 'bakery_display', frame: state.cityPhase === 'changed' ? BREAD.puffed : BREAD.day }, ...onSavedNight(state, { name: 'loaf_pennant', x: entity.x + 3, y: entity.y - 9, frame: Math.floor(tick / 24) % 2 }),
  ],
  'calavero.ferryman': ({ entity, state, hasFlag }) => actorProps(
    hasFlag('calavero.ferryman_awake') || cityChanged(state) ? 'npc_ferryman_awake' : 'npc_ferryman', entity, state),
  'calavero.city.archive_cabinet': ({ hasFlag }) => [
    { name: hasFlag('calavero.archive_cabinet_open') ? 'archive_cabinet_open' : 'archive_cabinet' },
  ],

  // The changed town
  'calavero.city.footbridge_barricade': () => [{ name: 'footbridge_barricade' }],
  'calavero.city.mosaic_plinth': ({ hasFlag, tick }) => [{
    name: hasFlag('calavero.beam_a_locked') ? 'mosaic_plinth_whole' : hasFlag('calavero.cracked_prism_taken') ? 'mosaic_plinth_empty' : 'mosaic_plinth',
    frame: Math.floor(tick / 18) % 4,
  }],
  'calavero.city.tower_shutter': ({ tick }) => [{ name: 'tower_shutter', frame: Math.floor(tick / 22) % 4 }],
  'calavero.city.sluice_arch': ({ tick }) => [{ name: 'sluice_arch', frame: Math.floor(tick / 11) % 4 }],
  'calavero.city.skiff_mid': moored('bella', 832, 1008, 0),
  'calavero.city.skiff_pier': moored('teal', 1136, 1000, 60),
  'calavero.city.skiff_east': moored('ochre', 1360, 996, 130),
  'calavero.city.skiff_bella_fortuna': aground('bella'),
  'calavero.city.skiff_pier_aground': aground('teal'),
  'calavero.city.skiff_east_aground': aground('ochre'),
  'calavero.city.tackle_box': () => [{ name: 'tackle_box' }],
  'calavero.city.tavern_bar': ({ state, hasFlag }) => [{
    name: hasFlag('calavero.clapper_given') || state.cityPhase !== 'normal' ? 'tavern_bar_clear' : 'tavern_bar',
  }],
  'calavero.city.fish_crates': ({ state }) => [{ name: state.cityPhase === 'saved' ? 'fish_crates' : 'fish_crates_empty' }],
  'calavero.city.wax_kiosk': ({ state, tick }) => {
    if (state.cityPhase === 'changed') return [{ name: 'wax_kiosk_fallen', shadow: 'small' }];
    const beat = tick % PULSE;
    const frame = beat < 120 && state.cityPhase !== 'saved' ? Math.min(3, Math.floor(beat / 30)) : 0;
    return [{ name: 'wax_kiosk', frame, shadow: 'small' }];
  },
  'calavero.city.humming_flagstone': ({ entity, hasFlag, tick }) => {
    if (entity.sprite === 'humming_flagstone_matted' || hasFlag('calavero.felt_mat_placed')) {
      return [{ name: 'humming_flagstone_matted', floor: true }];
    }
    const beat = tick % 840;
    return [{ name: 'humming_flagstone', frame: beat < 160 ? Math.floor(tick / 4) % 2 : 0, floor: true }];
  },
  'calavero.city.clock_wall': ({ entity, state, tick }) => {
    const isNight = state.cityPhase === 'saved';
    let frame;
    if (isNight) frame = CLOCKS.night + [0, 1, 2, 1][Math.floor(tick / 30) % 4];
    else if (state.cityPhase === 'changed') frame = CLOCKS.unison + CLOCKS.reach + Math.round(Math.sin(tick / 22) * CLOCKS.reach);
    else frame = CLOCKS.stuck + (tick % PULSE < 90 ? (Math.floor(tick / 4) % 2 ? 1 : 3) : Math.floor(tick / 20) % 4);
    // The front stands against the wall west of the arch, with its edge clear of the way through.
    return [
      { name: 'clock_wall', x: entity.x - 18, frame, base: -7 },
      { name: 'clock_shade', x: entity.x + 38, y: entity.y + 40, frame: isNight ? 1 : 0, floor: true },
    ];
  },
  'calavero.city.barber_mirror': ({ hasFlag, anim: { anim, age }, tick }) => {
    if (anim === 'coil_tug') return [{ name: 'barber_mirror_tug', frame: Math.floor(age / 3) % 4, shadow: 'large' }];
    if (anim === 'coil_snap' && age < 12) return [{ name: 'barber_mirror_snap', frame: Math.floor(age / 4), shadow: 'large' }];
    return [{ name: hasFlag('calavero.coil_taken') ? 'barber_mirror_calm' : 'barber_mirror', frame: Math.floor(tick / 10) % 2, shadow: 'large' }];
  },
  'calavero.city.skylight_crank': ({ hasFlag, anim, tick }) => {
    const oiled = hasFlag('calavero.crank_oiled') || hasFlag('calavero.p5_conservatory_open');
    const spinning = anim.anim === 'dome_open' || hasFlag('calavero.p5_conservatory_open');
    return [{ name: oiled ? 'skylight_crank_oiled' : 'skylight_crank', frame: spinning ? Math.floor(tick / 8) % 2 : 0, shadow: 'small' }];
  },
  'calavero.city.conservatory_vines': () => [{ name: 'conservatory_vines', lift: 3 }],
  'calavero.city.p5_grate': ({ hasFlag, state, tick }) => {
    const sealed = state.cityPhase && state.cityPhase !== 'normal';
    const name = sealed ? 'p5_grate_sealed' : hasFlag('calavero.p5_conservatory_open') ? 'p5_grate_open' : 'p5_grate';
    return [{ name, frame: Math.floor(tick / 22) % 2, floor: true }];
  },
  'calavero.city.bar_stools': ({ entity, state, hasFlag, tick }) => {
    let frame = STOOLS.rest;
    if (hasFlag(STOOLS_CORKED) || state.cityPhase === 'saved') frame = STOOLS.corked;
    else if (tick % PULSE < 140) frame = STOOLS.jitter + (Math.floor(tick / 5) % 2);
    return [{ name: 'bar_stools', frame }, { name: 'stool_scrapes', y: entity.y + 5, floor: true }];
  },
  'selenostat.u01.hatch_zero': ({ tick }) => [{ name: 'hatch_zero', frame: Math.floor(tick / 16) % 4, shadow: 'large' }],
  'selenostat.u01.status_board': ({ state, tick }) => {
    const [name, flags] = cityChanged(state) ? ['status_board_lockdown', LOCKS] : ['status_board', INTERLOCKS];
    return [{ name, frame: bits(state, flags) * 2 + (Math.floor(tick / 24) % 2) }];
  },
  'selenostat.u01.telemetry_card': ({ tick }) => [{ name: 'telemetry_card', frame: Math.floor(tick / 12) % 4, lift: 4 }],
  'selenostat.u01.gear_tooth': ({ tick }) => [{ name: 'gear_tooth', frame: Math.floor(tick / 16) % 2, lift: 4 }],
  'selenostat.u02.alcove_bulkhead': () => [{ name: 'alcove_bulkhead_signed' }],
  'selenostat.u02.bulkhead_lever': ({ hasFlag, tick }) => [
    { name: hasFlag('calavero.u02_bulkhead_open') ? 'bulkhead_lever_open' : 'bulkhead_lever', frame: Math.floor(tick / 20) % 2 },
  ],
  'selenostat.u02.baffle_low': (at) => baffle('low', 40, 'I', (tick) => Math.floor(tick / 9))(at),
  'selenostat.u02.baffle_mid': (at) => baffle('mid', 168, 'II', (tick) => Math.floor((tick + 3) / 7))(at),
  'selenostat.u02.baffle_high': (at) => baffle('high', 296, 'III', (tick) => Math.floor((tick + 5) / 6))(at),

  'selenostat.u02.chute_mouth': ({ entity, state }) => [{ name: 'chute_mouth', x: entity.x + chuteRattle(state) }],

  // U03 Optical Prism Vault
  [MIRROR_A]: ({ state }) => {
    const stop = mirrorA(state);
    const name = stop === 'off' ? 'gimbal_mirror_a' : `gimbal_mirror_a_${stop}${relayBeam(state) ? '_lit' : ''}`;
    return [{ name, shadow: 'large' }];
  },
  'selenostat.u03.mirror_b': (at) => vaultMirror(1)(at),
  'selenostat.u03.mirror_c': (at) => vaultMirror(2)(at),
  'selenostat.u03.aux_power_relay': ({ state, tick }) => (
    relayLive(state)
      ? [{ name: 'aux_power_relay_live', frame: Math.floor(tick / 14) % 2, shadow: 'large' }]
      : [{ name: 'aux_power_relay', shadow: 'large' }]),
  'selenostat.u03.shaft_a_plaque': ({ hasFlag }) => [{ name: hasFlag('calavero.awning_retracted') ? 'shaft_plaque_clear' : 'shaft_plaque', shadow: 'small' }],
  'selenostat.u03.phase_comparator': ({ entity, state, tick }) => (cityChanged(state) ? [
    { name: 'phase_comparator_amber', frame: Math.floor(tick / 22) % 3 },
    // A lamp holds green for as long as its own beam is home.
    ...beamsHome(state).flatMap((home, i) => (home ? [{ name: 'comparator_lamp_green', x: entity.x - 12 + i * 12, y: entity.y - (i === 1 ? 2 : 4) }] : [])),
  ] : [{ name: 'phase_comparator' }]),
  'selenostat.u03.p4_ceiling_hatch': ({ state, tick }) => (
    cityChanged(state) ? [{ name: 'p4_ceiling_hatch_open', frame: Math.floor(tick / 26) % 2 }] : [{ name: 'p4_ceiling_hatch' }]),
  'selenostat.u03.iris_door': ({ entity, state, hasFlag, tick, anim }) => {
    if (hasFlag('selenostat.core_iris_open')) return SPRITE_PROPS.iris_door_open({ tick });
    if (!cityChanged(state)) return [{ name: 'iris_door' }];
    return [{ name: 'iris_door_locked', frame: Math.floor(tick / 32) % 2 }, ...LOCKS.flatMap((lock, i) => (
      hasFlag(lock) ? [{ name: masterLampLit(anim, i) ? 'iris_lamp_cyan' : 'comparator_lamp_green', ...masterLamp(entity, i) }] : []))];
  },

  // U04 Counterweight Shaft & Control Gallery
  'selenostat.u04.counterweight_west': counterweight,
  'selenostat.u04.counterweight_east': counterweight,
  'selenostat.u04.shaft_plaque': () => [{ name: 'weights_plaque' }],
  'selenostat.u04.trim_pan': ({ hasFlag }) => [{ name: hasFlag('selenostat.trim_weight_placed') ? 'trim_pan_level' : 'trim_pan', shadow: 'large' }],
  'selenostat.u04.clutch_gauge': ({ hasFlag, tick }) => (
    hasFlag('calavero.harbor_capstan_pulled')
      ? [{ name: 'clutch_gauge_free', shadow: 'small' }]
      : [{ name: 'clutch_gauge', frame: Math.floor(tick / 9) % 2, shadow: 'small' }]),
  'selenostat.u05.siphon_plaque': ({ hasFlag }) => [{ name: hasFlag('selenostat.sluice_gear_freed') ? 'siphon_plaque_free' : 'siphon_plaque', shadow: 'small' }],
  'selenostat.u07.west_pier_plaque': () => [{ name: 'optical_bus_plaque', shadow: 'small' }],
  'selenostat.u07.east_pier_plaque': ({ state, tick }) => (
    flagged(state, 'selenostat.act3_complete')
      ? [{ name: 'tide_gauge_calm', shadow: 'small' }]
      : [{ name: 'tide_gauge', frame: Math.floor(tick / 9) % 2, shadow: 'small' }]),
  'selenostat.u04.interlock_console': ({ entity, state, hasFlag, tick }) => [
    { name: leverPulled(state) ? 'interlock_console_amber' : 'interlock_console' },
    ...INTERLOCKS.map((flag, i) => ({
      name: hasFlag(flag) ? 'interlock_lamp_green' : 'interlock_lamp_red', frame: Math.floor(tick / 24) % 2,
      x: entity.x + LAMP_X[i], y: entity.y + LAMP_Y,
    })),
    ...(hasFlag(INTERLOCKS[1]) ? [{ name: 'console_card', x: entity.x, y: entity.y - 4 }] : []),
  ],
  'selenostat.u04.diagnostic_printer': ({ state, tick }) => [
    cityChanged(state) ? { name: 'diagnostic_printer_tape', frame: Math.floor(tick / 8) % 4 } : { name: 'diagnostic_printer' },
  ],
  'selenostat.u04.emergency_lever': ({ state }) => [{ name: leverPulled(state) ? 'emergency_lever_down' : 'emergency_lever', shadow: 'large' }],
  'selenostat.u04.p3_deadbolt': ({ hasFlag }) => [{ name: hasFlag('selenostat.p3_pipefitter_open') ? 'p3_deadbolt_drawn' : 'p3_deadbolt' }],
  'selenostat.u04.p3_stair_door': ({ hasFlag }) => [{ name: hasFlag('selenostat.p3_pipefitter_open') ? 'p3_stair_door_open' : 'p3_stair_door' }],
  'selenostat.u04.u05_ladder': ({ state, tick }) => [
    cityChanged(state) ? { name: 'u05_ladder_dry' } : { name: 'u05_ladder', frame: Math.floor(tick / 20) % 2 },
  ],
};
// --- Act 3 props ---------------------------------------------------------------------
const control = (state, id, fallback) => state.controls?.[id] ?? fallback;
const flagged = (state, id) => Boolean(state.flags[id]);
const running = (state, id) => Boolean(state.script?.stack?.some((f) => f.id === id));
const CLIMAX = 'selenostat.act3.climax';
const coreLocked = (state) => flagged(state, 'selenostat.act3_complete') || running(state, CLIMAX);

/** Which of beams A, B and C reach the comparator now: a lit shaft, and its mirror turned true. */
export function beamsHome(state) {
  if (flagged(state, 'selenostat.act3_optical_locked')) return [true, true, true];
  return [
    flagged(state, 'calavero.beam_a_locked') && mirrorA(state) === 'lunar',
    flagged(state, 'calavero.beam_b_locked') && swingOf(state, 1) === RECEIVERS[1].home,
    flagged(state, 'calavero.beam_c_locked') && swingOf(state, 2) === RECEIVERS[2].home,
  ];
}

const IRIS_TICKS = 66; // as long as the script gives iris_opening
/** Where a master lock's lamp is on the lintel of the Iris Door. */
const masterLamp = ({ x, y }, i) => ({ x: x - 22 + i * 21, y: y - 15 });
/** With all three locks home the lamps go over from green to cyan, one after another. */
const masterLampLit = ({ anim, age }, i) => anim === 'iris_lamps' && age >= 2 + i * 7;
/** How far the Iris has opened, 0..1. */
function irisOpen(state) {
  if (!flagged(state, 'selenostat.core_iris_open')) return 0;
  const { anim, age } = animOf(state, 'selenostat.u03.iris_door_open');
  return anim === 'iris_opening' ? clamp(age / IRIS_TICKS, 0, 1) : 1;
}

/** The stops of Mirrors B and C: West, Center and East on the floor, in the order of the sprite's frames. */
const SWING = ['left', 'center', 'right'];
const TICK_Y = 239; // the row of ticks south of each mirror, strictly on solid optical_floor
export const TICK_REACH = 32; // from the Center tick out to West and East, keeping all discs & labels on optical_floor
/** Mirrors B and C by beam: where each stands, its stop to begin with, the stop with its receiver, and its port on the comparator. */
const RECEIVERS = {
  1: { side: 'b', x: 408, rest: 0, home: 2, port: [293, 201] },
  2: { side: 'c', x: 136, rest: 2, home: 0, port: [251, 201] },
};
/** The stop that Mirror B (1) or C (2) is at. The lock holds it on its receiver, whatever an older save says. */
function swingOf(state, i) {
  const { side, rest, home } = RECEIVERS[i];
  if (flagged(state, 'selenostat.act3_optical_locked')) return home;
  return Math.max(0, SWING.indexOf(control(state, `selenostat.mirror_${side}`, SWING[rest])));
}
/** Where the beam of Mirror B (1) or C (2) comes down: always on the tick that its stop is named for. */
export const beamLanding = (state, i) => [RECEIVERS[i].x + (swingOf(state, i) - 1) * TICK_REACH, TICK_Y];
/** The brass receiver of Mirror B (1) or C (2). */
export const receiverAt = (i) => [RECEIVERS[i].x + (RECEIVERS[i].home - 1) * TICK_REACH, TICK_Y];

const vaultMirror = (i) => ({ state }) => [{
  name: `gimbal_mirror_${RECEIVERS[i].side}${cityChanged(state) ? '_moonlit' : ''}`,
  frame: cityChanged(state) ? swingOf(state, i) : 0, shadow: 'large',
}];

const NOTCHES = ['I', 'II', 'III', 'IV'];
/** A fork on its rail: notches are two tiles apart, from the west end of its own track. */
const baffle = (which, west, rest, beat) => ({ entity, state, tick }) => {
  const notch = Math.max(0, NOTCHES.indexOf(control(state, `selenostat.baffle_${which}`, rest)));
  const x = west + notch * 32;
  const calm = flagged(state, 'selenostat.act3_acoustic_locked');
  const slide = { x, glide: entity.id };
  return [
    calm ? { ...slide, name: `baffle_${which}_calm`, frame: Math.floor(tick / 14) % 4, shadow: 'large' }
      : { ...slide, name: `baffle_${which}`, frame: beat(tick) % 4, shadow: 'large' },
    { ...slide, name: 'baffle_notch', frame: notch, y: entity.y - 4 },
  ];
};

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const CHORD_SUM = 8;
const FORKS = [['low', 'I'], ['mid', 'II'], ['high', 'III']];
const GAUGE = { x: 212, y: 70, w: 92, h: 29, frames: 8 }; // in view beside every fork, and clear of the HUD
/**
 * What the Harmonic Sum gauge of U02 shows. Only the true chord calms it: the right sum in the wrong order still beats.
 * The target is the cistern's clue, so it is shown only once she has read the valve plate there. Older saves may
 * know the whole chord without saying where it was heard.
 */
export function harmonicSum(state) {
  const sum = FORKS.reduce((n, [which, rest]) => n + NOTCHES.indexOf(control(state, `selenostat.baffle_${which}`, rest)) + 1, 0);
  const locked = flagged(state, 'selenostat.act3_acoustic_locked');
  const hasTarget = locked || flagged(state, 'calavero.cistern_heard') || flagged(state, 'calavero.chord_observed');
  const shown = locked ? CHORD_SUM : sum;
  return { sum: shown, locked, hasTarget, text: `SUM: ${ROMAN[shown]}${hasTarget ? ` / ${ROMAN[CHORD_SUM]}` : ''}` };
}

function paintHarmonicSum(ctx, { sum, locked, hasTarget, text }, frame) {
  const { w, h, frames } = GAUGE;
  const b = brush(ctx);
  const [edge, face, ink] = locked ? ['#c4fbff', '#144a5c', '#ffffff'] : ['#b88a3e', '#1c1428', '#ffd98a'];
  b('#0d0a18', 0, 0, w, h);
  b(edge, 1, 1, w - 2, h - 2);
  b('#0d0a18', 2, 2, w - 4, h - 4);
  b(face, 3, 3, w - 6, 11);
  drawText(ctx, text, Math.round((w - measureText(text)) / 2), 5, ink);
  // The trace of the three voices together: ragged red beating, or one slow cyan wave.
  const mid = 20;
  // It beats less as the sum nears the target, which would give the target away before the plate is read.
  const swing = hasTarget ? 2 + Math.min(3, Math.abs(sum - CHORD_SUM)) : 4;
  let last = null;
  for (let x = 4; x < w - 4; x++) {
    const y = mid + Math.round(locked ? Math.sin((x / 28 - frame / frames) * Math.PI * 2) * 4
      : (hash(x >> 1, frame, 907) * 2 - 1) * swing * (0.45 + 0.55 * Math.abs(Math.sin(x / 9 + frame))));
    const from = last === null ? y : last;
    b(locked ? '#4ed8e6' : '#e64630', x, Math.min(from, y), 1, Math.abs(y - from) + 1);
    if (locked) b('#c4fbff', x, y);
    last = y;
  }
}

// Wall-mounted 1866 brass vibroscope housing (flush on U02's north wall, docking cleanly at screen y = 6 when scrolled south)
// and recessed basalt floor conduit channels connecting the north wall down between the fork tracks to the organ pit.
const SCOPE_WALL = { x: 163, y: 6, w: 98, h: 37 }; // riveted brass housing around GAUGE (166..258, 10..39)
const SCOPE_FLOOR = { x: 148, y: 44, w: 137, h: 132 }; // wall-foot sockets + recessed floor grooves down to y = 176

/** Slim brass wall-foot sockets and dark recessed basalt floor grooves running to the organ pit. */
function paintVibroscopeFloor(ctx) {
  const b = brush(ctx);
  const [b0, b1, b2] = RAMPS.brass;
  const ink = '#07090f';
  const groove = '#0c121e';
  const lip = '#222d42';
  // Left & right slim brass drops leaving the bottom of the north-wall housing (room x = 174, 250 -> local x = 26, 102)
  // down the lower wall lip (local y = 0..10), then recessed floor grooves jogging out to the rail gaps (local x = 1, 130).
  for (const [dropX, railX, hFrom, hTo] of [[26, 1, 2, 31], [102, 129, 102, 134]]) {
    // Slim brass pipe drop from wall-mounted vibroscope into a bolted floor socket.
    b(ink, dropX, 0, 6, 11);
    b(b1, dropX + 1, 0, 4, 10);
    b(b2, dropX + 1, 0, 1, 10);
    b(b0, dropX + 4, 0, 1, 10);
    b(ink, dropX - 1, 8, 8, 4);
    b(b1, dropX, 9, 6, 2);
    b(b2, dropX, 9, 5, 1);
    // Horizontal recessed floor groove along the wall foot out to the track gap.
    b(ink, hFrom, 12, hTo - hFrom, 6);
    b(groove, hFrom, 13, hTo - hFrom, 4);
    b(b0, hFrom, 14, hTo - hFrom, 2);
    b(b1, hFrom, 14, hTo - hFrom, 1);
    b(lip, hFrom, 18, hTo - hFrom, 1);
    // Vertical recessed floor groove running south between the fork tracks to a bolted brass floor collar at y = 174.
    b(ink, railX, 12, 6, SCOPE_FLOOR.h - 16);
    b(groove, railX + 1, 13, 4, SCOPE_FLOOR.h - 17);
    b(b0, railX + 2, 14, 2, SCOPE_FLOOR.h - 18);
    b(b1, railX + 2, 14, 1, SCOPE_FLOOR.h - 18);
    b(lip, railX + 6, 13, 1, SCOPE_FLOOR.h - 18);
    // Flush recessed floor-grate tie bars inside the channel.
    for (const cy of [44, 78, 114]) {
      b(ink, railX + 1, cy, 4, 4);
      b('#151c2b', railX + 1, cy + 1, 4, 2);
      b(b0, railX + 2, cy + 1, 2, 1);
    }
    // Bolted brass floor collar capping the south conduit end cleanly at room y = 170..175 (clear of the pit rail).
    const capX = Math.max(0, Math.min(SCOPE_FLOOR.w - 8, railX - 1));
    const capY = SCOPE_FLOOR.h - 6;
    b(ink, capX, capY, 8, 6);
    b(b1, capX + 1, capY + 1, 6, 4);
    b(b2, capX + 1, capY + 1, 6, 2);
    b(RAMPS.brass[3], capX + 2, capY + 1, 4, 1);
    b(b0, capX + 2, capY + 4, 4, 1);
    for (const bx of [capX + 1, capX + 6]) {
      b(RAMPS.brass[3], bx, capY + 1);
      b(b0, bx, capY + 4);
    }
  }
}

/** Riveted 1866 brass vibroscope bezel mounted flush on U02's north wall (with bottom conduit collars). */
function paintVibroscopeHousing(ctx) {
  const b = brush(ctx);
  const [b0, b1, b2, b3] = RAMPS.brass;
  const ink = '#07090f';
  const { w, h } = SCOPE_WALL;
  b(ink, 1, 0, w - 2, h);
  b(ink, 0, 1, w, h - 2);
  b(b1, 1, 1, w - 2, h - 2);
  b(b3, 2, 1, w - 4, 1);
  b(b2, 1, 2, 1, h - 4);
  b(b2, 2, 2, w - 4, 1);
  b(b0, 2, h - 2, w - 4, 1);
  b(b0, w - 2, 2, 1, h - 4);
  // Corner mounting lugs & brass rivets around the 1866 instrument bezel.
  for (let rx = 4; rx < w - 3; rx += 11) {
    for (const ry of [2, h - 3]) {
      b(b3, rx, ry);
      b(b0, rx + 1, ry);
    }
  }
  // Recessed dark glass aperture behind the live SUM display.
  b(ink, 3, 4, w - 6, h - 8);
}

/** U02 floor layer: organ pit sheen (when locked) and recessed floor conduit grooves (drawn under actors). */
function drawHarmonicFloor(ctx, room, state, cam) {
  if (room.id !== 'selenostat.u02') return;
  // The resonators stay dark until all three voices are true: one fork moving them would give its notch away.
  const pit = [ORGAN_PIT.x - cam.x, ORGAN_PIT.y - cam.y];
  if (flagged(state, 'selenostat.act3_acoustic_locked') && onScreen(...pit, ORGAN_PIT.w, ORGAN_PIT.h)) {
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(state.tick / 38) * 0.12;
    ctx.drawImage(plate('organ sheen', ORGAN_PIT.w, ORGAN_PIT.h, (c) => paintOrganPit(c, true)), ...pit);
    ctx.restore();
  }
  if (state.cityPhase !== 'changed') return;
  if (!onScreen(SCOPE_FLOOR.x - cam.x, SCOPE_FLOOR.y - cam.y, SCOPE_FLOOR.w, SCOPE_FLOOR.h)) return;
  ctx.drawImage(plate('vibroscope floor', SCOPE_FLOOR.w, SCOPE_FLOOR.h, paintVibroscopeFloor), SCOPE_FLOOR.x - cam.x, SCOPE_FLOOR.y - cam.y);
}

/**
 * The Harmonic Sum vibroscope: mounted flush on U02's north wall (y = 6..43) between the speaking horns so
 * Cheryl never walks over or obscures it, docking cleanly at screen y = 6 while tuning the forks and capping
 * at room y = 66 (bottom y = 103) so it NEVER clips baffle_mid's upper prongs when scrolled south.
 */
function drawHarmonicSum(ctx, room, state, cam) {
  if (room.id !== 'selenostat.u02' || state.cityPhase !== 'changed') return;
  const { x, w, h, frames } = GAUGE;
  const housingX = SCOPE_WALL.x - cam.x;
  const roomY = clamp(cam.y + SCOPE_WALL.y, SCOPE_WALL.y, 66);
  const housingY = roomY - cam.y;
  const left = x - (w >> 1) - cam.x;
  const top = housingY + 4;
  if (!onScreen(housingX, housingY, SCOPE_WALL.w, SCOPE_WALL.h)) return;
  const reading = harmonicSum(state);
  const frame = Math.floor(state.tick / (reading.locked ? 9 : 5)) % frames;
  ctx.save();
  if (reading.locked) drawGlow(ctx, { x: 0, y: 0 }, MOON, left + (w >> 1), top + (h >> 1), 62, 26, 0.72);
  ctx.globalAlpha = 1;
  ctx.drawImage(plate('vibroscope housing', SCOPE_WALL.w, SCOPE_WALL.h, paintVibroscopeHousing), housingX, housingY);
  ctx.drawImage(plate(`${reading.text} ${reading.locked} ${frame}`, w, h, (c) => paintHarmonicSum(c, reading, frame)), left, top);
  ctx.restore();
}

const CHORD_BEAT = 44;
const CHORD_CYCLE = CHORD_BEAT * 3 + 36;
/** The cutscenes that show the Change. A sign over the street there would answer a riddle nobody has asked yet. */
const showsChange = (state) => Boolean(state.script?.stack?.some(({ id }) => id === REVEAL || id === CITY_CHANGE));

/** What the signs say, by beat. LOW is given outright; the other two are rules, and HIGH IV and MID I are for her to work out. */
const CHORD_SIGNS = ['LOW III', 'SUM = VIII', 'HIGH = LOW + 1'];
const SIGN_H = 15;
const signWidth = (text) => measureText(text) + 10;

const CHORD_HUD_TOP = 32; // safely below the top-right HUD buttons (y = 4..26)
const CHORD_HUD_LEFT = 258; // safely left of the equipped/bag HUD row (x = 262..380)

/** Screen top-left of a chord sign, clamped clear of the HUD row and nudged clear of Cheryl's sprite box. */
function chordSignRect({ x, y, w, stack = 1, index = 0, stackW = w, anchorY = y }, cam, state) {
  const stackH = stack * SIGN_H + (stack - 1);
  let stackX = clamp(x - (stackW >> 1) - cam.x, 4, VIEW_W - stackW - 4);
  const naturalStackTop = y - (stack - 1 - index) * (SIGN_H + 1) - SIGN_H - cam.y;
  let stackTop = naturalStackTop < CHORD_HUD_TOP && anchorY - cam.y >= 44
    ? CHORD_HUD_TOP
    : naturalStackTop;
  if (stackTop < CHORD_HUD_TOP && stackX + stackW > CHORD_HUD_LEFT) stackX = Math.max(4, CHORD_HUD_LEFT - stackW);

  // Nudge the whole enamel sign stack clear of Cheryl's sprite (with 2-px breathing room) while staying below the HUD.
  if (state?.cheryl && !state.isCherylAway) {
    const cx0 = Math.round(state.cheryl.x) - 10 - cam.x;
    const cy0 = Math.round(state.cheryl.y) - 25 - cam.y;
    const [cx1, cy1] = [cx0 + 20, cy0 + 28];
    const hits = (bx, by) => bx < cx1 && bx + stackW > cx0 && by < cy1 && by + stackH > cy0;
    const valid = (bx, by) => bx >= 4 && bx + stackW <= VIEW_W - 4 && by >= CHORD_HUD_TOP && by + stackH <= VIEW_H - 4
      && !(by < CHORD_HUD_TOP && bx + stackW > CHORD_HUD_LEFT);
    if (hits(stackX, stackTop)) {
      const candidates = [
        [stackX, cy0 - stackH],
        [cx1, stackTop],
        [cx0 - stackW, stackTop],
        [stackX, cy1],
        [cx1, cy0 - stackH],
        [cx0 - stackW, cy0 - stackH],
      ].filter(([bx, by]) => valid(bx, by) && !hits(bx, by));
      if (candidates.length) {
        candidates.sort(([ax, ay], [bx, by]) => Math.hypot(ax - stackX, ay - stackTop) - Math.hypot(bx - stackX, by - stackTop));
        [stackX, stackTop] = candidates[0];
      }
    }
  }

  const sx = stackX + ((stackW - w) >> 1);
  const sy = stackTop + (stack - 1 - index) * (SIGN_H + 1);
  return [sx, sy];
}

/** An enamel street plate: cobalt with a cream border, or lit in the colour of its beat, on four brass screws. */
function drawChordSign(ctx, p, cam, state) {
  const { sign, frame, lit, w } = p;
  const [edge, face, gloss, shade, ink] = lit
    ? (frame === 1 ? ['#ffd98a', '#8a5218', '#a86a24', '#6a3c10', '#fff6d0'] : ['#c4fbff', '#14607a', '#1f7c98', '#0f4a60', '#ffffff'])
    : ['#d8cfb4', '#1f3a78', '#2f5096', '#172c5e', '#f4ecd8'];
  const [sx, sy] = chordSignRect(p, cam, state);
  ctx.drawImage(plate(`sign ${sign} ${lit}`, w, SIGN_H, (c) => {
    const b = brush(c);
    b('#0d0a18', 1, 0, w - 2, SIGN_H);
    b('#0d0a18', 0, 1, w, SIGN_H - 2);
    b(edge, 1, 1, w - 2, SIGN_H - 2);
    b(face, 2, 2, w - 4, SIGN_H - 4);
    // Fired enamel is domed: it shines along the top and darkens toward the foot.
    b(gloss, 2, 2, w - 4, 1);
    b(shade, 2, SIGN_H - 3, w - 4, 1);
    for (const x of [2, w - 4]) {
      for (const y of [2, SIGN_H - 4]) {
        b('#b88a3e', x, y, 2, 2);
        b('#e8c568', x, y);
        b('#7a5828', x + 1, y + 1);
      }
    }
    drawText(c, sign, 5, 4, ink);
  }), sx, sy);
}

/**
 * One place's share of the surface chord made visible: rings on the ground and a sign for each of
 * its `beats` (0 LOW, 1 MID, 2 HIGH), lit when the town sounds it. The signs stay up between
 * beats, so a still picture is enough, and are drawn over the steam that the vents blow across them.
 */
function chordCue(entity, state, { dy, top, beats }) {
  if (state.cityPhase !== 'changed') return [];
  const t = state.tick % CHORD_CYCLE;
  const beat = t < CHORD_BEAT * 3 ? Math.floor(t / CHORD_BEAT) : -1;
  const age = t % CHORD_BEAT;
  const rings = !beats.includes(beat) ? [] : [0, 14].filter((late) => age >= late && age - late < 32)
    .map((late) => ({ name: 'chord_ring', frame: Math.floor((age - late) / 4), y: entity.y + dy, floor: true }));
  if (showsChange(state)) return rings;
  const stackW = Math.max(...beats.map((i) => signWidth(CHORD_SIGNS[i])));
  // One above another, HIGH over LOW, and all of them over the arrow that marks the landmark.
  return [...rings, ...beats.map((i, n) => ({
    name: 'chord_sign', lit: i === beat, frame: i, sign: CHORD_SIGNS[i], w: signWidth(CHORD_SIGNS[i]), h: SIGN_H,
    y: entity.y + top - n * (SIGN_H + 1), stack: beats.length, index: n, stackW, anchorY: entity.y, high: true, above: true,
  }))];
}

/** Where the bob hangs from its rest: wild before the lock, a clean ellipse after it. */
function pendulumAt(state) {
  const { tick } = state;
  if (coreLocked(state)) return [Math.round(Math.cos(tick / 36) * 54), Math.round(Math.sin(tick / 36) * 16)];
  if (flagged(state, 'selenostat.vernier_aligned')) return [Math.round(Math.sin(tick / 42) * 48), Math.round(Math.cos(tick / 42) * 6)];
  return [Math.round(Math.sin(tick / 38) * 40 + Math.sin(tick / 9) * 4), Math.round(Math.cos(tick / 38) * 9 + Math.sin(tick / 7) * 2)];
}
const PENDULUM_DROP = 186; // from the vault's gimbal to the dial
const BOB_H = 40;

const PILLARS = ['a', 'b', 'c'];
const START_BAR = [70, 10, 40];
const barOf = (state, i) => control(state, `selenostat.pillar_${PILLARS[i]}`, START_BAR[i]);
const letterOf = (entity) => slugOf(entity.id).split('_').pop();

/** How many stops the live console's ring `i` is from its mark, with a sign. */
const ringOffset = (state, { id, stops, start, target }) => stops.indexOf(control(state, id, stops[start])) - target;

/** Act 3 art by sprite name, for any entity that uses it. */
const SPRITE_PROPS = {
  azimuth_mirror: ({ state }) => {
    if (flagged(state, 'calavero.beam_b_locked')) return [{ name: 'azimuth_mirror_lit', shadow: 'large' }];
    return [{ name: 'azimuth_mirror', frame: Number(control(state, 'calavero.belfry_mirror', '1')) - 1, shadow: 'large' }];
  },
  optical_shaft_well: ({ state }) => [{ name: flagged(state, 'calavero.beam_b_locked') ? 'optical_shaft_well_lit' : 'optical_shaft_well' }],
  zenith_mirror: ({ state }) => {
    if (flagged(state, 'calavero.beam_c_locked')) return [{ name: 'zenith_mirror_lit', shadow: 'large' }];
    const stop = ['28 DEG SW', '34 DEG SW', '40 DEG SW'].indexOf(control(state, 'calavero.conservatory_mirror', '28 DEG SW'));
    return [{ name: 'zenith_mirror', frame: Math.max(0, stop), shadow: 'large' }];
  },
  ...Object.fromEntries(['dropped_spanner', 'sluice_pin_pickup', 'sluice_pin'].map((name) => [name, ({ tick }) => [
    // Three quick glints and a long rest.
    { name, frame: tick % 96 < 24 ? Math.floor((tick % 96) / 8) : 3, base: -7 },
  ]])),
  kelp_drift: ({ state }) => [{ name: flagged(state, 'calavero.left_boot_taken') ? 'kelp_drift_bare' : 'kelp_drift' }],
  // Someone walking into the open ring walks in front of it.
  iris_door_open: ({ tick, anim: { anim, age } = {} }) => [anim === 'iris_opening' && age < IRIS_TICKS
    ? { name: 'iris_door_opening', frame: Math.floor((age / IRIS_TICKS) * SPRITES.iris_door_opening.frames), base: -24 }
    : { name: 'iris_door_open', frame: Math.floor(tick / 32) % 2, base: -24 }],

  intake_turbine: ({ state, tick }) => (flagged(state, 'selenostat.sluice_gear_freed')
    ? [{ name: 'intake_turbine_free', frame: Math.floor(tick / 5) % 6, floor: true }]
    : [{ name: 'intake_turbine', floor: true }]),
  intake_gear: ({ state, tick }) => {
    const [free, oil, pin] = ['sluice_gear_freed', 'sluice_gear_oiled', 'sluice_pin_fitted'].map((n) => flagged(state, `selenostat.${n}`));
    const name = free ? 'intake_gear_free' : oil && pin ? 'intake_gear_ready' : oil ? 'intake_gear_oiled' : pin ? 'intake_gear_pinned' : 'intake_gear';
    return [{ name, frame: Math.floor(tick / 6) % 4, shadow: 'large' }];
  },
  pressure_pillar: ({ entity, state }) => {
    const i = Math.max(0, PILLARS.indexOf(letterOf(entity)));
    const bar = barOf(state, i);
    const good = bar === 40 ? '_true' : '';
    const digits = String(bar);
    const { x, y } = entity;
    // 5 px digits, 1 px apart; a 1 is no narrower, so the figure never shuffles.
    const left = x - Math.floor((digits.length * 6 - 1) / 2);
    return [
      { name: 'pressure_pillar', shadow: 'large' },
      { name: `pillar_bar${good}`, x: x + PILLAR.bar.x, y: y + PILLAR.bar.y - 1, frame: clamp(Math.round(bar / 3), 0, 40) },
      { name: 'brass_letter', frame: i, y: y - 63 },
      ...[...digits].map((d, k) => ({ name: `pillar_digit${good}`, frame: Number(d), x: left + k * 6, y: y - 2 })),
    ];
  },
  pressure_valve: ({ entity, state, anim }) => {
    const latched = flagged(state, 'selenostat.act3_hydraulic_locked');
    const turning = anim.anim && anim.age >= 0 && anim.age < 24 ? Math.floor(anim.age / 4) % 4 : 0;
    return [
      { name: latched ? 'pressure_valve_latched' : 'pressure_valve', frame: turning, shadow: 'large' },
      { name: 'brass_letter', frame: 3 + Math.max(0, ['l', 'm', 'r'].indexOf(letterOf(entity))), y: entity.y + 2 },
    ];
  },
  reset_chain: () => [{ name: 'reset_chain', shadow: 'small' }],
  arch_gauge_board: ({ entity, state }) => [
    { name: 'arch_gauge_board', shadow: 'large' },
    ...PILLARS.map((_, i) => ({ name: 'board_bar', frame: clamp(Math.round(barOf(state, i) / 10), 0, 12), x: entity.x - 20 + i * 11, y: entity.y - 32 })),
  ],
  vane_log_4: () => [{ name: 'vane_log_4', shadow: 'large' }],
  arch_fig_roots: ({ state, tick }) => [{ name: 'arch_fig_roots', frame: flagged(state, 'selenostat.act3_hydraulic_locked') ? 1 : [1, 2, 1, 0][Math.floor(tick / 46) % 4], high: true }],
  arch_fractures: ({ state, tick }) => (flagged(state, 'selenostat.act3_hydraulic_locked')
    ? [{ name: 'arch_fractures_calm', high: true }]
    : [{ name: 'arch_fractures', frame: Math.floor(tick / 13) % 4, high: true }]),

  foucault_pendulum: ({ entity, state }) => {
    const [dx, dy] = pendulumAt(state);
    const { x, y } = entity;
    const top = y - PENDULUM_DROP;
    const long = PENDULUM_DROP + dy - BOB_H;
    const n = Math.max(Math.ceil(long / 8), Math.abs(dx)); // one pixel across at most from link to link
    return [
      { name: 'pendulum_shadow', x: x + dx, y: y + dy + 2, floor: true },
      ...Array.from({ length: n }, (_, i) => ({ name: 'pendulum_rod', x: Math.round(x + (dx * i) / n), y: top + Math.floor((long * i) / n), high: true })),
      { name: 'pendulum_mount', y: top, high: true },
      { name: coreLocked(state) ? 'foucault_pendulum_bright' : 'foucault_pendulum', x: x + dx, y: y + dy, high: true },
      ...(flagged(state, 'selenostat.vernier_aligned')
        ? [{ name: 'core_crosshair', frame: [0, 1, 2, 1][Math.floor(state.tick / 9) % 4], x: x + dx, y: y + dy - 18, high: true }] : []),
    ];
  },
  lunar_ephemeris: ({ entity, state, tick }) => [
    { name: 'lunar_ephemeris', shadow: 'large' },
    { name: 'ephemeris_readout', x: entity.x + READOUT.x, y: entity.y + READOUT.y, frame: CORE_RINGS.reduce((mask, ring, i) => mask + (ringOffset(state, ring) === 0 ? 1 << i : 0), Math.floor(tick / 22) % 2 ? 8 : 0) },
  ],
  vernier_console: ({ entity, state }) => {
    const aligned = flagged(state, 'selenostat.vernier_aligned');
    return [
      { name: 'vernier_console', shadow: 'large' },
      // Each ring's pointer stands under the index at the crown, or as many stops to one side as it is off.
      ...CORE_RINGS.map((ring, i) => {
        const a = -Math.PI / 2 + ringOffset(state, ring) * 0.6;
        const [rx, ry] = VERNIER.rings[i];
        return { name: 'vernier_pointer', frame: aligned ? 2 : 0, x: Math.round(entity.x + Math.cos(a) * rx), y: Math.round(entity.y + VERNIER.y + Math.sin(a) * ry) };
      }),
      ...(aligned ? [{ name: 'core_crosshair', frame: Math.floor(state.tick / 12) % 2, y: entity.y + VERNIER.y }] : []),
    ];
  },
  phaselock_lever: ({ state }) => [{
    name: coreLocked(state) ? 'phaselock_lever_down' : flagged(state, 'selenostat.vernier_aligned') ? 'phaselock_lever_ready' : 'phaselock_lever', shadow: 'large',
  }],
  epilogue_lift: ({ tick }) => [{ name: 'epilogue_lift', frame: Math.floor(tick / 34) % 2, shadow: 'large' }],
};

// Art laid flat in the street, by sprite: always underfoot.
const FLOOR_SPRITES = new Set(['mosaic_floor_medallion', 'quartz_medallion']);
// Art fixed to the face of a wall. It sorts from the back of that wall, because
// anyone who can overlap it is standing in front, or up on the terrace above.
const ON_WALLS = new Set(['archive_door', 'archive_cabinet', 'drain_arch', 'sluice_arch', 'rain_culvert']);
const SCENERY = new Set(['sea_parapet', 'cottage_door']);

const slugOf = (id) => String(id).split('.').pop();

function cardinalFacing(facing = 'down') {
  if (facing === 'down' || facing === 'up' || facing === 'left' || facing === 'right') return facing;
  if (String(facing).includes('left')) return 'left';
  if (String(facing).includes('right')) return 'right';
  if (String(facing).includes('up')) return 'up';
  return 'down';
}

const STREET_SHADOWS = {
  lemon_urn: 'small', olive_urn: 'small', flower_planter: 'large', stone_bench: 'large', cafe_chair: 'small',
  striped_parasol: 'large', wall_lantern: 'small', harbor_barrel_stack: 'large', mooring_rope_crates: 'large',
  signpost: 'small',
};

/** Someone who walks: facing picks the sprite, movement the frame. */
function actorProps(sprite, entity, state) {
  return [{
    name: `${sprite}_${cardinalFacing(entity.facing)}`,
    frame: actorFrame(state.tick, Boolean(entity.moving), entity.moveTicks ?? 0, sprite.startsWith('cat_')),
    shadow: 'feet',
  }];
}

/** What to draw for an entity: `[{ name, x, y, frame, sort, high, floor, shadow }]`. */
export function propsFor(entity, state) {
  const slug = slugOf(entity.id);
  const zone = String(entity.id).split('.')[0];
  // E8: Full entity ID first; short slug fallback restricted to terrace (R00).
  const make = PROPS[entity.id] ?? (zone === 'terrace' ? PROPS[slug] : null) ?? SPRITE_PROPS[entity.sprite];
  let list;
  if (make) {
    list = make({
      entity, state, tick: state.tick, anim: animOf(state, entity.id),
      flag: (name) => Boolean(state.flags[`${zone}.${name}`]),
      hasFlag: (fullId) => Boolean(state.flags[fullId]),
    });
  } else if (entity.sprite && SPRITES[`${entity.sprite}_${cardinalFacing(entity.facing)}`]) {
    // E6: Directional walking & idle sprites for npc_*, walker_*, cat_* (and any directional actor).
    list = actorProps(entity.sprite, entity, state);
  } else if (entity.sprite === 'laundry_line' && entity.w) {
    const name = entity.w <= 80 ? 'laundry_line_64' : entity.w >= 200 ? 'laundry_line_208' : entity.w >= 160 ? 'laundry_line_192' : 'laundry_line';
    list = [{ name, frame: sway(state.tick), high: true, base: LINE_BASE }];
  } else if (SPRITES[entity.sprite]) {
    const lantern = entity.sprite === 'wall_lantern';
    list = [{ name: entity.sprite, frame: Math.floor((state.tick + entity.x) / (lantern ? 17 : 12)), shadow: STREET_SHADOWS[entity.sprite] }];
  } else {
    // An entity that names art we lack shows a crate; one with no sprite is painted scenery.
    list = entity.sprite && !SCENERY.has(slug) ? [{ name: 'icon_unknown', x: entity.x - 8, y: entity.y - 8 }] : [];
  }
  return list.map((p) => ({
    x: entity.x, y: entity.y, frame: 0, ...p,
    // E5: Entity-level high: true lifts overhead props above Cheryl and NPCs.
    high: p.high ?? Boolean(entity.high),
    floor: p.floor ?? FLOOR_SPRITES.has(p.name),
    // Hung things with a known footing sort with the actors; the rest go over everyone.
    sorted: p.base != null,
    sort: entity.y + (p.base ?? 0) + (p.lift ?? 0) * 0.1 - (ON_WALLS.has(slug) ? TILE * 1.5 : 0),
    id: entity.id,
  }));
}

const onScreen = (x, y, w, h) => x < VIEW_W && y < VIEW_H && x + w > 0 && y + h > 0;

// --- World ------------------------------------------------------------------------
/** Copy the visible part of a room-sized canvas. */
function copyLayer(ctx, layer, cam, width, height) {
  const sx = Math.max(0, cam.x);
  const sy = Math.max(0, cam.y);
  const w = Math.min(width, cam.x + VIEW_W) - sx;
  const h = Math.min(height, cam.y + VIEW_H) - sy;
  if (w > 0 && h > 0) ctx.drawImage(layer, sx, sy, w, h, sx - cam.x, sy - cam.y, w, h);
}

const LIVE_KINDS = { 1: 'water', 2: 'parapet', 3: 'parapet_east', 4: 'outfall', 5: 'grating', 6: 'shaft', 7: 'brine' };

function drawLiveCells(ctx, baked, tiles, cam, state) {
  const c0 = Math.max(0, Math.floor(cam.x / TILE));
  const r0 = Math.max(0, Math.floor(cam.y / TILE));
  const c1 = Math.min(baked.cols - 1, Math.floor((cam.x + VIEW_W - 1) / TILE));
  const r1 = Math.min(baked.tileRows - 1, Math.floor((cam.y + VIEW_H - 1) / TILE));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const v = baked.live[r * baked.cols + c];
      if (!v) continue;
      const x = c * TILE - cam.x;
      const y = r * TILE - cam.y;
      drawWaterCell(ctx, tiles, LIVE_KINDS[v] ?? 'water', c, r, x, y, state.tick);
    }
  }
}

// Life on No. 4 Terrace that nobody can touch, so it lives here and not in the room data.
// Everything is placed from the tick alone: `at` offsets keep the group out of step.
const SKIFFS = [
  { name: 'bay_skiff_red', x: 5, y: 36, at: 0 },
  { name: 'bay_skiff_cream', x: 5, y: 176, at: 95 },
];
const BUTTERFLIES = [
  { name: 'butterfly_white', x: 306, y: 74, rx: 26, ry: 9, turn: 58, at: 0 },
  { name: 'butterfly_yellow', x: 350, y: 90, rx: 22, ry: 8, turn: 47, at: 130 },
  { name: 'butterfly_blue', x: 268, y: 62, rx: 18, ry: 11, turn: 66, at: 260 },
];
/** After dark, two moths have the lamp by the front door instead. */
const MOTHS = [
  { name: 'moth_pale', x: 61, y: 43, rx: 12, ry: 6, turn: 17, at: 0 },
  { name: 'moth_pale', x: 57, y: 50, rx: 9, ry: 7, turn: 13, at: 97 },
];
const CHIMNEY = { x: 169, y: 5, puffs: 5, every: 44 };

/** Skiffs rocking in the strip of bay west of the parapet. The bay is empty once the city changes. */
function drawSkiffs(ctx, sprites, cam, tick) {
  for (const { name, x, y, at } of SKIFFS) {
    const t = tick + at;
    const bob = Math.round(Math.sin(t / 38) * 2 + Math.sin(t / 131) * 5);
    const { w, h, ax, ay } = SPRITES[name];
    if (!onScreen(x - ax - cam.x, y + bob - ay - cam.y, w, h)) continue;
    drawSprite(ctx, sprites, name, x - cam.x, y + bob - cam.y, Math.floor(t / 26));
  }
}

function drawButterflies(ctx, sprites, cam, tick, list = BUTTERFLIES) {
  for (const { name, x, y, rx, ry, turn, at } of list) {
    if (!onScreen(x - rx - 8 - cam.x, y - ry - 8 - cam.y, rx * 2 + 16, ry * 2 + 16)) continue;
    const t = tick + at;
    const a = t / turn;
    const bx = Math.round(x + Math.sin(a) * rx) - cam.x;
    const by = Math.round(y + Math.sin(a * 2) * ry + Math.sin(t / 9)) - cam.y;
    // A few quick beats, then a glide with the wings open.
    const frame = t % 70 < 50 ? [0, 1, 2, 1][Math.floor(t / 4) % 4] : 0;
    if (onScreen(bx - 4, by - 3, 9, 7)) drawSprite(ctx, sprites, name, bx, by, frame);
  }
}

/** The chimney stands at the top of the map, so its smoke curls away west over the roof to be seen. */
function drawSmoke(ctx, sprites, cam, tick) {
  const { x, y, puffs, every } = CHIMNEY;
  ctx.save();
  for (let i = puffs - 1; i >= 0; i--) {
    const age = (tick % every) + i * every;
    const k = age / (puffs * every);
    const px = Math.round(x - 58 * k ** 1.2) - cam.x;
    const py = Math.round(y + 4 * k - 2.5 * Math.sin(k * 9)) - cam.y;
    if (!onScreen(px - 7, py - 7, 15, 15)) continue;
    ctx.globalAlpha = Math.min(1, age / 10) * (0.92 - 0.72 * k);
    drawSprite(ctx, sprites, 'chimney_puff', px, py, Math.min(4, Math.floor(k * 5)));
  }
  ctx.restore();
}

// Calavero's own small life. The bake says where the flowers and chimneys are, and
// the lists are built once per bake; drawing culls to the view.
const cityLife = new WeakMap();

function lifeOf(baked) {
  if (!cityLife.has(baked)) {
    const kinds = ['butterfly_white', 'butterfly_yellow', 'butterfly_blue'];
    const beds = baked.life.flowers.filter((bed) => hash(bed.seed, 951) > 0.3);
    // Two more keep Vera company, and two work the conservatory's front.
    const spots = [...beds, { x: 210, y: 214, seed: 3 }, { x: 292, y: 208, seed: 8 }, { x: 176, y: 306, seed: 5 }, { x: 314, y: 308, seed: 11 }];
    cityLife.set(baked, {
      butterflies: spots.map(({ x, y, seed }) => ({
        name: kinds[seed % 3], x, y, rx: 12 + (seed % 9), ry: 6 + (seed % 4), turn: 46 + (seed % 5) * 6, at: seed * 37,
      })),
      chimneys: baked.life.chimneys.filter((_, i) => i % 2 === 0),
    });
  }
  return cityLife.get(baked);
}

/** Thin breakfast smoke, drifting inland from every other chimney. */
function drawCitySmoke(ctx, sprites, cam, tick, chimneys) {
  const puffs = 4;
  const every = 52;
  ctx.save();
  for (const { x, y } of chimneys) {
    if (!onScreen(x - 40 - cam.x, y - 34 - cam.y, 56, 42)) continue;
    const at = tick + x * 7;
    for (let i = puffs - 1; i >= 0; i--) {
      const age = (at % every) + i * every;
      const k = age / (puffs * every);
      ctx.globalAlpha = Math.min(1, age / 12) * (0.7 - 0.62 * k);
      const px = Math.round(x - 26 * k ** 1.3 + 2 * Math.sin(k * 8 + x)) - cam.x;
      drawSprite(ctx, sprites, 'chimney_puff', px, Math.round(y - 2 - 24 * k) - cam.y, Math.min(3, Math.floor(k * 4)));
    }
  }
  ctx.restore();
}

/** The tremor going out through the paving from the bird bath, in rings, while its water climbs. */
function drawTremorRings(ctx, room, cam, tick) {
  const bath = entityAt(room, 'catch_basin');
  if (!bath) return;
  const [cx, cy] = [bath.x - cam.x, bath.y + 6 - cam.y];
  const [, mid, lit, foam] = RAMPS.sea;
  const b = brush(ctx);
  for (let i = 0; i < 3; i++) {
    const r = 18 + ((Math.floor(tick * 0.8) + i * 26) % 78);
    const color = r < 44 ? foam : r < 70 ? lit : mid;
    const n = Math.round(r * 2.6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const [x, y] = [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.55)];
      b(mid, x, y + 1, 3, 1);
      b(color, x, y, 3, 1);
    }
  }
}

const BOB_TICKS = 8; // half a footstep

/** Climbing lifts a walker a pixel with each tread. The shadow stays on the stone. */
function stairBob(state, world, { x, y, moving, moveTicks = 0 }) {
  return moving && Math.floor(moveTicks / BOB_TICKS) % 2 === 1 && engine.isOnStairs(state, world, x, y) ? 1 : 0;
}

/** Ease a prop along its rail. Only `viewState` remembers where it was; a fresh one snaps. */
function glideTo(view, key, x, tick) {
  const last = view.glides[key];
  const step = last ? Math.max(0, tick - last.tick) * 2 : Infinity;
  const at = last ? last.x + clamp(x - last.x, -step, step) : x;
  view.glides[key] = { x: at, tick };
  return at;
}

// --- The bay running out ---------------------------------------------------------------
// The phase has already changed when the reveal begins, so the map is the dry one throughout. Until
// the harbor_drain cue the sea is painted back over it, and then taken away again. All of it follows
// from where the script has got to: outside those few steps there is nothing here to draw.
const REVEAL = 'calavero.changed_reveal';
const SEAWALL = 944; // the water's edge at high tide
const HEAVE = { ticks: 16, y: 916 }; // the last swell, over the lip of the wall and the crown of P6
const EBB = { ticks: 100, y: 1156 }; // then all the way out, slowly to begin with
const SLICE = 4; // the edge is cut this fine
const STRANDING = {
  'calavero.city.skiff_bella_fortuna': 'bella', 'calavero.city.skiff_pier_aground': 'teal', 'calavero.city.skiff_east_aground': 'ochre',
};
const P6_ARCH = 'calavero.city.sluice_arch';
const UNDER_WATER = new Set([P6_ARCH, 'calavero.city.tackle_box', 'calavero.city.sluice_pin']);

/** Ticks since the plug was pulled, -1 before it, or null when the reveal is not showing the bay. */
function drainAge(state, world) {
  const frame = state.currentRoom === 'calavero.city' && state.script?.stack?.find((f) => f.id === REVEAL);
  const steps = frame && world.scripts?.[REVEAL];
  const cue = steps ? steps.findIndex((s) => s.sfx === 'harbor_drain') : -1;
  if (cue < 0) return null;
  // A step that is being waited for has already been passed.
  const next = frame.at[0];
  if (next <= cue) return -1;
  // The hold on P6 is the second step. Once the pan west is over, everything is as it will stay.
  if (next > cue + 4) return null;
  const spent = steps.slice(cue + 1, next).reduce((sum, s) => sum + (s.ticks ?? s.wait ?? 0), 0);
  return spent - (state.script.wait?.left ?? 0);
}

/** The state of the tide: `{ age, line, edge(x) }`, or null when there is none to draw. */
function drainOf(state, world) {
  const age = drainAge(state, world);
  if (age === null) return null;
  const heave = clamp(age / HEAVE.ticks, 0, 1);
  const ebb = clamp((age - HEAVE.ticks) / EBB.ticks, 0, 1);
  const line = SEAWALL + (HEAVE.y - SEAWALL) * heave * (2 - heave) + (EBB.y - HEAVE.y) * ebb ** 1.7;
  // Still at first, a little uneven along the wall, and ragged once it is off it.
  const loose = Math.max(heave * 0.3, clamp((line - SEAWALL - 14) / 40, 0, 1));
  const { tick } = state;
  return { age, line, edge: (x) => Math.round(line + loose * (Math.sin(x / 23 + tick / 15) * 3 + Math.sin(x / 61 - tick / 22) * 5)) };
}

/** Whether a cell of the changed map was sea before it. */
function wasSea(world, room, c, r) {
  const before = world.rooms[room.id];
  const at = (from) => from.legend[from.ground[r]?.[c]];
  return at(before) === 'bay_water' && at(room) !== 'bay_water';
}

/** The sea that is still there, its foam, and the wet it leaves behind. */
function drawEbb(ctx, tiles, P, room, world, cam, drain, tick) {
  const b = brush(ctx, -cam.x, -cam.y);
  const wallRow = SEAWALL / TILE;
  const lastRow = Math.min(room.ground.length - 1, Math.floor((cam.y + VIEW_H - 1) / TILE));
  for (let c = Math.max(0, Math.floor(cam.x / TILE)); c * TILE < cam.x + VIEW_W && c < room.ground[0].length; c++) {
    // The swell comes over the wall wherever there is sea at its foot, and never over the pier.
    const isSea = (r) => wasSea(world, room, c, Math.max(r, wallRow));
    const edges = [];
    for (let x = c * TILE; x < (c + 1) * TILE; x += SLICE) edges.push(drain.edge(x));
    const top = Math.floor(Math.min(...edges) / TILE);
    for (let r = Math.max(top, Math.floor(cam.y / TILE)); r <= lastRow; r++) {
      if (!isSea(r)) continue;
      const water = () => drawWaterCell(ctx, tiles, 'water', c, r, c * TILE - cam.x, r * TILE - cam.y, tick);
      if (edges.every((e) => e <= r * TILE)) { water(); continue; }
      edges.forEach((e, i) => {
        if (e >= (r + 1) * TILE) return;
        const y = Math.max(e, r * TILE);
        ctx.save();
        ctx.beginPath();
        ctx.rect(c * TILE + i * SLICE - cam.x, y - cam.y, SLICE, (r + 1) * TILE - y);
        ctx.clip();
        water();
        ctx.restore();
      });
    }
    if (drain.age < 0) continue;
    edges.forEach((e, i) => {
      const x = c * TILE + i * SLICE;
      if (!isSea(Math.floor(e / TILE))) return;
      // A white seam, a copper lip under it, and a second broken line where the backwash meets it.
      b('#ffffff', x, e, SLICE, 3);
      b(P.sea[3], x, e + 3, SLICE, 2);
      if (hash(x, tick >> 3, 911) < 0.55) b('#fff3e0', x, e + 7 + Math.floor(hash(x, 5, 912) * 3), SLICE, 1);
      if (drain.line < SEAWALL + TILE) return;
      if (isSea(Math.floor((e - 9) / TILE))) b('rgba(224,154,107,0.30)', x, e - 9, SLICE, 9);
      const fleck = e - 4 - Math.floor(hash(x, 7, 913) * 16);
      if (hash(x, tick >> 4, 914) < 0.3 && isSea(Math.floor(fleck / TILE))) b('#ffe6cc', x, fleck, SLICE, 1);
    });
  }
}

/** The shore of what is left of the bay, lapping. While the sea is still going out, only as much as it has left. */
function drawShore(ctx, { x, y, frames }, cam, tick, drain) {
  const canvas = frames[[0, 1, 2, 1][Math.floor(tick / 26) % 4]];
  const bottom = drain ? Math.max(0, Math.round(drain.line) - cam.y) : VIEW_H;
  const [left, top] = [Math.max(0, x - cam.x), Math.max(0, y - cam.y)];
  const w = Math.min(VIEW_W, x + canvas.width - cam.x) - left;
  const h = Math.min(VIEW_H, bottom, y + canvas.height - cam.y) - top;
  if (w > 0 && h > 0) ctx.drawImage(canvas, left + cam.x - x, top + cam.y - y, w, h, left, top, w, h);
}

/** What stands on the sea-bed while the water is going down: afloat, half out of it, or not to be seen. */
function drainProps(entity, props, drain, tick) {
  if (entity.id === 'calavero.fisherman') return []; // he goes down there once it is safe to
  const paint = STRANDING[entity.id];
  if (paint) {
    const left = entity.y + 10 - drain.edge(entity.x); // how much water is left under her
    if (left <= 0) return props;
    // One dip as the keel finds the mud, and over she goes.
    const [frame, sink] = left > 36 ? [0, Math.round(Math.sin(tick / 14))] : left > 17 ? [1, 5] : [2, 2];
    return props.map((p) => ({ ...p, name: `skiff_afloat_${paint}`, frame, y: entity.y + sink }));
  }
  if (!UNDER_WATER.has(entity.id)) return props;
  return drain.age < HEAVE.ticks ? [] : props.map((p) => ({ ...p, clipY: drain.edge(entity.x) }));
}

// --- Pressure, repeated where it is changed ---------------------------------------------------
const VAULT = 'selenostat.u06';
const VALVES = ['l', 'm', 'r'];
const STRIP_Y = 179; // bare basalt between the lectern's foot and the valve wheels
const TRANSFER_TICKS = 52;
const REFUSAL_TICKS = 40;
const SHAKE = [-2, 2, -2, 2, -1, 1, 0];

/** The channel whose valve has just been refused, or -1. Its script stays in the 'else' of the write. */
function refusedValve(state) {
  const frame = state.script?.stack?.find(({ id, at }) => at[1] === 'else' && id.startsWith(`${VAULT}.valve_`));
  return frame ? VALVES.indexOf(frame.id.split('.')[2].slice(-1)) : -1;
}

/**
 * Remember when pressure last moved, and from which channel. Only a valve takes twenty from one and
 * gives ten to each of the others; the reset chain and a freshly entered room are no transfer.
 */
function watchPressure(view, state) {
  const bars = PILLARS.map((_, i) => barOf(state, i));
  const last = view.pressure;
  const now = { bars, from: last?.from ?? null, refused: last?.refused ?? null };
  if (last && bars.some((bar, i) => bar !== last.bars[i])) {
    const source = bars.findIndex((bar, i) => bar === last.bars[i] - 20);
    const isValve = source >= 0 && bars.every((bar, i) => i === source || bar === last.bars[i] + 10);
    now.from = isValve ? { source, bars: last.bars, tick: state.tick } : null;
  }
  const source = refusedValve(state);
  now.refused = source < 0 ? null : now.refused ?? { source, tick: state.tick };
  view.pressure = now;
  const within = (event, ticks) => (event && state.tick >= event.tick && state.tick - event.tick < ticks ? { ...event, age: state.tick - event.tick } : null);
  return { bars, transfer: within(now.from, TRANSFER_TICKS), refusal: within(now.refused, REFUSAL_TICKS) };
}

/** Channels A, B and C in the floor over the L, M and R wheels, plus continuous cross-manifold & riser pipes. */
function drawRepeater(ctx, sprites, room, state, cam, view) {
  const stations = VALVES.map((ch) => entityAt(room, `valve_${ch}`)?.x);
  if (stations.some((x) => x === undefined)) return;
  const valveY = entityAt(room, 'valve_m')?.y ?? 232;
  const { bars, transfer, refusal } = watchPressure(view, state);
  const b = brush(ctx, -cam.x, -cam.y);
  const { w, h, tube, arrow } = REPEATER;
  const left = stations.map((x) => x - (w >> 1));

  // Vertical brass riser pipes connecting each pillar (y = 126) through its repeater plate down to its valve (y = 232).
  for (const sx of stations) {
    b(UI.outline, sx - 3, 126, 7, valveY - 126);
    b(RAMPS.brass[1], sx - 2, 126, 5, valveY - 126);
    b(RAMPS.brass[2], sx - 2, 126, 3, valveY - 126);
    b(RAMPS.brass[3], sx - 1, 126, 1, valveY - 126);
    // Bolted brass floor anchor collars where each riser clears the repeater plate and grating kerb.
    for (const cy of [132, STRIP_Y - 4, STRIP_Y + h, 206]) {
      b(UI.outline, sx - 5, cy, 11, 4);
      b(RAMPS.brass[2], sx - 4, cy + 1, 9, 2);
      b(RAMPS.brass[3], sx - 4, cy + 1, 7, 1);
    }
  }

  // Continuous horizontal brass cross-manifold linking Valve L -- Valve M -- Valve R cleanly across the grating.
  const [mLeft, mRight, mY] = [stations[0], stations[2], valveY - 2];
  b(UI.outline, mLeft, mY, mRight - mLeft, 9);
  b(RAMPS.brass[0], mLeft, mY + 7, mRight - mLeft, 1);
  b(RAMPS.brass[1], mLeft, mY + 1, mRight - mLeft, 6);
  b(RAMPS.brass[2], mLeft, mY + 1, mRight - mLeft, 4);
  b(RAMPS.brass[3], mLeft, mY + 2, mRight - mLeft, 1);
  // Riveted manifold coupling flanges along each inter-valve span.
  for (const cx of [stations[0] + 32, stations[0] + 64, stations[1] + 32, stations[1] + 64]) {
    b(UI.outline, cx - 2, mY - 1, 5, 11);
    b(RAMPS.brass[2], cx - 1, mY, 3, 9);
    b(RAMPS.brass[3], cx - 1, mY, 1, 9);
    b(RAMPS.brass[0], cx + 1, mY + 1, 1, 7);
  }

  // One pipe runs behind all three plates. A slug of light goes out along it each way from the source.
  const [from, to] = [left[0] + w, left[2]];
  b(UI.outline, from, STRIP_Y + 5, to - from, 5);
  b(RAMPS.brass[1], from, STRIP_Y + 6, to - from, 3);
  b(RAMPS.brass[3], from, STRIP_Y + 6, to - from, 1);
  if (transfer && transfer.age < 30) {
    for (const way of [-1, 1]) {
      const x = Math.round(stations[transfer.source] + way * (w / 2 + transfer.age * 5));
      if (x - 5 >= from && x + 5 <= to) b('#e2fdff', x - 5, STRIP_Y + 6, 10, 3);
    }
  }

  bars.forEach((bar, i) => {
    const isSource = transfer?.source === i;
    let [x, y] = [left[i], STRIP_Y];
    // The source gives way first; the others lift as it reaches them.
    if (isSource && transfer.age < 12) y += 2;
    else if (transfer && !isSource && transfer.age >= 10 && transfer.age < 20) y -= 2;
    const isRefused = refusal?.source === i;
    if (isRefused) x += SHAKE[Math.min(SHAKE.length - 1, refusal.age >> 1)];
    const lamps = (n) => clamp(Math.round(n / 10), 0, 12);
    const draw = (name, dx, dy, frame) => drawSprite(ctx, sprites, name, x + dx - cam.x, y + dy - cam.y, frame);
    draw('repeater_plate', 0, 0, i);
    draw('repeater_bar', tube.x, tube.y, lamps(bar));
    if (transfer) {
      // The lamps that have changed blink before they settle, so the amount is seen to move.
      const was = lamps(transfer.bars[i]);
      const [lo, hi] = [Math.min(was, lamps(bar)), Math.max(was, lamps(bar))];
      const lit = transfer.age < 28 && Math.floor(transfer.age / 4) % 2 === 0;
      for (let n = lo; n < hi && lit; n++) b(isSource ? '#ff8a50' : '#ffffff', x + tube.x + n * tube.step, y + tube.y, tube.lamp, tube.h);
      const slide = Math.floor(transfer.age / 3) % 6;
      draw('repeater_arrow', arrow.x - 1, arrow.y + (isSource ? slide - 2 : 2 - slide), isSource ? 0 : 1);
    }
    if (isRefused) {
      draw('repeater_arrow', arrow.x - 1, arrow.y, 2);
      for (const edge of [0, h - 1]) b('#ff5a40', x, y + edge, w, 1);
    }
  });
}

// --- Lockdown in the relay hall and the dampener gallery ---------------------------------------
// Three beacons on the brass rails of each, for the optical, acoustic and hydraulic locks in turn,
// and a cold mist off whatever the floor opens on to: `[x, y, half-width]`, a puff at a time.
const LOCKDOWN = {
  // Hatch #0 is at (184, 56). Nothing here comes within five tiles of it, and all three beacons are in
  // view both from there and from the status board.
  'selenostat.u01': { beacons: [[280, 98], [312, 120], [344, 120]], mist: [[208, 178, 40], [288, 200, 40], [200, 228, 44], [268, 254, 48]] },
  // Here they hang under the three forks, one apiece to look at, so each is lettered for its lock.
  'selenostat.u02': { lettered: true, beacons: [[128, 184], [216, 184], [304, 184]], mist: [[136, 212, 44], [216, 226, 52], [296, 212, 44], [232, 244, 48]] },
};
const lockdownOf = (room, state) => (state.cityPhase === 'changed' && Object.hasOwn(LOCKDOWN, room.id) ? LOCKDOWN[room.id] : null);
const BEACON_TURN = 176; // ticks for a lamp to go once round
/** How far round beacon `i` has turned, 0..1. They follow one another along the rail. */
const beaconTurn = (tick, i) => ((tick + i * 58) % BEACON_TURN) / BEACON_TURN;

// U01: a lamp on the south face of each pier. They go out in lockdown, where amber means a lock not yet set.
const PIER_LAMPS = [[144, 177], [144, 305], [352, 225], [352, 305]];

function drawPierLight(ctx, room, state, cam) {
  if (lockdownOf(room, state)) return;
  PIER_LAMPS.forEach(([x, y], i) => {
    const flicker = Math.sin(state.tick / 19 + i * 2.1) * 0.04;
    drawGlow(ctx, cam, LAMPLIGHT, x, y - 7, 28, 22, 0.55 + flicker);
    drawGlow(ctx, cam, LAMPLIGHT, x, y + 10, 40, 14, 0.4 + flicker);
  });
}

function drawBeacons(ctx, sprites, room, state, cam) {
  if (room.id === 'selenostat.u01') {
    for (const [x, y] of PIER_LAMPS) {
      if (onScreen(x - 6 - cam.x, y - 16 - cam.y, 12, 16)) drawSprite(ctx, sprites, 'pier_lamp', x - cam.x, y - cam.y, lockdownOf(room, state) ? 0 : 1);
    }
  }
  const { beacons = [], lettered } = lockdownOf(room, state) ?? {};
  beacons.forEach(([x, y], i) => {
    if (!onScreen(x - 7 - cam.x, y - 16 - cam.y, 14, 27)) return;
    const frame = state.flags[LOCKS[i]] ? 4 : Math.floor(beaconTurn(state.tick, i) * 4);
    drawSprite(ctx, sprites, 'lockdown_beacon', x - cam.x, y - cam.y, frame);
    if (lettered) drawSprite(ctx, sprites, 'lock_letter', x - cam.x, y + 1 - cam.y, i);
  });
}

/** A slow amber sweep from each beacon until its lock is set, and mist that thins as they are. */
function drawLockdownLight(ctx, room, state, cam) {
  const { beacons, mist } = lockdownOf(room, state) ?? {};
  if (!beacons) return;
  const { tick } = state;
  const set = LOCKS.filter((flag) => state.flags[flag]).length;
  mist.forEach(([x, y, rx], i) => {
    const drift = Math.round(Math.sin(tick / 90 + i * 1.7) * 14);
    drawGlow(ctx, cam, MIST, x + drift, y, rx, 13, (0.62 + Math.sin(tick / 47 + i * 2.1) * 0.16) * (1 - set * 0.2));
  });
  beacons.forEach(([x, y], i) => {
    if (state.flags[LOCKS[i]]) { drawGlow(ctx, cam, MOON, x, y - 8, 22, 16, 0.5); return; }
    const facing = 0.5 - 0.5 * Math.cos(beaconTurn(tick, i) * Math.PI * 4);
    drawGlow(ctx, cam, AMBER, x, y - 8, 30, 22, 0.25 + facing * 0.45);
  });
}

const EMOTE_TICKS = 75; // as in engine/simulation.js
// Frame of each bubble by its age: dots add up and hold, a heart beats, a mark flutters.
const EMOTE_FRAMES = {
  busy: (age) => [0, 1, 2, 2][Math.floor(age / 9) % 4],
  cat: (age) => Math.floor(age / 12) % 2,
  pigeons: (age) => Math.floor(age / 7) % 2,
};

/** The bubble over a passer-by whom Cheryl has just clicked or bumped, clear of all lighting, or nothing. */
function emoteProps(entity, props, state) {
  const { kind, tick } = state.npcStates?.[entity.id]?.emote ?? {};
  const age = state.tick - tick;
  if (!Object.hasOwn(EMOTE_FRAMES, kind ?? '') || !(age >= 0 && age < EMOTE_TICKS) || props.length === 0) return [];
  const head = Math.max(...props.map((p) => SPRITES[p.name].ay));
  const rise = Math.max(0, 3 - Math.floor(age / 2)); // it pops up over the first six ticks
  return [{ name: `emote_${kind}`, frame: EMOTE_FRAMES[kind](age), x: entity.x, y: Math.round(entity.y) - head + rise, high: true, above: true }];
}

// Ticks of the ride down the brass chute, from its animation. The seams and the thud are in the sound.
const CHUTE = { seams: [9, 29, 46], out: 50, air: 60, land: 77, up: 93 };
const CHUTE_LIP = 103; // she comes out from under it

const chuteAge = ({ mode, cheryl, tick }) => (mode === 'script' && cheryl.anim === 'chute_slide' ? tick - cheryl.animTick : null);

/** The pipe jumps as she goes by each seam. */
function chuteRattle(state) {
  const age = chuteAge(state);
  if (age === null || !CHUTE.seams.some((at) => age >= at && age < at + 8)) return 0;
  return Math.floor(age / 2) % 2 ? 1 : -1;
}

/** Cheryl on her way out of the chute: feet first, head over heels, and sat on the floor. Null once she is up. */
function chuteRide(state) {
  const age = chuteAge(state);
  if (age === null || age >= CHUTE.up) return null;
  if (age < CHUTE.out) return [];
  const { x, y } = state.cheryl;
  const her = { name: 'cheryl_tumble', x, id: 'cheryl', sort: y + 0.5 };
  if (age < CHUTE.air) return [{ ...her, y: Math.round(104 + (age - CHUTE.out) * 2.2), frame: 0, clipTop: CHUTE_LIP }];
  if (age < CHUTE.land) {
    const k = (age - CHUTE.air) / (CHUTE.land - CHUTE.air);
    return [{ ...her, y: Math.round(126 + (y - 126) * k), bob: Math.round(Math.sin(k * Math.PI) * 14), frame: 1 + Math.floor(k * 3), shadow: 'feet' }];
  }
  const spread = age - CHUTE.land;
  const dust = spread < 12 ? [-1, 1].map((side) => ({
    name: 'chimney_puff', x: x + side * (8 + spread), y: y - 2 - (spread >> 2), frame: Math.min(4, spread >> 1), id: 'dust', sort: y + 1,
  })) : [];
  return [{ ...her, y, frame: 4, shadow: 'feet' }, ...dust];
}

function drawActors(ctx, sprites, room, state, world, cam, spans, view, drain) {
  const low = [];
  const high = [];
  const floor = [];
  for (const entity of engine.getVisibleEntities(room, state, world)) {
    if (entity.x == null) continue;
    const bob = stairBob(state, world, entity);
    const standing = propsFor(entity, state).map((prop) => ({ ...prop, bob }));
    const props = drain ? drainProps(entity, standing, drain, state.tick) : standing;
    const rail = props.find((p) => p.glide);
    if (rail) {
      const x = glideTo(view, rail.glide, rail.x, state.tick);
      for (const p of props) if (p.glide) p.x = x;
    }
    high.push(...emoteProps(entity, props, state));
    for (const p of props) (p.floor ? floor : p.high && !p.sorted ? high : low).push(p);
  }
  const { cheryl } = state;
  const cx = Math.round(cheryl.x);
  const cy = Math.round(cheryl.y);
  const cherylAnim = state.mode === 'script'
    ? (/^reach/.test(cheryl.anim ?? '') ? 'reach' : cheryl.anim ?? null)
    : null;
  const ride = chuteRide(state);
  if (ride) low.push(...ride);
  // Props are wider than the tile they block, so level with one she stands in front.
  else if (!state.isCherylAway) low.push({
    name: `cheryl_${cheryl.facing}`, x: cx, y: cy, sort: cheryl.y + 0.5, id: 'cheryl', shadow: 'feet', bob: stairBob(state, world, cheryl),
    frame: cherylFrame(cheryl.moving ? cheryl.moveTicks ?? state.tick : state.tick, cheryl.moving, cherylAnim),
  });
  // Arches and pergolas cover whoever is under them, and nobody who has come out in front.
  for (const span of spans) low.push({ span, sort: span.base, id: '' });
  low.sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const visible = (p) => {
    if (p.span) return onScreen(p.span.x - cam.x, p.span.y - cam.y, p.span.w, p.span.h);
    if (p.sign) {
      const [sx, sy] = chordSignRect(p, cam);
      return onScreen(p.x - (p.w >> 1) - cam.x, sy, p.w, p.h) && onScreen(sx, sy, p.w, p.h);
    }
    const s = SPRITES[p.name];
    return onScreen(p.x - s.ax - cam.x, p.y - s.ay - cam.y, s.w, s.h);
  };
  for (const p of floor.filter(visible)) drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - cam.y, p.frame);
  const drawn = low.filter(visible);
  for (const p of drawn) {
    if (p.shadow === 'feet') drawSprite(ctx, sprites, 'shadow_small', p.x - cam.x, p.y - cam.y);
    else if (p.shadow) drawSprite(ctx, sprites, `shadow_${p.shadow}`, p.x + 2 - cam.x, p.y + 6 - cam.y);
  }
  for (const p of drawn) {
    if (p.span) ctx.drawImage(p.span.canvas, p.span.x - cam.x, p.span.y - cam.y);
    else if (p.clipY !== undefined) {
      if (p.clipY <= cam.y) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, p.clipY - cam.y);
      ctx.clip();
      drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - cam.y, p.frame);
      ctx.restore();
    } else if (p.clipTop !== undefined) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, p.clipTop - cam.y, VIEW_W, VIEW_H);
      ctx.clip();
      drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - cam.y, p.frame);
      ctx.restore();
    } else drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - (p.bob ?? 0) - cam.y, p.frame);
  }
  return high.filter(visible);
}

// --- Atmosphere ---------------------------------------------------------------------
const beamCache = new Map();

/** Slanting light, dithered so that it stays within the palette's feel. */
function beams(P) {
  if (!beamCache.has(P.name)) {
    const s = createSurface(VIEW_W * 2, VIEW_H);
    s.ctx.fillStyle = P.sun;
    for (let y = 0; y < VIEW_H; y++) {
      for (let x = 0; x < VIEW_W * 2; x++) {
        // The pattern repeats every VIEW_W so that it can scroll without a seam.
        const u = (((x + y * 0.75) % VIEW_W) + VIEW_W) % VIEW_W;
        let v = 0;
        for (const [at, w] of [[60, 26], [118, 12], [250, 34], [330, 10]]) v = Math.max(v, 1 - Math.abs(u - at) / w);
        if (v * (1 - y / (VIEW_H * 1.15)) > dither(x, y) * 0.8 + 0.08) s.ctx.fillRect(x, y, 1, 1);
      }
    }
    beamCache.set(P.name, s.canvas);
  }
  return beamCache.get(P.name);
}

const SUN = [255, 208, 112];
const MOON = [78, 216, 230];
const GREEN = [96, 220, 140];
const RED = [230, 70, 48];
const AMBER = [242, 159, 56];
const MIST = [84, 116, 132];

/** A dithered light, painted once. `strength(x, y)` is 0..1. */
function lightPlate(key, w, h, [r, g, b], strength) {
  if (!beamCache.has(key)) {
    const s = createSurface(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Four flat steps, dithered into one another, so the light reads as pixel art.
        const level = Math.floor(clamp(strength(x, y), 0, 1) * 4 + dither(x, y));
        if (level < 1) continue;
        s.ctx.fillStyle = `rgba(${r},${g},${b},${(Math.min(4, level) * 0.17).toFixed(2)})`;
        s.ctx.fillRect(x, y, 1, 1);
      }
    }
    beamCache.set(key, s.canvas);
  }
  return beamCache.get(key);
}

function drawLight(ctx, cam, plate, x, y, alpha) {
  const dx = Math.round(x) - cam.x;
  const dy = Math.round(y) - cam.y;
  if (!onScreen(dx, dy, plate.width, plate.height)) return;
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(plate, dx, dy);
}

/** A round pool or halo of light centred on a room point. */
function drawGlow(ctx, cam, tint, x, y, rx, ry, alpha) {
  const plate = lightPlate(`glow ${tint} ${rx} ${ry}`, rx * 2, ry * 2, tint, (px, py) => 1 - Math.hypot((px + 0.5 - rx) / rx, (py + 0.5 - ry) / ry));
  drawLight(ctx, cam, plate, x - rx, y - ry, alpha);
}

/** A column of light falling `h` px from the vault and ending on (x, y). */
function drawShaftLight(ctx, cam, tint, x, y, h, half, alpha) {
  const w = half * 2 + 12;
  const plate = lightPlate(`column ${tint} ${h} ${half}`, w, h, tint, (px, py) => {
    const reach = half * 0.7 + (half * 0.3 + 5) * (py / h);
    const across = Math.abs(px + 0.5 - w / 2) / reach;
    if (across > 1) return 0;
    const streak = Math.sin(px * 0.9) * 0.12;
    return (1 - across ** 2 * 0.75 + streak) * Math.min(1, py / 26 + 0.25) * 0.85;
  });
  drawLight(ctx, cam, plate, x - w / 2, y - h, alpha);
}

/** A straight ray between two room points: a soft dithered sheath round a hard bright core. */
function drawRay(ctx, cam, tint, x0, y0, x1, y1, alpha, half = 6) {
  const pad = half + 1;
  const [left, top] = [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad];
  const [w, h] = [Math.abs(x1 - x0) + pad * 2, Math.abs(y1 - y0) + pad * 2];
  if (!onScreen(left - cam.x, top - cam.y, w, h)) return;
  const [ax, ay, bx, by] = [x0 - left, y0 - top, x1 - left, y1 - top];
  const span = (bx - ax) ** 2 + (by - ay) ** 2;
  const off = (x, y) => {
    const t = clamp(((x + 0.5 - ax) * (bx - ax) + (y + 0.5 - ay) * (by - ay)) / span, 0, 1);
    return Math.hypot(x + 0.5 - ax - (bx - ax) * t, y + 0.5 - ay - (by - ay) * t);
  };
  const shape = `${bx - ax},${by - ay},${half}`;
  drawLight(ctx, cam, lightPlate(`ray ${tint} ${shape}`, w, h, tint, (x, y) => 1.15 * (1 - off(x, y) / half)), left, top, alpha);
  drawLight(ctx, cam, lightPlate(`core ${shape}`, w, h, [230, 255, 255], (x, y) => (off(x, y) < half / 5 ? 1 : 0)), left, top, alpha);
}

const GOLD = [255, 214, 120];
const LAMPLIGHT = [255, 168, 74];

const entityAt = (room, slug) => (room.entities ?? []).find((e) => slugOf(e.id) === slug);

/** Beam B: in over the bay, off the azimuth mirror, and down the drop shaft. */
function drawBelfryLight(ctx, room, state, cam) {
  const pulse = Math.sin(state.tick / 24) * 0.08;
  const oculus = entityAt(room, 'belfry_oculus');
  const mirror = entityAt(room, 'azimuth_mirror');
  const well = entityAt(room, 'shaft_b_well');
  if (oculus) drawGlow(ctx, cam, MOON, oculus.x + 14, oculus.y - 16, 40, 34, 0.4 + pulse);
  if (!mirror || !flagged(state, 'calavero.beam_b_locked')) return;
  const [mx, my] = [mirror.x, mirror.y - 24];
  drawRay(ctx, cam, MOON, (oculus?.x ?? 224) + 18, (oculus?.y ?? 112) - 18, mx, my, 0.95 + pulse);
  if (well) {
    drawRay(ctx, cam, MOON, mx, my, well.x, well.y - 9, 0.95 + pulse);
    drawGlow(ctx, cam, MOON, well.x, well.y - 9, 30, 20, 0.9 + pulse);
  }
  drawGlow(ctx, cam, MOON, mx, my, 30, 26, 0.9 + pulse);
}

/** U05 is lit by what gets in: a cold seep off the pit, and one lamp on the gear. */
function drawSiphonLight(ctx, room, state, cam) {
  const pulse = Math.sin(state.tick / 28) * 0.08;
  const free = flagged(state, 'selenostat.sluice_gear_freed');
  const wheel = entityAt(room, 'turbine_paddles');
  const gear = entityAt(room, 'intake_gear');
  if (wheel && free) drawGlow(ctx, cam, MOON, wheel.x, wheel.y - 8, 100, 46, 0.42 + pulse);
  if (gear) drawGlow(ctx, cam, free ? GREEN : RED, gear.x, gear.y + 2, 22, 14, 0.55 + pulse);
}

/** U06: stress glowing in the crown, moonlight down the roots, and each gauge its own lamp. */
function drawArchLight(ctx, room, state, cam) {
  const { tick } = state;
  const calm = flagged(state, 'selenostat.act3_hydraulic_locked');
  const beat = 0.5 + 0.5 * Math.sin(tick / 8.3);
  const cracks = entityAt(room, 'arch_fractures');
  if (cracks) {
    for (const dx of [-96, 0, 96]) drawGlow(ctx, cam, calm ? [70, 110, 170] : [255, 96, 40], cracks.x + dx, cracks.y - 6, 74, 40, calm ? 0.35 : 0.3 + beat * 0.35);
  }
  const roots = entityAt(room, 'fig_roots');
  if (roots) {
    const breathe = Math.sin(tick / 40) * 0.06;
    drawShaftLight(ctx, cam, MOON, roots.x - 6, roots.y + 116, 172, 26, 0.36 + breathe);
    drawGlow(ctx, cam, MOON, roots.x - 8, roots.y + 108, 58, 26, 0.45 + breathe);
  }
  PILLARS.forEach((ch, i) => {
    const pillar = entityAt(room, `pillar_${ch}`);
    if (!pillar) return;
    const good = barOf(state, i) === 40;
    drawGlow(ctx, cam, good ? MOON : AMBER, pillar.x, pillar.y - 36, 26, 34, good ? 0.5 : 0.34 + beat * 0.12);
  });
}

/** The edge of U07's great gear, silver once the vernier is true. */
function drawCoreRims(ctx, { rims }, cam) {
  for (const { canvas, x, y } of rims) {
    if (onScreen(x - cam.x, y - cam.y, canvas.width, canvas.height)) ctx.drawImage(canvas, x - cam.x, y - cam.y);
  }
}

/** U07: beams A, B and C come down through the vault and meet where the bob hangs. */
function drawCoreLight(ctx, room, state, cam) {
  const { tick } = state;
  const breathe = Math.sin(tick / 34) * 0.07;
  const bob = entityAt(room, 'foucault_pendulum');
  if (!bob) return;
  const [cx, cy] = [bob.x, bob.y - 20];
  const table = entityAt(room, 'lunar_ephemeris');
  const rays = [[cx - 170, 34, cx, cy], [cx + 170, 34, cx, cy], [cx, 0, cx, cy]];
  for (const ray of rays) drawRay(ctx, cam, MOON, ...ray, 0.62 + breathe, 9);
  const fused = flagged(state, 'selenostat.vernier_aligned');
  // Kept low: the light is on the bob, which is drawn again over it, and must not swallow it.
  drawGlow(ctx, cam, fused ? GOLD : MOON, cx, cy, 62, 54, 0.38 + breathe * 0.5);
  drawGlow(ctx, cam, MOON, cx, bob.y + 6, 110, 74, 0.2 + breathe * 0.5);
  if (table) drawGlow(ctx, cam, MOON, table.x + READOUT.x + (READOUT.w >> 1), table.y + READOUT.y + (READOUT.h >> 1), 32, 20, 0.24 + breathe * 0.4);
  const lift = entityAt(room, 'epilogue_lift');
  if (lift) drawGlow(ctx, cam, LAMPLIGHT, lift.x, lift.y - 20, 42, 36, 0.55 + breathe);
  const desk = entityAt(room, 'vernier_console');
  if (desk) drawGlow(ctx, cam, fused ? GOLD : MOON, desk.x, desk.y - 22, 34, 24, 0.5 + breathe);
}

// --- Calavero asleep -----------------------------------------------------------------
const SHIMMER_FRAMES = 4;
const SHIMMER = { w: 208, h: 200 };
const MOON_ROAD = { x: 852, y: 962 }; // open water between the seawall steps and the pier

/** The Moon's road over the bay, one of four frames: broken silver, widening as it comes. */
function shimmerPlate(frame) {
  return plate(`shimmer${frame}`, SHIMMER.w, SHIMMER.h, (ctx) => {
    const b = brush(ctx);
    const mid = SHIMMER.w >> 1;
    for (let y = 1; y < SHIMMER.h; y += 3) {
      const reach = 18 + (y / SHIMMER.h) * 76;
      for (let i = 0; i < 9; i++) {
        const u = (hash(i, y, 871) * 2 - 1) * reach;
        const near = 1 - Math.abs(u) / reach;
        const beat = (Math.floor(hash(i, y, 872) * SHIMMER_FRAMES) + frame) % SHIMMER_FRAMES;
        if (near < hash(i, y, 873) * 0.75 || beat === 3) continue;
        const n = 2 + Math.floor(near * [10, 6, 3][beat]);
        const x = Math.round(mid + u) + beat - 1;
        b(beat === 0 && near > 0.35 ? '#ffffff' : near > 0.3 ? '#d6ecff' : '#8fb4dc', x - (n >> 1), y, n, 1);
        if (beat === 0 && near > 0.6) b('#b8d8f0', x - (n >> 1) + 2, y + 1, n - 3 > 0 ? n - 3 : 1, 1);
      }
    }
  });
}

/** Starlight on the water, a silver rim along the parapets, and the Moon's road down the harbor. */
function drawNightWater(ctx, room, baked, cam, tick) {
  if (room.id === 'calavero.city') {
    const [x, y] = [MOON_ROAD.x - (SHIMMER.w >> 1) - cam.x, MOON_ROAD.y - cam.y];
    if (onScreen(x, y, SHIMMER.w, SHIMMER.h)) ctx.drawImage(shimmerPlate(Math.floor(tick / 13) % SHIMMER_FRAMES), x, y);
  }
  const b = brush(ctx);
  const c0 = Math.max(0, Math.floor(cam.x / TILE));
  const r0 = Math.max(0, Math.floor(cam.y / TILE));
  const c1 = Math.min(baked.cols - 1, Math.floor((cam.x + VIEW_W - 1) / TILE));
  const r1 = Math.min(baked.tileRows - 1, Math.floor((cam.y + VIEW_H - 1) / TILE));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const v = baked.live[r * baked.cols + c];
      if (v < 1 || v > 3) continue;
      const wall = v > 1;
      const n = hash(c, r, 881);
      if (n > (wall ? 0.5 : 0.22)) continue;
      // Each star has its own hour. It shows, flares, shows, and is gone behind a swell.
      const phase = (tick / 26 + hash(c, r, 882) * 6) % 6;
      if (phase > 4) continue;
      // On a parapet tile only the seaward side is water.
      const x = c * TILE - cam.x + (v === 2 ? 1 + Math.floor(n * 8) : v === 3 ? 10 + Math.floor(n * 8) : 2 + Math.floor(n * 50));
      const y = r * TILE - cam.y + 2 + Math.floor(hash(c, r, 883) * 11);
      const flare = phase > 1.6 && phase < 2.4;
      b(flare ? '#8fb4dc' : '#d6ecff', x, y);
      if (flare) { b('#8fb4dc', x - 1, y, 3, 1); b('#8fb4dc', x, y - 1, 1, 3); b('#ffffff', x, y); }
    }
  }
}

/** Every street lamp throws a pool. The windows' own glow is baked in with the houses. */
function drawNightLamps(ctx, room, cam, tick) {
  for (const { sprite, x, y } of room.entities ?? []) {
    if (sprite !== 'wall_lantern' || !onScreen(x - 50 - cam.x, y - 60 - cam.y, 100, 100)) continue;
    const flicker = Math.sin(tick / 11 + x) * 0.05;
    drawGlow(ctx, cam, LAMPLIGHT, x, y + 2, 50, 26, 0.7 + flicker);
    drawGlow(ctx, cam, LAMPLIGHT, x, y - 24, 26, 26, 0.75 + flicker);
  }
}

// Mirror and lens centres in U03: [x, y, half-width of its light well].
const WELL_A = [272, 106, 13];
const WELL_B = [408, 202, 9];
const WELL_C = [136, 202, 9];
const RELAY = [168, 104];
const HUB = [272, 184]; // the comparator's quartz spire

/** The ticks that Mirrors B and C sweep, laid in brass: a plain bar at two of them and the prism receiver at the third. */
function paintReceiver(ctx, i, lit) {
  const { home } = RECEIVERS[i];
  const b = brush(ctx);
  const [dark, brass, bright] = ['#4d3518', '#b88a3e', '#e8c568'];
  for (const stop of [0, 1, 2]) {
    const x = 16 + stop * TICK_REACH;
    if (stop === home) {
      disc(ctx, x, 11, 15, 10, '#0d0a18');
      disc(ctx, x, 11, 14, 9, brass);
      disc(ctx, x, 11, 12, 7, dark);
      disc(ctx, x, 11, 11, 6, lit ? '#144a5c' : '#1c1428');
      for (let k = 0; k < 6; k++) b(lit ? '#c4fbff' : bright, x - k, 6 + k, k * 2 + 1, 1); // the prism
      b(lit ? '#4ed8e6' : brass, x - 5, 12, 11, 2);
    } else {
      b('#0d0a18', x - 7, 9, 14, 5);
      b(brass, x - 6, 10, 12, 3);
      b(bright, x - 6, 10, 12, 1);
    }
    const letter = 'WCE'[stop];
    const left = x - (measureText(letter) >> 1);
    drawText(ctx, letter, left + 1, 22, '#0d0a18');
    drawText(ctx, letter, left, 21, stop === home && lit ? '#c4fbff' : bright);
  }
}

/** Set in the floor of U03 from the first, under everyone's feet: ticks, receivers, and a score line from each to the comparator. */
function drawReceivers(ctx, state, cam) {
  const home = beamsHome(state);
  for (const i of [1, 2]) {
    const lit = home[i];
    const [rx, ry] = receiverAt(i);
    const [px, py] = RECEIVERS[i].port;
    const [w, h] = [Math.abs(rx - px), ry - py];
    const score = plate(`score ${i} ${lit}`, w, h + 2, (c) => {
      const b = brush(c);
      for (let k = 0; k < w; k++) {
        const y = Math.round(h * (rx > px ? k : w - k) / w);
        b(lit ? '#c4fbff' : '#b88a3e', k, y, 1, 1);
        b(lit ? '#4ed8e6' : '#4d3518', k, y + 1, 1, 1);
      }
    });
    const [sx, sy] = [Math.min(rx, px) - cam.x, py - cam.y];
    if (onScreen(sx, sy, w, h + 2)) ctx.drawImage(score, sx, sy);
    const ticks = plate(`ticks ${i} ${lit}`, TICK_REACH * 2 + 32, 33, (c) => paintReceiver(c, i, lit));
    const [tx, ty] = [RECEIVERS[i].x - TICK_REACH - 16 - cam.x, TICK_Y - 11 - cam.y];
    if (onScreen(tx, ty, ticks.width, ticks.height)) ctx.drawImage(ticks, tx, ty);
  }
}

/** Light in the Prism Vault: daylight down Shaft A before the Change, moonlight in all three after. */
function drawVaultLight(ctx, room, state, cam) {
  const { tick } = state;
  const { shaft, ray } = daylight(state);
  const breathe = Math.sin(tick / 40) * 0.06;
  const well = ([x, y, half], tint, h, alpha) => {
    drawShaftLight(ctx, cam, tint, x, y, h, half, alpha + breathe);
    drawGlow(ctx, cam, tint, x, y + 20, half * 3, half + 4, alpha * 0.7);
  };
  if (cityChanged(state)) {
    // Each shaft brightens as its own beam is locked on the surface.
    const home = beamsHome(state);
    const locked = ['a', 'b', 'c'].map((k, i) => home[i] || flagged(state, `calavero.beam_${k}_locked`));
    [[WELL_A, 106], [WELL_B, 118], [WELL_C, 118]].forEach(([at, h], i) => well(at, MOON, h, locked[i] ? 0.8 : 0.4));
    if (home[0]) drawRay(ctx, cam, MOON, WELL_A[0], WELL_A[1], ...HUB, 0.95 + breathe);
    // B and C go to whichever tick they are turned to. From a receiver the light runs on along its score line.
    for (const [i, [x, y]] of [[1, WELL_B], [2, WELL_C]]) {
      if (!locked[i]) continue;
      const landing = beamLanding(state, i);
      drawRay(ctx, cam, MOON, x, y, ...landing, (home[i] ? 0.95 : 0.8) + breathe);
      drawGlow(ctx, cam, MOON, ...landing, 20, 13, (home[i] ? 0.9 : 0.6) + breathe);
      if (home[i]) drawRay(ctx, cam, MOON, ...landing, ...RECEIVERS[i].port, 0.95 + breathe);
    }
    const n = home.filter(Boolean).length;
    if (n) drawGlow(ctx, cam, MOON, ...HUB, 20 + n * 8, 18 + n * 7, 0.5 + n * 0.15 + breathe);
    const iris = entityAt(room, 'iris_door');
    const open = irisOpen(state);
    if (iris) {
      const lamps = animOf(state, iris.id);
      LOCKS.forEach((_, i) => {
        const { x, y } = masterLamp(iris, i);
        if (open || masterLampLit(lamps, i)) drawGlow(ctx, cam, MOON, x, y, 13, 11, 0.8);
      });
      if (open) drawGlow(ctx, cam, MOON, iris.x, iris.y + 6, 46, 26, open * (0.6 + breathe));
    }
  } else {
    // Faint green daylight filtering down Shaft C from Signora Vera's conservatory.
    well(WELL_C, GREEN, 118, 0.28);
    if (state.flags['calavero.awning_retracted'] && shaft < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -cam.y, VIEW_W, Math.round(WELL_A[1] * shaft));
      ctx.clip();
      drawShaftLight(ctx, cam, SUN, WELL_A[0], WELL_A[1], 106, WELL_A[2], 0.85);
      ctx.restore();
    } else if (state.flags['calavero.awning_retracted']) {
      well(WELL_A, SUN, 106, 0.85);
      // Dust turning over in the sun.
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff6d0';
      for (let i = 0; i < 9; i++) {
        const x = WELL_A[0] - 11 + Math.floor(hash(i, 91) * 22) + Math.round(Math.sin(tick / 30 + i) * 2) - cam.x;
        const y = Math.floor((hash(i, 92) * 100 + tick * (0.08 + hash(i, 93) * 0.1)) % 100) - cam.y;
        if (Math.sin(tick / 21 + i * 2) > -0.3) ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  if (relayBeam(state)) {
    // The reflected ray leaves the mirror gold and reaches the cells optical cyan.
    const x0 = RELAY[0] + 9;
    const w = WELL_A[0] - 10 - x0;
    const across = (y) => 1 - Math.abs(y + 0.5 - 6) / 6;
    const cool = lightPlate('ray cool', w, 12, MOON, (x, y) => across(y) * 1.5 * (1 - x / w));
    const warm = lightPlate('ray warm', w, 12, SUN, (x, y) => across(y) * 1.6 * (0.25 + (x / w) * 0.75));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - cam.x + Math.round(w * (1 - ray)), 0, w, VIEW_H); // it runs from the mirror
    ctx.clip();
    drawLight(ctx, cam, cool, x0, 99, 0.95);
    drawLight(ctx, cam, warm, x0, 99, 0.9 + breathe);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(x0 - cam.x, 104 - cam.y, w, 2);
    ctx.restore();
    drawGlow(ctx, cam, SUN, WELL_A[0], WELL_A[1], 24, 20, 0.7);
  }
  if (relayLive(state)) {
    drawGlow(ctx, cam, MOON, RELAY[0], RELAY[1], 30, 26, 0.8 + breathe * 2);
    drawGlow(ctx, cam, MOON, RELAY[0], RELAY[1] + 26, 34, 10, 0.6);
  }
}

/** Lamp glow round the Control Gallery's instruments. Positions follow the room's entities. */
function drawGalleryLight(ctx, room, state, cam) {
  const at = (slug) => (room.entities ?? []).find((e) => e.id === `selenostat.u04.${slug}`);
  const pulse = Math.sin(state.tick / 22) * 0.1;
  const panel = at('interlock_console');
  if (panel) {
    INTERLOCKS.forEach((flag, i) => {
      const live = state.flags[flag];
      drawGlow(ctx, cam, live ? GREEN : RED, panel.x + LAMP_X[i], panel.y + LAMP_Y, 15, 13, live ? 0.65 : 0.45 + pulse);
    });
  }
  const lever = at('emergency_lever');
  const ready = INTERLOCKS.every((flag) => state.flags[flag]);
  if (lever) drawGlow(ctx, cam, leverPulled(state) ? AMBER : RED, lever.x, lever.y, 30, 18, ready ? 0.5 + pulse : 0.28);
  const printer = at('diagnostic_printer');
  if (printer && cityChanged(state)) drawGlow(ctx, cam, AMBER, printer.x, printer.y, 24, 20, 0.45 + pulse);
}

/** Sun on the bared compass by day; after the Change, the Selenostat showing through the town. */
function drawCityLight(ctx, room, state, cam) {
  const pulse = Math.sin(state.tick / 26) * 0.1;
  if (state.cityPhase === 'saved') {
    drawNightLamps(ctx, room, cam, state.tick);
    const oven = entityAt(room, 'bakery_oven');
    if (oven) drawGlow(ctx, cam, LAMPLIGHT, oven.x, oven.y + 2, 30, 24, 0.7 + Math.sin(state.tick / 7) * 0.06);
    // Restrained warm interior lantern inside the moonlit Glass Conservatory.
    const dome = entityAt(room, 'conservatory_dome');
    if (dome) drawGlow(ctx, cam, LAMPLIGHT, dome.x - 16, dome.y + 38, 36, 22, 0.22 + Math.sin(state.tick / 19) * 0.03);
    return;
  }
  if (state.cityPhase !== 'changed') {
    if (!cityChanged(state) && state.flags['calavero.awning_retracted']) drawGlow(ctx, cam, SUN, 1256, 632, 46, 42, 0.5 + pulse);
    return;
  }
  const beam = 0.85 + pulse * 0.6;
  for (const { id, x, y } of room.entities ?? []) {
    if (id === 'calavero.city.zenith_mirror') {
      if (flagged(state, 'calavero.beam_c_locked')) {
        drawRay(ctx, cam, MOON, x, y - 128, x, y - 27, beam, 7);
        drawGlow(ctx, cam, MOON, x, y - 27, 26, 18, beam);
        drawGlow(ctx, cam, MOON, x, y + 4, 40, 15, 0.6 + pulse);
      } else if (flagged(state, 'calavero.sextant_lent')) {
        const miss = control(state, 'calavero.conservatory_mirror', '28 DEG SW') === '40 DEG SW' ? 32 : -17;
        drawRay(ctx, cam, MOON, x, y - 115, x, y - 28, 0.65, 5);
        drawRay(ctx, cam, MOON, x, y - 28, x + miss, y + 6, 0.65, 5);
        drawGlow(ctx, cam, MOON, x + miss, y + 6, 20, 12, 0.45 + pulse);
      }
    } else if (id === 'calavero.city.mosaic_plinth') {
      if (flagged(state, 'calavero.beam_a_locked')) {
        drawRay(ctx, cam, MOON, x - 8, y - 150, x - 8, y - 20, beam, 8);
        drawGlow(ctx, cam, MOON, x - 8, y - 26, 44, 34, 0.7 + pulse);
      }
      drawGlow(ctx, cam, MOON, x - 8, y - 30, 34, 28, 0.42 + pulse);
      drawGlow(ctx, cam, MOON, x - 36, y + 12, 16, 10, 0.4 - pulse);
    } else if (id === 'calavero.city.tower_shutter') drawGlow(ctx, cam, MOON, x, y + 2, 24, 18, 0.35 + pulse);
    else if (id === 'calavero.city.sluice_arch') drawGlow(ctx, cam, MOON, x, y + 10, 30, 14, 0.5 + pulse);
  }
}

// Where cold vapor finds a way up, from each entity's anchor. Street grates are in the paving.
// P5 is not here: its cover plate is vacuum-tight.
const VENTS = {
  'calavero.city.whispering_cistern': [[-16, -34], [0, -38], [15, -34]],
  'calavero.city.rain_culvert': [[0, 0]],
  'calavero.city.market_puddle': [[2, -2]],
  'calavero.city.drain_arch': [[2, 0]],
  'calavero.city.mosaic_plinth': [[-26, 0], [-20, 16], [-4, -40], [13, 8]],
  'calavero.city.cracked_steps': [[-44, 4], [-6, 2], [38, 4]],
  'calavero.city.sluice_arch': [[-7, 4], [8, 6]],
};
const WISP_STEPS = 15;

/** Threads of optical-cyan vapor, curling as they rise and thinning out overhead. */
function drawVents(ctx, room, state, cam) {
  const wisp = (x, y, seed) => {
    if (!onScreen(x - 12 - cam.x, y - WISP_STEPS * 3 - cam.y, 24, WISP_STEPS * 3 + 4)) return;
    const breath = 0.7 + 0.3 * Math.sin(state.tick / 37 + seed * 1.9);
    for (let i = 0; i < WISP_STEPS; i++) {
      const k = i / WISP_STEPS;
      // Gaps travel up the thread, which is what makes it seem to climb.
      if ((((i - state.tick / 5 + seed * 3) % 7) + 7) % 7 < 1.6) continue;
      const curl = Math.sin(i / 2.6 - state.tick / 19 + seed * 2.3) * (0.6 + k * 6);
      const px = Math.round(x + curl + k * 3) - cam.x;
      const py = y - i * 3 - cam.y;
      ctx.globalAlpha = (0.95 * (1 - k) ** 1.1 + 0.06) * breath;
      ctx.fillStyle = i < 5 ? RAMPS.lunar[3] : RAMPS.lunar[2];
      ctx.fillRect(px, py, k < 0.3 ? 2 : 3, 3);
      ctx.globalAlpha *= 0.32;
      ctx.fillRect(px - 2, py + 1, k < 0.3 ? 6 : 8, 2);
    }
  };
  ctx.save();
  for (const { id, x, y } of room.entities ?? []) {
    (VENTS[id] ?? []).forEach(([dx, dy], i) => wisp(x + dx, y + dy, i + x));
  }
  STREET_GRATES.forEach(([c, r], i) => {
    for (const side of [-4, 3]) wisp(c * TILE + 8 + side, r * TILE + 7, i * 5 + side);
  });
  ctx.restore();
}

const ROOM_LIGHT = {
  'selenostat.u01': (...at) => { drawPierLight(...at); drawLockdownLight(...at); },
  'selenostat.u02': drawLockdownLight,
  'selenostat.u03': drawVaultLight,
  'selenostat.u04': drawGalleryLight,
  'selenostat.u05': drawSiphonLight,
  'selenostat.u06': drawArchLight,
  'selenostat.u07': drawCoreLight,
  'calavero.city': drawCityLight,
  'calavero.belfry': drawBelfryLight,
  'terrace.r00': (ctx, room, state, cam) => {
    if (state.cityPhase === 'saved') drawTerraceNight(ctx, cam, state.tick);
    const { anim, age } = animOf(state, 'terrace.r00.garden_coldbox');
    const coldbox = entityAt(room, 'garden_coldbox');
    // Cold light from the shaft, coming up with the tray.
    if (anim === 'hatch_rise' && age >= 0 && coldbox) {
      drawGlow(ctx, cam, MOON, coldbox.x + 4, coldbox.y - 16, 40, 34, clamp(age / HATCH_TICKS, 0, 1) * 0.5 + Math.sin(state.tick / 11) * 0.04);
    } else if (state.cityPhase === 'saved' && !state.flags['terrace.epilogue_moonshine_claimed'] && coldbox) {
      // Subtle seam glow inviting Cheryl to open the cold-box when she is ready.
      drawGlow(ctx, cam, MOON, coldbox.x + 2, coldbox.y - 10, 18, 12, 0.22 + Math.sin(state.tick / 28) * 0.08);
    }
  },
};

/** With the water gone, a slow swell of light in P6 says what it was hiding. */
function drawArchBeat(ctx, room, { age }, cam) {
  const arch = room.entities.find(({ id }) => id === P6_ARCH);
  const swell = Math.sin(clamp((age - 84) / 76, 0, 1) * Math.PI);
  if (!arch || swell <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, cam, MOON, arch.x, arch.y - 2, 48, 36, swell * 0.9);
  ctx.restore();
}

/** Home, with somebody's lamp left on: the cottage windows, its door, and the porch. */
function drawTerraceNight(ctx, cam, tick) {
  const flicker = Math.sin(tick / 13) * 0.05;
  for (const [x, y, rx, ry, a] of TERRACE_LAMPS) drawGlow(ctx, cam, LAMPLIGHT, x, y, rx, ry, a + flicker);
}
// The last is the neighbor's candle, over the garden wall.
const TERRACE_LAMPS = [[111, 47, 28, 24, 0.6], [168, 47, 28, 24, 0.6], [60, 46, 16, 18, 0.7], [126, 78, 84, 20, 0.5], [251, 9, 24, 20, 0.6]];

const STEPS = { x: 320, w: 32, y0: 226, y1: 300 };
const GATE_LOCK = { x: 336, y: 309 };

/** The jolt off the slammed shutter, running down the steps, and what it does to the chain. */
function drawJolt(ctx, state, cam) {
  const { anim, age } = animOf(state, 'terrace.r00.terrace_gate');
  if (anim === 'jolt' && age <= JOLT_TICKS + 6) {
    const b = brush(ctx, STEPS.x - cam.x, -cam.y);
    const front = Math.round(STEPS.y0 + (STEPS.y1 - STEPS.y0) * clamp(age / JOLT_TICKS, 0, 1));
    // Three ridges, bowed the way they are going, each fainter than the one in front.
    ['#fffdf2', '#e8c568', '#b59264'].forEach((color, i) => {
      const y = front - i * 9;
      if (y < STEPS.y0) return;
      for (let x = -6; x < STEPS.w + 6; x += 2) {
        const bow = Math.round(5 * (1 - ((x - STEPS.w / 2) / (STEPS.w / 2 + 6)) ** 2));
        b(UI.outline, x, y + bow - 1, 2, 4);
        b(color, x, y + bow, 2, 2);
      }
    });
    // Grit thrown up at the edges.
    for (let i = 0; i < 14; i++) {
      const y = STEPS.y0 + i * 6;
      const k = (front - y) / 26;
      if (k < 0 || k > 1) continue;
      const side = i % 2 ? STEPS.w + 5 : -8;
      const out = Math.round(k * 9) * (i % 2 ? 1 : -1);
      const up = Math.round(Math.sin(k * Math.PI) * 10);
      b(UI.outline, side + out - 1, y - up - 1, 5, 5);
      b(i % 3 ? '#dfc394' : '#f4e4c1', side + out, y - up, 3, 3);
    }
  }
  if (anim !== 'chain_snap' || age > 44) return;
  const b = brush(ctx, GATE_LOCK.x - cam.x, GATE_LOCK.y - cam.y);
  if (age < 8) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      for (let r = 4; r < 12 + age * 2; r++) for (const s of [1, -1]) b(r % 3 ? '#fff6d0' : '#ffffff', dx * r * s, dy * r * s, 2, 2);
    }
    disc(ctx, GATE_LOCK.x - cam.x, GATE_LOCK.y - cam.y, 7, 7, '#ffffff');
  }
  // Links and padlock, off in every direction and down again.
  for (let i = 0; i < 12; i++) {
    const across = Math.round((i - 5.5) * age * 0.34);
    const y = Math.round(-(2.2 + hash(i, 3, 5) * 1.4) * age + 0.11 * age * age);
    const size = i === 6 ? 7 : 3;
    b(UI.outline, across - 1, y - 1, size + 2, size + 2);
    b(i % 2 ? '#a84228' : '#d98a55', across, y, size, size);
  }
}

/** Brief, gentle cold steam wisps rising from Hatch #0 on the saved night until opened. */
function drawColdboxSteam(ctx, room, tick, cam) {
  const coldbox = entityAt(room, 'garden_coldbox');
  if (!coldbox) return;
  const cycle = tick % 120;
  if (cycle > 76) return;
  ctx.save();
  for (const [dx, offset] of [[-6, 0], [3, 14], [10, 26]]) {
    const age = cycle - offset;
    if (age < 0 || age > 48) continue;
    const k = age / 48;
    const px = Math.round(coldbox.x + dx + Math.sin(k * 5 + offset) * 2) - cam.x;
    const py = Math.round(coldbox.y - 12 - k * 14) - cam.y;
    if (!onScreen(px - 2, py - 2, 5, 5)) continue;
    ctx.globalAlpha = Math.sin(k * Math.PI) * 0.65;
    ctx.fillStyle = k < 0.4 ? RAMPS.lunar[3] : RAMPS.lunar[2];
    ctx.fillRect(px, py, k < 0.5 ? 2 : 3, 2);
  }
  ctx.restore();
}

function drawRoomLight(ctx, room, state, cam) {
  if (!Object.hasOwn(ROOM_LIGHT, room.id)) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ROOM_LIGHT[room.id](ctx, room, state, cam);
  ctx.restore();
}

function drawAtmosphere(ctx, P, cam, tick) {
  if (P.name !== 'underground') {
    const drift = (Math.floor(tick / 24) + Math.floor(cam.x / 2)) % VIEW_W;
    ctx.globalAlpha = 0.72 + 0.2 * Math.sin(tick / 190);
    ctx.drawImage(beams(P), (drift + VIEW_W) % VIEW_W, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
  // Pollen by day, cold vapour once the city has changed.
  const vapour = P.name === 'changed';
  const span = VIEW_W + 24;
  const drop = VIEW_H + 24;
  for (let i = 0; i < 22; i++) {
    const speed = 0.08 + hash(i, 1) * 0.14;
    const wx = hash(i, 2) * span + tick * speed - cam.x * (0.8 + hash(i, 3) * 0.4);
    const wy = hash(i, 4) * drop + (vapour ? -1 : 0.35) * tick * speed + Math.sin(tick / 50 + i) * 5 - cam.y;
    const x = Math.floor(((wx % span) + span) % span) - 12;
    const y = Math.floor(((wy % drop) + drop) % drop) - 12;
    const lit = Math.sin(tick / 34 + i * 1.7);
    if (lit < -0.5) continue;
    if (vapour) {
      ctx.fillStyle = VAPOUR;
      ctx.fillRect(x, y, 14, 3);
      ctx.fillRect(x + 4, y - 3, 12, 3);
    } else if (P.name === 'saved') {
      // Fireflies, and few of them.
      if (i % 3) continue;
      ctx.fillStyle = lit > 0.5 ? '#ffe39a' : 'rgba(255,200,110,0.45)';
      ctx.fillRect(x, y, 1, 1);
      if (lit > 0.85) { ctx.fillStyle = 'rgba(255,214,120,0.35)'; ctx.fillRect(x - 1, y - 1, 3, 3); }
    } else {
      ctx.fillStyle = lit > 0.6 ? 'rgba(255,251,224,0.9)' : 'rgba(255,240,190,0.5)';
      ctx.fillRect(x, y, 1, 1);
      if (i % 6 === 0 && lit > 0.8) ctx.fillRect(x + 1, y, 1, 1);
    }
  }
}

/** Corner brackets around the target and a bobbing arrow over it. */
function drawHighlight(ctx, room, state, world, cam) {
  if (state.screen.overlay) return;
  const id = state.ui?.hoverTarget ?? state.ui?.focusTarget;
  if (!id || state.mode !== 'play') return;
  const target = engine.getVisibleEntities(room, state, world).find((e) => e.id === id) ?? room.doors?.find((d) => d.id === id);
  if (!target) return;
  // Without a hitRect the engine accepts clicks from 8 px above the footprint.
  const [fx, fy, fw, fh] = target.rect ?? target.footprint ?? [target.x - 8, target.y - 8, 16, 16];
  const [ex, ey, w, h] = target.hitRect ?? (target.rect ? target.rect : [fx, fy - 8, fw, fh + 8]);
  const pulse = Math.floor(state.tick / 16) % 2;
  const x0 = ex - cam.x - 3 - pulse;
  const y0 = ey - cam.y - 3 - pulse;
  const x1 = ex + w - cam.x + 2 + pulse;
  const y1 = ey + h - cam.y + 2 + pulse;
  const b = brush(ctx);
  for (const [color, d] of [[UI.outline, 1], [UI.cursor, 0]]) {
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      b(color, Math.min(x, x + sx * 3) - d, y - d, 4 + d * 2, 1 + d * 2);
      b(color, x - d, Math.min(y, y + sy * 3) - d, 1 + d * 2, 4 + d * 2);
    }
  }
  if (ey < 11) return; // at the top of the map the arrow would land on the target itself
  const ax = Math.round((x0 + x1) / 2);
  const ay = Math.max(2, y0 - 11 + (Math.floor(state.tick / 10) % 4 === 0 ? 1 : 0));
  for (let i = 0; i < 5; i++) b(UI.outline, ax - 5 + i, ay + i - 1, 11 - i * 2, 3);
  for (let i = 0; i < 4; i++) b(i ? UI.accent : '#fff6d0', ax - 3 + i, ay + i, 7 - i * 2, 1);
}

/** Where a click-to-walk is heading. */
function drawDestination(ctx, state, cam) {
  const end = state.path?.points?.at(-1);
  if (!end || state.path.target) return;
  const b = brush(ctx, Math.round(end[0]) - cam.x, Math.round(end[1]) - cam.y);
  const s = 4 + (Math.floor(state.tick / 8) % 3);
  for (const [x, y] of [[-s, 0], [s - 1, 0], [0, -(s >> 1)], [0, s >> 1]]) {
    b(UI.outline, x - 1, y - 1, 4, 3);
    b(UI.cursor, x, y, 2, 1);
  }
}

// --- Whole-screen effects -------------------------------------------------------------
let scratch = null;

/** The Wrongness: rows slip sideways in rings, and cold light runs down the screen. */
function drawWrongness(ctx, frame, amount, tick) {
  const band = 3;
  for (let y = 0; y < VIEW_H; y += band) {
    const wave = Math.sin(y / 11 - tick / 6) * Math.sin(y / 47 + tick / 23);
    const dx = Math.round(wave * 5 * amount);
    ctx.drawImage(frame, 0, y, VIEW_W, band, dx, y, VIEW_W, band);
    // Fill the exposed edge with the frame's own edge column.
    if (dx > 0) ctx.drawImage(frame, 0, y, 1, band, 0, y, dx, band);
    if (dx < 0) ctx.drawImage(frame, VIEW_W - 1, y, 1, band, VIEW_W + dx, y, -dx, band);
  }
  ctx.save();
  ctx.globalAlpha = clamp(amount, 0, 1) * 0.36;
  ctx.fillStyle = RAMPS.lunar[2];
  for (let y = tick % 4; y < VIEW_H; y += 4) ctx.fillRect(0, y, VIEW_W, 1);
  const scan = (tick * 3) % (VIEW_H + 40) - 20;
  ctx.fillRect(0, scan, VIEW_W, 9);
  ctx.fillRect(0, scan + 3, VIEW_W, 3);
  ctx.restore();
}

function shakeOffset(amount, tick) {
  if (!amount) return [0, 0];
  const reach = Math.ceil(clamp(amount, 0, 1) * 5);
  const t = Math.floor(tick / 2);
  return [Math.round((hash(t, 7) * 2 - 1) * reach), Math.round((hash(t, 8) * 2 - 1) * reach)];
}

// --- Cutscene overlays ------------------------------------------------------------------
const plates = new Map();

/** Draw something once and keep it. */
function plate(key, w, h, paint) {
  if (!plates.has(key)) {
    const s = createSurface(w, h);
    paint(s.ctx);
    plates.set(key, s.canvas);
  }
  return plates.get(key);
}

export function clearRendererCaches() {
  plates.clear();
  beamCache.clear();
  scratch = null;
}

/** Double brass frame around a rectangle, for authored close-ups. */
function closeUpFrame(ctx, x, y, w, h) {
  const b = brush(ctx, x, y);
  const [b0, b1, b2, b3] = RAMPS.brass;
  const ring = (d, color) => {
    b(color, -d, -d, w + d * 2, 1);
    b(color, -d, h + d - 1, w + d * 2, 1);
    b(color, -d, -d, 1, h + d * 2);
    b(color, w + d - 1, -d, 1, h + d * 2);
  };
  [UI.outline, b1, b3, b2, b0, UI.outline].forEach((color, i) => ring(i + 1, color));
  for (const [cx, cy] of [[-4, -4], [w + 3, -4], [-4, h + 3], [w + 3, h + 3]]) {
    disc(ctx, x + cx, y + cy, 6, 6, UI.outline);
    disc(ctx, x + cx, y + cy, 5, 5, b2);
    disc(ctx, x + cx, y + cy, 3, 3, b1);
    b(b3, cx - 3, cy - 3, 3, 1);
    b(b3, cx - 3, cy - 3, 1, 3);
  }
}

const BOTTLE = { w: 260, h: 184, top: 27, rim: 13 }; // `top` is the top row of the cap, `rim` the stone round the mouth of the box


// Margo's bottle, wherever it is met: a long neck, sloping shoulders, and a label with a quince and a
// sprig of rosemary either side of the year. Every size and close-up of it follows this outline.
const FLASK = { h: 128, half: 34, label: { x: -33, y: 67, w: 66, h: 42 } };
/** Half its width, `y` rows down from the top of the cap. */
function flaskHalf(y) {
  if (y < 6) return 10; // wax cap
  if (y < 10) return 11;
  if (y < 36) return 9;
  if (y < 62) return 9 + Math.round(25 * Math.sin(((y - 36) / 26) * (Math.PI / 2)) ** 1.6);
  if (y > 122) return 34 - Math.round(((y - 122) / 5) ** 2 * 3);
  return 34;
}
const CELLAR_GLASS = ['#0f3a2c', '#1a5c3c', '#2f8f57', '#43ad68', '#6fd68a'];
const LAMPLIT_GLASS = ['#0b4a35', '#12734a', '#1fa566', '#3fcb80', '#7df0a8'];

/** The bottle itself, label and all, with its middle at `cx` and the top of its cap at `top`. */
function paintFlask(ctx, cx, top, glass = CELLAR_GLASS) {
  const b = brush(ctx);
  for (let y = 0; y < FLASK.h; y++) {
    const r = flaskHalf(y);
    b(UI.outline, cx - r - 1, top + y, r * 2 + 2);
  }
  b(UI.outline, cx - 10, top - 1, 20);
  for (let y = 0; y < FLASK.h - 1; y++) {
    const r = flaskHalf(y);
    for (let x = -r; x < r; x++) {
      const t = (x + 0.5) / r;
      const d = (dither(x + 64, y) - 0.5) * 0.16;
      let color;
      if (y < 10) color = t < -0.45 ? '#e6a84c' : t < 0.35 + d ? '#d96b43' : t < 0.75 ? '#a84228' : '#7e2f1e';
      else {
        const v = Math.abs(t + 0.1) + d + (y > 104 ? 0.1 : 0);
        color = v > 0.92 ? glass[0] : v > 0.72 ? glass[1] : v > 0.42 ? glass[2] : v > 0.2 ? glass[3] : glass[4];
        // Cordial, a finger below the shoulder.
        if (y < 44 && y > 10) color = v > 0.7 ? glass[1] : v > 0.35 ? glass[2] : '#58bd78';
        if (y === 44) color = '#c8ffd0';
      }
      b(color, cx + x, top + y);
    }
  }
  b('#7e2f1e', cx - 10, top + 6, 20, 1);
  // Reflections: a long window on the left, a thin rim on the right.
  b('#c8ffd0', cx - 6, top + 13, 2, 26);
  b('#f2fff0', cx - 6, top + 15, 1, 14);
  for (let y = 60; y < 120; y++) b(y < 80 ? '#e4ffe2' : '#a4efb0', cx - 30, top + y, 3);
  for (let y = 46; y < 58; y++) b('#c8ffd0', cx - flaskHalf(y) + 4, top + y, 3);
  for (let y = 64; y < 118; y++) b('#58bd78', cx + 31, top + y, 1);

  // Label, hand-lettered and slightly proud of itself.
  const lx = cx + FLASK.label.x;
  const ly = top + FLASK.label.y;
  b(UI.outline, lx - 1, ly - 1, 68, 44);
  b('#fdf4dc', lx, ly, 66, 42);
  b('#f4e4c1', lx + 48, ly, 18, 42);
  b('#dfc394', lx + 60, ly, 6, 42);
  b('#fffdf2', lx, ly, 12, 42);
  for (const y of [2, 39]) b('#a84228', lx + 2, ly + y, 62, 1);
  for (const x of [2, 63]) b('#a84228', lx + x, ly + 2, 1, 38);
  const word = 'MOONSHINE';
  drawText(ctx, word, cx - (measureText(word) >> 1), ly + 7, '#7e2f1e');
  ctx.save();
  ctx.translate(cx - measureText("'74"), ly + 18);
  ctx.scale(2, 2);
  drawText(ctx, "'74", 0, 0, '#43302f');
  ctx.restore();
  // Quince and rosemary either side of the year.
  disc(ctx, lx + 11, ly + 27, 5, 5, '#7e2f1e');
  disc(ctx, lx + 11, ly + 27, 4, 4, '#e6a84c');
  b('#fff0c0', lx + 8, ly + 24, 2, 2);
  b('#3f6338', lx + 11, ly + 20, 1, 3);
  b('#6f9954', lx + 12, ly + 20, 3, 1);
  for (let i = 0; i < 6; i++) {
    b('#3f6338', lx + 51 + i, ly + 32 - i * 2, 1, 2);
    b('#6f9954', lx + 49 + i, ly + 31 - i * 2, 2, 1);
    b('#6f9954', lx + 53 + i, ly + 30 - i * 2, 2, 1);
  }
}

/** The same bottle across a room: `tall` pixels high on `foot`, its label down to an orange dot and a green one. */
function paintFarFlask(ctx, cx, foot, tall) {
  const b = brush(ctx);
  const k = tall / FLASK.h;
  const half = (y) => Math.max(2, Math.round(flaskHalf(Math.min(FLASK.h - 1, Math.round(y / k))) * k));
  const top = foot - tall;
  b(UI.outline, cx - half(0), top - 1, half(0) * 2);
  for (let y = 0; y <= tall; y++) b(UI.outline, cx - half(y) - 1, top + y, half(y) * 2 + 2);
  for (let y = 0; y < tall; y++) {
    const r = half(y);
    b('#1fa566', cx - r, top + y, r * 2);
    b('#12734a', cx + r - Math.ceil(r / 3), top + y, Math.ceil(r / 3));
    b(y < tall * 0.45 ? '#e4ffe8' : '#7df0a8', cx - r, top + y, Math.ceil(r / 4));
  }
  const [w, h] = [Math.round(FLASK.label.w * k), Math.round(FLASK.label.h * k)];
  const [lx, ly] = [cx - (w >> 1), top + Math.round(FLASK.label.y * k)];
  b('#fdf4dc', lx, ly, w, h);
  b('#dfc394', lx + w - 2, ly, 2, h);
  b('#a84228', lx + 3, ly + 2, w - 6, 1);
  const row = ly + (h >> 1);
  b('#f0962a', lx + 1, row, 4, 3); // the quince
  b('#ffd070', lx + 1, row, 2, 1);
  b('#43302f', lx + 7, row, w - 14, 3);
  b('#3f8a38', lx + w - 4, row - 1, 1, 5); // the rosemary
  b('#5fae4c', lx + w - 5, row, 3, 1);
  b('#5fae4c', lx + w - 5, row + 2, 3, 1);
}

/** One slender, pointed 16-bit fig leaf, `len` long by `halfW` half-wide from its stalk at (x, y). */
function figLeaf(ctx, x, y, len, halfW, turn, [dark, mid, lit, vein]) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const inside = (px, py) => {
    const [dx, dy] = [px + 0.5 - x, py + 0.5 - y];
    const u = (dx * cos + dy * sin) / len; // 0 at stalk, 1 at sharp tip
    if (u <= 0.05 || u >= 1) return false;
    const v = Math.abs(dy * cos - dx * sin) / halfW;
    // Fullest near the lower third, tapering gracefully to a crisp pointed tip with gentle fig-leaf notches.
    const taper = Math.sin(u * Math.PI) * (1.28 - u * 0.82);
    const notch = 0.88 + 0.14 * Math.sin(u * Math.PI * 2.5);
    return v < taper * notch;
  };
  const b = brush(ctx);
  const reach = Math.ceil(len + halfW + 2);
  const [ox, oy] = [Math.round(x), Math.round(y)];
  for (let py = oy - reach; py <= oy + reach; py++) {
    for (let px = ox - reach; px <= ox + reach; px++) {
      if (!inside(px, py)) {
        if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py - 1) || inside(px, py + 1)) b(UI.outline, px, py);
        continue;
      }
      const [dx, dy] = [px + 0.5 - x, py + 0.5 - y];
      const u = (dx * cos + dy * sin) / len;
      const across = (dy * cos - dx * sin) / halfW;
      const litSide = across * (cos > 0 ? -1 : 1) + (0.45 - u) * 0.35;
      b(litSide > 0.16 ? lit : litSide > -0.22 ? mid : dark, px, py);
    }
  }
  // Crisp 1-px central midrib vein running toward the pointed tip.
  for (let i = 2; i < len * 0.78; i++) {
    const [px, py] = [Math.round(x + cos * i), Math.round(y + sin * i)];
    if (inside(px, py)) b(vein, px, py);
  }
}

/** The mouth of the cold-box: limestone in full sun, block by block, with the cold beginning at its inner edge. */
function paintSunlitRim(ctx) {
  const { w, h, rim } = BOTTLE;
  const b = brush(ctx);
  const [s0, s1, s2, s3] = RAMPS.limestone;
  const block = (x, y, bw, bh, seed) => {
    b(s1, x, y, bw, bh);
    b(hash(seed, 211) > 0.65 ? '#e9d3a4' : s3, x, y, bw - 1, bh - 1);
    b('#fffbe8', x, y, bw - 1, 1);
    b('#fffbe8', x, y, 1, bh - 1);
    b(s2, x + 1, y + bh - 2, bw - 2, 1);
    for (let i = 0; i < 4; i++) b(i % 2 ? '#fffbe8' : s2, x + 2 + Math.floor(hash(seed, i, 212) * (bw - 5)), y + 2 + Math.floor(hash(seed, i, 213) * (bh - 5)), 2, 1);
  };
  for (let x = 0, i = 0; x < w; x += 37, i++) {
    block(x, 0, Math.min(37, w - x), rim, i);
    block(x - 18, h - rim, Math.min(37, w - x + 18), rim, i + 20);
  }
  for (let y = rim, i = 0; y < h - rim; y += 27, i++) {
    const bh = Math.min(27, h - rim - y);
    block(0, y, rim, bh, i + 40);
    block(w - rim, y, rim, bh, i + 60);
  }
  // The arris: gold where the sun turns the corner, ink where it stops, then the shade the lid side throws.
  const [x0, y0, iw, ih] = [rim, rim, w - rim * 2, h - rim * 2];
  const edge = (d, color) => {
    b(color, x0 - d, y0 - d, iw + d * 2, 1);
    b(color, x0 - d, y0 + ih + d - 1, iw + d * 2, 1);
    b(color, x0 - d, y0 - d, 1, ih + d * 2);
    b(color, x0 + iw + d - 1, y0 - d, 1, ih + d * 2);
  };
  edge(3, '#e6a84c');
  edge(2, s1);
  edge(1, s0);
  edge(0, UI.outline);
  for (let i = 1; i < 7; i++) {
    b(`rgba(6,16,30,${(0.5 - i * 0.07).toFixed(2)})`, x0 + 1, y0 + i, iw - 2, 1);
    b(`rgba(6,16,30,${(0.42 - i * 0.06).toFixed(2)})`, x0 + i, y0 + 7, 1, ih - 8);
    b(`rgba(6,16,30,${(0.42 - i * 0.06).toFixed(2)})`, x0 + iw - 1 - i, y0 + 7, 1, ih - 8);
  }
}

function paintBottleScene(ctx) {
  const { w, h, top } = BOTTLE;
  const [s0, s1, s2, s3] = RAMPS.limestone;
  const cx = w >> 1;
  const shelf = top + FLASK.h - 3;
  // Inside the cold-box: damp stone, blue with cold, lit by daylight falling past the lid.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const beam = 1 - Math.abs(x - cx - (y - 40) * 0.22) / 104;
      const v = beam * 1.15 - y / 420 + (dither(x, y) - 0.5) * 0.18;
      ctx.fillStyle = v > 0.86 ? '#34808c' : v > 0.62 ? '#205f70' : v > 0.34 ? '#174558' : '#102e42';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const b = brush(ctx);
  for (let r = 0; r < 7; r++) {
    for (let x = (r & 1) * -18; x < w; x += 38) {
      b('#0c2236', x, r * 22 + 6, 38, 1);
      b('#0c2236', x, r * 22 + 6, 1, 22);
      b('rgba(155,217,226,0.16)', x + 2, r * 22 + 8, 32, 1);
    }
  }
  // Stone shelf with a brass rail: the carrier of something rather larger. The sun just reaches its lip.
  b(UI.outline, 0, shelf - 2, w, h - shelf + 2);
  b('#a9b39c', 0, shelf, w, 8);
  b(s3, 0, shelf, w, 1);
  b(s1, 0, shelf + 8, w, 11);
  b(s2, 0, shelf + 8, w, 1);
  for (let x = 14; x < w; x += 44) b(s0, x, shelf + 9, 1, 10);
  b(UI.outline, 0, shelf + 11, w, 5);
  b(RAMPS.brass[2], 0, shelf + 12, w, 3);
  b(RAMPS.brass[3], 0, shelf + 12, w, 1);
  disc(ctx, cx + 6, shelf + 4, 48, 5, 'rgba(16,36,50,0.55)');
  disc(ctx, cx - 2, shelf + 3, 34, 3, 'rgba(111,214,138,0.5)');

  paintFlask(ctx, cx, top);
  const [lx, ly] = [cx + FLASK.label.x, top + FLASK.label.y];
  // Condensation, plus a crisp 1-px pixel frost glint on the cold bottle shoulder.
  for (let i = 0; i < 34; i++) {
    const x = cx - 30 + Math.floor(hash(i, 21) * 60);
    const y = top + 52 + Math.floor(hash(i, 22) * 70);
    if (x > lx - 2 && x < lx + 67 && y > ly - 3 && y < ly + 44) continue;
    b('#c8ffd0', x, y);
    b('#1a5c3c', x, y + 1);
  }
  b('#c8ffd0', cx + 19, top + 52, 3, 1);
  b('#c8ffd0', cx + 20, top + 51, 1, 3);
  b('#efffff', cx + 20, top + 52);

  // The guard's band, seen through the one notch in it.
  for (const [gx, gw] of [[0, cx - 17], [cx + 17, w - cx - 17]]) {
    b(UI.outline, gx, top + 7, gw, 30);
    b(RAMPS.brass[2], gx, top + 8, gw, 28);
    b(RAMPS.brass[3], gx, top + 8, gw, 2);
    b(RAMPS.brass[1], gx, top + 30, gw, 5);
    b(RAMPS.brass[0], gx, top + 35, gw, 1);
  }
  for (const nx of [cx - 20, cx + 17]) { b(UI.outline, nx, top + 5, 3, 34); b('#fff0c0', nx + 1, top + 6, 1, 32); }

  paintSunlitRim(ctx);
  // Slender pointed fig sprigs tucked naturally into the sunlit limestone frame corners.
  const sunny = ['#3f6338', '#6f9954', '#a9c46c', '#e6f0a4'];
  const shady = ['#2b4629', '#3f6338', '#6f9954', '#a9c46c'];
  // Woody corner stems anchoring each sprig to the frame corner.
  for (let i = 0; i < 8; i++) {
    b(UI.outline, i, i, 2, 2);
    b('#5e3a24', i, i);
    b(UI.outline, w - 2 - i, h - 2 - i, 2, 2);
    b('#5e3a24', w - 1 - i, h - 1 - i);
  }
  for (const [x, y, len, halfW, turn, ramp] of [
    [3, 5, 22, 5.2, 1.24, shady], [5, 2, 24, 5.4, 0.24, shady], [4, 4, 29, 6.2, 0.74, sunny],
    [w - 4, h - 6, 21, 5.0, 4.38, shady], [w - 6, h - 3, 23, 5.2, 3.38, shady], [w - 5, h - 5, 28, 6.0, 3.88, sunny],
  ]) figLeaf(ctx, x, y, len, halfW, turn, ramp);
}

function drawSparkle(ctx, x, y, size, color = '#ffffff') {
  const b = brush(ctx, x, y);
  b('#c8ffd0', -size, 0, size * 2 + 1, 1);
  b('#c8ffd0', 0, -size, 1, size * 2 + 1);
  b(color, -(size >> 1), 0, (size >> 1) * 2 + 1, 1);
  b(color, 0, -(size >> 1), 1, (size >> 1) * 2 + 1);
}

/** Cheryl's hand, in through the notch from the right: `near` runs from 0, out of sight, to 1, fingers round the neck. */
function drawReachingHand(ctx, neckX, neckY, near, edge) {
  if (near <= 0) return;
  const away = Math.round((edge - neckX) * (1 - near) ** 2);
  const x = neckX + away;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, edge, VIEW_H);
  ctx.clip();
  const b = brush(ctx, x, neckY);
  // Teal sleeve and cream cuff, and a hand that has not been eight for some time.
  const sleeve = Math.max(0, edge - x - 30);
  b(UI.outline, 29, -13, sleeve + 1, 28);
  b('#286f82', 30, -12, sleeve, 26);
  b('#4ea8a8', 30, -12, sleeve, 5);
  b('#1a4058', 30, 8, sleeve, 6);
  b(UI.outline, 23, -14, 9, 30);
  b('#fff6e0', 24, -13, 7, 28);
  b('#d8c8b0', 24, 8, 7, 7);
  b(UI.outline, 3, -11, 21, 24);
  b('#f0bd92', 4, -10, 20, 22);
  b('#ffe4c8', 4, -10, 20, 4);
  b('#d08f6c', 4, 7, 20, 5);
  // Four fingers round the front of the neck once she has hold of it, and a thumb over the top.
  const grip = near === 1 ? 22 : 10;
  for (let i = 0; i < 4; i++) {
    b(UI.outline, 4 - grip, -10 + i * 6, grip + 2, 7);
    b('#f0bd92', 5 - grip, -9 + i * 6, grip + 1, 5);
    b('#ffe4c8', 5 - grip, -9 + i * 6, grip, 2);
    b('#ffd9c4', 5 - grip, -8 + i * 6, 3, 2);
  }
  ctx.restore();
}

// ACT-0 gives the bottle 60 ticks, then the tremor plays out on the terrace itself.
const BOTTLE_TICKS = 60;

function drawBottleReveal(ctx, t) {
  const closing = clamp((t - BOTTLE_TICKS) / 12, 0, 1);
  if (closing === 1) return;
  dim(ctx, Math.min(0.72, t / 14) * (1 - closing));
  const { w, h } = BOTTLE;
  const art = plate('bottle', w, h, paintBottleScene);
  // The frame opens from a slot, like a lid.
  const ease = (1 - (1 - Math.min(1, t / 16)) ** 3) * (1 - closing ** 2);
  const open = Math.min(h, 10 + Math.round(ease * (h - 10)));
  const x = (VIEW_W - w) >> 1;
  const y = (VIEW_H - open) >> 1;
  ctx.drawImage(art, 0, (h - open) >> 1, w, open, x, y, w, open);
  closeUpFrame(ctx, x, y, w, open);
  if (open < h) return;
  drawReachingHand(ctx, (VIEW_W >> 1) + 9, y + BOTTLE.top + 22, clamp((t - 22) / 20, 0, 1), x + w - BOTTLE.rim);
  const beats = [[-27, 60, 0], [-6, 20, 22], [24, 50, 40], [8, 4, 58]];
  for (const [dx, dy, at] of beats) {
    const k = (t - 14 - at + 960) % 80;
    if (t >= 14 + at && k < 18) drawSparkle(ctx, (VIEW_W >> 1) + dx, y + BOTTLE.top + dy, k < 5 || k > 12 ? 2 : 5);
  }
}

// The shaft view looks straight down: rings of masonry shrinking to a lit gallery.
const SHAFT_R = 98;
const HUB_R = 58;
const GYRO_FRAMES = 24;

function paintShaft(ctx) {
  const c = SHAFT_R + 2;
  const [d0, d1, d2, d3] = RAMPS.basalt;
  // Light from below catches the lower edge of every course.
  const rings = [98, 90, 82, 75, 69, 64, HUB_R];
  for (let y = -SHAFT_R; y < SHAFT_R; y++) {
    for (let x = -SHAFT_R; x < SHAFT_R; x++) {
      const r = Math.hypot(x + 0.5, y + 0.5);
      if (r >= SHAFT_R) continue;
      const a = Math.atan2(y + 0.5, x + 0.5) / (Math.PI * 2) + 0.5;
      let color = '#05070c';
      const ring = rings.findIndex((o, i) => r < o && r >= (rings[i + 1] ?? 0));
      if (r >= HUB_R) {
        const inner = rings[ring + 1];
        const blocks = 26 - ring;
        const u = (a * blocks + (ring & 1) * 0.5) % 1;
        const lit = Math.cos((a - 0.62) * Math.PI * 2);
        const edge = r - inner;
        color = lit > 0.35 + dither(x + 128, y + 128) * 0.4 ? d2 : d1;
        if (hash(Math.floor(a * blocks + (ring & 1) * 0.5), ring, 3) > 0.7) color = color === d2 ? d1 : d0;
        if (u < 0.05 || edge > rings[ring] - inner - 1.2) color = '#05070c';
        else if (edge < 1.3) color = ring > 3 ? RAMPS.lunar[1] : ring > 1 ? RAMPS.lunar[0] : d3;
      } else {
        // The gallery floor far below: grated walkways over a cyan glow.
        const glow = 1 - r / HUB_R + (dither(x + 128, y + 128) - 0.5) * 0.22;
        color = glow > 0.72 ? '#1d7a91' : glow > 0.42 ? '#144a5c' : glow > 0.16 ? '#10283a' : '#0b1522';
        const spoke = Math.abs(((a * 8) % 1) - 0.5) * r;
        if (spoke < 0.42 && r > 14) color = d1;
        if (Math.abs(r - 34) < 1.4 || Math.abs(r - 50) < 1.2) color = d2;
      }
      ctx.fillStyle = color;
      ctx.fillRect(c + x, c + y, 1, 1);
    }
  }
  const b = brush(ctx, c, c);
  // Service ladder down the near wall.
  for (let i = 0; i < 7; i++) {
    const y = -95 + i * 6 - (i >> 2);
    const w = 10 - (i >> 1);
    b('#05070c', -w, y - 1, w * 2, 4);
    b(d3, -w + 1, y, w * 2 - 2, 1);
    b(RAMPS.brass[1], -w + 1, y + 1, w * 2 - 2, 1);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 38; i++) {
    b('#05070c', s * (10 - (i >> 3)) - 1, -96 + i, 3, 1);
    b(RAMPS.brass[2], s * (10 - (i >> 3)), -96 + i, 1, 1);
  }
  // Guide rails for the carrier that has just left.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 39; i++) {
      const x = s * (96 - i);
      b('#05070c', x, -4, 1, 9);
      b(RAMPS.brass[i % 9 === 0 ? 3 : 2], x, -2, 1, 2);
      b(RAMPS.brass[0], x, 0, 1, 3);
    }
  }
}

/** A gimbal ring seen turning about an axis at angle `axis`. `flat` is its foreshortening. */
function plotRing(ctx, c, R, flat, axis, thick, front) {
  const steps = Math.round(R * 7);
  const ca = Math.cos(axis);
  const sa = Math.sin(axis);
  const [b0, b1, b2, b3] = RAMPS.brass;
  const dots = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const depth = Math.sin(t); // sign: near or far half of the ring
    if (front !== depth > 0) continue;
    const u = Math.cos(t) * R;
    const v = Math.sin(t) * R * flat;
    dots.push([Math.round(c + u * ca - v * sa), Math.round(c + u * sa + v * ca), t]);
  }
  ctx.fillStyle = '#07090f';
  for (const [x, y] of dots) ctx.fillRect(x - 1, y - 1, thick + 2, thick + 2);
  for (const [x, y, t] of dots) {
    const lit = Math.cos(t - 2.4 + axis);
    ctx.fillStyle = front ? (lit > 0.45 ? b3 : lit > -0.35 ? b2 : b1) : (lit > 0 ? b1 : b0);
    ctx.fillRect(x, y, thick, thick);
  }
  if (!front) return;
  for (const [x, y, t] of dots) {
    if (Math.cos(t - 2.4 + axis) < 0.7) continue;
    ctx.fillStyle = '#fff0c0';
    ctx.fillRect(x, y, 1, 1);
  }
}

/** One frame of the great gyroscope: three nested rings round a spinning rotor. */
function paintGyro(ctx, frame) {
  const c = 54;
  const p = (frame / GYRO_FRAMES) * Math.PI * 2;
  const rings = [
    [49, Math.sin(p) * 0.92, 0.5, 4],
    [37, Math.cos(p) * 0.9, 2.2, 3],
    [26, Math.sin(p * 2 + 1) * 0.88, 1.2, 3],
  ];
  for (const [R, flat, axis, thick] of rings) plotRing(ctx, c, R, flat, axis, thick, false);
  // Rotor: a brass wheel with a cyan heart and blurred spokes.
  disc(ctx, c, c, 15, 15, '#07090f');
  disc(ctx, c, c, 14, 14, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const a = Math.atan2(y + 0.5, x + 0.5);
    if (r > 11) return Math.cos(a + 2.3) > 0.2 ? RAMPS.brass[3] : Math.cos(a + 2.3) > -0.5 ? RAMPS.brass[2] : RAMPS.brass[1];
    if (r > 10) return '#07090f';
    if (r < 4.5) return r < 2.5 ? '#ffffff' : RAMPS.lunar[3];
    if (r < 5.6) return RAMPS.lunar[2];
    const spoke = (((a / (Math.PI * 2)) * 6 + (frame / GYRO_FRAMES) * 6) % 1 + 1) % 1;
    return spoke < 0.3 ? RAMPS.brass[2] : spoke < 0.5 ? RAMPS.brass[1] : RAMPS.lunar[0];
  });
  for (const [R, flat, axis, thick] of rings) plotRing(ctx, c, R, flat, axis, thick, true);
}

function paintLamp(ctx, level) {
  const c = 12;
  const [l0, l1, l2, l3] = RAMPS.lunar;
  const r = 7 + level * 2;
  disc(ctx, c, c, r, r, (x, y) => {
    const g = 1 - Math.hypot(x + 0.5, y + 0.5) / r;
    return g * 0.9 > dither(x + 32, y + 32) ? (g > 0.5 ? l2 : level ? l1 : l0) : null;
  });
  disc(ctx, c, c, 5, 5, '#07090f');
  disc(ctx, c, c, 4, 4, RAMPS.brass[2]);
  disc(ctx, c, c, 3, 3, level === 0 ? l1 : level === 1 ? l2 : l3);
  if (level) brush(ctx)(level === 2 ? '#ffffff' : l3, c - 2, c - 2, 2, 2);
}

/** Opaque surround with a round hole, ringed in riveted brass. */
function paintPorthole(ctx) {
  const cx = VIEW_W >> 1;
  const cy = VIEW_H >> 1;
  const [b0, b1, b2, b3] = RAMPS.brass;
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy);
      if (r < 94) continue;
      // An octagonal plate behind the ring.
      const oct = Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.7071);
      const lit = (-dx - dy) / r;
      let color;
      if (r < 95.2) color = '#05070c';
      else if (r < 97) color = lit > 0 ? b1 : b3;
      else if (r < 101) color = lit > 0.6 ? b3 : lit > -0.6 ? b2 : b1;
      else if (r < 102.4) color = lit > 0 ? b2 : b0;
      else if (r < 103.6) color = '#05070c';
      else if (oct < 116) color = lit > 0.5 + dither(x, y) * 0.5 ? '#3e4f6b' : lit > -0.6 ? '#2e3c54' : '#1a2233';
      else if (oct < 118) color = '#05070c';
      else color = dither(x, y) > 0.82 - Math.min(0.5, 14 / (oct - 110)) ? '#151229' : '#0c0a1a';
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 99);
    const y = Math.round(cy + Math.sin(a) * 99);
    disc(ctx, x, y, 2, 2, b0);
    brush(ctx)(b3, x - 1, y - 1, 1, 1);
  }
}

const SHAFT_TICKS = 180;
const FALL_TICKS = 108; // of them, with the bottle and the glass still in sight

function drawShaftView(ctx, t) {
  const cx = VIEW_W >> 1;
  const cy = VIEW_H >> 1;
  const size = SHAFT_R * 2 + 4;
  ctx.drawImage(plate('shaft', size, size, paintShaft), cx - (size >> 1), cy - (size >> 1));

  // Beams cross the gallery, then relay lamps chase round the rim.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = plate('beam', 120, 14, (c) => {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 120; x++) {
      const v = 1 - Math.abs(y - 6.5) / 7;
      if (v * 0.9 > dither(x, y)) brush(c)(v > 0.7 ? 'rgba(78,216,230,0.75)' : 'rgba(29,122,145,0.6)', x, y);
    }
  });
  const sweep = Math.round(Math.sin(t / 26) * 26);
  ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t / 7);
  ctx.drawImage(beam, cx - 60, cy - 7 + sweep);
  ctx.drawImage(beam, cx - 60, cy - 7 - sweep);
  ctx.restore();

  const gyro = Math.floor(t / 2) % GYRO_FRAMES;
  const gyroArt = plate(`gyro${gyro}`, 108, 108, (c) => paintGyro(c, gyro));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const phase = (Math.floor(t / 6) + 8 - i) % 8;
    const level = phase === 0 ? 2 : phase < 3 ? 1 : 0;
    ctx.drawImage(plate(`lamp${level}`, 24, 24, (c) => paintLamp(c, level)), Math.round(cx + Math.cos(a) * 73) - 12, Math.round(cy + Math.sin(a) * 73) - 12);
  }
  // Two lesser gyroscopes keep time beside the great one.
  const small = plate(`gyro${(gyro + 9) % GYRO_FRAMES}`, 108, 108, (c) => paintGyro(c, (gyro + 9) % GYRO_FRAMES));
  ctx.drawImage(small, 0, 0, 108, 108, cx - 58, cy + 12, 36, 36);
  ctx.drawImage(small, 0, 0, 108, 108, cx + 24, cy - 46, 36, 36);
  ctx.drawImage(gyroArt, cx - 54, cy - 54);

  // Margo's bottle and Cheryl's glass, leaving side by side, near enough at first to know them both.
  if (t < FALL_TICKS) {
    const k = 1 - t / FALL_TICKS;
    const near = 1.7 * k ** 1.6;
    const wob = Math.round(Math.sin(t / 7) * 6 * k);
    const [bw, bh] = [Math.max(1, Math.round(27 * near)), Math.max(2, Math.round(78 * near))];
    ctx.drawImage(plate('bottle-falling', 46, 132, paintFallingBottle), cx - Math.round(24 * near) - (bw >> 1) + wob, cy - (bh >> 1), bw, bh);
    const [gw, gh] = [Math.max(1, Math.round(28 * near)), Math.max(1, Math.round(36 * near))];
    const flipped = Math.floor(t / 14) % 2;
    const glass = plate(`glass-falling${flipped}`, 48, 62, (c) => paintFallingGlass(c, flipped));
    ctx.drawImage(glass, cx + Math.round(26 * near) - (gw >> 1) - wob, cy + Math.round(16 * near) - (gh >> 1), gw, gh);
  } else if (t < FALL_TICKS + 14) drawSparkle(ctx, cx, cy, 14 - (t - FALL_TICKS));
  // Iron shutter leaves meet with a jolt just before the view ends.
  const shut = clamp((t - (SHAFT_TICKS - 18)) / 12, 0, 1);
  if (shut > 0) {
    const reach = Math.round(shut * shut * 98);
    const leaf = plate('shutter', 200, 100, paintShutter);
    ctx.drawImage(leaf, 0, 100 - reach, 200, reach, cx - 100, cy - 98, 200, reach);
    ctx.save();
    ctx.translate(0, cy * 2);
    ctx.scale(1, -1);
    ctx.drawImage(leaf, 0, 100 - reach, 200, reach, cx - 100, cy - 98, 200, reach);
    ctx.restore();
  }
  ctx.drawImage(plate('porthole', VIEW_W, VIEW_H, paintPorthole), 0, 0);
  // Her hand, after them, with nothing in it. It is a while before she takes it back.
  drawReachingHand(ctx, cx + 72, cy - 42, 0.98 * clamp((FALL_TICKS + 34 - t) / 30, 0, 1), VIEW_W);
  if (t < 6) {
    ctx.fillStyle = `rgba(196,251,255,${((6 - t) / 8).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** The '74, on its way down, with the folded paper that is taped underneath it. */
function paintFallingBottle(ctx) {
  const b = brush(ctx);
  paintFarFlask(ctx, 23, 114, 112);
  b(UI.outline, 14, 1, 18, 14); // red wax
  b('#d96b43', 15, 2, 16, 12);
  b('#f0a070', 15, 2, 4, 12);
  b('#a84228', 28, 2, 3, 12);
  b(UI.outline, 3, 60, 40, 36);
  b('#fdf4dc', 4, 61, 38, 34);
  b('#dfc394', 39, 61, 3, 34);
  for (const y of [63, 91]) b('#a84228', 6, y, 34, 2);
  drawText(ctx, "'74", 23 - (measureText("'74") >> 1), 74, '#43302f');
  disc(ctx, 11, 80, 3, 3, '#f0962a'); // quince
  for (const [x, y] of [[34, 82], [35, 79], [36, 76]]) b('#3f8a38', x, y, 2, 3); // rosemary
  b(UI.outline, 9, 113, 28, 19);
  b('#fffdf2', 10, 114, 26, 17);
  b('#dfc394', 10, 122, 26, 1);
  b('#dfc394', 23, 114, 1, 17);
  for (const x of [7, 32]) b('#e8b04a', x, 111, 8, 5);
}

/** Her glass, full, going after it end over end. */
function paintFallingGlass(ctx, flipped) {
  const b = (color, x, y, w, h) => brush(ctx)(color, x, flipped ? 62 - y - h : y, w, h);
  b(UI.outline, 0, 0, 48, 62);
  b('#b9dcdc', 2, 2, 44, 58);
  b('#dff4ee', 5, 2, 38, 13);
  b('#4ea8a8', 5, 15, 38, 34);
  b('#286f82', 37, 15, 6, 34);
  b('#9bd9d2', 5, 15, 38, 3);
  b('#94bcc0', 5, 52, 38, 6);
  b('#ffffff', 8, 6, 4, 38);
  b('#c0392b', 20, 23, 12, 4);
  b('#c0392b', 17, 26, 4, 14);
  b('#c0392b', 20, 39, 12, 4);
}

function paintShutter(ctx) {
  const b = brush(ctx);
  const [i0, i1, i2, i3] = PALETTES.surface.iron;
  b(i1, 0, 0, 200, 100);
  for (let y = 6; y < 100; y += 16) {
    b(i0, 0, y, 200, 2);
    b(i2, 0, y + 2, 200, 1);
    for (let x = 8; x < 200; x += 20) {
      b(UI.outline, x, y + 7, 4, 4);
      b(i3, x, y + 7, 2, 2);
    }
  }
  b(UI.outline, 0, 97, 200, 3);
  b(RAMPS.vermilion[1], 0, 91, 200, 5);
  for (let x = 0; x < 200; x += 12) b(UI.outline, x, 91, 6, 5);
  b(i3, 0, 90, 200, 1);
}

function dim(ctx, alpha) {
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(18,13,32,${alpha.toFixed(2)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** Text at twice the size, centred, with a drop shadow. */
function bigText(ctx, text, cx, y, color) {
  ctx.save();
  ctx.translate(cx - measureText(text), y);
  ctx.scale(2, 2);
  drawText(ctx, text, 1, 1, UI.outline);
  drawText(ctx, text, 0, 0, color);
  ctx.restore();
}

function drawEndCard(ctx, t) {
  dim(ctx, Math.min(0.28, t / 120));
  const { panel, button } = uiLayout().endCard;
  const ease = 1 - (1 - Math.min(1, t / 36)) ** 3;
  const rise = Math.round((panel.y + panel.h + 10) * (1 - ease));
  const y = panel.y - rise;
  drawPanel(ctx, { ...panel, y });
  const cx = panel.x + (panel.w >> 1);
  // A crescent between two rules.
  const b = brush(ctx, cx, y + 12);
  for (const s of [-1, 1]) {
    b(UI.brass, s < 0 ? -96 : 14, 0, 82, 1);
    b(UI.brassLight, s < 0 ? -54 : 14, 0, 40, 1);
    b(UI.brassLight, s * 97 - 1, -1, 3, 3);
  }
  disc(ctx, cx, y + 12, 6, 6, UI.accent);
  disc(ctx, cx + 3, y + 10, 5, 5, UI.panel);
  bigText(ctx, 'To Be Continued', cx, y + 20, UI.text);
  const sub = 'in Calavero...';
  drawText(ctx, sub, cx - (measureText(sub, 2) >> 1), y + 39, UI.accent, 2);
  if (t < 30) return;
  const hint = 'Press Z or tap for title';
  drawPanel(ctx, { ...button, y: button.y - rise }, Math.floor(t / 30) % 2 ? 'active' : 'indigo');
  drawText(ctx, hint, button.x + ((button.w - measureText(hint)) >> 1), button.y - rise + 6, UI.text);
}

// --- The finale --------------------------------------------------------------------------
const STILL = { x: 0, y: 0 };
const pick = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v)))];

/** A filled polygon with a one-pixel ink edge. `color` may be a function of (x, y). */
function inkShape(ctx, points, color, ink = UI.outline) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[j];
      if (ay > y + 0.5 !== by > y + 0.5 && x + 0.5 < ((bx - ax) * (y + 0.5 - ay)) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  };
  const b = brush(ctx);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (inside(x, y)) b(typeof color === 'string' ? color : color(x, y), x, y);
      else if (ink && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) b(ink, x, y);
    }
  }
}

/** Text at twice the size with its top left at (x, y). */
function doubleText(ctx, text, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(2, 2);
  drawText(ctx, text, 0, 0, color);
  ctx.restore();
}

// Phase-lock. The dial lies in perspective under a pendulum forty feet long.
const DIAL = { x: 192, y: 166, rx: 178, ry: 42 };
const ORBIT = { x: 192, y: 140, rx: 106, ry: 25 };
const RING = { x: 192, y: 66 };
const SNAP_AT = 52; // ticks of trouble before the lock
const SNAP_TICKS = 18;
const RING_STEPS = 6;

function paintCoreVault(ctx) {
  const deep = ['#04060c', '#080d18', '#0d1626', '#132238', '#1a3048', '#20465c'];
  const [b0, b1, b2, b3] = RAMPS.brass;
  const b = brush(ctx);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = 5.4 * (1 - Math.hypot((x - RING.x) / 230, (y - RING.y) / 150));
      b(pick(deep, v + dither(x, y)), x, y);
    }
  }
  // Ribs of the vault, springing from the floor and closing over the gimbal.
  for (const [rx, ry, wide] of [[188, 176, 7], [150, 146, 5], [116, 120, 4]]) {
    for (let i = 0; i <= 900; i++) {
      const a = Math.PI + (i / 900) * Math.PI;
      const x = Math.round(DIAL.x + Math.cos(a) * rx);
      const y = Math.round(DIAL.y - 8 + Math.sin(a) * ry);
      b('#04060c', x - 1, y - 1, wide + 2, wide + 2);
    }
    for (let i = 0; i <= 900; i++) {
      const a = Math.PI + (i / 900) * Math.PI;
      const x = Math.round(DIAL.x + Math.cos(a) * rx);
      const y = Math.round(DIAL.y - 8 + Math.sin(a) * ry);
      b(Math.cos(a) < -0.25 ? '#2e3c54' : '#1e2a40', x, y, wide, wide);
      if (i % 30 < 2) b(b2, x + 1, y + 1, 2, 2);
      else if (wide > 4) b(i % 30 < 16 ? b1 : b0, x + (wide >> 1), y + (wide >> 1));
    }
  }
  // The regulator's great wheels, half seen in the dark on either hand.
  for (const [cx, cy, R, n] of [[26, 96, 44, 18], [358, 96, 44, 18], [66, 142, 22, 12], [318, 142, 22, 12]]) {
    disc(ctx, cx, cy, R, R, (x, y) => {
      const r = Math.hypot(x + 0.5, y + 0.5);
      const a = Math.atan2(y + 0.5, x + 0.5) / (Math.PI * 2) + 1;
      const rim = (a * n) % 1 < 0.5 ? R : R - 5;
      if (r > rim - 0.5) return null;
      if (r > rim - 1.6 || Math.abs(r - (R - 12)) < 0.8) return '#04060c';
      const lit = cx < 192 ? x - y : -x - y;
      if (r > R - 12) return lit > R * 0.7 ? b2 : lit > 0 ? b1 : b0;
      if (r < R * 0.2) return lit > 0 ? b1 : b0;
      return (a * 6) % 1 < 0.22 ? (lit > 0 ? b1 : b0) : null;
    });
  }
  // The engraved ephemeris.
  disc(ctx, DIAL.x, DIAL.y + 4, DIAL.rx + 3, DIAL.ry + 3, '#04060c');
  disc(ctx, DIAL.x, DIAL.y, DIAL.rx, DIAL.ry, (x, y) => {
    const u = (x + 0.5) / DIAL.rx;
    const v = (y + 0.5) / DIAL.ry;
    const d = Math.hypot(u, v);
    const deg = ((Math.atan2(v, u) * 180) / Math.PI + 360) % 360;
    const near = (step) => Math.abs(deg - Math.round(deg / step) * step) * d;
    const lit = -u - v > 0;
    if (d > 0.965) return lit ? b3 : b2;
    if (d > 0.95) return '#04060c';
    if (d > 0.84) return near(30) < 1.1 ? RAMPS.lunar[3] : near(10) < 0.7 ? RAMPS.lunar[2] : near(5) < 0.5 && d > 0.9 ? b2 : '#121d30';
    if (d > 0.825) return lit ? b2 : b1;
    if (d > 0.6) {
      const k = Math.round(deg / 45) % 8;
      const [mx, my] = [Math.cos((k * Math.PI) / 4) * 0.71, Math.sin((k * Math.PI) / 4) * 0.71];
      const m = Math.hypot(u - mx, v - my);
      if (m < 0.075) return m > 0.06 ? b3 : u - mx < (k - 4) * 0.028 ? RAMPS.lunar[3] : RAMPS.lunar[0];
      return near(15) < 0.5 ? b0 : dither(x + 256, y + 64) > 0.8 ? '#1a2740' : '#0f1828';
    }
    if (d > 0.585) return lit ? b2 : b1;
    const turn = (deg / 45) % 1;
    const side = Math.min(turn, 1 - turn) * 45;
    const long = Math.round(deg / 45) % 2 === 0;
    const reach = long ? 0.57 : 0.4;
    if (d < reach && side < (long ? 17 : 12) * (1 - d / reach) + 0.6) return turn > 0.5 ? b3 : b1;
    return '#0d1626';
  });
  // Gimbal.
  b('#04060c', 160, 0, 64, 9);
  b('#2e3c54', 162, 0, 60, 7);
  b(b3, 162, 6, 60, 1);
  disc(ctx, 192, 8, 13, 9, '#04060c');
  disc(ctx, 192, 8, 12, 8, (x, y) => (-x - y > 4 ? b3 : -x - y > -7 ? b2 : b1));
  disc(ctx, 192, 9, 5, 4, RAMPS.lunar[2]);
}

/** The bob, `r` px across the beam: brass in lamplight, or silver in moonlight. */
function paintOrb(ctx, r, silver) {
  const c = r + 2;
  const [b0, b1, b2, b3] = RAMPS.brass;
  disc(ctx, c, c, r + 1, r + 1, '#04060c');
  disc(ctx, c, c, r, r, (x, y) => {
    const u = (x + 0.5) / r;
    const v = (y + 0.5) / r;
    const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const l = -u * 0.6 - v * 0.62 + z * 0.5 + (dither(x + 32, y + 32) - 0.5) * 0.16;
    const rim = v > 0.3 && z < 0.42;
    if (Math.abs(v - 0.02 - (1 - z) * 0.16) < 0.06) return silver ? '#2f5068' : b0;
    if (silver) return rim ? RAMPS.lunar[2] : l > 0.98 ? '#ffffff' : l > 0.5 ? '#e4f6ff' : l > 0.12 ? '#a9cfe0' : l > -0.25 ? '#6391ac' : '#365a74';
    return rim ? '#d94130' : l > 1 ? '#fffbe8' : l > 0.55 ? b3 : l > 0.1 ? b2 : l > -0.3 ? b1 : b0;
  });
}

/** Three beams in one ring: a full hairline circle, and a crescent of light lying in it. */
function paintCrescentRing(ctx, step) {
  const c = 60;
  const R = Math.round(18 + (step / (RING_STEPS - 1)) * 28);
  const bite = Math.round(R * 0.22);
  disc(ctx, c, c, R + 10, R + 10, (x, y) => {
    const r = Math.hypot(x + 0.5, y + 0.5);
    const cut = Math.hypot(x + 0.5 - bite, y + 0.5 + bite * 0.8);
    const moon = r < R && cut > R - bite * 0.55;
    if (moon) return cut > R + bite * 0.5 ? '#ffffff' : cut > R ? '#e4fbff' : '#a8f0f8';
    if (Math.abs(r - R) < 1) return '#c4fbff';
    const halo = r > R ? 1 - (r - R) / 10 : 1 - (R - r) / 7;
    return halo > dither(x + 64, y + 64) + 0.15 ? (halo > 0.6 ? 'rgba(78,216,230,0.6)' : 'rgba(29,122,145,0.5)') : null;
  });
}

const orbitPoint = (a) => [ORBIT.x + Math.cos(a) * ORBIT.rx, ORBIT.y + Math.sin(a) * ORBIT.ry];

function bobAt(t) {
  const wild = [ORBIT.x + Math.sin(t / 8.5) * 62 + Math.sin(t / 2.9) * 8, ORBIT.y - 2 + Math.cos(t / 6.1) * 9 + Math.sin(t / 2.2) * 4];
  if (t < SNAP_AT) return wild;
  const on = orbitPoint(-0.4 + (t - SNAP_AT) / 21);
  const k = clamp((t - SNAP_AT) / SNAP_TICKS, 0, 1);
  const ease = 1 - (1 - k) ** 3;
  return [wild[0] + (on[0] - wild[0]) * ease, wild[1] + (on[1] - wild[1]) * ease];
}

function drawPhaselock(ctx, t) {
  ctx.drawImage(plate('core vault', VIEW_W, VIEW_H, paintCoreVault), 0, 0);
  const locked = clamp((t - SNAP_AT) / SNAP_TICKS, 0, 1);
  const calm = locked === 1;
  const [bx, by] = bobAt(t).map(Math.round);
  const b = brush(ctx);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Beams: astray and amber, then cyan and true.
  const astray = [[84, 150], [206, 176], [292, 138]];
  const step = Math.round(locked * 3) / 3;
  [[14, 0], [192, 0], [370, 0]].forEach(([x, y], i) => {
    const to = astray[i].map((v, k) => Math.round(v + ([RING.x, RING.y][k] - v) * step));
    const shaky = calm ? 0.9 + Math.sin(t / 15) * 0.06 : 0.45 + 0.3 * hash(Math.floor(t / 3), i, 91);
    if (locked < 1) drawRay(ctx, STILL, AMBER, x, y, ...to, shaky * (1 - locked * 0.7), 8);
    if (locked > 0) drawRay(ctx, STILL, MOON, x, y, ...to, shaky * locked, 8);
  });
  if (!calm) {
    drawGlow(ctx, STILL, [255, 110, 40], bx, by, 70, 50, 0.5 + 0.3 * hash(Math.floor(t / 4), 5));
    drawGlow(ctx, STILL, [255, 90, 40], DIAL.x, DIAL.y, 178, 42, (0.35 + 0.2 * Math.sin(t / 4)) * (1 - locked));
  }
  if (locked > 0) {
    drawGlow(ctx, STILL, MOON, RING.x, RING.y, 110, 74, 0.75 * locked + Math.sin(t / 17) * 0.05);
    drawGlow(ctx, STILL, MOON, DIAL.x, DIAL.y, 178, 42, 0.6 * locked);
  }
  ctx.restore();

  // Its path: a scrawl of sparks before the lock, one silver ellipse after it.
  if (locked > 0.4) {
    ctx.save();
    ctx.globalAlpha = locked;
    ctx.drawImage(plate('orbit', VIEW_W, 72, (c) => {
      for (const [w, color] of [[6, 'rgba(29,122,145,0.35)'], [3, 'rgba(78,216,230,0.75)'], [1, '#c4fbff']]) {
        const o = brush(c);
        const seen = new Set();
        for (let i = 0; i < 1400; i++) {
          const [x, y] = orbitPoint((i / 1400) * Math.PI * 2).map(Math.round);
          if (seen.has(y * 1000 + x)) continue;
          seen.add(y * 1000 + x);
          o(color, x - (w >> 1), y - ORBIT.y + 36 - (w >> 2), w, Math.max(1, w >> 1));
        }
      }
    }), 0, ORBIT.y - 36 + 17);
    ctx.restore();
  }
  ctx.save();
  for (let i = 26; i > 0; i--) {
    if (t - i < 0) continue;
    const [x, y] = bobAt(t - i).map(Math.round);
    const k = 1 - i / 27;
    ctx.globalAlpha = k * 0.9;
    const silver = t - i > SNAP_AT + 6;
    const w = 1 + Math.round(k * 7);
    b(silver ? (k > 0.7 ? '#ffffff' : '#7fe6ee') : (i % 3 ? '#f29f38' : '#d94130'), x - (w >> 1), y + 16 + (silver ? 0 : Math.round((hash(t - i, 3) - 0.5) * 5)), w, silver ? 2 : 1 + (i % 2));
  }
  ctx.restore();

  // The ring opens as the beams come together.
  if (locked > 0.3) {
    const grow = Math.min(RING_STEPS - 1, Math.floor((t - SNAP_AT - 5) / 4));
    if (grow >= 0) {
      ctx.drawImage(plate(`ring${grow}`, 120, 120, (c) => paintCrescentRing(c, grow)), RING.x - 60, RING.y - 60);
      const R = Math.round(18 + (grow / (RING_STEPS - 1)) * 28);
      if (calm) for (const at of [0, Math.PI]) drawSparkle(ctx, Math.round(RING.x + Math.cos(t / 24 + at) * R), Math.round(RING.y + Math.sin(t / 24 + at) * R), 2 + (Math.floor(t / 5) % 3));
    }
  }

  // Forty feet of brass rod, then what hangs on it.
  const top = 12;
  const long = by - 12 - top;
  const links = Math.max(24, Math.abs(bx - 192));
  const rod = [[UI.outline, 2, 5], [calm ? '#a9cfe0' : RAMPS.brass[2], 1, 3], [calm ? '#ffffff' : RAMPS.brass[3], 1, 1]];
  for (const [color, left, wide] of rod) {
    for (let i = 0; i < links; i++) {
      const y0 = top + Math.floor((long * i) / links);
      const y1 = top + Math.floor((long * (i + 1)) / links);
      b(color, 192 + ((bx - 192) * (i + 0.5)) / links - left, y0, wide, y1 - y0 + 1);
    }
  }
  const r = calm ? 16 + Math.round(((by - ORBIT.y) / ORBIT.ry) * 2) : 16;
  const silver = locked > 0.5;
  b('rgba(2,4,10,0.55)', bx - 13, by + 22, 26, 3);
  ctx.drawImage(plate(`orb${r}${silver}`, r * 2 + 4, r * 2 + 4, (c) => paintOrb(c, r, silver)), bx - r - 2, by - r - 2);
  b('#04060c', bx - 2, by + r, 4, 6);
  b(silver ? '#ffffff' : RAMPS.vermilion[2], bx - 1, by + r, 2, 5);

  // Dust, shaken loose and then hanging quite still in the light.
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(hash(i, 101) * VIEW_W + (calm ? Math.sin(t / 60 + i) * 3 : Math.sin(t / 5 + i) * 4));
    const y = Math.floor((hash(i, 102) * 150 + t * (calm ? 0.06 : 0.5) * (0.4 + hash(i, 103))) % 150);
    b(silver ? (i % 4 ? '#7fe6ee' : '#ffffff') : (i % 3 ? '#f29f38' : '#ffe082'), x, y);
  }
  const flash = 1 - Math.abs(t - SNAP_AT - 8) / 9;
  if (flash > 0) { ctx.fillStyle = `rgba(214,250,255,${(flash * 0.8).toFixed(2)})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
}

// Margo's bottle, home again. The dialogue box covers everything below y = 144, and its name plate from 131.
const PAYOFF = { w: 304, h: 200, y: 7, cx: 172, foot: 130 };

/** Margo's last word to Cheryl, untaped from the bottle and stood up in the lamplight. Its top left is (x, y). */
function paintPostscript(ctx, x, y) {
  const b = brush(ctx);
  const [w, h] = [116, 76];
  inkShape(ctx, [[x + 5, y + 6], [x + w + 4, y + 4], [x + w + 5, y + h + 3], [x + 7, y + h + 4]], 'rgba(20,14,40,0.5)', null);
  inkShape(ctx, [[x, y + 2], [x + w - 1, y], [x + w + 1, y + h], [x + 2, y + h + 1]], (px, py) => (
    px - x + py - y > w + h - 9 ? '#d9c196' : py > y + h - 3 ? '#e6d4aa' : px < x + 3 ? '#ffffff' : '#fff8e4'));
  // The waterproof tape it came up under.
  for (const tx of [x + 8, x + w - 26]) { b('rgba(150,206,204,0.9)', tx, y - 3, 18, 7); b('#e8fffb', tx, y - 3, 18, 1); }
  ['P.S. If the floor', 'swallows it, give', 'the big brass lever', 'downstairs a tug.'].forEach((line, i) => drawText(ctx, line, x + 8, y + 9 + i * 12, '#43302f'));
  const love = 'Love, M.';
  drawText(ctx, love, x + w - 10 - measureText(love), y + 61, '#43302f');
}

/** The bottle of paintBottleScene, a long way down and back: frosted, scuffed, tagged, and none the worse. */
function paintPayoff(ctx) {
  const { w, h } = PAYOFF;
  const b = brush(ctx);
  const { cx, foot } = PAYOFF;
  const top = foot - FLASK.h;
  const warm = ['#1b1434', '#2a1b40', '#472a4a', '#74433f', '#a86a3c', '#d9963e', '#f5c76b'];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = 6.2 * Math.max(0, 1 - Math.hypot((x - cx - 8) / 190, (y - 58) / 118)) ** 1.25;
      b(pick(warm, v + dither(x, y) * 0.9), x, y);
    }
  }
  // The old limestone of the yard behind, only just caught by the light.
  for (let r = 0; r < 8; r++) {
    for (let x = (r & 1) * -26; x < w; x += 52) {
      b('rgba(27,20,52,0.45)', x, r * 18, 52, 1);
      b('rgba(27,20,52,0.45)', x, r * 18, 1, 18);
      b('rgba(255,224,150,0.13)', x + 2, r * 18 + 1, 46, 1);
    }
  }
  // Rosemary and fig lean in from both sides.
  const night = PALETTES.saved;
  const lamplit = { ...night, leaf: ['#1f3a34', '#35583c', '#6f8a48', '#d2c46a'], ink: '#140f28' };
  for (const [x, y, fw, fh, seed] of [[-10, 52, 40, 34, 1], [-8, 78, 52, 34, 2], [268, 44, 44, 38, 3], [262, 80, 60, 40, 4], [-12, -8, 46, 26, 5], [262, -10, 52, 30, 6]]) foliage(ctx, x, y, fw, fh, lamplit, seed + 60);

  // Patio flags, and Dispatch Hatch #0 standing up through them.
  const lid = foot + 6; // the middle of the hatch
  for (let y = lid - 2; y < h; y++) for (let x = 0; x < w; x++) {
    const v = 1 - Math.hypot((x - cx) / 210, (y - lid + 8) / 100) + (dither(x, y) - 0.5) * 0.2;
    b(v > 0.72 ? '#b9905e' : v > 0.5 ? '#8a6a58' : v > 0.28 ? '#5a4a62' : '#37305a', x, y);
  }
  for (const y of [lid + 16, lid + 42]) b('#241c40', 0, y, w, 2);
  for (const [y, off, n] of [[lid - 2, 20, 18], [lid + 18, 52, 24], [lid + 44, 8, 20]]) for (let x = off; x < w; x += 74) b('#241c40', x, y, 2, n);
  const [b0, b1, b2, b3] = RAMPS.brass;
  disc(ctx, cx, lid + 34, 116, 20, 'rgba(20,14,40,0.6)');
  for (let x = -106; x < 106; x++) {
    const sag = Math.round(17 * Math.sqrt(1 - ((x + 0.5) / 106.5) ** 2));
    const t = (x + 0.5) / 106;
    for (let y = lid; y < lid + 20 + sag; y++) b(pick([b1, b2, b3, b2, b2, b1, b0], (t + 1) * 3.2 + dither(x + 128, y) * 0.9), cx + x, y);
    b(UI.outline, cx + x, lid + 20 + sag, 1, 2);
    b(b0, cx + x, lid + 7 + sag, 1, 1);
    b(b3, cx + x, lid + 8 + sag, 1, 1);
    if ((x + 106) % 14 === 6) { b(b0, cx + x, lid + 13 + sag, 1, 3); b('#fff0c0', cx + x - 1, lid + 13 + sag, 2, 2); }
  }
  disc(ctx, cx, lid, 108, 18, UI.outline);
  disc(ctx, cx, lid, 106, 17, b3);
  disc(ctx, cx, lid, 100, 15, b1);
  disc(ctx, cx, lid, 98, 14, (x, y) => (-x * 0.3 - y * 2 > 6 + dither(x + 128, y + 128) * 12 ? b3 : x > 40 + dither(x + 128, y + 128) * 30 ? b1 : b2));
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; b(b0, cx + Math.cos(a) * 91, lid + Math.sin(a) * 12, 2, 1); }
  drawText(ctx, 'No. 0', cx - 78, lid - 2, b0);

  // The bottle's shadow falls to the right, away from the note.
  disc(ctx, cx + 16, foot + 1, 46, 4, 'rgba(40,24,30,0.55)');
  disc(ctx, cx - 4, foot + 1, 30, 2, 'rgba(111,214,138,0.5)');
  paintPostscript(ctx, 12, 44);
  paintFlask(ctx, cx, top, LAMPLIT_GLASS);
  // Lamplight comes through from behind.
  for (let y = 60; y < 126; y++) for (let x = 16; x < 27; x++) if (y < 66 || y > 109) b(x > 24 ? '#4a8a3c' : '#8fc25a', cx + x, top + y);

  // The label has caught on something, somewhere under the bay: a corner gone and a graze beside it.
  const [lx, ly] = [cx + FLASK.label.x, top + FLASK.label.y];
  for (let i = 0; i < 9; i++) {
    const n = 9 - i + (i % 3 === 1 ? 1 : 0);
    b('#12734a', lx + 67 - n, ly + 42 - i, n, 1);
    b('#fffdf2', lx + 66 - n, ly + 42 - i, 1, 1);
    b('#b89a6c', lx + 65 - n, ly + 42 - i, 1, 1);
  }
  for (const [x, y, n] of [[50, 36, 5], [47, 37, 4], [53, 34, 4]]) b('#cbb084', lx + x, ly + y, n, 1);

  // Four degrees, for a hundred and some feet of brine: rime on the shoulders, beads lower down.
  for (let y = 38; y < FLASK.h - 2; y++) {
    const r = flaskHalf(y);
    for (let x = -r; x < r; x++) {
      const label = y > 65 && y < 111;
      const edge = Math.min(x + r, r - x);
      const rime = (y < 66 ? 0.46 - Math.abs(y - 53) / 24 : y > 114 ? (y - 114) / 30 : 0) + (edge < 4 && !label ? 0.25 : 0);
      if (rime > hash(cx + x, y, 121) + 0.12) b(hash(x, y, 122) > 0.5 ? '#ffffff' : '#cdf5ee', cx + x, top + y);
    }
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = [cx - 28 + Math.floor(hash(i, 123) * 54), top + 49 + Math.floor(hash(i, 124) * 13)];
    b('#ffffff', x - 1, y, 3, 1);
    b('#ffffff', x, y - 1, 1, 3);
  }
  for (const [x, y, n] of [[-26, 57, 6], [-20, 111, 6], [12, 111, 8], [-9, 112, 5], [24, 111, 7], [15, 52, 7]]) {
    b('#0b4a35', cx + x + 1, top + y, 1, n);
    b('#d8ffe0', cx + x, top + y, 1, n);
    b('#ffffff', cx + x, top + y + n, 2, 2);
  }

  // The 1866 tag, on a loop of cord round the neck.
  const cord = (x, y) => { b(UI.outline, x - 1, y - 1, 4, 4); };
  const line = Array.from({ length: 34 }, (_, i) => [cx + 5 + i, top + 21 + Math.round(Math.sin((i / 34) * Math.PI * 0.8) * 7) - (i >> 4)]);
  b(UI.outline, cx - 10, top + 17, 20, 5);
  b('#c8965c', cx - 9, top + 18, 18, 3);
  b('#f0cc98', cx - 9, top + 18, 18, 1);
  for (const [x, y] of line) cord(x, y);
  for (const [i, [x, y]] of line.entries()) b(i % 3 ? '#c8965c' : '#f0cc98', x, y, 2, 2);
  const [tx, ty] = [cx + 36, top + 14];
  inkShape(ctx, [[tx + 7, ty], [tx + 62, ty], [tx + 66, ty + 4], [tx + 66, ty + 34], [tx + 62, ty + 38], [tx + 7, ty + 38], [tx, ty + 29], [tx, ty + 9]],
    (x, y) => { const v = (x - tx) * 0.5 + (y - ty) + dither(x, y) * 10; return v < 18 ? '#fff0c0' : v < 42 ? b3 : v < 60 ? '#d6ab54' : b2; });
  b(b1, tx + 9, ty + 3, 52, 1);
  b(b1, tx + 9, ty + 34, 52, 1);
  disc(ctx, tx + 6, ty + 19, 4, 4, UI.outline);
  disc(ctx, tx + 6, ty + 19, 2, 2, '#74433f');
  doubleText(ctx, '1866', tx + 14, ty + 6, '#4d3518');
  drawText(ctx, 'MERIDIAN', tx + 38 - (measureText('MERIDIAN') >> 1), ty + 24, '#4d3518');

  // Cheryl's small glass sitting rinsed on the right side of the No. 0 brass tray, with a subtle 'C' in its thick foot.
  const [gx, gy, gw, gh] = [cx + 50, foot - 38, 24, 38];
  disc(ctx, gx + 14, foot + 1, 15, 3, 'rgba(40,24,30,0.5)');
  // Outer glass outline and slightly tapered tumbler walls.
  b(UI.outline, gx, gy + 1, gw, gh - 2);
  b(UI.outline, gx + 1, gy, gw - 2, gh);
  // Translucent rinsed glass interior catching warm lamplight on the tray.
  b('#b9dcdc', gx + 1, gy + 1, gw - 2, gh - 2);
  b('#7fa8b0', gx + 2, gy + 3, gw - 4, gh - 12);
  b('#c6ece8', gx + 2, gy + 3, gw - 5, gh - 13);
  b('#dff6f2', gx + 3, gy + 4, 8, gh - 15);
  // Warm lamplight rim & open oval mouth at top.
  b('#ffffff', gx + 2, gy + 1, gw - 4, 2);
  b('#94bcc0', gx + 3, gy + 3, gw - 6, 1);
  b('#ffffff', gx + 4, gy + 5, 2, 20);
  b('#ffe39a', gx + gw - 4, gy + 5, 2, 22);
  // Thick solid glass foot at the bottom with Cheryl's scratched 'C' in it!
  b('#94bcc0', gx + 2, gy + gh - 10, gw - 4, 8);
  b('#dff4ee', gx + 2, gy + gh - 10, gw - 4, 2);
  b('#6d98a0', gx + 2, gy + gh - 3, gw - 4, 1);
  // Scratched 'C' in the thick glass foot (dark shadow + bright etched scratch).
  b('#5a322e', gx + 10, gy + gh - 8, 5, 1);
  b('#5a322e', gx + 9, gy + gh - 7, 1, 4);
  b('#5a322e', gx + 10, gy + gh - 3, 5, 1);
  b('#ffffff', gx + 10, gy + gh - 9, 5, 1);
  b('#ffffff', gx + 8, gy + gh - 8, 1, 4);
  b('#ffffff', gx + 10, gy + gh - 4, 4, 1);
}

function drawPayoff(ctx, t) {
  dim(ctx, Math.min(0.78, t / 14));
  const { w, h, y: top } = PAYOFF;
  const art = plate('payoff', w, h, paintPayoff);
  const open = Math.min(h, 10 + Math.round((1 - (1 - Math.min(1, t / 16)) ** 3) * (h - 10)));
  const x = (VIEW_W - w) >> 1;
  const y = top + ((h - open) >> 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, open);
  ctx.clip();
  ctx.drawImage(art, x, top);
  // The cold rolls off the hatch and never quite reaches the lamplight.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const age = (t * 0.4 + i * 21) % 147;
    const k = age / 147;
    const side = i % 2 ? 1 : -1;
    drawGlow(ctx, STILL, [150, 210, 225], x + PAYOFF.cx + side * Math.round(48 + k * 74), top + PAYOFF.foot + 12 + Math.round(Math.sin(k * 5 + i) * 5 - k * 12), 38, 15, 0.5 * Math.sin(k * Math.PI));
  }
  drawGlow(ctx, STILL, LAMPLIGHT, x + PAYOFF.cx + 8, top + 56, 104, 74, 0.22 + Math.sin(t / 23) * 0.05);
  ctx.restore();
  closeUpFrame(ctx, x, y, w, open);
  if (open < h) return;
  // A gleam crosses the brass, then the frost answers.
  for (const [dx, dy, at] of [[213, 20, 0], [268, 46, 16], [141, 72, 30], [165, 18, 44], [196, 56, 58], [147, 120, 72]]) {
    const k = (t - 16 - at + 960) % 96;
    if (t >= 16 + at && k < 18) drawSparkle(ctx, x + dx, top + dy, k < 5 || k > 12 ? 2 : 5);
  }
}

// Home. Everything west of the parapet, about an hour after the bay came back.
const NIGHT_SKY = ['#0c1230', '#121a40', '#1a2654', '#26376c', '#365088', '#4d6da4', '#7290c0'];
const FULL_MOON = { x: 146, y: 34, r: 21 };
const SEA_LINE = 74;
const COPING = 136; // the top of No. 4's west parapet: clear of the dialog box, and of the bottle's label above it

function paintNightSky(ctx, moon, horizon) {
  const b = brush(ctx);
  for (let y = 0; y < horizon; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const halo = Math.max(0, 1 - Math.hypot(x - moon.x, y - moon.y) / (moon.r * 3.6)) * 3.4;
      b(pick(NIGHT_SKY, (y / horizon) ** 1.5 * 4.4 + halo + dither(x, y)), x, y);
    }
  }
}

function paintFullMoon(ctx, { x, y, r }) {
  disc(ctx, x, y, r, r, (dx, dy) => {
    const seas = [[-7, -6, 6], [4, -9, 4], [6, 3, 7], [-5, 7, 5], [12, -3, 3]].some(([sx, sy, sr]) => Math.hypot(dx - (sx * r) / 21, dy - (sy * r) / 21) < (sr * r) / 21);
    const v = (dx + dy) / (r * 2) + dither(dx + 32, dy + 32) * 0.3;
    return seas ? (v > 0.35 ? '#b4c8e2' : '#cddcf0') : v > 0.62 ? '#d6e4f6' : v > -0.1 ? '#eef6ff' : '#ffffff';
  });
}

/** One sleeping house, moonlit from the west. Returns its lit window, if anybody is up. */
function nightHouse(ctx, x, base, w, h, seed) {
  const b = brush(ctx);
  const top = base - h;
  const [wall, shade] = [['#8fa4c6', '#5d6c94'], ['#a59ac0', '#6f658f'], ['#7f95b8', '#50638f'], ['#b3a8b8', '#7a6f8c']][Math.floor(hash(seed, 131) * 4)];
  const [roof, dark] = [['#70497a', '#4a305e'], ['#40597e', '#273c60'], ['#86536e', '#553550']][Math.floor(hash(seed, 132) * 3)];
  b('#0e1228', x - 1, top - 1, w + 2, h + 1);
  b(wall, x, top, w, h);
  b(shade, x + w - 4, top, 4, h);
  b('#d6e4f6', x, top, 1, h);
  const rise = 4 + Math.floor(hash(seed, 133) * 3);
  for (let i = 0; i < rise; i++) {
    const inset = i * 2 - 1;
    if (w - inset * 2 < 2) break;
    b('#0e1228', x + inset - 1, top - 1 - i, w - inset * 2 + 2, 1);
    b(i === 0 ? dark : roof, x + inset, top - 1 - i, w - inset * 2, 1);
    b('#c4a8cc', x + inset, top - 1 - i, 2, 1);
  }
  const lit = [];
  for (let wx = x + 3; wx + 3 < x + w - 3; wx += 6) {
    for (let wy = top + 4; wy + 5 < base; wy += 9) {
      const up = hash(seed, wx, wy) < 0.55;
      b('#0e1228', wx - 1, wy - 1, 5, 6);
      b(up ? '#ffc861' : '#33406e', wx, wy, 3, 4);
      if (up) { b('#fff0c0', wx, wy, 2, 2); lit.push([wx + 1, wy + 2]); }
    }
  }
  return lit;
}

/** `color`, with the Moon along the first `wide` pixels of every row: silver down whatever faces west. */
function moonRim(color, wide = 1) {
  let [row, from] = [null, 0];
  return (x, y) => {
    if (y !== row) [row, from] = [y, x];
    return x - from < wide ? '#eef8ff' : color(x, y);
  };
}

/** Cheryl, large: in profile at the parapet, glass up, weight on one hip, her free hand on the coping. */
function paintToastingCheryl(ctx) {
  const b = brush(ctx);
  const [t0, t1, t2, t3, t4] = ['#10263a', '#1a4058', '#286f82', '#4ea8a8', '#b4e6e4'];
  const [s0, s1, s2, s3] = ['#9a5a45', '#d08f6c', '#f0bd92', '#ffe4c8'];
  // The easy leg, knee forward and heel up, then the one she is standing on, straight down from the hip.
  inkShape(ctx, [[252, 148], [270, 150], [267, 166], [258, 180], [262, 201], [253, 203], [246, 181], [246, 169]],
    moonRim((x, y) => (x < 251 + Math.max(0, y - 182) * 0.3 ? '#8f86ac' : x > 260 - (y > 174 && y < 190 ? 6 : 0) ? '#3a3450' : '#5f587a')));
  inkShape(ctx, [[264, 148], [291, 146], [291, 162], [286, 180], [284, 204], [272, 204], [272, 180], [266, 164]],
    moonRim((x, y) => (x < 274 && y > 172 ? '#8478a0' : x > 285 - (y > 176 ? 4 : 0) ? '#332e48' : '#575070')));
  inkShape(ctx, [[243, 206], [251, 201], [261, 198], [264, 202], [257, 208], [242, 209]], moonRim((_, y) => (y < 204 ? '#ffd98a' : '#c08a40')));
  inkShape(ctx, [[267, 206], [272, 202], [285, 202], [286, 209], [266, 209]], moonRim((_, y) => (y < 204 ? '#ffd98a' : '#c08a40')));
  // Her free arm, on the far side of her: down from the shoulder and along to the coping.
  inkShape(ctx, [[254, 98], [260, 112], [250, 127], [240, 134], [235, 128], [243, 119], [248, 106]],
    moonRim((x, y) => (x + y < 366 ? t3 : x + y < 372 ? t2 : t1), 2));
  // Jacket: in at the waist, and out over the hip that has her weight.
  inkShape(ctx, [[256, 89], [274, 87], [284, 93], [288, 106], [286, 122], [290, 135], [294, 148], [293, 158], [279, 161], [262, 158], [249, 153], [250, 140], [254, 126], [250, 112], [249, 98]],
    moonRim((x, y) => {
      const front = y < 126 ? 250 + Math.max(0, y - 112) * 0.28 : 254 - (y - 126) * 0.24;
      const back = y < 122 ? 287 : 287 + (y - 122) * 0.2;
      if (x < front + 3) return t4;
      if (x < front + 7 + dither(x, y) * 3) return t3;
      if (x > back - 6 - dither(x, y) * 3) return t0;
      // The cloth pulls from the waist toward the hip.
      const fold = y > 118 ? Math.sin((x - (y - 118) * 0.55) * 0.5) : Math.sin(x * 0.45 + y * 0.09);
      return fold > 0.86 ? t1 : x > back - 15 ? t1 : t2;
    }));
  for (let y = 120; y < 153; y++) { // the open edge of it
    const x = 262 - Math.round((y - 120) * 0.1);
    b(t1, x, y);
    b(t3, x - 1, y);
  }
  // Cream blouse at the throat, strap over it, satchel on the hip.
  inkShape(ctx, [[251, 92], [261, 86], [264, 92], [253, 106]], moonRim((x, y) => (x + y > 356 ? '#c9b8a8' : '#fff6e0')));
  for (let i = 0; i < 48; i++) {
    const [x, y] = [257 + Math.round(i * 0.6), 91 + i];
    b(UI.outline, x - 1, y, 5, 1);
    b('#a86a44', x, y, 3, 1);
    b('#e0a878', x, y, 1, 1);
  }
  inkShape(ctx, [[280, 137], [299, 140], [299, 159], [281, 160]], moonRim((x, y) => (y < 149 - (x - 280) * 0.1 ? (y < 141 ? '#e0a878' : '#b07448') : '#7a4a34')));
  b('#f5c76b', 289, 147, 3, 4);
  // The hand itself, spread on the cold stone.
  inkShape(ctx, [[234, 128], [240, 133], [238, 136], [231, 132]], moonRim((x, y) => (x + y < 369 ? '#fff6e0' : '#d8c8b0')));
  inkShape(ctx, [[225, 135], [231, 131], [237, 135], [236, 139], [224, 139]], moonRim((x, y) => (y < 135 ? s3 : y < 137 ? s2 : s1)));
  for (const x of [227, 230]) b(s0, x, 137, 1, 2);
  // Neck and head.
  inkShape(ctx, [[256, 78], [268, 76], [270, 89], [258, 92]], (x) => (x > 264 ? s0 : s1));
  inkShape(ctx, [[252, 47], [262, 44], [271, 50], [273, 64], [270, 76], [261, 83], [253, 83], [249, 79], [250, 76], [247, 74], [248, 71], [244, 68], [248, 61], [248, 53]], (x, y) => {
    if (x < 252) return s3;
    if (x < 260 && y < 81) return s2;
    return y > 80 || (y > 74 && x > 264) ? s0 : s1;
  });
  // A small private smile, a brow, and an eye on the Moon.
  b('#8e3f3a', 249, 75, 5, 1);
  b('#8e3f3a', 254, 74, 1, 1);
  b(s0, 255, 73, 1, 1);
  b(UI.outline, 250, 61, 4, 1);
  b(UI.outline, 251, 62, 2, 3);
  b('#ffffff', 250, 62, 1, 2);
  b('#5e3a30', 249, 57, 5, 1);
  b('#5e3a30', 253, 58, 2, 1);
  b('#f0a088', 253, 69, 3, 2);
  // Hair: swept back into the bun, silver where the light finds it.
  const strands = (x, y) => {
    const lock = Math.floor(Math.atan2(y - 74, x - 246) * 13 + Math.sin(x * 0.2) * 0.7);
    const n = hash(lock, 141);
    const lit = x + y < 316;
    if (n > 0.6) return lit ? '#f4f0ea' : '#b9b2bc';
    return n < 0.2 ? '#4a2c2c' : lit ? '#a87a62' : '#6e4640';
  };
  inkShape(ctx, [[250, 52], [252, 44], [259, 39], [268, 38], [277, 43], [282, 52], [281, 64], [276, 73], [270, 76], [267, 70], [268, 62], [263, 55], [256, 52]], strands);
  disc(ctx, 283, 41, 10, 9, UI.outline);
  disc(ctx, 283, 41, 9, 8, (x, y) => { const n = hash(Math.floor(Math.atan2(y, x) * 5 + Math.hypot(x, y) * 0.5), 142); return n > 0.55 ? '#e4deda' : n > 0.25 ? '#a87a62' : '#5e3a30'; });
  for (let i = 0; i < 22; i++) { b(UI.outline, 272 + i, 47 - (i >> 1), 2, 3); }
  for (let i = 0; i < 22; i++) b(i > 17 ? '#fff0c0' : '#e8b04a', 272 + i, 48 - (i >> 1), 2, 1);
  b(s1, 264, 63, 4, 6);
  b(UI.outline, 268, 63, 1, 6);
  b('#ffe082', 265, 70, 2, 2);
  // The arm that matters, up and out toward the light.
  inkShape(ctx, [[263, 94], [252, 90], [236, 86], [226, 70], [216, 74], [226, 97], [246, 107], [260, 108]], (x, y) => {
    const under = y - (x < 236 ? 70 + (x - 216) * 1.05 : 88 + (x - 236) * 0.28);
    return under < 4 ? t4 : under < 9 ? t3 : under < 15 ? t2 : t1;
  });
  inkShape(ctx, [[214, 72], [226, 67], [229, 72], [217, 78]], (x, y) => (y < 72 ? '#fff6e0' : '#d8c8b0'));
  disc(ctx, 218, 65, 7, 6, UI.outline);
  disc(ctx, 218, 65, 6, 5, (x, y) => (x + y < -3 ? s3 : x + y < 3 ? s2 : s1));
}

/** The glass itself, and a finger of Margo's '74 in it. */
function paintToastGlass(ctx) {
  const b = brush(ctx);
  b(UI.outline, 0, 0, 15, 20);
  b('#ffe9a8', 1, 0, 13, 19);
  b('#3a4f7c', 2, 1, 11, 6);
  b('#d6ecff', 1, 1, 1, 17);
  b('#ff9a2e', 2, 7, 11, 11);
  b('#ffb84a', 2, 7, 8, 10);
  b('#ffe39a', 3, 8, 4, 8);
  b('#fff6d0', 2, 7, 11, 1);
  b('#ffffff', 4, 9, 1, 5);
  b('#d6ecff', 8, 4, 4, 5); // one cube, from four degrees down
  b('#ffffff', 8, 4, 3, 1);
  b('#ffffff', 2, 18, 11, 1);
}

/**
 * What No. 4 looks out on, going away downhill to the quay: Aldo's clock, and higher and farther off the
 * Conservatory on its hill. No. 4 itself is behind us, and so is the Bell-Tower. Returns the lit windows
 * that no nearer roof covers.
 */
function paintTownBelow(ctx) {
  const b = brush(ctx);
  const windows = [];
  const roofs = []; // [x, y, w, h] of everything painted, farthest first
  const cover = (x, y, w, h) => roofs.push([x, y, w, h]);
  let seed = 1;
  const house = (x, base, w, h) => {
    cover(x - 2, base - h - 8, w + 4, h + 8);
    for (const at of nightHouse(ctx, x, base, w, h, seed)) windows.push({ at, order: roofs.length });
  };
  const hill = (x) => Math.round(47 * Math.exp(-(((x - 80) / (x < 80 ? 58 : 21)) ** 2)));
  for (let x = 0; x < 128; x++) {
    const n = hill(x);
    b('#1c2850', x, COPING - n, 1, n);
    b('#4a639c', x, COPING - n, 1, 1);
  }
  drawConservatoryDome(ctx, 84, 91, SKYLINE_PALETTES.night, 0.9);
  for (const [k, w0, h0] of [[0.76, 10, 8], [0.5, 11, 10]]) {
    for (let x = k > 0.7 ? 46 : 34; x < 106; seed++) {
      const w = w0 + Math.floor(hash(seed, 153) * 5);
      house(x, COPING - Math.round(hill(x + (w >> 1)) * k), w, h0 + Math.floor(hash(seed, 154) * 3));
      x += w + 1;
    }
  }
  for (const [base, rise, w0] of [[127, 11, 13], [136, 13, 16], [150, 17, 20]]) {
    for (let x = -6 - (seed % 7); x < VIEW_W; seed++) {
      const w = w0 + Math.floor(hash(seed, 153) * 8);
      // The town parts round the harbor, so that the Moon's road runs in to the quay.
      const isQuay = base < 145 && x + w > 104 + (base - 127) * 1.6 && x < 214 - (base - 127);
      if (!isQuay) house(x, base, w, rise + Math.floor(hash(seed, 154) * 6));
      x += w + 1;
    }
    if (base === 127) { cover(22, 84, 32, 48); drawClockDial(ctx, 35, 100, 131, SKYLINE_PALETTES.night, 1); }
  }
  return windows.filter(({ at: [x, y], order }) => !roofs.slice(order).some(([rx, ry, rw, rh]) => x + 1 >= rx && x - 1 < rx + rw && y + 1 >= ry && y - 2 < ry + rh))
    .map(({ at }) => at);
}

function paintToast(ctx) {
  const b = brush(ctx);
  paintNightSky(ctx, FULL_MOON, SEA_LINE);
  // The bay, right back up to its wall.
  for (let y = SEA_LINE; y < COPING; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = ((y - SEA_LINE) / 62) * 3 + Math.sin(y * 1.7 + Math.sin(x / 19) * 2) * 0.35;
      b(pick(['#4a6aa0', '#35528a', '#26406f', '#1a2d58', '#142248'], v + dither(x, y)), x, y);
    }
  }
  b('#8fb4dc', 0, SEA_LINE, VIEW_W, 1);
  // Headlands to north and south, and the breakwater's one patient lamp.
  const land = (x) => 26 * Math.exp(-(((x + 6) / 52) ** 2)) + 33 * Math.exp(-(((x - 392) / 74) ** 2));
  for (let x = 0; x < VIEW_W; x++) {
    const n = Math.round(land(x) + Math.sin(x / 7) * 0.8);
    if (n > 1) { b('#1c2850', x, SEA_LINE - n, 1, n + 2); b('#4a639c', x, SEA_LINE - n, 1, 1); }
  }
  for (let i = 0; i < 15; i++) {
    const x = Math.floor(i < 7 ? hash(i, 151) * 58 : 326 + hash(i, 151) * 56);
    const n = land(x);
    if (n < 7) continue;
    b('#ffd98a', x, Math.round(SEA_LINE - 2 - hash(i, 152) * (n - 5)), 2, 1);
  }
  b('#1c2850', 88, SEA_LINE - 1, 28, 3);
  b('#1c2850', 113, SEA_LINE - 9, 4, 9);
  b('#ffe39a', 114, SEA_LINE - 11, 2, 2);
  // Skiffs, afloat and asleep.
  for (const [x, y, s] of [[194, 87, 0], [190, 108, 1], [300, 94, 1]]) {
    b('#0e1228', x, y, 12 + s * 3, 3);
    b(s ? '#a8524a' : '#5a86a0', x + 1, y, 10 + s * 3, 1);
    b('#0e1228', x + 5, y - 9, 1, 9);
    b('#ffd98a', x + 5, y - 5);
    b('rgba(14,18,40,0.5)', x + 1, y + 3, 11, 1);
  }
  const windows = paintTownBelow(ctx);
  // The west parapet of No. 4, moonlight along its coping.
  const wall = brush(ctx, 0, COPING);
  wall('#0e1228', 0, 0, VIEW_W, 2);
  wall('#d6e8fa', 0, 2, VIEW_W, 2);
  wall('#8fa9cc', 0, 4, VIEW_W, 5);
  wall('#50638f', 0, 9, VIEW_W, 2);
  for (let x = 18; x < VIEW_W; x += 47) { wall('#50638f', x, 3, 1, 7); wall('#eef6ff', x + 1, 3, 1, 5); }
  wall('#0e1228', 0, 11, VIEW_W, 1);
  for (let y = COPING + 12, row = 0; y < 180; y += 12, row++) {
    for (let x = (row & 1) * -22; x < VIEW_W; x += 44) {
      const n = hash(x, row, 155);
      b(n > 0.6 ? '#61749e' : n > 0.25 ? '#566890' : '#4b5b84', x, y, 44, 12);
      b('#7f95b8', x + 1, y, 42, 1);
      b('#333f66', x, y + 11, 44, 1);
      b('#333f66', x + 43, y, 1, 12);
    }
  }
  wall('rgba(14,18,40,0.4)', 0, 12, VIEW_W, 4);
  // Flags underfoot, warm on the right where the kitchen light falls.
  for (let y = 181; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const lamp = 1.2 - Math.hypot((x - 372) / 210, (y - 210) / 60) + (dither(x, y) - 0.5) * 0.26;
      b(lamp > 0.72 ? '#c79a5e' : lamp > 0.45 ? '#94748a' : lamp > 0.2 ? '#6b6a94' : '#4c5a86', x, y);
    }
  }
  b('#1a2348', 0, 180, VIEW_W, 2);
  for (const y of [192, 205]) b('#333f66', 0, y, VIEW_W, 1);
  for (const [y, h, off] of [[182, 10, 12], [193, 12, 44], [206, 10, 22]]) for (let x = off; x < VIEW_W; x += 62) b('#333f66', x, y, 1, h);
  disc(ctx, 272, 209, 34, 5, 'rgba(14,18,40,0.5)');

  // Fig leaves over the corner, as they have been since page one.
  const fig = { ...PALETTES.saved, leaf: ['#152a3a', '#27505a', '#4a7f78', '#9fd0c0'] };
  for (const [x, y, w, h, n] of [[318, -10, 74, 30, 1], [344, 10, 48, 26, 2], [366, 30, 30, 22, 3], [296, -12, 40, 18, 4]]) foliage(ctx, x, y, w, h, fig, n + 80);

  // The bottle, open at last, with its tag; the cat; and, inevitably, Umberto. All of them sit on the coping.
  const foot = COPING + 2;
  const g = brush(ctx, 324, foot - 35);
  paintFarFlask(ctx, 333, foot, 42);
  g(UI.outline, 6, -8, 6, 1); g('#e4ffe8', 6, -7, 6, 1); // no cap on it now
  g(UI.outline, 16, 5, 13, 9); g('#ffe082', 17, 6, 11, 7); g('#b88a3e', 19, 8, 7, 1); g('#b88a3e', 19, 10, 5, 1);
  g(UI.outline, 11, 6, 6, 2);
  g(UI.outline, 24, 30, 8, 6); g('#d2a068', 25, 31, 6, 4); // the cork
  const c = brush(ctx, 0, foot);
  disc(ctx, 44, foot - 6, 17, 7, UI.outline);
  disc(ctx, 44, foot - 6, 16, 6, (x, y) => (y < -2 ? '#f0c89a' : (x + 32) % 7 < 2 ? '#a8623c' : '#d08a50'));
  disc(ctx, 30, foot - 10, 7, 6, UI.outline);
  disc(ctx, 30, foot - 10, 6, 5, (x, y) => (y < -2 ? '#f0c89a' : '#d08a50'));
  for (const x of [25, 32]) { c(UI.outline, x - 1, -18, 5, 4); c('#d08a50', x, -17, 3, 3); }
  c(UI.outline, 26, -9, 3, 1); c(UI.outline, 32, -9, 3, 1); c('#f0a088', 29, -7, 2, 1);
  for (let i = 0; i < 12; i++) c(i % 4 < 2 ? '#a8623c' : '#d08a50', 58 + i, -2 - Math.round(Math.sin(i / 4) * 2), 2, 3);
  // Umberto sits clear to the right of the Cheryl dialog nameplate (x = 72..123), with a crisp moonlit rim.
  const u = brush(ctx, 127, foot - 15);
  u(UI.outline, 1, 0, 7, 8); u(UI.outline, 3, 4, 15, 9); u(UI.outline, 15, 6, 6, 4);
  u('#8a9ab2', 2, 1, 5, 6); u('#6aa88c', 3, 5, 5, 3); u('#a9b8cc', 4, 6, 12, 5); u('#6d7f9a', 9, 7, 9, 2);
  // Bright moonlit rim along the west-facing crown, breast and back so the silhouette pops against the town.
  u('#eef8ff', 2, 1, 4, 1); u('#eef8ff', 2, 2, 1, 4); u('#d6e8fa', 4, 6, 1, 4); u('#d6e8fa', 7, 5, 9, 1);
  u('#e6a84c', -1, 3, 3, 1); u('#fff0c0', 0, 3, 1, 1); u(UI.outline, 3, 2, 1, 1); u('#d96b43', 8, 13, 1, 2); u('#d96b43', 11, 13, 1, 2);

  paintToastingCheryl(ctx);
  // Only the windows that nothing on the parapet stands in front of: cat, pigeon, Cheryl, bottle.
  const standing = [[20, 118, 52, 20], [125, 122, 24, 16], [212, 30, 88, 108], [318, 94, 38, 44]];
  return windows.filter(([x, y]) => y + 2 < COPING && !standing.some(([sx, sy, w, h]) => x + 1 >= sx && x - 1 < sx + w && y + 1 >= sy && y - 2 < sy + h));
}

let toastWindows = [];

function drawToast(ctx, t) {
  ctx.drawImage(plate('toast', VIEW_W, VIEW_H, (c) => { toastWindows = paintToast(c); }), 0, 0);
  drawStars(ctx, t, 60, FULL_MOON, (x) => (x > 300 ? 0 : 48), (x, y) => x > 208 && x < 300 && y > 28);
  const b = brush(ctx);
  // The Moon's road, in from the horizon to the quay.
  const beat = Math.floor(t / 13) % 4;
  ctx.drawImage(plate(`road${beat}`, 150, 45, (c) => {
    const o = brush(c);
    for (let y = 1; y < 45; y += 2) {
      const reach = 9 + y * 0.6;
      for (let i = 0; i < 7; i++) {
        const u = (hash(i, y, 161) * 2 - 1) * reach;
        const near = 1 - Math.abs(u) / reach;
        const phase = (Math.floor(hash(i, y, 162) * 4) + beat) % 4;
        if (phase === 3 || near < 0.12) continue;
        const n = 2 + Math.floor(near * [9, 6, 3][phase]);
        o(near > 0.5 && phase === 0 ? '#ffffff' : near > 0.3 ? '#dcecff' : '#9dbde2', Math.round(75 + u) - (n >> 1), y, n, 1);
      }
    }
  }), FULL_MOON.x - 75, SEA_LINE);
  // Somebody turns in; somebody else gets up for a glass of water.
  toastWindows.forEach(([x, y], i) => {
    if (hash(i, Math.floor(t / 200 + hash(i, 171) * 7), 172) < 0.1) b('#33406e', x - 1, y - 2, 3, 4);
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, STILL, [150, 190, 240], FULL_MOON.x, FULL_MOON.y, 62, 52, 0.4 + Math.sin(t / 50) * 0.05);
  drawGlow(ctx, STILL, LAMPLIGHT, 216, 50, 34, 30, 0.8 + Math.sin(t / 19) * 0.1);
  drawGlow(ctx, STILL, LAMPLIGHT, 372, 206, 130, 50, 0.4);
  ctx.restore();
  ctx.drawImage(plate('toast moon', 44, 44, (c) => paintFullMoon(c, { x: 22, y: 22, r: FULL_MOON.r })), FULL_MOON.x - 22, FULL_MOON.y - 22);
  ctx.drawImage(plate('toast glass', 15, 20, paintToastGlass), 209, 41);
  // Her fingers, round it.
  for (const [x, y] of [[211, 56], [212, 59]]) { b(UI.outline, x - 1, y - 1, 9, 4); b('#ffe4c8', x, y, 7, 2); }
  const k = t % 84;
  if (k > 24 && k < 44) drawSparkle(ctx, 222, 42, k < 29 || k > 38 ? 2 : 6);
}

/** Stars above `floor(x)`, each on its own clock, and never in front of what `behind` hides. */
function drawStars(ctx, tick, count, moon, floor, behind = () => false) {
  const b = brush(ctx);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(hash(i, 181) * VIEW_W);
    const y = Math.floor(hash(i, 182) * 100);
    if (y > floor(x) || Math.hypot(x - moon.x, y - moon.y) < moon.r + 9 || behind(x, y)) continue;
    const phase = (tick / 38 + hash(i, 183) * 8) % 8;
    b(phase < 1 ? '#5a76a6' : i % 5 ? '#d6e8fa' : '#fff0c0', x, y);
    if (phase > 7 && i % 3 === 0) { b('#8fb4dc', x - 1, y, 3, 1); b('#8fb4dc', x, y - 1, 1, 3); b('#ffffff', x, y); }
  }
}

// --- Credits -----------------------------------------------------------------------------
/** [style, text]. Printable ASCII only: the bitmap font has nothing else. */
export const CREDITS = [
  ['title', 'MOONSHINE'],
  ['tag', 'A Coastal Mystery of Tides,'], ['tag', 'Brass, and Quiet Competence'],
  ['moon', ''],
  ['head', 'Starring'], ['star', 'CHERYL'], ['role', 'Quiet Competence'],
  ['rule', ''],
  ['head', 'The Cast of Calavero'],
  ['name', 'Tommaso'], ['role', 'Bread, and Auras'],
  ['name', 'Inspector Corrado Bellini'], ['role', 'Saw Nothing Whatsoever'],
  ['name', 'Signora Vera'], ['role', 'Lemons and Lunar Declination'],
  ['name', 'Aldo Ferretti'], ['role', 'Forty-Two Clocks, All Correct'],
  ['name', 'Nina'], ['role', 'Captain of the Bell-Tower'],
  ['name', 'Dr. Helena Vane'], ['role', 'Who Left the Door Unlocked'],
  ['name', 'Aunt Margo'], ['role', 'Cellar, Correspondence, Foresight'],
  ['rule', ''],
  ['head', 'The 12 Oblivious Citizens'],
  ['line', 'The Sunburnt Tourist'], ['line', 'The Argumentative Olive-Seller'], ['line', 'The Stiff-Necked Postman'],
  ['line', 'The Pigeon-Hatted Widow'], ['line', 'The Gossiping Laundry-Auntie'], ['line', 'The Suspicious Dog-Walker'],
  ['line', 'The Magnetic Barber'], ['line', 'The Overheated Cafe Waiter'], ['line', 'The Sweaty Tile-Polisher'],
  ['line', 'The Damp Fisherman'], ['line', 'The Sleeping Ferryman'], ['line', 'The Nervous Tavern-Keeper'],
  ['rule', ''],
  ['head', 'Special Thanks'],
  ['name', 'The 1866 Meridian'], ['name', 'Tidal Commission'], ['role', 'For Building It Properly'],
  ['name', 'Umberto the Pigeon'], ['role', 'As Himself'],
  ['moon', ''],
  ['end', 'Thank you for playing.'],
];
const CREDIT_STEP = { title: 24, tag: 11, moon: 34, head: 17, star: 20, role: 17, name: 11, line: 12, rule: 24, end: 14 };
const CREDITS_H = CREDITS.reduce((y, [style]) => y + CREDIT_STEP[style], 0);
const CREDITS_W = 232;
const CREDITS_VIEW = { top: 10, h: 168 }; // it ends 10 px above the choices at y = 188
const CREDITS_HOLD = 110; // the title rests before it starts to climb
const BAY_MOON = { x: 342, y: 34, r: 15 };

/** The whole roll, lettered once. */
function paintCredits(ctx) {
  const mid = CREDITS_W >> 1;
  const b = brush(ctx);
  const text = (s, y, color, spacing = 1) => {
    const x = mid - (measureText(s, spacing) >> 1);
    drawText(ctx, s, x + 1, y + 1, UI.outline, spacing);
    drawText(ctx, s, x, y, color, spacing);
  };
  const double = (s, y, color) => {
    const x = mid - measureText(s);
    doubleText(ctx, s, x + 1, y + 2, UI.outline);
    doubleText(ctx, s, x, y, color);
  };
  let y = 0;
  for (const [style, s] of CREDITS) {
    if (style === 'title') { double(s, y + 1, '#fff0c0'); b('#e8b04a', mid - 78, y + 18, 156, 1); }
    else if (style === 'star') double(s, y, '#fff6e0');
    else if (style === 'end') text(s, y, '#fff0c0', 2);
    else if (style === 'tag') text(s, y, '#d6c8ea');
    else if (style === 'head') {
      text(s, y, UI.accent, 2);
      const w = (measureText(s, 2) >> 1) + 8;
      for (const side of [-1, 1]) { b(UI.brass, side < 0 ? mid - w - 18 : mid + w, y + 3, 18, 1); b(UI.brassLight, side < 0 ? mid - w - 2 : mid + w, y + 2, 2, 3); }
    } else if (style === 'role') text(s, y, '#a9a0d0');
    else if (style === 'rule') {
      b(UI.brassDark, mid - 44, y + 8, 88, 1);
      disc(ctx, mid, y + 8, 3, 3, UI.brassLight);
      for (const side of [-1, 1]) b(UI.brassLight, mid + side * 44 - 1, y + 7, 3, 3);
    } else if (style === 'moon') {
      disc(ctx, mid, y + 13, 9, 9, (dx, dy) => (Math.hypot(dx - 3.5, dy + 2.5) < 8 ? null : '#eef6ff'));
      for (const side of [-1, 1]) { b(UI.brass, side < 0 ? mid - 62 : mid + 16, y + 13, 46, 1); b(UI.brassLight, side < 0 ? mid - 20 : mid + 16, y + 12, 3, 3); }
    } else text(s, y, UI.text);
    y += CREDIT_STEP[style];
  }
}

/** The bay by starlight, with an indigo-and-brass page laid over it. */
function paintCreditsBay(ctx) {
  const b = brush(ctx);
  const horizon = 150;
  paintNightSky(ctx, BAY_MOON, horizon);
  paintFullMoon(ctx, BAY_MOON);
  for (let y = horizon; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = ((y - horizon) / 66) * 3.6 + Math.sin(y * 1.6 + Math.sin(x / 17) * 2) * 0.35;
      b(pick(['#3f5f92', '#2c477c', '#203561', '#17264c', '#121c3c'], v + dither(x, y)), x, y);
    }
  }
  b('#8fb4dc', 0, horizon, VIEW_W, 1);
  for (let y = horizon + 2; y < VIEW_H; y += 2) {
    const n = 5 + Math.floor((y - horizon) / 5 + hash(y, 191) * 6);
    b('#d6e8fa', BAY_MOON.x - (n >> 1) + Math.round(Math.sin(y) * 3), y, n, 1);
  }
  // Calavero's own landmark skyline framing both margins of the credits roll.
  drawCalaveroSkyline(ctx, { x: 0, y: horizon - 90, w: VIEW_W, h: 90, tick: 0, palette: 'night' });
  // The page.
  const x0 = (VIEW_W - CREDITS_W) >> 1;
  for (let y = 0; y < VIEW_H; y++) for (let x = x0; x < x0 + CREDITS_W; x++) b(y / VIEW_H < 0.25 + dither(x, y) * 0.5 ? '#241c4c' : '#191338', x, y);
  for (const [d, color] of [[-4, UI.outline], [-3, UI.brassDark], [-2, UI.brassLight], [-1, UI.brass], [0, UI.outline], [4, UI.panelLight]]) {
    b(color, x0 + d, 0, 1, VIEW_H);
    b(color, x0 + CREDITS_W - 1 - d, 0, 1, VIEW_H);
  }
}

function drawCredits(ctx, t, showHint = true) {
  ctx.drawImage(plate('credits bay', VIEW_W, VIEW_H, paintCreditsBay), 0, 0);
  const x0 = (VIEW_W - CREDITS_W) >> 1;
  drawStars(ctx, t, 90, BAY_MOON, (x) => (x < 96 ? 118 : 140), (x) => x > x0 - 7 && x < x0 + CREDITS_W + 6);
  const roll = plate('credits', CREDITS_W, CREDITS_H, paintCredits);
  const { top, h } = CREDITS_VIEW;
  const lap = CREDITS_H + 60;
  const climbed = Math.floor(Math.max(0, t - CREDITS_HOLD) / 2) % lap;
  // Two copies, one lap apart, so that the roll meets its own tail.
  const strip = (from, to, alpha) => {
    ctx.globalAlpha = alpha;
    for (const y of [12 - climbed, 12 - climbed + lap]) {
      const [a, z] = [Math.max(from, y), Math.min(to, y + CREDITS_H)];
      if (z > a) ctx.drawImage(roll, 0, a - y, CREDITS_W, z - a, x0, top + a, CREDITS_W, z - a);
    }
  };
  ctx.save();
  for (let i = 0; i < 4; i++) {
    strip(i * 3, i * 3 + 3, (i + 1) / 5);
    strip(h - i * 3 - 3, h - i * 3, (i + 1) / 5);
  }
  strip(12, h - 12, 1);
  ctx.restore();
  if (showHint) {
    const hint = 'Press Z or tap to continue';
    const w = measureText(hint) + 24;
    drawPanel(ctx, { x: (VIEW_W - w) >> 1, y: 191, w, h: 20 }, Math.floor(t / 30) % 2 ? 'active' : 'indigo');
    drawText(ctx, hint, (VIEW_W - w >> 1) + 12, 197, UI.text);
  }
}

const OVERLAYS = {
  bottle_reveal: drawBottleReveal,
  shaft_view: drawShaftView,
  m1_end_card: drawEndCard,
  phaselock_orbit: drawPhaselock,
  moonshine_payoff: drawPayoff,
  moonlit_toast: drawToast,
  credits_roll: drawCredits,
  // The close-ups held still, above a line about them. See registerStageOverlay for the live ones.
  beacons_eye: drawRestingEye,
  cold_box: (ctx, tick, showHint, state) => drawColdBox(ctx, settledBox(state), state?.tick ?? tick, { plate, paintBottle: paintFarFlask }),
  two_sheets: drawRestingSheets,
};

const stageOverlays = new Map();

/**
 * A stage painter receives (ctx, stage, state, world). Keep simulation state
 * read-only and keep action above the y=131 dialog nameplate if a line is shown.
 */
export function registerStageOverlay(id, drawFn) {
  stageOverlays.set(id, drawFn);
}

const isPointerMode = (state) => state?.ui?.inputMode === 'pointer';

registerStageOverlay('two_sheets', (ctx, stage, state) => drawTwoSheets(ctx, stage, { isPointer: isPointerMode(state) }));
registerStageOverlay('beacons_eye', (ctx, { data }, state) => {
  drawBeaconsEye(ctx, { ...data, tick: state.tick, isPointer: isPointerMode(state) }, uiLayout().beaconsEye, plate);
});

registerStageOverlay('cold_box', (ctx, { data }, state) => {
  drawColdBox(ctx, data, state.tick, { plate, paintBottle: paintFarFlask, isPointer: isPointerMode(state) });
});
registerStageOverlay('live_core', (ctx, { data }, state) => drawLiveCore(ctx, data, state.tick, plate, isPointerMode(state)));

/** The eyepiece as Nina's verdict finds it. */
function drawRestingEye(ctx, tick, showHint, state) {
  const layout = uiLayout().beaconsEye;
  const detent = Number(state?.controls['calavero.belfry_mirror'] ?? 1);
  const locked = Boolean(state?.flags['calavero.beam_b_locked']);
  drawBeaconsEye(ctx, {
    detent, pan: (detent - 1) * layout.spacing, tick: state?.tick ?? tick, locked, resting: true,
  }, layout, plate);
}

/** Draw an interactive stage or an authored cutscene overlay. Unknown names draw nothing. */
export function drawOverlay(ctx, name, tick, options = {}) {
  const { stage, state, world, showHint } = options;
  if (stage) stageOverlays.get(stage.id)?.(ctx, stage, state, world);
  else if (Object.hasOwn(OVERLAYS, name)) OVERLAYS[name](ctx, tick, showHint, state);
}

// --- Frame ------------------------------------------------------------------------------
function drawWorld(ctx, state, world, cam, view) {
  const room = engine.getRoom(world, state.currentRoom, state.cityPhase);
  const P = paletteFor(state.cityPhase, room.tileset);
  const baked = bakeRoom(room, P);
  const sprites = getSpriteAtlas(P);
  const uphill = Object.values(state.npcStates ?? {}).some((n) => n?.anim === 'water_uphill') && (state.screen.wrongness ?? 0) > 0;

  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  copyLayer(ctx, baked.ground, cam, baked.width, baked.height);
  drawLiveCells(ctx, baked, getTileAtlas(P), cam, state);
  if (uphill) drawTremorRings(ctx, room, cam, state.tick);
  const drain = drainOf(state, world);
  if (baked.shore) drawShore(ctx, baked.shore, cam, state.tick, drain);
  const onTerrace = room.id === 'terrace.r00';
  if (P.name === 'saved') drawNightWater(ctx, room, baked, cam, state.tick);
  const calm = P.name !== 'changed';
  if (onTerrace && calm) drawSkiffs(ctx, sprites, cam, state.tick);
  const playing = state.mode === 'play';
  if (playing) drawDestination(ctx, state, cam);
  // Over the flowerbeds but behind everyone: never across a face.
  if (room.id === 'calavero.city' && P.name === 'surface') drawButterflies(ctx, sprites, cam, state.tick, lifeOf(baked).butterflies);
  if (drain) drawEbb(ctx, getTileAtlas(P), P, room, world, cam, drain, state.tick);
  drawHarmonicFloor(ctx, room, state, cam); // recessed grooves & organ sheen in the floor, under everyone
  if (room.id === VAULT) drawRepeater(ctx, sprites, room, state, cam, view);
  drawBeacons(ctx, sprites, room, state, cam);
  if (room.id === 'selenostat.u03') drawReceivers(ctx, state, cam);
  if (coreLocked(state) || flagged(state, 'selenostat.vernier_aligned')) drawCoreRims(ctx, baked, cam);
  const high = drawActors(ctx, sprites, room, state, world, cam, baked.spans, view, drain);
  copyLayer(ctx, baked.overhead, cam, baked.width, baked.height);
  const drawHigh = (list) => { for (const p of list) p.sign ? drawChordSign(ctx, p, cam, state) : drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - cam.y, p.frame); };
  drawHigh(high.filter((p) => !p.above));
  if (onTerrace) {
    const isNight = state.cityPhase === 'saved';
    if (calm) drawButterflies(ctx, sprites, cam, state.tick, isNight ? MOTHS : BUTTERFLIES);
    if (!isNight) drawSmoke(ctx, sprites, cam, state.tick); // the stove has been out for hours
    drawJolt(ctx, state, cam);
    if (state.cityPhase === 'saved' && !state.flags['terrace.epilogue_moonshine_claimed'] && animOf(state, 'terrace.r00.garden_coldbox').anim !== 'hatch_rise') {
      drawColdboxSteam(ctx, room, state.tick, cam);
    }
  }
  // P6 gives no light and no vapor until its sill is out of the water.
  const glowing = drain && drain.line < SEAWALL + TILE ? { ...room, entities: room.entities.filter(({ id }) => id !== P6_ARCH) } : room;
  if (room.id === 'calavero.city') {
    if (calm) drawCitySmoke(ctx, sprites, cam, state.tick, lifeOf(baked).chimneys);
    else drawVents(ctx, glowing, state, cam);
  }
  drawRoomLight(ctx, glowing, state, cam);
  // The bob hangs in the crossing of the beams: brass in front of light, not a white blot in it.
  if (room.id === 'selenostat.u07') drawHigh(high.filter((p) => /^(foucault_pendulum|core_crosshair)/.test(p.name)));
  if (drain) drawArchBeat(ctx, room, drain, cam);
  drawAtmosphere(ctx, P, cam, state.tick);
  drawHarmonicSum(ctx, room, state, cam); // wall-mounted brass vibroscope above actors & corridor
  drawHigh(high.filter((p) => p.above));
  drawHighlight(ctx, room, state, world, cam);
}

const LETTERBOX = 20; // height of each bar

/**
 * The state as a cutaway shows it: another room, and no Cheryl in it. The world is drawn from this,
 * and the interface from the real one.
 */
function cutawayView(state) {
  const { room, x, y } = state.cutaway;
  return { ...state, currentRoom: room, camera: { x, y }, isCherylAway: room !== state.currentRoom };
}

/** The bars let the view run past the room's edge by their own height, so that what stands against a wall is not under one. */
function cutawayCamera(shown, world) {
  const at = engine.cameraFor(shown, world);
  const h = engine.getRoom(world, shown.currentRoom, shown.cityPhase).ground.length * TILE;
  return h <= VIEW_H ? at : { x: at.x, y: clamp(Math.round(shown.camera.y - VIEW_H / 2), -LETTERBOX, h - VIEW_H + LETTERBOX) };
}

function drawLetterbox(ctx) {
  ctx.fillStyle = '#0b0914';
  for (const y of [0, VIEW_H - LETTERBOX]) ctx.fillRect(0, y, VIEW_W, LETTERBOX);
}

/** Draw one frame. `viewState` comes from `createViewState()`. */
export function render(ctx, state, world, viewState = createViewState()) {
  if (state.mode === 'title') {
    drawTitle(ctx, state.tick, titleMenu(state));
    drawMute(ctx, viewState.muted);
    return;
  }
  if (fromTitle(state)) {
    drawTitle(ctx, state.tick, { buttons: [] });
    drawUI(ctx, state, world, viewState);
    return;
  }
  const room = engine.getRoom(world, state.currentRoom, state.cityPhase);
  // E4: District banner tracking in viewState (cosmetic only; never mutates state).
  // A district counts from a tile inside its edge. Market Square's rectangle laps over the retaining
  // wall by that much, and up there Cheryl is still in Bell-Tower Alley.
  const hitDistrict = (room.districts ?? []).find(({ rect: [rx, ry, rw, rh], when }) => (
    holds(when, state, world) && state.cheryl.x >= rx + TILE && state.cheryl.x < rx + rw - TILE && state.cheryl.y >= ry + TILE && state.cheryl.y < ry + rh - TILE
  ));
  viewState.glides ??= {};
  if (viewState.room !== state.currentRoom) {
    viewState.glides = {};
    viewState.pressure = null;
    viewState.room = state.currentRoom;
    viewState.district = hitDistrict ? hitDistrict.id : null;
    viewState.bannerName = hitDistrict ? hitDistrict.name : room.name;
    viewState.bannerTick = state.tick;
  } else if (hitDistrict && hitDistrict.id !== viewState.district) {
    viewState.district = hitDistrict.id;
    viewState.bannerName = hitDistrict.name;
    viewState.bannerTick = state.tick;
  }
  const { fade = 0, shake = 0, wrongness = 0, overlay = null, overlayTick = 0 } = state.screen;
  const [dx, dy] = shakeOffset(shake, state.tick);
  const shown = state.cutaway ? cutawayView(state) : state;
  const at = state.cutaway ? cutawayCamera(shown, world) : engine.cameraFor(state, world);
  const cam = { x: Math.round(at.x) + dx, y: Math.round(at.y) + dy };

  if (wrongness > 0) {
    scratch ??= createSurface(VIEW_W, VIEW_H);
    drawWorld(scratch.ctx, shown, world, cam, viewState);
    drawWrongness(ctx, scratch.canvas, wrongness, state.tick);
  } else drawWorld(ctx, shown, world, cam, viewState);
  if (state.cutaway) drawLetterbox(ctx);

  const stage = state.script?.stage;
  if (overlay || stage) {
    ctx.save();
    // Stage painters and stage clicks share unshifted screen coordinates.
    if (!stage) ctx.translate(dx, dy);
    drawOverlay(ctx, overlay, overlayTick, { showHint: !state.script?.choice, stage, state, world });
    ctx.restore();
  }
  if (fade > 0) dim(ctx, clamp(fade, 0, 1));
  drawUI(ctx, state, world, { ...viewState, roomName: viewState.bannerName ?? room.name });
}
