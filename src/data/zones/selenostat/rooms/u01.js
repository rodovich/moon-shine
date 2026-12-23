import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

export default {
  id: 'selenostat.u01',
  name: 'Pneumatic Relay Hall',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: 'music.selenostat',
  variants: { changed: { music: trackOr('music.selenostat_changed', 'music.selenostat') } },
  ground: [
    '################################',
    '################################',
    '###DD############=##############',
    '#........#####...=zzzzzzzzzzzz##',
    '#................=zzzzzzzzzzzz##',
    '#................=zzzzzzzzzzzz##',
    '#................=zzzzzzzzzzzz##',
    '#................======ll======#',
    '#................=#####ll#######',
    '#.......##.....................#',
    '#.......##.ggggggggg...........#',
    '#..........ggggggggg...........#',
    '#..........ggggggggg.##........#',
    '#..........ggggggggg.##........D',
    '#..........ggggggggg...........D',
    '#..........ggggggggg...........#',
    '#..........ggggggggg...........#',
    '#.......##...........##........#',
    '#.......##...........##........#',
    '#..............................#',
    '#..............................#',
    '###############DD###############',
  ],
  spawns: {
    from_p1: { x: 56, y: 72, facing: 'down' },
    from_p5: { x: 440, y: 72, facing: 'left' },
    from_p5_mezz: { x: 440, y: 72, facing: 'left' }, // the same landing, by its longer name
    from_u02: { x: 472, y: 216, facing: 'left' },
    from_u03: { x: 248, y: 312, facing: 'up' },
  },
  doors: [
    {
      id: 'selenostat.u01.p1_ladder', name: 'Ladder', verb: 'Climb',
      rect: [48, 32, 32, 16], to: 'calavero.city', spawn: 'from_p1',
      reach: [[56, 56], [72, 56]], when: { flag: 'calavero.p1_bakery_open' },
      blocked: 'selenostat.crash_bar.push', // walking into the shut door works the bar
    },
    {
      id: 'selenostat.u01.east_door', name: 'East bulkhead',
      rect: [496, 208, 16, 32], to: 'selenostat.u02', spawn: 'from_u01',
      reach: [[488, 216], [488, 232]], when: { flag: 'calavero.u02_bulkhead_open' },
      blocked: 'selenostat.east_door.look',
    },
    {
      id: 'selenostat.u01.south_door', name: 'Prism Vault',
      rect: [240, 336, 32, 16], to: 'selenostat.u03', spawn: 'from_u01',
      reach: [[248, 328], [264, 328]], when: { flag: 'selenostat.u03_door_open' },
      blocked: 'selenostat.u01.u03_wheel.turn',
    },
  ],
  // `useAny` repeats `interact` throughout, so a selected item never gets in the way of a release.
  entities: [
    {
      id: 'selenostat.u01.crash_bar', name: 'Crash bar', verb: 'Push',
      x: 88, y: 40, reach: [[88, 56]], solid: true, sprite: 'crash_bar',
      when: { not: { flag: 'calavero.p1_bakery_open' } },
      interact: 'selenostat.crash_bar.push', useAny: 'selenostat.crash_bar.push',
    },
    {
      id: 'selenostat.u01.hatch_zero', name: 'Hatch #0',
      x: 184, y: 56, reach: [[184, 72], [168, 72], [200, 72]], solid: true,
      footprint: [144, 48, 80, 16], sprite: 'hatch_zero',
      interact: 'selenostat.hatch_zero.look', useAny: 'selenostat.hatch_zero.look',
    },
    {
      id: 'selenostat.u01.tube_bank', name: 'Dispatch tubes',
      x: 232, y: 40, reach: [[232, 56]], solid: true, sprite: 'tube_bank',
      interact: 'selenostat.tube_bank.look', useAny: 'selenostat.tube_bank.look',
    },
    {
      id: 'selenostat.u01.status_board', name: 'Status board', verb: 'Read',
      x: 8, y: 184, reach: [[24, 184]], solid: true, sprite: 'status_board',
      interact: 'selenostat.status_board.look', useAny: 'selenostat.status_board.look',
    },
    {
      id: 'selenostat.u01.maintenance_desk', name: 'Desk',
      x: 96, y: 248, reach: [[88, 264]], solid: true,
      footprint: [80, 240, 32, 16], sprite: 'maintenance_desk',
      interact: 'selenostat.maintenance_desk.look', useAny: 'selenostat.maintenance_desk.look',
    },
    {
      id: 'selenostat.u01.gear_tooth', name: 'Brass gear-tooth', verb: 'Pick up',
      x: 104, y: 248, reach: [[104, 264]], solid: false, // the desk beneath it blocks the way
      hitRect: [97, 234, 14, 12], sprite: 'gear_tooth',
      when: { not: { flag: 'selenostat.gear_tooth_taken' } },
      interact: 'selenostat.gear_tooth.take', useAny: 'selenostat.gear_tooth.take',
    },
    {
      id: 'selenostat.u01.ladder_foot', name: 'Raised ladder',
      x: 384, y: 136, reach: [[376, 152], [392, 152]], solid: true,
      footprint: [368, 128, 32, 16], hitRect: [368, 128, 32, 16], sprite: 'ladder_foot',
      when: { not: { flag: 'calavero.u01_mezzanine_ladder_down' } },
      interact: 'selenostat.ladder_foot.look', useAny: 'selenostat.ladder_foot.look',
    },
    {
      id: 'selenostat.u01.mezz_ladder', name: 'Folded ladder', verb: 'Kick',
      x: 384, y: 120, reach: [[376, 104], [392, 104]], solid: true,
      footprint: [368, 112, 32, 16], hitRect: [368, 112, 32, 16], sprite: 'mezz_ladder',
      when: { not: { flag: 'calavero.u01_mezzanine_ladder_down' } },
      interact: 'selenostat.mezz_ladder.kick', useAny: 'selenostat.mezz_ladder.kick',
    },
    {
      id: 'selenostat.u01.ladder_down', x: 384, y: 136, solid: false, sprite: 'ladder_down',
      when: { flag: 'calavero.u01_mezzanine_ladder_down' },
    },
    // The card shares the lectern's only reach point. The keyboard gives a tie to the first listed.
    {
      id: 'selenostat.u01.telemetry_card', name: 'Telemetry card', verb: 'Pick up',
      x: 312, y: 72, reach: [[328, 72]], solid: false,
      hitRect: [305, 56, 14, 12], sprite: 'telemetry_card',
      when: { not: { flag: 'selenostat.telemetry_card_taken' } },
      interact: 'selenostat.telemetry_card.take', useAny: 'selenostat.telemetry_card.take',
    },
    {
      id: 'selenostat.u01.relay_lectern', name: 'Relay lectern',
      x: 312, y: 72, reach: [[328, 72]], solid: true, sprite: 'relay_lectern',
      interact: 'selenostat.relay_lectern.look', useAny: 'selenostat.relay_lectern.look',
    },
    {
      id: 'selenostat.u01.vane_log_1', name: 'Engraved plate', verb: 'Read',
      x: 360, y: 40, reach: [[360, 56]], solid: true, sprite: 'vane_log_1',
      interact: 'selenostat.vane_log_1.read', useAny: 'selenostat.vane_log_1.read',
    },
    {
      id: 'selenostat.u01.u03_wheel', name: 'Wheel door', verb: 'Turn',
      x: 256, y: 344, reach: [[248, 328], [264, 328]], solid: true,
      footprint: [240, 336, 32, 16], hitRect: [240, 336, 32, 16], sprite: 'u03_wheel',
      when: { not: { flag: 'selenostat.u03_door_open' } },
      interact: 'selenostat.u01.u03_wheel.turn', useAny: 'selenostat.u01.u03_wheel.turn',
    },
  ],
  triggers: [
    {
      id: 'selenostat.u01.arrive_floor', rect: [16, 48, 96, 48], run: 'selenostat.first_descent',
      when: { not: { flag: 'calavero.first_descent_seen' } },
    },
    {
      id: 'selenostat.u01.arrive_mezz', rect: [400, 48, 80, 64], run: 'selenostat.first_descent.mezzanine',
      when: { not: { flag: 'calavero.first_descent_seen' } },
    },
    {
      id: 'selenostat.u01.see_bottle', rect: [96, 64, 144, 96], run: 'selenostat.bottle.reveal',
      when: { not: { flag: 'selenostat.bottle_seen' } },
    },
  ],
};
