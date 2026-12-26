/** The saved night has the first word on anything it changes. */
const afterSaved = (...steps) => ({ if: { phase: 'saved' }, then: [...steps, { end: true }] });

export const scripts = {
  'terrace.porch_table_note.read': [
    { if: { flag: 'terrace.epilogue_moonshine_claimed' }, then: [
      { say: "The '74 is poured, chilled, and thoroughly earned. Rosemary, turpentine, and a whole peninsula left out of the note. Good night, Margo." },
      { end: true },
    ] },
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
  'terrace.hanging_key.look': [
    { say: "A gleaming brass key, hooked high up on Margo's laundry wire -- well out of reach from down here." },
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
    { equip: 'terrace.watering_can' },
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
    afterSaved({ say: 'Hatch Number 0, flush with the patio. A wine cooler with a peninsula attached. Margo never did read a manual out loud.' }),
    { if: { flag: 'terrace.act0_complete' }, then: [
      { say: 'There used to be a bottle of spiced quince cordial in here. Now there is an iron trapdoor and a breeze smelling of 1885. I am having a wonderful vacation.' },
    ], else: [
      { if: { not: { flag: 'terrace.coldbox_padlock_open' } }, then: [
        { run: 'terrace.coldbox_padlock.look' },
      ], else: [
        { if: { flag: 'terrace.coldbox_unlatched' }, then: [
          { say: 'The latch has slid clear. A stout lid for one bottle of quince cordial.' },
        ], else: [
          { say: 'A brass plate reads BALLAST RELEASE. The copper pipe runs back across the paving to the catch-basin. Margo did like a lid with terms attached.' },
          { say: 'A second pipe goes straight down. Heavy brass, stamped 1866, sunk into the bedrock. That is a great deal of pipe for a porch cooler.' },
        ] },
      ] },
    ] },
  ],
  'terrace.garden_coldbox.lift': [
    // Again and again, if she likes: the finale can be replayed.
    afterSaved({ run: 'terrace.epilogue.finale' }),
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
    afterSaved({ say: 'The whole bay, back in its place, with the Moon lying on it. The town is asleep and has no idea. I find I like it that way.' }),
    { if: { phase: 'changed' }, then: [
      { say: 'Copper dusk, wet silt, and a red pier with nothing to stand in. Margo picked this spot for the view. I seem to have mislaid it.' },
      { end: true },
    ] },
    { say: 'Salt in the mortar and little silver seams out on the bay. Margo picked a good spot to be left alone.' },
  ],
  'terrace.cottage_door.look': [
    { say: 'The door swells at the bottom. Margo pencilled PLANE IT IN AUGUST on the jamb. She left the year open.' },
  ],
  'terrace.copper_pipe.look': [
    { say: 'Copper from the catch-basin to the cold-box, with a neat elbow at the turn. Someone cared how this was put together.' },
    { say: 'Under the box it meets a much older one, heavy brass, stamped 1866, that dives straight into the hillside. Far too serious for a porch cooler.' },
  ],
  'terrace.fig_planter.look': [
    { say: 'A fig tree in a pot big enough to bathe a spaniel. The roots are already negotiating for the terrace.' },
  ],
  // The neighbor does all the talking. Cheryl answers with her hands and her eyebrow.
  'terrace.neighbor.talk': [
    { if: { all: [{ phase: 'saved' }, { flag: 'terrace.epilogue_moonshine_claimed' }] }, then: [
      { by: 'terrace.r00.neighbor', say: "Was that a cork, dear? Good. That bottle's been waiting since 1974. I'm not looking. I'm only facing this way until the Moon goes down." },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { end: true },
    ] },
    afterSaved(
      { by: 'terrace.r00.neighbor', say: 'Home at last, dear! Lovely moon. And look -- the bay came right back where Margo left it. I told you not to fuss.' },
      { by: 'terrace.r00.neighbor', say: 'Go check your cold-box; I heard a funny little ding from the yard just now.' },
    ),
    { if: { phase: 'changed' }, then: [
      { run: 'terrace.neighbor.after_change' },
      { end: true },
    ] },
    { if: { flag: 'terrace.act0_complete' }, then: [
      { run: 'terrace.neighbor.aftershock' },
      { end: true },
    ] },
    { if: { not: { flag: 'terrace.neighbor_met' } }, then: [
      { run: 'terrace.neighbor.greet' },
      { end: true },
    ] },
    { if: { flag: 'terrace.coldbox_unlatched' }, then: [
      { by: 'terrace.r00.neighbor', say: "That was a clunk, dear. A good one. Go and lift that lid before I climb over and do it myself." },
      { end: true },
    ] },
    { if: { flag: 'terrace.basin_filled' }, then: [
      { by: 'terrace.r00.neighbor', say: "You've filled the basin! Margo did that every Sunday, then stood by the cold-box looking pleased with herself." },
      { end: true },
    ] },
    { if: { flag: 'terrace.got_key' }, then: [
      { by: 'terrace.r00.neighbor', say: 'A brass key, off a washing line! All I ever get off mine is socks.' },
      { by: 'terrace.r00.neighbor', say: 'Margo read the tide tables before she locked that box, dear. Every time. I never asked what a cold-box wants with the tide.' },
      { end: true },
    ] },
    { if: { flag: 'terrace.pulley_freed' }, then: [
      { by: 'terrace.r00.neighbor', say: "You've given that fig a haircut! Now pull the pulley, dear. I've been wondering what's up there since Easter." },
      { end: true },
    ] },
    { by: 'terrace.r00.neighbor', say: "Don't mind me, dear. I'm not watching. I'm just facing this way until supper." },
    { run: 'terrace.neighbor.gesture' },
  ],
  'terrace.neighbor.greet': [
    { set: 'terrace.neighbor_met' },
    { by: 'terrace.r00.neighbor', say: "Yoo-hoo! You'll be Margo's! Welcome to Number Four, dear. I'm next door. I notice things." },
    { by: 'terrace.r00.neighbor', say: 'Anything worth having, Margo hung it on the high wire. She said gulls and tax inspectors never look up.' },
    { run: 'terrace.neighbor.gesture' },
  ],
  'terrace.neighbor.gesture': [
    { choice: [
      { text: '(Wave politely)', then: [
        { by: 'terrace.r00.neighbor', say: 'A waver! Lovely. Margo only ever waved a wrench.' },
      ] },
      { text: '(Point at the fig vine)', when: { not: { flag: 'terrace.pulley_freed' } }, then: [
        { by: 'terrace.r00.neighbor', say: "Oh, that fig! It's had the laundry pulley in a headlock since spring. Margo kept shears by the pot for exactly that." },
      ] },
      { text: '(Raise an eyebrow)', then: [
        { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
        { by: 'terrace.r00.neighbor', say: "There it is! Margo's eyebrow! That eyebrow once got a refund out of the ferry company." },
      ] },
    ] },
  ],
  'terrace.neighbor.after_change': [
    { by: 'terrace.r00.neighbor', say: "Did you see the sea go out, dear? Not a word to anyone. I'd only just got it how I like it." },
    { by: 'terrace.r00.neighbor', say: "Margo always said that if the view went missing, somebody had finally pulled the big lever. I still say she meant the bath." },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'terrace.r00.neighbor', say: "Margo's eyebrow, to the life! Don't you fret, dear. It's only the sea having one of its afternoons." },
  ],
  'terrace.neighbor.aftershock': [
    { if: { flag: 'terrace.neighbor_felt_it' }, then: [
      { by: 'terrace.r00.neighbor', say: "Off down the steps? If you meet a woman with a pulley and a theory, that's my sister. Tell her I'm still right." },
      { end: true },
    ] },
    { set: 'terrace.neighbor_met' },
    { set: 'terrace.neighbor_felt_it' },
    { by: 'terrace.r00.neighbor', say: 'Did you feel that? Tommaso dropped a forty-pound sack of flour again, mark my words!' },
    { choice: [
      { text: '(Point at the cold-box)', then: [
        { by: 'terrace.r00.neighbor', say: "Oh, was there something in it? Never mind, dear. Margo's things always turn up. Usually underneath something." },
      ] },
      { text: '(Point at the open gate)', then: [
        { by: 'terrace.r00.neighbor', say: "Well, look at that, the chain's come off! That'll be the flour. Forty pounds, dear. It carries." },
      ] },
      { text: '(Nod slowly)', then: [
        { anim: 'cheryl', play: 'nod', ticks: 30 },
        { by: 'terrace.r00.neighbor', say: "You're very calm about it. Margo was calm. It worried everybody." },
      ] },
    ] },
  ],
  // Showing her a thing never uses it up, so it stays in hand.
  'terrace.neighbor.see_shears': [
    { if: { flag: 'terrace.pulley_freed' }, then: [
      { by: 'terrace.r00.neighbor', say: "Very smart, dear. Now put them away, you're making the other plants nervous." },
    ], else: [
      { by: 'terrace.r00.neighbor', say: "Ooh, Margo's shears! Don't point them at me, dear. Point them at that fig on the pulley." },
    ] },
    { end: true, success: false },
  ],
  'terrace.neighbor.see_can': [
    { if: { flag: 'terrace.watering_can_full' }, then: [
      { by: 'terrace.r00.neighbor', say: 'Full to the brim! Mind the cat. It has never forgiven water in general.' },
    ], else: [
      { by: 'terrace.r00.neighbor', say: "That can's older than my knees and it leaks less. The tap's by the east wall, dear." },
    ] },
    { end: true, success: false },
  ],
  'terrace.neighbor.see_stopper': [
    { by: 'terrace.r00.neighbor', say: "Out of the cider jug! Margo swore that stopper fitted every hole on the terrace. I never asked how she knew." },
    { end: true, success: false },
  ],
  'terrace.neighbor.see_key': [
    { by: 'terrace.r00.neighbor', say: "That'll be the cold-box! She padlocked it, you know. Nobody padlocks lettuce, dear." },
    { end: true, success: false },
  ],
  'terrace.neighbor.see_other': [
    { by: 'terrace.r00.neighbor', say: 'Very nice, dear. I had one just like it, until I looked at it properly.' },
    { end: true, success: false },
  ],
  'terrace.patio_cat.pet': [
    { if: { phase: 'saved' }, then: [
      { say: 'Two ears tonight, and the chin. The cat has heard that the fish are back and is prepared to overlook everything else.' },
      { end: true, success: false },
    ] },
    { if: { phase: 'changed' }, then: [
      { say: 'The cat has looked over the wall and found that the sea was full of fish. I get no ear today. It is making plans.' },
      { end: true, success: false },
    ] },
    { if: { flag: 'terrace.act0_complete' }, then: [
      { say: 'The cat is washing one paw with enormous concentration. We have agreed not to discuss the noise.' },
    ], else: [
      { if: { flag: 'terrace.coldbox_unlatched' }, then: [
        { say: 'The purring has stopped. The cat is watching the cold-box the way I watch a dentist choose a drill.' },
      ], else: [
        { say: "Margo's cat, doing the rounds. I am permitted one ear, briefly, and then it has a terrace to run." },
      ] },
    ] },
    { end: true, success: false },
  ],
  'terrace.parapet_gull.look': [
    { if: { phase: 'saved' }, then: [
      { say: 'Fast asleep on one leg, very round in the middle. I count at least one buffet in there.' },
      { end: true, success: false },
    ] },
    { if: { phase: 'changed' }, then: [
      { say: 'Twelve feet of harbor gone, the whole buffet uncovered, and the gull cannot decide where to begin.' },
      { end: true, success: false },
    ] },
    { if: { flag: 'terrace.act0_complete' }, then: [
      { say: 'The whole terrace jumped and the gull did not. Nerves of steel, or nobody home.' },
    ], else: [
      { if: { flag: 'terrace.got_key' }, then: [
        { say: 'It watched me take the key. I would not call it angry. It is just revising its opinion of me.' },
      ], else: [
        { if: { flag: 'terrace.margo_note_read' }, then: [
          { say: 'So this is why Margo hid the key. It has the eye of a bird that has swallowed a key before and would do it again.' },
        ], else: [
          { say: 'A gull, reading the washing line like a menu. Anything small and shiny out here had better be well hung up.' },
        ] },
      ] },
    ] },
    { end: true, success: false },
  ],
  'terrace.use.refuse': [
    // The right tool at the wrong end of the wire, or on the wrong part of the fig.
    { if: { all: [{ tried: ['terrace.pruning_shears', 'terrace.r00.laundry_pulley'] }, { not: { flag: 'terrace.pulley_freed' } }] }, then: [
      { say: 'Right shears, wrong end of the wire. The snag is that fig vine, wound round the left wheel up on the trellis. One snip there.' },
      { end: true, success: false },
    ] },
    { if: { all: [{ tried: ['terrace.pruning_shears', 'terrace.r00.fig_planter'] }, { not: { flag: 'terrace.pulley_freed' } }] }, then: [
      { say: 'The tree can keep its figure. The trouble is the vine just above it, wound round the left wheel on the trellis. That is what wants a snip.' },
      { end: true, success: false },
    ] },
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
    { wait: 18 },
    { anim: 'terrace.r00.terrace_gate', play: 'chain_snap' },
    { sfx: 'chain_snap' },
    { wait: 12 },
    { set: 'terrace.terrace_gate_open' },
    { wait: 60 },
    // The gate has had its moment and the picture is steady, so she can take as long as she likes.
    { wrongness: 0 },
    { say: '...Right. So much for a quiet afternoon.' },
    { camera: null },
    { overlay: null },
    { set: 'terrace.act0_complete' },
    { noteDone: 'terrace.note.quiet_drink' },
    { note: 'terrace.note.under_calavero' },
    { end: true },
  ],

  // Gentle non-blocking arrival cue on the saved night so Cheryl is free to wander before opening the cold-box.
  'terrace.epilogue.arrival_cue': [
    { sfx: 'weight_clunk' },
  ],

  // docs/ACT-3.md section 4.3. Hatch 0 gives back what it took in Act 0.
  'terrace.epilogue.finale': [
    { camera: [344, 216], ticks: 30, async: true },
    { walk: 'cheryl', to: [344, 200], dir: 'down' },
    { sfx: 'dispatch_ding' },
    { anim: 'terrace.r00.garden_coldbox', play: 'hatch_rise', ticks: 48 },
    { say: 'CLUNK. HISS. DING.' },
    { say: "Pneumatic Dispatch Hatch #0 glides smoothly flush to the stone patio. Rising out of the mist is Aunt Margo's 1974 Bottle of Moonshine -- unbroken, frostily chilled to four degrees by the deep brine pipes, wearing an 1866 Meridian brass calibration tag around its neck." },
    { overlay: 'moonshine_payoff' },
    { wait: 40 },
    { say: "Taped neatly to the bottom of the bottle is a tiny waterproofed note in Margo's handwriting." },
    { by: 'terrace.margo', say: 'P.S. If the floor swallows it, give the big brass lever downstairs a tug. Love, M.' },
    { overlay: null },
    { sfx: 'cork_pop' },
    { wait: 16 },
    { sfx: 'water_pour' },
    { wait: 24 },
    { say: 'Quince and rosemary, with the faintest suggestion of turpentine. Yep. Definitely Margo.' },
    // Back to Cheryl first, so the view goes with her and her glass across the terrace.
    { camera: null, ticks: 20 },
    { walk: 'cheryl', to: [32, 120], dir: 'left' },
    { camera: [48, 120], ticks: 30 },
    { overlay: 'moonlit_toast' },
    { wait: 120 },
    { say: "To Margo, who kept the key out of the gulls' reach." },
    { say: 'To quiet competence. And to whoever built a wine cooler that also saves peninsulas.' },
    { set: 'terrace.epilogue_moonshine_claimed' },
    { noteDone: 'selenostat.note.bottle' },
    { noteDone: 'calavero.note.epilogue' },
    { overlay: 'credits_roll' },
    // Returning to the title does not save, so this is the save that Continue comes back to.
    { wait: 1, save: true },
    { say: 'MOONSHINE -- A Coastal Mystery of Tides, Brass, and Quiet Competence. Press Z or tap when ready.' },
    { choice: [
      { text: '(Return to Title)', then: [{ title: true }] },
      { text: '(Stay on the Terrace)', cancel: true, then: [{ overlay: null }, { camera: null }] },
    ] },
  ],
};
