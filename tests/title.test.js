import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas } from '../tools/pixel-canvas.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { drawTitle } from '../src/gfx/title.js';
import { drawText, measureText } from '../src/gfx/font.js';

setCanvasFactory(createPixelCanvas);

const render = (tick) => {
  const s = createSurface(VIEW_W, VIEW_H);
  drawTitle(s.ctx, tick);
  return s.canvas.data;
};

test('the title fills the screen, repeats exactly for a tick, and animates', () => {
  const a = render(0);
  for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255);
  assert.deepEqual(render(0), a);
  assert.notDeepEqual(render(120), a);
});

test('every printable character has a glyph, and measureText matches drawText', () => {
  const s = createSurface(16, 10);
  for (let code = 33; code < 127; code++) {
    const ch = String.fromCharCode(code);
    s.ctx.clearRect(0, 0, 16, 10);
    const end = drawText(s.ctx, ch, 0, 0, '#ffffff');
    assert.equal(end - 1, measureText(ch), ch);
    assert.ok(s.canvas.data.some((v) => v), `${ch} is blank`);
  }
  assert.equal(measureText(''), 0);
});
