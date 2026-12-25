// "The Beacon's Eye": the view through the azimuth collimator (PZL-301, beam B). A round brass
// eyepiece slides along one long painting of the changed town, from the hillside to the open bay.
// Every rectangle that can be tapped comes from UI_LAYOUT.beaconsEye.
import { PALETTES, RAMPS, UI } from './palette.js';
import { brush, disc, dither, hash } from './tiles.js';
import { drawSprite, getSpriteAtlas } from './sprites.js';
import { BRASS, BRASS_DARK, BRASS_LIGHT, BRASS_MID, brassFrame, brassPlate, centredText, drawHints, drawStepBack } from './instrument.js';
import { VIEW_H, VIEW_W } from './surface.js';

const P = PALETTES.changed;
const [CYAN_DEEP, CYAN_DARK, CYAN, CYAN_LIGHT] = RAMPS.lunar;
// Redder than the town's silt, so that the cyan light cannot turn it into grass or water.
const [MUD_CRACK, MUD_DARK, MUD, MUD_LIGHT] = ['#2e1f24', '#4a3230', '#785042', '#a87452'];
const HILL = ['#6b2f33', '#9c4a3c', '#c4683f'];
const HORIZON = 62; // rows down the painting
const PLACES = ['Far Landward', 'Mid Landward', 'Harbor Horizon', 'Far Seaward'];
/** The three strokes of SEA-MARK III, either side of the middle: on the stone and on the bezel alike. */
const STROKES = [-7, -1, 5];

// --- The painting -------------------------------------------------------------------------

/** Column of the painting that each detent centres on. */
const landmark = (detent, { eye, spacing }) => (eye.w >> 1) + (detent - 1) * spacing;

function paintSky(ctx, w) {
  const sky = ['#241a38', '#3d2849', '#5e3859', '#8a4a58', '#b56357', '#e09a6b'];
  const b = brush(ctx);
  for (let y = 0; y <= HORIZON; y++) {
    for (let x = 0; x < w; x++) {
      const v = (y / HORIZON) * 5.2 + (dither(x, y) - 0.5) * 0.9;
      b(sky[Math.max(0, Math.min(5, Math.floor(v)))], x, y);
    }
  }
  for (let i = 0; i < w / 9; i++) b(i % 3 ? '#b56357' : '#ffe0b8', hash(i, 1) * w, hash(i, 2) * 26);
}

/** What the tide left when it did not come back: cracked mud, ruts and a few sorry puddles. */
function paintMud(ctx, from, w, h) {
  const b = brush(ctx);
  for (let y = HORIZON; y < h; y++) {
    for (let x = from; x < w; x++) {
      const v = 2.4 - (y - HORIZON) / 24 + (dither(x, y) - 0.5) * 0.7;
      b([MUD_DARK, MUD, MUD_LIGHT][Math.max(0, Math.min(2, Math.floor(v)))], x, y);
    }
  }
  b('#c4875f', from, HORIZON, w - from, 1);
  // Cracks wander toward the eye and fork, and the flats between them shine a little.
  for (let i = 0; i < (w - from) / 5; i++) {
    const depth = hash(i, 11);
    let x = from + hash(i, 12) * (w - from);
    const y = HORIZON + 4 + Math.floor(depth * (h - HORIZON - 8));
    const run = 3 + Math.floor(depth * 9);
    for (let j = 0; j < run; j++) {
      x += hash(i, j, 13) > 0.5 ? 2 : -1;
      b(MUD_CRACK, x, y + (j >> 1), 2, 1);
      if (j === run >> 1) b(MUD_CRACK, x - 4, y + (j >> 1) + 1, 4, 1);
    }
    if (i % 2) b('#c4906a', from + hash(i, 14) * (w - from), HORIZON + 2 + hash(i, 15) * (h - HORIZON - 4), 3 + depth * 4, 1);
  }
}

function paintHouse(b, x, y, w, h, wall, roof) {
  b(P.ink, x - 1, y - 1, w + 2, h + 1);
  b(wall[2], x, y, w, h);
  b(wall[1], x + w - 3, y, 3, h);
  b(P.ink, x - 3, y - 6, w + 6, 6);
  b(roof[2], x - 2, y - 5, w + 4, 4);
  b(roof[3], x - 2, y - 5, w + 4, 1);
  for (let i = 0; i < w + 4; i += 3) b(roof[1], x - 2 + i, y - 3, 1, 2);
  for (let i = 3; i + 4 < w; i += 8) {
    const lit = hash(x, i) > 0.45;
    b(P.ink, x + i, y + 4, 4, 5);
    b(lit ? '#f5c76b' : wall[0], x + i + 1, y + 5, 2, 3);
  }
}

function paintHillside(ctx, cx, h) {
  const b = brush(ctx);
  const ridge = (x) => Math.round(31 + Math.sin(x / 17) * 3 + Math.max(0, x - 78) * 0.72);
  for (const [x, y, w, tall] of [[2, 25, 17, 14], [27, 21, 14, 14], [48, 22, 20, 14], [78, 27, 15, 16]]) {
    paintHouse(b, x, y, w, tall, x % 4 ? P.ochre : P.stucco, P.roof);
  }
  for (let x = 0; x < 126; x++) {
    const top = ridge(x);
    b(P.ink, x, top - 1);
    for (let y = top; y < h; y++) {
      const v = 2.7 - (y - top) / 34 + (dither(x, y) - 0.5) * 0.8;
      b(HILL[Math.max(0, Math.min(2, Math.floor(v)))], x, y);
    }
  }
  // Dry-stone terraces with a little scrub on them.
  for (const y of [61, 84]) {
    for (let x = 0; x < 112; x += 9) {
      if (ridge(x) > y - 6) continue;
      b(P.stone[0], x, y, 9, 5);
      b(P.stone[2], x, y, 8, 4);
      b(P.stone[3], x, y, 8, 1);
      if (hash(x, y) > 0.6) b(P.scrub[2], x + 2, y - 2, 4, 2);
    }
  }
  for (const x of [cx - 37, cx + 35]) {
    b(P.ink, x - 1, 27, 4, 58);
    b(P.wood[2], x, 28, 2, 57);
    b(P.wood[3], x, 28, 1, 57);
  }
}

const QUAY = 75;

function paintHarbor(ctx, cx, h) {
  const b = brush(ctx);
  const walls = [P.stucco, P.rose, P.ochre, P.seaGlass];
  // The quayside narrows the horizon to a slot of bay on the seaward side.
  [[-62, 40, 21], [-37, 31, 23], [-9, 37, 18], [14, 28, 20], [39, 41, 17]].forEach(([x, y, w], i) =>
    paintHouse(b, cx + x, y, w, QUAY - y, walls[i % 4], i % 2 ? P.roof : P.roofOchre));
  b(P.ink, cx + 22, 15, 6, 8);
  b(P.stone[2], cx + 23, 16, 4, 7);
  b(P.ink, cx - 70, QUAY - 1, 140, h - QUAY + 1);
  for (let y = QUAY, row = 0; y < h; y += 7, row++) {
    for (let x = cx - 70 - (row % 2) * 7; x < cx + 69; x += 14) {
      const left = Math.max(x, cx - 70);
      b(P.stone[row ? 1 : 2], left, y, Math.min(13, cx + 69 - left), 6);
      b(P.stone[row ? 2 : 3], left, y, Math.min(13, cx + 69 - left), 1);
    }
  }
}

/** The barricade goes over the feet of whoever is sheltering behind it. */
function drawBarricade(b, cx) {
  for (const x of [-34, 32]) {
    b(P.ink, cx + x - 1, 71, 5, 21);
    b(P.wood[2], cx + x, 72, 3, 19);
  }
  b(P.ink, cx - 41, 76, 84, 9);
  b('#f0d9a6', cx - 40, 77, 82, 7);
  for (let i = 0; i < 82; i += 14) {
    for (let y = 0; y < 7; y++) b('#c44334', cx - 40 + Math.max(0, i - y + 3), 77 + y, Math.min(7, 82 - i + y - 3), 1);
  }
}

function paintSeaMark(ctx, cx) {
  const b = brush(ctx);
  // A fishing boat, sitting down.
  const boat = cx - 38;
  for (let i = 0; i < 6; i++) b(i ? P.wood[1] : P.wood[3], boat - 13 + i, 69 + i, 25 - i * 2, 1);
  b(P.ink, boat - 8, 75, 14, 1);
  b(P.wood[3], boat + 3, 52, 1, 17);
  b(P.stone[2], boat + 4, 54, 6, 4);
  // Fish bones and an anchor nobody can explain away.
  b('#d8cdb4', cx + 27, 80, 9, 1);
  for (const x of [29, 31, 33]) b('#d8cdb4', cx + x, 79, 1, 3);
  b('#d8cdb4', cx + 36, 79, 3, 3);
  b(P.iron[0], cx + 40, 68, 2, 9);
  b(P.iron[0], cx + 37, 70, 8, 1);
  b(P.iron[0], cx + 36, 75, 10, 2);
  // The stone itself, on the footing that used to be under twelve feet of water.
  for (const [half, y, rows] of [[24, 87, 6], [19, 82, 6], [15, 77, 6]]) {
    b(P.ink, cx - half - 1, y - 1, half * 2 + 2, rows + 2);
    b(P.stone[1], cx - half, y, half * 2, rows);
    b(P.stone[2], cx - half, y, half * 2, 2);
    b(P.stone[0], cx + half - 6, y, 6, rows);
  }
  b(P.ink, cx - 14, 24, 28, 54);
  b('#c9a68c', cx - 13, 25, 26, 52);
  b('#ecd0ae', cx - 13, 25, 4, 52);
  b('#8f6670', cx + 8, 25, 5, 52);
  b(P.ink, cx - 17, 18, 34, 8);
  b('#ecd0ae', cx - 16, 19, 32, 3);
  b('#b98c80', cx - 16, 22, 32, 3);
  b(P.ink, cx - 11, 13, 22, 5);
  b('#c9a68c', cx - 10, 14, 20, 4);
  // The old waterline, with weed still hanging from it.
  for (let x = -13; x < 13; x++) {
    b('#3c4a40', cx + x, 66 + Math.floor(hash(x, 5) * 2), 1, 11 - Math.floor(hash(x, 9) * 4));
    if (hash(x, 3) > 0.6) b('#6f7d56', cx + x, 67, 1, 4);
  }
  for (const x of STROKES) {
    b('#ecd0ae', cx + x - 1, 38, 4, 25);
    b('#1c1428', cx + x, 38, 2, 24);
  }
}

function paintOffing(ctx, cx) {
  const b = brush(ctx);
  // The last of the pier, on legs that have never been seen before.
  for (const x of [-54, -40, -26]) {
    b(P.ink, cx + x - 1, 66, 5, 27);
    b(P.wood[1], cx + x, 66, 3, 26);
    b('#3c4a40', cx + x, 80, 3, 9);
  }
  b(P.ink, cx - 62, 62, 45, 6);
  b(P.wood[3], cx - 62, 63, 44, 2);
  b(P.wood[1], cx - 62, 65, 44, 2);
  b(P.ink, cx - 23, 52, 3, 11);
  b(P.ink, cx - 25, 47, 7, 6);
  b('#f5c76b', cx - 23, 48, 3, 4);
}

function paintPanorama(ctx, layout) {
  const { w, h } = panoramaSize(layout);
  const at = (detent) => landmark(detent, layout);
  paintSky(ctx, w);
  paintMud(ctx, 100, w, h);
  paintHillside(ctx, at(1), h);
  paintHarbor(ctx, at(2), h);
  paintSeaMark(ctx, at(3));
  paintOffing(ctx, at(4));
}

const panoramaSize = ({ eye, spacing }) => ({ w: eye.w + spacing * 3, h: eye.h });

// --- What moves in it ---------------------------------------------------------------------

/** One sheet on the line: straight along the rope, and rippling below it like a curtain. */
function drawSheet(b, x, y, w, h, [dark, mid, light], tick, seed) {
  for (let i = 0; i < w; i++) {
    const fold = (i + seed) % 5;
    const sway = Math.round(Math.sin(tick / 9 + (i + seed) / 3) * 1.4);
    b(P.ink, x + i, y - 1, 1, h + sway + 3);
    b(fold === 0 ? dark : fold < 3 ? light : mid, x + i, y, 1, h + sway + 1);
    b(CYAN_LIGHT, x + i, y + h + sway, 1, 1);
  }
  b(P.ink, x - 1, y - 1, 1, h + 2);
  b(P.ink, x + w, y - 1, 1, h + 2);
  for (const peg of [1, w - 3]) b(BRASS_LIGHT, x + peg, y - 2, 2, 3);
}

const LINEN = ['#b48a94', '#e0c4b4', '#fff3d6'];
const ROSE = ['#8a2f3c', '#c9524e', '#f29a80'];
const TEAL = ['#1d5c6a', '#3a94a0', '#8fd8d8'];
const GOLD = ['#8f5c2c', '#d99a42', '#ffd980'];

function drawLaundry(b, sprites, ctx, x0, cx, tick) {
  const rope = (y) => { for (let i = -35; i < 36; i++) b('#e8d6bc', cx + i, y + Math.round((1 - (i / 36) ** 2) * 2)); };
  rope(32);
  drawSheet(b, cx - 32, 34, 15, 19, ROSE, tick, 0);
  drawSheet(b, cx - 13, 35, 23, 16, LINEN, tick, 2);
  drawSheet(b, cx + 14, 34, 16, 19, ROSE, tick, 4);
  rope(60);
  drawSheet(b, cx - 31, 62, 12, 14, TEAL, tick, 1);
  drawSheet(b, cx + 9, 63, 9, 12, GOLD, tick, 3);
  drawSheet(b, cx + 22, 62, 10, 14, LINEN, tick, 0);
  drawSprite(ctx, sprites, 'npc_laundry_auntie', x0 + cx - 8, 87, Math.floor(tick / 30) % 2 ? 3 : 0);
}

function drawAudience(b, sprites, ctx, x0, cx, tick) {
  // Inspector Bellini: one hand to his brow against the glare, and the other writing it up.
  const [bx, by] = [cx - 23, 56];
  drawSprite(ctx, sprites, 'npc_bellini', x0 + bx + 8, by + 23, 0);
  for (let i = 0; i < 4; i++) {
    b(P.ink, bx - 2 - (i >> 1), by + 13 - i * 2, 4, 3);
    b('#dfc394', bx - 1 - (i >> 1), by + 13 - i * 2, 2, 2);
  }
  b(P.ink, bx - 3, by + 4, 9, 3);
  b('#ffc9a0', bx - 2, by + 5, 8, 2);
  const pen = Math.floor(tick / 5) % 3;
  b(P.ink, bx + 11, by + 10, 9, 10);
  b('#fff3d6', bx + 12, by + 11, 7, 8);
  for (const y of [13, 15]) b('#a84228', bx + 13, by + y, 5, 1);
  b('#a84228', bx + 13, by + 17, 1 + pen, 1);
  for (let i = 0; i < 4; i++) b(i ? '#f5c76b' : P.ink, bx + 14 + pen + i, by + 17 - i, 1, 1);
  b('#ffc9a0', bx + 17 + pen, by + 14, 3, 2);

  // The tourist takes it for the second act, and applauds.
  const [tx, ty] = [cx + 9, 56];
  drawSprite(ctx, sprites, 'npc_tourist', x0 + tx + 8, ty + 23, 0);
  const apart = Math.floor(tick / 7) % 2 ? 3 : 0;
  for (const [x, w] of [[1 - apart, 6], [9 + apart, 6]]) {
    b(P.ink, tx + x - 1, ty + 12, w + 2, 5);
    b('#f0907c', tx + x, ty + 13, w, 3);
  }
  if (!apart) {
    for (const [x, y] of [[-3, 9], [17, 9], [-4, 14], [18, 14]]) b(UI.cursor, tx + x, ty + y, 2, 1);
  }
  drawBarricade(b, cx);
}

/** Mid-flap, wings right up or right down, and one very round eye. */
function drawPigeon(b, x, y, up) {
  b(P.ink, x - 1, y - 1, 15, 7);
  b(P.ink, x + 13, y, 4, 4);
  b(P.ink, x - 5, y - 5, 7, 7);
  b('#c9ccdc', x, y, 13, 5);
  b('#8f94ae', x, y + 4, 13, 1);
  b('#6d7390', x + 13, y + 1, 3, 2);
  b('#7f9aa0', x - 4, y - 4, 5, 6);
  b('#ffffff', x - 4, y - 3, 3, 3);
  b(P.ink, x - 3, y - 2);
  b('#f29f38', x - 8, y - 1, 3, 2);
  for (let i = 0; i < 9; i++) {
    const wy = up ? y - i : y + 3 + i;
    b(P.ink, x + 2 + (i >> 1), wy + (up ? -1 : 1), 9 - (i >> 1), 1);
    b(P.ink, x + 1 + (i >> 1), wy, 11 - i + (i >> 1), 1);
    b(i > 6 ? '#6d7390' : i > 4 ? '#a9aec4' : '#f4f5fa', x + 2 + (i >> 1), wy, 9 - i + (i >> 1), 1);
  }
}

function drawCloud(b, ctx, x0, cx, tick) {
  const lumps = [[-17, 3, 11, 9], [-6, -5, 13, 13], [9, -2, 12, 11], [20, 4, 9, 7], [2, 5, 24, 8]];
  const bob = Math.round(Math.sin(tick / 40));
  const y0 = 54 + bob;
  for (const [x, y, rx, ry] of lumps) disc(ctx, x0 + cx + x, y0 + y, rx + 1, ry + 1, '#3d2849');
  for (const [x, y, rx, ry] of lumps) disc(ctx, x0 + cx + x, y0 + y, rx, ry, '#a86c80');
  for (const [x, y, rx, ry] of lumps) disc(ctx, x0 + cx + x - 1, y0 + y - 2, rx - 2, ry - 2, '#f0c0a8');
  // Two flat eyes, one enormous frown.
  for (const side of [-1, 1]) {
    const ex = cx + 1 + side * 8;
    b('#fff3d6', ex - 3, y0 - 1, 6, 5);
    b('#1c1428', ex - 1 - side, y0 + 1, 3, 3);
    for (let i = 0; i < 9; i++) b('#3d2849', ex + (i - 4) * side, y0 - 3 - (i >> 1) + 1, 1, 3);
  }
  for (let i = -5; i <= 5; i++) b('#3d2849', cx + 1 + i, y0 + 7 + (Math.abs(i) >> 1), 1, 2);
  // Steam, in short irritated puffs.
  if (tick % 60 < 40) {
    const rise = Math.floor((tick % 60) / 10);
    b('#fff3d6', cx + 27 + rise, y0 - 9 - rise, 4, 2);
    b('#fff3d6', cx - 28 - rise, y0 - 6 - rise, 4, 2);
  }
}

function drawStartled(b, ctx, x0, cx, tick) {
  drawCloud(b, ctx, x0, cx, tick);
  [[-24, 25, 0], [13, 23, 5], [12, 77, 9]].forEach(([x, y, phase]) => {
    const beat = Math.floor((tick + phase) / 6);
    drawPigeon(b, cx + x, y + (beat % 2), beat % 2 === 0);
    for (const i of [0, 1]) b(UI.cursor, cx + x - 3 - i * 4, y - 10 + i, 2, 3);
  });
}

// --- The light ------------------------------------------------------------------------------

function drawSpotlight(ctx, { x, y }, shine) {
  // The dusk falls away outside the beam, and the beam itself is a pale wash over what it finds.
  const outer = 38;
  ctx.fillStyle = 'rgba(20,12,40,0.40)';
  for (let row = -52; row < 52; row++) {
    const half = Math.abs(row) < outer ? Math.round(Math.sqrt(outer ** 2 - (row + 0.5) ** 2)) : 0;
    ctx.fillRect(x - 52, y + row, 52 - half, 1);
    ctx.fillRect(x + half, y + row, 52 - half, 1);
  }
  disc(ctx, x, y, outer, outer, 'rgba(78,216,230,0.10)');
  disc(ctx, x, y, outer - 6, outer - 6, `rgba(196,251,255,${shine ? 0.2 : 0.1})`);

  const b = brush(ctx, x, y);
  const line = (color, d) => {
    for (const s of [-1, 1]) {
      b(color, s < 0 ? -50 : 28, -1 + d, 22, 2 - d);
      b(color, -1 + d, s < 0 ? -50 : 28, 2 - d, 22);
    }
  };
  line('rgba(20,74,92,0.8)', 0);
  line(CYAN_LIGHT, 1);
  for (const at of [-44, -38, 38, 44]) {
    b(CYAN_LIGHT, at, -3, 1, 6);
    b(CYAN_LIGHT, -3, at, 6, 1);
  }
  // Four corners hold whatever is in the middle.
  const reach = shine ? 20 : 29;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const [cx, cy] = [sx < 0 ? -reach : reach - 1, sy < 0 ? -reach : reach - 1];
      b(CYAN_LIGHT, sx < 0 ? cx : cx - 5, cy, 6, 1);
      b(CYAN_LIGHT, cx, sy < 0 ? cy : cy - 5, 1, 6);
    }
  }
}

/** Light running down the three strokes once the mark and the bezel agree. */
function drawLockIn(ctx, { x, y }, tick, locked) {
  const b = brush(ctx, x, y);
  for (const stroke of STROKES) {
    b(CYAN_DARK, stroke, -14, 2, 24);
    const run = Math.floor(tick / 2) % 24;
    for (let i = 0; i < 9; i++) b(i < 4 ? CYAN_LIGHT : CYAN, stroke, -14 + ((run + i) % 24), 2, 1);
  }
  const ring = locked ? 4 : 2;
  for (let i = 0; i < 8 * ring; i++) {
    const a = (i / (8 * ring)) * Math.PI * 2 + Math.floor(tick / 6) * 0.1;
    const r = 27 + (i % ring) * 5;
    if ((i + Math.floor(tick / 6)) % 3) b(CYAN_LIGHT, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r));
  }
}

// --- The instrument --------------------------------------------------------------------------

const centre = ({ x, y, w, h }) => ({ x: x + (w >> 1), y: y + (h >> 1) });

function paintWheel(ctx, { x, y }) {
  disc(ctx, x, y, 25, 25, UI.outline);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    disc(ctx, x + Math.cos(a) * 22, y + Math.sin(a) * 22, 3, 3, i % 2 ? BRASS_MID : BRASS);
  }
  disc(ctx, x, y, 21, 21, BRASS_MID);
  disc(ctx, x - 1, y - 1, 19, 19, BRASS);
  disc(ctx, x, y, 17, 17, BRASS_DARK);
  disc(ctx, x, y, 16, 16, '#2c1d1c');
}

function paintInstrument(ctx, layout) {
  const { eye, left, right, scale, plaque } = layout;
  const b = brush(ctx);
  // Dark brass, worn lighter where the light from the shutter falls on it.
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const v = 2.5 - y / 90 - Math.abs(x - 150) / 230 + (dither(x, y >> 1) - 0.5) * 0.5;
      b(['#1d1418', '#2a1c1a', '#38261d'][Math.max(0, Math.min(2, Math.floor(v)))], x, y);
    }
  }
  brassFrame(ctx, { x: 3, y: 3, w: 378, h: 128 }, ['ne']); // mute has that corner
  brassFrame(ctx, { x: 3, y: 134, w: 378, h: 66 }, ['sw']); // and Step back that one
  const at = centre(eye);
  const r = eye.w >> 1;
  for (const [d, color] of [[12, UI.outline], [11, BRASS_DARK], [10, BRASS], [8, BRASS_MID], [3, BRASS_DARK], [1, UI.outline]]) {
    disc(ctx, at.x, at.y, r + d, r + d, color);
  }
  // One polished arc, upper left.
  for (let i = 0; i < 90; i++) {
    const a = Math.PI * (1.03 + (i / 90) * 0.38);
    b(BRASS_LIGHT, at.x + Math.cos(a) * (r + 9), at.y + Math.sin(a) * (r + 9), 2, 1);
  }
  for (const side of [left, right]) paintWheel(ctx, side.wheel);
  centredText(ctx, 'LANDWARD', left.wheel.x, left.wheel.y + 32, BRASS);
  centredText(ctx, 'SEAWARD', right.wheel.x, right.wheel.y + 32, BRASS);

  // The hole, a row at a time.
  for (let row = -r; row < r; row++) {
    const half = Math.round(Math.sqrt(r ** 2 - (row + 0.5) ** 2));
    ctx.clearRect(at.x - half, at.y + row, half * 2, 1);
  }
  brassPlate(ctx, scale);
  brassPlate(ctx, plaque);
}

/** The hint strip, for whichever hand is on the controls. */
export const hintFor = (isPointer = false) => (isPointer
  ? 'Tap a wheel: turn   Tap the glass: lock' : 'Arrows / wheels: turn   Z / glass: lock   Esc: step back');

function drawInstrument(ctx, layout, { detent, tick, aligned, resting, isPointer }) {
  const { eye, left, right, scale, plaque } = layout;
  const at = centre(eye);
  const b = brush(ctx);
  // Three ticks, cut to the same gauge as whatever they are meant to be lined up with.
  for (const stroke of STROKES) {
    b(UI.outline, at.x + stroke - 1, eye.y - 11, 4, 12);
    b(aligned ? CYAN_LIGHT : BRASS_LIGHT, at.x + stroke, eye.y - 10, 2, 10);
  }

  for (const [{ wheel }, dir, enabled] of [[left, -1, !resting && detent > 1], [right, 1, !resting && detent < 4]]) {
    const nudge = enabled && Math.floor(tick / 24) % 2 ? dir : 0;
    const color = enabled ? UI.cursor : '#6b4a35';
    for (let i = 0; i < 9; i++) b(color, wheel.x + nudge + dir * (7 - i) - (dir < 0 ? 0 : 1), wheel.y - i, 1, i * 2 + 1);
    if (enabled) b(color, wheel.x + nudge + (dir < 0 ? 2 : -8), wheel.y - 2, 6, 5);
  }

  const step = scale.w / 4;
  for (let n = 1; n <= 4; n++) {
    const cx = scale.x + step * (n - 1) + (step >> 1);
    if (n === detent) b(CYAN_DEEP, cx - 7, scale.y + 2, 14, scale.h - 4);
    centredText(ctx, String(n), cx, scale.y + 3, n === detent ? CYAN_LIGHT : BRASS);
  }

  centredText(ctx, `Detent ${detent} - ${PLACES[detent - 1]}`, plaque.x + (plaque.w >> 1), plaque.y + 6, aligned ? CYAN_LIGHT : UI.text);
  if (resting) return;
  drawStepBack(ctx);
  drawHints(ctx, hintFor(isPointer));
}

/**
 * Draw the whole close-up. `view` is { detent, pan, tick, locked, resting, isPointer }: `resting` is for the
 * lines Nina shouts up the tube, when nothing can be turned. `plate` keeps the still parts.
 */
export function drawBeaconsEye(ctx, { detent, pan, tick, locked = false, resting = false, isPointer = false }, layout, plate) {
  const { eye, spacing } = layout;
  const { w, h } = panoramaSize(layout);
  const painting = plate('beacons_eye:view', w, h, (to) => paintPanorama(to, layout));
  const instrument = plate('beacons_eye:brass', VIEW_W, VIEW_H, (to) => paintInstrument(to, layout));
  const settled = pan === (detent - 1) * spacing;
  const aligned = detent === 3 && settled;

  ctx.save();
  ctx.beginPath();
  ctx.rect(eye.x, eye.y, eye.w, eye.h);
  ctx.clip();
  ctx.drawImage(painting, pan, 0, eye.w, eye.h, eye.x, eye.y, eye.w, eye.h);
  // From here on, x counts from the left of the painting and y from the top of the glass.
  ctx.translate(0, eye.y);
  const x0 = eye.x - pan;
  const b = brush(ctx, x0, 0);
  const sprites = getSpriteAtlas(P);
  const inView = (n) => Math.abs((n - 1) * spacing - pan) < eye.w;
  if (inView(1)) drawLaundry(b, sprites, ctx, x0, landmark(1, layout), tick);
  if (inView(2)) drawAudience(b, sprites, ctx, x0, landmark(2, layout), tick);
  if (inView(4)) drawStartled(b, ctx, x0, landmark(4, layout), tick);
  ctx.translate(0, -eye.y);
  const at = centre(eye);
  drawSpotlight(ctx, at, aligned);
  if (aligned) drawLockIn(ctx, at, tick, locked);
  ctx.restore();

  ctx.drawImage(instrument, 0, 0);
  drawInstrument(ctx, layout, { detent, tick, aligned, resting, isPointer });
}
