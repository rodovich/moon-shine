# Milestone 4 build sheet - Act 3, Saving Calavero, Epilogue and Credits

**This document spoils all of Act 3, the climax, the oblivious epilogue, the Act 0 Moonshine payoff, and the credits.** It is the authoritative, zero-ambiguity build sheet for Milestone 4, covering the four remaining rooms (`calavero.belfry`, `selenostat.u05`, `selenostat.u06`, `selenostat.u07`), all four Act 3 puzzles (`PZL-301` to `PZL-304`), the playable moonlit epilogue (`cityPhase: 'saved'`), all 18 post-ending resident reactions, the Garden Cold-Box payoff, the SNES credits roll, art and audio contracts, a zero-conflict 4-builder work split, and the softlock proof.

Read [Architecture](ARCHITECTURE.md), [Conventions](CONVENTIONS.md), [ACT-1](ACT-1.md), [ACT-2](ACT-2.md), and [ACT-2-UNDERGROUND](ACT-2-UNDERGROUND.md) first. [Puzzles](PUZZLES.md) has the master dependency DAG and 41-step walkthrough, and [Characters](CHARACTERS.md) has the locked character voice bible.

Contents: [1 Topology and Act 3 overview](#1-topology-and-act-3-overview) - [2 Four remaining rooms](#2-four-remaining-rooms-verified-layouts) - [3 Act 3 puzzles PZL-301 to PZL-304](#3-act-3-puzzles-pzl-301-to-pzl-304) - [4 Playable epilogue, payoff and credits](#4-playable-epilogue-oblivious-aftermath-moonshine-payoff-and-credits) - [5 Items, controls, flags and notebook](#5-items-controls-flags-and-notebook) - [6 Tileset and existing room updates](#6-tileset-and-existing-room-updates) - [7 Art and overlay contracts](#7-art-and-overlay-contracts) - [8 Audio and music contracts](#8-audio-and-music-contracts) - [9 Parallel 4-builder work split](#9-parallel-4-builder-work-split-zero-merge-conflicts) - [10 Softlock proof and acceptance tests](#10-softlock-proof-and-acceptance-tests)

**Conventions in this sheet.** Tiles are `(column, row)` from the top-left, starting at 0. Tile foot centers are `[16*c + 8, 16*r + 8]`. Rects `[x, y, w, h]` are in pixels. Ranges are inclusive. Every player-facing string MUST be printable ASCII (`0x20-0x7E`: straight quotes, plain hyphens `--`, `34 DEG SW`, no degree symbol or em-dash). Every standing solid prop MUST answer keyboard interaction from every walkable cardinal side.

---

## 1. Topology and Act 3 overview

Act 3 begins immediately after `PZL-204` flips `state.cityPhase` to `'changed'`. The drained harbor opens `R08` and Passage `P6`, the elevated Mosaic Plinth opens Passage `P4`, the Sea-Beacon Belfry shutter opens `calavero.belfry`, and `U04`'s drained brine sump opens the service ladder down into `U05`.

```
  SURFACE (calavero.city, phase: changed)                 CALAVERO BELFRY
  +-----------------------------------------------+       +-----------------+
  | R03 Mosaic Plinth  [P4]                       |       | calavero.belfry |
  | R04 Tower Vestibule [P2 (1-way) / Belfry] <===========| (16x14 lantern) |
  | R05 Clockmaker's Lane [P3]                    |       +-----------------+
  | R08 Exposed Sea-Bed [P6]                      |
  +------+--------------------+-------------------+
         | P4                 | P3              | P6 (changed only)
         v                    v                 v
  +--------------+     +--------------+     +-------------------+
  | selenostat   |     | selenostat   |     | selenostat.u05    |
  | .u03         |<===>| .u04         |<===>| Tidal Intake      |
  | Prism Vault  |     | Control      |     | Siphon (34x22)    |
  | [Iris Door]  |     | Shaft        |     |   [east_door]     |
  +------+-------+     +--------------+     +---------+---------+
         | (3 master locks GREEN)                     | (sluice_gear_freed)
         v                                            v
  +-----------------------------+           +-------------------+
  | selenostat.u07              |           | selenostat.u06    |
  | The Selenostat Core (36x28) |           | Limestone Arch    |
  | [Master Phase-Lock -> Lift] |           | Vault (32x24)     |
  +-----------------------------+           +-------------------+
         |
         v (cityPhase = 'saved', goto calavero.city from_epilogue)
  +-------------------------------------------------------------+
  | SAVED MOONLIT CALAVERO: R02 -> R01 -> R00 Cold-Box -> FIN   |
  +-------------------------------------------------------------+
```

### Three parallel master locks -> Climax

| Master Lock | Puzzle | Flag Set | Prerequisite |
| --- | --- | --- | --- |
| **OPTICAL** | `PZL-301` | `selenostat.act3_optical_locked` | Beam A (Aldo repairs prism -> Plinth) + Beam B (Belfry + Nina -> Detent 3) + Beam C (Vera sextant -> `34 DEG SW`) + U03 Mirror B East & Mirror C West, onto their brass receivers |
| **ACOUSTIC** | `PZL-302` | `selenostat.act3_acoustic_locked` | Deduce surface chord (`III - I - IV`) from the culvert and cistern clues + show `calavero.safety_exemption` to Bellini -> pick up `calavero.tuning_spanner` -> U02 Baffles set `III / I / IV` |
| **HYDRAULIC** | `PZL-303` | `selenostat.act3_hydraulic_locked` | Pick up `calavero.sluice_pin` on R08 -> oil + pin + turn `U05` intake gear -> enter `U06` -> equalize Pressure Pillars `70/10/40 -> 40/40/40` (`L, L, R`) |
| **CLIMAX** | `PZL-304` | `selenostat.act3_complete`, `cityPhase = 'saved'` | All 3 locks open `U03` Iris Door -> enter `U07` -> set Vernier Console (`34 DEG SW`, `III-I-IV`, `40 BAR`) -> pull `Master Phase-Lock Lever` |

All three master alignment threads (`PZL-301`, `PZL-302`, `PZL-303`) are **100% independent and completable in ANY of the 6 orders**.

---

## 2. Four remaining rooms (verified layouts)

Every ground grid below has been checked row-by-row for exact width, clean walkable corridors, non-overlapping solid footprints, valid cardinal reach tiles, and validator-safe door symmetry across all three phases (`normal`, `changed`, `saved`).

### 2.1 `calavero.belfry` - Sea-Beacon Belfry (`16x14`, `256x224` px)

- **File:** `src/data/zones/calavero/rooms/belfry.js` (registered in `src/data/zones/calavero/index.js`)
- **Tileset:** `city` (`CITY_LEGEND`, so it automatically inherits `PALETTES.changed` copper-dusk and `PALETTES.saved` starlit-night!)
- **Music:** `music.calavero` (default), `variants.changed.music: trackOr('music.calavero_changed', 'music.calavero')`, `variants.saved.music: trackOr('music.epilogue', 'music.terrace')`
- **Access:** Reached from `calavero.city` (`R04`) via `calavero.city.p2_chute` choice `(Climb belfry stairs)` once `cityPhase === 'changed'`. Returns via `stair_down` (`oneWay: true` door to `calavero.city` spawn `from_belfry` at tile `(86, 10)` `[1384, 168]`).

#### Authoritative ground grid (`16x14`)

```belfry
   0         1
   0123456789012345
00 ################
01 ################
02 ##............##
03 ##..ffffffff..##
04 ##..ffffffff..##
05 ##..ffffffff..ii
06 ##..ffffffff..ii
07 ##..ffffffff..ii
08 ##..ffffffff..ii
09 ##..ffffffff..##
10 ##............##
11 ##............##
12 #######DD#######
13 ################
```

*(Note: `ii` at `14-15, 5-8` is the open iron-framed sea-facing Belfry Oculus Shutter facing east across the harbor horizon. `DD` at `7-8, 12` is the stone stairwell down to the Bell-Tower vestibule.)*

#### Spawns and doors

| Kind | ID / Key | Tile / Rect | Target / Facing | Notes |
| --- | --- | --- | --- | --- |
| Spawn | `from_r04` | `(7, 11)` `[120, 184]` | `up` | Clear walkable `.` just north of `stair_down` |
| Door | `calavero.belfry.stair_down` | `7-8, 12` `[112, 192, 32, 16]` | `calavero.city` `from_belfry` | `oneWay: true`, `name: 'Tower steps'`, `reach: [[120, 184], [136, 184]]` |

*(Also add `from_belfry: { x: 1384, y: 168, facing: 'down' }` to base `spawns` in `src/data/zones/calavero/rooms/city.js` so it is valid in every phase.)*

#### Entities (`calavero.belfry.<slug>`)

| Slug | Prompt name | Verb | Tile / Footprint | Solid | Reach | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `azimuth_mirror` | `Azimuth Mirror` | `Turn` | `7-8, 6` `[112, 96, 32, 16]` (`x: 128, y: 104`) | yes | `(7,7) (8,7) (7,5) (8,5) (6,6) (9,6)` | `azimuth_mirror` | `PZL-301` Beam B. Controls `calavero.belfry_mirror` (`1..4`, target `3`). Latches once `calavero.beam_b_locked` |
| `speaking_tube` | `Speaking Tube` | `Call` | `(4, 9)` `[72, 152]` | yes | `(4,10) (4,8) (3,9) (5,9)` | `speaking_tube` | Brass intercom pipe to Nina in the alley; gives live detent feedback + persistent visual hint |
| `belfry_oculus` | `Open Oculus` | `Examine` | `13, 6-7` `[208, 96, 16, 32]` (`x: 216, y: 112`) | no | `(12,6) (12,7)` | `belfry_oculus` | Sea-facing shutter arch with engraved `SEA-MARK III` brass horizon sightline |
| `shaft_b_well` | `Optical Shaft B` | `Examine` | `(7, 3)` `[120, 56]` | yes | `(7,4) (6,3) (8,3) (7,2)` | `optical_shaft_well` | Glazed drop shaft beaming light straight down to `U03` Mirror B |
| `harbor_bell_frame` | `Harbor Bell` | `Examine` | `(11, 3)` `[184, 56]` | yes | `(11,4) (10,3) (12,3) (11,2)` | `belfry_bell` | Antique warning bell stamped `MERIDIAN 1871` (flavor) |

---

### 2.2 `selenostat.u05` - The Tidal Intake Siphon (`34x22`, `544x352` px)

- **File:** `src/data/zones/selenostat/rooms/u05.js` (registered in `src/data/zones/selenostat/index.js`)
- **Tileset:** `selenostat` (adds `k: kelp_silt`, `c: cavern_wall`)
- **Music:** `trackOr('music.deep_arch', 'music.selenostat_changed')`
- **Access:** Reached post-Change from EITHER `calavero.city` (`R08` Exposed Sea-Bed via Passage `P6` south arch) OR `selenostat.u04` (drained north service ladder). Links east through the Arch Bulkhead to `selenostat.u06` once `selenostat.sluice_gear_freed` is true.

#### Authoritative ground grid (`34x22`)

```u05
   0         1         2         3
   0123456789012345678901234567890123
00 ##################################
01 ##################################
02 ################DD##############cc
03 ######..gggggg......gggggg..####cc
04 ####....gggggg......gggggg....##cc
05 ###..kkkk................kkkk..#cc
06 ##...kkkk................kkkk...cc
07 ##..kk...==============...kk....cc
08 ##..kk...=vvvvvvvvvvvv=...kk....cc
09 ##..kk...=vvvvvvvvvvvv=...kk....cc
10 ##..kk...=vvvvvvvvvvvv=...kkkk...D
11 ##..kk...=vvvvvvvvvvvv=...kkkk...D
12 ##..kk...=vvvvvvvvvvvv=...kk....cc
13 ##..kk...==============...kk....cc
14 ##...kkkk................kkkk...cc
15 ###..kkkk................kkkk..#cc
16 ####....gggggg......gggggg....##cc
17 ######..gggggg......gggggg..####cc
18 #########kkkk........kkkk#######cc
19 #########kkkk........kkkk#######cc
20 ################DD##############cc
21 ##################################
```

#### Spawns and doors

| Kind | ID / Key | Tile / Rect | Target / Facing | Phase / Condition |
| --- | --- | --- | --- | --- |
| Spawn | `from_p6` | `(16, 19)` `[264, 312]` | `up` | Base spawn (valid all phases) |
| Spawn | `from_u04` | `(16, 4)` `[264, 72]` | `down` | Base spawn |
| Spawn | `from_u06` | `(31, 10)` `[504, 168]` | `left` | Base spawn |
| Door | `selenostat.u05.north_door` | `16-17, 2` `[256, 32, 32, 16]` | `selenostat.u04` `from_u05` | Base door (`name: 'Control Shaft'`, `reach: [[264, 56], [280, 56]]`) |
| Door | `selenostat.u05.east_door` | `33, 10-11` `[528, 160, 16, 32]` | `selenostat.u06` `from_u05` | Base door (`name: 'Arch Vault'`, `when: { flag: 'selenostat.sluice_gear_freed' }`, `blocked: 'selenostat.u05.east_bulkhead.look'`, `reach: [[520, 168], [520, 184]]`) |
| Door | `selenostat.u05.p6_door` | `16-17, 20` `[256, 320, 32, 16]` | `calavero.city` `from_p6` | **`variants.changed.doors` ONLY** (mirrors `calavero.city.p6_door` in `variants.changed.doors` so `validate-data.test.js` passes in all 3 phases! `name: 'Exposed Sea-Bed'`, `reach: [[264, 312], [280, 312]]`) |

#### Entities (`selenostat.u05.<slug>`)

| Slug | Prompt name | Verb | Tile / Footprint | Solid | Reach | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `turbine_paddles` | - | - | `16, 10` `[256, 176]` | no | none | `intake_turbine` | Colossal barnacle-jammed bronze intake paddles in central pit; spins gently to neutral when `selenostat.sluice_gear_freed` |
| `intake_gear` | `Intake Gear` | `Turn` | `16-17, 14` `[256, 224, 32, 16]` (`x: 272, y: 232`) | yes | `(16,15) (17,15) (15,14) (18,14)` | `intake_gear` | `PZL-303`. Accepts `calavero.oil_can` & `calavero.sluice_pin` (either order); interact once both applied to set `selenostat.sluice_gear_freed` |
| `east_bulkhead` | `Arch Bulkhead` | `Examine` | `33, 10-11` `[528, 160, 16, 32]` (`x: 536, y: 176`) | yes | `(32,10) (32,11)` | `alcove_bulkhead` | `when: { not: { flag: 'selenostat.sluice_gear_freed' } }`. Covers `east_door` until turbine is freed |
| `siphon_plaque` | `Siphon Plaque` | `Read` | `(10, 5)` `[168, 88]` | yes | `(10,6) (10,4) (9,5) (11,5)` | `shaft_plaque` | Explains Siphon safety interlock sealing `U06` until turbine is neutralized |
| `siphon_log` | `Tidal Logbook` | `Read` | `(23, 5)` `[376, 88]` | yes | `(23,6) (23,4) (22,5) (24,5)` | `siphon_log` | 1882 log noting bronze crank pin washes onto harbor floor during dry-dock (signposts `R08`) |
| `kelp_drift` | `Tangled Kelp` | `Examine` | `(5, 10)` `[88, 168]` | yes | `(5,11) (5,9) (4,10) (6,10)` | `kelp_drift` | Damp kelp pile holding one suspiciously familiar fisherman's left boot (flavor) |
| `u04_ladder_art` | - | - | `16-17, 2` `[272, 40]` | no | none | `u05_ladder` | Visual ladder under `north_door` |
| `p6_arch_art` | - | - | `16-17, 20` `[272, 328]` | no | none | `sluice_arch` | Visual riveted submarine arch frame around `p6_door` |

---

### 2.3 `selenostat.u06` - The Limestone Arch Vault (`32x24`, `512x384` px)

- **File:** `src/data/zones/selenostat/rooms/u06.js` (registered in `src/data/zones/selenostat/index.js`)
- **Tileset:** `selenostat` (uses `c: cavern_wall`, `a: arch_stone`, `.`, `g`, `=`, `v`, `D`)
- **Music:** `trackOr('music.deep_arch', 'music.selenostat_changed')`
- **Atmosphere:** The emotional center of the game. Carved natural honey-limestone sea-arch vault beneath Calavero, with pale living fig-tree roots dangling through the ceiling overhead, pulsing amber hairline stress-fractures across the vault crown, Dr. Helena Vane's poignant Final Log (#4) mounted beneath the roots, and three monumental Pneumatic Pressure Pillars (`A`, `B`, `C`) with live bar gauges, cross-bleed valves (`L`, `M`, `R`), and an instant Reset Chain.

#### Authoritative ground grid (`32x24`)

```u06
   0         1         2         3
   01234567890123456789012345678901
00 cccccccccccccccccccccccccccccccc
01 cccccccccccccccccccccccccccccccc
02 cccccc....................cccccc
03 cccc....aaaaaaaaaaaaaaaa....cccc
04 ccc...aaaaaaaaaaaaaaaaaaaa...ccc
05 cc...aa..gggggggggggggg..aa...cc
06 cc..aa...gggggggggggggg...aa..cc
07 cc..aa...gggggggggggggg...aa..cc
08 cc..aa...gggggggggggggg...aa..cc
09 cc..aa....................aa..cc
10 D...aa....................aa..cc
11 D...aa....................aa..cc
12 cc..aa....................aa..cc
13 cc..aa...gggggggggggggg...aa..cc
14 cc..aa...gggggggggggggg...aa..cc
15 cc..aa...gggggggggggggg...aa..cc
16 cc...aa..gggggggggggggg..aa...cc
17 ccc...aaaaaaaaaaaaaaaaaaaa...ccc
18 cccc...======......======...cccc
19 ccccc..=vvvv=......=vvvv=..ccccc
20 cccccc.=vvvv=......=vvvv=.cccccc
21 cccccc.======......======.cccccc
22 cccccccccccccccccccccccccccccccc
23 cccccccccccccccccccccccccccccccc
```

#### Spawns, doors and triggers

| Kind | ID / Key | Tile / Rect | Target / Facing | Notes |
| --- | --- | --- | --- | --- |
| Spawn | `from_u05` | `(2, 10)` `[40, 168]` | `right` | Clear `.` east of `west_door` |
| Door | `selenostat.u06.west_door` | `0, 10-11` `[0, 160, 16, 32]` | `selenostat.u05` `from_u06` | `name: 'Tidal Intake'`, `reach: [[24, 168], [24, 184]]` |
| Trigger | `selenostat.u06.enter_vault` | `[32, 144, 64, 64]` | `selenostat.u06.arrival` | `when: { not: { flag: 'selenostat.u06_entered' } }`. Plays Cheryl's fig-roots monologue |

#### Entities (`selenostat.u06.<slug>`)

| Slug | Prompt name | Verb | Tile / Footprint | Solid | Reach | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `pillar_a` | `West Pillar A` | `Inspect` | `9-10, 6-7` `[144, 96, 32, 32]` (`x: 160, y: 120`) | yes | `(9,8) (10,8) (9,5) (10,5) (8,6) (11,6)` | `pressure_pillar` | Live bar gauge reading `selenostat.pillar_a` (starts `70`) |
| `pillar_b` | `Center Pillar B` | `Inspect` | `15-16, 6-7` `[240, 96, 32, 32]` (`x: 256, y: 120`) | yes | `(15,8) (16,8) (15,5) (16,5) (14,6) (17,6)` | `pressure_pillar` | Live bar gauge reading `selenostat.pillar_b` (starts `10`) |
| `pillar_c` | `East Pillar C` | `Inspect` | `21-22, 6-7` `[336, 96, 32, 32]` (`x: 352, y: 120`) | yes | `(21,8) (22,8) (21,5) (22,5) (20,6) (23,6)` | `pressure_pillar` | Live bar gauge reading `selenostat.pillar_c` (starts `40`) |
| `arch_gauge_board` | `Arch Gauge` | `Read` | `(10, 10)` `[168, 168]`, solid `[144, 144, 48, 32]` | yes | `(10,11) (10,8) (8,10) (12,10)` | `arch_gauge_board` | Reads all three live numeric pressures + target `40 / 40 / 40 BAR` + valve rules |
| `vane_log_4` | `Vane's Final Log` | `Read` | `(15, 10)` `[248, 168]` | yes | `(15,11) (15,9) (14,10) (16,10)` | `vane_log_4` | Dr. Helena Vane's poignant 1898 Final Log beneath the fig roots |
| `valve_l` | `Valve L` | `Pull` | `(10, 14)` `[168, 232]` | yes | `(10,15) (10,13) (9,14) (11,14)` | `pressure_valve` | `A -20, B +10, C +10` (bounds `0..120`, atomic) |
| `valve_m` | `Valve M` | `Pull` | `(15, 14)` `[248, 232]` | yes | `(15,15) (15,13) (14,14) (16,14)` | `pressure_valve` | `A +10, B -20, C +10` (bounds `0..120`, atomic) |
| `valve_r` | `Valve R` | `Pull` | `(21, 14)` `[344, 232]` | yes | `(21,15) (21,13) (20,14) (22,14)` | `pressure_valve` | `A +10, B +10, C -20` (bounds `0..120`, atomic) |
| `reset_chain` | `Reset Chain` | `Pull` | `(26, 11)` `[424, 184]` | yes | `(26,12) (26,10) (25,11) (27,11)` | `reset_chain` | Instant atomic reset to `70 / 10 / 40 BAR` (latched once solved) |
| `fig_roots` | `Fig Tree Roots` | `Examine` | `(16, 3)` `[264, 56]` | no | `(16,4) (15,3) (17,3)` | `arch_fig_roots` | `high: true`. Pale living roots piercing the hollow limestone arch ceiling |
| `arch_fractures` | - | - | `(16, 2)` `[264, 32]` | no | none | `arch_fractures` | `high: true`. Pulsing amber stress-fractures that cool to calm slate-blue once `selenostat.act3_hydraulic_locked` |

---

### 2.4 `selenostat.u07` - The Selenostat Core (`36x28`, `576x448` px)

- **File:** `src/data/zones/selenostat/rooms/u07.js` (registered in `src/data/zones/selenostat/index.js`)
- **Tileset:** `selenostat` (adds `p: core_compass`)
- **Music:** `trackOr('music.core', 'music.selenostat_changed')`
- **Access:** Unlocked when `selenostat.core_iris_open` turns true (`act3_optical_locked`, `act3_acoustic_locked`, and `act3_hydraulic_locked` all true), opening `selenostat.u03.south_door` directly into `selenostat.u07`.

#### Authoritative ground grid (`36x28`)

```u07
   0         1         2         3
   012345678901234567890123456789012345
00 ####################################
01 ####################################
02 ################DDDD################
03 #########..................#########
04 ######....gggg........gggg....######
05 ####...===gggg........gggg===...####
06 ###...=vv=....oooooooo....=vv=...###
07 ##...=vvv=...oppppppppo...=vvv=...##
08 ##..=vvvv=..oppppppppppo..=vvvv=..##
09 ##..=vvvv=..oppppppppppo..=vvvv=..##
10 ##..=vvvv=..opp======ppo..=vvvv=..##
11 ##..=vvv=...opp=vvvv=ppo...=vvv=..##
12 ##..====....opp=vvvv=ppo....====..##
13 ##..........opp=vvvv=ppo..........##
14 ##..........opp=vvvv=ppo..........##
15 ##..====....opp======ppo....====..##
16 ##..=vvv=...oppppppppppo...=vvv=..##
17 ##..=vvvv=..oppppppppppo..=vvvv=..##
18 ##..=vvvv=..oppppppppppo..=vvvv=..##
19 ##...=vvv=...oppppppppo...=vvv=...##
20 ###...=vv=....oooooooo....=vv=...###
21 ####...===................===...####
22 ######.......gggggggggg.......######
23 #########....gggggggggg....#########
24 ############............############
25 ####################################
26 ####################################
27 ####################################
```

#### Spawns, doors and triggers

| Kind | ID / Key | Tile / Rect | Target / Facing | Notes |
| --- | --- | --- | --- | --- |
| Spawn | `from_u03` | `(17, 4)` `[280, 72]` | `down` | Clear `.` south of grand Iris Door |
| Door | `selenostat.u07.north_door` | `16-19, 2` `[256, 32, 64, 16]` | `selenostat.u03` `from_u07` | `name: 'Prism Vault'`, `reach: [[264, 56], [280, 56], [296, 56]]` |
| Trigger | `selenostat.u07.enter_core` | `[224, 48, 128, 64]` | `selenostat.u07.arrival` | `when: { not: { flag: 'selenostat.u07_entered' } }`. Brief pan to 40-ft Foucault pendulum, then the King Tide hammers on the outer gates and pins its gauge (story only, no timer) |

#### Entities (`selenostat.u07.<slug>`)

| Slug | Prompt name | Verb | Tile / Footprint | Solid | Reach | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `foucault_pendulum` | - | - | `17-18, 12` `[288, 208]` | no | none | `foucault_pendulum` | `high: true`. Colossal 40-ft bronze Foucault-Tidal Pendulum + converging triple cyan beams |
| `lunar_ephemeris` | `Lunar Readout` | `Read` | `(17, 7)` `[280, 120]` | yes | `(17,8) (17,6) (16,7) (18,7)` | `lunar_ephemeris` | Cracked, fogged projection: three labels (`OPTICAL`, `ACOUSTIC`, `HYDRAULIC`) with a live lamp each (amber hunting, cyan steady). Never prints the answers |
| `vernier_console` | `Vernier Console` | `Tune` | `16-19, 16-17` `[256, 256, 64, 32]` (`x: 288, y: 280`) | yes | `(17,18) (18,18) (15,17) (20,17)` | `vernier_console` | `PZL-304`. Opens the `live_core` stage: 3 concentric rings round the live pendulum |
| `phaselock_lever` | `Phase-Lock Lever` | `Pull` | `(17, 21)` `[280, 344]` | yes | `(17,22) (17,20) (16,21) (18,21)` | `phaselock_lever` | `PZL-304`. Names any disagreeing ring if blocked; runs `selenostat.act3.climax` when `selenostat.vernier_aligned` |
| `epilogue_lift` | `Maintenance Lift` | `Examine` | `24-25, 22` `[384, 352, 32, 16]` (`x: 400, y: 360`) | yes | `(24,21) (25,21) (23,22) (26,22) (24,23) (25,23)` | `epilogue_lift` | Pneumatic brass elevator cage to `R02` Market Square (boarded during Climax) |
| `west_pier_plaque` | `Optical Bus` | `Read` | `(9, 13)` `[152, 216]` | yes | `(9,14) (9,12) (8,13) (10,13)` | `shaft_plaque` | Confirms triple converging cyan shafts from `U03` |
| `east_pier_plaque` | `King Tide Gauge` | `Read` | `(26, 13)` `[424, 216]` | yes | `(26,14) (26,12) (25,13) (27,13)` | `clutch_gauge` | Dramatic Perigee King Tide surge reading (zero countdown timer; pure atmosphere) |

---

## 3. Act 3 puzzles (`PZL-301` to `PZL-304`)

### 3.1 `PZL-301` - Three-Beam Lunar Optical Array (`selenostat.act3_optical_locked`)

#### Beam A (`R03` Mosaic Plinth + `R05` Aldo Ferretti)
1. **Extract Cracked Prism (`R03`):** Post-Change interact on `calavero.city.mosaic_plinth` (`calavero.mosaic_plinth.look`):
   - If `not calavero.cracked_prism_taken`: sets `calavero.cracked_prism_taken`, gives `calavero.cracked_prism`, plays `pickup`, adds `calavero.note.plinth`:
     `"The quartz prism carrier sheared clean in two when the plinth went up. I lift it out of its brass cradle. Aldo still has his great-grandfather's lathe."`
   - While `calavero.cracked_prism_taken` and `not calavero.beam_a_locked`: reminds Cheryl the cradle is empty, awaiting the repaired prism.
2. **Repair Prism at Aldo's Workshop (`R05`):** Use `calavero.cracked_prism` on `calavero.aldo` (OR talk to Aldo in `changed` phase while carrying `calavero.cracked_prism`):
   - Takes `calavero.cracked_prism`, gives `calavero.repaired_prism`, sets `calavero.prism_repaired`, plays `lever_latch` + `pickup`.
   - Aldo (`calavero.aldo_named`): `"Ground quartz in a Meridian collar! Let me true the collar on grandfather's lathe... There. Never thought these old calipers would earn their keep again. Put it back in the square, signora."`
3. **Install Repaired Prism (`R03`):** Use `calavero.repaired_prism` on `calavero.city.mosaic_plinth` (OR interact with `mosaic_plinth` while holding `calavero.repaired_prism`):
   - Takes `calavero.repaired_prism`, sets `calavero.beam_a_locked`, plays `beam_lock` + `puzzle_solve`, runs `selenostat.act3.check_optical`.
   - Note: `selenostat.mirror_a` is ALREADY on its `'lunar'` track (set by `PZL-204`), so Beam A immediately hits the `U03` Phase Comparator dead-center!

#### Beam B (`R04` Sea-Beacon Belfry + Nina)
1. **Climb to `calavero.belfry`:** Update `calavero.p2_chute.use` in `quarters/belltower.js` so that in `changed` phase its choice list is:
   - `{ text: '(Climb belfry stairs)', when: { phase: 'changed' }, then: [{ fade: 1, ticks: 16 }, { goto: 'calavero.belfry', spawn: 'from_r04' }, { fade: 0, ticks: 16 }] }`
   - `{ text: '(Slide down)', when: { not: { phase: 'saved' } }, then: [ ...existing P2 U02 slide... ] }`
   - `{ text: '(Not yet)', cancel: true, then: [] }`
2. **Aim Azimuth Mirror (`calavero.belfry.azimuth_mirror`):**
   - Control `calavero.belfry_mirror` starts at `'1'` (domain `['1', '2', '3', '4']`, ordered landward -> seaward).
   - If `calavero.beam_b_locked` is already true: examine-only confirmation (`"Locked on Detent 3 (Harbor Horizon). A crisp cyan shaft drops straight down Optical Shaft B."`).
   - Otherwise opens the `beacons_eye` stage, a round eyepiece over the drained bay. Left/Right or the side wheels turn the mirror one detent; each turn writes the control and plays `mirror_turn` at once. Z or a tap on the glass locks the detent in view:
     * `Detent 1 (Far Landward)`: Nina via speaking tube (`calavero.nina_named`): `"Too far inland, First Mate! Two clicks seaward!"`
     * `Detent 2 (Mid Landward)`: Nina: `"Warmer! One more click seaward!"`
     * `Detent 3 (Harbor Horizon)`: sets `calavero.beam_b_locked`, plays `beam_lock` + `puzzle_solve`, Nina: `"HOLD IT! Bullseye! The cyan beam just shot straight down the tower like a lighthouse!"`, runs `selenostat.act3.check_optical`.
     * `Detent 4 (Far Seaward)`: Nina: `"Whoa, overshot into the bay! One click back landward!"`
     * A wrong detent returns to the eyepiece where it was left. Esc or `Step back` leaves it, and the mirror stays put.
   - Visual sight-mark (`SEA-MARK III`) on `belfry_oculus`, three matching ticks on the eyepiece and persistent text feedback from `speaking_tube` guarantee 100% accessibility when muted.

#### Beam C (`R06` Glass Conservatory + Signora Vera)
1. **Borrow Botanical Sextant (`R06`):** Post-Change talk to `calavero.vera`:
   - If `not calavero.sextant_lent`: sets `calavero.sextant_lent`, gives `calavero.botanical_sextant`, plays `pickup`, adds `calavero.note.sextant`, which gives the number only once it has been set or missed (`"Signora Vera's lunar declination for tonight: six degrees shy of forty, south-west. Use her brass sextant on the Conservatory zenith mirror."`).
   - Vera (`calavero.vera_named`): `"Fabulous humidity! And I checked the ephemeris for my nocturnal blooms: tonight's lunar declination is six degrees shy of forty, south-west. Take my brass sextant, dear, and set the dome zenith mirror right in the middle of the glasshouse."`
2. **Calibrate Zenith Mirror (`calavero.city.zenith_mirror` at tile `(15, 13)` in `quarters/conservatory.js`, `changedEntities`):**
   - Control `calavero.conservatory_mirror` starts at `'28 DEG SW'` (domain `['28 DEG SW', '34 DEG SW', '40 DEG SW']`).
   - Without `calavero.botanical_sextant`: Cheryl examines the fine degree ring and notes she needs Vera's sextant to dial the exact lunar declination.
   - Using `calavero.botanical_sextant` (or interacting once `calavero.sextant_lent` is true; item stays in satchel):
     * If `calavero.beam_c_locked`: confirms locked at `34 DEG SW`.
     * Otherwise opens choice: `28 DEG SW`, `34 DEG SW`, `40 DEG SW`, `(Step back)` (`cancel: true`).
     * Selecting `28 DEG SW` or `40 DEG SW`: writes control, plays `mirror_turn`, notes the faint cyan shaft misses the floor well rim.
     * Selecting `34 DEG SW`: writes `'34 DEG SW'`, sets `calavero.beam_c_locked`, plays `beam_lock` + `puzzle_solve`, runs `selenostat.act3.check_optical`!

#### Converge in `U03` (`selenostat.u03.mirror_b`, `selenostat.u03.mirror_c`, `selenostat.act3.check_optical`)
- Controls in `src/data/zones/selenostat/controls.js`:
  * `selenostat.mirror_b`: default `'left'`, domain `['left', 'center', 'right']`
  * `selenostat.mirror_c`: default `'right'`, domain `['left', 'center', 'right']`
- The floor south of each mirror has three engraved ticks, W, C and E, and a brass receiver prism on one of them: **East for Mirror B, West for Mirror C**. Post-Change interacting with `mirror_b` or `mirror_c` opens choice `West`, `Center`, `East`, `(Step back)` (`cancel: true`, `layout: 'bottom'`), which write `left`, `center` and `right`, plays `mirror_turn`, and calls `selenostat.act3.check_optical`.
- The drawn beam always lands on the tick named by the stop. From its receiver it runs on along a score line into the Phase Comparator.
- Once `selenostat.act3_optical_locked` is true, Mirrors B and C latch cleanly, and are drawn on their receivers even in an older save that has both at `'center'`. An older save without the lock only has to turn them again. If it has them at `'right'` and `'left'` already, which used to be wrong stops, looking at either mirror or at the Phase Comparator runs `check_optical` and makes the lock.
- **`selenostat.act3.check_optical`** (called after every Beam A/B/C lock AND every Mirror B/C turn):
  - Checks: `calavero.beam_a_locked` AND `calavero.beam_b_locked` AND `calavero.beam_c_locked` AND `selenostat.mirror_a === 'lunar'` AND `selenostat.mirror_b === 'right'` AND `selenostat.mirror_c === 'left'` AND `not selenostat.act3_optical_locked`.
  - Sets `selenostat.act3_optical_locked`, ticks off `calavero.note.plinth`, `calavero.note.belfry`, `calavero.note.sextant`, plays `beam_lock` + `puzzle_solve`, and calls `selenostat.act3.check_iris`!
- **`selenostat.u03.phase_comparator.look`** in `changed` phase reports the live individual status of `A (PLAZA)`, `B (BEACON)`, `C (DOME)`, and `OPTICAL LOCK`.

---

### 3.2 `PZL-302` - Acoustic Resonance Baffles (`selenostat.act3_acoustic_locked`)

1. **Observe the Post-Change Chord (`R01` Rain Culvert AND `R02` Whispering Cistern, in either order):**
   - Examining `calavero.city.rain_culvert` or `calavero.city.whispering_cistern` in `changed` phase:
     * Each landmark sounds only its own part: the culvert plays `chord_culvert` (LOW `III`, a silent beat, HIGH `IV`) and the cistern `chord_cistern` (MID `I` alone). Once both have been heard, either plays `chord_triad` (all three tones). Meanwhile the renderer pulses ripple rings and keeps signs up over both landmarks, so the clues need no sound: `LOW III` and `HIGH = LOW + 1` at the culvert, `SUM = VIII` at the cistern.
     * Sets `calavero.culvert_heard` or `calavero.cistern_heard`, and `calavero.chord_observed = true` once both are set. Adds `calavero.note.chord_sketch`, which records each clue as it is heard and gives the answer only once the forks have locked.
     * The narration gives the same clues in words. The culvert: LOW is on III, and HIGH is one notch above it. The cistern's valve plate: `THREE VOICES SUM TO VIII. NO TWO ALIKE.` Nothing states `MID I` or `HIGH IV` before the lock: `III + MID + IV = VIII` is for the player to do.
2. **Out-Bureaucrat Inspector Bellini (`R02` Market Square):**
   - Present `calavero.safety_exemption` (1866 Safety Exemption Stamp from `R05` Archive) to `calavero.bellini` at `(57, 38)` in `changed` phase (`calavero.bellini.exemption` in `quarters/plaza.js`):
     * If `calavero.bellini_outsmarted` is already true: Bellini clears his throat and inspects the lamppost even more intently (`end: true, success: false`).
     * If `calavero.bellini_blamed_her` is not set, his first outburst ("Twelve feet of harbor, gone!") comes before the seal.
     * Otherwise plays `CHARACTERS.md` Snippet 4 verbatim (printable ASCII):
       - Cheryl holds up the embossed seal (`anim: 'cheryl', play: 'hold_up', ticks: 36`).
       - Bellini (`calavero.bellini_named`): `"...Clause Twelve-G. 'Emergency structural maintenance by qualified persons.' ...You really are trying to fix it, aren't you?"`
       - Cheryl gives one calm nod (`anim: 'cheryl', play: 'nod', ticks: 30`).
       - Bellini turns 90 degrees (`face: 'calavero.bellini', dir: 'up'`), `sfx: 'weight_clunk'`, sets `calavero.bellini_outsmarted = true` (spawning `calavero.city.dropped_spanner` on the cobbles beside him!):
       - Bellini: `"My goodness! What a remarkably interesting lamppost! I shall examine it closely until I have thoroughly assessed it! If anyone were to pick up a stray municipal spanner behind my back, I certainly wouldn't see a thing!"`
   - **Pickup Entity (`calavero.city.dropped_spanner`, in `quarters/market.js` `changedEntities`):**
     * Tile `(56, 39)` `[904, 632]`, `solid: false`, `reach: [[904, 632], [888, 632], [904, 616]]`, `when: { all: [{ phase: 'changed' }, { flag: 'calavero.bellini_outsmarted' }, { not: { flag: 'calavero.spanner_taken' } }] }`.
     * Interact sets `calavero.spanner_taken`, gives `calavero.tuning_spanner`, plays `pickup`.
3. **Tune the Three Bronze Baffles (`U02` Acoustic Dampener Gallery):**
   - Controls in `src/data/zones/selenostat/controls.js`:
     * `selenostat.baffle_low`: default `'I'`, domain `['I', 'II', 'III', 'IV']` (Target: **`'III'`**)
     * `selenostat.baffle_mid`: default `'II'`, domain `['I', 'II', 'III', 'IV']` (Target: **`'I'`**)
     * `selenostat.baffle_high`: default `'III'`, domain `['I', 'II', 'III', 'IV']` (Target: **`'IV'`**)
   - Update `baffle_low`, `baffle_mid`, `baffle_high` in `u02.js` to accept `use: { 'calavero.tuning_spanner': 'selenostat.u02.baffle_<which>.tune' }` (AND interacting directly while carrying `calavero.tuning_spanner` in `changed` phase also opens the tuning menu so players never fight the satchel!).
   - Each baffle opens a 5-entry choice: `Notch I`, `Notch II`, `Notch III`, `Notch IV`, `(Step back)` (`cancel: true`).
   - Selecting a notch writes that control via `writeControls`, plays `baffle_slide`, and runs `selenostat.act3.check_acoustic`.
   - **`selenostat.act3.check_acoustic`**:
     * Checks `baffle_low === 'III'` AND `baffle_mid === 'I'` AND `baffle_high === 'IV'` AND `not selenostat.act3_acoustic_locked`.
     * Sets `selenostat.act3_acoustic_locked`, ticks off `calavero.note.chord` and `calavero.note.chord_sketch`, plays `chord_resolve` + `puzzle_solve`, announces the red arcs flattening into serene cyan waves, and calls `selenostat.act3.check_iris`!
     * Once locked, all three baffles latch safely.
   - From the Change on, a gauge over the gallery shows the live **Harmonic Sum** (`SUM: VI`, or `SUM: VI / VIII` once the cistern's valve plate has been read) and the trace of the three voices: ragged and red until the lock, then one slow cyan wave. The right sum in the wrong order stays red.

---

### 3.3 `PZL-303` - Exposed Sea-Bed, Sluice Turbine & Limestone Arch Pillars (`selenostat.act3_hydraulic_locked`)

1. **Recover `calavero.sluice_pin` on `R08` Exposed Sea-Bed (`quarters/harbor.js`):**
   - Damp Fisherman at `(72, 65)` in `changed` phase mentions shoving aside a waterlogged timber beside his tackle-box and uncovering a heavy bronze crank pin.
   - New `changedEntities` pickup `calavero.city.sluice_pin` (`Bronze Sluice Pin`, verb `Pick up`) at tile `(73, 66)` `[1176, 1064]`, `solid: false`, `reach: [[1176, 1064], [1176, 1048], [1160, 1064], [1192, 1064]]`, `when: { all: [{ phase: 'changed' }, { not: { flag: 'calavero.sluice_pin_taken' } }] }`.
   - Interact sets `calavero.sluice_pin_taken`, gives `calavero.sluice_pin`, plays `pickup`, adds `selenostat.note.sluice`.
2. **Enter `U05` via `P6` (or `U04` lower ladder) & Clear the Intake Turbine:**
   - Replace solid `calavero.city.sluice_arch` interact with `calavero.city.p6_door` in `calavero.city` `variants.changed.doors` (`rect: [1216, 944, 32, 16]`, `to: 'selenostat.u05'`, `spawn: 'from_p6'`, `reach: [[1224, 968], [1240, 968]]`), leaving `sluice_arch` as non-solid art beneath the door.
   - At `selenostat.u05.intake_gear`:
     * `use['calavero.oil_can']`: sets `selenostat.sluice_gear_oiled`, plays `oil_squirt` (`oil_can` stays on toolbelt!).
     * `use['calavero.sluice_pin']`: takes `calavero.sluice_pin`, sets `selenostat.sluice_pin_fitted`, plays `lever_latch`.
     * Either order works! Once BOTH flags hold, interacting (`Turn`) runs `selenostat.u05.intake_gear.free`: sets `selenostat.sluice_gear_freed`, plays `capstan_turn` + `bulkhead_open` + `puzzle_solve`, `shake: 0.25, ticks: 20`, swings the turbine paddles smoothly into neutral, and opens `selenostat.u05.east_door` into **`selenostat.u06`**!
3. **Read Dr. Vane's Final Log (#4) & Equalize the Three Pressure Pillars (`U06`):**
   - **`selenostat.u06.vane_log_4.read`** (`by: 'selenostat.vane'`):
     * `"19 October 1898. The harbor warehouse burned last night, taking our surface records with it. The Council will forget us by spring."`
     * `"That is as it should be. Let them argue over olive prices beneath their fig trees. A town that fears the stone beneath its feet stops being a home."`
     * `"If you are reading this beneath the roots, stranger, then the arch has finally asked for another pair of hands. Keep the three pillars at forty bar, trust the Moon, and tell nobody. -- H. Vane."`
   - **Declared Controls (`src/data/zones/selenostat/controls.js`):**
     * `selenostat.pillar_a`: `{ default: 70, domain: { min: 0, max: 120 } }`
     * `selenostat.pillar_b`: `{ default: 10, domain: { min: 0, max: 120 } }`
     * `selenostat.pillar_c`: `{ default: 40, domain: { min: 0, max: 120 } }`
   - **Cross-Transfer Valves (atomic `writeControls`):**
     * `valve_l`: `[{ id: 'selenostat.pillar_a', delta: -20 }, { id: 'selenostat.pillar_b', delta: 10 }, { id: 'selenostat.pillar_c', delta: 10 }]`
     * `valve_m`: `[{ id: 'selenostat.pillar_a', delta: 10 }, { id: 'selenostat.pillar_b', delta: -20 }, { id: 'selenostat.pillar_c', delta: 10 }]`
     * `valve_r`: `[{ id: 'selenostat.pillar_a', delta: 10 }, { id: 'selenostat.pillar_b', delta: 10 }, { id: 'selenostat.pillar_c', delta: -20 }]`
     * `reset_chain`: `[{ id: 'selenostat.pillar_a', value: 70 }, { id: 'selenostat.pillar_b', value: 10 }, { id: 'selenostat.pillar_c', value: 40 }]`
   - **Exact Move Proof:**
     * Total pressure is invariant: `A + B + C = 120` across all legal pulls.
     * Any out-of-range pull (`< 0` or `> 120`) fails atomically in `writeControls`, leaves all three pressures unchanged, plays `ui_cancel`, and runs `else` (`"Limit alarm flashes red! That pillar cannot bleed below 0 bar or exceed 120 bar. Pull the Reset Chain if you want a clean start."`).
     * **Minimal solution (3 pulls, ANY order):**
       - `L -> L -> R`: `(70, 10, 40) -> (50, 20, 50) -> (30, 30, 60) -> (40, 40, 40)`!
       - `L -> R -> L`: `(70, 10, 40) -> (50, 20, 50) -> (60, 30, 30) -> (40, 40, 40)`!
       - `R -> L -> L`: `(70, 10, 40) -> (80, 20, 20) -> (60, 30, 30) -> (40, 40, 40)`!
     * **Live Numeric Reporting:** Because `script.js` `say` strings are static ASCII, `selenostat/scripts.js` builds a pure-data helper `selenostat.u06.report_pressures` using 13 `if` checks per pillar (`0, 10, ..., 120`) so EVERY valve pull, reset, and gauge read reports the exact live integer bar of A, B, and C in dialog AND `gfx/renderer.js` renders live bar meters + pixel numerals directly on all three pillars!
   - **Completion (`selenostat.act3.check_hydraulic`):**
     * Checks `pillar_a === 40` AND `pillar_b === 40` AND `pillar_c === 40` AND `not selenostat.act3_hydraulic_locked`.
     * Sets `selenostat.pillars_equalized`, `selenostat.act3_hydraulic_locked`, ticks off `calavero.note.seabed` and `selenostat.note.sluice`, plays `hydraulic_equalize` + `puzzle_solve`, cools the ceiling stress-fractures to calm blue-gray, latches all 3 valves & the reset chain, and runs `selenostat.act3.check_iris`!
     * Just before `check_iris`, Cheryl catches the heart of Vane's last log ("...stops being a home. Tell nobody."). If `selenostat.vane_log_4_read` is set by the lectern, she answers it in one line instead.

---

### 3.4 `PZL-304` - The Selenostat Core Master Phase-Lock Climax

1. **Unlocking the Bronze Iris Door (`selenostat.act3.check_iris`):**
   - Called at the end of `check_optical`, `check_acoustic`, and `check_hydraulic`.
   - When `act3_optical_locked`, `act3_acoustic_locked`, and `act3_hydraulic_locked` are ALL true (and `not selenostat.core_iris_open`):
     * Sets `selenostat.core_iris_open = true`, adds `selenostat.note.core` (`"All three master locks are green. The bronze Iris Door in U03 stands open to the Selenostat Core (U07)."`), plays `iris_open` + `puzzle_solve`, `shake: 0.25, ticks: 24`.
     * All of it on screen, wherever Cheryl is: a `cutaway` to the door in U03, where the three master lamps go over to cyan and the iris opens, and back to her.
     * She says: `"So that is what all three locks were sitting on. The Selenostat Core awaits."`
2. **Master Phase-Lock Console (`selenostat.u07.vernier_console`):**
   - Declared controls in `src/data/zones/selenostat/controls.js`:
     * `selenostat.vernier_outer`: default `'46 DEG SW'`, domain `['22 DEG SW', '28 DEG SW', '34 DEG SW', '40 DEG SW', '46 DEG SW']` (Target: **`'34 DEG SW'`**)
     * `selenostat.vernier_middle`: default `'I-III-IV'`, domain `['I-III-IV', 'I-IV-III', 'IV-I-III', 'III-I-IV', 'III-IV-I']` (Target: **`'III-I-IV'`**)
     * `selenostat.vernier_inner`: default `'60 BAR'`, domain `['30 BAR', '40 BAR', '50 BAR', '60 BAR', '70 BAR']` (Target: **`'40 BAR'`**)
   - Interacting opens the `live_core` stage (`src/engine/live-core.js`). Up / Down, a tab or the ring itself picks a ring; Left / Right or the two wheels turn it, writing its control at once. A sunbeam, a triple wave and a spirit level show how far off each ring is. Esc or `Step back` keeps every ring where it is.
   - The second ring to lock sets `selenostat.core_surge_felt` and brings one short sea-gate shudder (no timer). All three locked calms the pendulum, closes the stage, runs `selenostat.act3.check_vernier` and walks Cheryl to the lever. After that the stage only opens for looking at.
   - **`selenostat.act3.check_vernier`**:
     * If all three match (`34 DEG SW`, `III-I-IV`, `40 BAR`): sets `selenostat.vernier_aligned`, plays `lever_latch`, fuses the triple cyan beams into a white-gold crosshair over the pendulum bob.
3. **Pulling the Master Phase-Lock Lever (`selenostat.u07.phaselock_lever`):**
   - If `not selenostat.vernier_aligned`: plays `ui_cancel` and explicitly names EVERY disagreeing ring (`Outer Ring` / `Middle Ring` / `Inner Ring`), without saying what would be right.
   - If `selenostat.vernier_aligned`: runs **`selenostat.act3.climax`**:
     1. Cheryl's climax monologue (`CHARACTERS.md` #7): `"Three beams, three baffles, forty bar, and one very tired tourist. Hold together, Calavero."`
     2. `sfx: 'lever_latch'`, `wait: 14`, `sfx: 'phaselock_surge'`, `camera: [288, 208], ticks: 40`, `shake: 0.35, ticks: 36, async: true`, `overlay: 'phaselock_orbit'`, `wait: 160` — the 40-ft Foucault-Tidal Pendulum snaps into a silent, majestic silver-cyan ellipse as the three moonbeams converge!
     3. `overlay: null`, `say: 'The great pendulum catches the Moon and glides into silent orbit. Beneath my boots, the stone stops fighting the sea.'`
     4. `fade: 1, ticks: 45`
     5. Sets `selenostat.act3_complete = true`, ticks off `calavero.note.blueprint`, `selenostat.note.dry_dock` and `selenostat.note.core`, adds `calavero.note.epilogue` (`"Calavero is calm under a full moon. Walk home to No. 4 Terrace and check Aunt Margo's garden cold-box."`).
     6. **`phase: 'saved'`** + **`goto: 'calavero.city', spawn: 'from_epilogue'`** + `music: trackOr('music.epilogue', 'music.terrace')` + `fade: 0, ticks: 45` (all within ONE atomic script, satisfying the `PUZZLES.md` finale invariant!).
     7. Brief scenic beat on peaceful starlit `R02` Market Square: camera pans south to the refilled silver-moonlit harbor `[944, 1000]` (`ticks: 60`), holds `45` ticks (`say: 'The bay has come quietly back to its wall. The copper fog is gone. Up and down the terraces, warm lamps are lighting in the windows.'`), pans back to Cheryl (`camera: null, ticks: 55`), and hands control back for the playable Curtain-Call Stroll!

---

## 4. Playable epilogue, oblivious aftermath, Moonshine payoff and credits

### 4.1 Saved Moonlit Calavero (`cityPhase: 'saved'`)

- **`calavero.city` `variants.saved`:**
  * `ground`: `CITY_GROUND` (harbor refilled, South Steps flush, Mosaic Plaza settled flush). Rendered automatically with `PALETTES.saved` (indigo starlit night, silver moonlit water, warm golden glowing windows!).
  * `music`: `trackOr('music.epilogue', 'music.terrace')`; `musicZones: []` (so the peaceful epilogue theme plays unbroken from Market Square through Upper Terraces to No. 4 Terrace!).
  * `spawns`: includes `from_epilogue: { x: 744, y: 584, facing: 'down' }` (tile `(46, 36)` in `R02` Market Square, in base `spawns` so valid in all phases).
  * **Doors in `saved` phase:**
    - `calavero.city.terrace_door` (`R01 -> R00`) stays OPEN!
    - `calavero.city.p1_cellar` and `calavero.city.p3_door` add `{ not: { phase: 'saved' } }` to their `when` conditions, with peaceful `blocked` responses (`"Bolted quiet for the night. Whatever hums down there has earned its sleep."`). Because the doors remain in `doors`, `validate-data.test.js` return-door symmetry stays 100% green!
    - `p4_door` and `p6_door` exist ONLY in `variants.changed.doors`, so they are gone in `saved`.
    - `p2_chute` and `p5_grate` switch to peaceful `afterSaved(...)` examine-only lines.
  * **Entities in `saved` phase:** Strollers stay home for the night (`when: { phase: 'normal' }` — update `BEFORE_CHANGE` to `{ phase: 'normal' }` on strollers so night streets stay peaceful while cats, pigeons, gulls, and all 17 interactive NPCs remain!). Wait: keep `seawall_steps` and floating bay skiffs visible in `saved` too (`when: { not: { phase: 'changed' } }`)!
  * **NPC positions in `saved` phase (`spriteStates`):**
    - `calavero.bellini`: moves to `at(50, 35)` (`R02` Market Square center, facing `'right'`), lecturing the Sunburnt Tourist.
    - `calavero.tourist`: moves to `at(52, 35)` (`R02` Market Square beside Bellini, facing `'left'`).
    - `calavero.fisherman`: back on `R07` Harbor Quay at `at(54, 57)` (already his default when not `changed`!).
    - `calavero.ferryman`: back against the `R07` Capstan at `at(63, 65)` (`spriteStates` condition for tavern patio adds `{ not: { phase: 'saved' } }`).
    - Every other NPC stays at their familiar home spot!

### 4.2 Oblivious Post-Ending Dialogue (All 17 City NPCs + Next-Door Neighbor)

Add `export const afterSaved = (...steps) => ({ if: { phase: 'saved' }, then: [...steps, { end: true }] });` to `src/data/zones/calavero/shared.js`, placed as the **first** check in every NPC script (right ahead of `afterChange`).

| Character | Location | Oblivious Post-Ending Reaction (Printable ASCII) |
| --- | --- | --- |
| **Tommaso** | `R02` | `"Signora! Try a warm crust! The sourdough settled right down the moment you walked past. It is your wonderfully calm, quiet aura. Nobody can argue with aura!"` *(Cheryl nods politely.)* |
| **Inspector Bellini** | `R02` `(50,35)` | `"And as you can see, citizens, my scheduled municipal tide-flushing protocol concluded right on time! Calavero retains its Historic Coastal Pearl rating!"` *(Catches Cheryl's eye and gives one crisp, tiny nod of his clipboard.)* `"Good evening, madam."` |
| **Sunburnt Tourist** | `R02` `(52,35)` | `"Did you SEE that?! The fog vanished, the tiles sank flush, AND they refilled the entire ocean on cue! Best municipal dinner-theater in Europe! Five stars!"` |
| **Argumentative Olive-Seller** | `R02` | `"Of course the harbor came back! Who said it wouldn't?! Not me! And don't tell me it's a lovely night -- I already know it's a lovely night!"` |
| **Stiff-Necked Postman** | `R02` | `"Standing straight at last! Strange -- my satchel feels ten pounds lighter tonight, and the postbox hasn't whistled once. I might cancel Umbria."` |
| **Pigeon-Hatted Widow** | `R01` | `"What a lovely moon, dear! Every sheet on the hill is dry by midnight, and Umberto has quite forgiven the weather."` |
| **Gossiping Laundry-Auntie** | `R01` | `"Peace and quiet at last! My sister says the bay came back without even making a splash. Though I'll miss the gossip."` |
| **Nina** | `R04` | *(Listening to the cobbles with her tin can)* `"Shh... hear that? Nothing. The mechanical whale went back to sleep. Good work, First Mate."` *(Refuses any boring talk of hydraulics.)* |
| **Suspicious Dog-Walker** | `R04` | `"Finally, a town with decent underfoot manners! Barnaby trotted the whole length of the alley without a single critique."` |
| **Aldo Ferretti** | `R05` | `"Look at the wall, signora. All forty-two clocks just chimed on the exact second. I knew my gears weren't wrong. Great-grandfather's stone finally settled."` |
| **Magnetic Barber** | `R05` | `"Scissors resting flat as butter knives! Switched back to lemon pomade. Problem solved!"` |
| **Signora Vera** | `R06` | `"Extraordinarily crisp moonlight tonight, dear! My nocturnal lemons are positively beaming. I am naming my new hardy rosemary cultivar Rosmarinus Cherylia."` |
| **Overheated Cafe Waiter** | `R03` | `"Best patio weather of the decade! Starlight, espresso, and not a single municipal citation in sight."` |
| **Sweaty Tile-Polisher** | `R03` | *(Patting the flush compass tiles tenderly)* `"Back where they belong. Dead level. My wax finally took."` |
| **Damp Fisherman** | `R07` | `"Got my tackle-box, didn't I? Though the sea could have waited five more minutes so I could grab my left boot."` |
| **Sleeping Ferryman** | `R07` | `"Zzz... smooth crossing, folks... right on time for the six-fifteen... zzz..."` |
| **Nervous Tavern-Keeper** | `R07` | `"Quiet stools, full harbor, happy regulars. Pour yourself something nice tonight, miss. You look like you've earned it."` |
| **Next-Door Neighbor** | `R00` | `"Home at last, dear! Lovely moon. And look -- the bay came right back where Margo left it. I told you not to fuss. Go check your cold-box; I heard a funny little ding from the yard just now."` |

### 4.3 No. 4 Terrace (`R00`) - The Unexpected Act 0 Moonshine Payoff & Credits

- **`terrace.r00` updates (`src/data/zones/terrace/rooms/r00.js` & `scripts.js`):**
  * Add `variants.saved: { music: trackOr('music.epilogue', 'music.terrace') }`.
  * Add `triggers` entry `terrace.r00.epilogue_trigger`:
    - `rect: [288, 176, 112, 80]` (walking near the Garden Cold-Box!)
    - `when: { all: [{ phase: 'saved' }, { not: { flag: 'terrace.epilogue_moonshine_claimed' } }] }`
    - `run: 'terrace.epilogue.finale'`
  * Update `terrace.garden_coldbox.lift` so in `{ phase: 'saved' }` it runs `terrace.epilogue.finale` (allowing the player to ALSO trigger or replay the finale & credits anytime by interacting with the Cold-Box, matching `PUZZLES.md`!).
  * Update `terrace.sea_parapet.look`, `terrace.patio_cat.pet`, `terrace.parapet_gull.look`, and `terrace.neighbor.talk` with warm `saved`-phase night lines!

- **`terrace.epilogue.finale` script beat sheet:**
  1. Walk Cheryl smoothly to `[344, 200]` facing `'down'`; pan camera to `[344, 216]` (`ticks: 30`, `async: true`).
  2. `sfx: 'dispatch_ding'` (*CLUNK-HISS-DING!*), `anim: 'terrace.r00.garden_coldbox', play: 'hatch_rise', ticks: 48`.
  3. `say: 'CLUNK. HISS. DING.'`
  4. `say: "Pneumatic Dispatch Hatch #0 glides smoothly flush to the stone patio. Rising out of the mist is Aunt Margo's 1974 Bottle of Moonshine -- unbroken, frostily chilled to four degrees by the deep brine pipes, wearing an 1866 Meridian brass calibration tag around its neck."`
  5. `overlay: 'moonshine_payoff'`, `wait: 40` (custom SNES close-up inset of the frost-beaded emerald bottle, brass tag, and taped waterproof postscript!).
  6. `say: "Taped neatly to the bottom of the bottle is a tiny waterproofed note in Margo's handwriting."`
  7. `by: 'terrace.margo', say: 'P.S. If the floor swallows it, give the big brass lever downstairs a tug. Love, M.'`
  8. `overlay: null`, `sfx: 'cork_pop'`, `wait: 16`, `sfx: 'water_pour'`, `wait: 24`, `say: 'Quince and rosemary, with the faintest suggestion of turpentine. Yep. Definitely Margo.'` (her porch note's scent).
  9. `walk: 'cheryl', to: [32, 120], dir: 'left'` (Cheryl carries her glowing amber glass to the west sea parapet overlooking sleeping moonlit Calavero).
  10. `camera: [48, 120], ticks: 30`, `overlay: 'moonlit_toast'`, `wait: 45`.
  11. `say: "To Margo, who kept my glass out of the gulls' reach -- and on the table every Sunday."`, then `say: 'To quiet competence. And to whoever built a wine cooler that also saves peninsulas.'`
  12. `set: 'terrace.epilogue_moonshine_claimed'`, `noteDone: 'selenostat.note.bottle'`, `noteDone: 'calavero.note.epilogue'`.
  13. **SNES Credits Roll (`overlay: 'credits_roll'`):**
      - `overlay: 'credits_roll'`
      - `say: 'MOONSHINE -- A Coastal Mystery of Tides, Brass, and Quiet Competence. Press Z or tap when ready.'` *(Overlay loops smoothly through the full cast & credits while waiting for the player so nobody is rushed and automated tests advance cleanly on Z/click!)*
      - `choice`:
        * `{ text: '(Return to Title)', then: [{ title: true }] }`
        * `{ text: '(Stay on the Terrace)', cancel: true, then: [{ overlay: null }, { camera: null }] }`

#### Engine 1-step addition (`src/engine/script.js` — owned ONLY by Builder 1)
Add a single 8-line `title` script step to `STEPS` in `src/engine/script.js` (and `'title'` to `operations` in `tests/validate-data.test.js`):
```js
title({ state, events }) {
  state.script.stack = [];
  state.mode = 'title';
  state.path = null;
  state.camera = null;
  state.equippedItem = null;
  state.ui.hasSave = true;
  state.ui.titleCursor = 1;
  events.push({ type: 'save' }, { type: 'title' });
},
```
*(Wait: in `finishScript(ctx)`, guard `state.mode = 'play'` with `if (state.mode === 'script') state.mode = 'play';` so a script that transitioned cleanly to `'title'` stays on `'title'` and saves the completed epilogue state!)*

---

## 5. Items, controls, flags and notebook

### 5.1 Five new Act 3 items (total game items = 26)

Defined in `src/data/zones/calavero/shared.js`:

| Item ID | Prompt Name | Icon | Source | Used On | After |
| --- | --- | --- | --- | --- | --- |
| `calavero.cracked_prism` | `Cracked prism` | `cracked_prism` | `R03` `mosaic_plinth` | `R05` `aldo` | Replaced by `repaired_prism` |
| `calavero.repaired_prism` | `Repaired prism` | `repaired_prism` | `R05` `aldo` | `R03` `mosaic_plinth` | Installed (`beam_a_locked`) |
| `calavero.botanical_sextant` | `Brass sextant` | `botanical_sextant` | `R06` `vera` | `R06` `zenith_mirror` | Kept |
| `calavero.tuning_spanner` | `Tuning spanner` | `tuning_spanner` | `R02` `dropped_spanner` (from Bellini) | `U02` `baffle_low/mid/high` | Kept |
| `calavero.sluice_pin` | `Sluice pin` | `sluice_pin` | `R08` `sluice_pin` (beside Fisherman) | `U05` `intake_gear` | Installed (`sluice_pin_fitted`) |

*(Satchel peak check: 12 items are consumed before Act 3, leaving at most 13 carried items simultaneously inside the 24-slot satchel. Longest Act 3 prompt `"Use Repaired prism on Phase-Lock Lever"` fits well within `UI_LAYOUT.prompt.w - 30`.)*

### 5.2 Declared puzzle controls

| Control ID | File | Default | Domain | Meaning |
| --- | --- | --- | --- | --- |
| `calavero.belfry_mirror` | `calavero/controls.js` | `'1'` | `['1', '2', '3', '4']` | Belfry Azimuth Mirror (`'3'` = Harbor Horizon) |
| `calavero.conservatory_mirror` | `calavero/controls.js` | `'28 DEG SW'` | `['28 DEG SW', '34 DEG SW', '40 DEG SW']` | Conservatory Zenith Mirror (`'34 DEG SW'`) |
| `selenostat.mirror_b` | `selenostat/controls.js` | `'left'` | `['left', 'center', 'right']` | U03 Gimbal Mirror B (`'right'`, East) |
| `selenostat.mirror_c` | `selenostat/controls.js` | `'right'` | `['left', 'center', 'right']` | U03 Gimbal Mirror C (`'left'`, West) |
| `selenostat.baffle_low` | `selenostat/controls.js` | `'I'` | `['I', 'II', 'III', 'IV']` | U02 Bass Baffle (`'III'`) |
| `selenostat.baffle_mid` | `selenostat/controls.js` | `'II'` | `['I', 'II', 'III', 'IV']` | U02 Tenor Baffle (`'I'`) |
| `selenostat.baffle_high` | `selenostat/controls.js` | `'III'` | `['I', 'II', 'III', 'IV']` | U02 Treble Baffle (`'IV'`) |
| `selenostat.pillar_a` | `selenostat/controls.js` | `70` | `{ min: 0, max: 120 }` | U06 West Pressure Pillar (`40`) |
| `selenostat.pillar_b` | `selenostat/controls.js` | `10` | `{ min: 0, max: 120 }` | U06 Center Pressure Pillar (`40`) |
| `selenostat.pillar_c` | `selenostat/controls.js` | `40` | `{ min: 0, max: 120 }` | U06 East Pressure Pillar (`40`) |
| `selenostat.vernier_outer` | `selenostat/controls.js` | `'46 DEG SW'` | `['22 DEG SW', '28 DEG SW', '34 DEG SW', '40 DEG SW', '46 DEG SW']` | U07 Outer Vernier Ring (`'34 DEG SW'`) |
| `selenostat.vernier_middle` | `selenostat/controls.js` | `'I-III-IV'` | `['I-III-IV', 'I-IV-III', 'IV-I-III', 'III-I-IV', 'III-IV-I']` | U07 Middle Vernier Ring (`'III-I-IV'`) |
| `selenostat.vernier_inner` | `selenostat/controls.js` | `'60 BAR'` | `['30 BAR', '40 BAR', '50 BAR', '60 BAR', '70 BAR']` | U07 Inner Vernier Ring (`'40 BAR'`) |

### 5.3 New Act 3 & Epilogue flags

- **Surface (`calavero.`):** `cracked_prism_taken`, `prism_repaired`, `beam_a_locked`, `beam_b_locked`, `sextant_lent`, `beam_c_locked`, `chord_observed`, `bellini_outsmarted`, `spanner_taken`, `sluice_pin_taken`
- **Underground (`selenostat.`):** `act3_optical_locked`, `act3_acoustic_locked`, `sluice_gear_oiled`, `sluice_pin_fitted`, `sluice_gear_freed`, `u06_entered`, `pillars_equalized`, `act3_hydraulic_locked`, `vane_log_4_read`, `core_iris_open`, `u07_entered`, `tide_leaning` (second master lock), `core_surge_felt`, `vernier_aligned`, `act3_complete`
- **Terrace (`terrace.`):** `epilogue_moonshine_claimed`

### 5.4 New Notebook entries

| Note ID | File | Text | Added | Done |
| --- | --- | --- | --- | --- |
| `calavero.note.sextant` | `calavero/shared.js` | `"Signora Vera's lunar declination for tonight: six degrees shy of forty, south-west. Use her brass sextant on the Conservatory zenith mirror."` | Vera post-Change | `calavero.beam_c_locked` |
| `calavero.note.chord_sketch` | `calavero/shared.js` | `"The culvert on the Upper Terraces: LOW is III, HIGH is one notch above LOW. The cistern in Market Square: all three sum to VIII, no two alike. ..."` | Culvert or Cistern post-Change | `selenostat.act3_acoustic_locked` |
| `calavero.note.epilogue` | `calavero/shared.js` | `"Calavero is holding steady under the moon. Walk home to No. 4 Terrace and check the garden cold-box."` | `PZL-304` Climax | `terrace.epilogue_moonshine_claimed` |
| `selenostat.note.sluice` | `selenostat/notes.js` | `"The U05 tidal intake turbine is salt-seized and missing its bronze pin. Oil it, fit the pin from the sea-bed, and open U06."` | `R08` pin or `U05` gear | `selenostat.act3_hydraulic_locked` |
| `selenostat.note.core` | `selenostat/notes.js` | `"All three master locks are green. Enter the Selenostat Core (U07) through U03's bronze Iris Door and pull the Phase-Lock Lever."` | `selenostat.act3.check_iris` | `selenostat.act3_complete` |

---

## 6. Tileset and existing room updates

### 6.1 Additions to `src/data/zones/selenostat/tileset.js`

| Char | Tile ID | Solid | Art direction (Builder 3) |
| --- | --- | --- | --- |
| `k` | `kelp_silt` | `false` | Wet basalt tunnel slabs streaked with olive-brown tidal silt and glistening kelp |
| `c` | `cavern_wall` | `true` | Carved raw honey-and-slate natural limestone sea-arch cavern wall |
| `a` | `arch_stone` | `false` | Smooth wave-worn natural limestone cavern floor beneath the arch |
| `p` | `core_compass` | `false` | Engraved circular basalt-and-brass lunar ephemeris floor compass |

### 6.2 Existing room updates

| Room | Change |
| --- | --- |
| `calavero.city` | Add base spawns `from_belfry` `(86,10)` & `from_epilogue` `(46,36)`. Add `seabed` music zone first in `variants.changed.musicZones` (`rect: [0, 944, 1536, 208]`, `trackOr('music.seabed', 'music.harbor_changed')`). Add `calavero.city.p6_door` in `variants.changed.doors`. Add `variants.saved` (normal `CITY_GROUND`, `music.epilogue`, service hatches quiet, night ambiance). |
| `terrace.r00` | Add `variants.saved`, `epilogue_trigger`, `terrace.epilogue.finale`, and `saved`-phase responses for Cold-Box, Neighbor, Parapet, Cat, Gull. |
| `selenostat.u02` | Wire `calavero.tuning_spanner` & `changed`-phase interactive tuning on `baffle_low`, `baffle_mid`, `baffle_high`. |
| `selenostat.u03` | Wire `changed`-phase interactive alignment on `mirror_b` & `mirror_c`; add base spawn `from_u07` `(17,22)` & base door `selenostat.u03.south_door` (`when: { flag: 'selenostat.core_iris_open' }`, `blocked: 'selenostat.u03.iris_door.look'`); hide solid `iris_door` when `selenostat.core_iris_open` and show art-only `iris_door_open`. |
| `selenostat.u04` | Add base spawn `from_u05` `(20,20)` & base door `selenostat.u04.u05_door` (`rect: [320, 336, 32, 16]`, `to: 'selenostat.u05'`, `spawn: 'from_u04'`, `when: { phase: 'changed' }`, `blocked: 'selenostat.u04.u05_ladder.look'`); keep `u05_ladder` art-only (`solid: false`) beneath `u05_door`. |

---

## 7. Art and overlay contracts (Builder 3)

All art uses `src/gfx/` allowed canvas calls only (whole-number coordinates, no gradients/curves/`fillText`, pixel bitmap font for numerals/credits).

### 7.1 New sprites & `PROPS` hooks (`src/gfx/sprites.js` & `src/gfx/renderer.js`)

| Sprite / Entity Hook | Room | Visual & Dynamic State Specification |
| --- | --- | --- |
| `azimuth_mirror`, `speaking_tube`, `belfry_oculus`, `optical_shaft_well`, `belfry_bell` | `calavero.belfry` | Rotating brass mirror showing 4 distinct azimuth angles (`calavero.belfry_mirror`); glowing cyan crosshair & beam into `shaft_b_well` when `calavero.beam_b_locked`; engraved `III` sight-mark on `belfry_oculus` |
| `zenith_mirror` | `calavero.city` (`R06`) | Brass conservatory mirror tilted by `calavero.conservatory_mirror`; sharp vertical cyan beam when `calavero.beam_c_locked` |
| `calavero.city.rain_culvert`, `calavero.city.whispering_cistern` | `calavero.city` (`R01`/`R02`) | In `changed` phase: pulsing visual concentric cyan/amber ripple rings cycling `III` -> `I` -> `IV` with legible Roman-numeral tags (100% muted accessibility!) |
| `dropped_spanner`, `sluice_pin_pickup` | `calavero.city` (`R02`/`R08`) | Glinting bronze spanner on cobblestones; bronze crank pin glinting in harbor silt |
| `selenostat.u02.baffle_low/mid/high` | `selenostat.u02` | Fork position slides cleanly across notches `I..IV` from `selenostat.baffle_*` controls; harsh red vibration arcs flatten into serene cyan sine-waves when `selenostat.act3_acoustic_locked` |
| `selenostat.u03.mirror_b/c`, `phase_comparator`, `iris_door_open` | `selenostat.u03` | Live cyan lunar beams from Shafts A/B/C converging onto `phase_comparator`; 3 individual green/amber lamps (`A`, `B`, `C`); open bronze iris petals when `selenostat.core_iris_open` |
| `intake_turbine`, `intake_gear`, `siphon_log`, `kelp_drift` | `selenostat.u05` | Colossal barnacle-crusted bronze turbine wheel spinning cleanly once `selenostat.sluice_gear_freed`; gear pedestal showing oil sheen + seated bronze pin |
| `pressure_pillar`, `pressure_valve`, `reset_chain`, `arch_gauge_board`, `vane_log_4`, `arch_fig_roots`, `arch_fractures` | `selenostat.u06` | Three towering brass pillars displaying live proportional vertical bar gauges + crisp bitmap numerals (`state.controls['selenostat.pillar_a/b/c']`); pale hanging fig roots overhead; glowing hairline arch fractures cooling from pulsing amber-red to calm blue-gray when `selenostat.act3_hydraulic_locked` |
| `foucault_pendulum`, `lunar_ephemeris`, `vernier_console`, `phaselock_lever`, `epilogue_lift` | `selenostat.u07` | 40-ft brass Foucault pendulum swinging across the engraved floor compass beneath converging triple cyan beams; glowing white-gold crosshair when `selenostat.vernier_aligned`; brass elevator cage |
| **5 New Item Icons** | Satchel HUD | `cracked_prism`, `repaired_prism`, `botanical_sextant`, `tuning_spanner`, `sluice_pin` (16x16 crisp pixel icons) |
| **Saved Night City Polish** | `calavero.city` & `terrace.r00` | Warm glowing amber window lanterns across facades, twinkling silver moonlight shimmer on the refilled harbor water, clear starry night sky glow along parapets, zero copper mist |

### 7.2 Four new cinematic overlays (`OVERLAYS` in `src/gfx/renderer.js`)

1. **`phaselock_orbit`:** Full-screen `384x216` SNES centerpiece showing the 40-ft Foucault pendulum snapping from erratic amber wobble into a glowing silver-cyan elliptical orbit as the three moonbeams fuse into a luminous lunar crescent ring!
2. **`moonshine_payoff`:** Warm close-up porthole/panel inset (echoing Act 0's `bottle_reveal`!) showing Aunt Margo's unbroken, frost-beaded emerald bottle of `1974 MOONSHINE` wearing a gleaming `1866 MERIDIAN` brass tag, with the waterproof P.S. note peeking cleanly from beneath the base.
3. **`moonlit_toast`:** Heartwarming `384x216` SNES pixel panorama of Cheryl standing at the west stone parapet of No. 4 Terrace, raising a glowing amber glass toward a silver full Moon above peacefully sleeping, lantern-lit Calavero and its calm, refilled harbor.
4. **`credits_roll`:** Crisp SNES-style indigo-and-brass scrolling credits over the starlit Calavero bay backdrop (printable ASCII only!):
   - Title & tagline (`MOONSHINE` / `A Coastal Mystery of Tides, Brass, and Quiet Competence`)
   - Starring **Cheryl** (Quiet Competence)
   - Cast of Calavero (Tommaso, Inspector Corrado Bellini, Signora Vera, Aldo Ferretti, Nina, Dr. Helena Vane, Great-Aunt Margo, and the 12 Oblivious Citizens of Calavero)
   - Special Thanks to the 1866 Meridian Tidal Commission & Umberto the Pigeon
   - `"Thank you for playing."` + prompt badge (`Press Z or tap to continue`)

---

## 8. Audio and music contracts (Builder 4)

### 8.1 Four new SPC700 tracks (`src/data/music/` + `src/data/music/index.js`)

| Track ID | File | Areas | Meter / BPM | Instrumentation & Mood |
| --- | --- | --- | --- | --- |
| `music.seabed` | `seabed.js` | `R08` Exposed Sea-Bed (`changed`) | 4/4, 72 BPM | Sparse glassy celesta harmonics, wet dripping woodblock/noise percussion, deep hollow sub-bass pad |
| `music.deep_arch` | `deep-arch.js` | `U05` Siphon & `U06` Arch Vault | 5/4, 76 BPM | Sub-oceanic contrabass pad, slow resonant bronze bell tolls, muted limestone creaks, solemn awe |
| `music.core` | `core.js` | `U07` Selenostat Core | 6/4, 118 BPM | Sweeping brass-and-reed orchestral synth, driving celesta pendulum ostinato, shimmering lunar harmonics |
| `music.epilogue` | `epilogue.js` | Saved Calavero (`R02->R01->R00`) & Credits | 3/4, 96 BPM | Warm nylon guitar waltz, gentle celesta lullaby counter-melody, soft coastal surf pad, upright bass; cozy, triumphant, restful |

### 8.2 Nine new Act 3 & Finale SFX (`SFX` in `src/audio/synth.js`)

| SFX ID | Used By | Sonic Design |
| --- | --- | --- |
| `chord_culvert` | `R01` Culvert post-Change, until both are heard | LOW `III` (F#4), a silent middle beat, HIGH `IV` (G4) |
| `chord_cistern` | `R02` Cistern post-Change, until both are heard | MID `I` (D4) alone |
| `chord_triad` | Either landmark once both have been heard | Clear 3-note resonant harmonic sequence matching `III - I - IV` |
| `baffle_slide` | `U02` Resonance Baffles | Heavy bronze fork gliding on brass rail + damped metallic ring |
| `chord_resolve` | `PZL-302` Acoustic Lock | Dissonant beats collapsing cleanly into a pure D-major harmonic fifth |
| `valve_bleed` | `U06` Pressure Valves & Reset | Pressurized pneumatic air hiss + solid cast-iron valve clunk |
| `hydraulic_equalize` | `PZL-303` Hydraulic Lock | Deep resonant cavern chord settling softly into bedrock stillness |
| `iris_open` | `U03` Bronze Iris Door | Interlocking heavy bronze petals grinding smoothly open + deep resonance |
| `phaselock_surge` | `PZL-304` Core Climax | Ascending tri-beam shimmer locking into a majestic low pendulum chime |
| `dispatch_ding` | `R00` Finale Hatch #0 | Crisp pneumatic *CLUNK - HISS - DING!* bell chime |
| `cork_pop` | `R00` Finale Moonshine Toast | Warm celebratory hollow cork pop |

---

## 9. Parallel 4-builder work split (zero merge conflicts)

Every builder owns a strictly disjoint set of files so all four branches can be built in parallel and merged cleanly into `main`.

| Builder | Branch | Exclusive File Ownership | Standalone Test File |
| --- | --- | --- | --- |
| **Builder 1 — Surface, Belfry, Epilogue & Credits Flow** | `task/m4-surface` | `src/data/zones/calavero/*` (adds `rooms/belfry.js`, `controls.js`; updates `rooms/city.js`, `index.js`, `shared.js`, `quarters/*.js`), `src/data/zones/terrace/*` (`rooms/r00.js`, `scripts.js`), `src/engine/script.js` (`title` step), `tests/validate-data.test.js` (`'title'` in `operations`) | `tests/act3-surface.test.js` |
| **Builder 2 — Underground `U05`-`U07`, Baffles, Mirrors B/C & Core Climax** | `task/m4-underground` | `src/data/zones/selenostat/*` (adds `rooms/u05.js`, `rooms/u06.js`, `rooms/u07.js`; updates `rooms/u02.js`, `rooms/u03.js`, `rooms/u04.js`, `controls.js`, `notes.js`, `tileset.js`, `scripts.js`, `index.js`) | `tests/act3-underground.test.js` |
| **Builder 3 — Act 3 Art, Saved Night City & Credits Overlays** | `task/m4-art` | `src/gfx/*` (`tiles.js`, `sprites.js`, `renderer.js`, `ui.js`), `tools/render-m4-art.js` | `tests/gfx-m4.test.js` |
| **Builder 4 — Act 3 Audio & Epilogue Music** | `task/m4-audio` | `src/audio/synth.js`, `src/data/music/seabed.js`, `deep-arch.js`, `core.js`, `epilogue.js`, `src/data/music/index.js` | `tests/audio-m4.test.js` |

### Cross-zone handshake rule (so `validate-data.test.js` passes on every branch!)
- **Builders 3 (Art) and 4 (Audio)** are 100% independent of Builders 1 & 2 (`trackOr()` and sprite fallbacks already exist!). They merge cleanly in any order.
- **Builders 1 (Surface) and 2 (Underground)** touch ZERO overlapping files! Their only runtime cross-zone links are:
  1. `calavero.city.p6_door` <-> `selenostat.u05.p6_door` (both in `variants.changed.doors`)
  2. `calavero` items (`tuning_spanner`, `sluice_pin`) used in `selenostat` (`u02`, `u05`)
  3. `selenostat.act3.check_optical` called from `calavero` (`plaza`, `belfry`, `conservatory`) and `from_epilogue` spawn targeted by `selenostat.act3.climax`
- **Recommended merge sequencing:**
  * Run **Builders 1, 3, and 4** in parallel first (Builder 1 leaves `sluice_arch` as an entity until `U05` lands, and defines `calavero` items/spawns/belfry/epilogue cleanly with `node --test` green), OR launch **Builder 2** right alongside them branching from a 2-minute shared contract stub (or merging Builder 1 -> Builder 2 -> final 10-line `p6_door` + `check_optical` integration commit + end-to-end `tests/playthrough-act3.test.js`). Either way: **ZERO merge conflicts across all 4 branches!**

---

## 10. Softlock proof and acceptance tests

### 10.1 Softlock proof (every Act 3 & Epilogue invariant)

| Invariant | Proof |
| --- | --- |
| **All Act 3 items reachable post-Change** | `oil_can` persists from Act 1 (`R05` stays open). `safety_exemption` is granted alongside `sunlight_covenant` in `PZL-201` (prerequisite for Change) and never consumed. `cracked_prism` (`R03`), `repaired_prism` (`R05`), `botanical_sextant` (`R06`), `tuning_spanner` (`R02`), and `sluice_pin` (`R08` via `R05 -> Clockmaker Stairs -> R07 -> Seawall Steps`) are all on the single connected post-Change surface component. None depend on sealed `P5`. |
| **No dead ends in `PZL-301` (Optical)** | Beam A, B, and C each latch independently when solved and never consume `botanical_sextant`. `belfry` exits safely back to `R04` (`from_belfry`) at any time. `U03` is always reachable via `P4` (auto-opened by Change), `U01`, or `U04` even if optional hatches were left shut. |
| **No dead ends in `PZL-302` (Acoustic)** | `safety_exemption` is never consumed when shown to Bellini; `dropped_spanner` remains at walkable public tile `(56, 39)` until collected; `tuning_spanner` is never consumed. Baffles can be adjusted unlimited times until `III / I / IV` latches. Visual Roman-numeral ripple rings + Notebook sketch guarantee muted parity. |
| **No dead ends in `PZL-303` (Hydraulic)** | `U05` is reachable from BOTH `R08` (`P6`) and `U04` (`u05_door`). `oil_can` is persistent; `sluice_pin` is only taken when fitted to `intake_gear`, which accepts oil and pin in either order. In `U06`, every valve preserves `A + B + C = 120`, out-of-range moves reject atomically with no state corruption, and `reset_chain` unconditionally restores the solvable start `(70, 10, 40)` until `(40, 40, 40)` latches. |
| **No dead ends in `PZL-304` (Core & Epilogue)** | All 3 master locks latch permanently, so `U03 <-> U07` Iris Door never re-locks. Vernier rings can be adjusted unlimited times until all three are in step, and then stay so; blocked lever names every disagreeing ring. Climax executes `phase: 'saved'`, `goto: 'calavero.city', spawn: 'from_epilogue'`, and script-end autosave atomically in one script. `from_epilogue` `(46, 36)` sits on the connected `R02-R01-R00` component with `terrace_door` open, guaranteeing arrival at `R00` Cold-Box and Credits. Re-interacting with `R00` Cold-Box after `epilogue_moonshine_claimed` cleanly replays the finale & credits. |

### 10.2 Milestone 4 acceptance tests

1. **`tests/validate-data.test.js`:** All 10 maps (`terrace.r00`, `calavero.city`, `calavero.belfry`, `selenostat.u01`–`u07`) pass layer, spawn, reach, return-door, control, printable-ASCII, and script validation across all 3 phases (`normal`, `changed`, `saved`).
2. **`tests/act3-puzzles.test.js`:** Tests all 6 completion orders of (`PZL-301`, `PZL-302`, `PZL-303`), both oil/pin orders in `U05`, invalid out-of-range valve pull + Reset Chain + all 3 valid `L/L/R` orders in `U06`, Vernier ring disagreement messages in `U07`, and Cold-Box finale replay in `R00`.
3. **`tests/playthrough-full.test.js`:** Full headless end-to-end golden path from Title (`Start`) -> Act 0 -> Act 1 -> Act 2 -> Great City Change -> Act 3 -> Core Climax -> Epilogue Stroll -> Moonshine Payoff -> Credits -> Return to Title, run **twice** (keyboard-only and pointer-only), plus deterministic serialization comparison and save/reload across every major Act 3 milestone.
4. **Visual & Audio QA:** Render software-canvas PNGs of `calavero.belfry`, `u05`, `u06`, `u07`, Saved Night Calavero (`R02`, `R07`, `R00`), and all 4 new overlays (`phaselock_orbit`, `moonshine_payoff`, `moonlit_toast`, `credits_roll`); verify all 4 new music tracks & 11 new SFX in `tests/audio-m4.test.js`; verify muted accessibility cues on Culvert, Cistern, Belfry, U02 Baffles, U06 Pillars, and U07 Vernier Console.
