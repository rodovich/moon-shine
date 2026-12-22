// The only place game code creates canvases. Node scripts inject the software
// canvas with setCanvasFactory(createPixelCanvas); browsers need no setup.

export const VIEW_W = 384;
export const VIEW_H = 216;

let factory = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

export function setCanvasFactory(create) {
  factory = create;
}

/** Create an offscreen canvas. Returns `{canvas, ctx, width, height}`. */
export function createSurface(width, height) {
  const canvas = factory(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, width, height };
}
