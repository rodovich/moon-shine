// Render the Act 3 art to out/m4-*.png: the four finale overlays, the saved town, U05 to U07,
// the belfry and the new icons.
//   node tools/render-m4-art.js [name ...]
import { pathToFileURL } from 'node:url';
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { CONTENT } from '../src/data/index.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { PALETTES } from '../src/gfx/palette.js';
import { SPRITES, drawSprite, getSpriteAtlas } from '../src/gfx/sprites.js';
import { configureRenderer, createViewState, drawOverlay, render } from '../src/gfx/renderer.js';
import { CITY_LEGEND } from '../src/data/zones/calavero/map.js';
import { SELENOSTAT_LEGEND } from '../src/data/zones/selenostat/tileset.js';

const LEGEND = { ...SELENOSTAT_LEGEND, k: 'kelp_silt', c: 'cavern_wall', a: 'arch_stone', p: 'core_compass' };
const at = (c, r) => ({ x: c * 16 + 8, y: r * 16 + 8 });

/** Placements from docs/ACT-3.md section 2, for as long as a room's own file has not landed. */
export const STAND_INS = [
  {
    id: 'calavero.belfry', name: 'Sea-Beacon Belfry', tileset: 'city', legend: CITY_LEGEND,
    ground: [
      '################', '################', '##............##', '##..ffffffff..##', '##..ffffffff..##', '##..ffffffff..ii', '##..ffffffff..ii',
      '##..ffffffff..ii', '##..ffffffff..ii', '##..ffffffff..##', '##............##', '##............##', '#######DD#######', '################',
    ],
    entities: [
      ['azimuth_mirror', 'azimuth_mirror', { x: 128, y: 104 }], ['speaking_tube', 'speaking_tube', at(4, 9)],
      ['belfry_oculus', 'belfry_oculus', { x: 216, y: 112 }], ['shaft_b_well', 'optical_shaft_well', at(7, 3)],
      ['harbor_bell_frame', 'belfry_bell', at(11, 3)],
    ],
  },
  {
    id: 'selenostat.u05', name: 'Tidal Intake Siphon', tileset: 'selenostat', legend: LEGEND,
    ground: [
      '##################################', '##################################', '################DD##############cc',
      '######..gggggg......gggggg..####cc', '####....gggggg......gggggg....##cc', '###..kkkk................kkkk..#cc',
      '##...kkkk................kkkk...cc', '##..kk...==============...kk....cc', '##..kk...=vvvvvvvvvvvv=...kk....cc',
      '##..kk...=vvvvvvvvvvvv=...kk....cc', '##..kk...=vvvvvvvvvvvv=...kkkk...D', '##..kk...=vvvvvvvvvvvv=...kkkk...D',
      '##..kk...=vvvvvvvvvvvv=...kk....cc', '##..kk...==============...kk....cc', '##...kkkk................kkkk...cc',
      '###..kkkk................kkkk..#cc', '####....gggggg......gggggg....##cc', '######..gggggg......gggggg..####cc',
      '#########kkkk........kkkk#######cc', '#########kkkk........kkkk#######cc', '################DD##############cc',
      '##################################',
    ],
    entities: [
      ['turbine_paddles', 'intake_turbine', { x: 256, y: 176 }], ['intake_gear', 'intake_gear', { x: 272, y: 232 }],
      ['siphon_plaque', 'shaft_plaque', at(10, 5)], ['siphon_log', 'siphon_log', at(23, 5)], ['kelp_drift', 'kelp_drift', at(5, 10)],
      ['p6_arch_art', 'sluice_arch', { x: 272, y: 328 }],
    ],
  },
  {
    id: 'selenostat.u06', name: 'Limestone Arch Vault', tileset: 'selenostat', legend: LEGEND,
    ground: [
      'cccccccccccccccccccccccccccccccc', 'cccccccccccccccccccccccccccccccc', 'cccccc....................cccccc', 'cccc....aaaaaaaaaaaaaaaa....cccc',
      'ccc...aaaaaaaaaaaaaaaaaaaa...ccc', 'cc...aa..gggggggggggggg..aa...cc', 'cc..aa...gggggggggggggg...aa..cc', 'cc..aa...gggggggggggggg...aa..cc',
      'cc..aa...gggggggggggggg...aa..cc', 'cc..aa....................aa..cc', 'D...aa....................aa..cc', 'D...aa....................aa..cc',
      'cc..aa....................aa..cc', 'cc..aa...gggggggggggggg...aa..cc', 'cc..aa...gggggggggggggg...aa..cc', 'cc..aa...gggggggggggggg...aa..cc',
      'cc...aa..gggggggggggggg..aa...cc', 'ccc...aaaaaaaaaaaaaaaaaaaa...ccc', 'cccc...======......======...cccc', 'ccccc..=vvvv=......=vvvv=..ccccc',
      'cccccc.=vvvv=......=vvvv=.cccccc', 'cccccc.======......======.cccccc', 'cccccccccccccccccccccccccccccccc', 'cccccccccccccccccccccccccccccccc',
    ],
    entities: [
      ['pillar_a', 'pressure_pillar', { x: 160, y: 120 }], ['pillar_b', 'pressure_pillar', { x: 256, y: 120 }], ['pillar_c', 'pressure_pillar', { x: 352, y: 120 }],
      ['arch_gauge_board', 'arch_gauge_board', at(10, 10)], ['vane_log_4', 'vane_log_4', at(15, 10)],
      ['valve_l', 'pressure_valve', at(10, 14)], ['valve_m', 'pressure_valve', at(15, 14)], ['valve_r', 'pressure_valve', at(21, 14)],
      ['reset_chain', 'reset_chain', at(26, 11)], ['fig_roots', 'arch_fig_roots', at(16, 3), true], ['arch_fractures', 'arch_fractures', { x: 264, y: 32 }, true],
    ],
  },
  {
    id: 'selenostat.u07', name: 'Selenostat Core', tileset: 'selenostat', legend: LEGEND,
    ground: [
      '####################################', '####################################', '################DDDD################', '#########..................#########',
      '######....gggg........gggg....######', '####...===gggg........gggg===...####', '###...=vv=....oooooooo....=vv=...###', '##...=vvv=...oppppppppo...=vvv=...##',
      '##..=vvvv=..oppppppppppo..=vvvv=..##', '##..=vvvv=..oppppppppppo..=vvvv=..##', '##..=vvvv=..opp======ppo..=vvvv=..##', '##..=vvv=...opp=vvvv=ppo...=vvv=..##',
      '##..====....opp=vvvv=ppo....====..##', '##..........opp=vvvv=ppo..........##', '##..........opp=vvvv=ppo..........##', '##..====....opp======ppo....====..##',
      '##..=vvv=...oppppppppppo...=vvv=..##', '##..=vvvv=..oppppppppppo..=vvvv=..##', '##..=vvvv=..oppppppppppo..=vvvv=..##', '##...=vvv=...oppppppppo...=vvv=...##',
      '###...=vv=....oooooooo....=vv=...###', '####...===................===...####', '######.......gggggggggg.......######', '#########....gggggggggg....#########',
      '############............############', '####################################', '####################################', '####################################',
    ],
    entities: [
      ['foucault_pendulum', 'foucault_pendulum', { x: 288, y: 208 }, true], ['lunar_ephemeris', 'lunar_ephemeris', at(17, 7)],
      ['vernier_console', 'vernier_console', { x: 288, y: 280 }], ['phaselock_lever', 'phaselock_lever', at(17, 21)],
      ['epilogue_lift', 'epilogue_lift', { x: 400, y: 360 }], ['west_pier_plaque', 'shaft_plaque', at(9, 13)], ['east_pier_plaque', 'clutch_gauge', at(26, 13)],
    ],
  },
].map(({ entities, ...room }) => ({
  ...room, spawns: {}, doors: [], triggers: [],
  entities: entities.map(([slug, sprite, spot, high]) => ({ id: `${room.id}.${slug}`, sprite, ...spot, ...(high ? { high } : {}) })),
}));

const changedOnly = { phase: 'changed' };
export const CITY_STAND_INS = [
  { id: 'calavero.city.zenith_mirror', sprite: 'zenith_mirror', ...at(15, 13), when: changedOnly },
  { id: 'calavero.city.dropped_spanner', sprite: 'dropped_spanner', ...at(56, 39), when: changedOnly },
  { id: 'calavero.city.sluice_pin', sprite: 'sluice_pin_pickup', ...at(73, 66), when: changedOnly },
];

/** The game's world, with a stand-in for each Act 3 room it does not have yet. */
export function act3World() {
  const real = worldModule.createWorld(CONTENT);
  const city = real.rooms['calavero.city'];
  const furnish = (room) => {
    const there = new Set((room.entities ?? []).map((e) => e.id));
    return { ...room, entities: [...(room.entities ?? []), ...CITY_STAND_INS.filter((e) => !there.has(e.id))] };
  };
  const variants = Object.fromEntries(Object.entries(city.variants ?? {}).map(([phase, v]) => [phase, v.entities ? furnish(v) : v]));
  return { ...real, rooms: { ...Object.fromEntries(STAND_INS.map((room) => [room.id, room])), ...real.rooms, 'calavero.city': { ...furnish(city), variants } } };
}

const ACT3 = ['calavero.beam_a_locked', 'calavero.beam_b_locked', 'calavero.beam_c_locked', 'selenostat.act3_optical_locked',
  'selenostat.act3_acoustic_locked', 'selenostat.sluice_gear_oiled', 'selenostat.sluice_pin_fitted', 'selenostat.sluice_gear_freed',
  'selenostat.act3_hydraulic_locked', 'selenostat.core_iris_open'];
const flagsOf = (names) => Object.fromEntries(names.map((name) => [name, true]));
const TOWN = flagsOf(['calavero.arrival_seen', 'calavero.awning_retracted', 'calavero.tourist_moved', 'calavero.archive_open', 'calavero.p5_conservatory_open',
  'calavero.changed_reveal_seen', 'calavero.p2_tower_chute_open']);

function main() {
  setCanvasFactory(createPixelCanvas);
  configureRenderer({ ...worldModule, layout });
  const world = act3World();

  const stateFor = (room, { phase = 'changed', flags = {}, controls = {}, at: [x, y, facing = 'down'], tick = 300, patch = {} }) => {
    const state = createState(worldModule.createWorld(CONTENT), { startMode: 'play' });
    Object.assign(state, { currentRoom: room, cityPhase: phase, tick, ...patch });
    Object.assign(state.flags, TOWN, flags);
    Object.assign(state.controls, { 'selenostat.mirror_a': 'lunar' }, controls);
    Object.assign(state.cheryl, { x, y, facing });
    return state;
  };
  const screen = (room, options) => () => {
    const s = createSurface(VIEW_W, VIEW_H);
    const view = createViewState();
    const state = stateFor(room, options);
    // Past the district banner, so that nothing hides the art.
    render(s.ctx, { ...state, tick: state.tick - 260 }, world, view);
    render(s.ctx, state, world, view);
    return s.canvas;
  };
  /** The whole room, tiled from real frames with the interface hidden. */
  const whole = (id, options) => () => {
    const room = worldModule.getRoom(world, id, options.phase ?? 'changed');
    const [w, h] = [room.ground[0].length * 16, room.ground.length * 16];
    const out = createSurface(w, h);
    for (let y = 0; y < h; y += VIEW_H) {
      for (let x = 0; x < w; x += VIEW_W) {
        const cx = (w <= VIEW_W ? w : Math.min(w - VIEW_W, x) * 2 + VIEW_W) / 2;
        const cy = (h <= VIEW_H ? h : Math.min(h - VIEW_H, y) * 2 + VIEW_H) / 2;
        const state = stateFor(id, options);
        Object.assign(state, { mode: 'script', camera: { x: cx, y: cy } });
        state.screen.overlay = '__none__';
        const tile = createSurface(VIEW_W, VIEW_H);
        render(tile.ctx, state, world, createViewState());
        out.ctx.drawImage(tile.canvas, Math.floor(cx - VIEW_W / 2), Math.floor(cy - VIEW_H / 2));
      }
    }
    return out.canvas;
  };
  const overlay = (name, tick) => () => {
    const s = createSurface(VIEW_W, VIEW_H);
    s.ctx.fillStyle = '#1a2348';
    s.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawOverlay(s.ctx, name, tick);
    return s.canvas;
  };
  /** Named sprites with their frames, on one flat colour. */
  const sheet = (names, P, w, h, ground, zoom = 1) => () => {
    const s = createSurface(w, h);
    s.ctx.fillStyle = ground;
    s.ctx.fillRect(0, 0, w, h);
    const atlas = getSpriteAtlas(P);
    let [x, y, shelf] = [4, 4, 0];
    for (const name of names) {
      const { w: sw, h: sh, ax, ay, frames } = SPRITES[name];
      for (let f = 0; f < frames; f++) {
        if (x + sw * zoom > w - 4) [x, y, shelf] = [4, y + shelf + 4, 0];
        if (zoom === 1) drawSprite(s.ctx, atlas, name, x + ax, y + ay, f);
        else { const c = atlas.cells[name][f]; s.ctx.drawImage(atlas.canvas, c.x, c.y, sw, sh, x, y, sw * zoom, sh * zoom); }
        x += sw * zoom + 5;
        shelf = Math.max(shelf, sh * zoom);
      }
    }
    return s.canvas;
  };

  const icons = ['cracked_prism', 'repaired_prism', 'botanical_sextant', 'tuning_spanner', 'sluice_pin'].map((n) => `icon_${n}`);
  const LOCKED = flagsOf(ACT3);
  const LEVEL = { 'selenostat.pillar_a': 40, 'selenostat.pillar_b': 40, 'selenostat.pillar_c': 40 };
  const TRUE_RINGS = { 'selenostat.vernier_outer': '34 DEG SW', 'selenostat.vernier_middle': 'III-I-IV', 'selenostat.vernier_inner': '40 BAR' };
  const TUNED = { 'selenostat.baffle_low': 'III', 'selenostat.baffle_mid': 'I', 'selenostat.baffle_high': 'IV' };
  const CENTRED = { 'selenostat.mirror_b': 'center', 'selenostat.mirror_c': 'center' };

  const VIEWS = {
    phaselock_orbit: [3, overlay('phaselock_orbit', 118)],
    'phaselock_orbit-wobble': [2, overlay('phaselock_orbit', 34)],
    'phaselock_orbit-snap': [2, overlay('phaselock_orbit', 66)],
    moonshine_payoff: [3, overlay('moonshine_payoff', 40)],
    moonlit_toast: [3, overlay('moonlit_toast', 33)],
    credits_roll: [3, overlay('credits_roll', 60)],
    'credits_roll-cast': [2, overlay('credits_roll', 440)],
    'credits_roll-end': [2, overlay('credits_roll', 1290)],
    'saved-market': [3, screen('calavero.city', { phase: 'saved', at: [744, 584] })],
    'saved-terraces': [3, screen('calavero.city', { phase: 'saved', at: [680, 216] })],
    'saved-harbor': [3, screen('calavero.city', { phase: 'saved', at: [856, 936] })],
    'saved-terrace': [3, screen('terrace.r00', { phase: 'saved', at: [40, 120, 'left'] })],
    icons: [3, sheet(icons, PALETTES.surface, 350, 76, '#3a2f6e', 4)],
    belfry: [3, whole('calavero.belfry', { at: [120, 184, 'up'], controls: { 'calavero.belfry_mirror': '2' } })],
    'belfry-locked': [3, whole('calavero.belfry', { at: [120, 184, 'up'], flags: LOCKED })],
    'conservatory-beam': [3, screen('calavero.city', { at: [264, 232, 'left'], flags: LOCKED })],
    'conservatory-mirror': [3, screen('calavero.city', { at: [264, 232, 'left'], controls: { 'calavero.conservatory_mirror': '40 DEG SW' } })],
    pickups: [3, screen('calavero.city', { at: [1176, 1040], tick: 296 })],
    'chord-cistern': [3, screen('calavero.city', { at: [760, 568, 'up'], tick: 324 })],
    'chord-culvert': [3, screen('calavero.city', { at: [792, 184, 'up'], tick: 370 })],
    'u02-tuned': [3, screen('selenostat.u02', { at: [232, 184, 'up'], flags: LOCKED, controls: TUNED })],
    'u02-raw': [3, screen('selenostat.u02', { at: [232, 184, 'up'] })],
    'u03-beams': [2, whole('selenostat.u03', { at: [232, 312], flags: LOCKED, controls: CENTRED })],
    'u03-partial': [2, whole('selenostat.u03', { at: [232, 312], flags: flagsOf(ACT3.slice(0, 3)), controls: { 'selenostat.mirror_c': 'center' } })],
    u05: [2, whole('selenostat.u05', { at: [264, 280, 'up'] })],
    'u05-freed': [2, whole('selenostat.u05', { at: [264, 280, 'up'], flags: LOCKED })],
    u06: [2, whole('selenostat.u06', { at: [200, 200, 'up'], tick: 312 })],
    'u06-level': [2, whole('selenostat.u06', { at: [200, 200, 'up'], flags: LOCKED, controls: LEVEL })],
    'u06-screen': [3, screen('selenostat.u06', { at: [256, 184, 'up'], tick: 312 })],
    u07: [2, whole('selenostat.u07', { at: [312, 328, 'up'], flags: LOCKED })],
    'u07-readout': [3, screen('selenostat.u07', { at: [280, 136, 'up'], tick: 330 })],
    cats: [3, sheet(['ginger', 'grey', 'white', 'black'].flatMap((c) => ['down', 'up', 'left', 'right'].map((d) => `cat_${c}_${d}`)), PALETTES.surface, 380, 392, '#d8bd8c', 2)],
    dogs: [3, sheet(['terriers', 'terriers_resting'], PALETTES.surface, 380, 160, '#d8bd8c', 2)],
    'hatch-sheet': [3, sheet(['coldbox_hatch_rise', 'coldbox_hatch_empty'], PALETTES.saved, 340, 330, '#3a4468')],
    'terrace-cat': [3, screen('terrace.r00', { phase: 'normal', at: [152, 176, 'right'], tick: 300 })],
    'market-cat': [3, screen('calavero.city', { phase: 'normal', at: [760, 456], tick: 300 })],
    birds: [3, sheet(['parapet_gull', 'cistern_pigeons', 'tower_pigeons', 'gulls'], PALETTES.surface, 380, 200, '#d8bd8c', 2)],
    'conservatory-cat': [3, screen('calavero.city', { phase: 'normal', at: [136, 184], tick: 300 })],
    'harbor-cat': [3, screen('calavero.city', { phase: 'normal', at: [620, 872], tick: 300 })],
    terriers: [3, screen('calavero.city', { phase: 'normal', at: [1272, 216, 'right'], tick: 300 })],
    'terriers-resting': [3, screen('calavero.city', { phase: 'normal', at: [1264, 232, 'left'], tick: 300, flags: flagsOf(['calavero.felt_mat_placed']) })],
    ...Object.fromEntries([6, 20, 30, 47].map((age) => [`hatch-rise-${age}`, [3, screen('terrace.r00', {
      phase: 'saved', at: [344, 200], tick: 300 + age, flags: flagsOf(['terrace.act0_complete', 'terrace.coldbox_shutter_closed', 'terrace.terrace_gate_open']),
      patch: { mode: 'script', camera: { x: 344, y: 216 }, npcStates: { 'terrace.r00.garden_coldbox': { anim: 'hatch_rise', animTick: 300 } } },
    })]])),
    'u07-aligned': [3, screen('selenostat.u07', { at: [312, 296, 'left'], flags: { ...LOCKED, 'selenostat.vernier_aligned': true }, controls: TRUE_RINGS })],
  };
  const wanted = process.argv.slice(2);
  for (const name of wanted) if (!Object.hasOwn(VIEWS, name)) throw new Error(`No view "${name}". Try: ${Object.keys(VIEWS).join(' ')}`);
  for (const [name, [scale, draw]] of Object.entries(VIEWS)) {
    if (!wanted.length || wanted.includes(name)) console.log(writePNG(`out/m4-${name}.png`, draw(), scale));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
