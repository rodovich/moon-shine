// The people and animals who only pass through. They have no part in any puzzle, so each has a
// name that says so and one line, and then gets on with it: a click on one is always answered.
//
// The strollers stay indoors after the Great City Change (see walker() in shared.js). Their
// later lines are here for when the streets reopen. Only the animals are out on the saved night.

const VOICES = {
  local: { wave: 'sine', pitch: 440, speed: 1.2 },
  couple: { wave: 'triangle', pitch: 262, speed: 1.05 },
  priest: { wave: 'triangle', pitch: 185, speed: 1.15 },
  child: { wave: 'sine', pitch: 622, speed: 1.4 },
  girl: { wave: 'sine', pitch: 554, speed: 1.3 },
  porter: { wave: 'triangle', pitch: 165, speed: 1.1 },
};

const KINDS = {
  basket: { name: 'Busy Local', voice: VOICES.local, offer: 'No thank you, signora, hands full!' },
  couple: { name: 'Strolling Couple', voice: VOICES.couple, offer: 'How kind! But then we would have to carry it.' },
  priest: { name: 'Hurrying Priest', voice: VOICES.priest, offer: 'Bless you, no. The collection box is that way.' },
  hoop: { name: 'Hoop Kid', voice: VOICES.child, offer: 'Does it roll? No? No thanks!' },
  errand: { name: 'Errand Girl', voice: VOICES.girl, offer: 'It is not on my list, and Mama checks the list.' },
  porter: { name: 'Harbor Porter', voice: VOICES.porter, offer: 'Not one thing more, signora. I am at my limit and so is my back.' },
  // Animals do not talk; Cheryl speaks for them.
  cat: { name: 'Busy Cat', verb: 'Pet', offer: 'Sniffed, considered, declined. The cat has a full afternoon.' },
  pigeons: { name: 'Busy Pigeons', verb: 'Greet', offer: 'Not a crumb. They have lost interest in me entirely.' },
};

// slug: [kind, before the Change, after it, on the saved night if they are out]
const PASSERSBY = {
  stroller_basket: ['basket', "Morning, signora! Can't stop - the fishmonger won't hold sardines past three.",
    "Can't stop, signora! No sea means no sardines, and I want the last ones."],
  terrace_basket: ['basket', 'Lovely day! Must run, my sauce is on and nobody is watching it.',
    'Must run! The sauce has set solid and I want a witness.'],
  quay_basket: ['basket', 'Good day, signora! The bread is still warm and I mean to get it home that way.',
    'Good day, signora! If it is one. I am going home to sit under the table.'],
  stroller_couple: ['couple', 'Lovely afternoon! Excuse us, we are late for the ferries.',
    'Lovely fog! Excuse us, we are early for the ferries. Very early, it seems.'],
  promenade_couple: ['couple', 'Forgive us, signora, we promised to walk the whole rail before supper.',
    'Forgive us, signora, we came to look at the sea. We are still looking for it.'],
  stroller_priest: ['priest', 'Pardon me, signora - late for vespers!',
    'Pardon me, signora - everybody wants vespers today!'],
  cafe_priest: ['priest', 'Pardon me, signora. Four minutes for one coffee, and then a christening.',
    'Pardon me, signora. I have been asked to bless a pedestal.'],
  stroller_hoop: ['hoop', 'Watch the hoop! Watch the hoop!',
    'Watch the hoop! It only rolls downhill now!'],
  market_child: ['hoop', "Can't talk! If it falls over I have to start again from ONE!",
    "Can't talk! It keeps rolling to the plaza ALL BY ITSELF!"],
  stroller_errand: ['errand', 'Sorry, hands full! Mama wants these lemons before the shade moves.',
    'Sorry, hands full! Mama wants every bucket we own, and she will not say why.'],
  quay_maid: ['errand', 'Sorry, signora! Two more doors to go, and both of them like to chat.',
    'Sorry, signora! Mama says I may look at the mud, but not touch it.'],
  stroller_porter: ['porter', 'Coming through, signora - crates wait for no tide!',
    'Coming through, signora - no tide, and still the crates!'],
  bell_porter: ['porter', 'Mind your back, signora! This was light when I left the harbor.',
    'Mind your back, signora! Everyone wants their furniture moved uphill.'],
  clock_porter: ['porter', 'No time, signora! In this lane I am always four minutes behind.',
    'No time, signora! For once every clock agrees, and I am late by all of them.'],
  cat_ginger: ['cat', 'Too busy supervising a patch of sunlight to take questions.',
    'Too busy looking for the patch of sunlight to take questions.',
    'It has found a patch of moonlight and is supervising that. The standards are the same.'],
  cat_white: ['cat', 'It lets me have one stroke, checks its schedule and moves on.',
    'Every hair is pointing at the bell tower. It would rather not discuss it.',
    'White all over in the moonlight, and very well aware of it.'],
  cat_grey: ['cat', 'It is on its way to see somebody about a fish.',
    'It has seen a whole harbor of fish go out like a light. It needs a moment.',
    'The fish are back. It is walking up and down the quay, counting them in.'],
  archive_cat: ['cat', 'Municipal cat. It will see me when my number is called.',
    'The municipal cat is closed until further notice. By order, presumably.',
    'The municipal cat is working nights. My number has still not been called.'],
  glasshouse_pigeons: ['pigeons', 'Two pigeons with an appointment. They walk round me, politely, on both sides.',
    'Two pigeons, walking everywhere. I think they have stopped trusting the air.',
    'Two pigeons, out well past their bedtime. They nod as I go by. I nod back.'],
};

const idOf = (slug) => `calavero.passerby.${slug}`;
const speaks = (kind) => Boolean(KINDS[kind].voice);

/** What makes an ambient walker answer: spread this into the entity. */
export function passerby(slug) {
  const { name, verb = 'Greet' } = KINDS[PASSERSBY[slug][0]];
  const isOutAtNight = PASSERSBY[slug].length > 3;
  return {
    name, verb, solid: true, interact: `${idOf(slug)}.greet`, useAny: `${idOf(slug)}.offer`,
    ...(isOutAtNight ? { spriteStates: [{ when: { phase: 'saved' }, interact: `${idOf(slug)}.night` }] } : {}),
  };
}

const byKind = (build) => Object.fromEntries(Object.entries(PASSERSBY).flatMap(([slug, entry]) => build(slug, ...entry)));

// Speakers only, with no room and no portrait: another sign that these are not callers.
export const npcs = byKind((slug, kind) => (
  speaks(kind) ? [[idOf(slug), { name: KINDS[kind].name, voice: KINDS[kind].voice }]] : []
));

export const scripts = byKind((slug, kind, before, after, night) => {
  const line = (say) => (speaks(kind) ? { by: idOf(slug), say } : { say });
  return [
    [`${idOf(slug)}.greet`, [{ if: { phase: 'changed' }, then: [line(after)], else: [line(before)] }]],
    ...(night ? [[`${idOf(slug)}.night`, [line(night)]]] : []),
    // Whatever was offered stays in Cheryl's hand.
    [`${idOf(slug)}.offer`, [line(KINDS[kind].offer)]],
  ];
});

export const items = {};
export const notes = {};
