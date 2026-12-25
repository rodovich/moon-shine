// Plays Acts 0 and 1 in real Chrome, using trusted input only.
// Usage: node tools/play-act1.mjs keyboard|touch [url]
import { createPlayer } from './chrome-player.mjs';

const [mode, url] = process.argv.slice(2);
if (!['keyboard', 'touch'].includes(mode)) {
  console.error('Usage: node tools/play-act1.mjs keyboard|touch [url]');
  process.exit(2);
}
const T = 'terrace.r00.', I = 'terrace.', N = 'calavero.', C = 'calavero.city.';
const U01 = 'selenostat.u01', U02 = 'selenostat.u02';
const {
  page, log, load, enter, state, sleep, until, read, look, use, door, drop,
  interact, rect, check, shot, peak, mute, fail, finish,
} = await createPlayer({ mode, url, output: 'out/act1-chrome' });

try {
  await load();
  check((await state()).mode === 'title', 'starts at the title');
  const beforeInput = await peak(200);
  check(beforeInput.peak < 0.001, 'audio is silent before trusted input', JSON.stringify(beforeInput));
  await enter('start');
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
  s = await enter('continue', q => q.mode === 'play');
  check([...s.inv].sort().join() === before, 'progress survives reload');
  const r = await peak(1000);
  check(r.peak < 0.001, 'mute survives reload', JSON.stringify(r));
  await mute();

  await use(I + 'coldbox_key', T + 'garden_coldbox');
  await use(I + 'rubber_stopper', T + 'catch_basin');
  await use(I + 'watering_can', T + 'terrace_tap');
  await use(I + 'watering_can', T + 'catch_basin');
  s = await state();
  check(!!s.flags['terrace.coldbox_unlatched'], 'box unlatched');
  await interact(T + 'garden_coldbox');
  const t0 = await state(), w0 = Date.now();
  await sleep(2500); await shot('scene');
  const t1 = await state();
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
  if (!(await state()).flags['selenostat.bottle_seen']) await look(U01 + '.hatch_zero');
  check((await state()).flags['selenostat.bottle_seen'], 'Bottle revealed in U01');
  await look(U01 + '.gear_tooth');
  await door(U01 + '.p1_ladder', 'calavero.city');

  await use('selenostat.gear_tooth', N + 'aldo');
  await look(N + 'barber');
  s = await look(C + 'barber_mirror');
  check(s.inv.includes(N + 'copper_coil'), "the coil is out of the barber's radio");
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
  s = await state();
  const rewards = [N + 'meridian_brass_weight', N + 'meridian_envelope',
    'selenostat.gear_tooth', 'selenostat.telemetry_card'];
  check(rewards.every(id => s.inv.includes(id)), 'all four carry-forward rewards');
  const final = s;
  await load();
  s = await enter('continue', q => q.mode === 'play');
  check(s.room === final.room && !s.overlay && [...s.inv].sort().join() === [...final.inv].sort().join() &&
    Object.keys(final.flags).every(id => s.flags[id] === final.flags[id]), 'Act 1 progress survives reload');
  await shot('complete');
} catch (e) {
  await fail(e);
}
process.exitCode = await finish() ? 1 : 0;
