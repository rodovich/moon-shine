// Save and settings in localStorage. Storage can be missing, blocked (merely reading
// window.localStorage may throw SecurityError) or full, and the game must run regardless.

export const SAVE_KEY = 'moonshine.save';
export const SETTINGS_KEY = 'moonshine.settings';
export const DEFAULT_SETTINGS = Object.freeze({ mute: false, volume: 0.8 });

function browserStorage() {
  try {
    return globalThis.window?.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Values also live in memory, so Continue works within a visit when storage is blocked. */
export function createStorage(backend = browserStorage()) {
  const memory = new Map();

  const read = (key) => {
    if (memory.has(key)) return memory.get(key);
    try {
      return backend?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  /** Returns whether the value will survive a reload. */
  const write = (key, value) => {
    memory.set(key, value);
    try {
      if (!backend) return false;
      if (value === null) backend.removeItem(key);
      else backend.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };

  return {
    /** The saved game text, or null. Pass it to engine/state.js deserialize(). */
    loadSave: () => read(SAVE_KEY),
    writeSave: (text) => write(SAVE_KEY, text),
    clearSave: () => write(SAVE_KEY, null),
    loadSettings() {
      let saved = null;
      try {
        saved = JSON.parse(read(SETTINGS_KEY));
      } catch {
        // Fall through to the defaults.
      }
      const { mute, volume } = saved ?? {};
      return {
        mute: typeof mute === 'boolean' ? mute : DEFAULT_SETTINGS.mute,
        volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_SETTINGS.volume,
      };
    },
    writeSettings: ({ mute, volume }) => write(SETTINGS_KEY, JSON.stringify({ mute, volume })),
  };
}
