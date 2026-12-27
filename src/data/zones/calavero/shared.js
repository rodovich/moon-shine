// Everything in Calavero that more than one quarter refers to: all calavero.* items and
// notebook entries, the arrival, the end of Act 1, and speakers who have given their names.

import { passerby } from './passersby.js';

/** The foot position in the middle of a tile on the city map. */
export const tile = (column, row) => [column * 16 + 8, row * 16 + 8];

/** The same position as the `x` and `y` of an entity or NPC. */
export const at = (column, row) => ({ x: column * 16 + 8, y: row * 16 + 8 });

/**
 * On anything the Great City Change takes off the map. rooms/city.js leaves these out of the
 * changed room altogether, so they may stand where something new has come up.
 */
export const BEFORE_CHANGE = { not: { phase: 'changed' } };

/** On the strollers, who are indoors after the Change and in bed on the saved night. */
export const BY_DAY = { phase: 'normal' };

/** The first step of a script whose subject has something new to say after the Change. */
export const afterChange = (...steps) => ({ if: { phase: 'changed' }, then: [...steps, { end: true }] });

/** The same for the saved night. It goes ahead of everything else, unfinished business included. */
export const afterSaved = (...steps) => ({ if: { phase: 'saved' }, then: [...steps, { end: true }] });

/**
 * Local circuits start and finish at their first landmark. Strollers stay indoors after the
 * Change, when half their streets are shut, and at night. Cats and pigeons carry on. Everyone is solid, so
 * stops belong where Cheryl can pass on at least one side: lanes two tiles wide or more.
 */
export function walker(slug, sprite, stops, { speed = 0.75, pause = 90 } = {}) {
  return {
    id: 'calavero.city.' + slug, sprite, ...at(...stops[0]), ...passerby(slug),
    ...(sprite.startsWith('walker_') ? { when: BY_DAY } : {}),
    routine: [...stops.slice(1), stops[0]].flatMap((stop) => [
      { wait: pause }, { to: tile(...stop), speed },
    ]),
  };
}

/**
 * An NPC's registry `name` labels the dialogue box. The prompt needs a shorter one to fit
 * "Use ITEM on NAME", and a sprite state is what can replace the name on the map alone.
 */
export const promptName = (name) => ({ when: { all: [] }, name });

/** On the culvert and the cistern. They are scenery until the Change, and then an item in hand must not hide the chord. */
export const hearsChord = (script) => [{ when: { phase: 'changed' }, useAny: script }];

// Speakers only, with no room. Scripts switch to these from the line that gives the name.
export const npcs = {
  'calavero.bellini_named': { name: 'Inspector Corrado Bellini', portrait: 'bellini', voice: 'bellini' },
  'calavero.vera_named': { name: 'Signora Vera', portrait: 'vera', voice: 'vera' },
  'calavero.nina_named': { name: 'Nina', portrait: 'nina', voice: 'nina' },
  'calavero.aldo_named': { name: 'Aldo Ferretti', portrait: 'aldo', voice: 'aldo' },
  'calavero.ferryman_awake': { name: 'Wide-Awake Ferryman', portrait: 'ferryman_awake', voice: 'ferryman' },
};

export const items = {
  'calavero.anise_breadcrumbs': {
    name: 'Anise breadcrumbs',
    icon: 'anise_breadcrumbs',
    look: 'A jar of crumbs that smells better than most restaurants.',
  },
  'calavero.lead_sinker': {
    name: 'Lead sinker',
    icon: 'lead_sinker',
    look: 'A kilo of plain dead lead. It has no opinions about north.',
  },
  'calavero.meridian_brass_weight': {
    name: 'Brass weight',
    icon: 'meridian_brass_weight',
    look: 'MERIDIAN 1866 - 1 KG. It leans toward the plaza when nobody is looking.',
  },
  'calavero.bakery_cellar_key': {
    name: 'Cellar key',
    icon: 'bakery_cellar_key',
    look: 'Flour in every notch. It has been used as a dough scraper.',
  },
  'calavero.oil_can': {
    name: 'Oil can',
    icon: 'oil_can',
    look: "Clockmaker's oil. One drop would quiet a cathedral.",
  },
  'calavero.auntie_postcard': {
    name: 'Terrace postcard',
    icon: 'auntie_postcard',
    look: "Addressed to 'Her With The Pulley, Upper Terraces.' Apparently that is enough.",
  },
  'calavero.felt_mat': {
    name: 'Felt mat',
    icon: 'felt_mat',
    look: 'Rubber below, felt above. It could take the edge off a marching band.',
  },
  'calavero.copper_coil': {
    name: 'Copper coil',
    icon: 'copper_coil',
    look: 'Three layers of winding, done by hand. Too good for a barbershop radio.',
  },
  'calavero.meridian_envelope': {
    name: 'Brass envelope',
    icon: 'meridian_envelope',
    look: 'To the Meridian Office, 1866. Inside the flap, three stamped digits: 1 - 8 - 6.',
    examineFlag: 'calavero.envelope_read', // set when she looks it over in the satchel
  },
  // Act 2.
  'calavero.archive_key': {
    name: 'Archive key',
    icon: 'archive_key',
    look: 'MUNICIPAL RECORDS ANNEX. Mint condition, like most things that lead to paperwork.',
  },
  'calavero.photo_map': {
    name: 'Photo map',
    icon: 'photo_map',
    look: 'BEST SEA VIEW, UPPER TERRACES. Marked with three stars and a ring of floor wax.',
  },
  'calavero.sunlight_covenant': {
    name: 'Sunlight Covenant',
    icon: 'sunlight_covenant',
    look: 'Civic Sunlight Covenant, 1866. Section 4-B is short, clear and still in force. I may have it framed.',
  },
  'calavero.safety_exemption': {
    name: 'Exemption stamp',
    icon: 'safety_exemption',
    look: 'Safety Exemption, 1866. Clause 12-G: emergency structural maintenance by qualified persons.',
  },
  'calavero.cork_pads': {
    name: 'Cork pads',
    icon: 'cork_pads',
    look: 'Clockmaker cork, cut in neat rounds. It stops a thing passing its worries on to the floor.',
  },
  'calavero.bell_clapper': {
    name: 'Bell clapper',
    icon: 'bell_clapper',
    look: 'Cast bronze and heavier than it looks. For a decorative rod, it has a very clear idea of its job.',
  },
  // Act 3.
  'calavero.cracked_prism': {
    name: 'Cracked prism',
    icon: 'cracked_prism',
    look: 'Ground quartz in a brass collar, sheared clean in two. It splits the light, and also itself.',
  },
  'calavero.repaired_prism': {
    name: 'Repaired prism',
    icon: 'repaired_prism',
    look: 'One prism again, in a collar trued on a hundred-and-fifty-year-old lathe. You would have to know where to look.',
  },
  'calavero.botanical_sextant': {
    name: 'Brass sextant',
    icon: 'botanical_sextant',
    look: "Signora Vera's. The scale is in degrees, with the lemons' bedtimes pencilled down the side.",
  },
  'calavero.tuning_spanner': {
    name: 'Tuning spanner',
    icon: 'tuning_spanner',
    look: 'Heavy bronze, stamped BAFFLES ONLY. There is a municipal evidence tag on it that nobody signed.',
  },
  'calavero.sluice_pin': {
    name: 'Sluice pin',
    icon: 'sluice_pin',
    look: 'A bronze crank pin as thick as my wrist. TIDAL INTAKE U05. It was pinned under a rotten timber beside the tackle-box.',
  },
};

const flag = (id) => ({ flag: id });
const all = (...conditions) => ({ all: conditions });

const BEAM_B = flag('calavero.beam_b_locked');
const BEAM_C = flag('calavero.beam_c_locked');
const ALL_BEAMS = [flag('calavero.beam_a_locked'), BEAM_B, BEAM_C];

/** Both sets of clues to the surface chord. In older saves either landmark gave the whole of it, and set only this. */
const CHORD_WHOLE = flag('calavero.chord_observed');

/** She has heard that the tourist wants a better view, and has not met the tile-polisher's map yet. */
export const SEEKS_VIEW = all(
  { phase: 'normal' }, flag('calavero.view_wanted'),
  { not: flag('calavero.photo_map_given') }, { not: flag('calavero.tourist_moved') },
);

// A note's `states` are read like an entity's: the first whose `when` holds replaces the text.
// No lead may name a room, an object or an answer that Cheryl has not come across yet.
export const notes = {
  'calavero.note.pipe': {
    text: "Number Four's brass pipe is stamped 1866 and runs downhill, toward Market Square and the harbor. Nobody lays that for one porch. Look for where it comes up.",
    states: [
      {
        when: { flag: 'calavero.lens_seen' },
        text: "Number Four's 1866 brass pipe runs down toward Market Square and the harbor, and there is a telescope lens in the sun-dial plaza. One builder, I think. There must be a way in underneath.",
      },
    ],
  },
  'calavero.note.bakery': {
    text: "Tommaso the baker can't open his humming cellar until he finds a 1 kg weight. The olive-seller in Market Square has one.",
    states: [
      {
        when: { all: [{ item: 'calavero.meridian_brass_weight' }, { not: { flag: 'calavero.scale_settled' } }] },
        text: 'I have a 1 kg brass weight. Tommaso the baker, in Market Square, needs one before he can open his humming cellar.',
      },
    ],
  },
  'calavero.note.plain_lead': {
    text: "The olive-seller in Market Square will swap his 'haunted' weight for plain lead, the kind the fisherman down on Harbor Quay uses.",
    states: [
      {
        when: { item: 'calavero.lead_sinker' },
        text: "I have a kilo of plain lead. The olive-seller in Market Square will swap his 'haunted' weight for it.",
      },
    ],
  },
  'calavero.note.anise': {
    text: 'The fisherman on Harbor Quay wants anise crumbs. The Widow up on the Upper Terraces makes them.',
    states: [
      {
        when: { item: 'calavero.anise_breadcrumbs' },
        text: 'I have a jar of anise crumbs. The fisherman on Harbor Quay wants them.',
      },
    ],
  },
  'calavero.note.skylight': {
    text: 'The skylight crank up in the northwest, in the Glass Conservatory, is half jungle, half rust. It will not turn until both are dealt with.',
    states: [
      {
        when: { flag: 'calavero.p5_conservatory_open' },
        text: 'The skylight in the Glass Conservatory is cleared, oiled and open. The lemons have their sky back.',
      },
      {
        when: { all: [{ flag: 'calavero.conservatory_vines_cut' }, { flag: 'calavero.crank_oiled' }] },
        text: 'The skylight crank in the Glass Conservatory is cleared and oiled, ready to turn.',
      },
      {
        when: { flag: 'calavero.conservatory_vines_cut' },
        text: 'The skylight crank in the Glass Conservatory is clear of vines. It still wants good oil.',
      },
      {
        when: { flag: 'calavero.crank_oiled' },
        text: 'The skylight crank in the Glass Conservatory is oiled. It still wants shears for the vines.',
      },
    ],
  },
  'calavero.note.oil': {
    text: "The old clockmaker in Clockmaker's Lane keeps the best machine oil in town.",
  },
  'calavero.note.terriers': {
    text: "Three terriers in Bell-Tower Alley won't cross a humming stone. Something thick might muffle it.",
  },
  'calavero.note.postcard': {
    text: 'Deliver the postcard to the Laundry-Auntie with the pulley on the Upper Terraces.',
  },
  'calavero.note.coil': {
    // The barber can add this before Cheryl has met the girl, so it is only what he told her.
    text: "The barber in Clockmaker's Lane says the coil in his radio is mine, if I can pry it out from behind the shears.",
    states: [
      {
        when: { flag: 'calavero.p2_tower_chute_open' },
        text: 'Nina in Bell-Tower Alley has her copper coil, and the tower door is open.',
      },
      {
        when: { all: [{ item: 'calavero.copper_coil' }, { flag: 'calavero.met_nina' }] },
        text: "I have the copper coil out of the barber's radio. Bring it to the girl in Bell-Tower Alley.",
      },
      {
        when: { item: 'calavero.copper_coil' },
        text: "I have the copper coil out of the barber's radio. It is too well made to stay in a satchel.",
      },
      {
        when: { all: [{ flag: 'calavero.met_nina' }, { flag: 'calavero.coil_offered' }] },
        text: "The girl in Bell-Tower Alley wants a copper coil. The barber in Clockmaker's Lane says I can have his, if I can pry it out of the radio.",
      },
      {
        when: { flag: 'calavero.met_nina' },
        text: "The girl in Bell-Tower Alley wants a copper coil. The barber in Clockmaker's Lane has one in his radio.",
      },
    ],
  },
  'calavero.note.postman_favor': {
    text: 'Postcard delivered. Check back with the Postman in Market Square about the favor he owes me.',
  },
  'calavero.note.envelope': {
    text: 'A brass envelope for an office shut since 1898. I have not had a proper look at it yet.',
    states: [
      {
        when: flag('calavero.envelope_read'),
        text: 'A brass envelope for an office shut since 1898. Stamped inside: 1 - 8 - 6.',
      },
    ],
  },
  // From Tommaso's key until the door is open. calavero.leads.sweep closes it if she opens it from below.
  'calavero.note.cellar': {
    text: "I have Tommaso's cellar key. It fits the humming door beside the bakery in Market Square.",
    states: [
      {
        when: flag('calavero.p1_bakery_open'),
        text: 'The bakery cellar in Market Square is open, and there is a ladder under it that nobody has mentioned.',
      },
    ],
  },
  'calavero.note.grate': {
    text: 'Signora Vera has unlocked the floor grate in the Glass Conservatory. She says the root cellar goes down rather further than it should.',
  },
  // Act 2 leads.
  'calavero.note.archive': {
    text: "Aldo Ferretti's key opens the Records Annex, at the foot of Clockmaker's Lane.",
    states: [
      {
        when: flag('calavero.blueprint_aligned'),
        text: "The blueprint cabinet in the Records Annex, at the foot of Clockmaker's Lane, is open, and its two sheets agree.",
      },
      {
        when: flag('calavero.archive_cabinet_open'),
        text: "The blueprint cabinet in the Records Annex, in Clockmaker's Lane, is open. Dr. Vane's town plan and her linen tracing in it want lining up.",
      },
      {
        // Never mentions the envelope: that the two belong together is for the player to see.
        when: flag('calavero.cabinet_seen'),
        text: "The blueprint cabinet in the Records Annex, in Clockmaker's Lane, has three number dials. Somebody must have had the numbers in writing.",
      },
      {
        when: flag('calavero.archive_open'),
        text: "The Records Annex, at the foot of Clockmaker's Lane, is open. There is a steel cabinet in it that wants a look.",
      },
    ],
  },
  'calavero.note.awning': {
    text: 'Inspector Bellini, in Mosaic Sun-Dial Plaza, will not move the awning for anything short of an older bylaw.',
    states: [
      {
        when: { all: [{ item: 'calavero.sunlight_covenant' }, { not: { flag: 'calavero.awning_retracted' } }] },
        text: 'I have the Civic Sunlight Covenant, 1866. Inspector Bellini, in Mosaic Sun-Dial Plaza, asked for an older bylaw.',
      },
    ],
  },
  'calavero.note.records': {
    text: "The Records Annex holds the old bylaws. Someone in Clockmaker's Lane might know who kept the key.",
  },
  'calavero.note.tourist': {
    text: "The tourist's bench in Mosaic Sun-Dial Plaza is in the sweep of the awning crank. Somebody there must know of a better view.",
    states: [
      {
        when: flag('calavero.tourist_moved'),
        text: "The tourist has gone up to the Upper Terraces for the view. The bench in Mosaic Sun-Dial Plaza is clear of the awning crank.",
      },
      {
        when: { item: 'calavero.photo_map' },
        text: "I have the tile-polisher's map to the best sea view in town. It is meant for the tourist on the bench in Mosaic Sun-Dial Plaza.",
      },
    ],
  },
  'calavero.note.stools': {
    text: 'The tavern stools on Harbor Quay shake their way seaward. They want cork under the legs, the way a clockmaker keeps his clocks from creeping.',
    states: [
      {
        when: flag('calavero.clapper_given'),
        text: 'The tavern stools on Harbor Quay are on cork, and staying where they are put.',
      },
      {
        when: { item: 'calavero.cork_pads' },
        text: "I have the cork pads from Clockmaker's Lane, ready to go under the tavern stools on Harbor Quay.",
      },
      {
        when: flag('calavero.cork_pads_seen'),
        text: "The tavern stools on Harbor Quay shake their way seaward. There is a tray of cork vibration pads on the bench in Clockmaker's Lane.",
      },
    ],
  },
  'calavero.note.bell': {
    text: 'The bell on the Harbor Quay tide-pier needs its clapper. The ferryman is asleep against the capstan beside it, and nothing else wakes him.',
    states: [
      {
        when: flag('calavero.ferryman_awake'),
        text: 'The bell on the Harbor Quay tide-pier has its clapper, and the ferryman has gone off to the tavern with his eyes half shut.',
      },
      {
        when: flag('calavero.bell_clapper_fitted'),
        text: 'The clapper is back in the bell on the Harbor Quay tide-pier. Ring it, and the ferryman might wake and leave the capstan alone.',
      },
      {
        when: { item: 'calavero.bell_clapper' },
        text: "I have the clapper of the bell on the Harbor Quay tide-pier. It wants putting back where the tavern-keeper found it.",
      },
    ],
  },
  // Always open by the time all three lamps of U04 can be green, so it is what points at the lever.
  'calavero.note.blueprint': {
    text: 'SELENOSTAT, 1866: Calavero stands on a hollow sea-arch. Three light shafts, three tuned forks, three pressure pillars. Target: 40 / 40 / 40 bar.',
    states: [
      {
        when: all(
          { phase: 'normal' }, flag('selenostat.act2_aux_power_on'), flag('selenostat.act2_telemetry_on'), flag('selenostat.act2_ballast_ready'),
        ),
        text: 'All three lamps are green in U04 Counterweight Shaft. The big red lever should move now.',
      },
    ],
  },
  // Leads into Act 3, all from the first look at the changed town.
  // Closed when the mended prism goes in. The belfry lead then carries all three beams to the end.
  'calavero.note.plinth': {
    text: 'Beam A: the middle of Mosaic Sun-Dial Plaza has risen on a plinth, quartz lens and all. It wants looking over.',
    states: [
      {
        when: flag('calavero.beam_a_locked'),
        text: 'Beam A: the mended prism is in its cradle in Mosaic Sun-Dial Plaza, and the light goes straight down.',
      },
      {
        when: flag('calavero.prism_repaired'),
        text: 'Beam A: Aldo has mended the prism. It goes back in its brass cradle on the plinth in Mosaic Sun-Dial Plaza.',
      },
      {
        when: flag('calavero.cracked_prism_taken'),
        text: "Beam A: I have the prism from Mosaic Sun-Dial Plaza, in two halves. Aldo in Clockmaker's Lane mends small brass things.",
      },
    ],
  },
  'calavero.note.belfry': {
    text: 'Beams B and C: the belfry shutter in Bell-Tower Alley has cranked itself open, and the dome of the Glass Conservatory is full of moonlight.',
    states: [
      {
        when: flag('selenostat.act3_optical_locked'),
        text: 'All three beams meet in the Phase Comparator in U03 Optical Prism Vault.',
      },
      {
        when: all(...ALL_BEAMS, { control: 'selenostat.mirror_b', equals: 'right' }),
        text: 'All three beams reach U03 Optical Prism Vault. Gimbal Mirror C still needs aiming.',
      },
      {
        when: all(...ALL_BEAMS, { control: 'selenostat.mirror_c', equals: 'left' }),
        text: 'All three beams reach U03 Optical Prism Vault. Gimbal Mirror B still needs aiming.',
      },
      {
        when: all(...ALL_BEAMS),
        text: 'All three beams reach U03 Optical Prism Vault. Gimbal Mirrors B and C still need aiming.',
      },
      {
        when: all(BEAM_B, BEAM_C),
        text: 'Beams B and C reach U03 Optical Prism Vault. Beam A, from Mosaic Sun-Dial Plaza, is the one still missing.',
      },
      {
        when: all(BEAM_B, flag('calavero.sextant_lent')),
        text: "Beam B is locked. Beam C: the zenith mirror in the Glass Conservatory wants setting, and I have Signora Vera's sextant for it.",
      },
      {
        when: BEAM_B,
        text: 'Beam B is locked. Beam C: the dome of the Glass Conservatory is full of moonlight, and wants something to aim it.',
      },
      {
        when: BEAM_C,
        text: 'Beam C is locked. Beam B: the belfry shutter in Bell-Tower Alley has cranked itself open, and the stairs go all the way up.',
      },
      {
        when: flag('calavero.sextant_lent'),
        text: "Beams B and C: the belfry shutter in Bell-Tower Alley is open, and the zenith mirror in the Glass Conservatory wants Signora Vera's sextant.",
      },
      {
        when: flag('calavero.p5_conservatory_open'),
        text: 'Beams B and C: the belfry shutter in Bell-Tower Alley has cranked itself open, and Signora Vera in the Glass Conservatory knows where the Moon will be.',
      },
    ],
  },
  'calavero.note.chord': {
    // From the Reveal, before she has been near either of them.
    text: 'Something on the Upper Terraces is humming a new tune, and something in Market Square is humming along. Both want a closer listen.',
  },
  'calavero.note.seabed': {
    text: "The harbor floor is dry. Clockmaker's Stairs still reach Harbor Quay, and steps go on down to the Exposed Sea-Bed. There is a bronze arch in the seawall, east of the pier.",
  },
  // Act 3.
  'calavero.note.sextant': {
    text: "Signora Vera's lunar declination for tonight: six degrees shy of forty, south-west. Use her brass sextant on the zenith mirror in the Glass Conservatory.",
    states: [
      {
        // Worked out, or got wrong once: either way it is written down as a number.
        when: { any: [BEAM_C, flag('calavero.declination_missed')] },
        text: "Signora Vera's lunar declination for tonight: 34 DEG SW. Use her brass sextant on the zenith mirror in the Glass Conservatory.",
      },
    ],
  },
  'calavero.note.chord_sketch': {
    // Every clue, but never the answer until the forks have it. With only one place heard, one of the last two states stands in.
    text: 'The culvert on the Upper Terraces: LOW is III, HIGH is one notch above LOW. The cistern in Market Square: all three sum to VIII, no two alike. The bronze forks in U02 Acoustic Dampener Gallery would want to hear it.',
    states: [
      {
        when: flag('selenostat.act3_acoustic_locked'),
        text: 'The three bronze forks in U02 Acoustic Dampener Gallery stand at III, I and IV, and the town hums in tune.',
      },
      {
        when: all({ item: 'calavero.tuning_spanner' }, CHORD_WHOLE),
        text: 'I have the spanner for the three bronze forks in U02 Acoustic Dampener Gallery. LOW is III, and HIGH is one notch above LOW. All three sum to VIII, no two alike.',
      },
      {
        when: all(flag('calavero.culvert_heard'), { not: CHORD_WHOLE }),
        text: 'The culvert on the Upper Terraces: LOW is III, and HIGH is one notch above LOW. There is a gap in the middle. Something else in town must be humming the rest.',
      },
      {
        when: all(flag('calavero.cistern_heard'), { not: CHORD_WHOLE }),
        text: 'The valve plate by the cistern in Market Square: three voices sum to VIII, no two alike. I have only heard the middle one. The others are still humming, somewhere else in town.',
      },
    ],
  },
  'calavero.note.spanner': {
    text: 'The bronze forks in U02 Acoustic Dampener Gallery have come loose on their rails, but the nuts take a municipal tuning spanner.',
    states: [
      {
        when: flag('calavero.spanner_taken'),
        text: 'I have the municipal tuning spanner that the bronze forks in U02 Acoustic Dampener Gallery take.',
      },
      {
        when: flag('calavero.bellini_outsmarted'),
        text: 'The forks in U02 Acoustic Dampener Gallery take a municipal spanner. Inspector Bellini has set one down behind him, east of Market Square.',
      },
      {
        when: flag('calavero.bellini_blamed_her'),
        text: 'The forks in U02 Acoustic Dampener Gallery take a municipal spanner. Inspector Bellini, east of Market Square, has confiscated a bronze one.',
      },
    ],
  },
  'calavero.note.epilogue': {
    text: 'Calavero is holding steady under the moon. Walk home to No. 4 Terrace, at the top of the Upper Terraces, and check the garden cold-box.',
  },
};

const twoOf = (items) => ({
  any: items.flatMap((a, i) => items.slice(i + 1).map((b) => ({ all: [{ item: a }, { item: b }] }))),
});

/**
 * What Cheryl might hold up to somebody who has already said what the matter is. `others` are wrong
 * guesses out of her satchel, `{ item, text, by, say }` or `{ item, text, run }`: the first two that
 * she carries are offered beside the right one, which stands after `place` of them in the list.
 * Never offer in the conversation that explains the problem. Using the item always works at once.
 */
export function offerItem(item, text, script, { others = [], place = 1, cancel = '(Not now)' } = {}) {
  const guesses = others.map((other, i) => ({
    text: other.text,
    when: i < 2 && !other.unless ? { item: other.item } : { all: [
      { item: other.item },
      ...(i < 2 ? [] : [{ not: twoOf(others.slice(0, i).map((earlier) => earlier.item)) }]),
      ...(other.unless ? [{ not: other.unless }] : []),
    ] },
    then: other.run ? [{ run: other.run }] : [{ ...(other.by && { by: other.by }), say: other.say }, { end: true }],
  }));
  return { if: { item }, then: [{ choice: [
    ...guesses.slice(0, place),
    { text, then: [{ run: script }] },
    ...guesses.slice(place),
    { text: cancel, cancel: true, then: [{ end: true }] },
  ] }] };
}

export const scripts = {
  // Follow the terraces into the cistern court, then continue over the bridge to the pier.
  'calavero.arrival': [
    { set: 'calavero.arrival_seen' },
    { take: 'terrace.watering_can' },
    { wait: 20 },
    { camera: [864, 304], ticks: 54 },
    { camera: [752, 536], ticks: 58 },
    { camera: [944, 1000], ticks: 88 },
    { wait: 60 },
    { camera: null, ticks: 90 },
    { note: 'calavero.note.pipe' },
    { say: "Margo's bottle and my glass are somewhere down that 1866 pipe, and I want both back. Somebody in Market Square or the harbor knew what she was up to." },
  ],

  // The first sight of the town after PZL-204, from whichever passage Cheryl comes up. The
  // camera takes the two shut routes first, then goes over the seawall and down.
  'calavero.changed_reveal': [
    { set: 'calavero.changed_reveal_seen' },
    { wait: 24 },
    { sfx: 'wrongness_thrum' },
    { wrongness: 0.3, ticks: 20 },
    { wrongness: 0, ticks: 24 },
    { camera: [712, 500], ticks: 60 },
    { say: 'The whole town has gone the color of an old penny. There is cold steam coming up through the paving.' },
    { camera: [944, 690], ticks: 60 },
    { say: 'The footbridge is barricaded, with a hand-painted sign. That was quick. That was suspiciously quick.' },
    { camera: [1256, 650], ticks: 60 },
    { say: 'The middle of the sun-dial has gone up three feet, and it has taken the top off the harbor stairs.' },
    { camera: [1200, 860], ticks: 50 },
    { sfx: 'harbor_drain' },
    // The renderer times the drain by these steps: the bay runs out, then P6 has a moment to itself.
    { camera: [1130, 1020], ticks: 60 },
    { wait: 100 },
    { camera: [800, 1030], ticks: 110 },
    { wait: 50 },
    { say: 'Well. That was supposed to make the floor stop shaking, not unplug the Mediterranean.' },
    { say: 'When the next King Tide brings it all back, it lands on a hollow arch -- unless I reset three locks first.' },
    { run: 'calavero.leads.sweep' },
    { note: 'calavero.note.chord' },
    { note: 'calavero.note.belfry' },
    { note: 'calavero.note.plinth' },
    { note: 'calavero.note.seabed' },
    { camera: null, ticks: 80 },
    { say: "Bridge shut, plaza steps gone. That leaves Clockmaker's Stairs down to the water. To where the water was." },
  ],

  // Run last by whatever sets one of the four flags. It never uses `end`, which would also
  // stop the script that called it.
  'calavero.act1.check': [
    { run: 'calavero.leads.sweep' },
    { if: { all: [
      { flag: 'calavero.scale_settled' },
      { flag: 'calavero.p5_conservatory_open' },
      { flag: 'calavero.p2_tower_chute_open' },
      { flag: 'calavero.first_descent_seen' },
      { not: { flag: 'calavero.act1_complete' } },
    ] }, then: [
      { set: 'calavero.act1_complete' },
      { note: 'selenostat.note.deeper' },
      { sfx: 'puzzle_solve' },
      { wait: 20 },
      { say: 'Three ways under one small town, and nobody up there has noticed any of them.' },
      { say: 'That stopped being a plumbing problem some time ago.' },
    ] },
  ],

  // Leads to a way down that was settled from the other side, or by the Change. Never uses `end`.
  'calavero.leads.sweep': [
    { if: all(flag('calavero.cellar_key_given'), flag('calavero.p1_bakery_open')), then: [{ noteDone: 'calavero.note.cellar' }] },
    { if: all(flag('calavero.p5_conservatory_open'), { phase: 'changed' }), then: [{ noteDone: 'calavero.note.grate' }] },
  ],

  // Whoever first says that only an older bylaw will move the awning.
  'calavero.awning.lead': [
    { set: 'calavero.bylaw_wanted' },
    { note: 'calavero.note.awning' },
    { run: 'calavero.records.check' },
  ],
  // Run by both halves of the deduction, and like the check above it never uses `end`.
  'calavero.records.check': [
    { if: { all: [
      { any: [{ flag: 'calavero.bylaw_wanted' }, { flag: 'calavero.bellini_named' }] },
      { flag: 'calavero.archive_tried' },
      { not: { flag: 'calavero.aldo_named' } }, // he hands over the key with his name
    ] }, then: [
      { set: 'calavero.records_lead' },
      { note: 'calavero.note.records' },
    ] },
  ],

  // --- Hooks into the underground, which names these from its side (docs/ACT-3.md section 9) ---
  // Run after each surface beam locks.
  'calavero.act3.check_optical': [{ run: 'selenostat.act3.check_optical' }],
  // Run when Cheryl picks up the sluice pin.
  'calavero.act3.note_sluice': [{ note: 'selenostat.note.sluice' }],

  // Around the forks of U02 and the gear of U05: what Cheryl learns there, then the script of the room.
  ...Object.fromEntries(['low', 'mid', 'high'].map((slug) => [`calavero.baffle_${slug}.use`, [
    { if: { all: [
      { phase: 'changed' }, { not: { flag: 'calavero.spanner_taken' } }, { not: { flag: 'selenostat.act3_acoustic_locked' } },
    ] }, then: [{ set: 'calavero.spanner_wanted' }, { note: 'calavero.note.spanner' }] },
    { run: `selenostat.u02.baffle_${slug}.use` },
  ]])),
  'calavero.intake_gear.turn': [
    { set: 'calavero.intake_gear_seen' },
    { run: 'selenostat.u05.intake_gear.turn' },
  ],
  'calavero.intake_gear.gear_tooth': [
    { set: 'calavero.intake_gear_seen' },
    { say: "Wrong wheel. Somewhere there is a gap exactly this shape, and I'll be thinking about it all week." },
    { end: true, success: false },
  ],
  'calavero.siphon_log.read': [
    { set: 'calavero.pin_mentioned' },
    { run: 'selenostat.u05.siphon_log.read' },
  ],

  // The post-Change chord (PZL-302), as clues that only settle it together: LOW and the step up to
  // HIGH at the culvert, the sum at the cistern, in either order. Nobody says the answer before the
  // forks do. Neither ever ends the script that called it.
  'calavero.chord.culvert': [
    { set: 'calavero.culvert_heard' },
    { if: flag('calavero.cistern_heard'), then: [{ set: 'calavero.chord_observed' }] },
    { if: CHORD_WHOLE, then: [{ sfx: 'chord_triad' }], else: [{ sfx: 'chord_culvert' }] },
    { noteDone: 'calavero.note.chord' },
    { note: 'calavero.note.chord_sketch' },
    { say: 'The LOW voice sits on notch III and will not budge. The HIGH one rings exactly one notch above it.' },
    { if: CHORD_WHOLE, then: [
      { say: "And the gap between them is just the size of the cistern's hum. With the sum on that valve plate, I can work out the rest." },
    ], else: [
      { say: 'Between them there is a gap, one voice wide. Somebody else in town must have the middle.' },
    ] },
  ],
  'calavero.chord.cistern': [
    { set: 'calavero.cistern_heard' },
    { if: flag('calavero.culvert_heard'), then: [{ set: 'calavero.chord_observed' }] },
    { if: CHORD_WHOLE, then: [{ sfx: 'chord_triad' }], else: [{ sfx: 'chord_cistern' }] },
    { noteDone: 'calavero.note.chord' },
    { note: 'calavero.note.chord_sketch' },
    { say: 'A soft, solitary hum, neither bass nor treble. And beside the basin, a drowned Meridian valve plate: "THREE VOICES SUM TO VIII. NO TWO ALIKE."' },
    { if: CHORD_WHOLE, then: [
      { say: 'Two of those voices are up at the culvert. The third is just arithmetic.' },
    ], else: [
      { say: 'It sounds like the filling of a sandwich. The bread must be humming somewhere else in town.' },
    ] },
  ],

  // Shared by the door in rooms/city.js and the entity in quarters/market.js.
  'calavero.cellar_door.look': [
    afterSaved({ say: 'Bolted quiet for the night. Whatever hums down there has earned its sleep.' }),
    { if: { item: 'calavero.bakery_cellar_key' }, then: [
      { say: "Locked, floury, and humming. I also happen to be holding Tommaso's key." },
      { choice: [
        { text: '(Unlock the cellar)', then: [{ run: 'calavero.cellar_door.unlock' }] },
        { text: '(Not yet)', cancel: true, then: [] },
      ] },
    ], else: [
      { say: 'Locked, floury, and humming in a key no oven uses. There is a draft under it that smells of ozone.' },
    ] },
  ],
};
