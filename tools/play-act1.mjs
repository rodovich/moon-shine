// Plays Acts 0 and 1 in real Chrome, using trusted input only.
// Usage: node tools/play-act1.mjs keyboard|touch [url]
// The page's main.js gets one extra line so state can be read. State is never written.
// tools/play-act2.mjs runs this file too, and carries on from the end of it through `onward`.
import { mkdir } from 'node:fs/promises';
const mode = process.argv[2];
const onward = globalThis.playOnward;
if (!['keyboard', 'touch'].includes(mode)) {
  console.error('Usage: node tools/play-act1.mjs keyboard|touch [url]');
  process.exit(2);
}
const { chromium } = await import('playwright').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return import('/tmp/moon-shine-pw/node_modules/playwright/index.mjs');
});
const touch = mode === 'touch';
const url = process.argv[3] ?? 'https://rodovich.github.io/moon-shine/';
const T = 'terrace.r00.', I = 'terrace.', N = 'calavero.', C = 'calavero.city.';
const U01 = 'selenostat.u01', U02 = 'selenostat.u02';
const output = onward ? 'out/act2-chrome' : 'out/act1-chrome';
await mkdir(output, { recursive: true });
const started = Date.now();
const log = (...a) => console.log(mode, `${((Date.now() - started) / 1000).toFixed(1)}s`, ...a);
setTimeout(() => { log('TIMED OUT'); process.exit(2); }, onward ? 900000 : 300000).unref();

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext(touch
  ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }
  : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
let problems = 0;
let browserErrors = 0;
page.on('console', m => { if (m.type() === 'error') { browserErrors++; log('console error', m.text()); } });
page.on('pageerror', e => { browserErrors++; log('page error', e.message); });
await page.route('**/src/main.js', async route => {
  const res = await route.fetch();
  await route.fulfill({ response: res, body: `${await res.text()}\nwindow.__g = { get state() { return state; }, world };\n` });
});
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest === this.context.destination && this.context instanceof AudioContext) {
      const an = this.context.createAnalyser();
      an.fftSize = 2048;
      connect.call(this, an);
      window.__audio = { ctx: this.context, an };
    }
    return connect.call(this, dest, ...rest);
  };
  window.__peak = async (ms) => {
    if (!window.__audio) return { state: 'none', peak: 0 };
    const { ctx, an } = window.__audio, buf = new Float32Array(an.fftSize);
    let peak = 0; const end = performance.now() + ms;
    while (performance.now() < end) {
      an.getFloatTimeDomainData(buf);
      for (const v of buf) peak = Math.max(peak, Math.abs(v));
      await new Promise(r => setTimeout(r, 20));
    }
    return { state: ctx.state, peak: +peak.toFixed(4) };
  };
});

async function load() {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__g);
  await page.evaluate(async () => {
    const at = p => import(new URL(p, document.baseURI).href);
    window.__e = { ...(await at('src/engine/world.js')), ...(await at('src/engine/pathfinding.js')), ...(await at('src/engine/ui-layout.js')) };
  });
}
const S = () => page.evaluate(() => {
  const s = window.__g.state;
  return { mode: s.mode, x: s.cheryl?.x, y: s.cheryl?.y, facing: s.cheryl?.facing, focus: s.ui.focusTarget, path: !!s.path,
    inv: s.inventory, eq: s.equippedItem, cur: s.ui.invCursor, invFocus: s.ui.invFocus, overlay: s.screen.overlay,
    flags: s.flags, phase: s.cityPhase, notes: s.notebook.map(({ id }) => id), tick: s.tick, room: s.currentRoom, fade: s.screen.fade, camera: s.camera,
    choice: s.script?.choice?.options.map(({ text }) => text),
    choiceCursor: s.script?.choice?.cursor, titleCursor: s.ui.titleCursor,
    scene: s.script?.stack[0]?.id,
    say: s.script?.wait?.type === 'say' && s.script.wait.left === null };
});
const sleep = ms => page.waitForTimeout(ms);
async function until(test, what, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    const s = await S();
    if (test(s)) return s;
    if (Date.now() > end) throw new Error(`gave up: ${what} ${JSON.stringify(s)}`);
    await sleep(10);
  }
}
const press = async key => { await page.keyboard.press(key, { delay: 50 }); await sleep(50); };
async function tapAt(x, y) {
  const b = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width / 384]; });
  await page.touchscreen.tap(b[0] + (x + 0.5) * b[2], b[1] + (y + 0.5) * b[2]);
  await sleep(60);
}
// expr is evaluated in the page with e = engine exports and s = state
const rect = (expr) => page.evaluate(`(() => { const e = window.__e, s = window.__g.state; return ${expr}; })()`);
const tapRect = async expr => { const r = await rect(expr); await tapAt(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)); };

const plan = id => page.evaluate(id => {
  const e = window.__e, { state: s, world: w } = window.__g;
  const room = e.currentRoom(s, w);
  const door = room.doors?.find((candidate) => candidate.id === id);
  const ent = door ?? e.findEntity(s, w, id);
  if (!ent) throw new Error(`No ${id} in ${room.id}`);
  const open = door && e.isDoorOpen(door, s, w);
  const grid = e.buildCollisionGrid(room, s, w);
  const place = door
    ? { footprint: door.rect, reach: open ? e.rectCenter(door.rect) : door.reach }
    : { ...ent, footprint: e.getFootprint(ent, w) };
  const p = e.findPathToEntity(grid, [s.cheryl.x, s.cheryl.y], place, { smooth: false });
  const cam = e.cameraFor(s, w);
  const vis = (x, y) => x >= 0 && y >= 0 && x < 384 && y < 216 && !e.hitTestUI(x, y, s, w);
  let hit = null, ground = null;
  const [hx, hy, hw, hh] = door ? door.hitRect ?? door.rect : e.getHitRect(ent, w);
  const spots = [[hx + hw / 2, hy + hh / 2]];
  for (let y = hy; y < hy + hh; y += 2) for (let x = hx; x < hx + hw; x += 2) spots.push([x, y]);
  for (const [wx, wy] of spots) {
    const x = Math.floor(wx - cam.x), y = Math.floor(wy - cam.y);
    if (vis(x, y) && e.targetAt(s, w, x + cam.x, y + cam.y)?.id === id) { hit = [x, y]; break; }
  }
  for (const [px, py] of [...p.points].reverse()) {
    const x = Math.floor(px - cam.x), y = Math.floor(py - cam.y);
    if (vis(x, y) && !e.targetAt(s, w, x + cam.x, y + cam.y)) { ground = [x, y]; break; }
  }
  return { points: p.points, facing: p.facing, reached: p.reached, hit, ground, open, to: door?.to };
}, id);

const held = new Set();
async function hold(keys) {
  for (const k of [...held]) if (!keys.includes(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of keys) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
async function interact(id) {
  const origin = (await S()).room;
  const initial = await plan(id);
  if (!initial.reached) throw new Error(`cannot reach ${id}`);
  if (touch) {
    for (let i = 0; i < 24; i++) {
      const p = await plan(id);
      const at = p.hit ?? p.ground;
      if (!at) throw new Error(`nothing to tap for ${id}`);
      await tapAt(...at);
      const s = await until(s => !s.path || s.mode !== 'play' || s.room !== origin, `walk to ${id}`);
      if (s.mode !== 'play' || s.room !== origin) return;
      if (p.hit) break;
    }
  } else {
    const p = initial;
    const tolerance = 1.5;
    for (const [x, y] of p.points) {
      const end = Date.now() + 5000;
      for (;;) {
        const s = await S();
        const keys = [];
        if (s.x < x - tolerance) keys.push('ArrowRight'); else if (s.x > x + tolerance) keys.push('ArrowLeft');
        if (s.y < y - tolerance) keys.push('ArrowDown'); else if (s.y > y + tolerance) keys.push('ArrowUp');
        if (s.mode !== 'play' || s.room !== origin) {
          await hold([]);
          return;
        }
        if (!keys.length) break;
        if (Date.now() > end) throw new Error(`stuck walking to ${id} at ${s.x},${s.y} wanting ${x},${y}`);
        await hold(keys);
      }
    }
    await hold([]);
    if (p.open) {
      await until(s => s.room === p.to, `enter ${p.to}`);
      return;
    }
    await sleep(40);
    if ((await S()).focus !== id) {
      const facing = p.facing.split('-').map(dir => ({
        up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
      })[dir]);
      await hold(facing);
      await sleep(20);
      await hold([]);
    }
    await sleep(60);
    const s = await S();
    if (s.focus !== id) throw new Error(`facing ${s.focus}, not ${id}`);
    await press('Enter');
  }
  await until(s => s.mode !== 'play' || s.room !== origin, `interaction with ${id}`, 4000);
}
async function read(ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const s = await S();
    if (s.mode !== 'script' || s.choice) return s;
    if (Date.now() > end) throw new Error('script did not end');
    if (s.say) { if (touch) await tapRect('e.UI_LAYOUT.dialog.box'); else await press('Enter'); } else await sleep(20);
  }
}
async function look(id, ms) {
  await interact(id);
  return read(ms);
}
/** Pick an option of the open choice by its text, crossing a grid of them if there are many. */
async function choose(text) {
  let s = await read();
  const index = s.choice?.indexOf(text) ?? -1;
  if (index < 0) throw new Error(`no option ${text} in ${JSON.stringify(s.choice)}`);
  if (touch) return tapRect(`e.choiceRects(s)[${index}]`);
  const columns = Math.max(1, Math.ceil(s.choice.length / await rect('e.UI_LAYOUT.choice.maxRows')));
  for (let n = 0; n < 12 && (s = await S()).choiceCursor !== index; n++) {
    const gap = index - s.choiceCursor;
    await press(columns === 1 || Math.abs(gap) >= columns
      ? (gap > 0 ? 'ArrowDown' : 'ArrowUp') : (gap > 0 ? 'ArrowRight' : 'ArrowLeft'));
  }
  await press('Enter');
}
async function use(item, id, ms) {
  let s = await S();
  if (s.eq !== item) {
    if (touch) await tapRect('e.UI_LAYOUT.hud.bag'); else await press(process.env.BAG || 'KeyI');
    s = await until(q => q.mode === 'inventory', 'inventory opens', 3000);
    const idx = s.inv.indexOf(item);
    if (idx < 0) throw new Error(`not carrying ${item}`);
    if (touch) {
      await tapRect(`e.inventorySlotRect(${idx})`);
      s = await S();
      if (s.eq !== item && s.mode === 'inventory') await tapRect(`e.inventorySlotRect(${idx})`);
    } else {
      const columns = await rect('e.UI_LAYOUT.inventory.columns');
      while ((s = await S()).invFocus !== 'items') await press('ArrowUp');
      for (let n = 0; n < 12 && (s = await S()).cur !== idx; n++) {
        const gap = idx - s.cur;
        await press(Math.abs(gap) >= columns
          ? (gap > 0 ? 'ArrowDown' : 'ArrowUp') : (gap > 0 ? 'ArrowRight' : 'ArrowLeft'));
      }
      await press('Enter');
    }
    await until(q => q.eq === item && q.mode === 'play', `equip ${item}`, 3000);
  }
  return look(id, ms);
}
const check = (ok, what, extra = '') => { if (!ok) problems++; log(ok ? 'ok  ' : 'FAIL', what, extra); };
const shot = name => page.screenshot({ path: `${output}/${mode}-${name}.png` });
const peak = ms => page.evaluate(ms => window.__peak(ms), ms);
async function start(id) {
  const index = await rect(`e.titleButtons(s).findIndex(b => b.id === '${id}')`);
  if (index < 0) throw new Error(`title option ${id} is missing`);
  if (touch) return tapRect(`e.titleButtons(s)[${index}].rect`);
  while ((await S()).titleCursor !== index) await press('ArrowRight');
  await press('Enter');
}
const mute = () => touch ? tapRect('e.UI_LAYOUT.hud.mute') : press('KeyM');

async function door(id, to) {
  await interact(id);
  await until(s => s.room === to, `enter ${to}`);
}

async function drop(id, label, to) {
  const s = await look(id);
  if (s.choice?.[0] !== label || s.choice?.[1] !== '(Not yet)') {
    throw new Error(`missing one-way warning for ${id}`);
  }
  if (touch) await tapRect('e.choiceRects(s)[0]');
  else {
    if (s.choiceCursor !== 0) await press('ArrowUp');
    await press('Enter');
  }
  await until(q => q.room === to, `land in ${to}`);
  return read();
}

try {
  await load();
  check((await S()).mode === 'title', 'starts at the title');
  const beforeInput = await peak(200);
  check(beforeInput.peak < 0.001, 'audio is silent before trusted input', JSON.stringify(beforeInput));
  await start('start');
  await until(s => s.mode !== 'title', 'game starts');
  await read();
  const a = await peak(1500);
  check(a.state === 'running' && a.peak > 0.005, 'sound plays after first input', JSON.stringify(a));
  await mute(); await sleep(400);
  const m = await peak(600);
  check(m.peak < 0.001, 'mute silences it', JSON.stringify(m));
  await mute(); await sleep(400);
  const u = await peak(1500);
  check(u.peak > 0.005, 'unmute restores it', JSON.stringify(u));

  await look(T + 'porch_table_note');
  for (const id of ['rubber_stopper', 'watering_can', 'pruning_shears', 'laundry_pulley']) await look(T + id);
  await use(I + 'pruning_shears', T + 'trellis_vine');
  let s = await look(T + 'laundry_pulley');
  check(s.inv.includes('terrace.coldbox_key'), 'key obtained');

  // Reload mid-game with sound muted: progress and the mute setting should both survive.
  await mute(); await sleep(200);
  const before = [...s.inv].sort().join();
  await load();
  await shot('continue');
  await start('continue');
  s = await until(q => q.mode === 'play', 'continue');
  check([...s.inv].sort().join() === before, 'progress survives reload');
  const r = await peak(1000);
  check(r.peak < 0.001, 'mute survives reload', JSON.stringify(r));
  await mute();

  await use(I + 'coldbox_key', T + 'garden_coldbox');
  await use(I + 'rubber_stopper', T + 'catch_basin');
  await use(I + 'watering_can', T + 'terrace_tap');
  await use(I + 'watering_can', T + 'catch_basin');
  s = await S();
  check(!!s.flags['terrace.coldbox_unlatched'], 'box unlatched');
  await interact(T + 'garden_coldbox');
  const t0 = await S(), w0 = Date.now();
  await sleep(2500); await shot('scene');
  const t1 = await S();
  log('ticks per second', ((t1.tick - t0.tick) / ((Date.now() - w0) / 1000)).toFixed(1));
  s = await read(25000);
  await sleep(800); await shot('end');
  check(s.flags[I + 'act0_complete'] && !s.overlay && s.room === 'terrace.r00', 'Act 0 complete');

  // Sample the presentation state at the first frame in the city.
  await page.evaluate(() => {
    window.__entryFade = new Promise(resolve => {
      const sample = () => {
        const s = window.__g.state;
        if (s.currentRoom === 'calavero.city') resolve(s.screen.fade);
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  });
  await door(T + 'city_door', 'calavero.city');
  check(await rect('window.__entryFade') >= 0.9, 'first city frame is covered by the door fade');
  await until(s => s.scene === 'calavero.arrival' && s.camera, 'arrival pan starts');
  await until(s => s.camera?.y >= 990, 'arrival pan reaches the harbor');
  await shot('arrival');
  s = await read();
  check(s.flags[N + 'arrival_seen'] && s.camera === null, 'arrival pan returns control');
  const city = await page.evaluate(() => {
    const { state, world } = window.__g;
    const e = window.__e;
    const room = e.currentRoom(state, world);
    const grid = e.buildCollisionGrid(room, state, world);
    const from = [state.cheryl.x, state.cheryl.y];
    const quay = room.districts.find(({ id }) => id === 'r07');
    const to = [936, quay.rect[1] + 24];
    const start = performance.now();
    const path = e.findPath(grid, from, to);
    return { rows: room.ground.length, columns: room.ground[0].length,
      pathMs: performance.now() - start, end: path?.at(-1), to };
  });
  check(city.columns === 96 && city.rows === 72, '96×72 Calavero loaded');
  check(city.pathMs < 16 && city.end?.join() === city.to.join(),
    'gate-to-quay path takes under 16 ms', `${city.pathMs.toFixed(2)} ms`);

  await use(I + 'pruning_shears', C + 'widow_branch');
  await look(N + 'widow');
  await look(N + 'tommaso');
  await look(N + 'olive_seller');
  await look(N + 'postman');
  await use(N + 'auntie_postcard', N + 'laundry_auntie');
  await look(N + 'postman');
  await use(N + 'anise_breadcrumbs', N + 'fisherman');
  await use(N + 'lead_sinker', N + 'olive_seller');
  await use(N + 'meridian_brass_weight', N + 'tommaso');
  s = await use(N + 'bakery_cellar_key', C + 'cellar_door');
  check(s.flags[N + 'scale_settled'] && s.flags[N + 'p1_bakery_open'], 'bakery thread complete');
  await door(C + 'p1_cellar', U01);
  await until(q => q.flags[N + 'first_descent_seen'], 'first-descent intro');
  await read();
  if (!(await S()).flags['selenostat.bottle_seen']) await look(U01 + '.hatch_zero');
  check((await S()).flags['selenostat.bottle_seen'], 'Bottle revealed in U01');
  await look(U01 + '.gear_tooth');
  await door(U01 + '.p1_ladder', 'calavero.city');

  await look(N + 'aldo');
  await look(N + 'barber');
  await use(I + 'pruning_shears', C + 'conservatory_vines');
  await use(N + 'oil_can', C + 'skylight_crank');
  s = await look(C + 'skylight_crank');
  check(s.flags[N + 'p5_conservatory_open'], 'conservatory thread complete');
  await drop(C + 'p5_grate', '(Climb down)', U01);
  await look(U01 + '.telemetry_card');
  s = await look(U01 + '.mezz_ladder');
  check(s.flags[N + 'u01_mezzanine_ladder_down'], 'mezzanine ladder released');
  await door(U01 + '.p1_ladder', 'calavero.city');

  await use(N + 'felt_mat', C + 'humming_flagstone');
  s = await use(N + 'copper_coil', N + 'nina');
  check(s.flags[N + 'p2_tower_chute_open'] && s.flags[N + 'act1_complete'],
    'bell-tower thread and Act 1 completion scene');
  await drop(C + 'p2_chute', '(Slide down)', U02);
  s = await look(U02 + '.bulkhead_lever');
  check(s.flags[N + 'u02_bulkhead_open'], 'U02 escape released');
  await door(U02 + '.west_door', U01);
  await door(U01 + '.p1_ladder', 'calavero.city');
  s = await S();
  const rewards = [N + 'meridian_brass_weight', N + 'meridian_envelope',
    'selenostat.gear_tooth', 'selenostat.telemetry_card'];
  check(rewards.every(id => s.inv.includes(id)), 'all four carry-forward rewards');
  const final = s;
  await load();
  await start('continue');
  s = await until(q => q.mode === 'play', 'resume after Act 1');
  check(s.room === final.room && !s.overlay && [...s.inv].sort().join() === [...final.inv].sort().join() &&
    Object.keys(final.flags).every(id => s.flags[id] === final.flags[id]), 'Act 1 progress survives reload');
  await shot('complete');
  await onward?.({ look, use, door, choose, read, until, check, shot, state: S });
} catch (e) {
  problems++;
  log('FAIL', e.message);
  await shot('failure').catch(error => log('screenshot failed', error.message));
} finally {
  await browser.close();
}
check(browserErrors === 0, 'zero console or page errors', String(browserErrors));
log(problems ? `${problems} problem(s)` : 'all passed');
process.exitCode = problems ? 1 : 0;
