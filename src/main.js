// Browser entry point. Boots the title screen until the engine exists.
import { drawTitle } from './gfx/title.js';
import { VIEW_W, VIEW_H } from './gfx/surface.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

/** Use the largest whole number of device pixels per game pixel that fits. */
function fitToViewport() {
  const dpr = window.devicePixelRatio || 1;
  const fit = Math.min((window.innerWidth * dpr) / VIEW_W, (window.innerHeight * dpr) / VIEW_H);
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  canvas.style.width = `${(VIEW_W * scale) / dpr}px`;
  canvas.style.height = `${(VIEW_H * scale) / dpr}px`;
}
window.addEventListener('resize', fitToViewport);
fitToViewport();

let lastTick = -1;
function frame(now) {
  const tick = Math.floor((now * 60) / 1000);
  if (tick !== lastTick) drawTitle(ctx, tick);
  lastTick = tick;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
