# MOONSHINE — Game Design Document (GDD)

> **Working Title:** *Moonshine* (Subtitle / Tagline: *"A Coastal Mystery of Tides, Brass, and Quiet Competence"*)
> **Genre:** SNES-Style 2.5D Top-Down Narrative Puzzle-Adventure
> **Platform:** Modern Web Browser (HTML5 Canvas / WebAudio / Keyboard / Mouse / Touch)
> **Virtual Resolution:** `384×216` (16:9 widescreen integer-scalable pixel art, `16×16` tile grid)
> **Target Playtime:** 2.5–4 hours (complete 4-Act arc, zero combat, zero filler, zero softlocks)

---

## 1. High Concept, Title Meaning & Tone

### 1.1 Elevator Pitch
**Moonshine** is an original 16-bit-inspired 2.5D adventure game starring **Cheryl**, a sharp-eyed, dry-witted woman in her late fifties who arrives in the sleepy terraced coastal town of **Calavero** to settle her eccentric late great-aunt's cottage and enjoy one quiet afternoon with a legendary bottle of 1974 quince cordial. When the ground shudders and swallows her bottle down a hidden brass shaft beneath the patio, Cheryl stumbles into a vast, forgotten 19th-century subterranean engineering marvel keeping the hollow cliffside town from plunging into the sea—and must quietly save a town full of blissfully oblivious eccentrics who will never know she did.

### 1.2 The Triple Meaning of *Moonshine*
1. **Personal Goal:** Aunt Margo's lovingly bootlegged **"1974 Moonshine"**—a sealed bottle of honeyed quince-and-rosemary cordial hidden in the terrace cold-box (*"Completely legal, mostly"*).
2. **Hidden Technology:** **The Selenostat** (nicknamed *"The Moonshine Works"* in 1866 logs)—a colossal, strictly non-magical subterranean tidal-hydraulic and optical-lunar engineering machine that channels focused moonlight down disguised surface skylights onto selenium photoelectric comparators to keep the town's hollow sea-arch in balance with the Moon's tides.
3. **The Town's Blindness:** The classic English idiom *"moonshine"* meaning **nonsense / foolish talk**—because every Calavero resident waves away humming cobblestones, uphill puddles, magnetized soup spoons, and a suddenly drained harbor as *"pure moonshine."*

### 1.3 Tone & Pillars
- **Warm, Dry, Grounded Comedy:** Evokes the cozy humanity of *Link's Awakening*, the quirky civic eccentricity of *EarthBound*, and the clever item-logic wit of *Monkey Island*—filtered through the grounded perspective of a 58-year-old protagonist who has seen too many bad municipal committees to panic easily.
- **Strictly Technology, Zero Magic:** Every puzzle, mystery, and spectacle is rooted in tangible 19th-century optical, pneumatic, hydraulic, acoustic, and magnetic engineering (selenium photo-cells, Foucault pendulums, brass tuning baffles, counterweights, vacuum dispatch tubes).
- **Silent Protagonist, Loud Inner Voice:** Cheryl never speaks a single line of dialog in conversations with NPCs—characters react naturally to her expressive silence, raised eyebrow, deadpan posture, or presented items. All object inspections, notebook sketches, and sparse key-moment internal monologues are written in her crisp, observant, funny voice.
- **No Combat, No Game Overs, Zero Softlocks:** Pure exploration, spatial deduction, character observation, and tactile multi-step puzzles.

### 1.4 Core Gameplay Loop
```
EXPLORE one continuous town & the works beneath it (2.5D depth-sorted movement)
   │
   ▼
OBSERVE quirky symptoms, landmarks & eccentric NPCs (Examine / Talk)
   │
   ▼
DEDUCE connections via Cheryl's Field Notebook (auto-sketches + clues)
   │
   ▼
SOLVE multi-step physical & social puzzles (Inventory Use / World Mechanisms)
   │
   ▼
DISCOVER hidden passages, cross-layer payoffs & dramatic world state shifts
```

---

## 2. SNES 2.5D Visual & Audio Direction

### 2.1 Virtual Resolution, Projection & Tile Architecture
- **Canvas:** `384×216` virtual pixels (`24×13.5` tiles visible at once; integer-scaled cleanly to `768×432`, `1152×648`, `1536×864`, `1920×1080` with `image-rendering: pixelated`).
- **Base Tile Size:** `16×16` px.
- **2.5D Oblique Top-Down Projection (SNES RPG Standard):**
  - Walls show a vertical front face (`24–32 px` high) plus a walkable/cap top face, giving immediate architectural volume and clear stair elevation.
  - **Y-Sorted Entity Rendering:** Cheryl (`16×24` sprite, `8×8` ground footprint hitbox), NPCs, potted fig trees, laundry posts, and brass machinery depth-sort cleanly by base Y coordinate, allowing Cheryl to walk *behind* awnings, balustrades, pendulum arches, and doorways.
  - **Smooth Camera Follow:** The opening terrace is `28×20` tiles, barely more than a screen. Calavero is a single `96×72` map (`1536×1152` px, 4 screens by 5.3), and underground chambers run `32×22` to `36×28`. The camera follows Cheryl and clamps to the map's edges. Neighboring quarters of the town are about 4 to 9 seconds apart on foot.
  - **Layer Stack (Back to Front):**
    1. Parallax Backdrop (distant bay horizon / subterranean abyss)
    2. Ground & Floor Tiles (limestone cobbles, glazed tilework, basalt grates)
    3. Ground Decals & Animated Water/Light Reflections (puddle ripples, sea foam, floor moonbeams)
    4. Y-Sorted Walls, Props, NPCs & Cheryl (with soft oval drop shadows)
    5. Overhead Occluders (laundry lines, stone arches, catwalk overhangs, café awnings)
    6. Atmospheric Lighting & Weather Overlay (sun shafts, cyan lunar beams, post-Change copper mist)
    7. Crisp Pixel UI (dialog box, 6-slot quick-bar/satchel, Notebook overlay, subtle room title banner)

### 2.2 Constrained Color Palettes
To maintain authentic 16-bit clarity and make the contrast between **Calavero (Surface)** and **The Selenostat (Underground)** unmistakable at a glance, every tile and sprite adheres to strict surface/underground/post-Change palettes.

#### Surface Palette — *Sunlit Calavero (Acts 0–2 Pre-Change)*
Inspired by Valletta limestone, Istrian hillside alleys, and Lisbon glazed tiles—distinctly **not** Santorini white-and-blue or Venetian canals.
| Role | Hex Swatches (Shadow → Mid → Highlight) | Usage |
|---|---|---|
| Honey Limestone | `#75573B` → `#B59264` → `#DFC394` → `#F4E4C1` | Walls, steps, plazas, arches |
| Terracotta & Ochre | `#7E2F1E` → `#A84228` → `#D96B43` → `#E6A84C` | Roof tiles, stucco trim, flowerpots |
| Sea & Glazed Tile | `#183D56` → `#286F82` → `#4EA8A8` → `#9BD9D2` | Harbor bay, ceramic medallions, copper patina |
| Fig & Rosemary | `#2B4629` → `#3F6338` → `#6F9954` → `#A9C46C` | Terraced greenery, conservatory plants |
| Warm Shadow / Ink | `#261E24` | Crisp outlines, recessed alcoves |

#### Underground Palette — *The Selenostat Works (Strictly Industrial-Scientific)*
Monumental, symmetrical, razor-edged, cold.
| Role | Hex Swatches (Shadow → Mid → Highlight) | Usage |
|---|---|---|
| Deep Basalt & Slate | `#0D111A` → `#1A2233` → `#2E3C54` → `#4F6482` | Vaulted walls, riveted catwalks, plinths |
| Precision Brass | `#4D3518` → `#7A5828` → `#B88A3E` → `#E8C568` | Gimbal rings, tuning baffles, pendulums, valves |
| Optical Lunar Cyan | `#144A5C` → `#1D7A91` → `#4ED8E6` → `#C4FBFF` | Focused moonbeams, selenium relays, quartz lenses |
| Gauge Vermilion / Amber | `#7A1F1B` → `#D94130` → `#F29F38` → `#FFE082` | Pressure alarms, lock lamps, emergency levers |

#### Post-Change Surface Palette — *The Great City Change (Act 2 Climax → Act 3)*
Same geometry, dramatically transformed palette swap + atmospheric mist:
- Sky & water reflections shift from warm gold/teal to **eerie copper-amber & violet dusk** (`#2D1F3D`, `#5E3859`, `#B56357`, `#E09A6B`).
- Exposed harbor seabed introduces wet silt olive-brown (`#3E3A2C`, `#615B44`) and glistening kelp teal (`#244A47`).
- Cold subterranean cyan vapor (`#6ED6E0` at 18% alpha) curls upward out of every grate, cistern, and plaza crack.

#### Epilogue Palette — *Saved Moonlit Calavero (Act 3 Finale)*
- Crisp indigo starlit night (`#131A33`, `#223059`), warm golden window lanterns (`#F5C76B`), silver moonlight reflecting peacefully across the refilled harbor (`#B8D8F0`).

### 2.3 SPC700-Style Audio & Music Direction
Synthesized via WebAudio with authentic SNES SPC700 constraints (8-channel sample-style voice limit, warm low-pass Gaussian-style filtering, subtle delay/echo buffer on subterranean tracks, seamless state crossfades):

| Track ID | Areas | Time / Tempo | Instrumentation & Mood | Post-Change Variation |
|---|---|---|---|---|
| `BGM_TERRACE` | `R00` No. 4 Terrace | 6/8, 92 BPM | Nylon guitar arpeggios, soft marimba, gentle surf noise | Quieter solo guitar + distant foghorn drone |
| `BGM_CALAVERO` | Upper town: `R01`–`R06` (music zone `upper`) | 3/4, 112 BPM | Plucked mandolin, breezy accordion melody, upright pizzicato bass, crisp woodblock | **Minor-key, 86 BPM**, detuned accordion, low pulsing C-sharp cistern drone |
| `BGM_HARBOR` | Waterfront: `R07` (music zone `waterfront`) | 4/4, 104 BPM | Lilting concertina, muted trumpet swells, brushed snare, wooden harbor creaks | Hollow wind howl, metallic beacon grinding, slow minor bassline |
| `BGM_SEABED` | `R08` Exposed Sea-Bed | 4/4, 72 BPM | *(Post-Change only)* Sparse glassy harp harmonics, wet dripping percussion, deep sub-bass | N/A |
| `BGM_SELENOSTAT` | `U01`, `U02`, `U03`, `U04` | 7/8, 96 BPM | Echoing brass clockwork tick, celesta fifths, hollow contrabass synth pad, pneumatic hiss | Intensified tempo (104 BPM) + rhythmic pressure-valve pulse |
| `BGM_DEEP_ARCH` | `U05`, `U06` | 5/4, 76 BPM | Sub-oceanic drone, slow resonant bronze bell tolls, limestone creaks | N/A (Act 3 spaces) |
| `BGM_CORE` | `U07` Selenostat Core | 6/4, 118 BPM | Sweeping orchestral-synth strings, driving pendulum chime ostinato, shimmering lunar choir pad | Resolves seamlessly into `BGM_MOONLIT_FINALE` upon Phase-Lock |
| `BGM_MOONLIT_FINALE` | Epilogue (`R02` → `R00`) | 3/4, 96 BPM | Warm acoustic guitar, celesta lullaby counter-melody, gentle waves | Peaceful, triumphant, cozy |

**Music zones:** Calavero is one map, so its music follows Cheryl's position. The upper town and the waterfront are zones with a five-row band between them where the current track carries on. Crossing the band crossfades, and loitering on the stairs changes nothing. After the Change, the drained sea-bed is a third zone.

**Diegetic Audio & Accessibility Rule:** Every puzzle involving sound (the humming culvert in `R01`, the Whispering Cistern chord in `R02`, the acoustic baffles in `U02`, Nina's antenna) **always pairs audio with explicit visual indicators** (numbered harmonic ripple rings, animated meter bars, and automatic Notebook notation) so deaf or muted players have 100% parity.

---

## 3. World, Secret History & "The Wrongness"

### 3.1 Calavero — The Terraced Sea-Spur
Calavero is an old, picturesque coastal town of ~400 souls perched atop a dramatic honey-limestone headland jutting into a deep bay. Visitors praise its winding stepped lanes, terracotta balconies, mosaic compass plaza, citrus conservatory, and quirky red-and-cream harbor beacon. Its residents are proud, gossipy, deeply stubborn, and united in the belief that Calavero's stone foundation is as eternal as the sea itself.

### 3.2 The Secret History (1866–1898)
Calavero is NOT sitting on solid bedrock. It sits atop a **colossal hollow sea-arch** carved out over millennia by ocean currents.

In **1866**, an unassuming civil-engineering consortium called the **Meridian Tidal Commission**—led by visionary horologist and structural engineer **Dr. Helena Vane**—conducted a coastal bathymetric survey and discovered a catastrophic secret: tidal surge resonance inside the submerged cavern was widening a hairline stress fracture across the roof of the limestone arch. Left unchecked, the entire peninsula would collapse into the sea within thirty years.

Dr. Vane warned the 1866 Town Council. They laughed her out of the chamber (*"Move the olive market? Pure moonshine!"*). Knowing panic would shatter the town—and stubborn pride would prevent relocation—Dr. Vane secretly secured private maritime-insurance funding and spent eight years constructing **The Selenostat** inside the hollow cliff directly beneath Calavero.

To maintain the optical calibration shafts, acoustic vents, and manual sluice clutches without arousing suspicion, the Commission donated "generous civic beautification gifts" to the town—every single one a disguised piece of industrial apparatus:

| Surface Landmark | What Residents Think It Is | True Subterranean Function | Underground Chamber Directly Below |
|---|---|---|---|
| **Aunt Margo's Garden Cold-Box (`R00`)** | An old stone patio larder | **Pneumatic Dispatch Hatch #0** (cliff-rim calibration tube) | `U01` Pneumatic Relay Hall |
| **Upper Terraces Culvert (`R01`)** | A decorative bronze rainwater drain | **Acoustic Stethoscope Horn** venting baffle frequencies | `U02` Acoustic Dampener Gallery |
| **Whispering Cistern Fountain (`R02`)** | A charming dolphin-and-shell wishing fountain | **Pneumatic Exhaust & Pressure Relief Vent** | `U01` / `U02` junction |
| **Tommaso's Bakery (`R02`)** | A 3rd-generation sourdough bakery | Former **1866 Meridian Surface Office** & main access hatch (`P1`) | `U01` Pneumatic Relay Hall |
| **Mosaic Sun-Dial Plaza (`R03`)** | A decorative cobalt-and-quartz compass rose | **Optical Shaft A — Central Zenith Prism** | `U03` Optical Prism Vault |
| **Sea-Beacon Bell-Tower (`R04`)** | An old harbor warning bell & pigeon loft | **Optical Shaft B — Azimuth Collimator** + Counterweight Chute (`P2`) | `U02` & `U03` |
| **Old Clockmaker's Drainage Arch (`R05`)** | A mossy municipal storm culvert | **Pipefitter's Maintenance Stair (`P3`)** | `U04` Hydraulic Counterweight Shaft |
| **The Glass Conservatory (`R06`)** | Signora Vera's Victorian citrus greenhouse | **Optical Shaft C — Lunar Declination Lens** + Inspection Drop (`P5`) | `U01` Mezzanine & `U03` |
| **Iron Tide-Pier Capstan (`R07`)** | A rusty antique mooring winch | **Manual Tidal Sluice Clutch** | `U05` Tidal Intake Siphon |

In **1898**, a harbor warehouse fire destroyed the Commission's surface records, Dr. Vane retired abroad, and the Selenostat kept running silently and autonomously for over a century—until now.

### 3.3 How the Technology Works (Zero Magic)
1. **Tidal Hydraulic Power:** Real ocean tides surging into the hollow cliff drive colossal bronze intake paddles (`U05`) and cast-iron hydraulic counterweights (`U04`), pushing pressurized air and brine into giant pneumatic limestone-shoring pillars (`U06`) that counteract tidal wave shock.
2. **Optical Lunar Vernier Control ("The Moonshine Array"):** Moonlight and calibration skylight enter through the three surface lenses (`R03`, `R04`, `R06`), beam down vertical shafts into `U03`, and strike 19th-century **selenium photoelectric relays**. By tracking the Moon's exact real-time declination and azimuth, the machine keeps its hydraulic counter-tides **180° out of phase** with incoming ocean surge—canceling structural resonance.
3. **Acoustic Dampening:** Three 12-foot bronze tuning-fork baffles (`U02`) absorb stray mechanical vibrations before they can stress the limestone ceiling.

### 3.4 What Is Wrong Now & Oblivious Symptoms
After a century without maintenance, three faults have compounded into **Resonant Drift**:
- **Optical Obstruction:** A café shade-awning over Mosaic Plaza, salt crust, and a bumped belfry mirror have blinded the optical comparators. The Selenostat thinks the Moon is in the wrong quadrant.
- **Counterweight & Sluice Seizure:** A missing 1 kg brass trim-weight with a steel calibration insert (now sitting on an olive-seller's market scale!) and barnacle-jammed intake gears have thrown the counter-tide pistons **in phase** with the ocean—*amplifying* stress on the hollow arch instead of canceling it.
- **Impending Catastrophe:** Tonight's **Perigee King Tide** will push the out-of-phase resonance past structural failure, collapsing Calavero into the bay.

Meanwhile, locals notice bizarre, concrete symptoms and rationalize every single one:
- Market puddles ripple in geometric rings every 14 seconds (*"A very polite eel"*).
- Scissors, soup ladles, and brass polish tins tilt toward Mosaic Plaza (*"Cheap imported tin"*).
- Every clock in Aldo's shop runs exactly 4 minutes 12 seconds slow (*"Someone stole four minutes out of the bay"*).
- The Whispering Cistern burps ozone-scented air (*"The Tuesday Draft"*).
- Dogs refuse to cross one humming flagstone in Bell-Tower Alley (*"Bad masonry feng-shui"*).
- Tommaso's sourdough rises twice as fast on the north shelf (*"Benevolent ancestral yeast"*).

---

## 4. Map Atlas

The game has **16 locations on 10 maps**. `R01` to `R08` are quarters of one continuous town, not rooms:

| Map | Size (tiles) | Holds |
|---|---|---|
| `terrace.r00` | `28×20` | `R00` |
| `calavero.city` | `96×72` | `R01`–`R08`: the whole surface town and, after the Change, the harbor floor |
| `calavero.belfry` | `16×12` | The tower's lantern room, part of `R04`. Opens in Act 3 |
| `selenostat.u01` – `u07` | `32×22` to `36×28` | One chamber each |

**Why one map.** The first act walls Cheryl into a small terrace, so stepping out should open the whole town at once. On one map the streets can wind, meet and form loops with no fade between quarters, and draining the harbor uncovers ground the player has been walking beside all along. The engine already handles a larger map than this. The bakery, Aldo's workshop, the barber's, the tavern and the archive are open fronts and courtyards on the street, so no errand needs an interior room.

The [Act 1 build sheet](ACT-1.md) has the tile map, coordinates, sightlines, music zones and ambient life.

**The shape of the town.** The land falls from north to south, with the sea on the west, south and south-east:

```
 WEST SEA                       [R00 gate]
    |                                |
    |  R06 GLASS CONSERVATORY -- R01 UPPER TERRACES --- R04 BELL-TOWER ALLEY
    |        |          \        /      \ switchback           |
    |        |         CISTERN STAIR      \                    |
    |        |          /        \         \                   |
    |  R05 CLOCKMAKER'S LANE ---- R02 MARKET SQUARE ------------+
    |        |                         |        \ arch          |
    |        |                         |         R03 MOSAIC SUN-DIAL PLAZA
    |   stairs (stay open)      East Footbridge           South Steps
    |        |                   [X Change]                [X Change]
    |  R07 HARBOR QUAY ----------------+-------------------------+
    |                      seawall steps    pier
    ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  R08 the bay, then the exposed sea-bed ~ ~ ~
```

### 4.1 Complete Location Directory

For `R01`–`R08` the size is the quarter's extent within the city map.

| ID | Name | Layer | Dimensions (Tiles / Px) | Landmarks & Key Features | Great City Change Alterations |
|---|---|---|---|---|---|
| **`R00`** | No. 4 Terrace (Aunt Margo's Cottage & Garden) | Intro / Surface | `28×20` (`448×320`) | Cottage porch, fig trellis, brass laundry pulley, rainwater catch-basin, **Garden Cold-Box (`P0`)**, iron outer gate | Copper dusk sky; chimney vents cool mist; west parapet shows dramatic view of drained harbor below |
| **`R01`** | Upper Terraces & Fig-Tree Steps | Surface | `30×12` quarter | Promenade and lower terrace joined by two stairs, overhead laundry pulley lines, overlook bench with a view over the whole town, bronze rainwater culvert, Grand Switchback down to the market | Laundry sags with mist; culvert emits unmistakable **3-pitch harmonic chord** (visual ripple rings + audio clue for `PZL-302`) |
| **`R02`** | Market Square & Whispering Cistern | Surface | `28×14` quarter | **Whispering Cistern Fountain**, Tommaso's Bakery & Cellar (**Passage `P1`**), Olive Stall, bulletin board, East Sea-Wall Footbridge | Fountain stops spurting water & hums C-sharp; **East Footbridge (`R02`↔`R07`) BLOCKED** by Inspector Bellini's wooden barricade |
| **`R03`** | Mosaic Sun-Dial Plaza | Surface | `26×15` quarter | Giant cobalt-and-quartz compass rose (**Optical Shaft A**), café tables & striped awning, brass-polishing kiosk, South Steps | **Central quartz medallion elevates 3 ft on hydraulic plinth!** Exposes **Passage `P4` (Plinth Crawl-Hatch)**; cracked eastern curb **BLOCKS South Steps (`R03`↔`R07`)**; cracked prism carrier exposed for repair |
| **`R04`** | Bell-Tower Alley & Sea-Beacon | Surface | `29×17` quarter, plus the belfry room (`16×12`) | Steep stepped lane, humming flagstone, striped **Sea-Beacon Bell-Tower**, vestibule with **One-Way Chute `P2`**, upper lantern room (**Optical Shaft B**) | Previously sealed **Upper Belfry Brass Shutter cranks open**, letting Cheryl climb to the Azimuth Collimator Mirror! Faint cyan beam cuts through the dusk mist |
| **`R05`** | Old Clockmaker's Lane & Municipal Archive | Surface | `22×15` quarter | Aldo's horology workshop, Magnetic Barber's portico, **Municipal Records Annex (1866)**, mossy drainage arch (**Passage `P3`**) | Remains **OPEN** as the sole surface route down to Harbor Quay (`R07`); hanging brass pendulums sway synchronously in the mist |
| **`R06`** | The Glass Conservatory | Surface | `23×15` quarter | Iron-and-glass Victorian citrus dome (**Optical Shaft C**), overgrown rosemary gear-box, skylight crank, glass root-cellar grate (**One-Way Drop `P5`**) | Dome rotates slowly with brass clicks; **Passage `P5` VACUUM-SEALED SHUT** by lockdown pressure; dome prism shines faint cyan |
| **`R07`** | Harbor Quay & Iron Tide-Pier | Surface | `81×7` waterfront, plus the pier | Timber pier, fishing skiffs, Pier Bell, **Iron Tide-Pier Capstan**, Harbor Tavern patio, seawall steps | **HARBOR DRAINS 12 FEET!** Boats lean at 45° in wet mud; the seawall steps that used to vanish under the water now lead down onto the **`R08` Exposed Sea-Bed**, with no loading! (`R02` & `R03` stairs closed; `R05` open) |
| **`R08`** | The Exposed Sea-Bed & Sluice Arch | Surface *(Act 3)* | `53×12` quarter, under the bay until the Change | **Submerged / Inaccessible Pre-Change.** Exposed glistening silt, tilted skiffs, driftwood pile, barnacle-crusted seawall, riveted bronze **Sluice Arch (`P6`)** | **NEWLY OPENED!** Walkable ocean floor leading directly into **Passage `P6`** (`U05` Tidal Intake Siphon) |
| **`U01`** | The Pneumatic Relay Hall | Underground | `32×22` (`512×352`) | Vaulted basalt hall, brass pneumatic tube banks (including **Hatch #0 glass manifold** holding Aunt Margo's trapped bottle!), status board, maintenance desk, isolated **Upper Mezzanine** + folding ladder, **Passage `P1`** ladder, **Passage `P5`** ceiling drop | Ceiling drop `P5` seals with iron shutter; emergency amber lamps pulse; status board prints *"DRY-DOCK CALIBRATION MODE ACTIVE"* |
| **`U02`** | The Acoustic Dampener Gallery | Underground | `34×22` (`544×352`) | Three 12-ft bronze **Resonance Tuning Baffles** on brass rails, ceiling acoustic horns, bulkhead door to `U01`, landing alcove for **One-Way Chute `P2`** | Baffles vibrate visibly out of sync with loud red harmonic arcs until tuned in `PZL-302` |
| **`U03`** | The Optical Prism Vault | Underground | `34×26` (`544×416`) | Three vertical light-wells (`A`, `B`, `C`), rotating floor brass gimbal reflectors, central **Selenium Phase Comparator**, grand bronze **Iris Door** to `U07`, ceiling hatch for **Passage `P4`** | **Passage `P4` Plinth Hatch OPENS** overhead; Shafts B & C open to dusk sky awaiting surface mirror alignment |
| **`U04`** | Hydraulic Counterweight Shaft & Control Gallery | Underground | `36×26` (`576×416`) | Multi-tier riveted catwalks, colossal iron counterweights, Trim Balance Pan, **Sub-Harbor Control Gallery** (Act 2 Emergency Lever), **Passage `P3`** deadbolt door, balcony overlooking `U05` | Counterweights dropped to bottom stop; lower service ladder down to drained **`U05`** unlocks; emergency diagnostic printer outputs Act 3 checklist |
| **`U05`** | The Tidal Intake Siphon | Underground | `34×22` (`544×352`) | Curved basalt sea-tunnel, massive bronze turbine paddles, barnacle-seized intake gear, **Passage `P6`** bronze Sluice Gate | **Pre-Change:** Flooded & impassable below catwalk. **Post-Change:** Drained! Walkable gear-pit connecting `R08` (`P6`), `U04`, and `U06` |
| **`U06`** | The Limestone Arch Vault | Underground | `32×24` (`512×384`) | Raw carved natural sea-arch ceiling with visible fig-tree roots overhead, glowing hairline stress-fractures, three giant **Pneumatic Pressure Pillars**, Dr. Vane's Final Log | Accessible post-Change via `U05`; stress fractures pulse amber-red until pillars are equalized (`PZL-303`) |
| **`U07`** | The Selenostat Core | Underground | `36×28` (`576×448`) | Spherical brass-and-basalt rotunda, 40-ft **Foucault-Tidal Pendulum**, engraved lunar floor compass, converging tri-beam lens, **Master Phase-Lock Console**, Epilogue Pneumatic Lift | Unlocked in Act 3 once Optical, Acoustic, and Hydraulic locks are all GREEN (`PZL-304`) |

### 4.2 Surface ↔ Underground Passages (6 Walkable + 1 Pneumatic Chute)

| Passage | Endpoints | Direction | Unlock Condition | Great City Change Status | Design / Narrative Purpose |
|---|---|---|---|---|---|
| **`P0`** *(Non-walkable)* | `R00` Cold-Box and `U01` Manifold | Reversible dispatch tube | Act 0 Climax | Stays pressurized until Act 3 Finale | Draws the bottle down in Act 0. Restored pressure drives the carrier back up in the epilogue. |
| **`P1`** | `R02` Bakery Cellar ↔ `U01` Relay Hall | **Bidirectional** | Tommaso's Cellar Key (`PZL-101`) *OR* pushed open from inside `U01` via crash-bar latch | Retains latch state | Primary central town-to-underground hub; guarantees escape from any one-way drop |
| **`P2`** | `R04` Bell-Tower Base → `U02` Dampener Gallery | **ONE-WAY** *(Surface → Underground)* | Clear terriers & help Nina (`PZL-103`) | **REMAINS OPEN** *(still one-way)* | Steep tallow-greased brass weight chute; drops Cheryl behind `U02`'s locked bulkhead so she can unlatch `U02`↔`U01` & reach `U04` |
| **`P3`** | `U04` Control Shaft ↔ `R05` Clockmaker's Lane | **Bidirectional** | Unbolt deadbolt from *inside* `U04` (`PZL-203`) | Retains latch state | Shortcut linking deep underground to western surface town and Aldo's shop |
| **`P4`** | `R03` Mosaic Plinth ↔ `U03` Prism Vault | **Bidirectional** | **Auto-opens** during Great City Change | **NEWLY OPENED** | Fast Act 3 vertical shortcut directly between the elevated Mosaic Plaza and Optical Prism Vault |
| **`P5`** | `R06` Conservatory Grate → `U01` Upper Mezzanine | **ONE-WAY** *(Surface → Underground)* | Prune & oil Conservatory crank (`PZL-102`) | **SEALED SHUT** *(vacuum lockdown)* | Drops Cheryl onto `U01`'s isolated Mezzanine to grab `telemetry_card` (prerequisite for Act 2 Climax) & kick down the permanent interior ladder |
| **`P6`** | `R08` Exposed Sea-Bed ↔ `U05` Intake Siphon | **Bidirectional** | **Auto-opens** when harbor drains during Great City Change | **NEWLY OPENED** | Dramatic Act 3 entrance through the newly uncovered submarine sluice arch into `U05` & `U06` |

### 4.3 Traversable Edges

Every edge in the table is bidirectional unless marked with an arrow. A location code may include a subarea. P0 carries the bottle only. Edges between two of `R01`–`R08` are streets on the city map, walked without a transition. `R01`, `R02`, `R05` and `R06` all meet at the Cistern Stair, and `R02`, `R03` and `R04` meet at the foot of the tower alley. Every other edge crosses between maps.

| Edge | Normal | Changed |
|---|---|---|
| R00-R01 | After the terrace gate opens | Open |
| R01-R02, R01-R04, R01-R05, R01-R06, R02-R03, R02-R04, R02-R05, R02-R06, R03-R04, R05-R06, R05-R07 | Open | Open |
| R02-R07 East Footbridge, R03-R07 South Steps | Open | Blocked in both directions |
| R07-R08 seawall steps | Submerged | Open |
| R04 vestibule-Belfry | Shutter closed | Open |
| P1, R02-U01 main floor | Cellar key or U01 crash bar | Same latch, retains progress |
| P2, R04 vestibule -> U02 east alcove | After Nina opens the vestibule | Same latch, retains progress |
| P3, U04-R05 | U04 deadbolt | Open after deadbolt is released |
| P4, R03-U03 | Shut | Open |
| P5, R06 -> U01 mezzanine | Conservatory crank and Vera's grate | Sealed |
| P6, R08-U05 | Submerged | Open |
| U01 mezzanine-U01 main floor | Ladder release at P5 landing | Ladder stays down |
| U02 east alcove-U02 gallery, U01-U02 gallery | U02 east alcove bulkhead lever | Open |
| U02 gallery-U04 | Bulkhead open and M3 content available | Open |
| U01-U03 | Manual wheel on U01 side | Same latch, retains progress |
| U04-U03 | Manual hatch on U04 side | Same latch, retains progress |
| U04-U05 | Shut | Open |
| U05-U06 | Shut | After the intake gear is freed |
| U03-U07 | Shut | After all three master alignments lock |

The terriers gate the tower vestibule only. Surface through routes and exit spawns always remain clear. The two blockers fill their streets from wall to wall, and the town stays one connected piece around them. The Change always fires while Cheryl is underground, so no ground can move under her feet. When Cheryl saves Calavero, the finale script takes her directly to a safe R02 spawn behind a fade. The curtain call keeps R02-R01-R00 and the other original surface streets available. The restored harbor covers R08 and surface service entrances close for the epilogue.

---

## 5. Act-by-Act Plot Progression

### Act 0 — Confined Opening: *"Just One Quiet Glass"* (Milestone 1 Vertical Slice)
- **Location:** `R00` (No. 4 Terrace — Aunt Margo's walled cliffside bungalow & patio).
- **Personal Stakes:** Cheryl (58) has just arrived to settle her late great-aunt Margo's cottage and take her first genuine vacation in twelve years. A warm, mischievous note from Aunt Margo on the table invites her to unlock the patio's stone **Garden Cold-Box**, pour a glass of her fabled **"1974 Moonshine"** (spiced quince cordial), and watch the tide roll in.
- **Tutorial Arc (3 natural multi-step puzzles):**
  1. Open the glass-lidded cold-box and watch the green 1974 bottle duck out of reach. Read Margo's letter under her heavy glass, then snip the fig vine snagging the laundry pulley with `pruning_shears` to bring down the small glass Margo kept for Cheryl (`PZL-001`).
  2. Fill the small glass at the terrace tap and set it in the cold-box's BALLAST saucer, where Margo's is too heavy and the empty one too light (`PZL-002`).
  3. Reach through the notch for the gleaming green bottle of 1974 Moonshine (`PZL-003`).
- **Inciting Event (The First Glimpse of Wrongness):** Just as Cheryl's fingers brush the bottle neck, a deep sub-bass **THRUM** rattles the terrace. Water in the bird bath briefly flows **uphill** into the spout, every iron hinge snaps due north with a magnetic *CLACK*, and the floor of the cold-box drops straight down a vertical pneumatic shaft! For three unforgettable seconds, Cheryl stares down into a vast subterranean gallery of spinning bronze gyroscopes and cold cyan light beams before an iron shutter slams shut—swallowing her bottle and her glass—while the tremor simultaneously snaps the rusted padlock off the walled garden's **outer terrace gate**, opening the steps down into Calavero!

### Act 1 — Wider City & First Descent: *"Pure Moonshine"* (Milestone 2)
- **Locations:** Surface Calavero (`R01`–`R07`) → First Underground Chambers (`U01`, `U02`).
- **Structure:** **Genuinely Nonlinear.** Cheryl steps out onto `R01` Upper Terraces, the camera pans down across the entire town to the sea, and she can walk to all 7 quarters without a single transition, encountering quirky symptoms (rippling puddles, magnetized barber scissors, slow clocks, barking terriers, burping fountains) and an eccentric cast who dismiss all of it.
- **Three Parallel Threads Open Simultaneously:**
  - **Thread 1A (Market & Bakery):** Trade favors across the Widow (`R01`), Damp Fisherman (`R07`), Argumentative Olive-Seller (`R02`), and **Tommaso** (`R02`) to earn the **Bakery Cellar Key** (`P1`) and keep the mysteriously magnetic **1866 Meridian Brass Weight**.
  - **Thread 1B (Conservatory):** Help **Signora Vera** (`R06`) prune and oil her jammed skylight crank (borrowing **Aldo's** oil can from `R05`) to unlock **One-Way Passage `P5`** onto `U01`'s Upper Mezzanine.
  - **Thread 1C (Bell-Tower Alley):** Deliver a postcard for the Stiff-Necked Postman (`R02`) → earn a damp-proof felt mat from the Laundry-Auntie (`R01`) to quiet the humming flagstone for the Dog-Walker → trade the Magnetic Barber's copper coil (`R05`) to **Nina** (`R04`) to open the Bell-Tower base & **One-Way Passage `P2`** into `U02`.
- **The First Descent:** Whichever passage (`P1`, `P5`, or `P2`) Cheryl enters first, the sudden sensory snap—from warm sunlit terracotta and mandolin music to cold basalt, glowing cyan beams, ticking 7/8 clockwork, and later seeing Aunt Margo's trapped bottle inside `U01`'s glass manifold—delivers the game's signature *"Whoa!"* moment.

### Act 2 — Deep Underground, Back-and-Forth & The Great City Change: *"Unplugging the Mediterranean"* (Milestone 3)
- **Locations:** Interweaving Surface (`R01`–`R07`) ↔ Deep Underground (`U01`–`U04`).
- **Goal:** On `U01`'s status board, Dr. Vane's emergency gauge reads **STRUCTURAL RESONANCE CRITICAL** and points Cheryl toward the **Sub-Harbor Control Gallery (`U04`)** to activate the **"Emergency Vent & Ballast Drop."**
- **Three Parallel Interlock Threads (Playable in Any Order):**
  1. **Optical Auxiliary Power (`PZL-201`):** Show Aldo (`R05`) an 1866 Meridian artifact to unlock the **Municipal Archive** (using the Postman's brass envelope code), obtain the **1866 Civic Sunlight Covenant**, lure away the Sunburnt Tourist, and out-bureaucrat **Inspector Corrado Bellini** in `R03` to retract the giant café awning—sending the first sunlight shaft down into `U03` to power the relays!
  2. **Telemetry Authorization (`PZL-202`):** Drop via `P5` onto `U01`'s Mezzanine to retrieve **Dr. Vane's Brass Telemetry Card** (and kick down the interior ladder) and slot it into `U04`.
  3. **Hydraulic Ballast Counterbalance (`PZL-203`):** Unlock `P3` (Clockmaker's Lane shortcut) from `U04`, place the **1866 Meridian Brass Weight** onto `U04`'s empty trim pan, AND help the Tavern-Keeper (`R07`) with Aldo's cork pads to get the Pier Bell clapper—waking the **Sleeping Ferryman** so Cheryl can pull the **Iron Tide-Pier Capstan**!
- **Act 2 Climax — THE GREAT CITY CHANGE (`PZL-204`):**
  Cheryl pulls the red **Emergency Vent & Ballast Drop Lever** in `U04` hoping to relieve pressure and stop the shaking. Instead, because the optical array is still unaligned and the intake gears are jammed, the machine slams into **Dry-Dock Calibration Lockdown**:
  - Massive counterweights drop with an earth-shaking boom; **Calavero Harbor drains 12 feet below low tide!**
  - The central **Mosaic Plaza** rises 3 feet on a hydraulic plinth (opening `P4`, cracking the South Steps).
  - The **Bell-Tower Oculus Shutter** grinds open; `P5` Conservatory Grate vacuum-seals shut.
  - Cold subterranean mist billows from every street grate, turning the sunlit coastal afternoon into an eerie copper-violet dusk while the town music shifts into a haunting minor-key dirge.
  - The sequence starts underground with the pressure surge. The first return to the surface, by any passage, completes the reveal with a harbor vista insert, then returns the camera to a clear arrival spawn.
  - Inspector Bellini ropes off the East Footbridge (`R02`↔`R07`) and blames Cheryl for *"tampering with civic masonry."* Locals react with absurd panic and misplaced theories.
  - Cheryl stares out over the tilted, mud-stranded fishing boats and thinks: *"Well. That was supposed to make the floor stop shaking, not unplug the Mediterranean."*

### Act 3 — Endgame, Saving Calavero & Unexpected Resolution: *"Last Call at High Tide"* (Milestone 4)
- **Locations:** All 16 locations (including newly exposed **`R08` Sea-Bed**, **`U05` Tidal Intake**, **`U06` Limestone Arch Vault**, and **`U07` Selenostat Core**).
- **Discovery:** Reading `U04`'s newly printed diagnostic scroll, Cheryl realizes the machine didn't break—it gave her a single **Dry-Dock Calibration Window** before tonight's Perigee King Tide hits. To unlock **`U07` (The Selenostat Core)** and achieve true Lunar Phase-Lock, she must complete **three parallel master alignments** across the transformed town and deepest caverns:
  1. **Complete the 3-Beam Lunar Optical Array (`PZL-301`):** Have Aldo repair the cracked Mosaic Plinth prism (`R03`); climb the newly opened Bell-Tower belfry and coordinate with **Nina** (`R04`) to aim Beam B; borrow **Signora Vera's** botanical sextant (`R06`) to angle Beam C; converge all three cyan beams inside `U03`!
  2. **Tune the Acoustic Resonance Baffles (`PZL-302`):** Read the post-Change 3-pitch chord pulsing from `R01`'s culvert & `R02`'s cistern; wave the **1866 Safety Exemption Stamp** at **Inspector Bellini** so he stiffly "accidentally drops" the confiscated **Municipal Tuning Spanner**; slide the three bronze baffles in `U02` into harmonic counter-phase!
  3. **Clear the Sluice & Balance the Foundation Arch (`PZL-303`):** Walk onto the eerie **Exposed Sea-Bed (`R08`)**, grab the `sluice_pin` uncovered by the ecstatic Damp Fisherman, enter **Passage `P6`** into `U05`, oil and unjam the intake turbine, and enter the awe-inspiring **`U06` Limestone Arch Vault**—reading Dr. Vane's poignant final letter beneath the roots of Calavero's fig trees before equalizing the three **Pneumatic Pressure Pillars** (`40 / 40 / 40 bar`).
- **Climax (`U07` — The Selenostat Core, `PZL-304`):**
  The grand bronze Iris Door opens into the spherical Core as the King Tide roars outside. Beneath the converging triple moonlight beams, Cheryl aligns the three concentric Vernier phase rings to match the live lunar readout and pulls the **Master Phase-Lock Lever**.
  - The 40-foot Foucault-Tidal Pendulum snaps into silent, majestic orbit.
  - Across Calavero, the harbor gently refills, the Mosaic Plinth settles flush into the stone, and the copper fog parts into a crisp, star-filled silver moonlit night. The King Tide is staged by the finale. Exploration and retries have no countdown.
- **Oblivious Aftermath & The Act 0 Twist Payoff:**
  - Cheryl rides the quiet maintenance lift up into a peacefully chattering nighttime Calavero (playable curtain-call stroll through `R02` → `R01` → `R00`).
  - Nobody has any idea she just saved their lives! Inspector Bellini boasts to the gazette about *"routine municipal tide-flushing"*; Tommaso credits Cheryl's *"calming aura"* for fixing his sourdough; Nina whispers that *"the mechanical whale went back to sleep"*; the Sunburnt Tourist calls it *"the best municipal dinner-theater in Europe."*
  - Tired, dusty, and quietly amused, Cheryl returns to **`R00` (No. 4 Terrace)**. She walks past the stone **Garden Cold-Box**—and hears a cheerful *CLUNK-HISS-DING!*
  - With subterranean pressure restored, **Pneumatic Dispatch Hatch #0** smoothly rises flush to the patio, presenting **Aunt Margo's gleaming 1974 Bottle of Moonshine**—completely unbroken, frostily chilled to a perfect 4°C by the deep brine-coolant pipes, wearing an 1866 Meridian brass calibration tag around its neck!
  - Taped to the bottom of the bottle is a tiny, waterproofed note in Aunt Margo's handwriting:
    > *"P.S. If the floor swallows it, give the big brass lever downstairs a tug. Love, M."*
  - Cheryl uncorks the bottle, pours a glowing amber glass, takes her seat on the west parapet overlooking the peacefully sleeping moonlit town, and raises a quiet toast to the Moon. **Roll Credits.**

---

## 6. Milestone Breakdown (Iterative Shippable Roadmap)

The [Act 0 build sheet](ACT-0.md) defines the Milestone 1 room, interactions and cutscene. The [Act 1 build sheet](ACT-1.md) defines Milestone 2.

Every milestone delivers a **complete, polished, playable, deployable build** on the web with clear boundaries for engineering, art, and QA.

| Milestone | Scope & Playable Experience | Locations Built | Puzzles & Systems Shipped | Quality Bar / Exit Criteria |
|---|---|---|---|---|
| **Milestone 1 — Vertical Slice (Act 0)** | Complete playable **No. 4 Terrace** opening from title screen through the Cold-Box drop & gate reveal, ending on a polished *"To Be Continued in Calavero..."* teaser card (removed in M2). | `R00` (1 room) | Core `384×216` 2.5D engine, Y-sorting, smooth camera, tile collisions, Interact/Examine/Inventory/Notebook UI, SPC700 WebAudio synth (`BGM_TERRACE`), `PZL-001` to `PZL-003`, Act 0 tremor cutscene & pixel overlays and particles. | Plays smoothly at 60fps in desktop & mobile browsers; full keyboard and click/tap support; zero console errors; passes automated Act 0 walkthrough test. |
| **Milestone 2 — Surface City & First Descent (Act 1)** | Full sunlit **Calavero** as one continuous scrolling town (`R01`–`R07` on a `96×72` map) with strolling townsfolk, cats and overlooks, surface cast and available Act 1 interactions, all three nonlinear Act 1 threads, and the dramatic **First Descent** into `U01` & `U02` via `P1`, `P2`, or `P5`. | `R00`–`R07`, `U01`, `U02` (10 locations on 4 maps) | Music zones, district banners, ambient walkers, persistent world state, migration of M1 saves, save/load (`localStorage`), full dialog system (silent Cheryl reactions), `BGM_CALAVERO`, `BGM_HARBOR`, `BGM_SELENOSTAT`, `PZL-101` to `PZL-103`, Passages `P1`, `P2` (1-way), `P5` (1-way). | All 3 Act 1 threads completable in any order; entering `U01` via `P5` or `U02` via `P2` before `P1` verified softlock-free via automated tests. The M1 end card is gone: finishing Act 1 plays a short closing moment and the town stays open. |
| **Milestone 3 — Deep Underground & The Great City Change (Act 2)** | Complete Act 2 back-and-forth exploration across `U01`–`U04`, Municipal Archive, Harbor Capstan, Awning showdown with Inspector Bellini, and the **Great City Change** world-overhaul event! | Adds `U03`, `U04`, `R08` (previewed) (12 playable locations + Post-Change palette and ground variants for `R00` and the city map) | Dynamic world-state layer swap (`cityPhase: changed`), Post-Change minor-key music variants, copper-dusk mist overlay, route blocking (`R02`↔`R07`, `R03`↔`R07`, `P5` seal) & route opening (`P3`, `P4`, `P6` preview), `PZL-201` to `PZL-204`, Post-Change NPC dialog set. | Triggering the Great City Change transforms the whole surface cleanly with zero visual glitches; post-Change surface detours and open underground exits verified in the M3 slice. |
| **Milestone 4 — Endgame, Finale & Polish (Act 3)** | Complete game from Start to Credits! Exposed Sea-Bed (`R08`), Tidal Intake (`U05`), Limestone Arch Vault (`U06`), Selenostat Core (`U07`), Epilogue curtain-call, and Aunt Margo's Moonshine payoff. | Makes `R08` playable and adds `U05`, `U06`, `U07` and the belfry (all **16 locations**, 10 maps) | `BGM_SEABED`, `BGM_DEEP_ARCH`, `BGM_CORE`, `BGM_MOONLIT_FINALE`, `PZL-301` to `PZL-304`, Phase-Lock climax sequence, Post-Ending NPC dialog & Epilogue stroll, Credits & Play-Again / Chapter Select. | Full end-to-end automated QA walkthrough (Start → Credits) passes; zero softlocks across all permutation tests; accessibility visual cues verified with audio muted. |

---

## 7. Engineering & UX Quick-Reference Contracts

- **Controls:** Arrows or WASD to move, Z to interact or confirm, and X for inventory. Click or tap routes to ground, entities and doors through pathfinding. Notebook and other secondary controls follow [Architecture](ARCHITECTURE.md#6-input-engineinputjs).
- **Interaction Paradigm:** Context-sensitive prompts identify the target and action. Equipped items use the same interaction input.
- **Cheryl's Field Notebook:** Automatically records active leads, sketches and diagrams, and Dr. Helena Vane's collected logs.
- **Save System:** Follow the versioned GameState and single autosave contract in [Architecture](ARCHITECTURE.md#3-gamestate-enginestatejs).
