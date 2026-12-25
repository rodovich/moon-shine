// Declared puzzle controls for the Selenostat chambers.
const NOTCHES = ['I', 'II', 'III', 'IV'];
const BAR = { min: 0, max: 120 };

export const controls = {
  // U03 Gimbal Mirror A: 'off' (unaligned), 'aux' (Act 2 auxiliary power), 'lunar' (post-Change comparator track).
  'selenostat.mirror_a': { default: 'off', domain: ['off', 'aux', 'lunar'] },
  // PZL-301. West, Center and East, as drawn on the floor. B's receiver is at 'right' (East) and C's at 'left' (West).
  'selenostat.mirror_b': { default: 'left', domain: ['left', 'center', 'right'] },
  'selenostat.mirror_c': { default: 'right', domain: ['left', 'center', 'right'] },
  // PZL-302. The surface clues (LOW III, HIGH = LOW + 1, sum VIII, no two alike) leave only III, I, IV.
  'selenostat.baffle_low': { default: 'I', domain: NOTCHES },
  'selenostat.baffle_mid': { default: 'II', domain: NOTCHES },
  'selenostat.baffle_high': { default: 'III', domain: NOTCHES },
  // PZL-303. Every valve keeps the total at 120, which is 40 each.
  'selenostat.pillar_a': { default: 70, domain: BAR },
  'selenostat.pillar_b': { default: 10, domain: BAR },
  'selenostat.pillar_c': { default: 40, domain: BAR },
  // PZL-304. The rings answer to 34 DEG SW, III-I-IV and 40 BAR: the same stops as CORE_RINGS in engine/live-core.js.
  'selenostat.vernier_outer': { default: '46 DEG SW', domain: ['22 DEG SW', '28 DEG SW', '34 DEG SW', '40 DEG SW', '46 DEG SW'] },
  'selenostat.vernier_middle': { default: 'I-III-IV', domain: ['I-III-IV', 'I-IV-III', 'IV-I-III', 'III-I-IV', 'III-IV-I'] },
  'selenostat.vernier_inner': { default: '60 BAR', domain: ['30 BAR', '40 BAR', '50 BAR', '60 BAR', '70 BAR'] },
};
