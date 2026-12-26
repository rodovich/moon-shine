// A software stand-in for the subset of Canvas 2D the game's renderer may use,
// so real game art can be drawn in Node and saved with png-writer.js.
//
// Differences from a browser canvas, all deliberate:
//  - Edges snap to whole pixels and image sampling is always nearest-neighbour.
//    A browser antialiases fractional coordinates, so round them before drawing.
//  - Anything unsupported THROWS instead of being ignored. If the shim throws,
//    use another drawing approach or add the feature (with a test) here.
//  - Transforms are translate and scale only (negative scale flips).

const NAMED = {
  transparent: [0, 0, 0, 0],
  black: [0, 0, 0, 255],
  white: [255, 255, 255, 255],
};
const colorCache = new Map();

/** Parse #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(r,g,b), rgba(r,g,b,a) into [r,g,b,a] bytes. */
export function parseColor(css) {
  let c = colorCache.get(css);
  if (!c) {
    c = parseUncached(css);
    colorCache.set(css, c);
  }
  return c;
}

function parseUncached(css) {
  const s = String(css).trim().toLowerCase();
  if (Object.hasOwn(NAMED, s)) return NAMED[s];
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (m) {
    const hex = m[1].length <= 4 ? m[1].replace(/./g, '$&$&') : m[1];
    const n = parseInt(hex.padEnd(8, 'f'), 16);
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/.exec(s);
  if (m) {
    const byte = (v) => Math.min(255, Number(v));
    return [byte(m[1]), byte(m[2]), byte(m[3]), byte(Math.round(Number(m[4] ?? 1) * 255))];
  }
  throw new Error(`PixelCanvas: unsupported colour ${JSON.stringify(css)}`);
}

const PORTER_DUFF = new Set(['source-over', 'source-atop', 'destination-over', 'destination-out', 'lighter']);
// Separable blend functions on 0..1 channels, composited with source-over.
const BLEND = {
  multiply: (cb, cs) => cb * cs,
  screen: (cb, cs) => cb + cs - cb * cs,
};

const UNSUPPORTED = [
  'rotate', 'transform', 'arc', 'arcTo', 'ellipse', 'moveTo', 'lineTo', 'closePath',
  'bezierCurveTo', 'quadraticCurveTo', 'roundRect', 'fill', 'stroke', 'fillText',
  'strokeText', 'measureText', 'createLinearGradient', 'createRadialGradient',
  'createConicGradient', 'createPattern', 'setLineDash',
];

export class PixelContext {
  #stack = [];
  #path = [];
  #composite = 'source-over';
  #alpha = 1;
  // Transform: device = scale * user + translate.
  #t = { sx: 1, sy: 1, tx: 0, ty: 0 };
  #clip; // device-space {x0, y0, x1, y1}

  constructor(canvas) {
    this.canvas = canvas;
    this.fillStyle = '#000000';
    this.strokeStyle = '#000000';
    this.lineWidth = 1;
    this.imageSmoothingEnabled = true; // accepted for parity; sampling is always nearest
    this.#clip = { x0: 0, y0: 0, x1: canvas.width, y1: canvas.height };
    // Assigning an unmodelled property (filter, shadowBlur, font...) now throws.
    Object.preventExtensions(this);
  }

  get globalAlpha() { return this.#alpha; }
  set globalAlpha(a) { if (a >= 0 && a <= 1) this.#alpha = a; } // out of range is ignored, as in browsers

  get globalCompositeOperation() { return this.#composite; }
  set globalCompositeOperation(op) {
    if (!PORTER_DUFF.has(op) && !Object.hasOwn(BLEND, op)) {
      throw new Error(`PixelCanvas: unsupported globalCompositeOperation "${op}"`);
    }
    this.#composite = op;
  }

  save() {
    const { fillStyle, strokeStyle, lineWidth, imageSmoothingEnabled } = this;
    this.#stack.push({
      props: { fillStyle, strokeStyle, lineWidth, imageSmoothingEnabled },
      composite: this.#composite,
      alpha: this.#alpha,
      t: { ...this.#t },
      clip: this.#clip,
    });
  }

  restore() {
    const s = this.#stack.pop();
    if (!s) return;
    Object.assign(this, s.props);
    this.#composite = s.composite;
    this.#alpha = s.alpha;
    this.#t = s.t;
    this.#clip = s.clip;
  }

  translate(x, y) {
    this.#t.tx += x * this.#t.sx;
    this.#t.ty += y * this.#t.sy;
  }

  scale(x, y) {
    this.#t.sx *= x;
    this.#t.sy *= y;
  }

  setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
    if (typeof a !== 'number') throw new Error('PixelCanvas: setTransform takes six numbers');
    if (b !== 0 || c !== 0) throw new Error('PixelCanvas: rotation and skew are unsupported');
    this.#t = { sx: a, sy: d, tx: e, ty: f };
  }

  resetTransform() { this.setTransform(); }

  beginPath() { this.#path = []; }
  rect(x, y, w, h) { this.#path.push(this.#deviceRect(x, y, w, h)); }

  /** Clips to a single rect() path; nested clips intersect. */
  clip() {
    if (this.#path.length !== 1) throw new Error('PixelCanvas: clip() needs exactly one rect()');
    this.#clip = intersect(this.#clip, this.#path[0]);
  }

  fillRect(x, y, w, h) {
    this.#fill(x, y, w, h, this.fillStyle);
  }

  strokeRect(x, y, w, h) {
    const lw = this.lineWidth;
    const ox = x - lw / 2;
    const oy = y - lw / 2;
    // Four strips that never overlap, so translucent strokes stay even.
    this.#fill(ox, oy, w + lw, lw, this.strokeStyle);
    this.#fill(ox, oy + h, w + lw, lw, this.strokeStyle);
    this.#fill(ox, oy + lw, lw, h - lw, this.strokeStyle);
    this.#fill(ox + w, oy + lw, lw, h - lw, this.strokeStyle);
  }

  clearRect(x, y, w, h) {
    const r = intersect(this.#clip, this.#deviceRect(x, y, w, h));
    const { data, width } = this.canvas;
    for (let py = r.y0; py < r.y1; py++) {
      if (r.x1 > r.x0) data.fill(0, (py * width + r.x0) * 4, (py * width + r.x1) * 4);
    }
  }

  /** drawImage(img, dx, dy) | (img, dx, dy, dw, dh) | (img, sx, sy, sw, sh, dx, dy, dw, dh) */
  drawImage(image, ...args) {
    if (!image?.data || !image.width || !image.height) {
      throw new Error('PixelCanvas: drawImage needs a PixelCanvas or {width, height, data}');
    }
    let sx = 0, sy = 0, sw = image.width, sh = image.height, dx, dy, dw, dh;
    if (args.length === 2) [dx, dy, dw, dh] = [...args, sw, sh];
    else if (args.length === 4) [dx, dy, dw, dh] = args;
    else if (args.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    else throw new TypeError(`PixelCanvas: drawImage got ${args.length + 1} arguments`);
    if (![sx, sy, sw, sh, dx, dy, dw, dh].every(Number.isFinite)) {
      throw new TypeError(`PixelCanvas: drawImage got a non-finite argument: ${args}`);
    }

    // Copy first when drawing a canvas onto itself.
    const src = image === this.canvas ? image.data.slice() : image.data;
    const { sx: kx, sy: ky, tx, ty } = this.#t;
    const r = intersect(this.#clip, this.#deviceRect(dx, dy, dw, dh));
    if (kx === 1 && ky === 1 && dw === sw && dh === sh && dw > 0 && dh > 0 &&
        this.#composite === 'source-over' && this.#alpha === 1 &&
        [sx, sy, sw, sh, dx, dy, tx, ty, image.width, image.height].every(Number.isInteger)) {
      const offsetX = sx - dx - tx;
      const offsetY = sy - dy - ty;
      const x0 = Math.max(r.x0, -offsetX);
      const y0 = Math.max(r.y0, -offsetY);
      const x1 = Math.min(r.x1, image.width - offsetX);
      const y1 = Math.min(r.y1, image.height - offsetY);
      const { data, width } = this.canvas;
      for (let py = y0; py < y1; py++) {
        let i = ((py + offsetY) * image.width + x0 + offsetX) * 4;
        let out = (py * width + x0) * 4;
        for (let px = x0; px < x1; px++, i += 4, out += 4) {
          const a = src[i + 3];
          if (a === 255) {
            data[out] = src[i];
            data[out + 1] = src[i + 1];
            data[out + 2] = src[i + 2];
            data[out + 3] = 255;
          } else if (a !== 0) {
            this.#blend(out, src[i], src[i + 1], src[i + 2], a);
          }
        }
      }
      return;
    }
    for (let py = r.y0; py < r.y1; py++) {
      const v = Math.floor(sy + (((py + 0.5 - ty) / ky - dy) / dh) * sh);
      if (v < 0 || v >= image.height || v < Math.floor(sy) || v >= sy + sh) continue;
      for (let px = r.x0; px < r.x1; px++) {
        const u = Math.floor(sx + (((px + 0.5 - tx) / kx - dx) / dw) * sw);
        if (u < 0 || u >= image.width || u < Math.floor(sx) || u >= sx + sw) continue;
        const i = (v * image.width + u) * 4;
        this.#blend((py * this.canvas.width + px) * 4, src[i], src[i + 1], src[i + 2], src[i + 3]);
      }
    }
  }

  createImageData(width, height) {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) };
  }

  /** Like the browser's: ignores transform, clip and alpha. */
  getImageData(x, y, width, height) {
    const out = this.createImageData(width, height);
    copyPixels(this.canvas, x, y, out, 0, 0, width, height);
    return out;
  }

  putImageData(image, x, y) {
    copyPixels(image, 0, 0, this.canvas, x, y, image.width, image.height);
  }

  #deviceRect(x, y, w, h) {
    if (![x, y, w, h].every(Number.isFinite)) {
      throw new TypeError(`PixelCanvas: non-finite rectangle ${[x, y, w, h]}`);
    }
    const { sx, sy, tx, ty } = this.#t;
    const xa = Math.round(x * sx + tx);
    const xb = Math.round((x + w) * sx + tx);
    const ya = Math.round(y * sy + ty);
    const yb = Math.round((y + h) * sy + ty);
    return { x0: Math.min(xa, xb), y0: Math.min(ya, yb), x1: Math.max(xa, xb), y1: Math.max(ya, yb) };
  }

  #fill(x, y, w, h, style) {
    const [cr, cg, cb, ca] = parseColor(style);
    const r = intersect(this.#clip, this.#deviceRect(x, y, w, h));
    const { width } = this.canvas;
    for (let py = r.y0; py < r.y1; py++) {
      let i = (py * width + r.x0) * 4;
      for (let px = r.x0; px < r.x1; px++, i += 4) this.#blend(i, cr, cg, cb, ca);
    }
  }

  #blend(i, r, g, b, a) {
    const { data } = this.canvas;
    const as = (a / 255) * this.#alpha;
    if (as === 0) return;
    const op = this.#composite;
    if (as === 1 && op === 'source-over') {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
      return;
    }
    const ab = data[i + 3] / 255;
    const blend = BLEND[op];
    let fs = 1;
    let fb = 1 - as;
    switch (op) {
      case 'source-atop': fs = ab; break;
      case 'destination-over': fs = 1 - ab; fb = 1; break;
      case 'destination-out': fs = 0; break;
      case 'lighter': fb = 1; break;
    }
    const ao = Math.min(1, as * fs + ab * fb);
    for (let c = 0; c < 3; c++) {
      let cs = (c === 0 ? r : c === 1 ? g : b) / 255;
      const cd = data[i + c] / 255;
      if (blend) cs = (1 - ab) * cs + ab * blend(cd, cs);
      // Uint8ClampedArray rounds and clamps on assignment.
      data[i + c] = ao === 0 ? 0 : ((cs * as * fs + cd * ab * fb) / ao) * 255;
    }
    data[i + 3] = ao * 255;
  }
}

for (const name of UNSUPPORTED) {
  PixelContext.prototype[name] = () => {
    throw new Error(`PixelCanvas: ctx.${name}() is unsupported; see the header of tools/pixel-canvas.js`);
  };
}

function intersect(a, b) {
  return {
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  };
}

function copyPixels(from, sx, sy, to, dx, dy, w, h) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const fx = sx + x, fy = sy + y, tx = dx + x, ty = dy + y;
      if (fx < 0 || fy < 0 || fx >= from.width || fy >= from.height) continue;
      if (tx < 0 || ty < 0 || tx >= to.width || ty >= to.height) continue;
      const i = (fy * from.width + fx) * 4;
      const o = (ty * to.width + tx) * 4;
      for (let c = 0; c < 4; c++) to.data[o + c] = from.data[i + c];
    }
  }
}

/** Fixed-size canvas. `data` is live, non-premultiplied RGBA. */
export class PixelCanvas {
  #ctx;

  constructor(width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new RangeError(`PixelCanvas: bad size ${width}x${height}`);
    }
    Object.defineProperties(this, {
      width: { value: width, enumerable: true },
      height: { value: height, enumerable: true },
    });
    this.data = new Uint8ClampedArray(width * height * 4);
    this.#ctx = new PixelContext(this);
  }

  getContext(type) {
    if (type !== '2d') throw new Error(`PixelCanvas: unsupported context "${type}"`);
    return this.#ctx;
  }
}

export const createPixelCanvas = (width, height) => new PixelCanvas(width, height);
