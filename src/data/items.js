export const items = {
  'terrace.coldbox_key': {
    name: 'Cold-Box Brass Key',
    icon: 'coldbox_key',
    look: "Brass, still warm from the wire. Margo never did believe in doormats.",
  },
  'terrace.pruning_shears': {
    name: 'Rust-Spotted Pruning Shears',
    icon: 'pruning_shears',
    look: 'Still sharp enough to intimidate a fig tree or an overly ambitious municipal clerk.',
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
};

export const combinations = [];
