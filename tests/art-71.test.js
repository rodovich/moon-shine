// Consolidated #71 Art Production Candidate checks:
// Terrace saved-night continuity, 10:05 night clock, Bottle Reveal, U02/U07 polish,
// Upper Terraces cobbled lane, Widow portrait/sprite upgrade & cast silhouettes,
// render budget, whole-pixel coordinates, zero crates, ASCII, and zero orphan pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PALETTES, RAMPS } from '../src/gfx/palette.js';
import { bakeRoom } from '../src/gfx/tiles.js';
import { SPRITES, getSpriteAtlas } from '../src/gfx/sprites.js';
import { PORTRAITS, PORTRAIT_SIZE, clearPortraitCache, getPortrait, portraitFor } from '../src/gfx/portraits.js';
import { SKYLINE_PALETTES } from '../src/gfx/title.js';
import { CREDITS, configureRenderer, createViewState, drawOverlay, propsFor, render } from '../src/gfx/renderer.js';
import { createState } from '../src/engine/state.js';
import * as worldModule from '../src/engine/world.js';
import * as layout from '../src/engine/ui-layout.js';
import { CONTENT } from '../src/data/index.js';

setCanvasFactory(createPixelCanvas);
configureRenderer({ ...worldModule, layout });

let calls = 0;
const seenDraws = [];
let recordDraws = false;
for (const name of ['fillRect', 'drawImage', 'translate']) {
  const draw = PixelContext.prototype[name];
  PixelContext.prototype[name] = function checked(...args) {
    calls++;
    for (const n of args) {
      if (typeof n === 'number' && !Number.isInteger(n)) {
        throw new Error(`${name} got non-integer ${n}`);
      }
    }
    if (recordDraws && name === 'drawImage') seenDraws.push(args);
    return draw.apply(this, args);
  };
}

const BUDGET = 1500;
const REAL = worldModule.createWorld(CONTENT);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function stateIn(room, { phase = 'normal', flags = {}, x = 200, y = 200, tick = 1244, ...patch } = {}) {
  const state = createState(REAL, { startMode: 'play' });
  Object.assign(state, { currentRoom: room, cityPhase: phase, tick, ...patch });
  Object.assign(state.flags, flags);
  Object.assign(state.cheryl, { x, y });
  return state;
}

function renderFrame(room, options = {}) {
  const state = stateIn(room, options);
  const view = createViewState();
  const s = createSurface(VIEW_W, VIEW_H);
  render(s.ctx, state, REAL, view); // warm caches
  calls = 0;
  render(s.ctx, state, REAL, view);
  assert.ok(calls < BUDGET, `${room} (${options.phase ?? 'normal'}): ${calls} draw calls >= ${BUDGET}`);
  for (let i = 3; i < s.canvas.data.length; i += 4) {
    assert.equal(s.canvas.data[i], 255, `${room} has transparent pixel`);
  }
  return s.canvas;
}

function cellOf(name, frame = 0, P = PALETTES.surface) {
  const atlas = getSpriteAtlas(P);
  const { x, y } = atlas.cells[name][frame];
  const { w, h } = SPRITES[name];
  return { w, h, data: atlas.canvas.getContext('2d').getImageData(x, y, w, h).data };
}

function countColor({ data }, hex) {
  const [r, g, b] = rgb(hex);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === r && data[i + 1] === g && data[i + 2] === b && data[i + 3] === 255) n++;
  }
  return n;
}

function rowWidth({ w, data }, y) {
  let minX = w;
  let maxX = -1;
  for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  return maxX >= minX ? maxX - minX + 1 : 0;
}

// --- Terrace saved-night continuity --------------------------------------------------
test('Terrace saved-night continuity: calm candlelit neighbor, no chimney smoke, moths instead of butterflies', () => {
  const terraceSaved = worldModule.getRoom(REAL, 'terrace.r00', 'saved');
  const neighbor = terraceSaved.entities.find((e) => e.id === 'terrace.r00.neighbor');
  assert.ok(neighbor);

  // On saved night, neighbor uses neighbor_wall_night across all 4 candle frames and never waves.
  const nightFrames = new Set();
  for (let tick = 0; tick < 300; tick += 11) {
    const [prop] = propsFor(neighbor, stateIn('terrace.r00', { phase: 'saved', tick, mode: 'play' }));
    assert.equal(prop.name, 'neighbor_wall_night');
    nightFrames.add(prop.frame);
  }
  assert.deepEqual([...nightFrames].sort((a, b) => a - b), [0, 1, 2, 3]);
  assert.equal(
    new Set([0, 1, 2, 3].map((f) => Buffer.from(cellOf('neighbor_wall_night', f, PALETTES.saved).data).toString('base64'))).size,
    4,
    'all 4 candlelit neighbor frames differ',
  );

  // By day, neighbor still uses neighbor_wall (including waving frames 3-4).
  const dayNames = new Set();
  const dayFrames = new Set();
  for (let tick = 0; tick < 280; tick += 8) {
    const [prop] = propsFor(neighbor, stateIn('terrace.r00', { phase: 'normal', tick, mode: 'play' }));
    dayNames.add(prop.name);
    dayFrames.add(prop.frame);
  }
  assert.deepEqual([...dayNames], ['neighbor_wall']);
  assert.ok(dayFrames.has(3) && dayFrames.has(4), 'daytime neighbor still waves');

  // Moths have 3 distinct frames in every palette.
  for (const P of Object.values(PALETTES)) {
    assert.equal(
      new Set([0, 1, 2].map((f) => Buffer.from(cellOf('moth_pale', f, P).data).toString('base64'))).size,
      3,
      `moth_pale has 3 distinct frames in ${P.name}`,
    );
  }

  // Verify draw calls on Terrace: day draws chimney_puff + butterflies; saved night draws moths and NO chimney_puff/butterflies.
  const dayAtlas = getSpriteAtlas(PALETTES.surface);
  const nightAtlas = getSpriteAtlas(PALETTES.saved);
  const cellKeys = (atlas, names) => new Set(names.flatMap((n) => atlas.cells[n].map(({ x, y }) => `${x},${y}`)));
  const findUsed = (room, phase, atlas, names) => {
    const targets = cellKeys(atlas, names);
    const state = stateIn(room, { phase, x: 180, y: 80, tick: 120 });
    const view = createViewState();
    const s = createSurface(VIEW_W, VIEW_H);
    render(s.ctx, state, REAL, view); // warm
    seenDraws.length = 0;
    recordDraws = true;
    render(s.ctx, state, REAL, view);
    recordDraws = false;
    return seenDraws.filter((args) => args[0] === atlas.canvas && targets.has(`${args[1]},${args[2]}`)).length;
  };

  assert.ok(findUsed('terrace.r00', 'normal', dayAtlas, ['chimney_puff']) > 0, 'daytime terrace draws chimney smoke');
  assert.ok(
    findUsed('terrace.r00', 'normal', dayAtlas, ['butterfly_white', 'butterfly_yellow', 'butterfly_blue']) > 0,
    'daytime terrace draws butterflies',
  );
  assert.equal(findUsed('terrace.r00', 'saved', nightAtlas, ['chimney_puff']), 0, 'saved night draws no chimney smoke');
  assert.equal(
    findUsed('terrace.r00', 'saved', nightAtlas, ['butterfly_white', 'butterfly_yellow', 'butterfly_blue']),
    0,
    'saved night draws no butterflies',
  );
  assert.ok(findUsed('terrace.r00', 'saved', nightAtlas, ['moth_pale']) > 0, 'saved night draws pale moths by the lamp');

  // Southwest court has no unmotivated large canopy shadow in lower-left paving (x=40..90, y=220..265).
  const bakedDay = bakeRoom(worldModule.getRoom(REAL, 'terrace.r00', 'normal'), PALETTES.surface);
  const brightPaving = new Set([PALETTES.surface.paving[2], PALETTES.surface.paving[3]].map((h) => rgb(h).join()));
  const swData = bakedDay.ground.getContext('2d').getImageData(40, 220, 50, 45).data;
  let sunlitPixels = 0;
  for (let i = 0; i < swData.length; i += 4) {
    if (brightPaving.has(`${swData[i]},${swData[i + 1]},${swData[i + 2]}`)) sunlitPixels++;
  }
  assert.ok(sunlitPixels > 1200, `southwest court paving is clean sunlit stone (${sunlitPixels} px)`);

  // Orange cat's paws at (184, 176) sit clear of the top-right rosette herb tuft (no foliage greens on rows y=174..176).
  const leafGreens = new Set([...PALETTES.surface.leaf, ...PALETTES.surface.olive].map((h) => rgb(h).join()));
  const pawBand = bakedDay.ground.getContext('2d').getImageData(177, 174, 14, 3).data;
  let herbUnderPaws = 0;
  for (let i = 0; i < pawBand.length; i += 4) {
    if (leafGreens.has(`${pawBand[i]},${pawBand[i + 1]},${pawBand[i + 2]}`)) herbUnderPaws++;
  }
  assert.equal(herbUnderPaws, 0, 'top-right mosaic herb tuft stays clear of orange cat paws');
});

// --- 10:05 night clock & Moonlight Toast --------------------------------------------
test('10:05 night clock and Moonlight Toast timing & seagull clearance', () => {
  assert.notDeepEqual(SKYLINE_PALETTES.night.hands, SKYLINE_PALETTES.dusk.hands, 'night clock hands differ from dusk 3:14');
  // 10:05 has hands pointing upper-left (negative x, negative y) and upper-right (positive x, negative y).
  assert.ok(SKYLINE_PALETTES.night.hands.some(([hx, hy]) => hx < 0 && hy <= 0), '10 o-clock hour hand points upper-left');
  assert.ok(SKYLINE_PALETTES.night.hands.some(([hx, hy]) => hx > 0 && hy < 0), '05 minute hand points upper-right');

  // Moonlight Toast holds 2 seconds (120 ticks) before Cheryl speaks.
  const finale = CONTENT.scripts['terrace.epilogue.finale'];
  const toastIdx = finale.findIndex((s) => s.overlay === 'moonlit_toast');
  assert.ok(toastIdx >= 0);
  assert.equal(finale[toastIdx + 1].wait, 120, 'Moonlight Toast holds 120 ticks before dialog');

  // Rendered Moonlight Toast shows Umberto clear to the right of the Cheryl dialog nameplate (x = 72..123)
  // with crisp moonlit rim highlights (#eef8ff).
  const s = createSurface(VIEW_W, VIEW_H);
  drawOverlay(s.ctx, 'moonlit_toast', 60);
  const birdRegion = s.ctx.getImageData(125, 122, 24, 16);
  assert.ok(countColor(birdRegion, '#eef8ff') >= 6, 'Umberto has crisp moonlit rim clear of nameplate');
});

// --- Bottle Reveal, U02 Vibroscope, U07 Pendulum Bob, Upper Terraces ----------------
test('Bottle Reveal removes detached smudge wisp while keeping frost glint and cap continuity', () => {
  const s = createSurface(VIEW_W, VIEW_H);
  drawOverlay(s.ctx, 'bottle_reveal', 40);
  // Right of the bottle where the old smudge wisp floated (x=250..268, y=95..155) should contain NO translucent pale cyan wisp pixels.
  const rightWall = s.ctx.getImageData(250, 95, 18, 60).data;
  for (let i = 0; i < rightWall.length; i += 4) {
    assert.ok(rightWall[i] < 120 && rightWall[i + 1] < 150, `unexpected bright wisp pixel rgb(${rightWall[i]},${rightWall[i + 1]},${rightWall[i + 2]})`);
  }
  // Crisp 1-px frost glint on bottle glass right shoulder (cx = 192, top = 43 -> shoulder glint at 212, 95).
  const glint = s.ctx.getImageData(211, 94, 3, 3);
  assert.ok(countColor(glint, '#efffff') >= 1 && countColor(glint, '#c8ffd0') >= 3, 'crisp frost glint on bottle shoulder');
});

test('U02 wall-mounted vibroscope, recessed floor conduits, U07 bob upper cyan rim, U01 runner/pipe, and chord signs clear of Cheryl', () => {
  // U02 north corridor: SUM vibroscope is mounted flush on the north wall (y = 10..39), NOT in the walkable floor (y = 65..99).
  const isTraceRed = (r, g, b) => r === 0xe6 && g === 0x46 && b === 0x30;
  const countPred = (canvas, [x0, y0, w, h], pred) => {
    const d = canvas.getContext('2d').getImageData(x0, y0, w, h).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (pred(d[i], d[i + 1], d[i + 2])) n++;
    return n;
  };
  const u02North = renderFrame('selenostat.u02', { phase: 'changed', x: 216, y: 88 });
  const camNorth = worldModule.cameraFor(stateIn('selenostat.u02', { phase: 'changed', x: 216, y: 88 }), REAL);
  assert.ok(countPred(u02North, [166 - camNorth.x, 10, 92, 29], isTraceRed) > 60, 'U02 north wall carries the live SUM trace');
  assert.equal(countPred(u02North, [166 - camNorth.x, 66, 92, 34], isTraceRed), 0, 'U02 walkable north floor has no SUM trace under Cheryl');

  // U02 at bass & treble forks: SUM vibroscope stays readable and recessed floor channels omit raised bright brass[2].
  const u02 = renderFrame('selenostat.u02', { phase: 'changed', x: 232, y: 168 });
  const [br2r, br2g, br2b] = rgb(RAMPS.brass[2]);
  const cam = worldModule.cameraFor(stateIn('selenostat.u02', { phase: 'changed', x: 232, y: 168 }), REAL);
  assert.ok(countPred(u02, [166 - cam.x, 10, 92, 29], isTraceRed) > 60, 'U02 SUM trace stays visible from tuning forks');
  const chanX = 148 + 1 - cam.x;
  const chanY = 64 + 34 - cam.y;
  const strip = u02.getContext('2d').getImageData(chanX, chanY, 6, 40).data;
  let brightStanchion = 0;
  for (let i = 0; i < strip.length; i += 4) {
    if (strip[i] === br2r && strip[i + 1] === br2g && strip[i + 2] === br2b) brightStanchion++;
  }
  assert.equal(brightStanchion, 0, 'U02 floor channel uses recessed dark tones rather than raised bright brass');

  // U01 polish: burgundy runner starts below ladder threshold markers (y >= 62), and top copper pipe stops left of mute (x < 354).
  const u01Baked = bakeRoom(worldModule.getRoom(REAL, 'selenostat.u01', 'normal'), PALETTES.underground);
  const [rugR, rugG, rugB] = rgb('#2a191d');
  const thresholdBand = u01Baked.ground.getContext('2d').getImageData(50, 52, 28, 8).data;
  let rugUnderBeacons = 0;
  for (let i = 0; i < thresholdBand.length; i += 4) {
    if (thresholdBand[i] === rugR && thresholdBand[i + 1] === rugG && thresholdBand[i + 2] === rugB) rugUnderBeacons++;
  }
  assert.equal(rugUnderBeacons, 0, 'U01 burgundy runner does not sit underneath the ladder threshold cyan beacons');
  const [pipeR, pipeG, pipeB] = rgb('#b86c40');
  const muteZone = u01Baked.ground.getContext('2d').getImageData(354, 4, 28, 12).data;
  let pipeIntoMute = 0;
  for (let i = 0; i < muteZone.length; i += 4) {
    if (muteZone[i] === pipeR && muteZone[i + 1] === pipeG && muteZone[i + 2] === pipeB) pipeIntoMute++;
  }
  assert.equal(pipeIntoMute, 0, 'U01 top copper pipe terminates cleanly left of the HUD mute button');

  // Street enamel chord signs never overlap Cheryl's sprite box at either Rain Culvert or Whispering Cistern.
  const enamelCols = new Set(['#1f3a78', '#2f5096', '#14607a', '#8a5218'].map((h) => rgb(h).join()));
  for (const [label, x, y] of [['Upper Terraces culvert', 760, 104], ['Market Square cistern', 752, 520]]) {
    const state = stateIn('calavero.city', { phase: 'changed', x, y, tick: 1244 });
    const canvas = renderFrame('calavero.city', { phase: 'changed', x, y, tick: 1244 });
    const c = worldModule.cameraFor(state, REAL);
    const cherylBox = canvas.getContext('2d').getImageData(x - 8 - c.x, y - 23 - c.y, 16, 24).data;
    let overlap = 0;
    for (let i = 0; i < cherylBox.length; i += 4) {
      if (enamelCols.has(`${cherylBox[i]},${cherylBox[i + 1]},${cherylBox[i + 2]}`)) overlap++;
    }
    assert.equal(overlap, 0, `${label}: chord sign does not overlap Cheryl (${overlap} px)`);
  }

  // U07 pendulum bob has cyan rim highlight along its upper arc as well as its lower arc.
  const bob = cellOf('foucault_pendulum', 0, PALETTES.underground);
  const [l2, l3] = [rgb(PALETTES.underground.lunar[2]).join(), rgb(PALETTES.underground.lunar[3]).join()];
  let upperCyan = 0;
  for (let y = 7; y <= 14; y++) {
    for (let x = 5; x <= 31; x++) {
      const i = (y * bob.w + x) * 4;
      const key = `${bob.data[i]},${bob.data[i + 1]},${bob.data[i + 2]}`;
      if (bob.data[i + 3] === 255 && (key === l2 || key === l3)) upperCyan++;
    }
  }
  assert.ok(upperCyan >= 10, `U07 bob upper edge has ${upperCyan} cyan rim pixels`);
});

test('Upper Terraces cobbled lane stays fully walkable with zero collision changes', () => {
  const city = worldModule.getRoom(REAL, 'calavero.city', 'normal');
  const legend = CONTENT.tilesets[city.tileset];
  assert.equal(legend[city.legend.u].solid, false, 'cobbled lane tile is walkable');
  // Every cobbled tile on rows 5..14 stays walkable.
  for (let r = 5; r <= 14; r++) {
    assert.ok(city.ground[r].includes('u'), `row ${r} carries the cobbled lane`);
  }
  renderFrame('calavero.city', { phase: 'normal', x: 760, y: 104 });
  renderFrame('calavero.city', { phase: 'saved', x: 760, y: 104 });
});

// --- Pigeon-Hatted Widow upgrade & cast polish --------------------------------------
test('Widow portrait and sprite upgrade: expressive 16-bit craft and unmistakable silhouette separation from Vera', () => {
  clearPortraitCache();
  assert.ok(PORTRAITS.includes('widow'));
  assert.equal(portraitFor('calavero.widow'), 'widow');
  const widowPortrait = getPortrait('widow');
  assert.deepEqual([widowPortrait.width, widowPortrait.height], [PORTRAIT_SIZE, PORTRAIT_SIZE]);
  for (let i = 3; i < widowPortrait.data.length; i += 4) assert.equal(widowPortrait.data[i], 255, 'widow portrait opaque');
  // Richer expressive palette (plum cloak, straw hat, pigeons, silver hair, cameo brooch, lace jabot).
  const colors = new Set();
  for (let i = 0; i < widowPortrait.data.length; i += 4) {
    colors.add(`${widowPortrait.data[i]},${widowPortrait.data[i + 1]},${widowPortrait.data[i + 2]}`);
  }
  assert.ok(colors.size >= 24, `widow portrait uses rich 16-bit shading (${colors.size} colors)`);

  // Widow street sprite: all 4 directions, all 4 frames distinct on down (including idle pigeon flutter).
  for (const dir of ['down', 'up', 'left', 'right']) {
    const name = `npc_widow_${dir}`;
    assert.ok(SPRITES[name], name);
    assert.equal(SPRITES[name].frames, 4);
  }
  const downFrames = [0, 1, 2, 3].map((f) => Buffer.from(cellOf('npc_widow_down', f).data).toString('base64'));
  assert.equal(new Set(downFrames).size, 4, 'npc_widow_down has 4 distinct frames including idle');

  // Solid-black silhouette contrast: Widow is top-heavy (16px wide hat brim, <=10px narrow skirt);
  // Vera is bottom-heavy (narrower top, 16px wide bell skirt).
  const widow = cellOf('npc_widow_down', 0);
  const vera = cellOf('npc_vera_down', 0);
  const widowTop = Math.max(...[0, 1, 2, 3, 4, 5].map((y) => rowWidth(widow, y)));
  const widowHem = Math.max(...[20, 21, 22, 23].map((y) => rowWidth(widow, y)));
  const veraTop = Math.max(...[0, 1, 2, 3, 4, 5].map((y) => rowWidth(vera, y)));
  const veraHem = Math.max(...[20, 21, 22, 23].map((y) => rowWidth(vera, y)));
  assert.ok(widowTop === 16 && widowHem <= 10, `Widow top-heavy silhouette: top=${widowTop}, hem=${widowHem}`);
  assert.ok(veraHem === 16 && veraTop <= 12, `Vera bell-skirt silhouette: top=${veraTop}, hem=${veraHem}`);

  // Tommaso portrait has no stray white flour pixels floating in the outer brown backdrop.
  const tommaso = getPortrait('tommaso');
  const [wr, wg, wb] = rgb('#fffdf2');
  let strayWhite = 0;
  for (let y = 6; y < 28; y++) {
    for (const x of [4, 5, 6, 7, 8, 9, 40, 41, 42, 43, 44]) {
      const i = (y * PORTRAIT_SIZE + x) * 4;
      if (tommaso.data[i] === wr && tommaso.data[i + 1] === wg && tommaso.data[i + 2] === wb) strayWhite++;
    }
  }
  assert.equal(strayWhite, 0, 'no stray bright white flour pixels in Tommaso backdrop');

  // Bellini lamppost surprised mouth is clean and distinct from default Bellini.
  const bellini = getPortrait('bellini');
  const dodging = getPortrait('bellini_lamppost');
  let mouthDiff = 0;
  for (let y = 29; y <= 33; y++) {
    for (let x = 20; x <= 28; x++) {
      const i = (y * PORTRAIT_SIZE + x) * 4;
      if (bellini.data[i] !== dodging.data[i] || bellini.data[i + 1] !== dodging.data[i + 1] || bellini.data[i + 2] !== dodging.data[i + 2]) mouthDiff++;
    }
  }
  assert.ok(mouthDiff >= 10, `bellini_lamppost mouth differs cleanly (${mouthDiff} px)`);
});

// --- Global invariants: budget, zero crate fallbacks, ASCII, zero orphan pages -------
test('global invariants: budget <1500, zero crate fallbacks, strict printable ASCII, zero orphan trailing pages', () => {
  // Zero crate fallbacks across every room & phase in the real world.
  for (const roomId of Object.keys(CONTENT.rooms)) {
    for (const phase of ['normal', 'changed', 'saved']) {
      const room = worldModule.getRoom(REAL, roomId, phase);
      const state = stateIn(roomId, { phase });
      for (const entity of room.entities) {
        for (const p of propsFor(entity, state)) {
          if (p.sign) continue;
          assert.ok(SPRITES[p.name], `${roomId} (${phase}) ${entity.id} missing sprite ${p.name}`);
          assert.notEqual(p.name, 'crate', `${roomId} (${phase}) ${entity.id} fell back to crate`);
        }
      }
    }
  }

  // Render budget across key updated scenes.
  for (const [room, options] of [
    ['terrace.r00', { phase: 'normal', x: 120, y: 260 }],
    ['terrace.r00', { phase: 'saved', x: 120, y: 260 }],
    ['terrace.r00', { phase: 'saved', x: 232, y: 104 }],
    ['calavero.city', { phase: 'normal', x: 760, y: 104 }],
    ['calavero.city', { phase: 'changed', x: 752, y: 520 }],
    ['selenostat.u01', { phase: 'normal', x: 184, y: 72 }],
    ['selenostat.u02', { phase: 'changed', x: 232, y: 168 }],
    ['selenostat.u07', { phase: 'changed', x: 232, y: 208 }],
  ]) {
    renderFrame(room, options);
  }

  // Strict printable ASCII & zero orphan trailing dialog pages across all scripts and credits.
  const ascii = /^[\x20-\x7e]*$/;
  for (const [, text] of CREDITS) assert.match(text, ascii, `credit "${text}" must be printable ASCII`);
  const textW = layout.UI_LAYOUT.dialog.text.w;
  const maxLines = layout.UI_LAYOUT.dialog.lines;
  const checkSteps = (steps, ctx) => {
    for (const step of steps) {
      if (typeof step.say === 'string') {
        assert.match(step.say, ascii, `${ctx}: non-ASCII dialog "${step.say}"`);
        const lines = layout.wrapText(step.say, textW);
        assert.ok(lines.length > 0, `${ctx}: empty dialog`);
        for (let i = 0; i < lines.length; i += maxLines) {
          const page = lines.slice(i, i + maxLines);
          assert.ok(page.some((l) => l.trim().length > 0), `${ctx}: orphan empty page`);
        }
      }
      if (step.then) checkSteps(step.then, ctx);
      if (step.else) checkSteps(step.else, ctx);
      if (step.choose) for (const opt of step.choose) {
        if (typeof opt.label === 'string') assert.match(opt.label, ascii, `${ctx}: choice label`);
        if (opt.do) checkSteps(opt.do, ctx);
      }
    }
  };
  for (const [id, steps] of Object.entries(CONTENT.scripts)) checkSteps(steps, id);
});
