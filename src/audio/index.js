// Audio controller: the one audio object main.js talks to. Every method is safe to call at any
// time, including before the first gesture and where Web Audio does not exist.
import { MUSIC_TRACKS } from '../data/music/index.js';
import { createSequencer } from './music.js';
import { createSynth } from './synth.js';

export const TITLE_TRACK = 'music.title';

function lookupRoom(world, id) {
  const rooms = world?.rooms;
  return (rooms instanceof Map ? rooms.get(id) : rooms?.[id]) ?? null;
}

/** The Act 0 tremor plays over silence: it belongs to the thrum. */
export function isAct0Tremor(state) {
  return Boolean(state?.script)
    && state.currentRoom === 'terrace.r00'
    && !state.flags?.['terrace.act0_complete']
    && ((state.screen?.wrongness ?? 0) > 0 || (state.screen?.shake ?? 0) > 0);
}

/** The track a state calls for, or null for silence. No state means the title screen. */
export function musicForState(state, world) {
  if (!state || state.mode === 'title' || (state.mode === 'help' && state.ui?.returnMode === 'title')) return TITLE_TRACK;
  if (isAct0Tremor(state)) return null;
  const room = lookupRoom(world, state.currentRoom);
  const variant = room?.variants?.[state.cityPhase];
  return (variant && 'music' in variant ? variant.music : room?.music) ?? null;
}

function defaultContext() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}

const clampVolume = (value, fallback) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback);

export function createAudioController({
  tracks = MUSIC_TRACKS,
  initialMuted = false,
  initialVolume = 0.8,
  createContext = defaultContext,
} = {}) {
  let muted = Boolean(initialMuted);
  let volume = clampVolume(initialVolume, 0.8);
  let ctx = null;
  let synth = null;
  let sequencer = null;
  let unavailable = false;
  let waking = false; // resume() was asked for but the context is not running yet
  let wanted = null; // the track that should be playing, remembered until unlock
  let scripted = null; // { id, derived }: a script's own choice of music
  let hushed = false;

  // Squared, so the slider feels even to the ear.
  const applyGain = () => synth?.setMasterGain(muted ? 0 : volume * volume);

  function wake() {
    if (!ctx || ctx.state === 'running') return;
    waking = true;
    const settle = () => { waking = false; };
    try {
      ctx.resume()?.then?.(settle, settle);
    } catch {
      waking = false;
    }
  }

  // Sounds queued on a sleeping context would all burst out together when it wakes. The one
  // exception is the sound of the gesture that is waking it.
  const audible = () => synth !== null && !muted && (ctx.state === 'running' || waking);

  const playSfx = (sfxId) => audible() && synth.playSfx(sfxId);
  /** `voice` is a name from VOICES or { wave, pitch, speed }. */
  const playBlip = (voice) => audible() && synth.playBlip(voice);

  function playMusic(trackId) {
    wanted = trackId ?? null;
    sequencer?.play(wanted);
  }

  /**
   * Follow the state. Call it every frame, or after a load or room change; it does nothing when
   * the right track is already playing.
   *
   * A script's `music` step wins until the script ends or the state calls for something new.
   * After that the state decides again, so playing on and reloading always sound the same.
   */
  function syncMusic(state, world) {
    if (!state?.script) {
      scripted = null;
      hushed = false;
    }
    // Shaking comes in bursts. Stay quiet to the end of the scene instead of restarting between them.
    hushed ||= isAct0Tremor(state);
    const derived = hushed ? null : musicForState(state, world);
    if (scripted) {
      scripted.derived ??= { id: derived };
      if (scripted.derived.id !== derived) scripted = null;
    }
    playMusic(scripted ? scripted.id : derived);
  }

  return {
    /** Call from a key or pointer handler. Returns whether audio is available. */
    unlock() {
      if (unavailable) return false;
      if (!ctx) {
        try {
          ctx = createContext();
          if (ctx) synth = createSynth(ctx);
        } catch {
          ctx = null; // refused by the browser, or out of contexts
        }
        if (!ctx) {
          unavailable = true;
          return false;
        }
        sequencer = createSequencer({ ctx, synth, tracks });
        applyGain();
        sequencer.play(wanted);
      }
      wake();
      return true;
    },

    playMusic,
    syncMusic,
    playSfx,
    playBlip,

    /** Handle one tick's events. With a state, also bring the music in line with it. */
    consumeEvents(events, state, world) {
      for (const event of events ?? []) {
        if (event.type === 'sfx') playSfx(event.id);
        else if (event.type === 'blip') playBlip(event.voice);
        else if (event.type === 'music') {
          if (state) scripted = { id: event.id ?? null, derived: null };
          else playMusic(event.id);
        }
      }
      if (state) syncMusic(state, world);
    },

    setMuted(value) {
      muted = Boolean(value);
      applyGain();
    },
    isMuted: () => muted,

    setVolume(value) {
      volume = clampVolume(value, volume);
      applyGain();
    },

    /** The track requested, whether or not it can be heard yet. */
    currentTrack: () => wanted,

    /** For a hidden tab. The music picks up where it stopped. */
    suspend() {
      waking = false;
      try {
        ctx?.suspend()?.catch?.(() => {});
      } catch {
        // Already closed or interrupted: nothing to pause.
      }
    },
    resume: wake,
  };
}
