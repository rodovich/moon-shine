import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  compileTrack, createSequencer, dueSteps, noteToMidi, parseNotes, patternStep,
  stepSeconds, stepsPerBar, validateTrack,
} from '../src/audio/music.js';
import { INSTRUMENTS, SFX, createSynth, sfxDuration } from '../src/audio/synth.js';
import { CONTENT } from '../src/data/index.js';
import { MUSIC_TRACKS } from '../src/data/music/index.js';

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

const near = (actual, expected, tolerance = 1e-9) => (
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not near ${expected}`));

const instrumentNames = Object.keys(INSTRUMENTS);

const M4_TRACK_SPECS = {
  'music.seabed': {
    bpm: 72,
    beatsPerBar: 4,
    bar: 4 * 60 / 72,
    lead: 'celesta',
    uses: ['celesta', 'woodblock', 'pneumatic_hiss', 'contrabass_pad', 'surf_pad'],
  },
  'music.deep_arch': {
    bpm: 76,
    beatsPerBar: 5,
    bar: 5 * 60 / 76,
    lead: 'celesta',
    uses: ['contrabass_pad', 'bronze_bell', 'metallic_creak', 'brass_drone', 'pneumatic_hiss'],
  },
  'music.core': {
    bpm: 118,
    beatsPerBar: 6,
    bar: 6 * 60 / 118,
    lead: 'muted_trumpet',
    uses: ['muted_trumpet', 'concertina', 'celesta', 'brass_drone', 'contrabass_pad', 'bronze_bell', 'clockwork_tick'],
  },
  'music.epilogue': {
    bpm: 96,
    beatsPerBar: 3,
    bar: 3 * 60 / 96,
    lead: 'celesta',
    uses: ['nylon_guitar', 'celesta', 'surf_pad', 'upright_bass'],
  },
};

const M4_RANGES = {
  brass_drone: ['E2', 'E4'],
  bronze_bell: ['D2', 'D5'],
  celesta: ['F4', 'C7'],
  clockwork_tick: ['C5', 'C7'],
  concertina: ['F#4', 'C6'],
  contrabass_pad: ['E1', 'D3'],
  metallic_creak: ['E2', 'E4'],
  muted_trumpet: ['D4', 'C6'],
  nylon_guitar: ['E2', 'B5'],
  pneumatic_hiss: ['C4', 'C6'],
  surf_pad: ['C4', 'C5'],
  upright_bass: ['E1', 'G3'],
  woodblock: ['C4', 'C6'],
};

const M4_SFX = [
  'chord_culvert',
  'chord_cistern',
  'chord_triad',
  'baffle_slide',
  'chord_resolve',
  'valve_bleed',
  'hydraulic_equalize',
  'iris_open',
  'phaselock_surge',
  'dispatch_ding',
  'cork_pop',
];

test('all 12 soundtrack tracks are registered alphabetically in MUSIC_TRACKS', () => {
  const keys = Object.keys(MUSIC_TRACKS);
  assert.equal(keys.length, 12);
  assert.deepEqual(keys, [...keys].sort());
  for (const id of Object.keys(M4_TRACK_SPECS)) {
    assert.ok(Object.hasOwn(MUSIC_TRACKS, id), `${id} registered`);
    assert.equal(MUSIC_TRACKS[id].id, id);
    assert.deepEqual(validateTrack(MUSIC_TRACKS[id], instrumentNames), [], id);
    assert.deepEqual(JSON.parse(JSON.stringify(MUSIC_TRACKS[id])), MUSIC_TRACKS[id], `${id} is plain data`);
    assert.equal(MUSIC_TRACKS[id].loopFrom % stepsPerBar(MUSIC_TRACKS[id]), 0, `${id} loops on a bar line`);
  }
});

test('all 4 Act 3 & Epilogue tracks match meter, tempo, instrumentation, and 45-65 s loops', () => {
  for (const [id, spec] of Object.entries(M4_TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
    assert.equal(track.bpm, spec.bpm, `${id} bpm`);
    assert.equal(track.beatsPerBar, spec.beatsPerBar, `${id} beatsPerBar`);
    near(stepsPerBar(track) * stepSeconds(track), spec.bar);
    const used = track.channels.map((c) => c.instrument);
    for (const inst of spec.uses) {
      assert.ok(used.includes(inst), `${id} uses ${inst}`);
    }
    const song = compileTrack(track);
    const loopSeconds = (song.length - song.loopFrom) * song.stepSeconds;
    assert.ok(loopSeconds >= 45 && loopSeconds <= 66, `${id} loops in ${loopSeconds.toFixed(2)} s`);
  }
});

test('all 4 new tracks respect <= 8 simultaneous voices and legal instrument ranges', () => {
  for (const id of Object.keys(M4_TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
    const voices = Array(compileTrack(track).length).fill(0);
    for (const { instrument, notes } of track.channels) {
      const [low, high] = M4_RANGES[instrument].map(noteToMidi);
      for (const event of parseNotes(notes, stepsPerBar(track)).events) {
        for (const note of event.notes) {
          const midi = noteToMidi(note);
          assert.ok(midi >= low && midi <= high, `${id}: ${instrument} out of range on ${note}`);
        }
        for (let i = 0; i < event.steps; i += 1) voices[event.step + i] += event.notes.length;
      }
    }
    assert.ok(Math.max(...voices) <= 8, `${id} uses ${Math.max(...voices)} voices`);
  }
});

test('all 4 new tracks have memorable melodic contour and weave Cheryl F#-E-D-A leitmotif', () => {
  const motif = ['F#5', 'E5', 'D5', 'A4'];
  for (const [id, { lead }] of Object.entries(M4_TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
    const events = parseNotes(track.channels.find((c) => c.instrument === lead).notes, stepsPerBar(track)).events;
    assert.ok(events.length > 50, `${id} has ${events.length} melody events`);
    const names = events.map((e) => e.notes[0]);
    assert.ok(new Set(names).size >= 8, `${id} has >= 8 distinct pitches`);
    const pitches = names.map(noteToMidi);
    pitches.slice(1).forEach((p, i) => {
      assert.ok(Math.abs(p - pitches[i]) <= 12, `${id} leaps > 12 semitones at melody note ${i}`);
    });
    const hasMotif = names.some((_, i) => motif.every((n, j) => names[i + j] === n));
    assert.ok(hasMotif, `${id} weaves Cheryl F#-E-D-A leitmotif`);
  }
});

test('all 4 new tracks loop for 10 minutes with zero timing drift', () => {
  for (const [id, spec] of Object.entries(M4_TRACK_SPECS)) {
    const track = MUSIC_TRACKS[id];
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
          assert.equal(
            patternStep(count, song.length, song.loopFrom),
            patternStep(count - loop, song.length, song.loopFrom),
            id,
          );
        }
        expected += 1;
      }
      next = result.next;
    }
    assert.ok(expected > song.length + 5 * loop, `${id} looped cleanly over 10 minutes`);
    near(loop * seconds / spec.bar, Math.round(loop / stepsPerBar(track)), 1e-9);
  }
});

test('all 4 new tracks play full loops and crossfade cleanly through mock Web Audio', () => {
  for (const id of Object.keys(M4_TRACK_SPECS)) {
    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    const sequencer = createSequencer({ ctx, synth, tracks: MUSIC_TRACKS });
    const song = compileTrack(MUSIC_TRACKS[id]);
    const turn = (song.length + stepsPerBar(MUSIC_TRACKS[id])) * song.stepSeconds;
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
    assert.ok(ctx.sources.every((s) => !s.connected), `${id} disconnects all nodes`);
    assert.ok(most < 100, `${id} peak live sources: ${most}`);
    sequencer.play(null);
    ctx.currentTime += 2;
    sequencer.pump();
    assert.equal(sequencer.deckCount, 0, `${id} tears down deck`);
  }

  // Verify Act 3 & Finale crossfade chain.
  for (const [from, to] of [
    ['music.harbor_changed', 'music.seabed'],
    ['music.seabed', 'music.deep_arch'],
    ['music.deep_arch', 'music.core'],
    ['music.core', 'music.epilogue'],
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

test('bronze_bell instrument builds legal audio graph and cleans up', () => {
  const ctx = createFakeContext();
  const synth = createSynth(ctx);
  for (const [freq, duration] of [[73.42, 0.5], [146.83, 2], [587.33, 4]]) {
    synth.playNote('bronze_bell', { freq, time: 0.5, duration }, synth.musicBus);
  }
  assert.equal(ctx.sources.length, INSTRUMENTS.bronze_bell.layers.length * 3);
  for (const source of ctx.sources) {
    assert.ok(leadsTo(source, ctx.destination));
    assert.ok(leadsTo(source, synth.musicBus));
    assert.ok(source.stopsAt > source.startedAt);
    source.onended();
  }
  assert.ok(ctx.sources.every((s) => !s.connected));
});

test('all 11 new Act 3 & Finale SFX build legal graphs on the effects bus and clean up', () => {
  assert.equal(M4_SFX.length, 11);
  for (const id of M4_SFX) {
    assert.ok(Object.hasOwn(SFX, id), `SFX.${id} exists`);
    const sfx = SFX[id];
    const dur = sfxDuration(sfx);
    assert.ok(dur > 0 && dur < 4, `${id} duration ${dur} s is within bounds`);

    const ctx = createFakeContext();
    const synth = createSynth(ctx);
    assert.equal(synth.playSfx(id), true, `playSfx(${id})`);
    assert.equal(ctx.sources.length, sfx.parts.length, `${id} part count`);
    for (const source of ctx.sources) {
      assert.ok(leadsTo(source, ctx.destination), `${id} reaches destination`);
      assert.ok(!leadsTo(source, synth.musicBus), `${id} stays off musicBus`);
      assert.ok(source.stopsAt > source.startedAt, `${id} stops after start`);
      source.onended();
    }
    assert.ok(ctx.sources.every((s) => !s.connected), `${id} disconnects cleanly`);
  }
});

test('the culvert plays LOW and HIGH round a silent middle, the cistern only MID, and the triad all three', () => {
  const pitches = (id) => SFX[id].parts.filter(({ wave }) => wave === 'hollow').map(({ freq }) => freq);
  assert.deepEqual(['chord_culvert', 'chord_cistern', 'chord_triad'].map(pitches), [['F#4', 'G4'], ['D4'], ['F#4', 'D4', 'G4']]);
  // Nothing at all sounds in the gap, not even breath, for as long as the missing beat would have.
  const spans = SFX.chord_culvert.parts.map(({ at = 0, dur }) => [at, at + dur]);
  const high = Math.min(...spans.map(([from]) => from).filter((from) => from > 0));
  const low = Math.max(...spans.filter(([from]) => from < high).map(([, to]) => to));
  assert.ok(high - low >= 0.4, `a gap of ${high - low} s`);
  // Its two notes keep the places they have in the whole chord.
  const starts = (id) => SFX[id].parts.filter(({ wave }) => wave === 'hollow').map(({ at }) => at);
  assert.deepEqual(starts('chord_culvert'), [starts('chord_triad')[0], starts('chord_triad')[2]]);
});

test('new Act 3 SFX never interrupt or starve music playback', () => {
  const ctx = createFakeContext();
  const synth = createSynth(ctx);
  const sequencer = createSequencer({ ctx, synth, tracks: MUSIC_TRACKS });
  sequencer.play('music.core');
  ctx.currentTime += 0.25;
  sequencer.pump();

  const played = M4_SFX.map((id) => synth.playSfx(id));
  assert.equal(played.filter(Boolean).length, 8, 'SFX cap stays at 8 voices');
  const before = ctx.sources.length;
  ctx.currentTime += 0.25;
  sequencer.pump();
  assert.ok(ctx.sources.length > before, 'music keeps scheduling while SFX budget is full');

  ctx.currentTime += 5;
  assert.equal(synth.playSfx('cork_pop'), true, 'SFX budget recovers cleanly');
  sequencer.play(null);
  ctx.currentTime += 2;
  sequencer.pump();
  ctx.sources.forEach((s) => s.onended?.());
  assert.ok(ctx.sources.every((s) => !s.connected));
});

test('all 57 sound effects are played somewhere: by a script, a door or the engine itself', () => {
  const played = new Set();
  const collect = (value) => {
    if (value === null || typeof value !== 'object') return;
    if (!Array.isArray(value) && typeof value.sfx === 'string') played.add(value.sfx);
    Object.values(value).forEach(collect);
  };
  collect(CONTENT.scripts);
  collect(CONTENT.rooms);
  // The engine and its menus name theirs in calls to sfx(ctx, ...).
  const engine = new URL('../src/engine/', import.meta.url);
  for (const file of readdirSync(engine)) {
    const calls = readFileSync(new URL(file, engine), 'utf8').split('\n').filter((line) => line.includes('sfx(ctx, '));
    for (const call of calls) for (const [, id] of call.matchAll(/'(\w+)'/g)) played.add(id);
  }
  const ids = Object.keys(SFX);
  assert.equal(ids.length, 57);
  assert.deepEqual(ids.filter((id) => !played.has(id)), [], 'defined but never played');
});

test('the U04 machinery plays its own sounds, and the Change plays them in order', () => {
  const sounds = (id) => CONTENT.scripts[id].flatMap(({ sfx }) => sfx ?? []);
  assert.ok(sounds('selenostat.u04.interlock_console.slot').includes('card_slot'));
  assert.ok(sounds('selenostat.u04.p3_deadbolt.unbolt').includes('deadbolt_slide'));
  assert.ok(sounds('selenostat.u04.diagnostic_printer.read').includes('printer_clatter'));
  const machinery = ['counterweight_drop', 'alarm_klaxon', 'printer_clatter'];
  assert.deepEqual(sounds('selenostat.act2.great_city_change').filter((id) => machinery.includes(id)), machinery);
});
