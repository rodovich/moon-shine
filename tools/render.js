// Render a game view to a PNG for visual inspection.
//   node tools/render.js <view> [output.png] [scale] [tick]
// Add a view by adding an entry to VIEWS.
import { createPixelCanvas } from './pixel-canvas.js';
import { writePNG } from './png-writer.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { drawTitle } from '../src/gfx/title.js';
import { drawText, LINE_HEIGHT } from '../src/gfx/font.js';
import { PORTRAITS, drawPortrait } from '../src/gfx/portraits.js';
import { getTileAtlas } from '../src/gfx/tiles.js';
import { PALETTES } from '../src/gfx/palette.js';

setCanvasFactory(createPixelCanvas);

const VIEWS = {
  title(tick) {
    const s = createSurface(VIEW_W, VIEW_H);
    drawTitle(s.ctx, tick);
    return s.canvas;
  },
  font() {
    const s = createSurface(200, 90);
    s.ctx.fillStyle = '#241c4c';
    s.ctx.fillRect(0, 0, s.width, s.height);
    const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
    const lines = [...ascii.match(/.{1,24}/g), 'The quick brown fox jumps over', 'the lazy dog. "Really?" (Yes; 100%!)'];
    lines.forEach((line, i) => drawText(s.ctx, line, 6, 6 + i * (LINE_HEIGHT + 2), '#fff3c9'));
    return s.canvas;
  },
  portraits() {
    const cols = 6;
    const rows = Math.ceil(PORTRAITS.length / cols);
    const s = createSurface(cols * 54 + 6, rows * 54 + 6);
    s.ctx.fillStyle = '#1b1638';
    s.ctx.fillRect(0, 0, s.width, s.height);
    PORTRAITS.forEach((name, i) => drawPortrait(s.ctx, name, 6 + (i % cols) * 54, 6 + Math.floor(i / cols) * 54));
    return s.canvas;
  },
  'tiles-city'() {
    return getTileAtlas(PALETTES.surface).canvas;
  },
  'tiles-selenostat'() {
    return getTileAtlas(PALETTES.underground).canvas;
  },
};

const [view, out = `out/${view}.png`, scale = '3', tick = '0'] = process.argv.slice(2);
if (!Object.hasOwn(VIEWS, view ?? '')) {
  console.error(`Usage: node tools/render.js <${Object.keys(VIEWS).join('|')}> [output.png] [scale] [tick]`);
  process.exit(1);
}
console.log(writePNG(out, VIEWS[view](Number(tick)), Number(scale)));
