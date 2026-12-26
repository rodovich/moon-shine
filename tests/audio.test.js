import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  LOOKAHEAD, compileTrack, createSequencer, dueSteps, noteToHz, noteToMidi, parseNotes, patternStep,
  rampValue, stepSeconds, stepTime, stepsPerBar, validateTrack,
} from '../src/audio/music.js';
import {
  INSTRUMENTS, SFX, VOICES, WAVETABLES, createSynth, noiseSamples, resolveVoice, sfxDuration,
} from '../src/audio/synth.js';
import { createAudioController, musicForState } from '../src/audio/index.js';
import { CONTENT } from '../src/data/index.js';
import { MUSIC_TRACKS } from '../src/data/music/index.js';
import { createState } from '../src/engine/state.js';
import { createWorld, updateMusicZone } from '../src/engine/world.js';

// --- A fake AudioContext that is as strict as a browser about arguments ---------------------

function createFakeContext({ state = 'running' } = {}) {
  const sources = [];
  const finite = (...values) => values.forEach((v) => assert.ok(Number.isFinite(v), `non-finite: ${v}`));
  const param = (initial = 0) => {
    let value = initial;
    const calls = [];
    const record = (name, check) => (v, time, extra) => {
      finite(v, time, ...(extra === undefined ? [] : [extra]));
      assert.ok(time >= 0);
      check?.(v, extra);
      calls.push({ name, value: v, time });
    };
    return {
      isParam: true,
      calls,
      get value() { return value; },
      set value(v) { finite(v); value = v; },
      setValueAtTime: record('set'),
      linearRampToValueAtTime: record('linear'),
      exponentialRampToValueAtTime: record('exponential', (v) => assert.ok(v > 0, 'exponential ramp to 0')),
      setTargetAtTime: record('target', (_, constant) => assert.ok(constant >= 0)),
      cancelScheduledValues: (time) => finite(time),
    };
  };
  const node = (extra = {}) => ({
    isNode: true,
    outputs: [],
    connected: true,
    connect(target) {
      assert.ok(target?.isNode || target?.isParam, 'connect() needs a node');
      this.outputs.push(target);
      return target;
    },
    disconnect() { this.connected = false; },
    ...extra,
  });
  const source = (extra) => {
    const made = node({
      ...extra,
      start(time = 0) {
        assert.equal(this.startedAt, undefined, 'started twice');
        finite(time);
        this.startedAt = time;
      },
      stop(time) {
        assert.ok(time > this.startedAt, 'stops before it starts');
        this.stopsAt = time;
      },
    });
    sources.push(made);
    return made;
  };
  const oneOf = (allowed, initial) => ({
    get type() { return this.kind ?? initial; },
    set type(v) { assert.ok(allowed.includes(v), `bad type ${v}`); this.kind = v; },
  });
  // Spreading would run the accessors, so copy their descriptors.
  const typed = (target, allowed, initial) => (
    Object.defineProperties(target, Object.getOwnPropertyDescriptors(oneOf(allowed, initial))));

  return {
    state,
    currentTime: 0,
    sampleRate: 8000,
    sources,
    destination: node(),
    createGain: () => node({ gain: param(1) }),
    createStereoPanner: () => node({ pan: param() }),
    createDelay: () => node({ delayTime: param() }),
    createDynamicsCompressor: () => node({ threshold: param(), ratio: param() }),
    createBiquadFilter: () => typed(node({ frequency: param(350), Q: param(1) }), ['lowpass', 'highpass', 'bandpass'], 'lowpass'),
    createOscillator: () => typed(
      source({ frequency: param(440), detune: param(), setPeriodicWave(w) { assert.ok(w); } }),
      ['sine', 'triangle', 'square', 'sawtooth'], 'sine'),
    createBufferSource: () => source({}),
    createPeriodicWave(real, imag) {
      assert.equal(real.length, imag.length);
      return { real, imag };
    },
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    async resume() { this.state = 'running'; },
    async suspend() { this.state = 'suspended'; },
  };
}

function leadsTo(node, target, seen = new Set()) {
  if (node === target) return true;
  if (seen.has(node)) return false;
  seen.add(node);
  return (node.outputs ?? []).some((next) => leadsTo(next, target, seen));
}

const instrumentNames = Object.keys(INSTRUMENTS);
const near = (actual, expected, tolerance = 1e-9) => (
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not near ${expected}`));

/** Two one-bar channels, eight steps of 0.125 s, looping over the second half. */
const tinyTrack = {
  id: 'music.tiny', bpm: 120, beatsPerBar: 2, stepsPerBeat: 4, loopFrom: 4,
  channels: [
    { instrument: 'marimba', volume: 0.5, echo: 0.2, notes: ['C4/4 E4/4'] },
    { instrument: 'upright_bass', volume: 0.5, pan: 0.3, notes: ['C2/4 G2/4'] },
  ],
};

// --- Notes and notation ----------------------------------------------------------------------

test('note names convert to MIDI numbers and Hz', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('Bb3'), noteToMidi('A#3'));
  assert.equal(noteToHz('A4'), 440);
  assert.equal(noteToHz('A5'), 880);
  near(noteToHz('C4'), 261.6256, 1e-3);
  near(noteToHz('F#5'), 739.9888, 1e-3);
  for (const bad of ['H4', 'C', 'c4', 'C##4', '', 'A-1']) assert.throws(() => noteToMidi(bad));
});

test('bars parse into timed events with rests, chords, holds and accents', () => {
  const { events, length } = parseNotes(['C4/2! ./1 D4+F4/3', '_/4 G4/2?'], 6);
  assert.equal(length, 12);
  assert.deepEqual(events.map((e) => [e.step, e.steps, e.notes]), [
    [0, 2, ['C4']], [3, 7, ['D4', 'F4']], [10, 2, ['G4']],
  ]);
  assert.ok(events[0].velocity > events[1].velocity && events[1].velocity > events[2].velocity);
});

test('bad notation is rejected', () => {
  assert.throws(() => parseNotes(['C4/5'], 6), /has 5 steps/);
  assert.throws(() => parseNotes(['X4/6'], 6), /Bad note/);
  assert.throws(() => parseNotes(['C4'], 6), /bad token/);
  assert.throws(() => parseNotes(['C4/0 D4/6'], 6), /bad token/);
  assert.throws(() => parseNotes(['./3 _/3'], 6), /nothing to hold/);
});

test('the track validator finds each kind of mistake', () => {
  assert.deepEqual(validateTrack(tinyTrack, instrumentNames), []);
  const broken = (change) => validateTrack({ ...tinyTrack, ...change }, instrumentNames).join('; ');
  const channel = (change) => ({ channels: [{ ...tinyTrack.channels[0], ...change }, tinyTrack.channels[1]] });
  assert.match(broken({ id: 'tiny' }), /bad id/);
  assert.match(broken({ bpm: 0 }), /bad bpm/);
  assert.match(broken({ channels: [] }), /no channels/);
  assert.match(broken({ loopFrom: 8 }), /loopFrom/);
  assert.match(broken({ loopFrom: -1 }), /loopFrom/);
  assert.match(broken({ loopFrom: 2 }), /held across loopFrom/);
  assert.match(broken(channel({ instrument: 'kazoo' })), /unknown instrument/);
  assert.match(broken(channel({ notes: ['./8'] })), /no notes/);
  assert.match(broken(channel({ notes: ['C4/8', 'C4/8'] })), /expected/);
  assert.match(broken(channel({ volume: 2 })), /bad volume/);
});

// --- Compositions ----------------------------------------------------------------------------

test('every track is valid, keyed by its id, and plain data', () => {
  assert.deepEqual(Object.keys(MUSIC_TRACKS), [
    'music.calavero', 'music.calavero_changed', 'music.core', 'music.deep_arch', 'music.epilogue',
    'music.harbor', 'music.harbor_changed', 'music.seabed', 'music.selenostat',
    'music.selenostat_changed', 'music.terrace', 'music.title',
  ]);
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    assert.equal(track.id, id);
    assert.deepEqual(validateTrack(track, instrumentNames), [], id);
    assert.deepEqual(JSON.parse(JSON.stringify(track)), track, `${id} is plain data`);
    assert.equal(track.loopFrom % stepsPerBar(track), 0, `${id} loops on a bar line`);
  }
});

/** What the GDD asks of each track. `bar` is a bar in seconds, worked out by hand. */
const TRACK_SPECS = {
  'music.title': { bpm: 84, beatsPerBar: 3, bar: 3 * 60 / 84, lead: 'celesta', uses: ['nylon_guitar'] },
  'music.terrace': { bpm: 92, beatsPerBar: 2, bar: 2 * 60 / 92, lead: 'marimba', uses: ['nylon_guitar', 'upright_bass', 'surf_pad'] },
  'music.calavero': { bpm: 112, beatsPerBar: 3, bar: 3 * 60 / 112, lead: 'accordion', uses: ['mandolin', 'upright_bass', 'woodblock'] },
  'music.calavero_changed': { bpm: 86, beatsPerBar: 3, bar: 3 * 60 / 86, lead: 'detuned_accordion', uses: ['mandolin', 'upright_bass', 'brass_drone'] },
  'music.harbor': { bpm: 104, beatsPerBar: 4, bar: 4 * 60 / 104, lead: 'concertina', uses: ['muted_trumpet', 'brushed_snare', 'surf_pad'] },
  'music.harbor_changed': { bpm: 84, beatsPerBar: 4, bar: 4 * 60 / 84, lead: 'concertina', uses: ['surf_pad', 'upright_bass', 'metallic_creak'] },
  'music.seabed': { bpm: 72, beatsPerBar: 4, bar: 4 * 60 / 72, lead: 'celesta', uses: ['woodblock', 'pneumatic_hiss', 'contrabass_pad'] },
  'music.selenostat': { bpm: 96, beatsPerBar: 3.5, bar: 7 * 30 / 96, lead: 'celesta', uses: ['clockwork_tick', 'contrabass_pad', 'pneumatic_hiss'] },
  'music.selenostat_changed': { bpm: 104, beatsPerBar: 3.5, bar: 7 * 30 / 104, lead: 'celesta', uses: ['clockwork_tick', 'contrabass_pad', 'pneumatic_hiss'] },
  'music.deep_arch': { bpm: 76, beatsPerBar: 5, bar: 5 * 60 / 76, lead: 'celesta', uses: ['contrabass_pad', 'bronze_bell', 'metallic_creak'] },
  'music.core': { bpm: 118, beatsPerBar: 6, bar: 6 * 60 / 118, lead: 'muted_trumpet', uses: ['concertina', 'celesta', 'brass_drone', 'contrabass_pad'] },
  'music.epilogue': { bpm: 96, beatsPerBar: 3, bar: 3 * 60 / 96, lead: 'celesta', uses: ['nylon_guitar', 'surf_pad', 'upright_bass'] },
};

test('tempo, metre and instruments are what the GDD asks for', () => {
  assert.deepEqual(Object.keys(TRACK_SPECS).sort(), Object.keys(MUSIC_TRACKS).sort());
  for (const [id, spec] of Object.entries(TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
    assert.deepEqual([track.bpm, track.beatsPerBar], [spec.bpm, spec.beatsPerBar], id);
    near(stepsPerBar(track) * stepSeconds(track), spec.bar);
    const used = track.channels.map((c) => c.instrument);
    for (const name of [spec.lead, ...spec.uses]) assert.ok(used.includes(name), `${id} uses ${name}`);
  }
});

test('the relay hall is in seven, accented 2 + 2 + 3', () => {
  for (const id of ['music.selenostat', 'music.selenostat_changed']) {
    const track = MUSIC_TRACKS[id];
    assert.equal(stepsPerBar(track), 14, id);
    assert.deepEqual(validateTrack({ ...track, beatsPerBar: 3.3 }, instrumentNames), ['bad beatsPerBar: 3.3']);
    const ticks = parseNotes(track.channels.find((c) => c.instrument === 'clockwork_tick').notes, 14).events;
    const accents = ticks.filter((e) => e.step < 14 && e.velocity === 1).map((e) => e.step / 2);
    assert.deepEqual(accents, [0, 4], id);
    const eighths = new Set(ticks.filter((e) => e.step < 14 && e.step % 2 === 0).map((e) => e.step / 2));
    assert.deepEqual([...eighths], [0, 1, 2, 3, 4, 5, 6], id);
  }
});

test('post-Change variations match their musical briefs and 45-65 s loop targets', () => {
  for (const id of ['music.calavero_changed', 'music.harbor_changed', 'music.selenostat_changed']) {
    const song = compileTrack(MUSIC_TRACKS[id]);
    const loopSeconds = (song.length - song.loopFrom) * song.stepSeconds;
    assert.ok(loopSeconds >= 45 && loopSeconds <= 65, `${id} loops in ${loopSeconds} s`);
  }
  const calChanged = MUSIC_TRACKS['music.calavero_changed'];
  assert.ok(calChanged.bpm < MUSIC_TRACKS['music.calavero'].bpm);
  const droneNotes = parseNotes(
    calChanged.channels.find((c) => c.instrument === 'brass_drone').notes,
    stepsPerBar(calChanged),
  ).events.flatMap((e) => e.notes);
  assert.ok(droneNotes.filter((n) => n === 'C#3').length >= 16, 'pulsing C-sharp cistern drone');

  const harborChanged = MUSIC_TRACKS['music.harbor_changed'];
  assert.ok(harborChanged.bpm < MUSIC_TRACKS['music.harbor'].bpm);

  const selNormal = MUSIC_TRACKS['music.selenostat'];
  const selChanged = MUSIC_TRACKS['music.selenostat_changed'];
  assert.ok(selChanged.bpm > selNormal.bpm);
  const hissCount = (track) => parseNotes(
    track.channels.find((c) => c.instrument === 'pneumatic_hiss').notes,
    stepsPerBar(track),
  ).events.length;
  assert.ok(hissCount(selChanged) > hissCount(selNormal), 'intensified pressure-valve pulse');

  // Crossfades from Act 1 tracks to their post-Change variants settle cleanly.
  for (const [from, to] of [
    ['music.calavero', 'music.calavero_changed'],
    ['music.harbor', 'music.harbor_changed'],
    ['music.selenostat', 'music.selenostat_changed'],
  ]) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    const sequencer = createSequencer({ ctx, synth, tracks: MUSIC_TRACKS });
    sequencer.play(from);
    ctx.currentTime += 0.5;
    sequencer.pump();
    sequencer.play(to);
    assert.equal(sequencer.currentId, to);
    assert.equal(sequencer.deckCount, 2);
    ctx.currentTime += 1.2;
    sequencer.pump();
    assert.equal(sequencer.deckCount, 1);
    sequencer.play(null);
    ctx.currentTime += 1.2;
    sequencer.pump();
    assert.equal(sequencer.deckCount, 0);
    ctx.sources.forEach((source) => source.onended?.());
    assert.ok(ctx.sources.every((s) => !s.connected), `${from} -> ${to} disconnects`);
  }
});

/** The lowest and highest note each instrument sounds like itself on. */
const RANGES = {
  accordion: ['B3', 'A5'],
  brass_drone: ['E2', 'E4'],
  bronze_bell: ['D2', 'D5'],
  brushed_snare: ['C4', 'C5'],
  celesta: ['F4', 'C7'],
  clockwork_tick: ['C5', 'C7'],
  concertina: ['F#4', 'C6'],
  contrabass_pad: ['E1', 'D3'],
  detuned_accordion: ['G3', 'A5'],
  mandolin: ['G3', 'E6'],
  marimba: ['C3', 'C6'],
  metallic_creak: ['E2', 'E4'],
  muted_trumpet: ['D4', 'C6'],
  nylon_guitar: ['E2', 'B5'],
  pneumatic_hiss: ['C4', 'C6'],
  surf_pad: ['C4', 'C5'],
  upright_bass: ['E1', 'G3'],
  woodblock: ['C4', 'C6'],
};

test('every written note is in range for its instrument', () => {
  assert.deepEqual(Object.keys(RANGES).sort(), [...instrumentNames].sort());
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    for (const { instrument, notes } of track.channels) {
      const [low, high] = RANGES[instrument].map(noteToMidi);
      for (const note of parseNotes(notes, stepsPerBar(track)).events.flatMap((e) => e.notes)) {
        const midi = noteToMidi(note);
        assert.ok(midi >= low && midi <= high, `${id}: ${instrument} cannot play ${note}`);
      }
    }
  }
});

test('no track writes more than the eight voices of an SPC700 at once', () => {
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    const voices = Array(compileTrack(track).length).fill(0);
    for (const { notes } of track.channels) {
      for (const event of parseNotes(notes, stepsPerBar(track)).events) {
        for (let i = 0; i < event.steps; i += 1) voices[event.step + i] += event.notes.length;
      }
    }
    assert.ok(Math.max(...voices) <= 8, `${id} writes ${Math.max(...voices)} voices`);
  }
});

test('every track loops for ten minutes without drifting, skipping or doubling a step', () => {
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    const song = compileTrack(track);
    const seconds = song.stepSeconds;
    const loop = song.length - song.loopFrom;
    let next = 0;
    let expected = 0;
    for (let now = 0; now < 600; now += 0.025) {
      const result = dueSteps({ startTime: 0.05, seconds, next, now });
      for (const { count, time } of result.due) {
        assert.equal(count, expected, id);
        near(time, 0.05 + count * seconds);
        if (count >= song.length) {
          assert.equal(patternStep(count, song.length, song.loopFrom), patternStep(count - loop, song.length, song.loopFrom), id);
        }
        expected += 1;
      }
      next = result.next;
    }
    assert.ok(expected > song.length + 5 * loop, `${id} went round several times`);
    near(loop * seconds / TRACK_SPECS[id].bar, Math.round(loop / stepsPerBar(track)), 1e-9);
  }
});

test('one whole turn of every track plays through the real synth and cleans up', () => {
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    const sequencer = createSequencer({ ctx, synth, tracks: MUSIC_TRACKS });
    const song = compileTrack(track);
    const turn = (song.length + stepsPerBar(track)) * song.stepSeconds;
    sequencer.play(id);
    let most = 0;
    let live = [];
    let seen = 0;
    while (ctx.currentTime < turn) {
      ctx.currentTime += 0.05;
      sequencer.pump();
      live.push(...ctx.sources.slice(seen));
      seen = ctx.sources.length;
      live = live.filter((source) => {
        if (source.stopsAt > ctx.currentTime) return true;
        source.onended();
        return false;
      });
      most = Math.max(most, live.length);
    }
    live.forEach((source) => source.onended());
    assert.ok(ctx.sources.every((s) => !s.connected), `${id} disconnects`);
    assert.ok(most < 100, `${id} keeps ${most} sources going`);
    sequencer.play(null);
    ctx.currentTime += 2;
    sequencer.pump();
    assert.equal(sequencer.deckCount, 0, id);
  }
});

test('tracks have a real melody and a loop long enough not to grate', () => {
  for (const [id, { lead }] of Object.entries(TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
    const song = compileTrack(track);
    const loopSeconds = (song.length - song.loopFrom) * song.stepSeconds;
    assert.ok(loopSeconds > 45 && loopSeconds < 90, `${id} loops after ${loopSeconds} s`);
    const melody = parseNotes(track.channels.find((c) => c.instrument === lead).notes, stepsPerBar(track)).events;
    assert.ok(melody.length > 50, `${id} has ${melody.length} melody notes`);
    assert.ok(new Set(melody.flatMap((e) => e.notes)).size >= 8, id);
    const pitches = melody.map((e) => noteToMidi(e.notes[0]));
    pitches.slice(1).forEach((p, i) => assert.ok(Math.abs(p - pitches[i]) <= 12, `${id} leaps at note ${i}`));
  }
});

// --- Scheduling arithmetic -------------------------------------------------------------------

test('patternStep plays the intro once and then loops', () => {
  assert.deepEqual(Array.from({ length: 14 }, (_, i) => patternStep(i, 6, 2)), [0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 2, 3, 4, 5]);
  assert.equal(patternStep(1_000_001, 4, 0), 1);
});

test('step times do not drift over many loops', () => {
  assert.equal(stepTime(3, 0, 0.1), 3);
  near(stepTime(3, 100_000, 0.1), 10_003, 1e-6);
});

test('dueSteps covers every step exactly once whatever the pump timing', () => {
  const seconds = 0.11;
  const seen = [];
  let next = 0;
  let now = 0;
  for (let i = 0; now < 30; i += 1) {
    const result = dueSteps({ startTime: 0.05, seconds, next, now });
    for (const { count, time } of result.due) {
      assert.ok(time >= now && time < now + LOOKAHEAD);
      near(time, stepTime(0.05, count, seconds));
      seen.push(count);
    }
    next = result.next;
    now += [0.025, 0.016, 0.06, 0.031][i % 4];
  }
  assert.ok(seen.length > 270);
  seen.forEach((count, i) => assert.equal(count, i));
});

test('after a stall, missed steps are dropped and the beat is kept', () => {
  const { due, next } = dueSteps({ startTime: 0, seconds: 0.1, next: 3, now: 5.02 });
  assert.deepEqual(due.map((d) => d.count), [51]);
  near(due[0].time, 5.1);
  assert.equal(next, 52);
});

test('rampValue interpolates and clamps', () => {
  const ramp = { from: 1, to: 0, start: 2, end: 4 };
  assert.deepEqual([0, 2, 3, 4, 9].map((t) => rampValue(ramp, t)), [1, 1, 0.5, 0, 0]);
});

test('compileTrack turns steps into seconds and frequencies', () => {
  const song = compileTrack(tinyTrack);
  assert.equal(song.length, 8);
  assert.equal(song.stepSeconds, 0.125);
  assert.deepEqual([...song.steps.keys()].sort(), [0, 4]);
  assert.deepEqual(song.steps.get(4).map((e) => [e.channel, e.duration]), [[0, 0.5], [1, 0.5]]);
  near(song.steps.get(0)[0].freqs[0], noteToHz('C4'));
});

// --- Sequencer -------------------------------------------------------------------------------

function sequencerRig() {
  const ctx = createFakeContext();
  const played = [];
  const synth = {
    musicBus: ctx.createGain(),
    echoBus: ctx.createGain(),
    playNote: (instrument, note) => {
      assert.ok(note.time >= ctx.currentTime, 'scheduled in the past');
      played.push({ instrument, ...note });
    },
  };
  const tracks = { 'music.tiny': tinyTrack, 'music.other': { ...tinyTrack, id: 'music.other' } };
  const sequencer = createSequencer({ ctx, synth, tracks });
  const run = (seconds) => {
    for (const end = ctx.currentTime + seconds; ctx.currentTime < end;) {
      ctx.currentTime += 0.025;
      sequencer.pump();
    }
  };
  return { ctx, played, sequencer, run };
}

test('the sequencer loops from loopFrom and never schedules in the past', (t) => {
  const { played, sequencer, run } = sequencerRig();
  t.after(() => sequencer.play(null));
  sequencer.play('music.tiny');
  run(2.1);
  const lead = played.filter((n) => n.instrument === 'marimba');
  assert.deepEqual(lead.map((n) => Math.round(n.freq)), [262, 330, 330, 330, 330]);
  lead.slice(1).forEach((n, i) => near(n.time - lead[i].time, 0.5));
});

test('asking for the current track does nothing; a new one crossfades', () => {
  const { sequencer, run } = sequencerRig();
  sequencer.play('music.tiny');
  sequencer.play('music.tiny');
  assert.equal(sequencer.deckCount, 1);
  run(1);
  sequencer.play('music.other');
  assert.equal(sequencer.currentId, 'music.other');
  run(0.5);
  assert.equal(sequencer.deckCount, 2, 'both sound mid-fade');
  sequencer.play('music.tiny');
  assert.equal(sequencer.deckCount, 2, 'the fading track is brought back, not restarted');
  run(1.2);
  assert.equal(sequencer.deckCount, 1);
  sequencer.play('music.missing');
  assert.equal(sequencer.currentId, null);
  run(1.2);
  assert.equal(sequencer.deckCount, 0);
});

// --- Synth -----------------------------------------------------------------------------------

test('every instrument builds a legal graph, reaches the bus and cleans up', () => {
  assert.deepEqual([...instrumentNames].sort(), [
    'accordion', 'brass_drone', 'bronze_bell', 'brushed_snare', 'celesta', 'clockwork_tick', 'concertina',
    'contrabass_pad', 'detuned_accordion', 'mandolin', 'marimba', 'metallic_creak', 'muted_trumpet',
    'nylon_guitar', 'pneumatic_hiss', 'surf_pad', 'upright_bass', 'woodblock',
  ]);
  for (const name of instrumentNames) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    for (const [freq, duration] of [[36, 0.05], [440, 1], [2100, 4]]) {
      synth.playNote(name, { freq, time: 1, duration }, synth.musicBus);
    }
    assert.equal(ctx.sources.length, INSTRUMENTS[name].layers.length * 3);
    for (const source of ctx.sources) {
      assert.ok(leadsTo(source, ctx.destination), name);
      assert.ok(source.stopsAt > source.startedAt);
      source.onended();
    }
    assert.ok(ctx.sources.every((s) => !s.connected), `${name} disconnects`);
  }
});

test('the whole SFX catalogue plays through its own bus, never the music bus', () => {
  const required = [
    'step_stone', 'step_stair', 'door', 'ui_move', 'ui_confirm', 'ui_cancel', 'ui_open', 'ui_close', 'pickup', 'puzzle_solve', 'snip',
    'pulley_creak', 'pulley_slide', 'padlock_open', 'water_fill', 'water_pour', 'water_spill', 'lever_latch',
    'wrongness_thrum', 'magnetic_clack', 'shaft_drop', 'shutter_slam', 'chain_snap',
    'oil_squirt', 'dome_crank', 'mat_thud', 'whale_thump', 'chute_slide', 'ladder_drop', 'bulkhead_open',
    'basket_pulley', 'cistern_burp', 'stone_hum',
    'mirror_turn', 'beam_lock', 'card_slot', 'weight_clunk', 'capstan_turn', 'pier_bell', 'awning_retract',
    'alarm_klaxon', 'counterweight_drop', 'harbor_drain', 'printer_clatter', 'archive_unlock', 'deadbolt_slide',
    'chord_culvert', 'chord_cistern', 'chord_triad', 'baffle_slide', 'chord_resolve', 'valve_bleed', 'hydraulic_equalize', 'iris_open',
    'phaselock_surge', 'dispatch_ding', 'cork_pop',
  ];
  assert.equal(required.length, 57);
  assert.deepEqual(Object.keys(SFX).sort(), required.sort());
  for (const [id, sfx] of Object.entries(SFX)) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    assert.equal(synth.playSfx(id), true, id);
    assert.equal(ctx.sources.length, sfx.parts.length, id);
    assert.ok(sfxDuration(sfx) > 0 && sfxDuration(sfx) < 4, id);
    for (const source of ctx.sources) {
      assert.ok(leadsTo(source, ctx.destination), id);
      assert.ok(!leadsTo(source, synth.musicBus), id);
      source.onended();
    }
    assert.ok(ctx.sources.every((s) => !s.connected), `${id} disconnects`);
  }
});

test('effects run out of their own voices without touching the music', () => {
  const ctx = createFakeContext();
  const synth = createSynth(ctx);
  const results = Array.from({ length: 12 }, () => synth.playSfx('wrongness_thrum'));
  assert.equal(results.filter(Boolean).length, 8);
  const before = ctx.sources.length;
  synth.playNote('marimba', { freq: 440, time: 0, duration: 1 }, synth.musicBus);
  assert.ok(ctx.sources.length > before);
  ctx.currentTime = 10;
  assert.equal(synth.playSfx('pickup'), true, 'voices free up');
  assert.equal(synth.playSfx('no_such_sound'), false);
  assert.equal(synth.playSfx('constructor'), false);
});

test('voices resolve from names, partial specs and nonsense', () => {
  for (const name of ['cheryl', 'warm', 'low', 'high', 'reedy']) assert.ok(VOICES[name], name);
  assert.equal(resolveVoice('low').pitch, VOICES.low.pitch);
  assert.equal(resolveVoice('nobody').pitch, VOICES.warm.pitch);
  assert.equal(resolveVoice(undefined).wave, 'noise');
  const custom = resolveVoice({ wave: 'square', pitch: 200, speed: 2 });
  assert.deepEqual([custom.wave, custom.pitch, custom.speed], ['square', 200, 2]);
  const bad = resolveVoice({ wave: 'kazoo', pitch: NaN, speed: 0 });
  assert.deepEqual([bad.wave, bad.pitch, bad.speed], ['triangle', VOICES.warm.pitch, 1]);
  assert.ok(VOICES.cheryl.gain < resolveVoice('warm').gain, 'Cheryl thinks quietly');
});

/** The cast table in docs/ACT-1.md, section 7, plus the Terrace neighbor and Dr. Vane. */
const CAST = {
  widow: ['reed', 392, 0.9],
  laundry_auntie: ['sine', 494, 1.35],
  neighbor: ['sine', 466, 1.3],
  tommaso: ['triangle', 220, 1.05],
  olive_seller: ['pulse', 196, 1.25],
  postman: ['reed', 233, 0.8],
  bellini: ['pulse', 262, 1.15],
  waiter: ['sine', 415, 1.3],
  tile_polisher: ['triangle', 247, 0.95],
  tourist: ['sine', 523, 1.2],
  dog_walker: ['reed', 440, 1.05],
  nina: ['sine', 659, 1.4],
  aldo: ['triangle', 175, 0.75],
  barber: ['pulse', 330, 1.1],
  vera: ['reed', 294, 0.95],
  fisherman: ['triangle', 147, 0.85],
  tavern_keeper: ['sine', 349, 1.45],
  ferryman: ['triangle', 131, 0.6],
  vane: ['reed', 330, 0.75],
};

test('everyone in the cast has a voice of their own, as the build sheet lists it', () => {
  for (const [name, [wave, pitch, speed]] of Object.entries(CAST)) {
    const voice = resolveVoice(name);
    assert.deepEqual([voice.wave, voice.pitch, voice.speed], [wave, pitch, speed], name);
  }
  assert.deepEqual(Object.keys(VOICES).sort(), [...Object.keys(CAST), 'cheryl', 'warm', 'low', 'high', 'reedy'].sort());
  const all = Object.keys(VOICES).map((name) => [name, resolveVoice(name)]);
  all.forEach(([a, va], i) => all.slice(i + 1).forEach(([b, vb]) => {
    const semitones = Math.abs(12 * Math.log2(va.pitch / vb.pitch));
    assert.ok(va.wave !== vb.wave || semitones > 0.9, `${a} and ${b} sound alike`);
  }));
});

test('every voice blips quietly through the effects bus and cleans up', () => {
  for (const name of Object.keys(VOICES)) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    assert.equal(synth.playBlip(name), true, name);
    const [source] = ctx.sources;
    assert.equal(ctx.sources.length, 1);
    assert.ok(leadsTo(source, ctx.destination), name);
    assert.ok(!leadsTo(source, synth.musicBus), name);
    assert.ok(source.stopsAt - source.startedAt < 0.12, `${name} is short`);
    assert.ok(resolveVoice(name).gain <= 0.18, `${name} is quiet`);
    source.onended();
    assert.equal(source.connected, false, `${name} disconnects`);
  }
});

test('blips are rate limited so fast text does not buzz', () => {
  const ctx = createFakeContext();
  const synth = createSynth(ctx);
  assert.equal(synth.playBlip('warm'), true);
  assert.equal(synth.playBlip('warm'), false);
  ctx.currentTime = 0.2;
  assert.equal(synth.playBlip({ wave: 'reed', pitch: 300, speed: 1 }), true);
});

test('generated noise and wavetables are usable samples', () => {
  const noise = noiseSamples(8000);
  assert.deepEqual(noise, noiseSamples(8000));
  assert.ok(noise.every((v) => v >= -1 && v <= 1));
  near(noise.reduce((a, b) => a + b, 0) / noise.length, 0, 0.05);
  for (const harmonics of Object.values(WAVETABLES)) assert.ok(harmonics.every(Number.isFinite));
});

// --- Controller ------------------------------------------------------------------------------

const world = {
  rooms: {
    'terrace.r00': { id: 'terrace.r00', music: 'music.terrace', variants: { saved: { music: 'music.title' }, changed: {} } },
    'terrace.cellar': { id: 'terrace.cellar' },
  },
};
const play = (change = {}) => ({
  mode: 'play', currentRoom: 'terrace.r00', flags: {}, cityPhase: 'normal', script: null,
  screen: { fade: 0, shake: 0, wrongness: 0 }, ...change,
});
const tremor = (screen = { shake: 0.5 }) => play({ mode: 'script', script: { stack: [] }, screen });

test('music follows from state', () => {
  assert.equal(musicForState(null, world), 'music.title');
  assert.equal(musicForState({ mode: 'title' }, world), 'music.title');
  assert.equal(musicForState(play({ mode: 'help', ui: { returnMode: 'title' } }), world), 'music.title');
  assert.equal(musicForState(play({ mode: 'help', ui: { returnMode: 'play' } }), world), 'music.terrace');
  assert.equal(musicForState(play(), world), 'music.terrace');
  assert.equal(musicForState(play(), { rooms: new Map(Object.entries(world.rooms)) }), 'music.terrace');
  assert.equal(musicForState(play({ cityPhase: 'saved' }), world), 'music.title');
  assert.equal(musicForState(play({ cityPhase: 'changed' }), world), 'music.terrace');
  assert.equal(musicForState(play({ currentRoom: 'terrace.cellar' }), world), null);
  assert.equal(musicForState(play({ currentRoom: 'nowhere' }), undefined), null);
  assert.equal(musicForState(tremor(), world), null);
  assert.equal(musicForState(tremor({ wrongness: 0.2 }), world), null);
  assert.equal(musicForState({ ...tremor(), flags: { 'terrace.act0_complete': true } }, world), 'music.terrace');
});

test('without Web Audio the controller does nothing, safely', () => {
  assert.equal(globalThis.AudioContext, undefined);
  const audio = createAudioController();
  for (let i = 0; i < 2; i += 1) {
    audio.playMusic('music.title');
    assert.equal(audio.playSfx('pickup'), false);
    assert.equal(audio.playBlip('warm'), false);
    audio.consumeEvents([{ type: 'sfx', id: 'pickup' }, { type: 'blip', voice: 'low' }, { type: 'music', id: 'music.title' }, { type: 'save' }], play(), world);
    audio.consumeEvents(null, null, null);
    audio.syncMusic(play(), world);
    audio.setMuted(true);
    audio.setMuted(false);
    audio.setVolume(0.4);
    audio.suspend();
    audio.resume();
    assert.equal(audio.unlock(), false);
  }
  assert.equal(audio.currentTrack(), 'music.terrace');
});

test('a context the browser refuses to create is the same as none', () => {
  const audio = createAudioController({ createContext: () => { throw new Error('no device'); } });
  assert.equal(audio.unlock(), false);
  assert.equal(audio.playSfx('pickup'), false);
});

function controllerRig(options = {}) {
  const ctx = createFakeContext(options.context);
  let created = 0;
  const audio = createAudioController({ ...options, createContext: () => { created += 1; return ctx; } });
  return { ctx, audio, created: () => created };
}

test('unlock creates one context and starts the pending track', () => {
  const { ctx, audio, created } = controllerRig({ context: { state: 'suspended' } });
  audio.syncMusic(null, world);
  assert.equal(created(), 0, 'nothing before a gesture');
  assert.equal(audio.unlock(), true);
  assert.equal(audio.unlock(), true);
  assert.equal(created(), 1);
  assert.equal(ctx.state, 'running');
  assert.ok(ctx.sources.length > 0, 'the title track is scheduled');
  assert.equal(audio.playSfx('ui_confirm'), true);
  audio.playMusic(null);
});

test('sounds are not queued up while the tab is hidden', async () => {
  const { audio } = controllerRig();
  audio.unlock();
  audio.suspend();
  assert.equal(audio.playSfx('pickup'), false);
  audio.resume();
  await Promise.resolve();
  assert.equal(audio.playSfx('pickup'), true);
});

test('mute and volume move the master gain, and muted effects are skipped', () => {
  const { ctx, audio } = controllerRig({ initialMuted: true, initialVolume: 0.5 });
  const masters = [];
  const createGain = ctx.createGain;
  ctx.createGain = () => { const node = createGain(); masters.push(node); return node; };
  audio.unlock();
  const master = masters.find((node) => node.outputs.includes(ctx.destination));
  const level = () => master.gain.calls.at(-1).value;
  assert.equal(audio.isMuted(), true);
  assert.equal(level(), 0);
  assert.equal(audio.playSfx('pickup'), false);
  audio.setMuted(false);
  assert.equal(audio.isMuted(), false);
  assert.equal(level(), 0.25);
  assert.equal(audio.playSfx('pickup'), true);
  audio.setVolume(7);
  assert.equal(level(), 1);
  audio.setVolume(NaN);
  assert.equal(level(), 1);
  audio.setMuted(true);
  audio.setVolume(0.5);
  assert.equal(level(), 0, 'volume does not unmute');
});

test('events reach the synth', () => {
  const { ctx, audio } = controllerRig();
  audio.unlock();
  const count = (events) => {
    const before = ctx.sources.length;
    audio.consumeEvents(events);
    return ctx.sources.length - before;
  };
  assert.equal(count([{ type: 'sfx', id: 'pickup' }]), SFX.pickup.parts.length);
  assert.equal(count([{ type: 'blip', voice: { wave: 'triangle', pitch: 220, speed: 1 } }]), 1);
  assert.equal(count([{ type: 'room', from: 'a', to: 'b' }, { type: 'sfx', id: 'unknown' }]), 0);
});

test('a script can choose the music until it ends', () => {
  const audio = createAudioController();
  const scene = play({ mode: 'script', script: { stack: [] } });
  audio.consumeEvents([], scene, world);
  audio.consumeEvents([{ type: 'music', id: 'music.title' }], scene, world);
  assert.equal(audio.currentTrack(), 'music.title');
  audio.syncMusic(scene, world);
  assert.equal(audio.currentTrack(), 'music.title', 'per-frame sync does not undo it');
  audio.syncMusic({ ...scene, currentRoom: 'terrace.cellar' }, world);
  assert.equal(audio.currentTrack(), null, 'a new room does');
  audio.consumeEvents([{ type: 'music', id: 'music.title' }], scene, world);
  audio.syncMusic(play(), world);
  assert.equal(audio.currentTrack(), 'music.terrace', 'the same as after a reload');
});

test('the tremor stays silent between shakes, then the terrace returns', () => {
  const audio = createAudioController();
  audio.syncMusic(play(), world);
  audio.syncMusic(tremor(), world);
  assert.equal(audio.currentTrack(), null);
  audio.syncMusic(tremor({ shake: 0, wrongness: 0 }), world);
  assert.equal(audio.currentTrack(), null);
  audio.syncMusic(play({ flags: { 'terrace.act0_complete': true } }), world);
  assert.equal(audio.currentTrack(), 'music.terrace');
});

test('every sfx reference in engine and data exists in SFX, and every string voice exists in VOICES', () => {
  const missingSfx = [];
  const referencedSfx = new Set();
  const checkSfx = (id, where) => {
    referencedSfx.add(id);
    if (!Object.hasOwn(SFX, id)) missingSfx.push(`${where}: ${id}`);
  };
  const scanData = (node, where) => {
    if (node === null || typeof node !== 'object') return;
    if (!Array.isArray(node) && typeof node.sfx === 'string') checkSfx(node.sfx, where);
    for (const [k, v] of Object.entries(node)) scanData(v, `${where}.${k}`);
  };
  scanData(CONTENT.scripts, 'scripts');
  scanData(CONTENT.rooms, 'rooms');

  // Scan every sfx call and lockSfx string across src/engine/ (including default door SFX and stages).
  const engineDir = new URL('../src/engine/', import.meta.url);
  for (const file of readdirSync(engineDir).filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(new URL(file, engineDir), 'utf8');
    for (const line of src.split('\n')) {
      if (/\bsfx\s*\(/.test(line) || /\blockSfx\s*:/.test(line)) {
        for (const [, id] of line.matchAll(/['"]([a-z][a-z0-9_]*)['"]/g)) checkSfx(id, `engine/${file}`);
      }
    }
  }
  assert.ok(referencedSfx.has('door'), 'door SFX default was scanned');
  assert.deepEqual(missingSfx, [], 'every referenced sfx exists in SFX');

  // Scan every NPC voice across CONTENT.npcs in every zone (no inline voice objects anywhere).
  const missingVoices = [];
  const uncalibratedInline = [];
  for (const [id, npc] of Object.entries(CONTENT.npcs)) {
    if (typeof npc.voice === 'string') {
      if (!Object.hasOwn(VOICES, npc.voice)) missingVoices.push(`${id}: ${npc.voice}`);
    } else if (npc.voice !== undefined) {
      uncalibratedInline.push(id);
    }
  }
  assert.deepEqual(missingVoices, [], 'every string NPC voice exists in VOICES');
  assert.deepEqual(uncalibratedInline, [], 'all NPCs across every zone use calibrated named VOICES presets');
  assert.equal(CONTENT.npcs['terrace.r00.neighbor'].voice, 'neighbor');
  assert.equal(CONTENT.npcs['calavero.nina'].voice, CONTENT.npcs['calavero.nina_named'].voice);
  assert.equal(CONTENT.npcs['selenostat.vane'].voice, 'vane');
});

test('changed Calavero has an 80 px hysteresis gap between waterfront and seabed music zones at y = 944', () => {
  const realWorld = createWorld(CONTENT);
  const city = realWorld.rooms['calavero.city'].variants.changed;
  const waterfront = city.musicZones.find(({ id }) => id === 'waterfront');
  const seabed = city.musicZones.find(({ id }) => id === 'seabed');
  assert.ok(waterfront && seabed);
  const wfBottom = waterfront.rect[1] + waterfront.rect[3];
  const sbTop = seabed.rect[1];
  assert.ok(wfBottom < 944 && sbTop > 944, `seam y=944 sits inside [${wfBottom}, ${sbTop}]`);
  assert.equal(sbTop - wfBottom, 80, '80 px hysteresis buffer matches upper<->waterfront');

  const state = createState(realWorld, { room: 'calavero.city', spawn: 'from_p1', startMode: 'play' });
  state.cityPhase = 'changed';
  // Enter waterfront, then walk back and forth across the seawall steps at y = 944: zone must not oscillate.
  state.cheryl = { ...state.cheryl, x: 752, y: 880 };
  updateMusicZone(state, realWorld);
  assert.equal(state.musicZone, 'waterfront');
  for (const y of [910, 943, 944, 945, 944, 943, 960, 980]) {
    state.cheryl.y = y;
    updateMusicZone(state, realWorld);
    assert.equal(state.musicZone, 'waterfront', `stays waterfront at y=${y}`);
  }
  // Stepping fully onto the sea-bed switches cleanly to seabed, and walking back onto the steps holds seabed.
  state.cheryl.y = 984;
  updateMusicZone(state, realWorld);
  assert.equal(state.musicZone, 'seabed');
  for (const y of [980, 960, 945, 944, 943, 910]) {
    state.cheryl.y = y;
    updateMusicZone(state, realWorld);
    assert.equal(state.musicZone, 'seabed', `stays seabed at y=${y}`);
  }
  state.cheryl.y = 900;
  updateMusicZone(state, realWorld);
  assert.equal(state.musicZone, 'waterfront');
});

test('terrace Act 0 climax separates shutter_slam and chain_snap with a wait', () => {
  const steps = CONTENT.scripts['terrace.act0.climax'];
  const slam = steps.findIndex((s) => s.sfx === 'shutter_slam');
  const snap = steps.findIndex((s) => s.sfx === 'chain_snap');
  assert.ok(slam >= 0 && snap > slam);
  const wait = steps.slice(slam + 1, snap).reduce((sum, s) => sum + (s.wait ?? 0), 0);
  assert.ok(wait >= 15, `expected delay between shutter_slam and chain_snap, got ${wait} ticks`);
});
