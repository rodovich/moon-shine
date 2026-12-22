// Minimal PNG encoder: 8-bit RGBA, no interlacing. Node built-ins only.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  out.set(data, 8);
  // The CRC covers the type and data, not the length.
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/**
 * Encode RGBA pixels (4 bytes each, row-major, non-premultiplied) as a PNG.
 * `scale` is an integer nearest-neighbour enlargement, handy for inspecting sprites.
 * @returns {Buffer}
 */
export function encodePNG(width, height, rgba, scale = 1) {
  for (const [name, n] of Object.entries({ width, height, scale })) {
    if (!Number.isInteger(n) || n < 1) {
      throw new RangeError(`encodePNG: ${name} must be a positive integer, got ${n}`);
    }
  }
  if (rgba.length !== width * height * 4) {
    throw new RangeError(
      `encodePNG: expected ${width * height * 4} bytes for ${width}x${height}, got ${rgba.length}`,
    );
  }

  const outW = width * scale;
  const outH = height * scale;
  const stride = outW * 4 + 1; // each row starts with a filter byte (0 = none)
  const raw = Buffer.alloc(stride * outH);
  for (let y = 0; y < height; y++) {
    const rowStart = y * scale * stride;
    let o = rowStart + 1;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      for (let s = 0; s < scale; s++) {
        raw[o++] = rgba[i];
        raw[o++] = rgba[i + 1];
        raw[o++] = rgba[i + 2];
        raw[o++] = rgba[i + 3];
      }
    }
    for (let s = 1; s < scale; s++) raw.copy(raw, rowStart + s * stride, rowStart, rowStart + stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(outW, 0);
  header.writeUInt32BE(outH, 4);
  header[8] = 8; // bits per channel
  header[9] = 6; // colour type: RGBA

  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Write a PixelCanvas or ImageData-like `{width, height, data}` to a PNG file, creating folders. */
export function writePNG(path, image, scale = 1) {
  const png = encodePNG(image.width, image.height, image.data, scale);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
  return path;
}
