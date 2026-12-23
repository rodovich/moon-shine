// Colour ramps, shadow to highlight. GDD section 2.2 fixes the named swatches.
// Art asks a palette for a material ("stone", "leaf") so that a changed city is
// a different palette over the same drawing code, not a tint.

export const RAMPS = {
  // Surface: sunlit Calavero.
  limestone: ['#75573b', '#b59264', '#dfc394', '#f4e4c1'],
  terracotta: ['#7e2f1e', '#a84228', '#d96b43', '#e6a84c'],
  sea: ['#183d56', '#286f82', '#4ea8a8', '#9bd9d2'],
  fig: ['#2b4629', '#3f6338', '#6f9954', '#a9c46c'],
  // Underground: the Selenostat.
  basalt: ['#0d111a', '#1a2233', '#2e3c54', '#4f6482'],
  brass: ['#4d3518', '#7a5828', '#b88a3e', '#e8c568'],
  lunar: ['#144a5c', '#1d7a91', '#4ed8e6', '#c4fbff'],
  vermilion: ['#7a1f1b', '#d94130', '#f29f38', '#ffe082'],
  // After the Great City Change.
  copperDusk: ['#2d1f3d', '#5e3859', '#b56357', '#e09a6b'],
  silt: ['#244a47', '#3e3a2c', '#615b44', '#8d8462'],
  // Epilogue.
  night: ['#131a33', '#223059', '#5a76a6', '#b8d8f0'],
  lantern: ['#7a4a2c', '#b9803f', '#f5c76b', '#fff0c0'],
};

export const INK = '#261e24';
export const VAPOUR = 'rgba(110,214,224,0.18)';

const SURFACE = {
  name: 'surface',
  ink: INK,
  stone: RAMPS.limestone,
  // Two in-between steps keep paving joints quiet beside the walls.
  paving: ['#b8966a', '#ccb082', '#d8bd8c', '#e4cc9f'],
  slate: ['#6f665f', '#958a7c', '#b3a78f', '#cfc3a4'],
  stucco: ['#c79a5e', '#e2bd80', '#f0d9a6', '#fbf0d2'],
  ochre: ['#a6743c', '#cf964c', '#e6b86a', '#f7dca0'],
  terracottaWall: ['#995042', '#c47158', '#de9678', '#f2be9e'],
  seaGlass: ['#5e8584', '#86aea8', '#b0cfc6', '#d9ebe2'],
  roof: RAMPS.terracotta,
  sea: RAMPS.sea,
  leaf: RAMPS.fig,
  wood: ['#4a2f22', '#74492e', '#9f6c40', '#c8965c'],
  copper: ['#6b3420', '#a85a34', '#d98a55', '#f6c490'],
  brass: RAMPS.brass,
  iron: ['#322c36', '#514a55', '#7b7480', '#aba6ac'],
  glass: ['#2c4c56', '#4b7f86', '#8fc4bd', '#e2f3dc'],
  basalt: RAMPS.basalt,
  lunar: RAMPS.lunar,
  vermilion: RAMPS.vermilion,
  silt: RAMPS.silt,
  shadow: 'rgba(58,34,44,0.34)',
  sun: 'rgba(255,232,168,0.20)',
};

const CHANGED = {
  ...SURFACE,
  name: 'changed',
  ink: '#1c1428',
  stone: ['#4b3450', '#86596a', '#b9827a', '#e0ad8f'],
  paving: ['#6d4a62', '#86606f', '#97707a', '#b58a86'],
  slate: ['#43395a', '#5f5272', '#7b6b86', '#9c8a99'],
  stucco: ['#7d5168', '#a86f74', '#c98f80', '#e6b596'],
  ochre: ['#6b4254', '#9a6066', '#bf8275', '#dda88a'],
  terracottaWall: ['#5e2d40', '#8a4552', '#b06466', '#d48d7e'],
  seaGlass: ['#36485a', '#546b78', '#788f96', '#a4b5b4'],
  roof: ['#3f1f36', '#6b3247', '#9a4b50', '#c9775a'],
  sea: ['#2d1f3d', '#5e3859', '#b56357', '#e09a6b'],
  leaf: ['#22303a', '#324a4a', '#4f6c5a', '#7f9070'],
  wood: ['#2f2034', '#50344a', '#774e58', '#a27468'],
  copper: ['#4f2436', '#87434a', '#b9685a', '#e39c78'],
  iron: ['#241f36', '#3e3852', '#625b78', '#8f87a0'],
  glass: ['#2b2c4c', '#4d4a70', '#8a7f98', '#d9c2b8'],
  shadow: 'rgba(28,20,48,0.42)',
  sun: 'rgba(224,154,107,0.16)',
};

const SAVED = {
  ...SURFACE,
  name: 'saved',
  ink: '#0e1228',
  stone: ['#2d3760', '#50638f', '#7f95b8', '#b8d8f0'],
  paving: ['#3d4a75', '#51628d', '#5f729c', '#7d93b8'],
  slate: ['#2b3357', '#434f78', '#5d6c94', '#8093b4'],
  stucco: ['#465480', '#6a7ca6', '#8fa4c6', '#c4dcf0'],
  ochre: ['#424a72', '#656e98', '#8b94ba', '#bcc6df'],
  terracottaWall: ['#3d2e56', '#5e4575', '#826799', '#ae94bd'],
  seaGlass: ['#264262', '#3c6282', '#6088a6', '#94b8d0'],
  roof: ['#2a1f45', '#4a305e', '#70497a', '#9b7397'],
  sea: ['#131a33', '#223059', '#3f5f92', '#b8d8f0'],
  leaf: ['#152a3a', '#214350', '#3a6668', '#6d9a8c'],
  wood: ['#221d3a', '#3b3358', '#5b5078', '#82769a'],
  copper: ['#3d2a4a', '#6a4a66', '#9a7486', '#cba8ac'],
  iron: ['#1a1e3a', '#303760', '#545f8a', '#8a97b8'],
  glass: ['#7a4a2c', '#b9803f', '#f5c76b', '#fff0c0'], // lamps are lit
  shadow: 'rgba(8,12,34,0.45)',
  sun: 'rgba(184,216,240,0.14)',
};

const UNDERGROUND = {
  ...SURFACE,
  name: 'underground',
  ink: '#07090f',
  stone: RAMPS.basalt,
  paving: ['#141b29', '#1f293c', '#26324a', '#34445e'],
  slate: ['#1a2233', '#2e3c54', '#3e4f6b', '#4f6482'],
  stucco: RAMPS.basalt,
  ochre: RAMPS.brass,
  terracottaWall: RAMPS.vermilion,
  seaGlass: RAMPS.lunar,
  roof: RAMPS.vermilion,
  sea: RAMPS.lunar,
  copper: ['#4d3518', '#7a5828', '#b88a3e', '#e8c568'],
  shadow: 'rgba(2,4,10,0.5)',
  sun: 'rgba(78,216,230,0.16)',
};

export const PALETTES = {
  surface: SURFACE, changed: CHANGED, saved: SAVED, underground: UNDERGROUND,
};

/** The palette for a room: underground rooms ignore the city's phase. */
export function paletteFor(cityPhase = 'normal', tileset = 'city') {
  if (tileset === 'underground' || tileset === 'selenostat') return PALETTES.underground;
  return PALETTES[cityPhase] ?? PALETTES.surface;
}

// Panel colours are shared by every phase so that menus never lose contrast.
export const UI = {
  outline: '#120d20',
  brassDark: '#7a5828',
  brass: '#c8964a',
  brassLight: '#f2d48a',
  panel: '#241c4c',
  panelDeep: '#191338',
  panelLight: '#3a2f6e',
  text: '#fff3d6',
  textDim: '#b9a9cf',
  textShadow: '#120d20',
  accent: '#f5c76b',
  cursor: '#ffe9a8',
  paper: '#f4e4c1',
  paperLight: '#fdf4dc',
  paperShade: '#dfc394',
  paperLine: '#e3cfa6',
  paperInk: '#43302f',
  paperDim: '#927457',
  done: '#4f7a45',
};
