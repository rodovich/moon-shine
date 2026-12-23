// Declared puzzle controls on the surface (PZL-301, beams B and C).
export const controls = {
  // Belfry Azimuth Mirror, landward to seaward. '3' is the harbor horizon.
  'calavero.belfry_mirror': { default: '1', domain: ['1', '2', '3', '4'] },
  // Conservatory Zenith Mirror. '34 DEG SW' is tonight's lunar declination.
  'calavero.conservatory_mirror': { default: '28 DEG SW', domain: ['28 DEG SW', '34 DEG SW', '40 DEG SW'] },
};
