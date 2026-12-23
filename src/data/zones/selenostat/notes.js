export const notes = {
  'selenostat.note.bottle': { text: "Margo's bottle is behind Hatch #0. The way to it is the machine itself." },
  'selenostat.note.critical': {
    text: 'The status board says STRUCTURAL RESONANCE CRITICAL and points to a gallery in U04 Counterweight Shaft.',
  },
  // Added by calavero.act1.check.
  'selenostat.note.deeper': {
    text: 'Two ways deeper: the wheel door in U01 Pneumatic Relay Hall, and the bulkhead past the tuning forks in U02 Acoustic Dampener Gallery.',
  },
  // Act 2 interlock leads.
  'selenostat.note.aux_power': {
    text: 'Shaft A in U03 Optical Prism Vault is dark beneath Mosaic Sun-Dial Plaza. Retract the cafe awning up there and aim Gimbal Mirror A at the Auxiliary Power Relay.',
    states: [
      {
        when: { flag: 'selenostat.act2_aux_power_on' },
        text: 'AUX POWER is green: daylight from Mosaic Sun-Dial Plaza comes down Shaft A into U03 Optical Prism Vault and reaches the relay.',
      },
      {
        when: { flag: 'calavero.awning_retracted' },
        text: 'The awning is off Shaft A in Mosaic Sun-Dial Plaza. Aim Gimbal Mirror A at the Auxiliary Power Relay in U03 Optical Prism Vault.',
      },
      {
        when: { control: 'selenostat.mirror_a', equals: 'aux' },
        text: 'Gimbal Mirror A in U03 Optical Prism Vault is aimed at its relay. The cafe awning in Mosaic Sun-Dial Plaza is still in the way of the daylight.',
      },
    ],
  },
  'selenostat.note.telemetry': {
    text: "Slot Dr. Vane's brass telemetry card from the U01 Pneumatic Relay Hall mezzanine into the Control Gallery console in U04 Counterweight Shaft.",
    states: [
      {
        when: { item: 'selenostat.telemetry_card' },
        text: "I have Dr. Vane's telemetry card. Slot it into the Control Gallery console in U04 Counterweight Shaft.",
      },
    ],
  },
  'selenostat.note.ballast': {
    text: 'Ballast in U04 Counterweight Shaft needs the 1 kg Meridian weight on its trim pan and the capstan clutch on the Harbor Quay tide-pier disengaged.',
    states: [
      {
        when: { flag: 'selenostat.act2_ballast_ready' },
        text: 'BALLAST is green in U04 Counterweight Shaft: the weight is on its pan and the pier clutch is free.',
      },
      {
        when: { flag: 'selenostat.trim_weight_placed' },
        text: 'The weight is on its trim pan in U04 Counterweight Shaft. The capstan clutch on the Harbor Quay tide-pier still wants disengaging.',
      },
      {
        when: { flag: 'calavero.harbor_capstan_pulled' },
        text: 'The Harbor Quay capstan clutch is disengaged. The trim pan in U04 Counterweight Shaft still wants the 1 kg Meridian weight.',
      },
    ],
  },
  'selenostat.note.dry_dock': {
    text: 'Dry-Dock Calibration Lockdown. Before King Tide: align 3 lunar beams in U03 Optical Prism Vault, tune 3 baffles in U02 Acoustic Dampener Gallery, and equalize the pillars in U06 Limestone Arch Vault.',
  },
  // Act 3. The sea-bed pin in calavero adds the first of these too.
  'selenostat.note.sluice': {
    text: 'The turbine in U05 Tidal Intake Siphon is salt-seized and missing its bronze pin. Oil it, fit the pin from the Exposed Sea-Bed below Harbor Quay, and open U06 Limestone Arch Vault.',
    states: [
      {
        when: { flag: 'selenostat.sluice_gear_freed' },
        text: 'The turbine in U05 Tidal Intake Siphon is free, and U06 Limestone Arch Vault is open. The three pillars in there want 40 BAR each.',
      },
      {
        when: { all: [{ flag: 'selenostat.sluice_gear_oiled' }, { flag: 'selenostat.sluice_pin_fitted' }] },
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled and pinned, ready to turn.',
      },
      {
        when: { flag: 'selenostat.sluice_pin_fitted' },
        text: 'The Intake Gear in U05 Tidal Intake Siphon has its bronze pin. It is still salt-seized, and wants good oil.',
      },
      {
        when: { all: [{ flag: 'selenostat.sluice_gear_oiled' }, { item: 'calavero.sluice_pin' }] },
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled, and I have the bronze pin that fits it.',
      },
      {
        when: { flag: 'selenostat.sluice_gear_oiled' },
        text: 'The Intake Gear in U05 Tidal Intake Siphon is oiled. It still wants its bronze pin, from the Exposed Sea-Bed below Harbor Quay.',
      },
      {
        when: { item: 'calavero.sluice_pin' },
        text: 'I have the bronze pin for the Intake Gear in U05 Tidal Intake Siphon. The gear is salt-seized, and wants good oil as well.',
      },
    ],
  },
  'selenostat.note.core': {
    text: "All three master locks are green. Go through U03 Optical Prism Vault's bronze Iris Door to U07 Selenostat Core, and pull the Phase-Lock Lever.",
  },
};
