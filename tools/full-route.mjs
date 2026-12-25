// The whole game in one sitting, as chapters for play-full.mjs and tests/play-full.test.js.
// Acts 0 and 1 are written out here. Acts 2 and 3 are the segments of their own routes, played
// end to end, with the walks between them that the parallel runs skip by loading a seed.
import { SEGMENTS as ACT_2 } from './act2-route.mjs';
import { SEGMENTS as ACT_3 } from './act3-route.mjs';

const T = 'terrace.r00.', I = 'terrace.', N = 'calavero.', C = 'calavero.city.', CITY = 'calavero.city';
const S = 'selenostat.', U01 = S + 'u01', U02 = S + 'u02', U04 = S + 'u04';

const act2 = (name, before = async () => {}) => ({
  name: `Act 2 ${name}`,
  async play(player) {
    await before(player);
    await ACT_2[name].play(player);
  },
});

const act3 = Object.entries(ACT_3).map(([name, { approach, play }]) => ({
  name: /^(epilogue|finale)/.test(name) ? `Saved night ${name}` : `Act 3 ${name}`,
  async play(player) {
    await approach?.(player);
    await play(player);
  },
}));

export const CHAPTERS = [
  {
    name: 'Act 0 terrace',
    async play({ enter, state, read, look, use, check, shot }) {
      check((await state()).mode === 'title', 'starts at the title');
      await shot('title');
      let s = await enter('start');
      check(s.phase === 'normal' && s.inv.length === 0, 'a new game, from nothing');
      await read();
      for (const id of ['porch_table_note', 'rubber_stopper', 'watering_can', 'pruning_shears']) await look(T + id);
      await use(I + 'pruning_shears', T + 'trellis_vine');
      s = await look(T + 'laundry_pulley');
      check(s.inv.includes(I + 'coldbox_key'), 'key obtained');
      await use(I + 'coldbox_key', T + 'garden_coldbox');
      await use(I + 'rubber_stopper', T + 'catch_basin');
      await use(I + 'watering_can', T + 'terrace_tap');
      await use(I + 'watering_can', T + 'catch_basin');
      s = await look(T + 'garden_coldbox', 30000);
      check(s.flags[I + 'act0_complete'] && s.room === 'terrace.r00', 'Act 0 complete');
    },
  },
  {
    name: 'Act 1 bakery',
    async play({ door, until, read, state, look, use, check, shot }) {
      await door(T + 'city_door', CITY);
      await until((q) => q.scene === N + 'arrival', 'the arrival starts');
      let s = await read(30000);
      check(s.flags[N + 'arrival_seen'] && s.camera === null, 'arrival in Calavero');
      await shot('arrival');
      await use(I + 'pruning_shears', C + 'widow_branch');
      for (const id of ['widow', 'tommaso', 'olive_seller', 'postman']) await look(N + id);
      await use(N + 'auntie_postcard', N + 'laundry_auntie');
      await look(N + 'postman');
      await use(N + 'anise_breadcrumbs', N + 'fisherman');
      await use(N + 'lead_sinker', N + 'olive_seller');
      await use(N + 'meridian_brass_weight', N + 'tommaso');
      s = await use(N + 'bakery_cellar_key', C + 'cellar_door');
      check(s.flags[N + 'scale_settled'] && s.flags[N + 'p1_bakery_open'], 'bakery thread complete');
      await door(C + 'p1_cellar', U01);
      await until((q) => q.flags[N + 'first_descent_seen'], 'the first descent starts');
      await read();
      if (!(await state()).flags[S + 'bottle_seen']) await look(U01 + '.hatch_zero');
      s = await look(U01 + '.gear_tooth');
      check(s.flags[S + 'bottle_seen'] && s.inv.includes(S + 'gear_tooth'), 'the bottle is seen in U01');
      await door(U01 + '.p1_ladder', CITY);
    },
  },
  {
    name: 'Act 1 conservatory',
    async play({ door, drop, look, use, check }) {
      await use(S + 'gear_tooth', N + 'aldo');
      await look(N + 'barber');
      check((await look(C + 'barber_mirror')).inv.includes(N + 'copper_coil'), 'the coil is out of the radio');
      await use(I + 'pruning_shears', C + 'conservatory_vines');
      await use(N + 'oil_can', C + 'skylight_crank');
      let s = await look(C + 'skylight_crank');
      check(s.flags[N + 'p5_conservatory_open'], 'conservatory thread complete');
      await drop(C + 'p5_grate', '(Climb down)', U01);
      await look(U01 + '.telemetry_card');
      s = await look(U01 + '.mezz_ladder');
      check(s.flags[N + 'u01_mezzanine_ladder_down'], 'mezzanine ladder released');
      await door(U01 + '.p1_ladder', CITY);
    },
  },
  {
    name: 'Act 1 bell tower',
    async play({ door, drop, look, use, check }) {
      await use(N + 'felt_mat', C + 'humming_flagstone');
      let s = await use(N + 'copper_coil', N + 'nina');
      check(s.flags[N + 'act1_complete'], 'Act 1 complete');
      await drop(C + 'p2_chute', '(Slide down)', U02);
      s = await look(U02 + '.bulkhead_lever');
      check(s.flags[N + 'u02_bulkhead_open'], 'U02 escape released');
      await door(U02 + '.west_door', U01);
      await door(U01 + '.p1_ladder', CITY);
    },
  },
  act2('underground'),
  act2('archive'),
  act2('harbor'),
  act2('plaza'),
  act2('change', async ({ door, read }) => {
    await door(C + 'p3_door', U04);
    await read();
  }),
  ...act3,
];

/** Play every chapter in turn, in one game that is never saved to or loaded from a seed. */
export async function playFull(player, { now = Date.now } = {}) {
  await player.load();
  for (const [i, { name, play }] of CHAPTERS.entries()) {
    const at = `${i + 1}/${CHAPTERS.length} ${name}`;
    player.log('CHAPTER', at);
    const from = now();
    // Its pictures go under its own name, since chapters do not know of one another.
    const slug = `${String(i + 1).padStart(2, '0')}-${name.toLowerCase().replaceAll(' ', '-')}`;
    await play({ ...player, shot: (what) => player.shot(`${slug}-${what}`) });
    await player.shot(`${slug}-done`);
    player.log('chapter done', at, `${((now() - from) / 1000).toFixed(1)}s`);
  }
}
