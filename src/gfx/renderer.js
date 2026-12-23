// Draws one frame from the game state. Reads state, never writes it.
//
// All work per frame depends on the 384x216 view, not on the size of the room:
// still layers are one cropped copy each, and animated cells and props are culled.
import { createSurface, VIEW_W, VIEW_H } from './surface.js';
import { PALETTES, RAMPS, UI, VAPOUR, paletteFor } from './palette.js';
import { STREET_GRATES, TILE, bakeRoom, brush, disc, dither, drawWaterCell, getTileAtlas, hash } from './tiles.js';
import { SPRITES, actorFrame, cherylFrame, drawSprite, getSpriteAtlas } from './sprites.js';
import { drawText, measureText } from './font.js';
import { drawTitle } from './title.js';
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
  return { muted: false, room: null, district: null, bannerName: null, bannerTick: 0 };
}

// --- Props -----------------------------------------------------------------------
// Each slug maps the state to what is drawn. `high` props hang above Cheryl's head.
const WIRE = { x0: 300, x1: 392, y: 64 };
const KEY_REST = 52;
const KEY_HOME = 82;
const KEY_SLIDE_TICKS = 24;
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

const mirrorA = (state) => state.controls?.['selenostat.mirror_a'] ?? 'off';
const cityChanged = (state) => Boolean(state.cityPhase) && state.cityPhase !== 'normal';
/** Shaft A's daylight is on the relay: the awning is back and the mirror is turned to it. */
const relayBeam = (state) => !cityChanged(state) && Boolean(state.flags['calavero.awning_retracted']) && mirrorA(state) === 'aux';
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

/** Skiffs rock on the water. Aground, each has its own paint and its own way of lying. */
const aground = (paint) => () => [{ name: `skiff_aground_${paint}` }];

const PROPS = {
  porch_table_note: ({ flag }) => [{ name: flag('margo_note_read') ? 'porch_table_read' : 'porch_table', shadow: 'large' }],
  rubber_stopper: ({ flag }) => [{ name: flag('got_stopper') ? 'cider_jug_open' : 'cider_jug' }],
  fig_planter: () => [{ name: 'fig_planter', shadow: 'large' }],
  pruning_shears: () => [{ name: 'shears_on_lip', lift: 1 }],
  watering_can: () => [{ name: 'watering_can', shadow: 'small' }],
  neighbor: ({ state, tick }) => {
    // Nosy: she watches Cheryl wherever she goes, and waves every few seconds.
    const beat = tick % 280;
    if (state.mode === 'play' && beat < 64) return [{ name: 'neighbor_wall', frame: 3 + (Math.floor(beat / 8) % 2) }];
    const away = state.cheryl.x - NEIGHBOR_X;
    return [{ name: 'neighbor_wall', frame: Math.abs(away) < 40 ? 0 : away < 0 ? 1 : 2 }];
  },
  parapet_gull: ({ tick }) => [{ name: 'parapet_gull', frame: GULL_BEATS[Math.floor(tick / 9) % GULL_BEATS.length] }],
  trellis_vine: ({ flag, entity, tick }) => [
    { name: 'laundry_wire', x: entity.x + 4, y: entity.y - 10, frame: Math.floor(tick / 18), high: true },
    { name: flag('pulley_freed') ? 'vine_cut' : 'vine_snag', high: true },
  ],
  laundry_pulley: ({ flag, anim, tick, entity }) => {
    const list = [{ name: 'pulley_post', shadow: 'small' }];
    const wireX = entity.x - (WIRE.x1 - WIRE.x0);
    const wireY = entity.y - 24;
    if (flag('got_key')) list.push({ name: 'empty_hook', x: wireX + KEY_HOME, y: wireY + 1, high: true });
    else {
      const t = anim.anim === 'key_slide' ? Math.min(1, anim.age / KEY_SLIDE_TICKS) : 0;
      const x = wireX + Math.round(KEY_REST + (KEY_HOME - KEY_REST) * t * t);
      const beat = Math.floor(tick / 7) % 14;
      list.push({ name: 'hanging_key', x, y: wireY + 2, frame: beat < 4 ? beat : 0, high: true });
    }
    return list;
  },
  terrace_tap: ({ tick }) => {
    const t = tick % 84;
    return [{ name: 'terrace_tap', frame: t < 52 ? 0 : t < 66 ? 1 : t < 74 ? 2 : 3, shadow: 'large' }];
  },
  catch_basin: ({ flag, anim, tick }) => {
    const { age } = anim;
    let name = flag('basin_filled') ? 'basin_filled' : flag('basin_plugged') ? 'basin_plugged' : 'basin_open';
    if (anim.anim === 'water_spill' && age < 100) name = 'basin_spill';
    if (anim.anim === 'float_drop' && age < 14) name = 'basin_filling';
    if (anim.anim === 'water_uphill') name = 'basin_uphill';
    return [{ name, frame: Math.floor(tick / 12), shadow: 'large' }];
  },
  basin_drain: () => [],
  garden_coldbox: ({ flag, anim, tick }) => {
    let name = 'coldbox_locked';
    if (flag('coldbox_padlock_open')) name = 'coldbox_latched';
    if (flag('coldbox_unlatched')) name = anim.anim === 'latch_release' && anim.age < 14 ? 'coldbox_latched' : 'coldbox_unlatched';
    if (anim.anim === 'lid_lift') name = 'coldbox_open';
    if (flag('coldbox_shutter_closed') || flag('act0_complete')) name = 'coldbox_shutter';
    return [{ name, frame: Math.floor(tick / 10), shadow: 'large' }];
  },
  coldbox_padlock: () => [],
  terrace_gate: ({ flag }) => [{ name: flag('terrace_gate_open') || flag('act0_complete') ? 'gate_open' : 'gate_chained' }],

  // E8: All new city and Selenostat hooks keyed by FULL entity ID so slugs never clash with R00.
  'calavero.city.widow_branch': ({ hasFlag }) => [{ name: hasFlag('calavero.widow_branch_cut') ? 'widow_branch_cut' : 'widow_branch', high: true }],
  'calavero.city.basket_pulley': ({ anim }) => {
    let frame = 0;
    if (anim.anim === 'basket_down') frame = Math.min(4, Math.floor((anim.age / 40) * 4.99));
    else if (anim.anim === 'basket_up') frame = Math.max(0, 4 - Math.floor((anim.age / 40) * 4.99));
    else if (anim.anim) frame = 2;
    return [{ name: 'basket_pulley', frame, high: true }];
  },
  'calavero.city.laundry_line_west': ({ tick }) => [{ name: 'laundry_line_208', frame: sway(tick), high: true, base: LINE_BASE }],
  'calavero.city.laundry_line_east': ({ tick }) => [{ name: 'laundry_line_192', frame: sway(tick + 20), high: true, base: LINE_BASE }],
  'calavero.city.laundry_line_stair': ({ tick }) => [{ name: 'laundry_line_64', frame: sway(tick + 45), high: true, base: LINE_BASE }],
  // Strung between poles that stand in the square, so it sorts by their feet.
  'calavero.city.market_bunting': ({ tick }) => [{ name: 'market_bunting', frame: Math.floor(tick / 11), high: false, base: 36 }],
  'calavero.city.conservatory_dome': ({ hasFlag, anim }) => {
    let frame = hasFlag('calavero.p5_conservatory_open') ? 3 : 0;
    if (anim.anim === 'dome_open') frame = Math.min(3, Math.floor((anim.age / 60) * 3.99));
    return [{ name: 'conservatory_dome', frame }];
  },
  'calavero.city.bell_tower': () => [{ name: 'bell_tower', lift: -1 }],
  'calavero.city.rain_culvert': ({ tick }) => {
    const beat = tick % 840;
    const frame = beat < 150 ? (Math.floor(beat / 14) % 2) + 1 : 0;
    return [{ name: 'rain_culvert', frame }];
  },
  'calavero.city.flour_shelf': ({ tick }) => [{ name: 'flour_shelf', frame: Math.floor(tick / 18) % 2, shadow: 'large' }],
  'calavero.city.whispering_cistern': ({ tick }) => {
    const beat = tick % 840;
    const frame = beat < 96 ? 3 : Math.floor(tick / 12) % 3;
    return [{ name: 'whispering_cistern', frame }];
  },
  'calavero.city.market_puddle': ({ tick }) => {
    const beat = tick % 840;
    const frame = beat < 140 ? (Math.floor(beat / 12) % 3) + 1 : 0;
    return [{ name: 'market_puddle', frame, floor: true }];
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
  'calavero.city.harbor_capstan': ({ hasFlag, anim }) => [
    { name: 'harbor_capstan', frame: capstanFrame(anim, hasFlag('calavero.harbor_capstan_pulled')) },
  ],
  'calavero.ferryman': ({ entity, state, hasFlag }) => actorProps(
    hasFlag('calavero.ferryman_awake') || cityChanged(state) ? 'npc_ferryman_awake' : 'npc_ferryman', entity, state),
  'calavero.city.archive_cabinet': ({ hasFlag }) => [
    { name: hasFlag('calavero.archive_cabinet_open') ? 'archive_cabinet_open' : 'archive_cabinet' },
  ],

  // The changed town
  'calavero.city.footbridge_barricade': () => [{ name: 'footbridge_barricade' }],
  'calavero.city.mosaic_plinth': ({ tick }) => [{ name: 'mosaic_plinth', frame: Math.floor(tick / 18) % 4 }],
  'calavero.city.tower_shutter': ({ tick }) => [{ name: 'tower_shutter', frame: Math.floor(tick / 22) % 4 }],
  'calavero.city.sluice_arch': ({ tick }) => [{ name: 'sluice_arch', frame: Math.floor(tick / 11) % 4 }],
  'calavero.city.skiff_bella_fortuna': aground('bella'),
  'calavero.city.skiff_pier_aground': aground('teal'),
  'calavero.city.skiff_east_aground': aground('ochre'),
  'calavero.city.tackle_box': () => [{ name: 'tackle_box' }],
  'calavero.city.wax_kiosk': ({ tick }) => {
    const beat = tick % 840;
    const frame = beat < 120 ? Math.min(3, Math.floor(beat / 30)) : 0;
    return [{ name: 'wax_kiosk', frame, shadow: 'small' }];
  },
  'calavero.city.humming_flagstone': ({ entity, hasFlag, tick }) => {
    if (entity.sprite === 'humming_flagstone_matted' || hasFlag('calavero.felt_mat_placed')) {
      return [{ name: 'humming_flagstone_matted', floor: true }];
    }
    const beat = tick % 840;
    return [{ name: 'humming_flagstone', frame: beat < 160 ? Math.floor(tick / 4) % 2 : 0, floor: true }];
  },
  'calavero.city.clock_wall': ({ entity, tick }) => {
    const beat = tick % 840;
    const frame = beat < 90 ? (Math.floor(tick / 4) % 2 ? 1 : 3) : Math.floor(tick / 20) % 4;
    // The case hangs on the wall west of the arch, with its edge clear of the way through.
    return [{ name: 'clock_wall', x: entity.x - 18, frame, base: -7 }];
  },
  'calavero.city.barber_mirror': ({ hasFlag, tick }) => [
    { name: hasFlag('calavero.coil_taken') ? 'barber_mirror_calm' : 'barber_mirror', frame: Math.floor(tick / 10) % 2, shadow: 'large' },
  ],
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
  'calavero.city.bar_stools': ({ tick }) => {
    const beat = tick % 840;
    return [{ name: 'bar_stools', frame: beat < 140 ? 1 : 0, shadow: 'small' }];
  },
  'selenostat.u01.hatch_zero': ({ tick }) => [{ name: 'hatch_zero', frame: Math.floor(tick / 16) % 4, shadow: 'large' }],
  'selenostat.u01.status_board': ({ tick }) => [{ name: 'status_board', frame: Math.floor(tick / 24) % 2 }],
  'selenostat.u01.telemetry_card': ({ tick }) => [{ name: 'telemetry_card', frame: Math.floor(tick / 12) % 4, lift: 4 }],
  'selenostat.u01.gear_tooth': ({ tick }) => [{ name: 'gear_tooth', frame: Math.floor(tick / 16) % 2, lift: 4 }],
  'selenostat.u02.bulkhead_lever': ({ hasFlag, tick }) => [
    { name: hasFlag('calavero.u02_bulkhead_open') ? 'bulkhead_lever_open' : 'bulkhead_lever', frame: Math.floor(tick / 20) % 2 },
  ],
  'selenostat.u02.baffle_low': ({ tick }) => [{ name: 'baffle_low', frame: Math.floor(tick / 9) % 4, shadow: 'large' }],
  'selenostat.u02.baffle_mid': ({ tick }) => [{ name: 'baffle_mid', frame: Math.floor((tick + 3) / 7) % 4, shadow: 'large' }],
  'selenostat.u02.baffle_high': ({ tick }) => [{ name: 'baffle_high', frame: Math.floor((tick + 5) / 6) % 4, shadow: 'large' }],

  // U03 Optical Prism Vault
  'selenostat.u03.mirror_a': ({ state }) => {
    const stop = mirrorA(state);
    const name = stop === 'off' ? 'gimbal_mirror_a' : `gimbal_mirror_a_${stop}${relayBeam(state) ? '_lit' : ''}`;
    return [{ name, shadow: 'large' }];
  },
  'selenostat.u03.mirror_b': ({ state }) => [{ name: cityChanged(state) ? 'gimbal_mirror_b_moonlit' : 'gimbal_mirror_b', shadow: 'large' }],
  'selenostat.u03.mirror_c': ({ state }) => [{ name: cityChanged(state) ? 'gimbal_mirror_c_moonlit' : 'gimbal_mirror_c', shadow: 'large' }],
  'selenostat.u03.aux_power_relay': ({ state, hasFlag, tick }) => (
    hasFlag('selenostat.act2_aux_power_on') || relayBeam(state)
      ? [{ name: 'aux_power_relay_live', frame: Math.floor(tick / 14) % 2, shadow: 'large' }]
      : [{ name: 'aux_power_relay', shadow: 'large' }]),
  'selenostat.u03.shaft_a_plaque': ({ hasFlag }) => [{ name: hasFlag('calavero.awning_retracted') ? 'shaft_plaque_clear' : 'shaft_plaque', shadow: 'small' }],
  'selenostat.u03.phase_comparator': ({ state, tick }) => (
    cityChanged(state) ? [{ name: 'phase_comparator_amber', frame: Math.floor(tick / 22) % 3 }] : [{ name: 'phase_comparator' }]),
  'selenostat.u03.p4_ceiling_hatch': ({ state, tick }) => (
    cityChanged(state) ? [{ name: 'p4_ceiling_hatch_open', frame: Math.floor(tick / 26) % 2 }] : [{ name: 'p4_ceiling_hatch' }]),
  'selenostat.u03.iris_door': ({ state, tick }) => (
    cityChanged(state) ? [{ name: 'iris_door_locked', frame: Math.floor(tick / 32) % 2 }] : [{ name: 'iris_door' }]),

  // U04 Counterweight Shaft & Control Gallery
  'selenostat.u04.counterweight_west': counterweight,
  'selenostat.u04.counterweight_east': counterweight,
  'selenostat.u04.shaft_plaque': () => [{ name: 'weights_plaque' }],
  'selenostat.u04.trim_pan': ({ hasFlag }) => [{ name: hasFlag('selenostat.trim_weight_placed') ? 'trim_pan_level' : 'trim_pan', shadow: 'large' }],
  'selenostat.u04.clutch_gauge': ({ hasFlag, tick }) => (
    hasFlag('calavero.harbor_capstan_pulled')
      ? [{ name: 'clutch_gauge_free', shadow: 'small' }]
      : [{ name: 'clutch_gauge', frame: Math.floor(tick / 9) % 2, shadow: 'small' }]),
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
// Art laid flat in the street, by sprite: always underfoot.
const FLOOR_SPRITES = new Set(['mosaic_floor_medallion', 'quartz_medallion']);
// Art fixed to the face of a wall. It sorts from the back of that wall, because
// anyone who can overlap it is standing in front, or up on the terrace above.
const ON_WALLS = new Set(['archive_door', 'archive_cabinet', 'drain_arch', 'sluice_arch', 'rain_culvert', 'tower_plaque']);
const SCENERY = new Set(['sea_parapet', 'cottage_door', 'copper_pipe']);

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
  const make = PROPS[entity.id] ?? (zone === 'terrace' ? PROPS[slug] : null);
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

function drawLiveCells(ctx, baked, tiles, cam, state, uphill) {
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
      if (v < 16) drawWaterCell(ctx, tiles, LIVE_KINDS[v] ?? 'water', c, r, x, y, state.tick);
      else if (uphill) drawCreep(ctx, v - 16, x, y, state.tick);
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

/** Water that has escaped the basin and is climbing along the pipe. */
function drawCreep(ctx, mask, x, y, tick) {
  const [, mid, lit, foam] = RAMPS.sea;
  const b = brush(ctx, x, y);
  const across = mask & 10;
  const shift = Math.floor(tick / 2) % 8;
  for (let i = 0; i < 16; i++) {
    const wave = (i + 16 - shift) % 8;
    const h = wave < 4 ? 3 : 2;
    if (across) {
      b(mid, i, 5 - h, 1, h);
      b(wave === 1 ? foam : lit, i, 5 - h, 1, 1);
    } else {
      b(mid, 11, i, h, 1);
      b(wave === 1 ? foam : lit, 10 + h, i, 1, 1);
    }
  }
}

const BOB_TICKS = 8; // half a footstep

/** Climbing lifts a walker a pixel with each tread. The shadow stays on the stone. */
function stairBob(state, world, { x, y, moving, moveTicks = 0 }) {
  return moving && Math.floor(moveTicks / BOB_TICKS) % 2 === 1 && engine.isOnStairs(state, world, x, y) ? 1 : 0;
}

function drawActors(ctx, sprites, room, state, world, cam, spans) {
  const low = [];
  const high = [];
  const floor = [];
  for (const entity of engine.getVisibleEntities(room, state, world)) {
    if (entity.x == null) continue;
    const bob = stairBob(state, world, entity);
    for (const p of propsFor(entity, state).map((prop) => ({ ...prop, bob }))) (p.floor ? floor : p.high && !p.sorted ? high : low).push(p);
  }
  const { cheryl } = state;
  const cx = Math.round(cheryl.x);
  const cy = Math.round(cheryl.y);
  const cherylAnim = state.mode === 'script'
    ? (/^reach/.test(cheryl.anim ?? '') ? 'reach' : cheryl.anim ?? null)
    : null;
  // Props are wider than the tile they block, so level with one she stands in front.
  low.push({
    name: `cheryl_${cheryl.facing}`, x: cx, y: cy, sort: cheryl.y + 0.5, id: 'cheryl', shadow: 'feet', bob: stairBob(state, world, cheryl),
    frame: cherylFrame(cheryl.moving ? cheryl.moveTicks ?? state.tick : state.tick, cheryl.moving, cherylAnim),
  });
  // Arches and pergolas cover whoever is under them, and nobody who has come out in front.
  for (const span of spans) low.push({ span, sort: span.base, id: '' });
  low.sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const visible = (p) => {
    if (p.span) return onScreen(p.span.x - cam.x, p.span.y - cam.y, p.span.w, p.span.h);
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
    else drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - (p.bob ?? 0) - cam.y, p.frame);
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

// Mirror and lens centres in U03: [x, y, half-width of its light well].
const WELL_A = [272, 106, 13];
const WELL_B = [408, 202, 9];
const WELL_C = [136, 202, 9];
const RELAY = [184, 104];

/** Light in the Prism Vault: daylight down Shaft A before the Change, moonlight in all three after. */
function drawVaultLight(ctx, state, cam) {
  const { tick } = state;
  const breathe = Math.sin(tick / 40) * 0.06;
  const well = ([x, y, half], tint, h, alpha) => {
    drawShaftLight(ctx, cam, tint, x, y, h, half, alpha + breathe);
    drawGlow(ctx, cam, tint, x, y + 20, half * 3, half + 4, alpha * 0.7);
  };
  if (cityChanged(state)) {
    for (const [at, h] of [[WELL_A, 106], [WELL_B, 118], [WELL_C, 118]]) well(at, MOON, h, 0.62);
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
  if (relayBeam(state)) {
    // The reflected ray leaves the mirror gold and reaches the cells optical cyan.
    const x0 = RELAY[0] + 9;
    const w = WELL_A[0] - 10 - x0;
    const across = (y) => 1 - Math.abs(y + 0.5 - 6) / 6;
    const cool = lightPlate('ray cool', w, 12, MOON, (x, y) => across(y) * 1.5 * (1 - x / w));
    const warm = lightPlate('ray warm', w, 12, SUN, (x, y) => across(y) * 1.6 * (0.25 + (x / w) * 0.75));
    drawLight(ctx, cam, cool, x0, 99, 0.95);
    drawLight(ctx, cam, warm, x0, 99, 0.9 + breathe);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(x0 - cam.x, 104 - cam.y, w, 2);
    drawGlow(ctx, cam, SUN, WELL_A[0], WELL_A[1], 24, 20, 0.7);
  }
  if (relayBeam(state) || state.flags['selenostat.act2_aux_power_on']) {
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
  if (state.cityPhase !== 'changed') {
    if (!cityChanged(state) && state.flags['calavero.awning_retracted']) drawGlow(ctx, cam, SUN, 1256, 632, 46, 42, 0.5 + pulse);
    return;
  }
  for (const { id, x, y } of room.entities ?? []) {
    if (id === 'calavero.city.mosaic_plinth') {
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

const LIT_ROOMS = new Set(['selenostat.u03', 'selenostat.u04', 'calavero.city']);

function drawRoomLight(ctx, room, state, cam) {
  if (!LIT_ROOMS.has(room.id)) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (room.id === 'selenostat.u03') drawVaultLight(ctx, state, cam);
  else if (room.id === 'selenostat.u04') drawGalleryLight(ctx, room, state, cam);
  else drawCityLight(ctx, room, state, cam);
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

const BOTTLE = { w: 208, h: 172 };

function paintBottleScene(ctx) {
  const { w, h } = BOTTLE;
  const [s0, s1, s2, s3] = RAMPS.limestone;
  const cx = w >> 1;
  // Inside the cold-box: damp stone, lit by daylight falling past the lid.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const beam = 1 - Math.abs(x - cx - (y - 40) * 0.22) / 92;
      const v = beam * 1.15 - y / 420 + (dither(x, y) - 0.5) * 0.18;
      ctx.fillStyle = v > 0.86 ? '#2f7a5e' : v > 0.62 ? '#1f5c4c' : v > 0.34 ? '#17433f' : '#102c30';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const b = brush(ctx);
  for (let r = 0; r < 7; r++) {
    for (let x = (r & 1) * -18; x < w; x += 38) {
      b('#0c2328', x, r * 22, 38, 1);
      b('#0c2328', x, r * 22, 1, 22);
      b('rgba(155,217,210,0.16)', x + 2, r * 22 + 2, 32, 1);
    }
  }
  // Stone shelf with a brass rail: the carrier of something rather larger.
  b(UI.outline, 0, h - 28, w, 28);
  b(s2, 0, h - 26, w, 8);
  b(s3, 0, h - 26, w, 2);
  b(s1, 0, h - 18, w, 18);
  b(s0, 0, h - 18, w, 2);
  for (let x = 14; x < w; x += 44) b(s0, x, h - 16, 1, 16);
  b(UI.outline, 0, h - 9, w, 5);
  b(RAMPS.brass[2], 0, h - 8, w, 3);
  b(RAMPS.brass[3], 0, h - 8, w, 1);
  disc(ctx, cx + 6, h - 22, 48, 5, 'rgba(20,40,36,0.55)');
  disc(ctx, cx - 2, h - 23, 34, 3, 'rgba(111,214,138,0.5)');

  // The bottle: (row, half-width) profile, shaded as glass.
  const foot = h - 23;
  const half = (y) => {
    if (y < 6) return 10; // wax cap
    if (y < 10) return 11;
    if (y < 36) return 9;
    if (y < 62) return 9 + Math.round(25 * Math.sin(((y - 36) / 26) * (Math.PI / 2)) ** 1.6);
    if (y > 122) return 34 - Math.round(((y - 122) / 5) ** 2 * 3);
    return 34;
  };
  const top = foot - 128;
  for (let y = 0; y < 128; y++) {
    const r = half(y);
    b(UI.outline, cx - r - 1, top + y, r * 2 + 2);
  }
  b(UI.outline, cx - 10, top - 1, 20);
  for (let y = 0; y < 127; y++) {
    const r = half(y);
    for (let x = -r; x < r; x++) {
      const t = (x + 0.5) / r;
      const d = (dither(x + 64, y) - 0.5) * 0.16;
      let color;
      if (y < 10) color = t < -0.45 ? '#e6a84c' : t < 0.35 + d ? '#d96b43' : t < 0.75 ? '#a84228' : '#7e2f1e';
      else {
        const v = Math.abs(t + 0.1) + d + (y > 104 ? 0.1 : 0);
        color = v > 0.92 ? '#0f3a2c' : v > 0.72 ? '#1a5c3c' : v > 0.42 ? '#2f8f57' : v > 0.2 ? '#43ad68' : '#6fd68a';
        // Cordial, a finger below the shoulder.
        if (y < 44 && y > 10) color = v > 0.7 ? '#1a5c3c' : v > 0.35 ? '#2f8f57' : '#58bd78';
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
  for (let y = 46; y < 58; y++) b('#c8ffd0', cx - half(y) + 4, top + y, 3);
  for (let y = 64; y < 118; y++) b('#58bd78', cx + 31, top + y, 1);

  // Label, hand-lettered and slightly proud of itself.
  const lx = cx - 33;
  const ly = top + 67;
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
  // Condensation.
  for (let i = 0; i < 34; i++) {
    const x = cx - 30 + Math.floor(hash(i, 21) * 60);
    const y = top + 52 + Math.floor(hash(i, 22) * 70);
    if (x > lx - 2 && x < lx + 67 && y > ly - 3 && y < ly + 44) continue;
    b('#c8ffd0', x, y);
    b('#1a5c3c', x, y + 1);
  }
}

function drawSparkle(ctx, x, y, size, color = '#ffffff') {
  const b = brush(ctx, x, y);
  b('#c8ffd0', -size, 0, size * 2 + 1, 1);
  b('#c8ffd0', 0, -size, 1, size * 2 + 1);
  b(color, -(size >> 1), 0, (size >> 1) * 2 + 1, 1);
  b(color, 0, -(size >> 1), 1, (size >> 1) * 2 + 1);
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
  const beats = [[-27, 60, 0], [-6, 20, 22], [24, 50, 40], [8, 4, 58]];
  for (const [dx, dy, at] of beats) {
    const k = (t - 14 - at + 960) % 80;
    if (t >= 14 + at && k < 18) drawSparkle(ctx, (VIEW_W >> 1) + dx, y + h - 151 + dy, k < 5 || k > 12 ? 2 : 5);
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

  // Margo's bottle, leaving.
  if (t < 64) {
    const k = 1 - t / 64;
    const bw = Math.max(1, Math.round(26 * k * k + 1));
    const bh = Math.max(2, Math.round(68 * k * k + 2));
    const wob = Math.round(Math.sin(t / 5) * 5 * k);
    ctx.drawImage(plate('bottle-small', 26, 68, paintSmallBottle), cx - (bw >> 1) + wob, cy - (bh >> 1), bw, bh);
  }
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
  if (t < 6) {
    ctx.fillStyle = `rgba(196,251,255,${((6 - t) / 8).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function paintSmallBottle(ctx) {
  const b = brush(ctx);
  b(UI.outline, 7, 0, 12, 24);
  b(UI.outline, 1, 22, 24, 46);
  b(UI.outline, 4, 18, 18, 6);
  b('#d96b43', 8, 1, 10, 6);
  b('#2f8f57', 9, 7, 8, 14);
  b('#2f8f57', 5, 19, 16, 5);
  b('#2f8f57', 2, 23, 22, 44);
  b('#1a5c3c', 19, 23, 5, 44);
  b('#6fd68a', 3, 24, 3, 40);
  b('#c8ffd0', 10, 8, 2, 11);
  b('#fdf4dc', 2, 33, 22, 20);
  b('#dfc394', 20, 33, 4, 20);
  b('#a84228', 5, 38, 14, 2);
  b('#43302f', 8, 43, 8, 5);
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

const OVERLAYS = {
  bottle_reveal: drawBottleReveal,
  shaft_view: drawShaftView,
  m1_end_card: drawEndCard,
};

/** Draw an authored overlay by name. Unknown names draw nothing. */
export function drawOverlay(ctx, name, tick) {
  if (Object.hasOwn(OVERLAYS, name)) OVERLAYS[name](ctx, tick);
}

// --- Frame ------------------------------------------------------------------------------
function drawWorld(ctx, state, world, cam) {
  const room = engine.getRoom(world, state.currentRoom, state.cityPhase);
  const P = paletteFor(state.cityPhase, room.tileset);
  const baked = bakeRoom(room, P);
  const sprites = getSpriteAtlas(P);
  const uphill = Object.values(state.npcStates ?? {}).some((n) => n?.anim === 'water_uphill') && (state.screen.wrongness ?? 0) > 0;

  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  copyLayer(ctx, baked.ground, cam, baked.width, baked.height);
  drawLiveCells(ctx, baked, getTileAtlas(P), cam, state, uphill);
  const onTerrace = room.id === 'terrace.r00';
  const calm = P.name !== 'changed';
  if (onTerrace && calm) drawSkiffs(ctx, sprites, cam, state.tick);
  const playing = state.mode === 'play';
  if (playing) drawDestination(ctx, state, cam);
  // Over the flowerbeds but behind everyone: never across a face.
  if (room.id === 'calavero.city' && P.name === 'surface') drawButterflies(ctx, sprites, cam, state.tick, lifeOf(baked).butterflies);
  const high = drawActors(ctx, sprites, room, state, world, cam, baked.spans);
  copyLayer(ctx, baked.overhead, cam, baked.width, baked.height);
  for (const p of high) drawSprite(ctx, sprites, p.name, p.x - cam.x, p.y - cam.y, p.frame);
  if (onTerrace) {
    if (calm) drawButterflies(ctx, sprites, cam, state.tick);
    drawSmoke(ctx, sprites, cam, state.tick);
  }
  if (room.id === 'calavero.city') {
    if (calm) drawCitySmoke(ctx, sprites, cam, state.tick, lifeOf(baked).chimneys);
    else drawVents(ctx, room, state, cam);
  }
  drawRoomLight(ctx, room, state, cam);
  drawAtmosphere(ctx, P, cam, state.tick);
  drawHighlight(ctx, room, state, world, cam);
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
  const hitDistrict = (room.districts ?? []).find(({ rect: [rx, ry, rw, rh] }) => (
    state.cheryl.x >= rx && state.cheryl.x < rx + rw && state.cheryl.y >= ry && state.cheryl.y < ry + rh
  ));
  if (viewState.room !== state.currentRoom) {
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
  const at = engine.cameraFor(state, world);
  const cam = { x: Math.round(at.x) + dx, y: Math.round(at.y) + dy };

  if (wrongness > 0) {
    scratch ??= createSurface(VIEW_W, VIEW_H);
    drawWorld(scratch.ctx, state, world, cam);
    drawWrongness(ctx, scratch.canvas, wrongness, state.tick);
  } else drawWorld(ctx, state, world, cam);

  if (overlay) {
    ctx.save();
    ctx.translate(dx, dy);
    drawOverlay(ctx, overlay, overlayTick);
    ctx.restore();
  }
  if (fade > 0) dim(ctx, clamp(fade, 0, 1));
  drawUI(ctx, state, world, { ...viewState, roomName: viewState.bannerName ?? room.name });
}
