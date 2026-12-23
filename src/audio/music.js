// Music notation, scheduling arithmetic and the lookahead sequencer.
//
// Everything above createSequencer() is pure and runs in Node. The sequencer only touches the
// context it is given.
//
// A track is plain data:
//   { id, bpm, beatsPerBar, stepsPerBeat, loopFrom, channels: [
//     { instrument, volume, echo, pan, notes: [ 'one string per bar', ... ] } ] }
//
// Each bar is a list of tokens, `<what>/<steps>`, that must add up to exactly one bar:
//   D4/2        a note            F#3+A3/6    a chord
//   ./4         a rest            _/12        hold the previous note
//   D4/2!       accented          D4/2?       soft
// beatsPerBar may be fractional if a bar is still a whole number of steps: 7/8 counted in quarters
// is 3.5 beats of 4 steps.
// loopFrom is a step. The track plays from step 0, then repeats from loopFrom to the end.

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE = /^([A-G])([#b]?)(\d)$/;
const TOKEN = /^([^/]+)\/(\d+)([!?]?)$/;
const VELOCITY = { '': 0.8, '!': 1, '?': 0.55 };

export const LOOKAHEAD = 0.1; // seconds scheduled ahead of the audio clock
export const PUMP_MS = 25;
export const CROSSFADE = 1;
const LATE_TOLERANCE = 0.03;
const START_DELAY = 0.05;

export function noteToMidi(name) {
  const match = NOTE.exec(name);
  if (!match) throw new Error(`Bad note name: ${name}`);
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return 12 * (Number(match[3]) + 1) + SEMITONES[match[1]] + accidental;
}

export function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function noteToHz(name) {
  return midiToHz(noteToMidi(name));
}

export function stepsPerBar(track) {
  return track.beatsPerBar * track.stepsPerBeat;
}

export function stepSeconds(track) {
  return 60 / track.bpm / track.stepsPerBeat;
}

/** Parse a channel's bars into [{ step, steps, notes, velocity }] and a total length in steps. */
export function parseNotes(bars, barSteps) {
  const events = [];
  let step = 0;
  let last = null; // the note a hold would extend
  bars.forEach((bar, index) => {
    const barStart = step;
    for (const token of bar.trim().split(/\s+/)) {
      const match = TOKEN.exec(token);
      if (!match || Number(match[2]) < 1) throw new Error(`Bar ${index}: bad token "${token}"`);
      const [, what, count, accent] = match;
      const steps = Number(count);
      if (what === '_') {
        if (!last) throw new Error(`Bar ${index}: nothing to hold`);
        last.steps += steps;
      } else if (what === '.') {
        last = null;
      } else {
        const notes = what.split('+');
        notes.forEach(noteToMidi);
        last = { step, steps, notes, velocity: VELOCITY[accent] };
        events.push(last);
      }
      step += steps;
    }
    if (step - barStart !== barSteps) {
      throw new Error(`Bar ${index}: has ${step - barStart} steps, expected ${barSteps}`);
    }
  });
  return { events, length: step };
}

/** Return a list of problems with a track; empty means it is playable. */
export function validateTrack(track, instruments = null) {
  const errors = [];
  if (!/^music\.[a-z0-9_]+$/.test(track.id ?? '')) errors.push(`bad id: ${track.id}`);
  if (!(track.bpm >= 30 && track.bpm <= 300)) errors.push(`bad bpm: ${track.bpm}`);
  if (!(Number.isInteger(track.stepsPerBeat) && track.stepsPerBeat > 0)) {
    errors.push(`bad stepsPerBeat: ${track.stepsPerBeat}`);
  } else if (!(track.beatsPerBar > 0 && Number.isInteger(stepsPerBar(track)))) {
    errors.push(`bad beatsPerBar: ${track.beatsPerBar}`);
  }
  if (!Array.isArray(track.channels) || track.channels.length === 0) errors.push('no channels');
  if (errors.length) return errors;

  if (track.channels.length > 8) errors.push('more than 8 channels');
  let length = null;
  track.channels.forEach((channel, i) => {
    const where = `channel ${i} (${channel.instrument})`;
    if (instruments && !instruments.includes(channel.instrument)) errors.push(`${where}: unknown instrument`);
    if (!(channel.volume > 0 && channel.volume <= 1)) errors.push(`${where}: bad volume`);
    const echo = channel.echo ?? 0;
    if (!(echo >= 0 && echo <= 1)) errors.push(`${where}: bad echo`);
    if (!(Math.abs(channel.pan ?? 0) <= 1)) errors.push(`${where}: bad pan`);
    let parsed;
    try {
      parsed = parseNotes(channel.notes, stepsPerBar(track));
    } catch (error) {
      errors.push(`${where}: ${error.message}`);
      return;
    }
    if (parsed.events.length === 0) errors.push(`${where}: no notes`);
    length ??= parsed.length;
    if (parsed.length !== length) errors.push(`${where}: ${parsed.length} steps, expected ${length}`);
    // A note held across the loop point would be missing on every repeat.
    if (parsed.events.some((e) => e.step < track.loopFrom && e.step + e.steps > track.loopFrom)) {
      errors.push(`${where}: a note is held across loopFrom`);
    }
  });
  if (!(Number.isInteger(track.loopFrom) && track.loopFrom >= 0 && track.loopFrom < (length ?? 0))) {
    errors.push(`loopFrom out of range: ${track.loopFrom}`);
  }
  return errors;
}

/** Index a track by step so the sequencer does no parsing while playing. */
export function compileTrack(track) {
  const seconds = stepSeconds(track);
  let length = 0;
  const steps = new Map();
  track.channels.forEach((channel, index) => {
    const parsed = parseNotes(channel.notes, stepsPerBar(track));
    length = Math.max(length, parsed.length);
    for (const event of parsed.events) {
      if (!steps.has(event.step)) steps.set(event.step, []);
      steps.get(event.step).push({
        channel: index,
        freqs: event.notes.map(noteToHz),
        duration: event.steps * seconds,
        velocity: event.velocity,
      });
    }
  });
  return { id: track.id, stepSeconds: seconds, length, loopFrom: track.loopFrom, steps };
}

/** Map a count of steps since the start, which only ever grows, to a step of the pattern. */
export function patternStep(count, length, loopFrom) {
  return count < length ? count : loopFrom + ((count - loopFrom) % (length - loopFrom));
}

/** Times come from the start rather than the previous step, so rounding never accumulates. */
export function stepTime(startTime, count, seconds) {
  return startTime + count * seconds;
}

/**
 * Work out which steps fall before now + lookahead. After a stall, steps already in the past are
 * dropped rather than played in a burst, and the beat stays where it would have been.
 */
export function dueSteps({ startTime, seconds, next, now, lookahead = LOOKAHEAD }) {
  let count = next;
  if (stepTime(startTime, count, seconds) < now - LATE_TOLERANCE) {
    count = Math.max(count, Math.ceil((now - startTime) / seconds));
  }
  const due = [];
  while (stepTime(startTime, count, seconds) < now + lookahead) {
    due.push({ count, time: Math.max(now, stepTime(startTime, count, seconds)) });
    count += 1;
  }
  return { due, next: count };
}

/** Value at `time` of a linear ramp { from, to, start, end }. */
export function rampValue(ramp, time) {
  if (time >= ramp.end) return ramp.to;
  if (time <= ramp.start) return ramp.from;
  return ramp.from + ((ramp.to - ramp.from) * (time - ramp.start)) / (ramp.end - ramp.start);
}

/**
 * Play tracks through a synth. Each playing track is a "deck" with its own gain, so two can
 * overlap during a crossfade.
 */
export function createSequencer({ ctx, synth, tracks }) {
  const compiled = new Map();
  let decks = [];
  let current = null;
  let timer = null;

  function fadeDeck(deck, to, seconds) {
    const now = ctx.currentTime;
    // Tracked by hand because AudioParam.value mid-ramp is not reliable in every browser.
    const from = rampValue(deck.ramp, now);
    deck.ramp = { from, to, start: now, end: now + seconds };
    for (const { gain } of [deck.dry, deck.send]) {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from, now);
      gain.linearRampToValueAtTime(to, now + seconds);
    }
  }

  function createDeck(id) {
    const track = tracks[id];
    if (!compiled.has(id)) compiled.set(id, compileTrack(track));
    const dry = ctx.createGain();
    const send = ctx.createGain();
    dry.gain.value = 0;
    send.gain.value = 0;
    dry.connect(synth.musicBus);
    send.connect(synth.echoBus);
    const nodes = [dry, send];
    const inputs = track.channels.map((channel) => {
      const input = ctx.createGain();
      input.gain.value = channel.volume;
      nodes.push(input);
      let out = input;
      if (channel.pan && ctx.createStereoPanner) {
        out = ctx.createStereoPanner();
        out.pan.value = channel.pan;
        input.connect(out);
        nodes.push(out);
      }
      out.connect(dry);
      if (channel.echo) {
        const echo = ctx.createGain();
        echo.gain.value = channel.echo;
        out.connect(echo);
        echo.connect(send);
        nodes.push(echo);
      }
      return input;
    });
    return {
      id, track, dry, send, nodes, inputs,
      song: compiled.get(id),
      startTime: ctx.currentTime + START_DELAY,
      next: 0,
      ramp: { from: 0, to: 0, start: 0, end: 0 },
    };
  }

  function pump() {
    const now = ctx.currentTime;
    decks = decks.filter((deck) => {
      if (deck === current || now < deck.ramp.end) return true;
      deck.nodes.forEach((node) => node.disconnect());
      return false;
    });
    for (const deck of decks) {
      const { song } = deck;
      const { due, next } = dueSteps({
        startTime: deck.startTime, seconds: song.stepSeconds, next: deck.next, now,
      });
      deck.next = next;
      for (const { count, time } of due) {
        for (const event of song.steps.get(patternStep(count, song.length, song.loopFrom)) ?? []) {
          for (const freq of event.freqs) {
            synth.playNote(deck.track.channels[event.channel].instrument, {
              freq, time, duration: event.duration, gain: event.velocity,
            }, deck.inputs[event.channel]);
          }
        }
      }
    }
    if (decks.length === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    pump,
    get currentId() { return current?.id ?? null; },
    get deckCount() { return decks.length; },

    /** Crossfade to a track. null, or a track that does not exist, fades to silence. */
    play(id) {
      const target = id && Object.hasOwn(tracks, id) ? id : null;
      if (target === (current?.id ?? null)) return;
      const hadMusic = decks.length > 0;
      if (current) fadeDeck(current, 0, CROSSFADE);
      current = null;
      if (target) {
        // A track that is still fading out comes back up where it was.
        current = decks.find((deck) => deck.id === target) ?? null;
        if (!current) {
          current = createDeck(target);
          decks.push(current);
        }
        fadeDeck(current, 1, hadMusic ? CROSSFADE : 0.2);
      }
      if (decks.length > 0 && timer === null) {
        timer = setInterval(pump, PUMP_MS);
        timer.unref?.(); // Node only: do not hold a test process open
      }
      pump();
    },
  };
}
