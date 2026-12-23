// Render Calavero as the player sees it, from the real content rather than demo placements.
//   node tools/render-city-tour.js [name ...]
// Writes out/overhaul-*.png. With no names, renders the overview and every stop.
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES } from '../src/gfx/palette.js';
import { TILE } from '../src/gfx/tiles.js';
import { SPRITES, drawSprite, getSpriteAtlas, iconName } from '../src/gfx/sprites.js';
import { configureRenderer, createViewState, render } from '../src/gfx/renderer.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { createState } from '../src/engine/state.js';
import { CONTENT } from '../src/data/index.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

const CITY = 'calavero.city';
const world = worldModule.createWorld(CONTENT);
const pt = (c, r) => ({ x: c * TILE + 8, y: r * TILE + 8 });

function makeState(cheryl, { flags = {}, ...patch } = {}) {
  const state = createState(world, { seed: 1 });
  return {
    ...state, mode: 'play', script: null, currentRoom: CITY, tick: 30,
    cheryl: { ...state.cheryl, facing: 'down', moving: false, ...cheryl },
    flags: { ...state.flags, 'calavero.arrival_seen': true, ...flags },
    ...patch,
  };
}

function view(cheryl, patch) {
  const s = createSurface(VIEW_W, VIEW_H);
  const state = makeState(cheryl, patch);
  const seen = createViewState();
  render(s.ctx, state, world, seen);
  // Past the district banner, so that nothing hides the streets.
  state.tick += 400;
  render(s.ctx, state, world, seen);
  return s.canvas;
}

function overview(cityPhase = 'normal') {
  const room = world.rooms[CITY];
  const w = room.ground[0].length * TILE;
  const h = room.ground.length * TILE;
  const out = createSurface(w, h);
  // Views overlap by the size of the speaker button, so that each hides its neighbour's.
  const lap = 40;
  for (let y = 0; y < h; y += VIEW_H - lap) {
    for (let x = 0; x < w; x += VIEW_W - lap) {
      const cx = Math.min(w - VIEW_W, x);
      const cy = Math.min(h - VIEW_H, y);
      const s = createSurface(VIEW_W, VIEW_H);
      const state = makeState(pt(47, 8), {
        cityPhase, mode: 'script', camera: { x: cx + (VIEW_W >> 1), y: cy + (VIEW_H >> 1) },
      });
      render(s.ctx, state, world, createViewState());
      const skip = y ? lap : 0;
      out.ctx.drawImage(s.canvas, 0, skip, VIEW_W, VIEW_H - skip, cx, cy + skip, VIEW_W, VIEW_H - skip);
    }
  }
  return out.canvas;
}

/** Street-dressing props and the dome's four frames, for a close look. */
function propSheet() {
  const names = [
    'lemon_urn', 'olive_urn', 'flower_planter', 'stone_bench', 'cafe_chair', 'striped_parasol',
    'wall_lantern', 'mosaic_floor_medallion', 'harbor_barrel_stack', 'mooring_rope_crates',
  ];
  const s = createSurface(4 * 152, 180);
  s.ctx.fillStyle = PALETTES.surface.paving[2];
  s.ctx.fillRect(0, 0, s.width, s.height);
  const atlas = getSpriteAtlas(PALETTES.surface);
  names.filter((name) => SPRITES[name]).forEach((name, i) => drawSprite(s.ctx, atlas, name, 30 + i * 58, 52, 0));
  for (let f = 0; f < 4; f++) drawSprite(s.ctx, atlas, 'conservatory_dome', 76 + f * 152, 172, f);
  return s.canvas;
}

/** A row of sprite cells, `[name, frame]`, at `zoom` times life size on one flat colour. */
function sheet(cells, P, { cell: [w, h], columns, zoom = 1, ground }) {
  const s = createSurface(columns * w * zoom, Math.ceil(cells.length / columns) * h * zoom);
  s.ctx.fillStyle = ground;
  s.ctx.fillRect(0, 0, s.width, s.height);
  const { canvas, cells: at } = getSpriteAtlas(P);
  cells.forEach(([name, frame = 0], i) => {
    const { w: sw, h: sh, frames } = SPRITES[name];
    const { x, y } = at[name][frame % frames];
    const dx = ((i % columns) * w + ((w - sw) >> 1)) * zoom;
    const dy = (Math.floor(i / columns) * h + ((h - sh) >> 1)) * zoom;
    s.ctx.drawImage(canvas, x, y, sw, sh, dx, dy, sw * zoom, sh * zoom);
  });
  return s.canvas;
}

/** Every item in the game, Act 2's six first. */
function iconSheet() {
  const act2 = ['archive_key', 'photo_map', 'sunlight_covenant', 'safety_exemption', 'cork_pads', 'bell_clapper'];
  const rest = Object.entries(CONTENT.items).map(([id, item]) => iconName(item, id)).filter((name) => !act2.includes(name.slice(5)));
  return sheet([...act2.map((name) => [`icon_${name}`]), ...rest.map((name) => [name])], PALETTES.surface, { cell: [22, 22], columns: 6, zoom: 2, ground: '#3a2f6e' });
}

const changedSheet = () => sheet([
  ['footbridge_barricade'], ['mosaic_plinth'], ['mosaic_plinth', 2], ['tower_shutter'], ['tower_shutter', 2],
  ['sluice_arch'], ['skiff_aground_bella'], ['skiff_aground_teal'], ['skiff_aground_ochre'], ['tackle_box'],
  ['archive_cabinet'], ['archive_cabinet_open'], ['p5_grate_sealed'], ['npc_ferryman_awake_down'], ['npc_ferryman_awake_down', 3],
], PALETTES.changed, { cell: [78, 92], columns: 5, ground: PALETTES.changed.paving[2] });

const machineSheet = () => sheet([
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((f) => ['awning_crank', f]),
  ...[0, 1, 3, 5, 6, 8, 10].map((f) => ['pier_bell_fitted', f]), ['pier_bell'],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((f) => ['harbor_capstan', f]),
  ['npc_ferryman_down', 3], ...['down', 'left', 'right', 'up'].map((dir) => [`npc_ferryman_awake_${dir}`, 3]),
], PALETTES.surface, { cell: [44, 40], columns: 8, ground: PALETTES.surface.paving[2] });

// The town as Act 2 leaves it.
const CHANGED = {
  cityPhase: 'changed',
  flags: Object.fromEntries(['awning_retracted', 'tourist_moved', 'ferryman_awake', 'archive_open', 'felt_mat_placed',
    'p2_tower_chute_open', 'p5_conservatory_open', 'aldo_named', 'changed_reveal_seen'].map((flag) => ['calavero.' + flag, true])),
};

const STOPS = {
  terraces: () => view(pt(42, 13)),
  'terrace-door': () => view(pt(47, 6)),
  conservatory: () => view(pt(16, 13)),
  'conservatory-south': () => view(pt(15, 20)),
  'conservatory-open': () => view(pt(18, 13), { flags: { 'calavero.p5_conservatory_open': true } }),
  clockmaker: () => view(pt(14, 32)),
  archive: () => view(pt(11, 40)),
  market: () => view(pt(53, 30)),
  'market-west': () => view(pt(42, 28)),
  plaza: () => view(pt(84, 38)),
  belltower: () => view({ ...pt(80, 13), facing: 'right' }),
  harbor: () => view(pt(50, 56)),
  'tide-pier': () => view(pt(63, 63)),
  'winding-arch': () => view(pt(70, 22)),
  'winding-stair': () => view(pt(13, 26)),
  'balcony-stair': () => view(pt(18, 49)),
  'lane-stair': () => view({ ...pt(27, 35), facing: 'left' }),
  'conservatory-stair': () => view(pt(30, 24)),
  'under-balcony': () => view(pt(53, 17)),
  'blue-facade': () => view({ x: 824, y: 84 }),
  belfry: () => view(pt(77, 9)),
  'market-south': () => view(pt(44, 38)),
  'east-arch': () => view(pt(64, 33)),
  footbridge: () => view(pt(58, 47)),
  'south-steps': () => view(pt(79, 48)),
  'quay-west': () => view(pt(22, 55)),
  'quay-east': () => view(pt(78, 55)),
  saved: () => view(pt(53, 30), { cityPhase: 'saved' }),
  changed: () => view(pt(53, 30), { cityPhase: 'changed' }),
  'changed-plaza': () => view(pt(76, 42), CHANGED),
  'changed-steps': () => view(pt(81, 47), CHANGED),
  'changed-barricade': () => view(pt(58, 43), CHANGED),
  'changed-belfry': () => view(pt(88, 10), CHANGED),
  'changed-lane': () => view(pt(9, 40), CHANGED),
  'lens-lift': () => view({ ...pt(15, 29), facing: 'right' }, {
    ...CHANGED, flags: { ...CHANGED.flags, 'calavero.prism_repaired': true },
  }),
  'changed-quay': () => view(pt(26, 55), CHANGED),
  'changed-seawall-steps': () => view(pt(47, 61), CHANGED),
  'changed-tide-pier': () => view(pt(63, 63), CHANGED),
  'changed-sea-bed': () => view(pt(75, 62), CHANGED),
  'changed-sea-bed-east': () => view(pt(82, 65), CHANGED),
  'changed-market': () => view(pt(50, 33), CHANGED),
  'changed-conservatory': () => view(pt(18, 13), CHANGED),
  'awning-retracted': () => view(pt(84, 38), { flags: { 'calavero.awning_retracted': true, 'calavero.tourist_moved': true } }),
};

const VIEWS = {
  overview: [1, overview],
  props: [3, propSheet],
  'act2-icons': [4, iconSheet],
  'act2-props': [3, changedSheet],
  'act2-machines': [3, machineSheet],
  ...Object.fromEntries(Object.entries(STOPS).map(([name, draw]) => [name, [3, draw]])),
};

const wanted = process.argv.slice(2);
for (const name of wanted) if (!Object.hasOwn(VIEWS, name)) throw new Error(`No view "${name}". Try: ${Object.keys(VIEWS).join(' ')}`);
for (const [name, [scale, draw]] of Object.entries(VIEWS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(writePNG(`out/overhaul-${name}.png`, draw(), scale));
}
