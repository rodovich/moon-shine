export const scripts = {
  'terrace.porch_table_note.read': [
    { set: 'terrace.margo_note_read' },
    { note: 'terrace.note.coldbox_key' },
    { if: { flag: 'terrace.got_key' }, then: [{ noteDone: 'terrace.note.coldbox_key' }] },
    { say: 'Handwriting like an electrocardiogram, paper scented faintly of rosemary and turpentine. Yep. Definitely Margo.' },
    { by: 'terrace.margo', say: "The '74 is in the garden cold-box. I left the key somewhere the gulls couldn't swallow it. Check the high wire. Love, Margo." },
  ],
  'terrace.rubber_stopper.pickup': [
    { if: { flag: 'terrace.got_stopper' }, then: [
      { say: "An empty cider jug. The smell alone would have kept the wasps interested till October." },
      { end: true },
    ] },
    { give: 'terrace.rubber_stopper' },
    { set: 'terrace.got_stopper' },
    { sfx: 'pickup' },
    { say: 'A good rubber stopper. The cider took the better part of forty years to disappear.' },
  ],
  'terrace.watering_can.pickup': [
    { if: { flag: 'terrace.got_can' }, then: [{ end: true }] },
    { give: 'terrace.watering_can' },
    { set: 'terrace.got_can' },
    { sfx: 'pickup' },
    { say: 'Tin watering can. Two dents and a soldered seam. Margo would have called that practically new.' },
  ],
  'terrace.pruning_shears.pickup': [
    { if: { flag: 'terrace.got_shears' }, then: [{ end: true }] },
    { give: 'terrace.pruning_shears' },
    { set: 'terrace.got_shears' },
    { sfx: 'pickup' },
    { say: 'Still sharp enough to intimidate a fig tree or an overly ambitious municipal clerk.' },
  ],
  'terrace.trellis_vine.look': [
    { if: { flag: 'terrace.pulley_freed' }, then: [
      { say: 'One clean cut. That vine can have the rest of the trellis if it behaves.' },
    ], else: [
      { say: 'A fig shoot has wound itself round the pulley wire. A quick snip would save a great deal of tugging.' },
    ] },
  ],
  'terrace.trellis_vine.cut': [
    { if: { flag: 'terrace.pulley_freed' }, then: [
      { run: 'terrace.trellis_vine.look' },
      { end: true, success: false },
    ] },
    { set: 'terrace.pulley_freed' },
    { sfx: 'snip' },
    { say: 'There. The wire has a little give now. A decent pair of shears earns its drawer.' },
  ],
  'terrace.laundry_pulley.pull': [
    { if: { flag: 'terrace.got_key' }, then: [
      { say: 'Just the empty hook now. It would hold a dishcloth, if anyone in this family had ever done things in that order.' },
      { end: true },
    ] },
    { sfx: 'pulley_creak' },
    { if: { not: { flag: 'terrace.pulley_freed' } }, then: [
      { say: 'Something brass glints up on the wire. A remarkably ambitious fig vine has wedged itself into the wheel.' },
      { end: true },
    ] },
    { anim: 'terrace.r00.laundry_pulley', play: 'key_slide' },
    { sfx: 'pulley_slide' },
    { wait: 24 },
    { give: 'terrace.coldbox_key' },
    { set: 'terrace.got_key' },
    { noteDone: 'terrace.note.coldbox_key' },
    { sfx: 'pickup' },
    { say: 'A brass key, delivered by laundry line. At least Margo left the machinery in working order.' },
  ],
  'terrace.terrace_tap.look': [
    { say: 'A working tap. The drip has polished a little dish in the stone. A can would do nicely here.' },
  ],
  'terrace.terrace_tap.fill': [
    { set: 'terrace.watering_can_full' },
    { sfx: 'water_fill' },
    { say: 'Full to the seam. The tap gives one last drip for good measure.' },
  ],
  'terrace.catch_basin.look': [
    { if: { flag: 'terrace.basin_filled' }, then: [
      { say: 'Water right on the ballast line. The brass arm has sunk under the weight.' },
      { end: true },
    ] },
    { if: { flag: 'terrace.basin_plugged' }, then: [
      { say: 'The drain is plugged. That line marked BALLAST looks like a request for water.' },
    ], else: [
      { say: 'A dry float arm, a line marked BALLAST, and a drain hole straight through the lip. This will need a plug before it holds water.' },
    ] },
  ],
  'terrace.basin_drain.look': [
    { if: { flag: 'terrace.basin_plugged' }, then: [
      { say: 'The stopper sits flush. I appreciate a hole with standard dimensions.' },
    ], else: [
      { say: 'An open drain. It looks about the size of a cider-jug stopper. Margo kept everything, including the holes to put it in.' },
    ] },
  ],
  'terrace.basin_drain.plug': [
    { if: { flag: 'terrace.basin_plugged' }, then: [
      { run: 'terrace.basin_drain.look' },
      { end: true, success: false },
    ] },
    { take: 'terrace.rubber_stopper' },
    { set: 'terrace.basin_plugged' },
    { say: 'Fits all the way to the shoulder. I see why she kept it.' },
  ],
  'terrace.catch_basin.pour': [
    { if: { not: { flag: 'terrace.watering_can_full' } }, then: [
      { say: 'The can is empty. The tap by the east wall is making its availability very clear.' },
      { end: true, success: false },
    ] },
    { if: { flag: 'terrace.basin_filled' }, then: [
      { say: "It's already at the ballast line. No sense testing the overflow." },
      { end: true, success: false },
    ] },
    { unset: 'terrace.watering_can_full' },
    { sfx: 'water_pour' },
    { if: { not: { flag: 'terrace.basin_plugged' } }, then: [
      { anim: 'terrace.r00.catch_basin', play: 'water_spill' },
      { sfx: 'water_spill' },
      { wait: 24 },
      { say: "I've watered the cliff. A stopper would give the basin a turn." },
      { end: true },
    ] },
    { set: 'terrace.basin_filled' },
    { anim: 'terrace.r00.catch_basin', play: 'float_drop' },
    { run: 'terrace.garden_coldbox.recheck' },
    { say: 'Water to the line. Down goes the brass arm, smooth as a well-hung sash.' },
  ],
  'terrace.coldbox_padlock.look': [
    { say: 'A brass padlock gone green at the edges. It takes a proper key. Margo never left a spare far from the job.' },
  ],
  'terrace.coldbox_padlock.unlock': [
    { if: { flag: 'terrace.coldbox_padlock_open' }, then: [
      { run: 'terrace.garden_coldbox.look' },
      { end: true, success: false },
    ] },
    { take: 'terrace.coldbox_key' },
    { set: 'terrace.coldbox_padlock_open' },
    { sfx: 'padlock_open' },
    { run: 'terrace.garden_coldbox.recheck' },
    { if: { flag: 'terrace.coldbox_unlatched' }, then: [
      { say: 'The padlock comes away. The latch slides back of its own accord. Nicely balanced, that.' },
    ], else: [
      { run: 'terrace.garden_coldbox.look' },
    ] },
  ],
  'terrace.garden_coldbox.recheck': [
    { if: { all: [
      { flag: 'terrace.coldbox_padlock_open' },
      { flag: 'terrace.basin_filled' },
      { not: { flag: 'terrace.coldbox_unlatched' } },
    ] }, then: [
      { set: 'terrace.coldbox_unlatched' },
      { anim: 'terrace.r00.garden_coldbox', play: 'latch_release' },
      { sfx: 'lever_latch' },
    ] },
  ],
  'terrace.garden_coldbox.look': [
    { if: { flag: 'terrace.act0_complete' }, then: [
      { say: 'There used to be a bottle of spiced quince cordial in here. Now there is an iron trapdoor and a slight breeze smelling of 1885. I am having a wonderful vacation.' },
    ], else: [
      { if: { not: { flag: 'terrace.coldbox_padlock_open' } }, then: [
        { run: 'terrace.coldbox_padlock.look' },
      ], else: [
        { if: { flag: 'terrace.coldbox_unlatched' }, then: [
          { say: 'The latch has slid clear. A stout lid for one bottle of quince cordial.' },
        ], else: [
          { say: 'A brass plate reads BALLAST RELEASE. The copper pipe runs back across the paving to the catch-basin. Margo did like a lid with terms attached.' },
        ] },
      ] },
    ] },
  ],
  'terrace.garden_coldbox.lift': [
    { if: { all: [
      { flag: 'terrace.coldbox_unlatched' },
      { not: { flag: 'terrace.act0_complete' } },
    ] }, then: [
      { run: 'terrace.act0.climax' },
    ], else: [
      { run: 'terrace.garden_coldbox.look' },
    ] },
  ],
  'terrace.terrace_gate.look': [
    { if: { flag: 'terrace.terrace_gate_open' }, then: [
      { say: 'The chain has snapped. The stairs have been here all along, apparently waiting for an introduction.' },
    ], else: [
      { say: 'A rusted chain across the gate and a long flight of stairs beyond. My knees and the chain are in complete agreement.' },
    ] },
  ],
  'terrace.sea_parapet.look': [
    { say: 'Salt in the mortar and little silver seams out on the bay. Margo picked a good spot to be left alone.' },
  ],
  'terrace.cottage_door.look': [
    { say: 'The door swells at the bottom. Margo pencilled PLAN IT IN AUGUST on the jamb. She left the year open.' },
  ],
  'terrace.copper_pipe.look': [
    { say: 'Copper from the catch-basin to the cold-box, with a neat elbow at the turn. Someone cared how this was put together.' },
  ],
  'terrace.fig_planter.look': [
    { say: 'A fig tree in a pot big enough to bathe a spaniel. The roots are already negotiating for the terrace.' },
  ],
  'terrace.use.refuse': [
    { say: "I can put that to better use somewhere else. Margo's things generally give you a clue where." },
    { end: true, success: false },
  ],
  'terrace.act0.climax': [
    // The keyboard can lift the lid from any side. She walks round to the front behind the
    // close-up, and arrives before the reach at tick 60.
    { walk: 'cheryl', to: [344, 200], dir: 'down', async: true, ticks: 55 },
    // Each wait is the span from this beat to the next.
    { camera: [344, 216], ticks: 30, async: true },
    { anim: 'terrace.r00.garden_coldbox', play: 'lid_lift' },
    { overlay: 'bottle_reveal' },
    { wait: 60 },
    { anim: 'cheryl', play: 'reach_bottle' },
    { anim: 'terrace.r00.catch_basin', play: 'water_uphill' },
    { sfx: 'wrongness_thrum' },
    { sfx: 'magnetic_clack' },
    { shake: 0.3 },
    { wrongness: 0.65 },
    { wait: 60 },
    { sfx: 'shaft_drop' },
    { overlay: 'shaft_view' },
    { shake: 0 },
    { wait: 180 },
    { overlay: null },
    { set: 'terrace.coldbox_shutter_closed' },
    { anim: 'terrace.r00.garden_coldbox', play: 'shutter_close' },
    { sfx: 'shutter_slam' },
    { camera: [328, 312], ticks: 30, async: true },
    { anim: 'terrace.r00.terrace_gate', play: 'chain_snap' },
    { sfx: 'chain_snap' },
    { say: '...Right. So much for a quiet afternoon.', ticks: 30 },
    { set: 'terrace.terrace_gate_open' },
    { wait: 60 },
    { camera: null },
    { overlay: null },
    { wrongness: 0 },
    { set: 'terrace.act0_complete' },
    { noteDone: 'terrace.note.quiet_drink' },
    { note: 'terrace.note.under_calavero' },
    { end: true },
  ],
};
