import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelContext, createPixelCanvas } from '../tools/pixel-canvas.js';
import { setCanvasFactory, createSurface, VIEW_W, VIEW_H } from '../src/gfx/surface.js';
import { PORTRAITS, PORTRAIT_SIZE, clearPortraitCache, getPortrait, portraitFor } from '../src/gfx/portraits.js';
import {
  drawTitle, drawCalaveroSkyline, WATER_PULSE_PERIOD, WATER_PULSE_DURATION,
} from '../src/gfx/title.js';
import { titleMenu } from '../src/gfx/ui.js';
import { CONTENT } from '../src/data/index.js';
import { createWorld } from '../src/engine/world.js';
import { createState } from '../src/engine/state.js';
import { startScript } from '../src/engine/script.js';
import { step } from '../src/engine/simulation.js';

setCanvasFactory(createPixelCanvas);

// Enforce strictly whole-pixel canvas coordinates across all portrait & title drawing.
for (const name of ['fillRect', 'drawImage', 'translate']) {
  const draw = PixelContext.prototype[name];
  PixelContext.prototype[name] = function checked(...args) {
    for (const n of args) if (typeof n === 'number' && !Number.isInteger(n)) throw new Error(`${name} got non-integer ${n}`);
    return draw.apply(this, args);
  };
}

const RESIDENT_MOODS = [
  ['ferryman', 'awake', 'ferryman_awake'],
  ['bellini', 'lamppost', 'bellini_lamppost'],
  ['tommaso', 'loaves', 'tommaso_loaves'],
  ['aldo', 'stamp', 'aldo_stamp'],
  ['nina', 'grin', 'nina_grin'],
  ['vera', 'fog', 'vera_fog'],
  ['postman', 'relaxed', 'postman_relaxed'],
  ['tavern_keeper', 'relaxed', 'tavern_keeper_relaxed'],
];

const world = createWorld(CONTENT);

function collectScriptDialogs(scriptId, { phase = 'normal', flags = {}, items = [] } = {}) {
  const state = createState(world, { startMode: 'play' });
  state.cityPhase = phase;
  Object.assign(state.flags, flags);
  state.inventory.push(...items);
  const events = [];
  startScript({ state, world, events }, scriptId);
  const seen = [];
  let lastKey = null;
  for (let i = 0; i < 600 && state.script; i++) {
    const dlg = state.script.dialog;
    if (dlg) {
      const key = `${dlg.by}|${dlg.portrait}|${dlg.mood ?? ''}|${dlg.pages[0]?.join(' ')}`;
      if (key !== lastKey) {
        lastKey = key;
        seen.push({
          by: dlg.by,
          portrait: dlg.portrait,
          mood: dlg.mood ?? null,
          resolved: portraitFor(dlg.portrait ?? dlg.by, dlg.mood),
          text: dlg.pages.flat().join(' '),
        });
      }
    }
    const wait = state.script.wait;
    if (wait?.type === 'choice') {
      step(state, world, { cancel: true });
    } else if (wait?.type === 'say') {
      step(state, world, { interact: true });
    } else {
      step(state, world, {});
    }
  }
  return seen;
}

test('all 8 resident portrait mood variants render opaque 48x48 and preserve fixed backdrops', () => {
  clearPortraitCache();
  for (const [base, mood, expected] of RESIDENT_MOODS) {
    assert.ok(PORTRAITS.includes(expected), `PORTRAITS includes ${expected}`);
    assert.equal(portraitFor(base, mood), expected);
    assert.equal(portraitFor(`calavero.${base}`, mood), expected);
    assert.equal(portraitFor(`calavero.${base}_named`, mood), expected);
    // Unknown moods gracefully fall back to the default portrait.
    assert.equal(portraitFor(`calavero.${base}`, 'startled'), base);

    const a = getPortrait(base);
    const b = getPortrait(expected);
    assert.deepEqual([b.width, b.height], [PORTRAIT_SIZE, PORTRAIT_SIZE]);
    for (let i = 3; i < b.data.length; i += 4) assert.equal(b.data[i], 255, `${expected} opaque`);

    // Top backdrop pixels must remain identical so the character stays recognizable.
    for (const [cx, cy] of [[0, 0], [47, 0], [2, 2], [45, 2]]) {
      const idx = (cy * PORTRAIT_SIZE + cx) * 4;
      assert.deepEqual(
        [b.data[idx], b.data[idx + 1], b.data[idx + 2]],
        [a.data[idx], a.data[idx + 1], a.data[idx + 2]],
        `${expected} keeps same backdrop at (${cx},${cy})`,
      );
    }

    // Faces must visibly differ from default.
    let diff = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) diff++;
    }
    assert.ok(diff >= 25, `${expected} differs visibly from ${base} (${diff} px)`);
  }
  assert.equal(portraitFor('calavero.ferryman_awake'), 'ferryman_awake');
});

test('barber and barber_calm portraits paint consistent red-and-white stripes across the entire shirt', () => {
  clearPortraitCache();
  for (const name of ['barber', 'barber_calm']) {
    const img = getPortrait(name);
    const isRed = (x, y) => {
      const i = (y * PORTRAIT_SIZE + x) * 4;
      return img.data[i] > 140 && img.data[i + 1] < 90 && img.data[i + 2] < 70;
    };
    const isLight = (x, y) => {
      const i = (y * PORTRAIT_SIZE + x) * 4;
      return img.data[i] > 200 && img.data[i + 1] > 190 && img.data[i + 2] > 170;
    };
    // Both left chest (x=15) and right chest (x=33) must alternate red stripes and white shirt bands.
    let leftRed = 0, leftWhite = 0, rightRed = 0, rightWhite = 0;
    for (let y = 37; y < 48; y++) {
      if (isRed(15, y)) leftRed++;
      if (isLight(15, y)) leftWhite++;
      if (isRed(33, y)) rightRed++;
      if (isLight(33, y)) rightWhite++;
    }
    assert.ok(leftRed >= 3 && leftWhite >= 6, `${name} left shirt has red=${leftRed}, white=${leftWhite}`);
    assert.ok(rightRed >= 3 && rightWhite >= 6, `${name} right shirt has red=${rightRed}, white=${rightWhite}`);
  }
});

test('dialogue scripts wire the right portrait moods on key scenes and revert on saved night', () => {
  // Ferryman: awake on bell ring & awake talk, asleep on saved night!
  const bellLines = collectScriptDialogs('calavero.pier_bell.ring', {
    flags: { 'calavero.bell_clapper_fitted': true },
  }).filter((d) => d.by === 'calavero.ferryman_awake');
  assert.ok(bellLines.length >= 2);
  for (const line of bellLines) assert.equal(line.resolved, 'ferryman_awake');

  const awakeTalk = collectScriptDialogs('calavero.ferryman.talk', {
    flags: { 'calavero.ferryman_awake': true },
  });
  assert.equal(awakeTalk[0].resolved, 'ferryman_awake');

  const savedFerryman = collectScriptDialogs('calavero.ferryman.talk', {
    phase: 'saved',
    flags: { 'calavero.ferryman_awake': true },
  });
  assert.equal(savedFerryman[0].resolved, 'ferryman');

  // Bellini lamppost dodge
  const lamppost = collectScriptDialogs('calavero.bellini.lamppost', { phase: 'changed' });
  assert.equal(lamppost[0].resolved, 'bellini_lamppost');

  // Tommaso giant loaves
  const loaves = collectScriptDialogs('calavero.tommaso.talk', {
    phase: 'changed',
    flags: { 'calavero.scale_settled': true },
  });
  assert.equal(loaves[0].resolved, 'tommaso_loaves');

  // Aldo 1866 Meridian stamp recognition
  const stamp = collectScriptDialogs('calavero.aldo.recognize', {
    flags: { 'calavero.first_descent_seen': true },
  });
  assert.ok(stamp.length >= 3);
  for (const line of stamp) assert.equal(line.resolved, 'aldo_stamp');

  // Nina copper coil working
  const coil = collectScriptDialogs('calavero.nina.coil', {
    flags: { 'calavero.met_nina': true },
    items: ['calavero.copper_coil'],
  });
  assert.ok(coil.some((d) => d.resolved === 'nina_grin'), 'Nina grins when coil works');

  // Vera delighted by fog
  const fog = collectScriptDialogs('calavero.vera.talk', { phase: 'changed' });
  assert.equal(fog[0].resolved, 'vera_fog');

  // Postman and Tavern-Keeper relaxed on saved night
  const postmanSaved = collectScriptDialogs('calavero.postman.talk', { phase: 'saved' });
  assert.equal(postmanSaved[0].resolved, 'postman_relaxed');

  const keeperSaved = collectScriptDialogs('calavero.tavern_keeper.talk', { phase: 'saved' });
  assert.equal(keeperSaved[0].resolved, 'tavern_keeper_relaxed');
});

test('title screen renders Calavero landmarks, brass glints, and the 14-second water ring pulse', () => {
  const renderTitle = (tick, hasSave = false, cursor = 0) => {
    const s = createSurface(VIEW_W, VIEW_H);
    drawTitle(s.ctx, tick, titleMenu({ ui: { hasSave, titleCursor: cursor } }));
    return s.canvas;
  };

  const nosave = renderTitle(120, false, 0);
  const saved = renderTitle(120, true, 1);
  assert.notDeepEqual(nosave.data, saved.data);

  // Verify landmark color signatures exist in their expected skyline regions!
  const colorsIn = (canvas, x0, y0, w, h) => {
    const set = new Set();
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const i = (y * canvas.width + x) * 4;
        set.add(`#${[0, 1, 2].map((c) => canvas.data[i + c].toString(16).padStart(2, '0')).join('')}`);
      }
    }
    return set;
  };
  // Glass Conservatory dome (sea-glass cyan/mint on left hill)
  const domeColors = colorsIn(nosave, 16, 86, 38, 34);
  assert.ok(domeColors.has('#a8d6c8') || domeColors.has('#d9f0e0'), 'Conservatory sea-glass dome present');
  // Aldo's big blue clock dial (cobalt #2c4aa8 lower left)
  const clockColors = colorsIn(nosave, 46, 138, 28, 28);
  assert.ok(clockColors.has('#2c4aa8'), 'Aldo cobalt-blue clock dial present');
  // No. 4 cottage (teal door #4ea8a8 + warm glowing window #fffbe8 upper right)
  const no4Colors = colorsIn(nosave, 306, 76, 26, 30);
  assert.ok(no4Colors.has('#4ea8a8') && no4Colors.has('#fffbe8'), 'No. 4 cottage teal door & warm window present');
  // Striped Sea-Beacon Bell-Tower breaking the right roofline (above hill height, right of logo E)
  const towerColors = colorsIn(nosave, 342, 54, 20, 62);
  assert.ok(towerColors.has('#c96a48') && towerColors.has('#f4e4c1') && towerColors.has('#e8c568'), 'Striped Bell-Tower & brass bell present');

  // 14-second water ring pulse (840 ticks): calm before 840, visible during pulse, gone after duration.
  assert.equal(WATER_PULSE_PERIOD, 840);
  const waterStrip = (canvas) => canvas.data.slice(174 * VIEW_W * 4, 187 * VIEW_W * 4);
  const pulseTick = WATER_PULSE_PERIOD + Math.floor(WATER_PULSE_DURATION / 2);
  // Compare two frames with identical wave step (tick / 12) except one is in the 14s pulse and one is not:
  // 868 -> step 72; 868 - 840 = 28 -> step 2 (not same step), so check direct water ring color presence!
  const calmColors = colorsIn(renderTitle(28, true, 1), 100, 174, 80, 14);
  const pulseColors = colorsIn(renderTitle(pulseTick, true, 1), 100, 174, 80, 14);
  assert.ok(!calmColors.has('#e8f4ec') && !calmColors.has('#9ebcd4'), 'no water ring before 14s');
  assert.ok(pulseColors.has('#e8f4ec') || pulseColors.has('#9ebcd4'), 'subtle moonlit water ring fires at 14s');
  const afterColors = colorsIn(renderTitle(WATER_PULSE_PERIOD + WATER_PULSE_DURATION + 4, true, 1), 100, 174, 80, 14);
  assert.ok(!afterColors.has('#e8f4ec') && !afterColors.has('#9ebcd4'), 'water ring fades out cleanly');
  assert.notDeepEqual(waterStrip(renderTitle(pulseTick, true, 1)), waterStrip(renderTitle(0, true, 1)));
});

test('drawCalaveroSkyline paints cleanly at arbitrary strip sizes and palettes for credits_roll', () => {
  for (const [w, h, palette] of [[384, 90, 'night'], [384, 72, 'dusk'], [200, 80, 'night'], [140, 64, 'dusk']]) {
    const s = createSurface(w, h);
    s.ctx.fillStyle = '#121a40';
    s.ctx.fillRect(0, 0, w, h);
    const result = drawCalaveroSkyline(s.ctx, { x: 0, y: 0, w, h, tick: 60, palette });
    assert.ok(Array.isArray(result.windows), `${w}x${h} returns windows list`);
    // Must actually paint pixels over the background!
    let painted = 0;
    for (let i = 0; i < s.canvas.data.length; i += 4) {
      if (s.canvas.data[i] !== 0x12 || s.canvas.data[i + 1] !== 0x1a || s.canvas.data[i + 2] !== 0x40) painted++;
    }
    assert.ok(painted > w * h * 0.2, `${w}x${h} painted ${painted} pixels`);
  }
});
