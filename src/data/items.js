export const items = {
  'terrace.margo_glass': {
    name: "Margo's Cut-Glass Tumbler",
    icon: 'margo_glass',
    look: 'Cut glass, and heavy as an argument. She poured hers in this one.',
  },
  'terrace.cheryl_glass': {
    name: "Cheryl's Small Glass",
    icon: 'cheryl_glass',
    look: "Child-sized, thin as a promise, a 'C' scratched in the foot. Empty.",
    states: [{
      when: { flag: 'terrace.cheryl_glass_full' },
      look: "Full to the brim with tap water. I am walking very carefully.",
      icon: 'cheryl_glass_full',
    }],
  },
  'terrace.pruning_shears': {
    name: 'Rust-Spotted Pruning Shears',
    icon: 'pruning_shears',
    look: 'Still sharp enough to intimidate a fig tree or an overly ambitious municipal clerk.',
  },
  // The next three are only in saves from before the cold-box had a balance in it. A save that names an
  // item this build lacks cannot be loaded, so they stay here, and the climax tidies them away.
  'terrace.coldbox_key': {
    name: 'Cold-Box Brass Key',
    icon: 'coldbox_key',
    look: "Brass, still warm from the wire. Margo never did believe in doormats.",
  },
  'terrace.rubber_stopper': {
    name: 'Cider-Jug Rubber Stopper',
    icon: 'rubber_stopper',
    look: 'Black rubber, faintly of apples. Tapered to fit something smaller than the jug.',
  },
  'terrace.watering_can': {
    name: 'Tin Watering Can',
    icon: 'watering_can',
    look: 'A tin can with a good handle and nothing to show for it.',
    states: [{
      when: { flag: 'terrace.watering_can_full' },
      look: 'Full of water. The handle has just remembered how thin it is.',
      icon: 'watering_can_full',
    }],
  },
  // Out of the kelp in U05, for the Damp Fisherman. Nothing depends on it.
  'calavero.left_boot': {
    name: 'Left boot',
    icon: 'left_boot',
    look: 'One fisherman\'s boot, left, extremely damp. Somebody has been walking in circles without it.',
  },
};

export const combinations = [];
