// U06 The Limestone Arch Vault (32x24 tiles): docs/ACT-3.md section 2.3.
import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

/** Pillars are two tiles square, on rows 6 and 7. `column` is the left one. */
const pillar = (letter, name, column) => {
  const x = column * 16;
  const script = `selenostat.u06.pillar_${letter}.look`;
  return {
    id: `selenostat.u06.pillar_${letter}`, name, verb: 'Inspect',
    x: x + 16, y: 120, footprint: [x, 96, 32, 32], hitRect: [x - 2, 44, 36, 84], solid: true,
    reach: [[x + 8, 136], [x + 24, 136], [x + 8, 88], [x + 24, 88], [x - 8, 104], [x + 40, 104]],
    sprite: 'pressure_pillar',
    interact: script,
  };
};

/** A solid one-tile fixture, in reach from all four sides. */
const fixture = (slug, name, verb, [column, row], sprite, script) => {
  const x = column * 16 + 8;
  const y = row * 16 + 8;
  return {
    id: `selenostat.u06.${slug}`, name, verb, x, y, solid: true,
    reach: [[x, y + 16], [x, y - 16], [x - 16, y], [x + 16, y]],
    sprite, interact: script,
  };
};

const LATCHED = [{ when: { flag: 'selenostat.act3_hydraulic_locked' }, verb: 'Examine' }];

/** A fixture to pull. It works with anything in hand, until the hydraulic lock latches it. */
const control = (...args) => {
  const base = fixture(...args);
  return { ...base, useAny: base.interact, spriteStates: LATCHED };
};

/** A valve answers a tap anywhere on it, from the top of the red wheel to the bottom of its letter plate. */
const valve = (...args) => {
  const base = control(...args);
  return { ...base, hitRect: [base.x - 17, base.y - 33, 34, 44] };
};

export default {
  id: 'selenostat.u06',
  name: 'Limestone Arch Vault',
  saveLayout: 'side-vane-lectern',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: trackOr('music.deep_arch', 'music.selenostat_changed'),
  ground: [
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccc....................cccccc',
    'cccc....aaaaaaaaaaaaaaaa....cccc',
    'ccc...aaaaaaaaaaaaaaaaaaaa...ccc',
    'cc...aa..gggggggggggggg..aa...cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc..aa....................aa..cc',
    'D...aa....................aa..cc',
    'D...aa....................aa..cc',
    'cc..aa....................aa..cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc..aa...gggggggggggggg...aa..cc',
    'cc...aa..gggggggggggggg..aa...cc',
    'ccc...aaaaaaaaaaaaaaaaaaaa...ccc',
    'cccc...======......======...cccc',
    'ccccc..=vvvv=......=vvvv=..ccccc',
    'cccccc.=vvvv=......=vvvv=.cccccc',
    'cccccc.======......======.cccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  spawns: {
    from_u05: { x: 40, y: 168, facing: 'right' },
  },
  doors: [
    {
      id: 'selenostat.u06.west_door', name: 'Tidal Intake',
      rect: [0, 160, 16, 32], to: 'selenostat.u05', spawn: 'from_u06',
      reach: [[24, 168], [24, 184]],
    },
  ],
  entities: [
    pillar('a', 'West Pillar A', 9),
    pillar('b', 'Center Pillar B', 15),
    pillar('c', 'East Pillar C', 21),
    {
      // As wide as it is drawn, and solid far enough back that nobody can walk out of sight behind it.
      ...fixture('arch_gauge_board', 'Arch Gauge', 'Read', [10, 10], 'arch_gauge_board', 'selenostat.u06.arch_gauge_board.read'),
      footprint: [144, 144, 48, 32], reach: [[168, 184], [168, 136], [136, 168], [200, 168]],
    },
    {
      // On the west side walkway, cleanly clear of Pillar B's moonlight shaft and Cheryl at Valve M.
      ...fixture('vane_log_4', "Vane's Final Log", 'Read', [6, 13], 'vane_log_4', 'selenostat.u06.vane_log_4.read'),
      footprint: [96, 208, 16, 16], hitRect: [88, 184, 32, 41],
    },
    valve('valve_l', 'Valve L', 'Pull', [10, 14], 'pressure_valve', 'selenostat.u06.valve_l.pull'),
    valve('valve_m', 'Valve M', 'Pull', [15, 14], 'pressure_valve', 'selenostat.u06.valve_m.pull'),
    valve('valve_r', 'Valve R', 'Pull', [21, 14], 'pressure_valve', 'selenostat.u06.valve_r.pull'),
    { ...control('reset_chain', 'Reset Chain', 'Pull', [26, 11], 'reset_chain', 'selenostat.u06.reset_chain.pull'), hitRect: [412, 142, 24, 50] },
    {
      id: 'selenostat.u06.fig_roots', name: 'Fig Tree Roots',
      x: 264, y: 56, hitRect: [240, 10, 48, 32], solid: false, high: true, reach: [[264, 72], [248, 56], [280, 56]],
      sprite: 'arch_fig_roots',
      interact: 'selenostat.u06.fig_roots.look',
    },
    { id: 'selenostat.u06.arch_fractures', x: 264, y: 32, solid: false, high: true, sprite: 'arch_fractures' },
  ],
  triggers: [
    {
      id: 'selenostat.u06.enter_vault', rect: [32, 144, 64, 64], run: 'selenostat.u06.arrival',
      when: { not: { flag: 'selenostat.u06_entered' } },
    },
  ],
};
