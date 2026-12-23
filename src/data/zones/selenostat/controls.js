// Declared puzzle controls for the Selenostat chambers.
export const controls = {
  // U03 Gimbal Mirror A: 'off' (unaligned), 'aux' (Act 2 auxiliary power), 'lunar' (post-Change comparator track).
  'selenostat.mirror_a': { default: 'off', domain: ['off', 'aux', 'lunar'] },
};
