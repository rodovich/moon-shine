/** The saved night has the first word on anything it changes. */
const afterSaved = (...steps) => ({ if: { phase: 'saved' }, then: [...steps, { end: true }] });

/** Back to the open box after a line about it, in place of the visit that led to the line. */
const BACK_TO_THE_BOX = { run: 'terrace.garden_coldbox.again', tail: true };

/** The balance in the cold-box. `offer` is the slug of what she had in her hand. See src/engine/cold-box.js. */
const balance = (offer) => ({
  stage: 'cold_box',
  ...(offer && { offer }),
  on: {
    ducked: [{ run: 'terrace.garden_coldbox.ducked' }],
    margo_glass: [{ overlay: 'cold_box' }, { say: 'Too much. People said that about her as well.' }, BACK_TO_THE_BOX],
    pruning_shears: [{ overlay: 'cold_box' }, { say: 'Definitely too heavy, and I still need those.' }, BACK_TO_THE_BOX],
    // What to do about it is for the player to work out. From here on the neighbor can be asked.
    cheryl_glass: [{ set: 'terrace.glass_fell_short' }, { overlay: 'cold_box' }, { say: 'Almost level -- just a few ounces shy.' }, BACK_TO_THE_BOX],
    level: [{ overlay: 'cold_box' }, { run: 'terrace.garden_coldbox.level' }],
    back: [{ end: true }],
  },
});

const MARGOS_LETTER = [
  { by: 'terrace.margo', say: "Cheryl -- I am done arguing with my knees, and the cottage is yours. The '74 is in the cold-box: one glass for you, one for me." },
  { by: 'terrace.margo', say: "Your glass is up the wire, out of the gulls' reach. I kept it in use. Love, M." },
];

export const scripts = {
  // New Game only: data/index.js starts it, and the first save is made when it ends.
  'terrace.arrival': [
    { if: { flag: 'terrace.arrival_seen' }, then: [{ end: true }] },
    { set: 'terrace.arrival_seen' },
    { fade: 1 },
    { npc: 'cheryl', patch: { x: 72, y: 72, facing: 'down' } },
    { sfx: 'door' },
    { fade: 0, ticks: 24, async: true },
    { walk: 'cheryl', to: [104, 104], dir: 'right' },
    { say: "Thirty years of municipal code, and one quiet week to settle my great-aunt's cottage." },
    { camera: [344, 216], ticks: 54 },
    { say: 'Margo passed in March. She left me the house, the cat, and the 1974 bottle I helped cork at age eight.' },
    { camera: null, ticks: 36 },
  ],
  'terrace.porch_table_note.read': [
    { if: { flag: 'terrace.epilogue_moonshine_claimed' }, then: [
      { say: "The '74 is poured, chilled, and thoroughly earned. Rosemary, turpentine, and a whole peninsula left out of the note. Good night, Margo." },
      { end: true },
    ] },
    { if: { flag: 'terrace.act0_complete' }, then: [
      { say: "Margo's letter, with her glass standing guard on top of it. One of the pair ought to stay where she put it." },
      { end: true },
    ] },
    { if: { flag: 'terrace.got_margo_glass' }, then: [...MARGOS_LETTER, { end: true }] },
    // A save from before the balance has read a different note, and been sent after a key.
    { if: { flag: 'terrace.margo_note_read' }, then: [{ noteDone: 'terrace.note.coldbox_key' }] },
    { set: 'terrace.margo_note_read' },
    { set: 'terrace.got_margo_glass' },
    { sfx: 'pickup' },
    { say: 'Black-edged paper, handwriting like an electrocardiogram, and the heaviest glass in the house to hold it down. Yep. Definitely Margo.' },
    ...MARGOS_LETTER,
    { give: 'terrace.margo_glass' },
    { note: 'terrace.note.my_glass' },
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
  // With the shears on her there is no need to get them out first.
  'terrace.trellis_vine.snip': [
    { if: { all: [{ item: 'terrace.pruning_shears' }, { not: { flag: 'terrace.pulley_freed' } }] }, then: [
      { run: 'terrace.trellis_vine.cut' },
    ], else: [
      { run: 'terrace.trellis_vine.look' },
    ] },
  ],
  // By hand on the vine, or on the fig that it grows from.
  'terrace.trellis_vine.cut': [
    { if: { flag: 'terrace.pulley_freed' }, then: [
      { run: 'terrace.trellis_vine.look' },
      { end: true, success: false },
    ] },
    { set: 'terrace.pulley_freed' },
    { sfx: 'snip' },
    { say: 'There. The wire has a little give now. A decent pair of shears earns its drawer.' },
  ],
  'terrace.hanging_basket.look': [
    { say: "A little woven basket on Margo's laundry wire, with something in it that glints. Well out of reach from down here." },
  ],
  'terrace.laundry_pulley.pull': [
    { if: { any: [{ flag: 'terrace.got_cheryl_glass' }, { flag: 'terrace.act0_complete' }] }, then: [
      { say: 'Just the empty basket now. Fifty years of gulls, and not one of them ever thought to try the pulley.' },
      { end: true },
    ] },
    { sfx: 'pulley_creak' },
    { if: { not: { flag: 'terrace.pulley_freed' } }, then: [
      // The first time the picture says it: the basket jerks, and so does the vine round the far wheel.
      { anim: 'terrace.r00.laundry_pulley', play: 'stuck' },
      { anim: 'terrace.r00.trellis_vine', play: 'tug', ticks: 30 },
      { if: { flag: 'terrace.pulley_tried' }, then: [
        { say: 'Still jammed. A fig vine has wound itself round the far wheel, and pulling only encourages it.' },
      ], else: [
        { set: 'terrace.pulley_tried' },
        { say: 'The basket shivers and stays put. Something has hold of the far end of the wire.' },
      ] },
      { end: true },
    ] },
    // Nobody gets to the glass without knowing whose it is, or whose hand hung it there.
    { if: { not: { flag: 'terrace.got_margo_glass' } }, then: [
      { say: "There is a luggage tag tied to the cord, in Margo's capitals: LETTER FIRST. PORCH TABLE. She always did know how I open presents." },
      { end: true },
    ] },
    { anim: 'terrace.r00.laundry_pulley', play: 'basket_slide' },
    { sfx: 'pulley_slide' },
    { wait: 24 },
    { give: 'terrace.cheryl_glass' },
    { set: 'terrace.got_cheryl_glass' },
    { noteDone: 'terrace.note.my_glass' },
    { sfx: 'pickup' },
    { say: "A 'C' scratched in the foot with a nail. I was eight, got a lecture, and evidently she kept the evidence." },
  ],
  // With her glass on her and nothing in it, there is only one thing to do at a tap.
  'terrace.terrace_tap.try': [
    { if: { all: [{ item: 'terrace.cheryl_glass' }, { not: { flag: 'terrace.cheryl_glass_full' } }] }, then: [
      { run: 'terrace.terrace_tap.pour' },
    ], else: [
      { run: 'terrace.terrace_tap.look' },
    ] },
  ],
  'terrace.terrace_tap.look': [
    { say: 'A working tap. The drip has polished a little dish in the stone. Somebody stood a glass there, and often.' },
  ],
  'terrace.terrace_tap.fill': [
    { if: { flag: 'terrace.cheryl_glass_full' }, then: [
      { say: 'It is already full to the brim. No sense testing the overflow.' },
      { end: true, success: false },
    ] },
    { equip: 'terrace.cheryl_glass' },
    { run: 'terrace.terrace_tap.pour' },
  ],
  'terrace.terrace_tap.pour': [
    { set: 'terrace.cheryl_glass_full' },
    { sfx: 'water_fill' },
    { say: 'Full to the brim. It weighs a good deal more than it did when I was eight, or possibly less.' },
  ],
  'terrace.terrace_tap.margo_glass': [
    { say: "Margo's glass is heavy enough dry. She liked one that could hold its own in an argument." },
    { end: true, success: false },
  ],
  'terrace.catch_basin.try': [
    { if: { all: [{ item: 'terrace.cheryl_glass' }, { not: { flag: 'terrace.cheryl_glass_full' } }] }, then: [
      { run: 'terrace.catch_basin.dip' },
    ], else: [
      { run: 'terrace.catch_basin.look' },
    ] },
  ],
  'terrace.catch_basin.look': [
    { say: "Margo's bird bath, brimming and as warm as soup. The gull regards it as a private spa." },
  ],
  'terrace.catch_basin.dip': [
    { if: { flag: 'terrace.cheryl_glass_full' }, then: [
      { run: 'terrace.catch_basin.look' },
      { end: true, success: false },
    ] },
    { say: 'Not out of that. The gull has been in it. There is a perfectly good tap by the east wall.' },
    { end: true, success: false },
  ],
  'terrace.garden_coldbox.look': [
    afterSaved({ say: 'Hatch Number 0, flush with the patio. A wine cooler with a peninsula attached. Margo never did read a manual out loud.' }),
    { say: 'There used to be a bottle of spiced quince cordial in here. Now there is an iron trapdoor and a breeze smelling of 1885. I am having a wonderful vacation.' },
  ],
  'terrace.garden_coldbox.lift': [
    // Again and again, if she likes: the finale can be replayed.
    afterSaved({ run: 'terrace.epilogue.finale' }),
    { if: { flag: 'terrace.act0_complete' }, then: [
      { run: 'terrace.garden_coldbox.look' },
      { end: true },
    ] },
    balance(),
  ],
  ...Object.fromEntries(['margo_glass', 'cheryl_glass', 'pruning_shears'].map((slug) => [`terrace.garden_coldbox.offer_${slug}`, [
    { if: { any: [{ phase: 'saved' }, { flag: 'terrace.act0_complete' }] }, then: [
      { run: 'terrace.garden_coldbox.lift' },
      { end: true },
    ] },
    balance(slug),
  ]])),
  'terrace.garden_coldbox.again': [balance()],
  'terrace.garden_coldbox.ducked': [
    { set: 'terrace.coldbox_ducked' },
    { overlay: 'cold_box' },
    { say: 'I have been avoided by experts. That was very good.' },
    { overlay: null },
    { sfx: 'weight_clunk' },
    { run: 'terrace.neighbor.clunk' },
    // Whatever she had out to try is still in her hand.
    { end: true, success: false },
  ],
  'terrace.garden_coldbox.level': [
    { say: "A worn ring in the brass, the exact size of a child's glass. Every Sunday. ...You might have written, Margo. I might have, too." },
    { run: 'terrace.act0.climax' },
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
      { say: 'Copper dusk, wet silt, and a timber pier with nothing to stand in. Margo picked this spot for the view. I seem to have mislaid it.' },
      { end: true },
    ] },
    { say: 'Salt in the mortar and little silver seams out on the bay. Margo picked a good spot to be left alone.' },
  ],
  'terrace.cottage_door.look': [
    { say: 'The door swells at the bottom. Margo pencilled PLANE IT IN AUGUST on the jamb. She left the year open.' },
  ],
  'terrace.brass_pipe.look': [
    { say: 'Heavy brass, stamped 1866, out of the side of the cold-box and straight down into the hillside. Far too serious for a porch cooler.' },
  ],
  'terrace.fig_planter.snip': [
    { if: { all: [{ item: 'terrace.pruning_shears' }, { not: { flag: 'terrace.pulley_freed' } }] }, then: [
      { run: 'terrace.trellis_vine.cut' },
    ], else: [
      { run: 'terrace.fig_planter.look' },
    ] },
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
    { if: { flag: 'terrace.cheryl_glass_full' }, then: [
      { by: 'terrace.r00.neighbor', say: "Mind you don't spill, dear! Margo carried it over to that box just like that, looking ever so pleased with herself." },
      { end: true },
    ] },
    { if: { flag: 'terrace.got_cheryl_glass' }, then: [
      { by: 'terrace.r00.neighbor', say: 'A glass, off a washing line! All I ever get off mine is socks.' },
      { if: { flag: 'terrace.glass_fell_short' }, then: [
        { by: 'terrace.r00.neighbor', say: 'Filled that little one at the tap every Sunday, she did, and never drank a drop of it. I thought it was for the gulls.' },
      ], else: [
        { by: 'terrace.r00.neighbor', say: 'That little one stood out on the porch every Sunday, right beside the big one. I thought it was for the gulls.' },
      ] },
      { end: true },
    ] },
    { if: { not: { flag: 'terrace.got_margo_glass' } }, then: [
      { by: 'terrace.r00.neighbor', say: "She left you a letter, dear. Porch table, under the big glass. I haven't read it. The envelope was very thick." },
      { run: 'terrace.neighbor.gesture' },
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
    { by: 'terrace.r00.neighbor', say: "Yoo-hoo! You'll be Margo's! I was so sorry, dear. Welcome to Number Four. I'm next door. I notice things." },
    { by: 'terrace.r00.neighbor', say: 'Anything worth having, Margo hung it on the high wire. She said gulls and tax inspectors never look up.' },
    { run: 'terrace.neighbor.gesture' },
  ],
  // Over the wall, unasked, after the first clunk. She has no idea what she is telling Cheryl.
  'terrace.neighbor.clunk': [
    { set: 'terrace.neighbor_met' },
    { camera: [232, 108], ticks: 36 },
    { by: 'terrace.r00.neighbor', say: 'Is that the box, dear? Poor Margo -- every Sunday right up to March, that same clunk! Two glasses on the porch, one for her and one for the girl.' },
    { by: 'terrace.r00.neighbor', say: 'I never did see a girl.' },
    { face: 'cheryl', dir: 'down' },
    { anim: 'cheryl', play: 'eyebrow', ticks: 54 },
    { camera: null, ticks: 30 },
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
  'terrace.neighbor.see_margo_glass': [
    { by: 'terrace.r00.neighbor', say: "That's the big one! That was hers, dear. I could hear the ice in it from my kitchen." },
    { end: true, success: false },
  ],
  'terrace.neighbor.see_cheryl_glass': [
    { if: { flag: 'terrace.cheryl_glass_full' }, then: [
      { by: 'terrace.r00.neighbor', say: 'Full to the brim, just how she did it! Mind the cat. It has never forgiven water in general.' },
    ], else: [
      { if: { flag: 'terrace.glass_fell_short' }, then: [
        { by: 'terrace.r00.neighbor', say: "There's the little one! Always filled it at the tap, dear, and then never drank a drop." },
      ], else: [
        { by: 'terrace.r00.neighbor', say: "There's the little one! Out on the porch every Sunday, dear, right beside the big one." },
      ] },
    ] },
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
      { if: { flag: 'terrace.cheryl_glass_full' }, then: [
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
      { if: { flag: 'terrace.got_cheryl_glass' }, then: [
        { say: 'It watched me take the glass. I would not call it angry. It is just revising its opinion of me.' },
      ], else: [
        { if: { flag: 'terrace.got_margo_glass' }, then: [
          { say: 'So this is why my glass went up the wire. It has the eye of a bird that has swallowed cutlery before and would do it again.' },
        ], else: [
          { say: 'A gull, reading the washing line like a menu. Anything small and shiny out here had better be well hung up.' },
        ] },
      ] },
    ] },
    { end: true, success: false },
  ],
  'terrace.use.refuse': [
    // The right tool at the wrong end of the wire.
    { if: { all: [{ tried: ['terrace.pruning_shears', 'terrace.r00.laundry_pulley'] }, { not: { flag: 'terrace.pulley_freed' } }] }, then: [
      { say: 'Right shears, wrong end of the wire. The snag is that fig vine, wound round the left wheel up on the trellis. One snip there.' },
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
    // Her hand comes in through the notch and closes on the neck: see drawBottleReveal.
    { overlay: 'bottle_reveal' },
    { wait: 60 },
    { anim: 'cheryl', play: 'reach_bottle' },
    { anim: 'terrace.r00.catch_basin', play: 'water_uphill' },
    { sfx: 'water_spill' },
    { sfx: 'wrongness_thrum' },
    { sfx: 'magnetic_clack' },
    { shake: 0.3 },
    { wrongness: 0.65 },
    { wait: 60 },
    // Bottle and glass go together. Margo's stays behind, back on top of the letter.
    { take: 'terrace.cheryl_glass' },
    { unset: 'terrace.cheryl_glass_full' },
    { unset: 'terrace.saucer' },
    { take: 'terrace.margo_glass' },
    { take: 'terrace.coldbox_key' },
    { take: 'terrace.rubber_stopper' },
    { sfx: 'shaft_drop' },
    { overlay: 'shaft_view' },
    { shake: 0 },
    { wait: 180 },
    { overlay: null },
    { set: 'terrace.coldbox_shutter_closed' },
    { anim: 'terrace.r00.garden_coldbox', play: 'shutter_close' },
    { sfx: 'shutter_slam' },
    { anim: 'cheryl', play: 'empty_hands' },
    { shake: 0.4 },
    { wrongness: 0, ticks: 24, async: true },
    { wait: 12 },
    { shake: 0 },
    { wait: 30 },
    // The box, shut, is still in view above the line. It has both of them, and she has neither.
    { say: 'It just took the bottle. And my glass. Straight down into the rock.', mood: 'startled' },
    // The jolt goes down the steps to the gate and has the chain off it, with nothing said over the top.
    { camera: [328, 312], ticks: 30, async: true },
    { anim: 'terrace.r00.terrace_gate', play: 'jolt' },
    { sfx: 'weight_clunk' },
    { shake: 0.3 },
    { wait: 44 },
    { anim: 'terrace.r00.terrace_gate', play: 'chain_snap' },
    { sfx: 'chain_snap' },
    { wait: 12 },
    { shake: 0 },
    { wait: 24 },
    { set: 'terrace.terrace_gate_open' },
    { walk: 'cheryl', to: [328, 224], dir: 'down', async: true },
    { wait: 80 },
    { say: "Fifty years she kept those two for me, and the floor just walked off with both. All right, Margo -- let's see what you were sitting on." },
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
    { say: "Pneumatic Dispatch Hatch #0 glides smoothly flush to the stone patio. Rising out of the mist is Great-Aunt Margo's 1974 Bottle of Moonshine -- unbroken, frostily chilled to four degrees by the deep brine pipes, wearing an 1866 Meridian brass calibration tag around its neck." },
    { say: "And beside it on the tray, rinsed, and without so much as a chip: one small glass with a 'C' in its foot." },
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
    { say: "To Margo, who kept my glass out of the gulls' reach -- and on the table every Sunday." },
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
