// Margo appears only as the author of the note.
export const npcs = {
  'terrace.margo': { name: 'Great-Aunt Margo', portrait: 'margo' },

  // She is the sister the Laundry-Auntie gets a postcard from, hence a voice a semitone below hers.
  // The face is her own, and goes with neighbor_wall in gfx/sprites.js.
  'terrace.r00.neighbor': {
    name: 'Next-Door Neighbor', portrait: 'neighbor', voice: 'neighbor',
  },

  // The cat has no reach points because it keeps moving: the engine walks Cheryl up beside it.
  'terrace.r00.patio_cat': {
    room: 'terrace.r00', name: "Margo's cat", verb: 'Pet', sprite: 'cat_ginger',
    x: 168, y: 144, facing: 'down', solid: false, // between porch and mosaic, in view for both lines of the arrival
    interact: 'terrace.patio_cat.pet', useAny: 'terrace.patio_cat.pet',
    // Stops keep clear of every reach point, so that the cat never takes the prompt from a puzzle.
    routine: [
      { face: 'down' }, { wait: 240 }, // long enough to be seen
      { to: [184, 176], speed: 0.5 }, { face: 'down' }, { wait: 150 }, // the mosaic
      { to: [264, 176], speed: 0.5 }, { face: 'up' }, { wait: 170 }, // a warm bit of paving
      { to: [312, 208], speed: 0.5 }, { face: 'right' }, { wait: 140 }, // the cold-box
      { to: [264, 248], speed: 0.5 }, { face: 'down' }, { wait: 130 },
      { to: [96, 184], speed: 0.5 }, { wait: 110 },
      { to: [136, 144], speed: 0.5 }, { face: 'up' }, { wait: 170 }, // the porch
      { to: [168, 144], speed: 0.5 },
    ],
    spriteStates: [{
      when: { all: [{ flag: 'terrace.cheryl_glass_full' }, { not: { flag: 'terrace.act0_complete' } }] },
      routine: [{ to: [304, 216], speed: 0.75 }, { face: 'right' }, { wait: 240 }],
    }],
  },
};
