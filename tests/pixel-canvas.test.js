import test from 'node:test';
import assert from 'node:assert/strict';
import { createPixelCanvas, parseColor } from '../tools/pixel-canvas.js';

const RED = [255, 0, 0, 255];
const GREEN = [0, 255, 0, 255];
const BLUE = [0, 0, 255, 255];
const CLEAR = [0, 0, 0, 0];

function make(w, h) {
  const canvas = createPixelCanvas(w, h);
  const at = (x, y) => [...canvas.data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];
  return { canvas, ctx: canvas.getContext('2d'), at };
}

/** A 2x1 image: red then green. */
function redGreen() {
  const s = make(2, 1);
  s.ctx.fillStyle = '#f00';
  s.ctx.fillRect(0, 0, 1, 1);
  s.ctx.fillStyle = '#0f0';
  s.ctx.fillRect(1, 0, 1, 1);
  return s;
}

test('parses the supported colour formats and rejects others', () => {
  assert.deepEqual(parseColor('#f80'), [255, 136, 0, 255]);
  assert.deepEqual(parseColor('#f808'), [255, 136, 0, 136]);
  assert.deepEqual(parseColor('#01020304'), [1, 2, 3, 4]);
  assert.deepEqual(parseColor('rgb(1, 2, 3)'), [1, 2, 3, 255]);
  assert.deepEqual(parseColor('rgba(1,2,3,0.5)'), [1, 2, 3, 128]);
  assert.throws(() => parseColor('rebeccapurple'), /unsupported colour/);
});

test('fillRect clips to the canvas and clearRect erases', () => {
  const { ctx, at } = make(4, 4);
  ctx.fillStyle = '#ff0000';
  ctx.fillRect(-5, -5, 7, 7);
  assert.deepEqual(at(1, 1), RED);
  assert.deepEqual(at(2, 1), CLEAR);
  ctx.clearRect(0, 0, 1, 4);
  assert.deepEqual(at(0, 0), CLEAR);
  assert.deepEqual(at(1, 0), RED);
});

test('globalAlpha blends over opaque and transparent pixels', () => {
  const { ctx, at } = make(2, 1);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1, 1);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 2, 1);
  assert.deepEqual(at(0, 0), [128, 128, 128, 255]);
  assert.deepEqual(at(1, 0), [255, 255, 255, 128]);
});

test('save and restore cover styles, alpha, transform, clip and composite', () => {
  const { ctx, at } = make(4, 1);
  ctx.fillStyle = '#ff0000';
  ctx.save();
  ctx.fillStyle = '#0000ff';
  ctx.globalAlpha = 0.25;
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(2, 0);
  ctx.beginPath();
  ctx.rect(0, 0, 1, 1);
  ctx.clip();
  ctx.restore();
  assert.equal(ctx.globalAlpha, 1);
  assert.equal(ctx.globalCompositeOperation, 'source-over');
  ctx.fillRect(0, 0, 4, 1);
  for (let x = 0; x < 4; x++) assert.deepEqual(at(x, 0), RED);
});

test('drawImage: plain, cropped, scaled and flipped', () => {
  const src = redGreen();
  const { ctx, at } = make(8, 4);
  ctx.drawImage(src.canvas, 1, 0);
  assert.deepEqual([at(0, 0), at(1, 0), at(2, 0), at(3, 0)], [CLEAR, RED, GREEN, CLEAR]);
  ctx.drawImage(src.canvas, 1, 0, 1, 1, 0, 1, 2, 1);
  assert.deepEqual([at(0, 1), at(1, 1), at(2, 1)], [GREEN, GREEN, CLEAR]);
  ctx.drawImage(src.canvas, 0, 2, 4, 1);
  assert.deepEqual([at(0, 2), at(1, 2), at(2, 2), at(3, 2)], [RED, RED, GREEN, GREEN]);
  // The usual sprite flip: translate to the right edge, then mirror.
  ctx.save();
  ctx.translate(4, 3);
  ctx.scale(-1, 1);
  ctx.drawImage(src.canvas, 0, 0);
  ctx.restore();
  assert.deepEqual([at(1, 3), at(2, 3), at(3, 3), at(4, 3)], [CLEAR, GREEN, RED, CLEAR]);
});

test('drawImage keeps transparent source pixels and honours globalAlpha', () => {
  const src = make(2, 1);
  src.ctx.fillStyle = '#fff';
  src.ctx.fillRect(0, 0, 1, 1);
  const { ctx, at } = make(2, 1);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 2, 1);
  ctx.globalAlpha = 0.5;
  ctx.drawImage(src.canvas, 0, 0);
  assert.deepEqual(at(0, 0), [128, 128, 128, 255]);
  assert.deepEqual(at(1, 0), [0, 0, 0, 255]);
});

test('drawing a canvas onto itself reads the original pixels', () => {
  const { canvas, ctx, at } = redGreen();
  ctx.drawImage(canvas, 1, 0);
  assert.deepEqual([at(0, 0), at(1, 0)], [RED, RED]);
});

test('composite modes used for lighting', () => {
  const run = (op, under, over) => {
    const { ctx, at } = make(1, 1);
    ctx.fillStyle = under;
    ctx.fillRect(0, 0, 1, 1);
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = over;
    ctx.fillRect(0, 0, 1, 1);
    return at(0, 0);
  };
  assert.deepEqual(run('multiply', '#ff8000', '#808080'), [128, 64, 0, 255]);
  assert.deepEqual(run('screen', '#000000', '#123456'), [18, 52, 86, 255]);
  assert.deepEqual(run('lighter', '#c00000', '#c00010'), [255, 0, 16, 255]);
  assert.equal(run('destination-out', '#ffffff', '#000000')[3], 0);
  assert.deepEqual(run('source-atop', 'transparent', '#ffffff')[3], 0);
  assert.deepEqual(run('destination-over', '#0000ff', '#ff0000'), BLUE);
});

test('strokeRect on half-pixel coordinates is a crisp one-pixel frame', () => {
  const { ctx, at } = make(5, 5);
  ctx.strokeStyle = '#f00';
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(0.5, 0.5, 4, 4);
  const frame = at(0, 0);
  assert.equal(frame[3], 128);
  for (const [x, y] of [[4, 0], [0, 4], [4, 4], [2, 0], [0, 2], [4, 2], [2, 4]]) {
    assert.deepEqual(at(x, y), frame, `${x},${y}`);
  }
  assert.deepEqual(at(1, 1), CLEAR);
});

test('image data copies raw pixels', () => {
  const src = redGreen();
  const image = src.ctx.getImageData(0, 0, 2, 1);
  const { ctx, at } = make(3, 1);
  ctx.translate(5, 5); // ignored, as in browsers
  ctx.putImageData(image, 1, 0);
  assert.deepEqual([at(0, 0), at(1, 0), at(2, 0)], [CLEAR, RED, GREEN]);
});

test('unsupported features fail loudly', () => {
  const { ctx } = make(1, 1);
  assert.throws(() => ctx.fillText('hi', 0, 0), /fillText\(\) is unsupported/);
  assert.throws(() => { ctx.globalCompositeOperation = 'hue'; }, /unsupported/);
  assert.throws(() => { ctx.filter = 'blur(2px)'; }, TypeError);
  assert.throws(() => ctx.setTransform(1, 1, 0, 1, 0, 0), /rotation/);
  assert.throws(() => ctx.fillRect(NaN, 0, 1, 1), /non-finite/);
});
