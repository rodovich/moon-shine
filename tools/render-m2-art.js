// Render all Milestone 2 art to out/m2-*.png for visual inspection!
//   node tools/render-m2-art.js [name ...]
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES, paletteFor } from '../src/gfx/palette.js';
import { TILE, bakeRoom, drawWaterCell, getTileAtlas } from '../src/gfx/tiles.js';
import { SPRITES, drawSprite, getSpriteAtlas } from '../src/gfx/sprites.js';
import { PORTRAITS, drawPortrait } from '../src/gfx/portraits.js';
import { drawText } from '../src/gfx/font.js';
import { createViewState, render } from '../src/gfx/renderer.js';
import cityRoom from '../src/data/zones/calavero/rooms/city.js';
import u01Room from '../src/data/zones/selenostat/rooms/u01.js';
import u02Room from '../src/data/zones/selenostat/rooms/u02.js';

setCanvasFactory(createPixelCanvas);

const pt = (c, r) => ({ x: c * 16 + 8, y: r * 16 + 8 });

// Authored placements matching City East (5du1xtoEk-) & City West (d7ME0oNM3e) conventions.
const CITY_DEMO_ENTITIES = [
  // R01 Upper Terraces
  { id: 'calavero.city.widow_branch', sprite: 'widow_branch', ...pt(42, 10) },
  { id: 'calavero.city.basket_pulley', sprite: 'basket_pulley', ...pt(54, 10) },
  { id: 'calavero.city.rain_culvert', sprite: 'rain_culvert', ...pt(49, 10) },
  { id: 'calavero.city.promenade_bench', sprite: 'promenade_bench', ...pt(42, 8) },
  { id: 'calavero.city.laundry_post', sprite: 'laundry_post', ...pt(46, 12) },
  { id: 'calavero.city.laundry_line_west', sprite: 'laundry_line', x: 648, y: 200, w: 208, high: true },
  { id: 'calavero.city.laundry_line_east', sprite: 'laundry_line', x: 896, y: 216, w: 192, high: true },
  { id: 'calavero.city.laundry_line_stair', sprite: 'laundry_line', x: 480, y: 392, w: 64, high: true },
  // R02 Market Square
  { id: 'calavero.city.cellar_door', sprite: 'cellar_door', x: 43 * 16, y: 25 * 16 + 8 },
  { id: 'calavero.city.flour_shelf', sprite: 'flour_shelf', ...pt(37, 25) },
  { id: 'calavero.city.bakery_oven', sprite: 'bakery_oven', ...pt(39, 25) },
  { id: 'calavero.city.bakery_display', sprite: 'bakery_display', ...pt(40, 26) },
  { id: 'calavero.city.bakery_steam', sprite: 'bakery_steam', ...pt(39, 24) },
  { id: 'calavero.city.whispering_cistern', sprite: 'whispering_cistern', x: 47 * 16, y: 35 * 16 },
  { id: 'calavero.city.market_puddle', sprite: 'market_puddle', ...pt(41, 31) },
  { id: 'calavero.city.olive_stall', sprite: 'olive_stall', ...pt(55, 31) },
  { id: 'calavero.city.bulletin_board', sprite: 'bulletin_board', ...pt(50, 25) },
  { id: 'calavero.city.postbox', sprite: 'postbox', ...pt(35, 36) },
  { id: 'calavero.city.market_bunting', sprite: 'market_bunting', ...pt(41, 27), high: true },
  { id: 'calavero.city.cistern_pigeons', sprite: 'cistern_pigeons', ...pt(48, 35) },
  // R03 Mosaic Sun-Dial Plaza
  { id: 'calavero.city.quartz_medallion', sprite: 'quartz_medallion', ...pt(78, 39) },
  { id: 'calavero.city.plaza_awning', sprite: 'plaza_awning', x: 78 * 16 + 8, y: 39 * 16, high: true },
  { id: 'calavero.city.awning_crank', sprite: 'awning_crank', ...pt(84, 37) },
  { id: 'calavero.city.cafe_table_a', sprite: 'cafe_table_a', ...pt(86, 38) },
  { id: 'calavero.city.cafe_table_b', sprite: 'cafe_table_b', ...pt(88, 41) },
  { id: 'calavero.city.tourist_bench', sprite: 'tourist_bench', ...pt(83, 40) },
  { id: 'calavero.city.wax_kiosk', sprite: 'wax_kiosk', ...pt(69, 36) },
  { id: 'calavero.city.plaza_rail', sprite: 'plaza_rail', ...pt(92, 39) },
  // R04 Bell-Tower Alley
  { id: 'calavero.city.bell_tower', sprite: 'bell_tower', x: 87 * 16, y: 10 * 16 },
  { id: 'calavero.city.humming_flagstone', sprite: 'humming_flagstone', ...pt(80, 12) },
  { id: 'calavero.city.terriers', sprite: 'terriers', x: 82 * 16, y: 13 * 16 },
  { id: 'calavero.city.tower_door', sprite: 'tower_door', x: 87 * 16, y: 9 * 16 + 8 },
  { id: 'calavero.city.tower_plaque', sprite: 'tower_plaque', ...pt(83, 9) },
  { id: 'calavero.city.tower_pigeons', sprite: 'tower_pigeons', ...pt(85, 8) },
  { id: 'calavero.city.tower_windsock', sprite: 'tower_windsock', ...pt(89, 4), high: true },
  // R05 Clockmaker's Lane
  { id: 'calavero.city.clock_wall', sprite: 'clock_wall', ...pt(12, 28) },
  { id: 'calavero.city.clock_bench', sprite: 'clock_bench', x: 17 * 16, y: 30 * 16 + 8 },
  { id: 'calavero.city.barber_mirror', sprite: 'barber_mirror', ...pt(21, 38) },
  { id: 'calavero.city.archive_door', sprite: 'archive_door', x: 10 * 16, y: 38 * 16 + 8 },
  { id: 'calavero.city.drain_arch', sprite: 'drain_arch', ...pt(5, 41) },
  // R06 Conservatory
  { id: 'calavero.city.conservatory_dome', sprite: 'conservatory_dome', x: 240, y: 175 },
  { id: 'calavero.city.skylight_crank', sprite: 'skylight_crank', ...pt(11, 12) },
  { id: 'calavero.city.conservatory_vines', sprite: 'conservatory_vines', ...pt(11, 12) },
  { id: 'calavero.city.p5_grate', sprite: 'p5_grate', x: 19 * 16, y: 15 * 16 },
  { id: 'calavero.city.lemon_tree', sprite: 'lemon_tree', ...pt(13, 11) },
  { id: 'calavero.city.sea_walk_rail', sprite: 'sea_walk_rail', ...pt(4, 14) },
  // R07 Harbor Quay & Bay
  { id: 'calavero.city.tavern_bar', sprite: 'tavern_bar', x: 28 * 16, y: 52 * 16 + 8 },
  { id: 'calavero.city.bar_stools', sprite: 'bar_stools', ...pt(31, 53) },
  { id: 'calavero.city.pier_bell', sprite: 'pier_bell', ...pt(66, 64) },
  { id: 'calavero.city.harbor_capstan', sprite: 'harbor_capstan', ...pt(64, 65) },
  { id: 'calavero.city.seawall_steps', sprite: 'seawall_steps', ...pt(47, 59) },
  { id: 'calavero.city.fish_crates', sprite: 'fish_crates', x: 51 * 16, y: 53 * 16 + 8 },
  { id: 'calavero.city.skiff_west', sprite: 'skiff', ...pt(40, 62) },
  { id: 'calavero.city.skiff_mid', sprite: 'skiff', ...pt(54, 64) },
  { id: 'calavero.city.skiff_east', sprite: 'skiff', ...pt(74, 62) },
  { id: 'calavero.city.skiff_pier', sprite: 'skiff', ...pt(69, 64) },
  { id: 'calavero.city.pier_gulls', sprite: 'gulls', ...pt(62, 67) },
  // All 17 NPCs
  { id: 'calavero.widow', sprite: 'npc_widow', ...pt(44, 12), facing: 'down' },
  { id: 'calavero.laundry_auntie', sprite: 'npc_laundry_auntie', ...pt(53, 10), facing: 'down' },
  { id: 'calavero.tommaso', sprite: 'npc_tommaso', ...pt(39, 27), facing: 'down' },
  { id: 'calavero.olive_seller', sprite: 'npc_olive_seller', ...pt(55, 30), facing: 'down' },
  { id: 'calavero.postman', sprite: 'npc_postman', ...pt(37, 34), facing: 'left' },
  { id: 'calavero.bellini', sprite: 'npc_bellini', ...pt(81, 34), facing: 'down' },
  { id: 'calavero.waiter', sprite: 'npc_waiter', ...pt(87, 36), facing: 'left' },
  { id: 'calavero.tile_polisher', sprite: 'npc_tile_polisher', ...pt(75, 42), facing: 'up' },
  { id: 'calavero.tourist', sprite: 'npc_tourist', ...pt(82, 40), facing: 'left' },
  { id: 'calavero.dog_walker', sprite: 'npc_dog_walker', ...pt(79, 14), facing: 'right' },
  { id: 'calavero.nina', sprite: 'npc_nina', ...pt(85, 11), facing: 'left' },
  { id: 'calavero.aldo', sprite: 'npc_aldo', ...pt(15, 31), facing: 'right' },
  { id: 'calavero.barber', sprite: 'npc_barber', ...pt(20, 40), facing: 'right' },
  { id: 'calavero.vera', sprite: 'npc_vera', ...pt(13, 14), facing: 'left' },
  { id: 'calavero.fisherman', sprite: 'npc_fisherman', ...pt(54, 57), facing: 'down' },
  { id: 'calavero.tavern_keeper', sprite: 'npc_tavern_keeper', ...pt(28, 51), facing: 'down' },
  { id: 'calavero.ferryman', sprite: 'npc_ferryman', ...pt(63, 65), facing: 'down' },
  // 9 Ambient Walkers & Cats
  { id: 'calavero.city.stroller_basket', sprite: 'walker_basket', ...pt(43, 30), facing: 'right', moving: true, moveTicks: 8 },
  { id: 'calavero.city.stroller_porter', sprite: 'walker_porter', ...pt(45, 56), facing: 'left', moving: true, moveTicks: 16 },
  { id: 'calavero.city.stroller_couple', sprite: 'walker_couple', ...pt(70, 44), facing: 'right', moving: true, moveTicks: 8 },
  { id: 'calavero.city.stroller_hoop', sprite: 'walker_child', ...pt(45, 14), facing: 'right', moving: true, moveTicks: 8 },
  { id: 'calavero.city.stroller_errand', sprite: 'walker_maid', ...pt(55, 20), facing: 'up', moving: true, moveTicks: 8 },
  { id: 'calavero.city.stroller_priest', sprite: 'walker_priest', ...pt(69, 11), facing: 'down', moving: true, moveTicks: 8 },
  { id: 'calavero.city.cat_ginger', sprite: 'cat_ginger', ...pt(49, 28), facing: 'left', moving: false },
  { id: 'calavero.city.cat_grey', sprite: 'cat_grey', ...pt(61, 56), facing: 'right', moving: true, moveTicks: 8 },
  { id: 'calavero.city.cat_white', sprite: 'cat_white', ...pt(15, 20), facing: 'down', moving: false },
];

const U01_DEMO_ENTITIES = [
  { id: 'selenostat.u01.crash_bar', sprite: 'crash_bar', ...pt(5, 2) },
  { id: 'selenostat.u01.hatch_zero', sprite: 'hatch_zero', ...pt(11, 3) },
  { id: 'selenostat.u01.tube_bank', sprite: 'tube_bank', ...pt(14, 2) },
  { id: 'selenostat.u01.status_board', sprite: 'status_board', ...pt(0, 11) },
  { id: 'selenostat.u01.maintenance_desk', sprite: 'maintenance_desk', ...pt(5, 15) },
  { id: 'selenostat.u01.gear_tooth', sprite: 'gear_tooth', ...pt(6, 15) },
  { id: 'selenostat.u01.ladder_foot', sprite: 'ladder_foot', ...pt(23, 8) },
  { id: 'selenostat.u01.mezz_ladder', sprite: 'mezz_ladder', ...pt(23, 7) },
  { id: 'selenostat.u01.relay_lectern', sprite: 'relay_lectern', ...pt(19, 4) },
  { id: 'selenostat.u01.telemetry_card', sprite: 'telemetry_card', ...pt(19, 4) },
  { id: 'selenostat.u01.vane_log_1', sprite: 'vane_log_1', ...pt(22, 2) },
  { id: 'selenostat.u01.u03_wheel', sprite: 'u03_wheel', ...pt(15, 21) },
];

const U02_DEMO_ENTITIES = [
  { id: 'selenostat.u02.bulkhead_lever', sprite: 'bulkhead_lever', ...pt(28, 6) },
  { id: 'selenostat.u02.alcove_bulkhead', sprite: 'alcove_bulkhead', ...pt(26, 10) },
  { id: 'selenostat.u02.chute_mouth', sprite: 'chute_mouth', ...pt(30, 6) },
  { id: 'selenostat.u02.baffle_low', sprite: 'baffle_low', ...pt(4, 9) },
  { id: 'selenostat.u02.baffle_mid', sprite: 'baffle_mid', ...pt(12, 9) },
  { id: 'selenostat.u02.baffle_high', sprite: 'baffle_high', ...pt(22, 9) },
  { id: 'selenostat.u02.horn_cluster', sprite: 'horn_cluster', ...pt(13, 2) },
  { id: 'selenostat.u02.vane_log_2', sprite: 'vane_log_2', ...pt(7, 2) },
  { id: 'selenostat.u02.u04_bulkhead', sprite: 'u04_bulkhead', ...pt(22, 20) },
];

const DEMO_WORLD = {
  rooms: {
    'calavero.city': { ...cityRoom, entities: CITY_DEMO_ENTITIES },
    'selenostat.u01': { ...u01Room, entities: U01_DEMO_ENTITIES },
    'selenostat.u02': { ...u02Room, entities: U02_DEMO_ENTITIES },
  },
  items: {},
  notes: {},
};

function makeState(roomId, cheryl, extra = {}) {
  return {
    tick: 30,
    mode: 'play',
    currentRoom: roomId,
    cityPhase: 'normal',
    cheryl: { facing: 'down', moving: false, moveTicks: 0, ...cheryl },
    path: null,
    inventory: [],
    equippedItem: null,
    flags: {},
    notebook: [],
    npcStates: {},
    script: null,
    camera: null,
    screen: { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0 },
    ui: { prompt: null, hoverTarget: null, focusTarget: null },
    ...extra,
  };
}

function renderViewport(roomId, cheryl, extra = {}) {
  const s = createSurface(VIEW_W, VIEW_H);
  const state = makeState(roomId, cheryl, extra);
  const view = createViewState();
  // Show district banner nicely in the middle of its rest phase!
  render(s.ctx, state, DEMO_WORLD, view);
  state.tick += 40;
  render(s.ctx, state, DEMO_WORLD, view);
  return s.canvas;
}

/** Assemble a full-room panoramic canvas by tiling the real renderer without UI. */
function renderWholeRoom(roomId, cheryl, tick = 30) {
  const room = DEMO_WORLD.rooms[roomId];
  const w = room.ground[0].length * TILE;
  const h = room.ground.length * TILE;
  const out = createSurface(w, h);
  for (let sy = 0; sy < h; sy += VIEW_H) {
    for (let sx = 0; sx < w; sx += VIEW_W) {
      const cx = Math.min(w - VIEW_W, sx) + (VIEW_W >> 1);
      const cy = Math.min(h - VIEW_H, sy) + (VIEW_H >> 1);
      const tile = createSurface(VIEW_W, VIEW_H);
      const state = makeState(roomId, cheryl, {
        mode: 'script', tick, camera: { x: cx, y: cy },
        screen: { fade: 0, shake: 0, wrongness: 0, overlay: '__none__', overlayTick: 0 },
      });
      render(tile.ctx, state, DEMO_WORLD, createViewState());
      out.ctx.drawImage(tile.canvas, cx - (VIEW_W >> 1), cy - (VIEW_H >> 1));
    }
  }
  return out.canvas;
}

function renderPortraitsSheet() {
  const cols = 6;
  const cellW = 86;
  const cellH = 64;
  const rows = Math.ceil(PORTRAITS.length / cols);
  const s = createSurface(cols * cellW + 10, rows * cellH + 8);
  s.ctx.fillStyle = '#1b1638';
  s.ctx.fillRect(0, 0, s.width, s.height);
  PORTRAITS.forEach((name, i) => {
    const x = 18 + (i % cols) * cellW;
    const y = 6 + Math.floor(i / cols) * cellH;
    s.ctx.fillStyle = '#c8964a';
    s.ctx.fillRect(x - 1, y - 1, 50, 50);
    drawPortrait(s.ctx, name, x, y, 0);
    drawText(s.ctx, name.replace(/^cheryl_/, 'c_'), x - 8, y + 52, '#fff3d6');
  });
  return s.canvas;
}

function renderCastSheet() {
  const atlas = getSpriteAtlas(PALETTES.surface);
  const npcs = [
    'npc_tommaso', 'npc_bellini', 'npc_vera', 'npc_aldo', 'npc_nina',
    'npc_widow', 'npc_laundry_auntie', 'npc_olive_seller', 'npc_postman',
    'npc_waiter', 'npc_tile_polisher', 'npc_tourist', 'npc_dog_walker',
    'npc_barber', 'npc_fisherman', 'npc_tavern_keeper', 'npc_ferryman',
  ];
  const ambients = [
    'walker_basket', 'walker_porter', 'walker_couple', 'walker_child', 'walker_maid', 'walker_priest',
    'cat_ginger', 'cat_grey', 'cat_white',
  ];
  const all = [...npcs, ...ambients];
  const cols = 4;
  const rowH = 34;
  const colW = 92;
  const rows = Math.ceil(all.length / cols);
  const s = createSurface(cols * colW + 8, rows * rowH + 40);
  s.ctx.fillStyle = '#d8bd8c';
  s.ctx.fillRect(0, 0, s.width, s.height);
  all.forEach((name, i) => {
    const ox = 8 + (i % cols) * colW;
    const oy = 6 + Math.floor(i / cols) * rowH;
    ['down', 'left', 'right', 'up'].forEach((dir, d) => {
      const f = d === 1 ? 1 : d === 2 ? 2 : 0;
      drawSprite(s.ctx, atlas, 'shadow_small', ox + 8 + d * 20, oy + 23);
      drawSprite(s.ctx, atlas, `${name}_${dir}`, ox + 8 + d * 20, oy + 23, f);
    });
    drawText(s.ctx, name.replace(/^(npc_|walker_)/, ''), ox, oy + 25, '#261e24');
  });
  // Bottom strip: all 11 new item icons!
  const icons = [
    'icon_anise_breadcrumbs', 'icon_lead_sinker', 'icon_meridian_brass_weight', 'icon_bakery_cellar_key',
    'icon_oil_can', 'icon_auntie_postcard', 'icon_felt_mat', 'icon_copper_coil',
    'icon_meridian_envelope', 'icon_gear_tooth', 'icon_telemetry_card',
  ];
  const iy = rows * rowH + 10;
  s.ctx.fillStyle = '#241c4c';
  s.ctx.fillRect(4, iy - 4, s.width - 8, 28);
  icons.forEach((ic, idx) => {
    s.ctx.fillStyle = '#3a2f6e';
    s.ctx.fillRect(10 + idx * 32, iy, 22, 22);
    drawSprite(s.ctx, atlas, ic, 13 + idx * 32, iy + 3);
  });
  return s.canvas;
}

const VIEWS = {
  'm2-city-overview': [1, () => renderWholeRoom('calavero.city', pt(47, 6))],
  'm2-market': [3, () => renderViewport('calavero.city', pt(44, 30))],
  'm2-plaza': [3, () => renderViewport('calavero.city', pt(78, 39))],
  'm2-conservatory': [3, () => renderViewport('calavero.city', pt(15, 14))],
  'm2-belltower': [3, () => renderViewport('calavero.city', { ...pt(78, 12), facing: 'right' })],
  'm2-harbor': [3, () => renderViewport('calavero.city', pt(63, 61))],
  'm2-u01': [2, () => renderWholeRoom('selenostat.u01', pt(11, 6))],
  'm2-u01-hatch': [3, () => renderViewport('selenostat.u01', pt(11, 6))],
  'm2-u02': [2, () => renderWholeRoom('selenostat.u02', pt(13, 10))],
  'm2-portraits': [3, renderPortraitsSheet],
  'm2-cast-icons': [3, renderCastSheet],
};

const wanted = process.argv.slice(2);
for (const [name, [scale, draw]] of Object.entries(VIEWS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(writePNG(`out/${name}.png`, draw(), scale));
}
