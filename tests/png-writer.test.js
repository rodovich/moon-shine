import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, encodePNG, writePNG } from '../tools/png-writer.js';

/** Independent reader: walks chunks, checks CRCs with zlib's own crc32, unpacks pixels. */
function decode(png) {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = [];
  for (let o = 8; o < png.length; ) {
    const length = png.readUInt32BE(o);
    const body = png.subarray(o + 4, o + 8 + length);
    assert.equal(png.readUInt32BE(o + 8 + length), zlib.crc32(body), 'chunk CRC');
    chunks.push({ type: body.toString('latin1', 0, 4), data: body.subarray(4) });
    o += length + 12;
  }
  assert.deepEqual(chunks.map((c) => c.type), ['IHDR', 'IDAT', 'IEND']);
  const header = chunks[0].data;
  assert.deepEqual([...header.subarray(8)], [8, 6, 0, 0, 0], '8-bit RGBA, not interlaced');
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const raw = zlib.inflateSync(chunks[1].data);
  const stride = width * 4 + 1;
  assert.equal(raw.length, stride * height);
  const pixels = [];
  for (let y = 0; y < height; y++) {
    assert.equal(raw[y * stride], 0, 'filter byte');
    pixels.push(...raw.subarray(y * stride + 1, (y + 1) * stride));
  }
  return { width, height, pixels };
}

const RGBA = Uint8ClampedArray.of(
  255, 0, 0, 255, /**/ 0, 255, 0, 128, /**/ 0, 0, 255, 0,
  1, 2, 3, 4, /*   */ 250, 251, 252, 253, /**/ 9, 8, 7, 6,
);

test('crc32 matches the published check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('pixels survive a round trip', () => {
  assert.deepEqual(decode(encodePNG(3, 2, RGBA)), { width: 3, height: 2, pixels: [...RGBA] });
});

test('scale repeats pixels in both directions', () => {
  const { width, height, pixels } = decode(encodePNG(3, 2, RGBA, 3));
  assert.deepEqual([width, height], [9, 6]);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 9; x++) {
      const src = (Math.floor(y / 3) * 3 + Math.floor(x / 3)) * 4;
      const o = (y * 9 + x) * 4;
      assert.deepEqual(pixels.slice(o, o + 4), [...RGBA.subarray(src, src + 4)], `pixel ${x},${y}`);
    }
  }
});

test('rejects sizes that do not match the data', () => {
  assert.throws(() => encodePNG(2, 2, RGBA), /expected 16 bytes/);
  assert.throws(() => encodePNG(0, 2, RGBA), /width must be a positive integer/);
  assert.throws(() => encodePNG(3, 2, RGBA, 1.5), /scale must be a positive integer/);
});

test('writePNG creates missing folders', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'moonshine-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = writePNG(join(dir, 'a', 'b.png'), { width: 3, height: 2, data: RGBA });
  assert.deepEqual(decode(readFileSync(path)).pixels, [...RGBA]);
});
