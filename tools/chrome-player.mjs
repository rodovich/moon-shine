// A person at real Chrome: trusted key presses or taps only. Every Chrome playthrough uses this.
// The page's main.js gets one extra line so state can be read. State is never written, though
// a playthrough may begin from a save, as if the player had stopped there earlier.
import { mkdir } from 'node:fs/promises';
import { SAVE_KEY } from '../src/browser/storage.js';
import { needsGoal, nextStageMove } from './stage-solvers.mjs';

/** How often a passer-by may step in front of one target before the player gives up on it. */
export const PASSERBY_LIMIT = 5;
/** How long Chrome may take to open a page. A browser that is slower than this is never going to. */
export const OPENING_MS = 25000;
const PASSERBY_REACH = 40; // room pixels within which one may have had the tap instead

export const LIVE = 'https://rodovich.github.io/moon-shine/';

const findChromium = async () => (await import('playwright').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return import('/tmp/moon-shine-pw/node_modules/playwright/index.mjs');
})).chromium;

/**
 * `mode` is 'keyboard' or 'touch'. `save` is the text of a save to find on arrival.
 * `chromium`, `now` and `print` are for tests, which bring a browser and clock of their own.
 */
export async function createPlayer({
  mode, output, url = LIVE, label = mode, limit = 300000, save = null,
  chromium = null, now = Date.now, print = console.log,
}) {
  chromium ??= await findChromium();
  const touch = mode === 'touch';
  await mkdir(output, { recursive: true });
  const started = now();
  const log = (...a) => print(label, `${((now() - started) / 1000).toFixed(1)}s`, ...a);
  // Each part of starting up is named as it begins and timed as it ends, so that a stall says where
  // it is. Playwright gives evaluate() and tap() no time limit of their own.
  let doing = 'nothing yet';
  let last = 'nothing yet';
  async function stage(name, work) {
    doing = name;
    log('....', name);
    const from = now();
    const result = await work();
    log('step', `${name}: done in ${((now() - from) / 1000).toFixed(1)}s`);
    doing = `between steps, after: ${name}`;
    return result;
  }
  const timer = setTimeout(() => { log('TIMED OUT', `while: ${doing}; last passed: ${last}`); process.exit(2); }, limit);
  timer.unref();

  const opening = setTimeout(() => { log('STALLED', `opening the browser, while: ${doing}`); process.exit(75); }, OPENING_MS);
  opening.unref();
  const browser = await stage('launch browser', () => chromium.launch({ channel: 'chrome', headless: true }))
    .catch((error) => { clearTimeout(opening); throw error; });
  doing = 'open page';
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

  if (save) {
    log('step', `seed save ready to inject (${save.length} characters)`);
    // Only an empty store gets the seed, so a reload goes on from the game's own save.
    await page.addInitScript(([key, text]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, text);
    }, [SAVE_KEY, save]);
  } else {
    log('step', 'no seed save: starting with an empty store');
  }
  clearTimeout(opening);
  log('step', 'page opened');

  async function load() {
    await stage(`load page ${url}`, () => page.goto(url, { waitUntil: 'load' }));
    await stage('wait for the game to boot', () => page.waitForFunction(() => window.__g));
    await stage('import engine helpers', () => page.evaluate(async () => {
      const at = p => import(new URL(p, document.baseURI).href);
      window.__e = { ...(await at('src/engine/world.js')), ...(await at('src/engine/pathfinding.js')), ...(await at('src/engine/ui-layout.js')) };
    }));
  }
  const S = () => page.evaluate(() => {
    const s = window.__g.state;
    return { mode: s.mode, x: s.cheryl?.x, y: s.cheryl?.y, facing: s.cheryl?.facing, focus: s.ui.focusTarget, path: !!s.path,
      inv: s.inventory, eq: s.equippedItem, cur: s.ui.invCursor, invFocus: s.ui.invFocus, overlay: s.screen.overlay,
      flags: s.flags, phase: s.cityPhase, notes: s.notebook.map(({ id }) => id),
      tick: s.tick, room: s.currentRoom, fade: s.screen.fade, camera: s.camera,
      choice: s.script?.choice?.options.map(({ text }) => text),
      choiceCursor: s.script?.choice?.cursor, titleCursor: s.ui.titleCursor,
      scene: s.script?.stack[0]?.id, stage: s.script?.stage ?? null,
      say: s.script?.wait?.type === 'say' && s.script.wait.left === null };
  });
  const sleep = ms => page.waitForTimeout(ms);
  async function until(test, what, ms = 15000) {
    const end = now() + ms;
    for (;;) {
      const s = await S();
      if (test(s)) return s;
      if (now() > end) throw new Error(`gave up: ${what} ${JSON.stringify(s)}`);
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
    // A tap on a passer-by goes nowhere, so the ground has to be clear of them as well.
    const covers = e.getVisibleEntities(room, s, w).filter((entity) => entity.ambient).map((entity) => e.getHitRect(entity, w));
    for (const [px, py] of [...p.points].reverse()) {
      const x = Math.floor(px - cam.x), y = Math.floor(py - cam.y);
      const isCovered = covers.some((r) => e.inRect(r, x + cam.x, y + cam.y));
      if (vis(x, y) && !isCovered && !e.targetAt(s, w, x + cam.x, y + cam.y)) { ground = [x, y]; break; }
    }
    return { points: p.points, facing: p.facing, reached: p.reached, hit, ground, open, to: door?.to };
  }, id);

  const OPPOSITE = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
  const held = new Set();
  async function hold(keys) {
    for (const k of [...held]) if (!keys.includes(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of keys) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
  }
  /**
   * Let go of each arrow key in the page itself, on the frame that she comes level with `x` or `y`, as a finger
   * would. Left to this script the release comes late on a busy machine, and she walks on into doors.
   */
  const letGoAt = (x, y, near) => page.evaluate(([x, y, near]) => {
    const mine = window.__letGo = {};
    const released = new Set();
    const from = window.__g.state.cheryl;
    const [sx, sy] = [Math.sign(x - from.x), Math.sign(y - from.y)];
    const up = (code) => {
      if (released.has(code)) return;
      released.add(code);
      window.dispatchEvent(new KeyboardEvent('keyup', { key: code, code, bubbles: true }));
    };
    const watch = () => {
      if (window.__letGo !== mine) return;
      const { cheryl } = window.__g.state;
      if (sx && (x - cheryl.x) * sx <= near) up(sx > 0 ? 'ArrowRight' : 'ArrowLeft');
      if (sy && (y - cheryl.y) * sy <= near) up(sy > 0 ? 'ArrowDown' : 'ArrowUp');
      requestAnimationFrame(watch);
    };
    watch();
  }, [x, y, near]);
  const stopLettingGo = () => page.evaluate(() => { window.__letGo = null; });
  /** The slug of the passer-by nearest to `id` or to her, if one is close enough to have been in the way. */
  const passerbyNear = (id) => page.evaluate(([id, reach]) => {
    const e = window.__e, { state: s, world: w } = window.__g;
    const target = e.findEntity(s, w, id);
    const spots = [s.cheryl, ...(target ? [target] : [])];
    const gap = (walker) => Math.min(...spots.map(({ x, y }) => Math.hypot(walker.x - x, walker.y - y)));
    const [nearest] = e.getVisibleEntities(e.currentRoom(s, w), s, w).filter((entity) => entity.ambient)
      .sort((a, b) => gap(a) - gap(b));
    return nearest && gap(nearest) <= reach ? nearest.id.split('.').at(-1) : null;
  }, [id, PASSERBY_REACH]);
  /**
   * Walk to `id` and tap it or press the key. People stroll about, and one who gets the tap instead
   * only shows a bubble: then nothing has opened, so let them move on and try again.
   */
  async function interact(id) {
    for (let met = 0; ;) {
      const blocker = await attempt(id);
      if (!blocker) return;
      met++;
      log('note', `passer-by ${blocker} stepped in the way of ${id} (${met} of ${PASSERBY_LIMIT})`);
      if (met >= PASSERBY_LIMIT) throw new Error(`passers-by kept getting in the way of ${id}`);
      await sleep(500);
    }
  }
  /** One try. If nothing came of it, returns the slug of the passer-by who was in the way. */
  async function attempt(id) {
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
        if (s.mode !== 'play' || s.room !== origin) return null;
        if (p.hit) break;
      }
    } else {
      const p = initial;
      const tolerance = 1.5;
      for (const [i, [x, y]] of p.points.entries()) {
        const [prev, next] = [p.points[i - 1], p.points[i + 1]];
        const isTurn = !prev || !next || Math.sign(next[0] - x) !== Math.sign(x - prev[0]) || Math.sign(next[1] - y) !== Math.sign(y - prev[1]);
        if (isTurn) await letGoAt(x, y, tolerance);
        const end = now() + 5000;
        for (;;) {
          const s = await S();
          // On a straight leg a point that is behind her has served. To go back for it can overshoot it for ever.
          const isBehind = (axis, at) => {
            const way = isTurn ? 0 : Math.sign(next[axis] - p.points[i][axis]);
            return way === 0 ? Math.abs(at - p.points[i][axis]) <= tolerance : (at - p.points[i][axis]) * way >= -tolerance;
          };
          if (!isTurn && s.mode === 'play' && s.room === origin && isBehind(0, s.x) && isBehind(1, s.y)) break;
          const keys = [];
          if (s.x < x - tolerance) keys.push('ArrowRight'); else if (s.x > x + tolerance) keys.push('ArrowLeft');
          if (s.y < y - tolerance) keys.push('ArrowDown'); else if (s.y > y + tolerance) keys.push('ArrowUp');
          if (s.mode !== 'play' || s.room !== origin) {
            if (isTurn) await stopLettingGo();
            await hold([]);
            return null;
          }
          if (!keys.length) {
            // The page has let go already. This lets go of the same keys here, before the next leg presses its own.
            if (isTurn) {
              await stopLettingGo();
              await hold([]);
            }
            break;
          }
          if (now() > end) throw new Error(`stuck walking to ${id} at ${s.x},${s.y} wanting ${x},${y}`);
          // Past a turn already: the page lets go only for the way she was coming, so stand still and ask it again.
          if (isTurn && keys.some((key) => held.has(OPPOSITE[key]))) {
            await hold([]);
            await letGoAt(x, y, tolerance);
            continue;
          }
          await hold(keys);
        }
      }
      await hold([]);
      if (p.open) {
        await until(s => s.room === p.to, `enter ${p.to}`);
        return null;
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
      if (s.mode !== 'play') return null; // Turning can press her into a shut door, which answers.
      if (s.focus !== id) {
        const blocker = await passerbyNear(id);
        if (blocker) return blocker;
        throw new Error(`facing ${s.focus}, not ${id}`);
      }
      await press('Enter');
    }
    const answered = s => s.mode !== 'play' || s.room !== origin;
    // Seen at once: by the time nothing has come of it, he may have walked on.
    const blocker = await passerbyNear(id);
    for (const end = now() + 1000; now() < end; await sleep(10)) if (answered(await S())) return null;
    if (blocker) return blocker;
    await until(answered, `interaction with ${id}`, 3000);
    return null;
  }
  /** Make the next press towards solving the open close-up, or towards `goal` in one that has several ends. */
  async function playStage(open, goal) {
    const next = nextStageMove(open, goal);
    if (!next) await sleep(20);
    else if (touch) await tapAt(Math.floor(next.rect.x + next.rect.w / 2), Math.floor(next.rect.y + next.rect.h / 2));
    else await press(next.key);
  }
  /** Turn the azimuth mirror to a detent and lock it. */
  async function sight(detent) {
    const end = now() + 10000;
    for (let s = await read(); ; s = await S()) {
      if (s.stage?.id !== 'beacons_eye') {
        if (s.say || s.mode !== 'script') return;
        throw new Error(`not at the collimator: ${JSON.stringify(s.stage)}`);
      }
      if (now() > end) throw new Error(`the mirror never locked on detent ${detent}`);
      await playStage(s.stage, detent);
    }
  }
  /**
   * Read on, solving any close-up, until the script ends, a choice opens, a close-up opens that could end
   * in several ways, or `stop` says so.
   */
  async function read(ms = 20000, stop = () => false) {
    const end = now() + ms;
    for (;;) {
      const s = await S();
      if (s.mode !== 'script' || s.choice || (s.stage && needsGoal(s.stage)) || stop(s)) return s;
      if (now() > end) throw new Error('script did not end');
      if (s.stage) await playStage(s.stage);
      else if (s.say) { if (touch) await tapRect('e.UI_LAYOUT.dialog.box'); else await press('Enter'); } else await sleep(20);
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
    const columns = await rect('e.choiceGrid(s).columns');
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
  const check = (ok, what, extra = '') => { if (!ok) problems++; last = what; log(ok ? 'ok  ' : 'FAIL', what, extra); };
  const shot = name => page.screenshot({ path: `${output}/${mode}-${name}.png` });
  const peak = ms => page.evaluate(ms => window.__peak(ms), ms);
  /** Press a title button. Use `enter` to wait for the game as well. */
  async function start(id) {
    await stage(`press title button ${id}`, async () => {
      const index = await rect(`e.titleButtons(s).findIndex(b => b.id === '${id}')`);
      if (index < 0) throw new Error(`title option ${id} is missing`);
      if (touch) return tapRect(`e.titleButtons(s)[${index}].rect`);
      for (let n = 0; (await S()).titleCursor !== index; n++) {
        if (n > 12) throw new Error(`the title cursor never reached ${id}`);
        await press('ArrowRight');
      }
      return press('Enter');
    });
  }
  /** Leave the title by a button. A save made during a script resumes in it, so any mode but the title will do. */
  async function enter(id, ready = (s) => s.mode !== 'title') {
    await start(id);
    const s = await stage(id === 'continue' ? 'resume the save' : 'begin a new game',
      () => until(ready, id === 'continue' ? 'the save loads' : 'the game starts'));
    log('step', `gameplay entered: ${s.mode} mode in ${s.room}, ${s.phase} phase`);
    return s;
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

  async function fail(error) {
    problems++;
    log('FAIL', error.message);
    await shot('failure').catch((e) => log('screenshot failed', e.message));
  }
  /** Close the browser and report. Returns the number of problems. */
  async function finish() {
    doing = 'close browser';
    await browser.close();
    clearTimeout(timer);
    check(browserErrors === 0, 'zero console or page errors', String(browserErrors));
    log(problems ? `${problems} problem(s)` : 'all passed');
    return problems;
  }

  return {
    page, log, load, start, enter, state: S, sleep, until, read, look, use, choose, sight, door, drop,
    interact, press, rect, check, shot, peak, mute, fail, finish,
  };
}
