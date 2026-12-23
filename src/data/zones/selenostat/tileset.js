const tiles = {
  '.': { id: 'basalt_floor', solid: false },
  '#': { id: 'basalt_wall', solid: true },
  'g': { id: 'iron_grating', solid: false },
  'z': { id: 'mezzanine_deck', solid: false },
  '=': { id: 'catwalk_rail', solid: true },
  'l': { id: 'ladder_well', solid: false },
  'D': { id: 'door_recess_dark', solid: false },
  'v': { id: 'deep_shaft', solid: true },
  't': { id: 'baffle_track', solid: true },
  'o': { id: 'optical_floor', solid: false },
  's': { id: 'basalt_steps', solid: false },
  'w': { id: 'brine_water', solid: true },
  'k': { id: 'kelp_silt', solid: false },
  'c': { id: 'cavern_wall', solid: true },
  'a': { id: 'arch_stone', solid: false },
  'p': { id: 'core_compass', solid: false },
};

export const SELENOSTAT_LEGEND = Object.fromEntries(Object.entries(tiles).map(([symbol, { id }]) => [symbol, id]));
export const SELENOSTAT_TILES = Object.fromEntries(Object.values(tiles).map(({ id, solid }) => [id, { solid }]));
