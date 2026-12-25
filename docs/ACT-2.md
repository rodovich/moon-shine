# Act 2 build sheet - the surface, the Great City Change, and how they join

**This document spoils all of Act 2 and the first look at Act 3.** It covers Calavero during Act 2, what the Change does to it, and the links to the rooms below. [ACT-2-UNDERGROUND](ACT-2-UNDERGROUND.md) has the layouts, entities and scripts of `U03` and `U04`. [ACT-1](ACT-1.md) has the town as it was, and [Puzzles](PUZZLES.md) has the design.

Contents: [1 The act in brief](#1-the-act-in-brief) - [2 PZL-201 on the surface](#2-pzl-201-on-the-surface) - [3 PZL-203 on the surface](#3-pzl-203-on-the-surface) - [4 Items](#4-items) - [5 Flags](#5-flags) - [6 Notebook](#6-notebook) - [7 The changed town](#7-the-changed-town) - [8 The Surface Reveal](#8-the-surface-reveal) - [9 Who says what](#9-who-says-what) - [10 For art and audio](#10-for-art-and-audio) - [11 Ready for M4](#11-ready-for-m4) - [12 Tests](#12-tests)

**Conventions.** Tiles are `(column, row)` from the top left of the 96x72 city map, starting at 0. The foot position in a tile is `[16*c+8, 16*r+8]`. Rects are pixels. Ranges are inclusive. Slugs without a zone are `calavero.` for flags, items and scripts, and `calavero.city.` for entities and doors.

## 1. The act in brief

The Emergency Lever in `U04` needs three lamps, in any order:

| Lamp | Below | Above |
| --- | --- | --- |
| AUX POWER (`PZL-201`) | Mirror A in `U03` at the auxiliary stop | The plaza awning rolled back |
| TELEMETRY (`PZL-202`) | Dr. Vane's card in the `U04` console | Nothing |
| BALLAST (`PZL-203`) | The brass weight on the `U04` trim pan | The pier capstan pulled |

Where a lamp has two halves, either may come first. Whatever sets a half runs `selenostat.act2.check_aux_power` or `selenostat.act2.check_ballast`, which lights the lamp once both hold. The lever then runs the Great City Change (`PZL-204`), which sets `cityPhase` to `changed` for good.

## 2. PZL-201 on the surface

1. **Aldo** (15,31) recognizes the Meridian stamp on the brass weight, the gear tooth or the envelope. Showing it or just talking to him while carrying it both work. He gives his name and `archive_key`. This needs `first_descent_seen`. Before that he says the stamp is familiar, and no more. The oil can is lent in the same conversation if it has not been already, so recognition can never hide it.
2. **The archive gate** (`archive_door`) takes the key, in hand or straight from the satchel. The gate goes, and `archive_cabinet` stands in the same doorway.
3. **The cabinet** has three dials, each a choice of 0 to 9. The code is 1-8-6, stamped in the envelope. Without the envelope Cheryl does not guess. A wrong code is only reported after the third digit, costs nothing, and can be tried again. The cabinet never supplies the code itself (issue 61): the envelope has to be read.
   Inside, first, are two drawings, which open as the close-up `two_sheets` (`src/engine/two-sheets.js`): a town plan, and a linen tracing drawn from below. Arrows or the brass tabs slide the tracing, and Z or its loose corner flips it. Flipped and square on the plan, it locks, and a section of the hollow sea-arch opens under the shafts.
   - **Stepping back** (Esc or `Step back`) solves nothing and uses nothing up. The cabinet stays open, `note.archive` stays an open lead, and looking again goes straight back to the sheets.
   - **Aligned** sets `blueprint_aligned`. Cheryl has two lines over the drawing, tying the stools, the clocks and the humming stone to the machine in the arch. Only then, as a beat of their own, come `sunlight_covenant` and `safety_exemption`.
   - **Afterwards** the cabinet shows the aligned sheets again whenever it is looked at.
4. **The Tile-Polisher** (75,42) gives `photo_map` the first time they talk.
5. **The Tourist** takes the map, trots off and is next seen at the Upper Terraces overlook (45,8). This clears the sweep of the awning crank.
6. **Bellini** (81,36) refuses the Covenant while the bench is occupied, and the item stays in hand. Once it is clear, Section 4-B defeats him. Reaching for the crank does the same as talking to him. The Covenant is shown, never handed over.

The awning entity is hidden from then on, and the quartz medallion, bench, crank, waiter and polisher all have new lines.

## 3. PZL-203 on the surface

1. **Cork pads** are in a tray on Aldo's workbench (`clock_bench`), free from the start. If the Tavern-Keeper has already complained about the stools, Aldo offers them himself.
2. **The Tavern-Keeper** (28,51) swaps them for `bell_clapper`.
3. **The pier bell** (66,64) takes the clapper. Ringing it is a separate interaction.
4. **The Ferryman** wakes ("Too early for the 6:15"), walks up the pier and is next seen on the tavern patio (25,55).
5. **The capstan** (64,65) can then be pulled.

None of this depends on the archive or on `PZL-201`.

**An old dead end, closed.** Cheryl can put the weight on its pan before Tommaso has seen it, which used to leave his job open for ever. He now says that he has found his own weight, and settles `scale_settled` before or after the Change.

## 4. Items

| Item | Prompt name | From | Used on | After |
| --- | --- | --- | --- | --- |
| `archive_key` | Archive key | Aldo | `archive_door` | Kept |
| `sunlight_covenant` | Sunlight Covenant | `archive_cabinet` | Bellini | Kept |
| `safety_exemption` | Exemption stamp | `archive_cabinet` | Bellini in `PZL-302` | Kept |
| `photo_map` | Photo map | Tile-Polisher | Tourist | Given |
| `cork_pads` | Cork pads | `clock_bench` or Aldo | Tavern-Keeper | Given |
| `bell_clapper` | Bell clapper | Tavern-Keeper | `pier_bell` | Fitted |

`safety_exemption` is the item that [Puzzles](PUZZLES.md) calls `exemption_stamp`. Together with Act 1 there are 19 carried items, and `Use ITEM on NAME` fits the prompt for all of them on every target in the city, `U01` to `U04`.

## 5. Flags

| Flag | Set by |
| --- | --- |
| `aldo_named` | Aldo recognizing the stamp |
| `archive_open`, `archive_cabinet_open` | The key, and the code 1-8-6 |
| `blueprint_aligned` | The two sheets lined up |
| `cabinet_misdialed` | A wrong digit. Cleared before the script ends |
| `photo_map_given`, `tourist_moved` | The polisher, and the tourist taking the map |
| `awning_retracted` | Bellini's defeat |
| `cork_pads_taken`, `clapper_given`, `bell_clapper_fitted` | Each step of section 3 |
| `ferryman_awake`, `harbor_capstan_pulled` | The bell, and the capstan |
| `changed_reveal_seen` | The Surface Reveal, on its first step |
| `bellini_blamed_her` | His first outburst after the Change |

Some earlier notes used short names for flags that the code spells differently. The code is right:

| Short name | Flag |
| --- | --- |
| `p3_unbolted` | `selenostat.p3_pipefitter_open` |
| `capstan_pulled` | `calavero.harbor_capstan_pulled` |
| `telemetry_installed` | `selenostat.act2_telemetry_on` |

## 6. Notebook

`note.archive`, `note.awning`, `note.tourist`, `note.stools` and `note.bell` are Act 2 leads, and each is ticked off by the step it describes. `note.blueprint` records the arch, the three systems and the 40 / 40 / 40 bar target from the drawings.

Four leads for Act 3 come from the Surface Reveal, and also from the people and objects concerned: `note.plinth` (beam A), `note.belfry` (beams B and C), `note.chord` (the forks) and `note.seabed` (`P6`).

## 7. The changed town

`rooms/city.js` has `variants.changed` with its own ground, entities, doors, triggers, spawns and music. Anything marked `when: BEFORE_CHANGE` is left out of the changed room altogether, and each quarter's `changedEntities` are added.

### 7.1 Ground

`CITY_GROUND_CHANGED` differs from `CITY_GROUND` in the South Steps (row 48) and from row 58 down. The seawall steps carry on to row 60, and the silt reaches from about column 36 to column 90. New tiles are `harbor_silt`, `barnacle_rock` (solid) and `pier_piling` (solid).

### 7.2 Routes

| Route | After the Change |
| --- | --- |
| East Footbridge, Market to Quay | **Shut.** `footbridge_barricade` spans the deck at `[912, 704, 64, 16]` |
| South Steps, Plaza to Quay | **Shut.** Rubble and `cracked_steps` at `[1248, 768, 128, 16]` |
| Clockmaker's Stairs, Lane to Quay | Open. The only way down to the Quay and the sea-bed |
| Seawall steps, Quay to sea-bed | **New.** Columns 46-49 |
| `P1` bakery cellar, `P2` tower chute | As before |
| `P3` lane drain and `U04` | Two-way once `U04`'s deadbolt is drawn, in either phase |
| `P4` plinth hatch and `U03` | **New.** Two-way, always open |
| `P5` conservatory grate | **Sealed.** No offer to climb down |
| `P6` sluice arch | Seen and described. A door in M4 |

| Door | Rect | To | When |
| --- | --- | --- | --- |
| `calavero.city.p3_door` | `[80, 656, 16, 16]` | `selenostat.u04` `from_p3` | `selenostat.p3_pipefitter_open` |
| `selenostat.u04.p3_door` | `[0, 304, 16, 32]` | `calavero.city` `from_p3` | `selenostat.p3_pipefitter_open`. Pushing it draws the deadbolt |
| `calavero.city.p4_door` | `[1232, 624, 16, 16]` | `selenostat.u03` `from_p4` | Changed phase |
| `selenostat.u03.p4_door` | `[352, 32, 32, 16]` | `calavero.city` `from_p4` | Changed phase |

City spawns: `from_p3` (7,41), `from_p4` [1236, 664] and, in the changed phase, `from_p6` (76,61).

### 7.3 New entities

| Entity | Where | Notes |
| --- | --- | --- |
| `footbridge_barricade` | (57-60,44) | Solid. Answers from both sides |
| `mosaic_plinth` | (78-79,38-40) | Solid. With the two `mosaic_plinth_corner_*` entities and the `P4` door it makes a block of three by three |
| `cracked_steps` | (78-85,48) | Solid. The rubble is in the tiles |
| `tower_shutter` | Drawn in the belfry, examined from (88,10) | The clue for beam B |
| `sluice_arch` | (76-77,59) | Solid. `P6` |
| `skiff_bella_fortuna`, `skiff_pier_aground`, `skiff_east_aground` | (51,64), (70,62), (84,64) | Solid |
| `tackle_box` | (74,65) | Solid, beside the Fisherman |

Four residents move: Bellini to (57,38) above the barricade, the Fisherman to (72,65) on the sea-bed, and the Tourist and Ferryman where Act 2 already left them. The strollers stay indoors. Cats and pigeons do not care.

## 8. The Surface Reveal

`calavero.changed_reveal` runs from a trigger the size of the map, so it plays on the first return by any passage: `P1`, `P3` or `P4`. The camera shows the town, the barricade, the plinth and then the drained bay from pier to steps. It sets its flag first, returns the camera and gives the four Act 3 leads.

> Well. That was supposed to make the floor stop shaking, not unplug the Mediterranean.
>
> When the next King Tide brings it all back, it lands on a hollow arch -- unless I reset three locks first.

## 9. Who says what

All 17 residents of the town, the neighbor on the terrace, the cat, the gull and most of the things worth examining have something new to say. Scripts put this first, through `afterChange(...)` in `shared.js`. Bellini has a first outburst, which blames Cheryl and mentions the confiscated spanner, and a shorter line after it.

## 10. For art and audio

These entities use existing sprites as stand-ins. To give them their own art, add a `PROPS` hook in `gfx/renderer.js` under the full entity ID. No content needs to change.

| Entity | Stand-in | Wanted |
| --- | --- | --- |
| `footbridge_barricade` | `gate_chained` | Sawhorses, rope and a hand-painted sign, 64 px wide |
| `mosaic_plinth` | `quartz_medallion` | The sun-dial's middle raised three feet, 48x48, cracked quartz, hatch in the west face |
| `tower_shutter` | `p5_grate_open` | An open iron shutter and a mirror, in the belfry arches |
| `sluice_arch` | `drain_arch` | A riveted bronze arch, 32 px wide |
| `skiff_*` | `skiff` | Skiffs lying over at an angle. The stand-in still floats |
| `tackle_box` | `fish_crates` | One small brass box |
| `archive_cabinet` | `bulletin_board` | A steel cabinet with three dials |

Also wanted: item icons under the names of the six new items, an awake Ferryman (`ferryman_awake`), the `crank_turn`, `bell_swing` and `capstan_turn` animations, and the South Steps rubble in marble instead of `barnacle_rock` on silt.

The changed rooms name `music.calavero_changed`, `music.harbor_changed` and `music.selenostat_changed` through `trackOr()` in `src/data/track-or.js`, which falls back to the ordinary track while a build lacks the new one. Scripts use the new effects `archive_unlock`, `awning_retract`, `pier_bell`, `capstan_turn` and `harbor_drain`. The synth ignores an effect it does not have.

## 11. Ready for M4

- `P6`: replace `sluice_arch` with a door to `selenostat.u05`. The spawn `from_p6` is in place.
- `PZL-301`: the cracked quartz in `mosaic_plinth`, the mirror behind `tower_shutter`, Vera's sextant and Aldo's lathe are all mentioned.
- `PZL-302`: Bellini has the spanner. `calavero.bellini.exemption` answers the stamp, and does not yet give it up.

## 12. Tests

| File | Covers |
| --- | --- |
| `tests/playthrough-act2.test.js` | Acts 0 to 2 from the title, the Change, the Reveal, the sea-bed, `P3`, `P4` and `P6`, by keyboard alone and by pointer alone |
| `tests/act2-orders.test.js` | All six orders of the interlocks from a real end of Act 1, with a reload after each |
| `tests/act2-puzzles.test.js` | Each rule in sections 2 and 3 |
| `tests/changed-city.test.js` | Reach from every spawn, shut and open routes, the Reveal by `P1`, `P3` and `P4`, everyone's new lines |
| `tests/city.test.js` | Standing props are solid and answer the keyboard from every side, in both phases |
| `tests/play-act2.test.js` | Every Chrome segment below, on a stand-in page with a virtual clock |

### 12.1 In real Chrome

`node tools/play-act2.mjs keyboard|touch <segment> [url]` plays one segment and leaves pictures in `out/act2-chrome/<segment>/`. `node tools/play-act2.mjs list` names the segments. Each starts from its own save, so they can run at the same time and in any order.

| Seed save | Where | Segments |
| --- | --- | --- |
| `act1-done` | Market, by `P1` | `underground` |
| `underground-done` | Clockmaker's Lane, by `P3` | `archive` |
| `archive-done` | At the archive cabinet | `harbor` |
| `harbor-done` | At the capstan | `plaza` |
| `before-lever` | `U04`, all three lamps green, normal phase | `change` |
| `changed-lane` | By `P3`, just after the Reveal | `seabed`, `lane`, `shortcut` |
| `changed-plaza` | By `P4` | `plinth`, `belfry` |
| `changed-market` | By `P1` | `market`, `heights` |

`node tools/make-act2-seeds.mjs` writes `tools/act2-seeds.json` by playing the game from the title. Run it again if a change to progress makes the seeds stale. The test above fails if they no longer load or no longer work.

### 12.2 Viewpoints in the changed town

Where to stand for a look round. `node tools/render-city-tour.js <stop>` draws those with a stop to `out/`.

| View | Tile | Pixels | Tour stop | Segment |
| --- | --- | --- | --- | --- |
| Raised plinth and `P4` hatch | (76,42) | 1224, 680 | `changed-plaza` | `plinth` |
| Broken South Steps, from above | (81,47) | 1304, 760 | `changed-steps` | `plinth` |
| Barricade and Bellini | (58,43) | 936, 696 | `changed-barricade` | `market` |
| Open belfry shutter, Nina | (88,10) | 1416, 168 | `changed-belfry` | `belfry` |
| `P3` arch and the archive | (9,40) | 152, 648 | `changed-lane` | `shortcut` |
| Clockmaker's Stairs, the open route | (13,44) | 216, 712 | - | `seabed` |
| Tavern patio, Ferryman | (26,55) | 424, 888 | `changed-quay` | `seabed` |
| Seawall steps, Bella Fortuna | (47,61) | 760, 984 | `changed-seawall-steps` | `seabed` |
| Pier standing in silt | (63,63) | 1016, 1016 | `changed-tide-pier` | - |
| Sluice arch `P6`, Fisherman | (75,62) | 1208, 1000 | `changed-sea-bed` | `seabed` |
| Edge of the drained bay | (82,65) | 1320, 1048 | `changed-sea-bed-east` | - |
| Sealed `P5` | (18,13) | 296, 216 | - | `lane` |
| Terraces overlook, Tourist | (44,8) | 712, 136 | - | `heights` |
