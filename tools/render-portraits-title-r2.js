// Render Art Direction Round 2 proof PNGs for #39 (portraits) and #43 (title/credits skyline) at 1x.
//   node tools/render-portraits-title-r2.js [--scale n]
import { pathToFileURL } from 'node:url';
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { VIEW_W, VIEW_H, createSurface, setCanvasFactory } from '../src/gfx/surface.js';
import { PORTRAIT_SIZE, drawPortrait } from '../src/gfx/portraits.js';
import { drawTitle, drawCalaveroSkyline, WATER_PULSE_PERIOD } from '../src/gfx/title.js';
import { titleMenu } from '../src/gfx/ui.js';
import { drawText } from '../src/gfx/font.js';

const PORTRAIT_PAIRS = [
  ['Ferryman', 'ferryman', 'ferryman_awake'],
  ['Bellini', 'bellini', 'bellini_lamppost'],
  ['Tommaso', 'tommaso', 'tommaso_loaves'],
  ['Aldo', 'aldo', 'aldo_stamp'],
  ['Nina', 'nina', 'nina_grin'],
  ['Vera', 'vera', 'vera_fog'],
  ['Postman', 'postman', 'postman_relaxed'],
  ['Tavern-Keeper', 'tavern_keeper', 'tavern_keeper_relaxed'],
];

function renderPortraitPairs() {
  const cols = 2;
  const rows = Math.ceil(PORTRAIT_PAIRS.length / cols);
  const pad = 8;
  const pairGap = 6;
  const cellW = PORTRAIT_SIZE * 2 + pairGap + 12;
  const cellH = PORTRAIT_SIZE + 20;
  const w = pad * 2 + cols * cellW + (cols - 1) * pad;
  const h = pad * 2 + rows * cellH + (rows - 1) * pad;
  const s = createSurface(w, h);
  const { ctx } = s;

  ctx.fillStyle = '#120d20';
  ctx.fillRect(0, 0, w, h);

  PORTRAIT_PAIRS.forEach(([label, base, alt], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (cellW + pad);
    const y = pad + row * (cellH + pad);

    // Panel backdrop
    ctx.fillStyle = '#241c4c';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.fillStyle = '#7a5828';
    ctx.fillRect(x, y, cellW, 1);
    ctx.fillRect(x, y + cellH - 1, cellW, 1);
    ctx.fillRect(x, y, 1, cellH);
    ctx.fillRect(x + cellW - 1, y, 1, cellH);

    drawText(ctx, label, x + 6, y + 4, '#f5c76b');

    const py = y + 14;
    const lx = x + 6;
    const rx = lx + PORTRAIT_SIZE + pairGap;
    for (const px of [lx, rx]) {
      ctx.fillStyle = '#120d20';
      ctx.fillRect(px - 1, py - 1, PORTRAIT_SIZE + 2, PORTRAIT_SIZE + 2);
    }
    drawPortrait(ctx, base, lx, py);
    drawPortrait(ctx, alt, rx, py);
  });
  return s.canvas;
}

function renderTitleFrame({ hasSave = false, cursor = 0, tick = 120 } = {}) {
  const s = createSurface(VIEW_W, VIEW_H);
  const menu = titleMenu({ ui: { hasSave, titleCursor: cursor } });
  drawTitle(s.ctx, tick, menu);
  return s.canvas;
}

function renderCreditsSkylineStrip() {
  const w = VIEW_W;
  const h = 90;
  const s = createSurface(w, h);
  const { ctx } = s;
  ctx.fillStyle = '#121a40';
  ctx.fillRect(0, 0, w, h);
  drawCalaveroSkyline(ctx, { x: 0, y: 0, w, h, tick: 120, palette: 'night' });
  return s.canvas;
}

function main() {
  setCanvasFactory(createPixelCanvas);
  const args = process.argv.slice(2);
  const scale = args[0] === '--scale' ? Number(args[1]) || 1 : 1;
  const outputs = [
    ['out/r2-portraits-pairs.png', renderPortraitPairs()],
    ['out/r2-title-nosave.png', renderTitleFrame({ hasSave: false, cursor: 0, tick: 120 })],
    ['out/r2-title-save.png', renderTitleFrame({ hasSave: true, cursor: 1, tick: 120 })],
    ['out/r2-title-pulse.png', renderTitleFrame({ hasSave: true, cursor: 1, tick: WATER_PULSE_PERIOD + 28 })],
    ['out/r2-skyline-credits.png', renderCreditsSkylineStrip()],
  ];
  for (const [file, canvas] of outputs) console.log(writePNG(file, canvas, scale));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
