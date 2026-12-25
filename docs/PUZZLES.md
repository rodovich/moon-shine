# MOONSHINE — Complete Puzzle Architecture, Dependency DAG & Softlock Proof

> This document specifies the puzzles across Acts 0–3, their items and progression flags, dependencies, reachability requirements, location and cast roles, and the 41-step QA walkthrough from Start to Credits.

---

## 1. Master State Flag & Item Registries

`R01` to `R08` are quarters of one continuous map, `calavero.city`. "Go to `R05`" means walk there, with no transition. Only `R00`, the belfry and the `U` chambers are separate maps. The [Act 1](ACT-1.md) and [Act 2](ACT-2.md) build sheets have every position. Location codes and short slugs below resolve using the [runtime ID rules](ARCHITECTURE.md#7-content-srcdata). The [Act 0](ACT-0.md) and [Act 1](ACT-1.md) build sheets supply those acts' positions, scripts and state changes. The [traversable edge table](GDD.md#43-traversable-edges) specifies door direction and access.

### 1.1 Inventory Items (26 Total — Every Item Has a Concrete Use)

| Item ID | Display Name | Source (Room / NPC) | Used On (Room / Target) | Consumed / Persistent | Post-Change Reachable? |
|---|---|---|---|---|---|
| `pruning_shears` | Rust-Spotted Pruning Shears | `R00` Fig planter | `R00` Trellis vine (`PZL-001`), `R01` Widow's snagging branch (`PZL-101`), `R06` Conservatory rosemary (`PZL-102`) | Persistent toolbelt | Yes (`R00` always open) |
| `coldbox_key` | Cold-Box Brass Key | `R00` Brass laundry pulley (`PZL-001`) | `R00` Cold-box padlock (`PZL-002`) | Consumed in Act 0 | N/A (Act 0 prereq) |
| `rubber_stopper` | Cider-Jug Rubber Stopper | `R00` Kitchen sill | `R00` Rainwater catch-basin drain (`PZL-002`) | Placed in `R00` | N/A (Act 0 prereq) |
| `watering_can` | Tin Watering Can | `R00` Beside fig tree | `R00` Terrace tap → Catch-basin (`PZL-002`) | Persistent, used only in R00 | N/A (Act 0 prereq) |
| `anise_breadcrumbs` | Jar of Anise Breadcrumbs | `R01` Pigeon-Hatted Widow (`PZL-101`) | `R07` Damp Fisherman (`PZL-101`) | Traded | Yes (`R01`, `R07` open) |
| `lead_sinker` | Heavy Lead Anchor-Sinker | `R07` Damp Fisherman (`PZL-101`) | `R02` Argumentative Olive-Seller (`PZL-101`) | Traded | Yes (`R02`, `R07` open) |
| `meridian_brass_weight` | 1866 Meridian 1kg Brass Weight | `R02` Argumentative Olive-Seller (`PZL-101`) | `R02` Tommaso (shown/returned to Cheryl), `R05` Aldo (optional alt proof), `U04` Trim Balance Pan (`PZL-203`) | Placed in `U04` (`PZL-203`) | Yes (Act 2 prereq) |
| `bakery_cellar_key` | Tommaso's Cellar Key | `R02` Tommaso (`PZL-101`) | `R02` Bakery Cellar door (`P1`) | Persistent key | Yes (`R02` open) |
| `oil_can` | Clockmaker's Penetrating Oil Can | `R05` Aldo Ferretti (`PZL-102`) | `R06` Conservatory skylight crank (`PZL-102`), `U05` Barnacle-seized intake gear (`PZL-303`) | Persistent toolbelt | Yes (`R05` open) |
| `auntie_postcard` | Misaddressed Terrace Postcard | `R02` Stiff-Necked Postman (`PZL-103`) | `R01` Gossiping Laundry-Auntie (`PZL-103`) | Delivered | Yes (`R01`, `R02` open) |
| `felt_mat` | Thick Rubberized Felt Mat | `R01` Gossiping Laundry-Auntie (`PZL-103`) | `R04` Humming flagstone (`PZL-103`) | Placed in `R04` | Yes (`R01`, `R04` open) |
| `copper_coil` | Salvaged Copper Induction Coil | `R05` Magnetic Barber (`PZL-103`) | `R04` Nina (`PZL-103`) | Given to Nina | Yes (`R04`, `R05` open) |
| `meridian_envelope` | Brass-Sealed 1866 Envelope *(Code: `1-8-6`)* | `R02` Stiff-Necked Postman (`PZL-103`/`PZL-201`) | `R05` Municipal Archive blueprint cabinet (`PZL-201`) | Persistent, code copied to Notebook | Yes (`R02`/`R05` open) |
| `meridian_gear_tooth` | Stamped 1866 Brass Gear-Tooth | `U01` Maintenance desk | `R05` Aldo Ferretti (alt proof for `archive_key`, `PZL-201`) | Kept / Shown | Yes (`U01` via `P1`) |
| `archive_key` | Municipal Archive Annex Key | `R05` Aldo Ferretti (`PZL-201`) | `R05` Municipal Archive door (`PZL-201`) | Persistent key | Yes (`R05` open) |
| `photo_map` | Annotated "Best Sea-View" Map | `R03` Sweaty Tile-Polisher (`PZL-201`) | `R03` Sunburnt Tourist (`PZL-201`) | Given to Tourist | Yes (`R03` open) |
| `sunlight_covenant` | 1866 Civic Sunlight Covenant | `R05` Municipal Archive cabinet (`PZL-201`) | `R03` Inspector Corrado Bellini (`PZL-201`) | Kept / Shown | Yes (`R05`, `R03` open) |
| `exemption_stamp` | 1866 Safety Exemption Stamp | `R05` Municipal Archive cabinet (`PZL-201`) | `R02` Inspector Corrado Bellini (`PZL-302`) | Kept / Shown | Yes (`R05`, `R02` open) |
| `telemetry_card` | Dr. Vane's Brass Telemetry Card | `U01` Upper Mezzanine via `P5` (`PZL-202`) | `U04` Control Gallery card slot (`PZL-202`) | Inserted in `U04` | **Required BEFORE Change!** |
| `cork_pads` | Stack of Horology Cork Pads | `R05` Aldo's workbench (`PZL-203`) | `R07` Nervous Tavern-Keeper (`PZL-203`) | Traded | Yes (`R05`, `R07` open) |
| `bell_clapper` | Cast-Bronze Harbor Bell Clapper | `R07` Nervous Tavern-Keeper (`PZL-203`) | `R07` Harbor Pier Bell (`PZL-203`) | Attached to Bell | Yes (`R07` open) |
| `cracked_prism` | Sheared Mosaic Prism Carrier | `R03` Raised Mosaic Plinth (`PZL-301`, post-Change) | `R05` Aldo Ferretti (`PZL-301`) | Replaced by `repaired_prism` | Post-Change item |
| `repaired_prism` | Repaired Calibration Prism | `R05` Aldo Ferretti (`PZL-301`, post-Change) | `R03` Raised Mosaic Plinth (`PZL-301`) | Installed in `R03` | Post-Change item |
| `botanical_sextant` | Vera's Brass Botanical Sextant | `R06` Signora Vera (`PZL-301`, post-Change) | `R06` Conservatory Zenith Mirror (`PZL-301`) | Kept / Reference | Post-Change item |
| `tuning_spanner` | Municipal Tuning Spanner | `R02` Inspector Bellini ("dropped", `PZL-302`, post-Change) | `U02` Three Resonance Baffles (`PZL-302`) | Persistent tool | Post-Change item |
| `sluice_pin` | Bronze Sluice Crank Pin | `R08` Exposed Sea-Bed driftwood (`PZL-303`, post-Change) | `U05` Tidal Intake Siphon gear (`PZL-303`) | Installed in `U05` | Post-Change item |

*(Note: 26 distinct interactive items—zero junk items, zero dead-end trinkets, every single item advances a concrete puzzle step!)*

### 1.2 Global Progression Flags
- **Act 0:** `margo_note_read`, `pulley_freed`, `watering_can_full`, `coldbox_padlock_open`, `basin_plugged`, `basin_filled`, `coldbox_unlatched`, `act0_complete`, `terrace_gate_open`
- **Act 1:** `widow_branch_cut`, `p1_bakery_open`, `p5_conservatory_open`, `u01_mezzanine_ladder_down`, `p2_tower_chute_open`, `u02_bulkhead_open`, `first_descent_seen`, `scale_settled`, `act1_complete`, plus the one-time reward flags in [ACT-1 section 8.2](ACT-1.md#82-flags)
- **Act 2:** `postman_delivered`, `aldo_named`, `archive_open`, `archive_cabinet_open`, `tourist_moved`, `awning_retracted`, `u03_door_open`, `act2_aux_power_on`, `act2_telemetry_on`, `p3_pipefitter_open`, `u04_u03_hatch_open`, `ferryman_awake`, `harbor_capstan_pulled`, `trim_weight_placed`, `act2_ballast_ready`
- **Act 3:** `beam_a_locked`, `beam_b_locked`, `beam_c_locked`, `act3_optical_locked`, `chord_observed`, `bellini_outsmarted`, `act3_acoustic_locked`, `sluice_gear_freed`, `pillars_equalized`, `act3_hydraulic_locked`, `core_iris_open`, `vernier_aligned`, `epilogue_moonshine_claimed`

### 1.3 Using items: one rule in three parts

Using the right item from the hand works everywhere, on the first try. What happens **without** it in hand depends only on where Cheryl is and what she is facing:

- **A. No. 4 Terrace teaches the Satchel.** Nothing helps itself: take the shears, stopper, can or key in hand and use it.
- **B. From Act 1 on, a lock, slot, machine or tool job takes what plainly belongs to it.** Examining it with the part in the satchel either puts it in (Annex gate, pier bell, plinth, zenith mirror, U02 baffles, U04 console and trim pan, U05 gear) or asks first with a gesture (`(Unlock the cellar)`, `(Snip the branch)`, `(Cut the vines)`, `(Oil the crank)`). The last pull or turn is always hers.
- **C. People, and props that are a puzzle to match, explain themselves first.** The first meeting only states the need. From then on, talking or examining offers what she carries as a silent gesture, with wrong ideas beside the right one (`offerItem` in `calavero/shared.js`). The flagstone, the terriers and the Dog-Walker count as one meeting, and so do the stools and the Tavern-Keeper. People she already knows (Aldo with the tooth or prism, Bellini at the barricade, the Fisherman with his boot) offer as soon as they have had their say.

An item that is only a wrong idea or a remark needs no gesture of its own. `tests/item-rule.test.js` lists every `use` outside the terrace and fails if a new one is not accounted for.

---

Authored scripts may also use local flags for pickups, one-time rewards and installed parts. Give a permanent reward or set its completion flag in the same script before returning control. Make duplicate attempts safe after an item has been spent. Recompute combined readiness checks when either input changes.

## 2. Structured Puzzle Specifications (Acts 0–3)

---

### ACT 0 — CONFINED OPENING (`R00`: No. 4 Terrace) [Milestone 1]

#### `PZL-001` — Aunt Margo's Note & The Laundry-Pulley Key
- **Trigger / Goal:** Cheryl arrives at No. 4 Terrace (`R00`) and wants to unlock Aunt Margo's stone Garden Cold-Box to enjoy a glass of 1974 Moonshine.
- **Locations / NPCs / Items:** `R00` only · No NPCs · `pruning_shears`, `coldbox_key`.
- **Multi-Step Solution:**
  1. Examine Aunt Margo's Welcome Note on the porch table (`margo_note_read = true`).
  2. Inspect the locked Garden Cold-Box (shows corroded brass padlock) and try the Brass Laundry Pulley (jammed halfway—key gleams on the far line, blocked by an overgrown fig vine).
  3. Pick up `pruning_shears` from the terracotta fig planter.
  4. Use `pruning_shears` on the tangled fig vine (`pulley_freed = true`).
  5. Pull the Brass Laundry Pulley → `coldbox_key` glides down into reach and enters inventory.
- **Clues / Signposting:** Aunt Margo's note literally hints *"I left the cold-box key somewhere the gulls couldn't swallow it—check the high wire."* Inspecting the jammed pulley triggers Cheryl's observation: *"A remarkably ambitious fig vine has wedged itself into the wheel."*
- **Flags Checked / Set:** Checks none → Sets `margo_note_read`, `pulley_freed`, inventory `pruning_shears`, `coldbox_key`.

#### `PZL-002` — The Dry Counterweight Catch-Basin
- **Trigger / Goal:** Release the Cold-Box's secondary hydraulic counterweight latch.
- **Locations / NPCs / Items:** `R00` only · No NPCs · `coldbox_key`, `rubber_stopper`, `watering_can`.
- **Multi-Step Solution:**
  1. Use `coldbox_key` on the Cold-Box padlock (`coldbox_padlock_open = true`). Lifting the lid fails—a brass plate reads *"BALLAST RELEASE"* with a visible copper pipe tracing straight across the paving stones to the dry ornamental Rainwater Catch-Basin.
  2. Pick up `rubber_stopper` (from the spare cider jug on the cottage kitchen sill) and `watering_can` (beside the fig tree).
  3. Use `watering_can` on the dripping Terrace Tap to fill it (`watering_can_full = true`).
  4. Use `rubber_stopper` on the Catch-Basin's open drain hole (`basin_plugged = true`). *(If player pours water before plugging, water drains out immediately with a humorous comment from Cheryl teaching cause-and-effect—tap is infinite!)*
  5. Pour filled `watering_can` into the plugged Catch-Basin (`basin_filled = true`) → the brass float-arm sinks under the weight → *CLACK!* Secondary latch releases (`coldbox_unlatched = true`).
- **Clues / Signposting:** Visible copper pipe runs directly on the ground tile layer from Cold-Box to Catch-Basin; examining the basin shows a dry float-arm and an open drain hole.
- **Flags Checked / Set:** Filling the plugged basin and unlocking the padlock work in either order. Recheck the latch when either prerequisite changes.

#### `PZL-003` — Opening the Cold-Box & The First Glimpse of Wrongness (Act 0 Climax)
- **Trigger / Goal:** Claim Aunt Margo's 1974 Moonshine!
- **Locations / NPCs / Items:** `R00` → opens gate to `R01`.
- **Multi-Step Solution:**
  1. Interact with the unlocked Garden Cold-Box.
  2. Scripted sequence plays: Cheryl opens the lid, sees the glowing emerald-glass bottle labeled *"MOONSHINE '74"*, reaches in—and a deep subterranean tremor shakes the terrace! Water in the basin surges briefly uphill; hinges snap north; the cold-box shelf plummets down Pneumatic Dispatch Hatch #0 revealing 3 seconds of spinning brass gyroscopes and cyan light beams before an iron shutter slams closed. Simultaneously, the tremor snaps the rusted chain off the walled garden's south iron gate (`terrace_gate_open = true`, `act0_complete = true`).
- **Clues / Signposting:** Unmissable visual & audio spectacle; Cheryl's Notebook automatically logs *"Investigate what on earth is humming beneath Calavero (and find my aunt's bottle)."*
- **Flags Checked / Set:** Checks `coldbox_unlatched` → Sets `act0_complete`, `terrace_gate_open`.

---

### ACT 1 — WIDER CITY & FIRST DESCENT (`R01`–`R07` → `U01`, `U02`) [Milestone 2]

> **NONLINEARITY:** All three Act 1 threads (`PZL-101`, `PZL-102`, `PZL-103`) are **simultaneously open and mutually independent** the moment Cheryl leaves `R00`!

#### `PZL-101` — The Haunted Brass Weight & Tommaso's Bakery Cellar *(Thread 1A → Opens `P1`)*
- **Trigger / Goal:** Open Tommaso's locked Bakery Cellar (`R02`), from which metallic humming and ozone drafts are leaking, and obtain the mysteriously magnetic 1866 Meridian Brass Weight.
- **Locations / NPCs / Items:** `R01` (Pigeon-Hatted Widow), `R02` (Tommaso, Argumentative Olive-Seller), `R07` (Damp Fisherman) · `pruning_shears`, `anise_breadcrumbs`, `lead_sinker`, `meridian_brass_weight`, `bakery_cellar_key`.
- **Multi-Step Solution:**
  1. Talk to **Tommaso** (`R02`): his sourdough scale is missing its 1 kg weight, and he refuses to unlock his cellar ("proprietary yeast microclimate!") until his dough batch is weighed.
  2. Talk to **Argumentative Olive-Seller** (`R02`): he has an antique 1 kg brass weight (`MERIDIAN 1866`) whose exposed steel calibration insert tugs toward Mosaic Plaza; he'll trade it for any non-magnetic 1 kg weight.
  3. Talk to **Damp Fisherman** (`R07`): he owns a heavy **Lead Anchor-Sinker** (`lead_sinker`), willing to swap it for a jar of the **Pigeon-Hatted Widow's** famous **Anise Breadcrumbs** (the only bait Calavero bream bite).
  4. Visit **Pigeon-Hatted Widow** (`R01`): a low fig branch is snagging her balcony clothesline. Snip it with `pruning_shears` (`widow_branch_cut = true`) → she gratefully gifts `anise_breadcrumbs`.
  5. Give `anise_breadcrumbs` to **Damp Fisherman** (`R07`) → receive `lead_sinker`.
  6. Trade `lead_sinker` to **Argumentative Olive-Seller** (`R02`) → receive `meridian_brass_weight`.
  7. Present `meridian_brass_weight` to **Tommaso** (`R02`): as he clears the counter to weigh his dough, he spots his *own* original weight tucked under the flour bin! Laughing, he hands Cheryl `bakery_cellar_key` to check the noisy cellar grate AND tells her to keep the weirdly stamped `meridian_brass_weight`.
  8. Unlock the Bakery Cellar door (`R02`) and lift the bolted service grate → **Passage `P1` OPENS** into `U01` (**The Pneumatic Relay Hall**)!
- **Clues / Signposting:** Tommaso points across the square toward the Olive-Seller; the Olive-Seller grouses about needing "plain dead lead like a fisherman uses"; the Fisherman pines aloud for "that Widow on Upper Terraces' anise crumbs."
- **Flags Checked / Set:** Checks `terrace_gate_open` → Sets `widow_branch_cut`, `scale_settled`, `p1_bakery_open`, `first_descent_seen` (on the first underground arrival, including U02).
- **If P1 was already opened from below:** the trade still runs and still ends in `scale_settled`. Tommaso skips the key, which would open nothing.

#### `PZL-102` — Signora Vera's Jammed Conservatory Skylight *(Thread 1B → Opens One-Way `P5`)*
- **Trigger / Goal:** Free the rusted skylight crank in `R06` Glass Conservatory to reveal and access **One-Way Passage `P5`** onto `U01`'s isolated Upper Mezzanine.
- **Locations / NPCs / Items:** `R05` (Aldo), `R06` (Signora Vera) · `pruning_shears`, `oil_can`.
- **Multi-Step Solution:**
  1. Visit `R06` Glass Conservatory: meet "The Botanist" (**Signora Vera**). Her domed skylight crank is choked by wild rosemary vines AND its iron spindle is rusted solid. Through the dusty glass root-cellar floor grating, Cheryl notices brass catwalks glittering far below!
  2. Use `pruning_shears` (from Act 0) on the overgrown rosemary vines wrapping the outer gear-box.
  3. Visit **Aldo** ("The Old Clockmaker") in `R05` Clockmaker's Lane: inspect his wall of synchronized slow clocks (all 4 min 12 sec behind) and talk to him—he gladly lends Cheryl his precision `oil_can` (*"Just don't drop it near the barber's magnets"*).
  4. Use `oil_can` on the Conservatory skylight crank (`R06`) and turn the crank!
  5. Sunlight pours through the dome; the Botanist introduces herself warmly as **Signora Vera** and unlocks the floor inspection grate (`p5_conservatory_open = true`).
  6. Drop down **ONE-WAY Passage `P5`** onto **`U01`'s Upper Mezzanine**! (Cheryl can kick down the folding service ladder to `U01`'s main floor—`u01_mezzanine_ladder_down = true`—as a separate, always available interaction. The card pickup and ladder work in either order.)
- **Clues / Signposting:** Examining the crank yields Cheryl's dry comment: *"Half jungle, half rust. I have shears for one and nothing slippery for the other."* The Gossiping Laundry-Auntie (`R01`) mentions the old clockmaker in `R05` keeps the finest machine oil in town.
- **Flags Checked / Set:** Checks `terrace_gate_open` → Sets `p5_conservatory_open`, `u01_mezzanine_ladder_down`, `first_descent_seen`.

#### `PZL-103` — The Humming Flagstone & Nina's Sea-Monster Detector *(Thread 1C → Opens One-Way `P2`)*
- **Trigger / Goal:** Get past the Suspicious Dog-Walker's terriers and earn **Nina's** trust in `R04` Bell-Tower Alley to access **One-Way Passage `P2`** (Counterweight Chute) into `U02`.
- **Locations / NPCs / Items:** `R01` (Gossiping Laundry-Auntie), `R02` (Stiff-Necked Postman), `R04` (Suspicious Dog-Walker, Nina), `R05` (Magnetic Barber) · `auntie_postcard`, `felt_mat`, `meridian_envelope`, `copper_coil`.
- **Multi-Step Solution:**
  1. Cross the `R04` piazza toward the tower: the **Suspicious Dog-Walker's** three terriers refuse to step over a visibly vibrating flagstone, blocking the narrow steps up to the tower forecourt. The piazza and the long alley down to the market and plaza stay open.
  2. Talk to **Stiff-Necked Postman** (`R02`): his back hurts from climbing the Upper Terraces stairs; he asks Cheryl to drop off `auntie_postcard` to the **Gossiping Laundry-Auntie** (`R01`).
  3. Deliver `auntie_postcard` to **Gossiping Laundry-Auntie** (`R01`) → she sends down a thick damp-proof `felt_mat` on her pulley line in thanks. *(Returning to the Postman also earns `meridian_envelope`, used in `PZL-201`!)*
  4. Lay `felt_mat` over the vibrating flagstone in `R04` → vibration dampens → the three terriers trot off to lie in the sun, clearing the steps!
  5. Talk to "The Bell-Tower Girl" (**Nina**) guarding the tower vestibule door: she won't let anyone near her "sea-monster listening post" unless Cheryl brings a real copper resonator coil.
  6. Visit **Magnetic Barber** (`R05`): his old wall radio/clipper coil keeps yanking his scissors sideways; he happily hands Cheryl `copper_coil` just to be rid of it.
  7. Give `copper_coil` to **Nina** (`R04`) → her tin-can detector locks onto a booming subterranean mechanical rhythm! Delighted, she introduces herself as **Nina** and unlocks the Bell-Tower base vestibule, revealing **ONE-WAY Passage `P2` (The Counterweight Chute)** (`p2_tower_chute_open = true`)!
  8. Slide down `P2` into the locked east alcove of **`U02` (Acoustic Dampener Gallery)** → immediately pull the manual **Bulkhead Release Lever** (`u02_bulkhead_open = true`), permanently linking `U02` ↔ `U01` and opening the corridor south-east to **`U04`**!
- **Clues / Signposting:** Dog-Walker complains *"A thick pad over that dreadful stone would settle their paws!"* Barber's shop window visually shows scissors clattering toward a glowing copper box on his shelf.
- **Flags Checked / Set:** Checks `terrace_gate_open` → Sets `postman_delivered`, `p2_tower_chute_open`, `u02_bulkhead_open`, `first_descent_seen`.

---

### ACT 2 — DEEP UNDERGROUND, BACK-AND-FORTH & THE GREAT CITY CHANGE [Milestone 3]

> **NONLINEARITY:** Once Cheryl reaches `U01` (via ANY of `P1`, `P5`, or `P2`), Dr. Vane's Emergency Status Board displays **three independent interlocks** needed to operate `U04`'s Emergency Vent & Ballast Drop (`PZL-201`, `PZL-202`, `PZL-203`), with parallel leads. The envelope requires only the postcard delivery, telemetry requires P5, ballast requires the weight trade, and U04 installation requires access via P2. These shared prerequisites apply regardless of which interlock Cheryl pursues first.

#### `PZL-201` — The 1866 Archive, Bellini's Awning & Optical Shaft A *(Thread 2A → `act2_aux_power_on`)*
- **Trigger / Goal:** Energize the Auxiliary Optical Power Relay in `U03` by retracting the giant café shade-awning covering `R03` Mosaic Plaza.
- **Locations / NPCs / Items:** `R02` (Postman), `R03` (Inspector Bellini, Overheated Waiter, Sunburnt Tourist, Sweaty Tile-Polisher), `R05` (Aldo, Municipal Archive), `U01`, `U03` · `meridian_brass_weight` *or* `meridian_gear_tooth`, `meridian_envelope`, `archive_key`, `photo_map`, `sunlight_covenant`, `exemption_stamp`.
- **Multi-Step Solution:**
  1. Inside `U01`, turn the manual pressure wheel on the south door (`u03_door_open = true`) to enter **`U03` (Optical Prism Vault)** and inspect the dark Shaft A light-well (signposting that something directly above Mosaic Plaza blocks the light). Pick up `meridian_gear_tooth` from `U01`'s maintenance desk (if Cheryl doesn't already hold `meridian_brass_weight`).
  2. Show `meridian_brass_weight` OR `meridian_gear_tooth` to **Aldo** (`R05`): he recognizes his great-grandfather's 1866 Meridian stamp, introduces himself as **Aldo Ferretti** (`aldo_named = true`), and hands Cheryl `archive_key` to the **Municipal Records Annex (`R05`)**.
  3. Unlock the Archive (`R05`, `archive_open = true`). Open the locked blueprint cabinet using the 3-digit dial code `1-8-6` printed inside `meridian_envelope` (obtained from the Stiff-Necked Postman in `R02` after delivering `auntie_postcard`!) → acquire:
     - **Selenostat Blueprint Map** (added permanently to Cheryl's Notebook!)
     - `sunlight_covenant` (*1866 Civic Sunlight Covenant*)
     - `exemption_stamp` (*1866 Safety Exemption Stamp* — saved for Act 3!)
  4. In `R03` Mosaic Plaza, talk to the **Sweaty Tile-Polisher** (who hates the awning shadowing his wax) → he hands Cheryl `photo_map` (*"Best Sea-View Photo Spot — Upper Terraces"*). Give `photo_map` to the **Sunburnt Tourist** sitting under the awning (`tourist_moved = true`) → he joyfully trots off to `R01`!
  5. Present `sunlight_covenant` to **Inspector Corrado Bellini** (`R03`) → horrified by a genuine breach of Municipal Code Section 4-B, he orders the **Overheated Café Waiter** to crank back the striped awning (`awning_retracted = true`)!
  6. Return to **`U03` (Optical Prism Vault)**: bright skylight now beams down Optical Shaft A! Rotate Gimbal Mirror A one click so the beam strikes the **Selenium Auxiliary Power Relay** → **Auxiliary Power turns GREEN (`act2_aux_power_on = true`)!**
- **Clues / Signposting:** `U03` plaque reads *"SHAFT A: MOSAIC COMPASS — OBSTRUCTED."* Overheated Waiter says *"Only Inspector Bellini can override the Civic Comfort Ordinance—unless you've got an older municipal bylaw!"*
- **Flags Checked / Set:** Checks `first_descent_seen` → Sets `aldo_named`, `archive_open`, `archive_cabinet_open`, `tourist_moved`, `awning_retracted`, `u03_door_open`, `act2_aux_power_on`.
- The Postman always offers his delivery reward on the next eligible interaction. Inspecting the envelope copies its three printed digits to the Notebook, and using it at the cabinet opens three digit choices (0-9) in sequence. A wrong code gives feedback and leaves the next attempt available. Offer the gear tooth even after Cheryl installs the weight. Bellini can point out the Tourist blocking the awning crank's sweep, and accepts the covenant once that bench is clear. Daylight holds through this puzzle.

#### `PZL-202` — Dr. Vane's Telemetry Card *(Thread 2B → `act2_telemetry_on`)*
- **Trigger / Goal:** Retrieve Dr. Vane's Brass Telemetry Card from `U01`'s isolated Upper Mezzanine and insert it into `U04`'s Control Gallery console.
- **Locations / NPCs / Items:** `R06` → `P5` → `U01` Mezzanine → `U04` · `telemetry_card`.
- **Multi-Step Solution:**
  1. Complete `PZL-102` (Conservatory skylight crank) and drop via **One-Way Passage `P5`** onto `U01`'s Upper Mezzanine.
  2. Pick up `telemetry_card` from the Mezzanine relay lectern, read **Dr. Vane's Log #1**, and kick down the folding service ladder (`u01_mezzanine_ladder_down = true`) so the Mezzanine is permanently accessible from `U01` floor thereafter.
  3. Reach `U04` (via `P2` → `U02` → `U04`) and insert `telemetry_card` into the Control Gallery slot → **Telemetry Authorization turns GREEN (`act2_telemetry_on = true`)!**
- **Clues / Signposting:** Looking up from `U01` floor, a gleaming brass card visibly glints on the Mezzanine railing directly beneath the Conservatory glass grate overhead.
- **Flags Checked / Set:** Checks `p5_conservatory_open`, `u02_bulkhead_open` → Sets `act2_telemetry_on`.

#### `PZL-203` — The Pipefitter's Shortcut, Trim Weight & Harbor Capstan Clutch *(Thread 2C → `act2_ballast_ready`)*
- **Trigger / Goal:** Unlock the `P3` surface shortcut, restore `U04`'s missing 1 kg trim balance weight, and disengage the surface Harbor Capstan clutch so the hydraulic counterweights can release.
- **Locations / NPCs / Items:** `R05` (Aldo), `R07` (Nervous Tavern-Keeper, Sleeping Ferryman, Harbor Capstan), `U02`, `U04` · `meridian_brass_weight`, `cork_pads`, `bell_clapper`.
- **Multi-Step Solution:**
  1. Enter **`U04` (Hydraulic Counterweight Shaft)** from `U02` (opened via `P2` in `PZL-103`). Immediately unbolt two interior hatches:
     - North-west wheel hatch (`u04_u03_hatch_open = true`, connecting `U04` ↔ `U03`).
     - West stone stair deadbolt (`p3_pipefitter_open = true`, opening **Bidirectional Passage `P3`** up to `R05` Clockmaker's Lane!).
  2. Place `meridian_brass_weight` (from `PZL-101`) onto the empty brass **Trim Balance Pan** labeled *"1.00 KG MERIDIAN"* (`trim_weight_placed = true`).
  3. Inspect `U04`'s Hydraulic Clutch Gauge: reads *"SURFACE SLUICE CLUTCH ENGAGED — PIER CAPSTAN."*
  4. In `R07` Harbor Quay, the **Sleeping Ferryman** is snoozing directly against the **Iron Tide-Pier Capstan** lever. The Harbor Pier Bell beside him is missing its clapper!
  5. Talk to the **Nervous Tavern-Keeper** (`R07`): he confesses he hid the clapper behind the bar to stop tourists ringing it, and his nerves are shot because his barstools keep vibrating across the floor.
  6. Pick up `cork_pads` from **Aldo's** horology bench (`R05`, in a tray marked "Free vibration pads") and give them to the **Nervous Tavern-Keeper** (`R07`) → his stools fall blessedly silent, and he hands over `bell_clapper`!
  7. Attach `bell_clapper` to the **Harbor Pier Bell** (`R07`) and ring it → **Sleeping Ferryman** snaps awake, squints at his watch, mutters *"Too early for the 6:15,"* and wanders over to the Tavern patio (`ferryman_awake = true`).
  8. Pull the **Iron Tide-Pier Capstan** (`R07`, `harbor_capstan_pulled = true`) → deep metallic clunk echoes beneath the pier! Combined with `trim_weight_placed`, **Hydraulic Ballast Interlock turns GREEN (`act2_ballast_ready = true`)!**
- **Clues / Signposting:** `U04`'s Trim Pan has the exact circular silhouette and *"1.00 KG MERIDIAN"* engraving matching `meridian_brass_weight`. The Tavern-Keeper glances nervously at the brass rod poking out behind his bar while complaining about rattling stools.
- **Flags Checked / Set:** Checks `u02_bulkhead_open` (for `U04`) → Sets `p3_pipefitter_open`, `u04_u03_hatch_open`, `trim_weight_placed`, `ferryman_awake`, `harbor_capstan_pulled`, `act2_ballast_ready`.
- The U03 hatch and P3 deadbolt are independent shortcuts with unconditional releases on the U04 side. The bell's visible swing and the Ferryman stepping aside show the successful chime. The ferryman stays clear of the capstan. Readiness requires both the capstan and installed weight, whichever happens first.

#### `PZL-204` — The Emergency Vent & Ballast Drop *(Act 2 Climax → THE GREAT CITY CHANGE!)*
- **Trigger / Goal:** Pull the red **Emergency Vent & Ballast Drop Lever** in `U04` to relieve structural pressure.
- **Locations / NPCs / Items:** `U04` → Global world state transformation (`cityPhase = changed`).
- **Multi-Step Solution:**
  1. Verify all three interlock lamps in `U04` Control Gallery are GREEN (`act2_aux_power_on`, `act2_telemetry_on`, `act2_ballast_ready`).
  2. Pull the red **Emergency Vent & Ballast Drop Lever**!
  3. **Great City Change Sequence (`cityPhase = changed`):**
     - Counterweights plunge; water roars out of Calavero Harbor, draining it 12 feet (`R08` Exposed Sea-Bed & `P6` Sluice Gate OPEN!).
     - `R03` Mosaic Plinth rises 3 ft (`P4` Plinth Crawl-Hatch OPENS; `R03`↔`R07` South Steps crack & CLOSE).
     - All of this happens on the one city map: rows 58–71 swap from bay to sea-bed, and two solid blockers fill their streets from wall to wall.
     - `R04` Upper Belfry Shutter cranks open; `R02`↔`R07` East Footbridge barricaded by Inspector Bellini; `P5` Conservatory Grate vacuum-seals SHUT.
     - `U04`→`U05` lower ladder unlocks; `U04` printer spits out the **Dry-Dock Calibration Checklist** explaining the three Act 3 alignments needed before King Tide.
     - Surface sky/palette shifts to copper-violet dusk; mist rises from grates; music switches to minor-key Post-Change variants; all 17 NPCs switch to dramatic Post-Change states!
- **Flags Checked / Set:** Checks `act2_aux_power_on`, `act2_telemetry_on`, `act2_ballast_ready` → Sets `cityPhase` to `changed`.
- The lever's blocked response names each missing interlock beside its lamp. The M3 standalone slice shows the exposed seabed and sluice in the reveal, with an explicit preview boundary at the R07 sea-wall and U04 lower ladder. M4 makes those edges traversable when their rooms are present.

---

### ACT 3 — ENDGAME, SAVING CALAVERO & UNEXPECTED RESOLUTION [Milestone 4]

> **NONLINEARITY:** All three Act 3 Master Alignment threads (`PZL-301`, `PZL-302`, `PZL-303`) are **100% parallel and playable in ANY order** across the transformed city and deepest underground!

#### `PZL-301` — Converging the Three-Beam Lunar Optical Array *(Thread 3A → `act3_optical_locked`)*
- **Trigger / Goal:** Align all three surface optical shafts (`R03`, `R04`, `R06`) and converge their lunar beams onto the Selenium Phase Comparator in `U03`.
- **Locations / NPCs / Items:** `R03` (Mosaic Plinth), `R04` (Upper Belfry, Nina), `R05` (Aldo Ferretti), `R06` (Signora Vera, Conservatory Dome), `U03` (via `P4`) · `cracked_prism`, `repaired_prism`, `botanical_sextant`.
- **Multi-Step Solution:**
  1. **Beam A (`R03` + `R05`):** Inspect the newly raised Mosaic Plinth (`R03`) and remove `cracked_prism` (sheared during elevation). Bring `cracked_prism` to **Aldo Ferretti** (`R05`) → Aldo lovingly re-brazes the mount on his grandfather's lathe and returns `repaired_prism`. Install `repaired_prism` in `R03` Plinth → **Beam A locks sharp cyan (`beam_a_locked = true`)!**
  2. **Beam B (`R04`):** Climb the newly opened **Bell-Tower Belfry** (a small lantern room reached from the `R04` vestibule, beside the P2 chute). Rotate the Azimuth Collimator Mirror while **Nina** shouts directions from the alley below (*"Two clicks seaward! Hold it—bullseye!"*) — visually reinforced by a bright cyan targeting crosshair aligning over the harbor horizon → **Beam B locks sharp cyan (`beam_b_locked = true`)!**
  3. **Beam C (`R06`):** Speak with **Signora Vera** in the misty Glass Conservatory (`R06`). She lends Cheryl her `botanical_sextant` and reports tonight's lunar declination: **`34° SW`** (recorded in Notebook). Set the Conservatory zenith mirror dial to `34° SW` → **Beam C locks sharp cyan (`beam_c_locked = true`)!**
  4. **Converge in `U03`:** Drop through newly opened **Passage `P4`** (`R03` Plinth Hatch) into `U03`. Turn floor gimbal reflectors B (East) and C (West) onto their brass floor receivers, which pass all three vivid cyan beams on to the **Selenium Phase Comparator** → **OPTICAL LOCK GREEN (`act3_optical_locked = true`)!**
- **Clues / Signposting:** `U03` Comparator explicitly shows 3 indicator lamps (`A: PLAZA`, `B: BEACON`, `C: DOME`) turning green one by one as each surface shaft locks.
- **Flags Checked / Set:** Checks phase `changed` → Sets `beam_a_locked`, `beam_b_locked`, `beam_c_locked`, `act3_optical_locked`.
- **Controls:** In Act 2, Mirror A has unaligned and auxiliary detents. Engrave the beam's two target marks beside the lever and have the relay visibly respond at the auxiliary detent when the awning is open. The Change advances Mirror A to the lunar track, whose factory stop centres A on the comparator once the repaired prism is installed. In the belfry, start the mirror at detent 1 of 4, ordered landward to seaward. Nina's persistent caption and a sight mark identify detent 3. Vera's choice lists `28 DEG SW`, `34 DEG SW`, `40 DEG SW` and opens when the sextant is used. In U03, each B/C gimbal offers `West`, `Center`, `East`, starting at West for B and East for C. The beam lands on the engraved floor tick that the stop is named for. The brass receiver, whose score line leads to the comparator, is on the East tick for B and the West tick for C. Evaluate optical completion after any surface or gimbal change. Correct detents latch independently. Require all three working surface shafts and both gimbals on their receivers for the system lock.

#### `PZL-302` — Out-Bureaucratizing Bellini & Tuning the Acoustic Baffles *(Thread 3B → `act3_acoustic_locked`)*
- **Trigger / Goal:** Recover the confiscated Municipal Tuning Spanner from Inspector Bellini and tune `U02`'s three colossal bronze resonance baffles to cancel structural vibration.
- **Locations / NPCs / Items:** `R01` (Humming Culvert), `R02` (Whispering Cistern, Inspector Bellini), `U02` · `exemption_stamp`, `tuning_spanner`.
- **Multi-Step Solution:**
  1. **Deduce the Surface Chord (`R01` and `R02`):** The mist-streaming culvert in `R01` gives `LOW III` and `HIGH = LOW + 1`. The valve plate at the Whispering Cistern in `R02` reads `THREE VOICES SUM TO VIII. NO TWO ALIKE.` Each clue is on a sign, in the narration and in the Notebook (`chord_observed = true` once both are heard), but nothing states the answer: `III + MID + IV = VIII`, so MID is `I`.
  2. **Out-Bureaucrat Inspector Bellini (`R02`):** Near the barricaded East Footbridge, Bellini brandishes a heavy bronze spanner he confiscated from the Cistern grate (*"Unauthorized municipal hardware!"*). Present `exemption_stamp` (*1866 Safety Exemption Stamp*, acquired in `PZL-201` from `R05` Archive!). Bellini inspects the embossed municipal seal, mutters *"Clause 12-G... emergency citizen maintenance..."*, stares dramatically at the sky, and "accidentally drops" `tuning_spanner` right at Cheryl's boots (`bellini_outsmarted = true`).
  3. **Tune the Three Baffles (`U02`):** Enter `U02` (**Acoustic Dampener Gallery**) and use `tuning_spanner` on the three giant bronze tuning-fork rails:
     - **Baffle I (Bass):** Set to notch **`III`**
     - **Baffle II (Tenor):** Set to notch **`I`**
     - **Baffle III (Treble):** Set to notch **`IV`**
     - Red vibration arcs flatten into a serene cyan wave → **ACOUSTIC LOCK GREEN (`act3_acoustic_locked = true`)!**
- **Clues / Signposting:** Fully accessible without sound via the signs over both landmarks, the Notebook, and the live Harmonic Sum gauge in `U02` (`SUM: VI`, or `SUM: VI / VIII` once the cistern's valve plate has been read).
- **Flags Checked / Set:** Checks phase `changed`, `archive_cabinet_open` → Sets `chord_observed`, `bellini_outsmarted`, `act3_acoustic_locked`.
- **Controls:** Each rail shows its pitch label (LOW/MID/HIGH) and four numbered stops, I-IV. Using the spanner opens that rail's four choices and Cancel. Store one position per rail, starting at I/II/III. A plate explains that the recorded pitch's notch cancels that pitch. Check the complete tuple after each adjustment and latch the bank on success. Bellini's dropped spanner stays at a walkable public-side pickup point until collected.

#### `PZL-303` — The Drained Sea-Bed, Sluice Turbine & Limestone Arch Pillars *(Thread 3C → `act3_hydraulic_locked`)*
- **Trigger / Goal:** Traverse the drained harbor seabed, unjam the tidal intake turbine in `U05`, and equalize the three giant Pneumatic Pressure Pillars in `U06`.
- **Locations / NPCs / Items:** `R07`, `R08` (Damp Fisherman), `U05` (via `P6`), `U06` · `sluice_pin`, `oil_can`.
- **Multi-Step Solution:**
  1. Walk down the seawall steps from `R07` onto **`R08` (The Exposed Sea-Bed)** (reachable via `R05` Clockmaker's Lane!). Talk to the thrilled **Damp Fisherman**, who finally retrieved his lost tackle box and shoved aside a waterlogged timber—exposing `sluice_pin` glinting in the mud. Pick up `sluice_pin`.
  2. Enter **Passage `P6`** (Submerged Sluice Arch) into **`U05` (Tidal Intake Siphon)**. Apply `oil_can` (from Act 1) to the salt-crusted turbine axle, insert `sluice_pin`, and crank the gear wheel → turbine paddles align smoothly into neutral (`sluice_gear_freed = true`), opening the service passage west into **`U06`**!
  3. Enter **`U06` (The Limestone Arch Vault)**: read **Dr. Helena Vane's Final Log** pinned to the center pillar (learning why Calavero must never panic).
  4. **Equalize the Three Pressure Pillars (Mathematical Logic Puzzle):**
     - Current pressures: **`Pillar A = 70 bar`**, **`Pillar B = 10 bar`**, **`Pillar C = 40 bar`** (Target from 1866 Blueprint: **`40 / 40 / 40 bar`**).
     - Three cross-bleed valves (plus an instant **"Reset to 70/10/40"** chain):
       * `Valve L`: `A - 20`, `B + 10`, `C + 10`
       * `Valve M`: `A + 10`, `B - 20`, `C + 10`
       * `Valve R`: `A + 10`, `B + 10`, `C - 20`
     - **Solution (3 pulls in ANY order):** Pull **`Valve L` twice** and **`Valve R` once**:
       * Start: `(70, 10, 40)` → `L`: `(50, 20, 50)` → `L`: `(30, 30, 60)` → `R`: **`(40, 40, 40)`**!
     - Glowing stress-fractures across the hollow limestone arch dim to safe blue-gray → **HYDRAULIC LOCK GREEN (`act3_hydraulic_locked = true`)!**
- **Clues / Signposting:** Blueprint in Cheryl's Notebook explicitly states *"Target Arch Equilibrium: 40 / 40 / 40 bar."* Each valve has engraved `-20 / +10 / +10` directional brass arrows.
- **Flags Checked / Set:** Checks phase `changed` → Sets `sluice_gear_freed`, `pillars_equalized`, `act3_hydraulic_locked`.
- **Controls:** Label gauges A/B/C and display all three numeric pressures after each turn. Each valve uses an atomic three-value integer update with bounds 0-120 bar. An out-of-range proposal leaves all readings unchanged and lights a limit warning. The reset chain writes all three starting readings. Lock the valves and reset chain when all readings reach 40. The sum stays 120, and reset always restores the solvable start until completion.

#### `PZL-304` — The Selenostat Core: Lunar Phase-Lock & Epilogue Payoff *(Act 3 Climax & Finale)*
- **Trigger / Goal:** Open `U07` (**The Selenostat Core**), lock the oscillating 40-foot Foucault-Tidal Pendulum into lunar phase, save Calavero, and walk home to No. 4 Terrace.
- **Locations / NPCs / Items:** `U03` → `U07` → Epilogue `R02` → `R01` → `R00`.
- **Multi-Step Solution:**
  1. With `act3_optical_locked`, `act3_acoustic_locked`, and `act3_hydraulic_locked` all TRUE, the grand bronze **Iris Door** between `U03` and **`U07` (The Selenostat Core)** opens (`core_iris_open = true`).
  2. Step up to the central **Master Phase-Lock Console** beneath the converging moonbeams and set the three concentric Vernier rings to synthesize the live readings from all three systems:
     - **Outer Ring (Optical Declination):** **`34° SW`**
     - **Middle Ring (Acoustic Triad):** **`III-I-IV`**
     - **Inner Ring (Hydraulic Equilibrium):** **`40 BAR`**
  3. All three beams fuse into a dazzling white-gold crosshair over the pendulum bob (`vernier_aligned = true`). Pull the **Master Phase-Lock Lever**!
  4. **Climax & Epilogue (`cityPhase = saved`):**
     - The pendulum snaps into serene harmonic orbit; harbor refills peacefully; Mosaic Plinth lowers flush; copper mist vanishes into a silver starlit night.
     - Cheryl rides the quiet Pneumatic Maintenance Lift up into `R02` Market Square for an optional curtain-call stroll past blissfully oblivious townsfolk (`R02` → `R01` → `R00`).
     - In `R00` (No. 4 Terrace), interact with the **Garden Cold-Box**: *CLUNK-HISS-DING!* Pneumatic Dispatch Hatch #0 smoothly elevates **Aunt Margo's unbroken, frostily chilled 1974 Bottle of Moonshine** (with an 1866 brass tag & Aunt Margo's cheeky P.S. note underneath)! (`epilogue_moonshine_claimed = true` → **Roll Credits!**)
- **Clues / Signposting:** All three Vernier ring values are simultaneously projected in glowing cyan directly onto the floor compass around the console AND logged in Cheryl's Notebook.
- **Controls:** Interacting with the console offers Outer, Middle, Inner and Leave. Each ring opens a choice with three labeled detents. Outer uses `28 DEG SW / 34 DEG SW / 40 DEG SW`, Middle uses `I-III-IV / III-I-IV / IV-I-III`, and Inner uses `30 BAR / 40 BAR / 50 BAR`. Start each at its first detent. Keep the live readings and selected values labeled separately. Recheck all three selected values after each adjustment or when the lever is used. The blocked lever names any ring that still disagrees. Iris access remains open while experimenting because completed master alignments latch.
- **Flags Checked / Set:** Checks `act3_optical_locked`, `act3_acoustic_locked`, `act3_hydraulic_locked` → Sets `core_iris_open`, `vernier_aligned`, `epilogue_moonshine_claimed`; phase becomes `saved`.

---

## 3. Complete Dependency DAG (Proving Tight Act 0 & True Nonlinearity in Acts 1–3)

```
================================================================================
ACT 0 — TIGHT LINEAR TUTORIAL ARC (Milestone 1)
================================================================================
[START: R00] ──► PZL-001 (Shears + Pulley Key)
                      │
                      ▼
                 PZL-002 (Padlock + Stopper + Watering Can)
                      │
                      ▼
                 PZL-003 (Cold-Box Drops Bottle / Terrace Gate Opens)
                      │
======================╪=========================================================
ACT 1 — 3 PARALLEL INDEPENDENT THREADS OPEN IMMEDIATELY (Milestone 2)
======================╪=========================================================
        ┌─────────────┼─────────────────────────────┐
        ▼             ▼                             ▼
 [THREAD 1A]     [THREAD 1B]                   [THREAD 1C]
 PZL-101         PZL-102                       PZL-103
 Widow→Fisher→   Aldo Oil + Shears→            Postman→Auntie→Felt Mat→
 Olive→Tommaso   Vera Conservatory             Dogs + Barber Coil→Nina
   │       │          │                             │       │
   │       ▼          ▼                             │       ▼
   │    [P1 OPEN]  [P5 1-WAY OPEN]                  │   [P2 1-WAY OPEN]
   │    (to U01)   (to U01 Mezzanine)               │   (to U02→Bulkhead→U01 & U04)
   │       │          │                             │       │
   │       └────┬─────┘                             │       │
   │            ▼                                   │       │
   │      [FIRST DESCENT: U01]                      │       │
   │     (meridian_gear_tooth)                      │       │
   │            │                                   │       │
===╪============╪===================================╪=======╪===================
ACT 2 — 3 PARALLEL INDEPENDENT INTERLOCK THREADS (Milestone 3)
===╪============╪===================================╪=======╪===================
   │            ├──────────────────────┐            │       │
   │            ▼                      ▼            ▼       │
   │     [THREAD 2A: PZL-201]    [THREAD 2B]    (Envelope)  │
   │     Aldo→Archive (code)     PZL-202            │       │
   │     →Covenant+Stamp         P5→U01 Mezz        │       │
   │     →Tourist+Bellini        →telemetry_card    │       │
   │     →Retract Awning         →Slot in U04       │       │
   │     →U03 Mirror A                 │            │       │
   │            │                      │            │       │
   │            │   ┌──────────────────┼────────────┘       │
   │            │   │                  │                    │
   ▼            │   │                  ▼                    ▼
 (Brass Weight) │   │       [act2_telemetry_on]     [THREAD 2C: PZL-203]
   └────────────┼───┼──────────────────────────────► U04 Trim Pan + Unbolt P3
                │   │                                + Cork Pads→Tavern→Bell
                │   │                                →Ferryman→Harbor Capstan
                ▼   │                                       │
      [act2_aux_power_on]                                   ▼
                │                                  [act2_ballast_ready]
                └──────────────────┬────────────────────────┘
                                   ▼
                     PZL-204 (U04 EMERGENCY LEVER)
                    ╔═════════════════════════════╗
                    ║   THE GREAT CITY CHANGE!!   ║
                    ║  (cityPhase = changed)      ║
                    ╚══════════════╤══════════════╝
===================================╪============================================
ACT 3 — 3 PARALLEL INDEPENDENT MASTER ALIGNMENT THREADS (Milestone 4)
===================================╪============================================
        ┌──────────────────────────┼──────────────────────────┐
        ▼                          ▼                          ▼
 [THREAD 3A: PZL-301]       [THREAD 3B: PZL-302]       [THREAD 3C: PZL-303]
 • R03 Cracked Prism→Aldo   • R01/R02 Observe Chord    • R08 Exposed Sea-Bed
   →Beam A                    (III - I - IV)             (Fisher→sluice_pin)
 • R04 Belfry + Nina        • R02 Exemption Stamp      • P6→U05 Oil + Pin→
   →Beam B                    →Bellini drops Spanner     Free Intake Turbine
 • R06 Vera Sextant (34°SW) • U02 Tune 3 Baffles       • U06 Arch Vault Pillars
   →Beam C                    (III / I / IV)             (L, L, R → 40/40/40)
 • P4→U03 Converge Beams           │                          │
        │                          │                          │
        ▼                          ▼                          ▼
 [act3_optical_locked]     [act3_acoustic_locked]     [act3_hydraulic_locked]
        └──────────────────────────┼──────────────────────────┘
                                   ▼
                     PZL-304 (U07 SELENOSTAT CORE)
                     Vernier Rings (34°SW / III-I-IV / 40)
                     → Pull Master Phase-Lock Lever
                                   │
                                   ▼
               [EPILOGUE: R02 → R01 → R00 Cold-Box Payoff → FIN]
```

**Nonlinearity Verification:**
- **Act 1:** 3 parallel threads (`1A`, `1B`, `1C`) open immediately; player can discover the underground through **3 different entrances** (`P1`, `P5`, or `P2`) in any order.
- **Act 2:** 3 parallel interlock threads (`2A`, `2B`, `2C`) open simultaneously across surface & underground; the Act 1 inputs and entry to U04 are shared prerequisites as described above.
- **Act 3:** 3 parallel master alignment threads (`3A`, `3B`, `3C`) open simultaneously; player can fix Optical, Acoustic, and Hydraulic systems in any order.

---

## 4. Reachability and State Invariants

The [edge table](GDD.md#43-traversable-edges) and the requirements below establish reachability in the design. The surface, U01 and U02 layouts have also been run through the game's own collision and pathfinding code, with the results in [ACT-1 section 13](ACT-1.md#13-reachability). Built content and save/load still need intent-driven verification.

**Topology of the continuous town.** Joining the quarters removes seven maps' worth of doors, so these rules now carry the proof:

1. In the normal phase the town is one connected area with several loops. Only the tower forecourt is closed off, by the terriers.
2. Three streets reach the waterfront. The Change shuts the footbridge and the South Steps completely. The Clockmaker Stairs never close, so the quay and sea-bed always connect to the rest.
3. The bay is solid until the Change and only the seawall steps lead into it. Pilings stop Cheryl stepping between the pier deck and the mud.
4. Every surface arrival (R00, P1, P3, P4, P6 and the finale) is in that same connected area in every phase where it is open.
5. The Change fires in U04, so Cheryl is never standing on a tile that turns solid.
6. Ambient walkers are not solid and NPCs with lines stand still, so no crowd can pen her in.

| Case | Required path and invariant |
|---|---|
| P2 with P1 locked | Spawn in the U02 east alcove. A permanent floor arrow and sign point to the manual lever inside the alcove. Its interaction has no item, flag or phase requirement and opens both the alcove bulkhead and the U02-U01 door. Walk to U01 main floor, push P1's crash bar, then climb into R02. |
| P5 with P1 locked | Spawn on the U01 mezzanine, with the ladder release and card both reachable from the landing. The release has no prerequisites. It makes the ladder traversable in both directions for the rest of the game. Descend to the main floor, push P1's crash bar, then climb into R02. |
| Either drop with P1 already open | Follow the same path and use the open ladder exit. Repeated releases preserve the open state. |
| Leaving R00 | The gate stays open for good once the Act 0 cutscene ends. An M1 save made at the end card is migrated so that it resumes with a free camera. |
| P1 crash bar | The U01 approach and interaction point are outside the locked door collision. The bar mechanically releases both the cellar door and service grate in one interaction, sets `p1_bakery_open`, and needs no key, NPC permission, alternate latch or phase check. The R02 arrival spawns on the public side. Opening from below leaves Tommaso's scale trade available. |
| Change and P5 | The lever requires installed telemetry. The card is available only from the mezzanine and using it in U04 requires leaving that landing, so the ladder must already be down. Dr. Vane's log stays reachable by the ladder. P5 closes in the changed variant and the ladder flag persists. |
| Change and surface detours | R07 and R08 remain reachable along R02-Cistern Stair-R05-Clockmaker Stairs-R07-seawall steps-R08 after both direct quay routes close. Bellini stands beside the barricade on the public R02 side. U04-U02-U01 remains usable. P4 reaches U03 even if an optional internal hatch is still closed, and P6 reaches U05. U06 joins the reachable component when the intake clears, and U07 joins after the three locks. |
| Post-Change inventory | The required oil can persists. Opening the cabinet grants the exemption stamp and blueprint together with the covenant. Archive, NPCs, mirror surfaces and the acquired clues remain reachable through the surviving routes. No endgame source uses the sealed P5 entrance. |
| Finale | The phase change, lift arrival and save boundary complete within one script. The saved-phase spawn is on the R02-R01-R00 component. The cold-box interaction replays the curtain-call ending if the epilogue has already been claimed. |

The first-descent presentation runs on the first underground arrival (U01 main, U01 mezzanine or U02 alcove). Each version ends on its arrival side, with the latch, ladder and exits usable. The bottle reveal runs separately when the manifold is visible from U01 main floor. The M2 U02 build must pass the P2 escape case without U04 or P3 present.

### Audit cases for QA

- Test all six entrance orders, opening both drops before using P1 from the surface on some runs. In the runs with P2 or P5 first, return with the crash bar before obtaining the cellar key. Save/reload after each release, then finish the weight trade.
- After reaching the surface, finish each Act 1 thread in isolation and with interleaved steps. Try the Act 2 interlocks in all six finish orders once U04 is reachable. Include opening P1 from below, showing the gear tooth after installing the weight, and pulling the capstan before placing the weight.
- Try the Change lever with each interlock absent in turn. After it fires, check every accessible room against the edge table and finish the three Act 3 threads in all six orders. Cover the post-Change return to the mezzanine and a run with closed optional hatches. After saving, walk the epilogue route with audio muted.
- Try premature uses and wrong choices, including pouring without a stopper, handling the crank with only one repair, entering a wrong cabinet code, attempting to pull blocked levers and resetting an unsolved pressure arrangement. Confirm that consumables stay available until a valid use, and that retries, saves and revisits preserve progress.

## 5. Location & Cast Utilization Matrix (Proving Zero Filler)

| Location | Primary Puzzles & Role | NPCs Stationed |
|---|---|---|
| `R00` | `PZL-001`, `PZL-002`, `PZL-003` (Act 0), Epilogue Payoff | *(Solo Cheryl space)* |
| `R01` | `PZL-101` (Widow branch), `PZL-103` (Laundry-Auntie), `PZL-302` (Culvert chord) | Pigeon-Hatted Widow, Gossiping Laundry-Auntie *(+ Tourist post-PZL-201)* |
| `R02` | `PZL-101` (Tommaso, Olive-Seller, `P1`), `PZL-103` (Postman), `PZL-302` (Cistern chord, Bellini spanner) | Tommaso, Argumentative Olive-Seller, Stiff-Necked Postman, Inspector Bellini *(post-Change)* |
| `R03` | `PZL-201` (Awning, Tourist, Bellini), `PZL-301` (Plinth prism, `P4`) | Inspector Bellini *(pre-Change)*, Overheated Waiter, Sweaty Tile-Polisher, Sunburnt Tourist |
| `R04` | `PZL-103` (Dog-Walker, Nina, `P2`), `PZL-301` (Belfry Azimuth Mirror + Nina) | Nina, Suspicious Dog-Walker |
| `R05` | `PZL-102` (Aldo oil), `PZL-103` (Barber coil), `PZL-201` (Archive), `PZL-203` (`P3`, cork pads), `PZL-301` (Prism repair) | Aldo Ferretti, Magnetic Barber |
| `R06` | `PZL-102` (Skylight crank, `P5`), `PZL-301` (Vera sextant & Beam C) | Signora Vera |
| `R07` | `PZL-101` (Fisherman sinker), `PZL-203` (Tavern clapper, Ferryman, Capstan) | Damp Fisherman *(pre-Change)*, Sleeping Ferryman, Nervous Tavern-Keeper |
| `R08` | `PZL-303` (Drained seabed, `sluice_pin`, `P6`) | Damp Fisherman *(post-Change)* |
| `U01` | First Descent, `P1`/`P5`, trapped Moonshine visual hook, `meridian_gear_tooth`, `telemetry_card` (`PZL-202`) | *(Dr. Vane Log #1)* |
| `U02` | `P2` landing, bulkhead release (`PZL-103`), 3 Bronze Acoustic Baffles (`PZL-302`) | *(Dr. Vane Log #2)* |
| `U03` | `PZL-201` (Mirror A aux power), `P4` hatch, `PZL-301` (3-Beam Convergence), Iris Door | *(Dr. Vane Log #3)* |
| `U04` | `P3` unlock, `PZL-202` card slot, `PZL-203` trim weight, `PZL-204` **Great City Change Lever** | *(Dr. Vane Emergency Printer)* |
| `U05` | `P6` entrance, `PZL-303` (Oil & Pin intake turbine) | *(Tidal Siphon logs)* |
| `U06` | `PZL-303` (40/40/40 Pressure Pillars), Emotional heart (fig roots + Dr. Vane's Final Log) | *(Dr. Vane Final Log)* |
| `U07` | `PZL-304` (Selenostat Core Foucault Pendulum, Vernier Phase-Lock, Finale Lift) | *(Climax Finale)* |

Every single one of the **16 locations**, **5 named NPCs**, **12 unnamed NPCs**, and **26 items** has a gameplay role, a clue, or a story payoff.

---

## 6. QA Automation Walkthrough Table (Start → Credits)

Arrows between `R01` and `R08` are walks across the city map. They cause no room event, no fade and no autosave of their own; scripts and map changes save.

Designed so automated end-to-end test scripts (e.g., `node --test`) can execute the exact canonical golden path and verify every state flag and milestone boundary.

| Step | Milestone | Room | Action / Command | Expected Result / Flags Set |
|---|---|---|---|---|
| 01 | M1 (Act 0) | `R00` | `EXAMINE porch_table_note` | `margo_note_read = true` |
| 02 | M1 (Act 0) | `R00` | `PICKUP pruning_shears` (fig planter) | Inventory += `pruning_shears` |
| 03 | M1 (Act 0) | `R00` | `USE pruning_shears ON trellis_vine` → `INTERACT laundry_pulley` | `pulley_freed = true`; Inventory += `coldbox_key` |
| 04 | M1 (Act 0) | `R00` | `USE coldbox_key ON coldbox_padlock` | `coldbox_padlock_open = true` |
| 05 | M1 (Act 0) | `R00` | `PICKUP rubber_stopper` (sill) → `PICKUP watering_can` (fig tree) | Inventory += `rubber_stopper`, `watering_can` |
| 06 | M1 (Act 0) | `R00` | `USE watering_can ON terrace_tap` → `USE rubber_stopper ON basin_drain` → `USE watering_can ON catch_basin` | Basin plugged and filled, latch released, can empty and retained, stopper installed |
| 07 | M1 (Act 0) | `R00` | `INTERACT garden_coldbox` | Bottle swallowed, gate revealed, `act0_complete` and `terrace_gate_open` set. M1 shows its end card. Continue step 08 in M2 or later. |
| 08 | M2 (Act 1) | `R00→R01` | Walk south through open terrace gate into `R01` | Enter `calavero.city` (`BGM_CALAVERO`); arrival pan over the town, once |
| 09 | M2 (Act 1) | `R01` | `USE pruning_shears ON widow_branch` → `TALK widow` | `widow_branch_cut = true`; Inventory += `anise_breadcrumbs` |
| 10 | M2 (Act 1) | `R01→R02` | `TALK tommaso` → `TALK olive_seller` → `TALK postman` | Learn scale problem; Inventory += `auntie_postcard` |
| 11 | M2 (Act 1) | `R02→R01` | `USE auntie_postcard ON laundry_auntie` | `postman_delivered = true`; Inventory += `felt_mat` |
| 12 | M2 (Act 1) | `R01→R02` | `TALK postman` | Inventory += `meridian_envelope` (code `1-8-6`) |
| 13 | M2 (Act 1) | `R02→R07` | Walk south via East Footbridge; `USE anise_breadcrumbs ON damp_fisherman` | Inventory += `lead_sinker`; music zone changes to `BGM_HARBOR` |
| 14 | M2 (Act 1) | `R07→R02` | `USE lead_sinker ON olive_seller` → `USE meridian_brass_weight ON tommaso` | Inventory += `meridian_brass_weight`, `bakery_cellar_key` |
| 15 | M2 (Act 1) | `R02→U01` | `USE bakery_cellar_key ON cellar_door` → descend `P1` into `U01` → `PICKUP meridian_gear_tooth` (desk) | `p1_bakery_open = true`, `first_descent_seen = true` (`BGM_SELENOSTAT`); Inventory += `meridian_gear_tooth` |
| 16 | M2 (Act 1) | `U01→R02→R05` | Climb `P1` to `R02` → west to `R05`; `TALK aldo` (inspect clocks) → `TALK magnetic_barber` | Inventory += `oil_can`, `copper_coil` |
| 17 | M2 (Act 1) | `R05→R06` | `USE pruning_shears ON conservatory_vines` → `USE oil_can ON skylight_crank` → `INTERACT skylight_crank` | `p5_conservatory_open = true`; Signora Vera named |
| 18 | M2 (Act 1) | `R06→U01` | Drop down **One-Way `P5`** onto `U01` Mezzanine; `PICKUP telemetry_card` → `INTERACT mezzanine_ladder` | Inventory += `telemetry_card`; `u01_mezzanine_ladder_down = true` |
| 19 | M2 (Act 1) | `U01→R02→R04` | Exit `P1` → go to `R04`; `USE felt_mat ON humming_flagstone` → `USE copper_coil ON nina` | Terriers clear; Nina named; `p2_tower_chute_open = true`; all three threads done, so `act1_complete = true` |
| 20 | M2 (Act 1) | `R04→U02` | Slide down **One-Way `P2`** into `U02` East Alcove; `INTERACT bulkhead_lever` | `u02_bulkhead_open = true`; U01 return path open. The M2 build ends here with the town still open. |
| 21 | M3 (Act 2) | `U02→U04` | Enter `U04`; `INTERACT p3_deadbolt` → `INTERACT u03_hatch` → `USE telemetry_card ON control_slot` → `USE meridian_brass_weight ON trim_pan` | `p3_pipefitter_open`, `u04_u03_hatch_open`, `act2_telemetry_on`, `trim_weight_placed = true` |
| 22 | M3 (Act 2) | `U04→R05` | Exit **Passage `P3`** to `R05`; `USE meridian_gear_tooth ON aldo` → `PICKUP cork_pads` from available bench stock | `aldo_named = true`; Inventory += `archive_key`, `cork_pads` |
| 23 | M3 (Act 2) | `R05` | `USE archive_key ON archive_door` → `USE meridian_envelope ON blueprint_cabinet` (enter `1-8-6`) | `archive_open`, `archive_cabinet_open = true`; Inventory += `sunlight_covenant`, `exemption_stamp`; Notebook += Selenostat Map |
| 24 | M3 (Act 2) | `R05→R07` | `USE cork_pads ON tavern_keeper` → `USE bell_clapper ON pier_bell` → `INTERACT pier_bell` → `INTERACT harbor_capstan` | `ferryman_awake`, `harbor_capstan_pulled`, `act2_ballast_ready = true` |
| 25 | M3 (Act 2) | `R07→R03` | `TALK tile_polisher` → `USE photo_map ON sunburnt_tourist` → `USE sunlight_covenant ON bellini` | `tourist_moved`, `awning_retracted = true` |
| 26 | M3 (Act 2) | `R03→R02→U01→U03` | Descend `P1` → `INTERACT u03_valve` → enter `U03` → `INTERACT mirror_a` (align Beam A) | `u03_door_open`, `act2_aux_power_on = true` |
| 27 | M3 (Act 2) | `U03→U04` | Cross to `U04`; `INTERACT emergency_ballast_lever` | **GREAT CITY CHANGE!** `cityPhase = changed` (`R08`, `P4`, `P6` open; `R02↔R07`, `R03↔R07`, `P5` closed; palette & music shift) |
| 28 | M4 (Act 3) | `U04→U03→R03` | Exit newly opened **`P4`** to `R03` Mosaic Plinth; watch the first-return harbor reveal, then `PICKUP cracked_prism` | Arrival stays on the accessible side of the plinth. Inventory += `cracked_prism`. |
| 29 | M4 (Act 3) | `R03→R02→R05` | `USE cracked_prism ON aldo` | Inventory -= `cracked_prism`, += `repaired_prism` |
| 30 | M4 (Act 3) | `R05→R02→R03` | `USE repaired_prism ON mosaic_plinth` | `beam_a_locked = true` |
| 31 | M4 (Act 3) | `R03→R04` | Climb open Bell-Tower Belfry; `INTERACT azimuth_mirror` and choose detent 3 | `beam_b_locked = true` |
| 32 | M4 (Act 3) | `R04→R01→R06` | `TALK vera` (receive `botanical_sextant`, note `34° SW`) → `USE botanical_sextant ON zenith_mirror` (set `34° SW`) | `beam_c_locked = true` |
| 33 | M4 (Act 3) | `R06→R02→R03→U03` | Descend via `P4` into `U03`; choose Center for `mirror_b` and `mirror_c` | `act3_optical_locked = true` |
| 34 | M4 (Act 3) | `U03→R03→R02` | Climb `P4` → `R02`; `EXAMINE whispering_cistern` → `USE exemption_stamp ON bellini` → `PICKUP tuning_spanner` | `chord_observed = true` (`III-I-IV`), `bellini_outsmarted = true`; Inventory += `tuning_spanner` |
| 35 | M4 (Act 3) | `R02→U01→U02` | Descend `P1` → east to `U02`; `USE tuning_spanner ON baffle_1` (`III`), `baffle_2` (`I`), `baffle_3` (`IV`) | `act3_acoustic_locked = true` |
| 36 | M4 (Act 3) | `U02→U04→R05→R07→R08` | Exit `P3` → south through `R05` to `R07` → descend onto drained `R08`; `TALK damp_fisherman` → `PICKUP sluice_pin` | Inventory += `sluice_pin` |
| 37 | M4 (Act 3) | `R08→U05` | Enter **`P6`** Sluice Arch into `U05`; `USE oil_can ON intake_gear` → `USE sluice_pin ON intake_gear` → `INTERACT intake_gear` | `sluice_gear_freed = true` |
| 38 | M4 (Act 3) | `U05→U06` | Enter `U06`; `EXAMINE vane_final_log` → `INTERACT valve_L` → `INTERACT valve_L` → `INTERACT valve_R` | Pressures `(70,10,40)→(40,40,40)`; `pillars_equalized`, `act3_hydraulic_locked = true` |
| 39 | M4 (Act 3) | `U06→U05→U04→U03→U07` | Pass through open bronze Iris Door into **`U07` Selenostat Core** | `core_iris_open = true` (`BGM_CORE`) |
| 40 | M4 (Act 3) | `U07` | Set Vernier Console: `Outer = 34° SW`, `Middle = III-I-IV`, `Inner = 40 BAR` → `INTERACT master_phaselock_lever` | `vernier_aligned`, `cityPhase = saved`! Climax cutscene; Calavero restored! |
| 41 | M4 (Epilogue) | `R02→R01→R00` | Optional curtain-call chats with oblivious locals → walk home to `R00` → `INTERACT garden_coldbox` | Chilled 1974 Moonshine & Aunt Margo's P.S. note emerge! `epilogue_moonshine_claimed = true` → **CREDITS!** |
