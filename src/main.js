// Browser entry point: wires content, simulation, renderer, input, storage and Web Audio.
import { CONTENT } from './data/index.js';
import { MUSIC_TRACKS } from './data/music/index.js';
import { createWorld, getRoom, getVisibleEntities, cameraFor, evaluateCondition, isOnStairs } from './engine/world.js';
import { createState, serialize, deserialize } from './engine/state.js';
import { createInput, takeIntents } from './engine/input.js';
import * as uiLayout from './engine/ui-layout.js';
import { step } from './engine/simulation.js';
import { attachInput } from './browser/input-dom.js';
import { createStorage } from './browser/storage.js';
import { VIEW_W, VIEW_H } from './gfx/surface.js';
import { configureRenderer, createViewState, render } from './gfx/renderer.js';
import { createAudioController } from './audio/index.js';

const TICK_MS = 1000 / 60;
const MAX_TICKS_PER_FRAME = 5;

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

const world = createWorld(CONTENT);
configureRenderer({ getRoom, getVisibleEntities, cameraFor, isOnStairs, evaluateCondition, layout: uiLayout });

const storage = createStorage();
const settings = storage.loadSettings();
const loadSavedGame = () => deserialize(storage.loadSave(), world);
const savedOnBoot = loadSavedGame();
let state = createState(world, {
  seed: ((Date.now() & 0xffffffff) >>> 0) || 1,
  hasSave: Boolean(savedOnBoot),
});

const viewState = createViewState();
viewState.muted = settings.mute;

const audio = createAudioController({
  tracks: MUSIC_TRACKS,
  initialMuted: settings.mute,
  initialVolume: settings.volume,
});
audio.syncMusic(state, world);

const input = createInput();
attachInput(input, {
  canvas,
  win: window,
  isMuteVisible: () => uiLayout.isMuteVisible(state),
  onGesture: () => audio.unlock(),
  onMute: () => {
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    viewState.muted = nextMuted;
    settings.mute = nextMuted;
    storage.writeSettings(settings);
  },
});

if (typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.suspend();
    else audio.resume();
  });
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'save') {
      storage.writeSave(serialize(state));
      state.ui.hasSave = true;
    } else if (ev.type === 'load') {
      const loaded = loadSavedGame();
      if (loaded) {
        loaded.ui.inputMode = state.ui.inputMode; // whatever pressed Continue goes on being used
        state = loaded;
        state.ui.hasSave = true;
      } else {
        storage.clearSave();
        state = createState(world, { seed: ((Date.now() & 0xffffffff) >>> 0) || 1, startMode: 'play', hasSave: false });
      }
      audio.syncMusic(state, world);
    } else if (ev.type === 'title') {
      state.ui.hasSave = Boolean(loadSavedGame());
      audio.syncMusic(state, world);
    }
  }
  audio.consumeEvents(events, state, world);
}

let lastNow = null;
let accumulator = 0;

function frame(now) {
  if (lastNow === null) {
    lastNow = now;
    const events = step(state, world, takeIntents(input));
    handleEvents(events);
  } else {
    const delta = Math.max(0, now - lastNow);
    lastNow = now;
    accumulator += delta;
    let ran = 0;
    while (accumulator >= TICK_MS && ran < MAX_TICKS_PER_FRAME) {
      const events = step(state, world, takeIntents(input));
      handleEvents(events);
      accumulator -= TICK_MS;
      ran++;
    }
    // Drop excess backlog after a background tab pause so time does not fast-forward.
    if (ran === MAX_TICKS_PER_FRAME && accumulator >= TICK_MS) accumulator = 0;
  }
  render(ctx, state, world, viewState);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
