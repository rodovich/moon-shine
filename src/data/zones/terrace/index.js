import room from './rooms/r00.js';
import { notes } from './notes.js';
import { npcs } from './npcs.js';
import { scripts } from './scripts.js';

export const terrace = {
  rooms: { [room.id]: room },
  npcs,
  scripts,
  notes,
  tilesets: {
    terrace: {
      limestone_paving: { solid: false },
      limestone_wall: { solid: true },
      sea_parapet: { solid: true },
      cottage_roof: { solid: true },
      cottage_front: { solid: true },
      kitchen_sill: { solid: true },
      porch_flagstones: { solid: false },
      garden_paving: { solid: false },
      copper_pipe_h: { solid: false },
      copper_pipe_elbow: { solid: false },
      copper_pipe_v: { solid: false },
      limestone_steps: { solid: false },
      gate_threshold: { solid: false },
      fig_trellis: { solid: false },
    },
  },
};
