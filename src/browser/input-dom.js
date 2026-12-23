// DOM listeners that feed engine/input.js.
import { keyDown, keyUp, pointerDown, pointerLeave, pointerMove, releaseKeys } from '../engine/input.js';
import { UI_LAYOUT, VIEW_W, VIEW_H, contains } from '../engine/ui-layout.js';

/** Convert client coordinates to whole virtual pixels, or null outside the canvas. */
export function toVirtual(canvas, clientX, clientY) {
  const box = canvas.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  const x = Math.floor(((clientX - box.left) * VIEW_W) / box.width);
  const y = Math.floor(((clientY - box.top) * VIEW_H) / box.height);
  return x >= 0 && y >= 0 && x < VIEW_W && y < VIEW_H ? { x, y } : null;
}

/**
 * Listen for keys on `win` and pointers on `canvas`. Both callbacks are optional:
 * `onMute` runs for the mute key and visible speaker button. `onGesture` runs on a
 * handled key or mouse press, or on touch/pen release, so audio can unlock there.
 * Returns a function that removes the listeners.
 */
export function attachInput(input, {
  canvas, win = window, onMute = () => {}, onGesture = () => {}, isMuteVisible = () => true,
}) {
  const listeners = [
    [win, 'keydown', (e) => {
      const { handled, mute } = keyDown(input, e);
      if (handled) e.preventDefault();
      if (handled && !e.repeat) onGesture();
      if (mute) onMute();
    }],
    [win, 'keyup', (e) => keyUp(input, e.code)],
    [win, 'blur', () => {
      releaseKeys(input);
      pointerLeave(input);
    }],
    [canvas, 'pointerdown', (e) => {
      if (e.isPrimary === false || e.button > 0) return;
      e.preventDefault();
      if (!e.pointerType || e.pointerType === 'mouse') onGesture();
      const at = toVirtual(canvas, e.clientX, e.clientY);
      if (!at) return;
      if (isMuteVisible() && contains(UI_LAYOUT.hud.mute, at.x, at.y)) onMute();
      else pointerDown(input, at.x, at.y, e.timeStamp);
    }],
    [canvas, 'pointerup', (e) => {
      if (e.isPrimary !== false && (e.pointerType === 'touch' || e.pointerType === 'pen')) onGesture();
    }],
    [canvas, 'pointermove', (e) => {
      const at = e.pointerType === 'touch' ? null : toVirtual(canvas, e.clientX, e.clientY);
      if (at) pointerMove(input, at.x, at.y);
      else pointerLeave(input);
    }],
    [canvas, 'pointerleave', () => pointerLeave(input)],
  ];
  // Without this a tap can scroll or zoom the page instead of reaching the game.
  if (canvas.style) canvas.style.touchAction = 'none';
  for (const [target, type, listener] of listeners) target.addEventListener(type, listener);
  return () => {
    for (const [target, type, listener] of listeners) target.removeEventListener(type, listener);
  };
}
