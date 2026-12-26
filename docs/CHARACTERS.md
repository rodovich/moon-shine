# MOONSHINE — Protagonist & NPC Character Bible

> This document locks down the voice, visual identity, emotional arcs, and dialog pacing for **Cheryl** (our silent-in-conversation protagonist), **5 Named Supporting Characters**, **2 Historical / Epistolary Figures**, and **12 Unnamed Quirky Locals** across Pre-Change, Post-Change, and Post-Ending states.

---

Cheryl is the sole playable character. Nina and Vera recognize individual mechanisms and Bellini recognizes a maintenance exemption. Their local knowledge stops short of the hidden history, the collapse risk, and Cheryl's role in preventing it. Convert player-facing excerpts to the [bitmap font's printable ASCII](ARCHITECTURE.md#text-and-ui) as they are authored.

## 1. Protagonist: CHERYL (Age 58)

### 1.1 Overview & Subtle Backstory
Cheryl is fifty-eight, practical, observant, quietly stubborn, and possessed of the calm, lethal competence of someone who has spent decades watching other people ignore obvious structural problems. She has arrived in **Calavero** for a quiet week to settle the tiny cliffside cottage (**No. 4 Terrace**) inherited from her eccentric late great-aunt **Margo**—and, for the first time in twelve years, to sit down on a warm afternoon with a decent drink and nobody asking her to chair a subcommittee.

**Backstory Rule (Show in Glimpses, Never Info-Dump):**
We never hand the player a biography screen. Instead, Cheryl's past leaks out through dry throwaway remarks in object inspections—leaving generous room for player imagination:
- She clearly worked somewhere involving blueprints, codes, or public bureaucracy (*"Thirty years of municipal zoning disputes have prepared me for worse signage than this."*).
- A long-ended chapter of personal life is hinted without melodrama (*"An ex-husband who bought a sailboat without measuring the driveway taught me to check clearances first."*).
- She has realistic 58-year-old knees and zero tolerance for unnecessary stairs, yet climbs every ladder in the Selenostat without complaint once something actually needs fixing.
- She genuinely loved Great-Aunt Margo, the only relative who sent Christmas cards containing brass washers and cryptic postscripts.

### 1.2 Visual & Animation Direction (`16×24` SNES Sprite)
- **Silhouette:** Practical teal-slate coastal windbreaker (`#286F82`) over a cream knit cardigan (`#F4E4C1`), rolled-cuff charcoal trousers, sensible mustard-ochre walking shoes (`#E6A84C`), worn canvas crossbody satchel, and silver-streaked chestnut hair pinned up with a wooden hairpin. *(Subtle detail: once she descends underground in Act 1+, a single stray lock falls loose near her forehead.)*
- **Silent Expressiveness (Zero Spoken Dialog Lines):** Because Cheryl never speaks in NPC conversations, her sprite carries the comedy via crisp 2–3 frame micro-animations:
  - *Single raised eyebrow* (portrait frame) when an NPC says something absurd.
  - *Hands-on-hips lean* when inspecting bizarre machinery.
  - *Polite, unblinking deadpan nod* that convinces eccentric locals she completely agrees with them.
  - *Briskly holding up an item* at arm's length while letting an NPC talk themselves into handing over what she needs.

### 1.3 Voice Guide (Object Descriptions, Notebook & Internal Monologues)
- **DO:** Dry, grounded, observant, warm beneath the sardonic edge; crisp rhythm; concrete sensory nouns; mild self-deprecation; respect for good craftsmanship.
- **DON'T:** Snarky millennial quips, fourth-wall meta jokes, melodramatic speeches, cruel mockery of the locals (Cheryl finds Calavero exasperating *and* secretly endearing).

---

### 1.4 Sample Object Descriptions (15 Locked Voice Samples)

1. **Aunt Margo's Welcome Note (`R00`):**
   > *"Handwriting like an electrocardiogram, paper scented faintly of rosemary and turpentine. Yep. Definitely Margo."*
2. **Rust-Spotted Pruning Shears (`R00`):**
   > *"Still sharp enough to intimidate a fig tree or an overly ambitious municipal clerk."*
3. **Garden Cold-Box — After the Floor Drops (`R00`):**
   > *"There used to be a bottle of spiced quince cordial in here. Now there is an iron trapdoor and a slight breeze smelling of 1885. I am having a wonderful vacation."*
4. **Rippling Market Puddle (`R02`):**
   > *"Perfect concentric rings every fourteen seconds, dead calm wind. Either there's a metronomic goldfish in the storm drain or the town is sitting on a giant subwoofer."*
5. **Whispering Cistern Fountain (`R02`):**
   > *"A bronze dolphin spitting lukewarm water and faint ozone. The locals toss coins in for luck; judging by the air pressure, it's mostly returning pennies to orbit."*
6. **Mosaic Sun-Dial Plaza (`R03`):**
   > *"Cobalt glaze, gold leaf, and—wait. Those center wedges aren't marble, they're optical-grade ground quartz. Somebody put a telescope lens in the sidewalk and charged the town for a patio."*
7. **Magnetic Barber's Shaking Scissors (`R05`):**
   > *"Every pair of shears on the counter is pointing east with religious conviction. Good thing I wasn't planning on a trim."*
8. **Aldo's Wall of Clocks (`R05`):**
   > *"Forty-two meticulously maintained timepieces, all agreeing it is 3:14 when my wristwatch reads 3:18:12. Either every mainspring in the room went on strike together, or gravity is having a mood."*
9. **Iron Tide-Pier Capstan (`R07`):**
   > *"Painted charming harbor-blue over three inches of marine-grade cast bronze. Nobody builds a mooring cleat with a vernier clutch unless they're parking a submarine—or a peninsula."*
10. **Pneumatic Dispatch Manifold — Hatch #0 (`U01`):**
    > *"There it is. Aunt Margo's 1974 Moonshine, sitting upright behind half an inch of pressurized plate glass like the crown jewels. At least the condensation suggests it's chilling nicely."*
11. **Colossal Bronze Tuning Baffles (`U02`):**
    > *"Twelve-foot tuning forks, collars bolted solid to the rails for now. Somebody treated an entire town like an out-of-tune cello."*
12. **Optical Prism Vault Light-Wells (`U03`):**
    > *"Three shafts bored straight up through solid limestone, catching the sky from the plaza, the beacon, and the greenhouse. Clever. Utterly deranged, and genuinely impressive."*
13. **Elevated Mosaic Plinth (`R03`, Post-Change):**
    > *"The town square just grew a three-foot pedestal and split the harbor stairs in half. Somewhere, a zoning board is fainting in unison."*
14. **Tilted Fishing Boat on the Exposed Sea-Bed (`R08`, Post-Change):**
    > *"The 'Bella Fortuna,' resting gracefully at forty-five degrees in wet kelp. On the bright side, nobody has to pay mooring fees in the mud."*
15. **Fig-Tree Roots Piercing the Cavern Ceiling (`U06`):**
    > *"Eighty feet overhead, little pale fig roots dangling right through the limestone arch. Everybody up there is arguing about olive prices on top of an eggshell."*

---

### 1.5 Sample Field Notebook Entries (6 Locked Voice Samples)

1. **Act 0 Entry — *The Cold-Box Incident*:**
   > *"Goal was simple: one glass of Margo's '74 quince cordial. Instead, the patio swallowed the bottle down a brass chute and blew the lock off the garden gate. Something big, mechanical, and extremely expensive is humming beneath Calavero."*
2. **Act 1 Entry — *The Bakery & The Brass Weight*:**
   > *"Tommaso's baker-scale weight is stamped 'MERIDIAN 1866 — 1 KG' and pulls toward Mosaic Plaza like a compass needle. His cellar smells like ozone and sourdough. I'm fairly certain yeast does not generate electromagnetic fields."*
3. **Act 2 Entry — *The 1866 Blueprints*:**
   > *"Found Dr. Helena Vane's schematics in the Archive. Calavero is built on a hollow sea-arch. The 'Selenostat' below uses tidal counterweights and three disguised moonlight shafts (Plaza, Beacon, Conservatory) to stop the waves from shaking the cliff apart. Currently, it is doing the opposite."*
4. **Act 2 Post-Change Entry — *Dry-Dock Mode*:**
   > *"Pulled the emergency ballast lever. Drained twelve feet of harbor and lifted the town square. Not my finest afternoon. Good news: the diagnostic slip says I have one calibration window before tonight's King Tide to lock Optical, Acoustic, and Hydraulic systems properly."*
5. **Act 3 Entry — *Surface Chord Sketch*:**
   > *"Post-Change hum coming out of the Upper Terraces culvert & Market Cistern: LOW (III) — MID (I) — HIGH (IV). Match the three bronze baffles in U02 to cancel the vibration. Need Bellini's confiscated spanner first."*
6. **Act 3 Entry — *Arch Equilibrium Schematic*:**
   > *"U06 Pressure Pillars currently read 70 / 10 / 40 bar. Target is 40 / 40 / 40 bar. Cross-bleed valves shift -20/+10/+10. Two pulls on West (L), one on East (R)—my knees thank Dr. Vane for clean arithmetic."*

---

### 1.6 Sample Sparse Key-Moment Internal Monologues (8 Locked Voice Samples)

Internal monologues appear **sparingly**—only at major emotional or comedic turning points, presented in a clean unbordered caption strip over the scene so they feel cinematic and earned:

1. **Opening Moment (`R00`, Arriving on the Terrace):**
   > *"No meetings. No memos. Just sea air, warm stone, and whatever questionable vintage Aunt Margo hid in the yard."*
2. **Act 0 Climax (`R00`, Staring at the Slammed Iron Shutter):**
   > *"Fifty years she kept those two for me, and the floor just walked off with both. All right, Margo -- let's see what you were sitting on."*
3. **First Descent (`U01`, Stepping Out into the Pneumatic Relay Hall):**
   > *"Of course. Every charming coastal village comes with a secret Victorian battleship buried under the bakery."*
4. **Spotting Her Bottle Behind the Glass Manifold (`U01`):**
   > *"Wait right there. I am not letting a hundred-year-old plumbing system drink my cordial."*
5. **The Great City Change (`R07`/`R02`, Returning to the Misty, Drained Harbor):**
   > *"Well. That was supposed to make the floor stop shaking, not unplug the Mediterranean."*
6. **Entering the Limestone Arch Vault (`U06`, Seeing the Fig Roots Overhead):**
   > *"A hundred and sixty years holding up an entire town, and nobody down here to oil a single hinge. All right, Dr. Vane. Let's finish your shift."*
7. **The Selenostat Core (`U07`, Before Pulling the Master Phase-Lock Lever):**
   > *"Three beams, three baffles, forty bar, and one very tired tourist. Hold together, Calavero."*
8. **Epilogue (`R00`, Reading Aunt Margo's P.S. Note & Raising Her Glass):**
   > *"To quiet competence. And to whoever built a wine cooler that also saves peninsulas."*

---

## 2. Named Significant Supporting Characters (5 Living NPCs — Never Playable)

### 2.1 TOMMASO — *The Sourdough Baker*
- **Naming:** Named **immediately** (bright painted sign above his shop + cheerful self-introduction).
- **Location:** `R02` Market Square (Bakery stoop & doorway to `P1`).
- **Role:** Warm, flustered, gossipy-yet-kind ally & unwitting custodian of the former 1866 Meridian Surface Office.
- **Visual Sprite:** Flour-dusted apron over rolled linen sleeves, exuberant handlebar mustache, constantly wiping his hands on a dishcloth.
- **Personality & Blind Spot:** Third-generation baker obsessed with recreating "the legendary 1954 loaf." Notices his dough rises twice as fast on the north shelf (directly over the subterranean pneumatic heat vent) and reverently attributes it to *"the blessed draft of Grandfather's oven."*
- **Arc & State Reactions:**
  - **Pre-Change:** Guarding his cellar fiercely until his missing 1 kg scale weight is sorted (`PZL-101`). Once Cheryl helps, he hands over `bakery_cellar_key` and laughs off the bizarre metallic noises below as *"probably a well-organized badger."*
  - **Post-Change:** Standing wide-eyed beside gigantic, basketball-sized balloon loaves of sourdough that over-proofed in the subterranean mist. Blames *"the dramatic barometric romance of the sea."*
  - **Post-Ending:** Presents Cheryl with a warm crust (which she politely nods at) and insists her *"wonderfully calm, quiet aura"* healed his sourdough starter. Never knows a colossal brass facility sits under his flour sacks.

### 2.2 INSPECTOR CORRADO BELLINI — *The Municipal Code Inspector*
- **Naming:** Introduced as **"The Municipal Inspector"**; reveals his full name and title with theatrical puffery (*"Inspector Corrado Bellini, Senior Office of Heritage & Civic Order!"*) the first time Cheryl challenges a municipal rope or bylaw (`R03`).
- **Location:** `R03` Mosaic Plaza (Pre-Change) → `R02` Market Square East Footbridge barricade (Post-Change) → `R02` Center (Post-Ending).
- **Role:** **Adversarial—with deeply understandable human motives!**
- **Visual Sprite:** Crisp tan double-breasted suit, combed pompadour, oversized brass clipboard clutched like a shield, brisk clip-clopping stride.
- **Personality & Blind Spot:** Hyper-diligent, underpaid, chronically stressed civil servant who genuinely loves Calavero. His terrifying secret: the regional ministry threatens to cut Calavero's *"Historic Coastal Pearl"* tourism grant if *any* public infrastructure fails inspection. Therefore, Bellini treats every crack, hum, and crooked tile as an existential PR emergency to be covered up with awnings, velvet ropes, and aggressive citations.
- **Arc & State Reactions:**
  - **Pre-Change:** Blocks Cheryl from retracting the Mosaic Plaza awning under the *"Civic Comfort Ordinance"*—until Cheryl floors him with the **1866 Civic Sunlight Covenant (`PZL-201`)**, proving she knows his own municipal code better than he does!
  - **Post-Change:** Convinced Cheryl's meddling broke the town's plumbing! Barricades the East Footbridge (`R02`↔`R07`), furiously writes *"Unauthorized Fog"* tickets, and confiscates the `tuning_spanner`. Yet when Cheryl presents the **1866 Safety Exemption Stamp (`PZL-302`)**, he quietly recognizes she's the only person in town actually doing something useful—stiffly citing Clause 12-G while conspicuously *"dropping"* the spanner at her feet and turning his back to stare intensely at a lamppost.
  - **Post-Ending:** Gives a triumphant interview to himself (and the Sunburnt Tourist) praising *"my scheduled municipal tidal-flushing protocol"*—then catches Cheryl's eye across the square and gives her one tiny, crisp, respectful tip of his clipboard.

### 2.3 SIGNORA VERA — *The Conservatory Botanist*
- **Naming:** Introduced as **"The Botanist"**; warmly shares her name **Signora Vera** once Cheryl frees her jammed skylight crank (`PZL-102`).
- **Location:** `R06` The Glass Conservatory.
- **Role:** Eccentric, sharp-eyed intellectual ally—the closest any resident gets to noticing the hidden geometry under Calavero.
- **Visual Sprite:** Seventy-something with silver hair piled in a loose bun, linen gardening smock covered in pockets, brass loupe hanging around her neck, smudge of potting soil on one cheek.
- **Personality & Blind Spot:** Retired marine-botanist who is razor-sharp about optics, lunar tides, and plant biology, yet completely scatterbrained about calendars and human small talk. Fully aware her heirloom lemon trees bloom strictly by lunar phase due to *"those marvelous vertical light-columns under the tiles,"* she simply assumes the 19th-century builders were passionate citrus enthusiasts!
- **Arc & State Reactions:**
  - **Pre-Change:** Frustrated by wild rosemary choking her skylight gear-box (`PZL-102`). Once freed, happily unlocks `P5` for Cheryl (*"Do bring a sweater, dear, the root cellar goes down rather further than the blueprint claims"*).
  - **Post-Change:** Utterly **delighted** by the eerie copper dusk and subterranean mist (*"Fabulous humidity! My ferns haven't looked this theatrical since 1981!"*). Immediately lends Cheryl her `botanical_sextant` and exact **`34° SW`** lunar declination reading (`PZL-301`).
  - **Post-Ending:** Thrilled that the silver moonlight is *"extraordinarily crisp tonight"* and solemnly announces she is naming her newest hardy rosemary cultivar *Rosmarinus Cherylia*.

### 2.4 ALDO FERRETTI — *The Old Clockmaker*
- **Naming:** Introduced as **"The Old Clockmaker"**; shares his full name **Aldo Ferretti** in a quiet, moved moment when Cheryl shows him an 1866 Meridian brass stamp (`PZL-201`).
- **Location:** `R05` Old Clockmaker's Lane (Horology Workshop).
- **Role:** Nostalgic, technically gifted craftsman & living emotional bridge to the forgotten 1866 Meridian crew.
- **Visual Sprite:** Round spectacles perched on his nose, leather jeweler's apron, magnifying visor flipped up onto his forehead, gentle stooped posture.
- **Personality & Blind Spot:** Soft-spoken, meticulous master horologist whose 42 shop clocks have all spontaneously drifted **4 minutes and 12 seconds slow** in unison. Refuses to doubt his gears—quietly insists *"the tide itself is running behind schedule."* His great-grandfather was actually a junior machinist on Dr. Helena Vane's crew, though Aldo only remembers family tales of *"an eccentric uncle who worked on a secret harbor bridge and banned magnets from the dinner table."*
- **Arc & State Reactions:**
  - **Pre-Change:** Generously lends Cheryl his `oil_can` (`PZL-102`) and `cork_pads` (`PZL-203`). Recognizing the `MERIDIAN 1866` mark (`PZL-201`) unlocks his memory and earns Cheryl the `archive_key` to the Municipal Annex.
  - **Post-Change:** Quietly awestruck rather than panicked—his pendulums are all swinging in wild, ghostly unison. When Cheryl brings him the `cracked_prism` from Mosaic Plaza (`PZL-301`), he proudly repairs it on his grandfather's brass lathe (*"Never thought these old calipers would earn their keep again"*).
  - **Post-Ending:** All 42 clocks in his workshop snap back into exact time at once! Wipes his spectacles, smiling softly, convinced his great-grandfather's craftsmanship finally "settled into the stone."

### 2.5 NINA — *The Bell-Tower Tinkerer*
- **Naming:** Introduced as **"The Bell-Tower Girl"**; proudly announces her name **Nina** once Cheryl brings her the copper induction coil (`PZL-103`).
- **Location:** `R04` Bell-Tower Alley (steps & balcony).
- **Role:** Spirited, perceptive 11-year-old amateur radio tinkerer & Cheryl's enthusiastic field spotter!
- **Visual Sprite:** Oversized striped fisherman's sweater with sleeves pushed up, scuffed knees, crooked wool cap, clutching a homemade tin-can-and-wire "listening wand."
- **Personality & Blind Spot:** Fiercely curious, territorial over her "research station," and the ONLY resident who actually *listens* to the underground Selenostat. Her ironclad hypothesis: **a giant bronze clockwork whale is sleeping beneath Calavero** and has indigestion!
- **Arc & State Reactions:**
  - **Pre-Change:** Blocks the tower vestibule until Cheryl upgrades her detector with the Barber's `copper_coil` (`PZL-103`). Hearing the crisp subterranean thump-hiss makes her beam with vindication, unlocking `P2` for Cheryl (*"Don't wake the whale, lady—just poke its ribs gently!"*).
  - **Post-Change:** Buzzing with adrenaline—completely unfazed by the copper mist! Acts as Cheryl's eagle-eyed spotter from the alley while Cheryl climbs the newly opened belfry to aim the Azimuth Mirror (`PZL-301`).
  - **Post-Ending:** Press-listening to the silent cobblestones with her tin can, Nina nods solemnly: *"He's asleep again. Good work, First Mate."* Refuses to hear any talk of boring "municipal hydraulics."

---

### 2.6 Absent Historical & Epistolary Figures (Logs & Notes Only)
- **DR. HELENA VANE (1832–1909):** Chief Engineer of the 1866 Meridian Tidal Commission. Speaks through four engraved brass/paper logs across `U01`, `U02`, `U03`, and `U06`. Dryly brilliant, unsentimental, deeply protective of a town that called her warning *"pure moonshine."* Cheryl feels a deep, unspoken kinship with her—two competent women quietly propping up a world that refuses to look under its own floorboards.
- **GREAT-AUNT MARGO:** Cheryl's late eccentric great-aunt whose cottage (`R00`) kicks off the story. Never seen, felt in every brass pulley, jar of quince cordial, and her unforgettable Act 3 postscript taped beneath the 1974 Moonshine bottle (*"P.S. If the floor swallows it, give the big brass lever downstairs a tug. Love, M."*).

---

## 3. Unnamed Descriptive NPCs (12 Memorable Locals)

| # | NPC Title | Location | Visual Quirk | Obsession / Blind Spot / Foible | Gameplay / Clue Role | Pre-Change / Post-Change / Post-Ending Reactions |
|---|---|---|---|---|---|---|
| 1 | **Damp Fisherman** | `R07` → `R08` *(post-Change)* | Soggy yellow bib-overalls, perpetual drip off his cap brim | Spent 3 years trying to snag his dropped brass tackle-box off the harbor floor; blames late tides on *"lazy, humid seawater."* | Trades `lead_sinker` for `anise_breadcrumbs` (`PZL-101`); uncovers `sluice_pin` in `R08` (`PZL-303`) | **Pre:** *"Ocean's forty minutes late. Pure disrespect."* **Post:** Ecstatic on the drained seabed: *"Best Tuesday of my life! Grabbed my tackle-box dry-shod!"* **End:** Mildly miffed the sea came back before he found his left boot. |
| 2 | **Sweaty Tile-Polisher** | `R03` Mosaic Plaza | Tiny red handkerchief, glistening brow, kneeling pad | Fanatically buffs the quartz sun-dial tiles; blames his magnetically sliding wax tin on *"aggressive coastal dew."* | Gives `photo_map` to lure away the Sunburnt Tourist (`PZL-201`) | **Pre:** *"That awning ruins my glaze cure!"* **Post:** Outraged at the 3-ft raised plinth: *"Now I need a stepladder to buff North-Northeast!"* **End:** Patting the lowered tiles tenderly: *"Back where they belong. My wax finally took."* |
| 3 | **Sleeping Ferryman** | `R07` Harbor Quay | Tilted captain's cap over eyes, snoozing upright against the Capstan | Sleeps through foghorns and gulls, yet has a Pavlovian reflex to the Harbor Pier Bell's exact bronze chime. | Woken by repaired Pier Bell (`PZL-203`) to clear the Iron Tide-Pier Capstan | **Pre:** *"Zzz... six-fifteen to the mainland... zzz..."* **Post:** Snoozing on a bench while boats sit in mud; nudged: *"Low tide's a bit theatrical today."* **End:** Back against the Capstan, snoring happily: *"Smooth crossing, folks..."* |
| 4 | **Pigeon-Hatted Widow** | `R01` Upper Terraces | Enormous straw sun-hat doubling as a 2-pigeon perch | Tracks every neighbor's laundry schedule like air-traffic control; gossips about Aunt Margo's eccentric crates. | Gifts `anise_breadcrumbs` after Cheryl snips her snagging fig branch (`PZL-101`) | **Pre:** *"Margo always hung heavy things on that wire. Eccentric woman, lovely cordial."* **Post:** Pulling a raincoat over the pigeons: *"Dreadful mist! Ruining the crispness of Tuesday linens!"* **End:** *"What a lovely moon! Every sheet on the hill is dry by midnight."* |
| 5 | **Argumentative Olive-Seller** | `R02` Market Square | Brandishing a wooden scoop, perpetually furrowed brow | Argues fiercely even when nobody disagrees with him; insists his sliding brass scale weight is *"a haunted Genoese antique."* | Trades `meridian_brass_weight` for `lead_sinker` (`PZL-101`) | **Pre:** *"Don't tell me these olives are salty! They're SUPPOSED to be salty! And this weight's possessed!"* **Post:** *"Don't tell me the fog is eerie! It's brisk! Good for the brine!"* **End:** *"Of course the harbor came back! Who said it wouldn't?! Not me!"* |
| 6 | **Magnetic Barber** | `R05` Clockmaker's Lane | Striped smock, snapping silver scissors chasing the east wall | Convinced his new Milanese hair-tonic contains *"excessive dietary iron"* that's bewitching his tools. | Gives Cheryl his salvaged `copper_coil` (`PZL-103`) | **Pre:** *"Take that cursed humming coil out of here before my clippers shave the doorframe!"* **Post:** Watching his mirror rattle: *"Must be an awfully vigorous hair-dryer next door."* **End:** Scissors resting peacefully: *"Switched back to lemon pomade. Problem solved!"* |
| 7 | **Suspicious Dog-Walker** | `R04` Bell-Tower Alley | Three tiny identical scruffy terriers on tangled leashes | Convinced her dogs are world-class architectural critics who refuse to cross the humming flagstone due to *"vulgar stone-laying."* | Clears tower stairs once Cheryl lays `felt_mat` over the flagstone (`PZL-103`) | **Pre:** *"Look at Barnaby's ears! He simply cannot abide sloppy masonry!"* **Post:** Clutching all three terriers: *"See? I TOLD the council this alley lacked structural poise!"* **End:** Terriers trotting cheerfully: *"Finally, a town with decent underfoot manners."* |
| 8 | **Overheated Café Waiter** | `R03` Mosaic Plaza | Crisp bow-tie, furiously fanning himself with a laminated menu | Mortally afraid of Inspector Bellini's citations and convinced a single ray of direct sun will melt his clientele. | Cranks back Mosaic Plaza Awning once Bellini yields (`PZL-201`) | **Pre:** *"No sir—ma'am—touch that crank and Bellini fines me half my tips!"* **Post:** Shivering in the cool cyan mist: *"Oh, bless the breeze! Who needs shade in this marvelous frost?"* **End:** Serving espresso under stars: *"Best patio weather of the decade!"* |
| 9 | **Sunburnt Tourist** | `R03` → `R01` *(post-`PZL-201`)* | Glowing pink nose, oversized camera, upside-down foldout map | Treats every catastrophic mechanical anomaly as a charming, centuries-old folk festival staged for visitors. | Vacates awning bench when given `photo_map` (`PZL-201`) | **Pre:** *"Excuse me, when does the famous Sidewalk Hum start? My guidebook didn't list hours!"* **Post:** Snapping frantic photos of the drained harbor: *"FIVE STARS! Look at the traditional Emptying of the Bay!"* **End:** *"Bravo! Even the water came back on cue! So authentic!"* |
| 10 | **Gossiping Laundry-Auntie** | `R01` Upper Terraces | Leaning over a balcony rail cranking an overhead basket-pulley | Treats the terrace laundry lines like a high-speed telegraph network; knows every artisan's trade in Calavero. | Trades `felt_mat` for `auntie_postcard` (`PZL-103`); hints at Aldo's machine oil (`PZL-102`) | **Pre:** *"Postman's knees gave out again? Send it up the line, dear—and take this old mat!"* **Post:** *"Did you hear? The baker's bread exploded into throw pillows!"* **End:** *"Peace and quiet at last. Though I'll miss the gossip."* |
| 11 | **Stiff-Necked Postman** | `R02` Market Square | Walking at a slight 15° lean under a bulging leather satchel | Chronically sore back from mysterious heavy brass letters addressed to *"The Meridian Office"* (closed since 1898!). | Gives `auntie_postcard` (`PZL-103`) & rewards delivery with `meridian_envelope` (`PZL-201`) | **Pre:** *"Why is an office from 1866 still getting brass postcards?! My lumbar!"* **Post:** Leaning against a postbox: *"If the mail slot starts whistling C-sharp again, I'm retiring to Umbria."* **End:** Standing straight at last: *"Strange—bag feels ten pounds lighter tonight!"* |
| 12 | **Nervous Tavern-Keeper** | `R07` Harbor Quay | Perpetually polishing one spotless wine glass, darting eyes | Driven half-mad by his barstools slowly vibrating across the stone patio; blames *"those noisy mainland disco ferries."* | Trades `bell_clapper` for Aldo's `cork_pads` (`PZL-203`) | **Pre:** *"Every afternoon my stools migrate three inches seaward! I hid the pier bell clapper just to keep the peace!"* **Post:** Grinning at his slightly tilted floor: *"Actually, spilled house-red drains right into the gutter now. Genius!"* **End:** *"Quiet stools, full harbor, happy regulars. Pour yourself something nice, miss!"* |

---

## 4. Sample Dialog Snippets (Showcasing Silent Cheryl & Comedic Pacing)

> **Notation:** `[CHERYL]` tags indicate sprite micro-animations/actions—Cheryl **never** gets spoken dialog lines!

### Snippet 1 — Tommaso & The "Benevolent Yeast Draft" (`R02`, Act 1)
> **TOMMASO:** "Ah! The new lady from Number Four! Welcome to Calavero—mind the puddle there, it does the little geometric ripples on Tuesdays. Probably a very polite eel."
>
> *[CHERYL looks down at the violently vibrating puddle, then slowly looks back up at Tommaso with one raised eyebrow.]*
>
> **TOMMASO:** "Oh, don't look at me like that! My grandfather's sourdough rises *twice* as fast on the north shelf right over the cellar grate. You can't argue with ancestral yeast! Though if you're looking to buy a loaf, I'm stuck—my one-kilo brass weight walked off, and I can't open the cellar till this batch is portioned. That loudmouth olive-seller across the square has a heavy antique one, if you ever fancy listening to a man argue with a jar of capers."

### Snippet 2 — Out-Bureaucratizing Inspector Bellini (`R03`, Act 2 — `PZL-201`)
> **INSPECTOR BELLINI:** "Halt! Step back from the municipal awning crank, madam! By order of—*ahem*—**Inspector Corrado Bellini, Senior Office of Heritage and Civic Order!** That canopy is protected under the Summer Comfort Ordinance! We cannot have sunstroke tarnishing Calavero's Historic Coastal Pearl rating!"
>
> *[CHERYL doesn't blink. She calmly reaches into her canvas tote and holds the crisp, embossed 1866 Civic Sunlight Covenant two inches from Bellini's nose.]*
>
> **INSPECTOR BELLINI:** "...What is that? Wait. *Municipal Charter of 1866, Section 4-B?!* 'No civic canopy shall obstruct the central quartz compass between noon and moonset, penalty fifty lire and public censure'?! Who on earth reads Section 4-B?!"
>
> *[CHERYL gives one tiny, polite, devastatingly pleasant nod.]*
>
> **INSPECTOR BELLINI:** *(visibly sweating)* "...Fine! *Waiter!* Crank the awning back immediately! And madam—I am watching you! Anyone who carries century-old zoning statutes on vacation is up to *something!*"

### Snippet 3 — Nina & The Mechanical Whale (`R04`, Act 1 — `PZL-103`)
> **NINA:** "Hey! Watch where you put your sensible shoes! You're standing right on my acoustic perimeter!"
>
> *[CHERYL steps back half an inch and holds out the Magnetic Barber's salvaged copper induction coil.]*
>
> **NINA:** *(eyes going wide)* "...Whoa. Is that a real triple-wound copper coil?! Hand it here—let me clip it onto the sardine can—*WHOA!* Listen to that! *Thump... thump... HISSSSS!* Clear as a bell!"
>
> *[CHERYL leans down slightly, listening, then nods seriously.]*
>
> **NINA:** "See?! I *knew* it! Nobody in this dumb town believes me, they all say it's pure moonshine, but there's a giant clockwork whale sleeping under the cobblestones and his stomach's upset! Name's **Nina**, by the way. You've got good quiet-spy energy. Come on, I'll unlock the tower door—there's a slick brass slide inside if you're brave enough to go tickle its ribs!"

### Snippet 4 — Inspector Bellini's Reluctant Truce (`R02`, Act 3 Post-Change — `PZL-302`)
> **INSPECTOR BELLINI:** *(standing beside a wooden sawhorse in thick copper mist)* "Aha! The zoning menace returns! Look what you—or the sea, or *somebody*—did to my harbor! Twelve feet of mud and the fountain is humming in C-sharp! I confiscated this heavy bronze spanner right off the cistern grate and I am NOT releasing municipal evidence!"
>
> *[CHERYL sighs softly, pulls out the 1866 Safety Exemption Stamp, and holds it steady while meeting Bellini's eyes.]*
>
> **INSPECTOR BELLINI:** *(squinting at the seal, his bluster slowly deflating)* "...Clause Twelve-G. 'Emergency structural maintenance by qualified persons.' ...You really *are* trying to fix it, aren't you?"
>
> *[CHERYL gives a single, calm, grounded nod.]*
>
> **INSPECTOR BELLINI:** *(clears throat loudly, turns 90 degrees to stare intently at a fog-shrouded lamppost, and opens his fingers—CLANG!—dropping the Municipal Tuning Spanner directly onto the cobblestones beside Cheryl's boots)* "My goodness! What a remarkably interesting lamppost! I shall examine it closely until I have thoroughly assessed it! If anyone were to pick up a stray municipal spanner behind my back, I certainly wouldn't see a thing!"

### Snippet 5 — The Blissfully Oblivious Epilogue (`R02` → `R00`, Post-Ending)
> **SUNBURNT TOURIST:** "Excuse me, ma'am—weren't you at the plaza earlier? Did you SEE that?! The fog vanished, the tiles sank right back flush, AND they refilled the entire ocean right on schedule! Best municipal dinner-theater in Europe! I'm leaving five stars!"
>
> *[CHERYL pauses, glances across the peaceful moonlit square where Inspector Bellini is proudly straightening his tie and Tommaso is humming over fresh bread. Nina gives Cheryl a two-finger salute if she takes the optional tower detour. Cheryl smiles quietly and walks up the hill toward No. 4 Terrace.]*
