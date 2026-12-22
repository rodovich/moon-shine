// Proportional 5x7 bitmap font (plus one descender row) for printable ASCII.
// Each glyph is five column bytes in hex; bit 0 is the top row.

const COLUMNS =
  '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0008070300 ' + // space ! " # $ % & '
  '001c224100 0041221c00 2a1c7f1c2a 08083e0808 0080703000 0808080808 0000606000 2010080402 ' + // ( ) * + , - . /
  '3e5149453e 00427f4000 7249494946 2141494d33 1814127f10 2745454539 3c4a494931 4121110907 ' + // 0-7
  '3649494936 464949291e 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 ' + // 8 9 : ; < = > ?
  '3e415d594e 7c1211127c 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e41415173 ' + // @ A-G
  '7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f021c027f 7f0408107f 3e4141413e ' + // H-O
  '7f09090906 3e4151215e 7f09192946 2649494932 03017f0103 3f4040403f 1f2040201f 3f4038403f ' + // P-W
  '6314081463 0304780403 6159494d43 007f414141 0204081020 004141417f 0402010204 4040404040 ' + // X Y Z [ \ ] ^ _
  '0003070800 2054547840 7f28444438 3844444428 384444287f 3854545418 00087e0902 18a4a49c78 ' + // ` a-g
  '7f08040478 00447d4000 2040403d00 7f10284400 00417f4000 7c04780478 7c08040478 3844444438 ' + // h-o
  'fc18242418 18242418fc 7c08040408 4854545424 04043f4424 3c4040207c 1c2040201c 3c4030403c ' + // p-w
  '4428102844 4c9090907c 4464544c44 0008364100 0000770000 0041360800 0201020402'; //              x y z { | } ~

export const LINE_HEIGHT = 10;
const SPACE_WIDTH = 3;

const GLYPHS = COLUMNS.split(' ').map((hex, i) => {
  const cols = hex.match(/../g).map((b) => parseInt(b, 16));
  if (i === 0) return Array(SPACE_WIDTH).fill(0);
  while (cols[0] === 0) cols.shift();
  while (cols.at(-1) === 0) cols.pop();
  return cols;
});

const glyph = (ch) => GLYPHS[ch.charCodeAt(0) - 32] ?? GLYPHS['?'.charCodeAt(0) - 32];

/** Width in pixels of a single line of text. */
export function measureText(text, spacing = 1) {
  let w = 0;
  for (const ch of text) w += glyph(ch).length + spacing;
  return Math.max(0, w - spacing);
}

/** Draw one line with its top-left at (x, y). Returns the x just past the text. */
export function drawText(ctx, text, x, y, color, spacing = 1) {
  ctx.fillStyle = color;
  for (const ch of text) {
    const cols = glyph(ch);
    cols.forEach((bits, cx) => {
      for (let cy = 0; cy < 8; cy++) if ((bits >> cy) & 1) ctx.fillRect(x + cx, y + cy, 1, 1);
    });
    x += cols.length + spacing;
  }
  return x;
}
