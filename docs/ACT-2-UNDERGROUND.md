# Milestone 3 underground build sheet - U03 and U04

**This document spoils Act 2 underground spaces and the Great City Change sequence inside U04.** It covers ONLY the deep Selenostat chambers `selenostat.u03` (Optical Prism Vault) and `selenostat.u04` (Hydraulic Counterweight Shaft & Control Gallery), plus the opened links from `selenostat.u01` and `selenostat.u02`. Surface Calavero Act 2 and Post-Change work is intentionally held until the Calavero surface architecture overhaul lands.

Read [Architecture](ARCHITECTURE.md) and [Conventions](CONVENTIONS.md) first. [Puzzles](PUZZLES.md) covers the full dependency DAG across Acts 0-3 and [ACT-1](ACT-1.md) covers `U01` and `U02`.

Contents: [1 Scope and topology](#1-scope-and-topology) - [2 U03 Optical Prism Vault](#2-u03-optical-prism-vault) - [3 U04 Hydraulic Counterweight Shaft](#3-u04-hydraulic-counterweight-shaft-and-control-gallery) - [4 Tileset additions](#4-tileset-additions) - [5 Flags, controls and notebook](#5-flags-controls-and-notebook) - [6 Scripts and puzzles](#6-scripts-and-puzzles) - [7 Art and audio hooks](#7-art-and-audio-hooks) - [8 Future surface city wiring](#8-future-surface-city-wiring) - [9 Verified reachability](#9-verified-reachability)

**Conventions in this sheet.** Tiles are `(column, row)` from the top-left, starting at 0. Tile foot centers are `[16*c+8, 16*r+8]`. Ranges are inclusive. All in-game text is printable ASCII.

## 1. Scope and topology

With M3 Underground, the four upper Selenostat chambers form a full four-room loop beneath Calavero:

```
   [P1 Bakery]     [P5 Conservatory]         [P2 Bell-Tower (1-way)]
        |                  |                            |
        v                  v                            v
  +------------------------+      east_door       +------------------------+
  |   selenostat.u01       | <=================>  |   selenostat.u02       |
  | Pneumatic Relay Hall   |  (u02_bulkhead_open) | Acoustic Dampener Hall |
  +------------------------+                      +------------------------+
              |                                                |
     south_door (u03_door_open)                       south_door (u02_bulkhead_open)
              |                                                |
              v                                                v
  +------------------------+      west_door       +------------------------+
  |   selenostat.u03       | <=================>  |   selenostat.u04       |
  | Optical Prism Vault    | (u04_u03_hatch_open) | Counterweight & Ctrl   |
  |  [P4 hatch -> R03*]    |                      |  [P3 deadbolt -> R05*] |
  |  [Iris Door -> U07 M4] |                      |  [Ladder -> U05 M4]    |
  +------------------------+                      +------------------------+
```

`*` Because the Calavero surface city is undergoing an architecture overhaul in parallel, `P3` (`u04.p3_deadbolt` + `u04.p3_stair_door`) and `P4` (`u03.p4_ceiling_hatch`) are implemented as interactive scripted entities inside `U03`/`U04` rather than cross-map doors, keeping `src/data/zones/calavero/*` untouched with zero merge conflicts. Section 8 specifies the exact door definitions to enable once the overhauled city exposes `from_p3` and `from_p4`.

### Former M2 frontier doors opened

| Room | Change |
| --- | --- |
| `selenostat.u01` | Adds spawn `from_u03` at `(15,19)` (`[248, 312]`, facing `up`) and bidirectional door `selenostat.u01.south_door` (`rect: [240, 336, 32, 16]`) to `selenostat.u03` spawn `from_u01`, gated on `selenostat.u03_door_open`. The `u03_wheel` entity opens `selenostat.u03_door_open` unconditionally and hides once open. |
| `selenostat.u02` | Removes M2 frontier entity `u04_bulkhead`. Adds spawn `from_u04` at `(22,18)` (`[360, 296]`, facing `up`) and bidirectional door `selenostat.u02.south_door` (`rect: [352, 320, 32, 16]`) to `selenostat.u04` spawn `from_u02`, gated on `calavero.u02_bulkhead_open`. |

## 2. U03, Optical Prism Vault

`selenostat.u03`, **34x26 tiles** (`544x416` px), tileset `selenostat`, `music.selenostat`.

Symmetrical optical rotunda with three vertical light-wells (`A` north beneath Mosaic Plaza, `B` east beneath the Sea-Beacon Bell-Tower, `C` west beneath the Glass Conservatory), rotating floor brass gimbal reflectors, a central Selenium Phase Comparator, four corner abyssal light-moats, ceiling hatch `P4`, and the monumental bronze Iris Door south to `U07` (locked M3 frontier until M4).

### 2.1 Authoritative ground grid (34x26)

```u03
   0         1         2         3
   0123456789012345678901234567890123
00 ##################################
01 ##################################
02 ################DD####DD##########
03 #................................#
04 #................................#
05 #..======...oooooooooo...======..#
06 #..=vvvv=...oooooooooo...=vvvv=..#
07 #..=vvvv=...oooooooooo...=vvvv=..#
08 #..=vvvv=...oooooooooo...=vvvv=..#
09 #..======...oooooooooo...======..#
10 #...........oooooooooo...........#
11 #..ggggoooooooooooooooooooogggg..#
12 #..ggggoooooooooooooooooooogggg..D
13 #..ggggoooooooooooooooooooogggg..D
14 #..ggggoooooooooooooooooooogggg..#
15 #..ggggoooooooooooooooooooogggg..#
16 #...........oooooooooo...........#
17 #..======...oooooooooo...======..#
18 #..=vvvv=...oooooooooo...=vvvv=..#
19 #..=vvvv=...oooooooooo...=vvvv=..#
20 #..=vvvv=...oooooooooo...=vvvv=..#
21 #..======...oooooooooo...======..#
22 #................................#
23 #................................#
24 ###############DDDD###############
25 ##################################
```

### 2.2 Spawns and doors

| Spawn | Tile | Pixels | Facing |
| --- | --- | --- | --- |
| `from_u01` | `(16,4)` | `[264, 72]` | `down` |
| `from_u04` | `(31,12)` | `[504, 200]` | `left` |
| `from_p4` | `(22,4)` | `[360, 72]` | `down` |

| Door | Tiles | Rect | To | When | Blocked |
| --- | --- | --- | --- | --- | --- |
| `selenostat.u03.north_door` | `16-17,2` | `[256, 32, 32, 16]` | `selenostat.u01` `from_u03` | `selenostat.u03_door_open` | `selenostat.u01.u03_wheel.turn` |
| `selenostat.u03.east_door` | `33,12-13` | `[528, 192, 16, 32]` | `selenostat.u04` `from_u03` | `selenostat.u04_u03_hatch_open` | `selenostat.u03.east_door.look` |

### 2.3 Entities

All IDs are `selenostat.u03.<slug>`. Every standing prop is solid and responds to keyboard interaction from every walkable cardinal side.

| Slug | Prompt name | Tile / Footprint | Solid | Reach | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `mirror_a` | `Gimbal Mirror A` | `16-17,7` `[256,112,32,16]` | yes | `(16,8) (17,8) (16,6) (17,6)` | `gimbal_mirror_a` | PZL-201. Controls `selenostat.mirror_a` (`off` / `aux`; locked to `lunar` post-Change) |
| `aux_power_relay` | `Aux Power Relay` | `(11,7)` | yes | `(11,8) (12,7) (10,7) (11,6)` | `aux_power_relay` | PZL-201 selenium photo-cell directly west of Mirror A |
| `shaft_a_plaque` | `Shaft A Plaque` | `(13,5)` | yes | `(13,6) (13,4) (12,5) (14,5)` | `shaft_plaque` | Reads `SHAFT A: MOSAIC COMPASS -- OBSTRUCTED` / `CLEAR` |
| `phase_comparator` | `Phase Comparator` | `16-17,12-13` `[256,192,32,32]` | yes | `(16,14) (17,14) (16,11) (17,11) (15,12) (18,12)` | `phase_comparator` | Central 3-beam Selenium Phase Comparator (A/B/C lamps) |
| `mirror_b` | `Gimbal Mirror B` | `(25,13)` | yes | `(25,14) (25,12) (24,13) (26,13)` | `gimbal_mirror_b` | Shaft B (Sea-Beacon Bell-Tower) reflector; tuned in M4 |
| `mirror_c` | `Gimbal Mirror C` | `(8,13)` | yes | `(8,14) (8,12) (7,13) (9,13)` | `gimbal_mirror_c` | Shaft C (Glass Conservatory) reflector; tuned in M4 |
| `vane_log_3` | `Engraved plate` | `(10,2)` | yes | `(10,3)` | `vane_log_3` | Dr. Helena Vane's Log #3 (disguised civic skylights) |
| `p4_ceiling_hatch` | `Ceiling hatch` | `22-23,2` `[352,32,32,16]` | yes | `(22,3) (23,3)` | `p4_ceiling_hatch` | Passage P4 under Mosaic Plaza (sealed pre-Change; unsealed preview post-Change until city overhaul) |
| `iris_door` | `Bronze Iris Door` | `15-18,24` `[240,384,64,16]` | yes | `(16,23) (17,23)` | `iris_door` | M3 frontier door to `U07` (The Selenostat Core); 3 dark master lock lamps |

## 3. U04, Hydraulic Counterweight Shaft and Control Gallery

`selenostat.u04`, **36x26 tiles** (`576x416` px), tileset `selenostat`, `music.selenostat`.

Multi-tier riveted industrial chamber housing the colossal twin cast-iron counterweights (`cols 8-18, rows 6-11`), the precision Trim Balance Pan and Clutch Gauge (`row 13`), the elevated east Sub-Harbor Control Gallery (`cols 23-33, rows 7-15`, accessed via industrial steps `s` on its north, west, and south sides), the Passage `P3` inner deadbolt (`cols 0-1, rows 18-20`), and the south balcony overlooking the flooded `U05` Tidal Intake Siphon sump (`cols 13-28, rows 22-23`).

### 3.1 Authoritative ground grid (36x26)

Normal phase (`w` is flooded `brine_water`). In `variants.changed.ground`, rows 22-23 replace every `w` with `v` (`deep_shaft`), visually draining the lower brine sump down into `U05`.

```u04
   0         1         2         3
   012345678901234567890123456789012345
00 ####################################
01 ####################################
02 ######################DD############
03 #..................................#
04 #..................................#
05 #......=============...............#
06 #......=vvvvvvvvvvv=..====sss=====.#
07 #......=vvvvvvvvvvv=..=zzzzzzzzzzz.#
08 #......=vvvvvvvvvvv=..=zzzzzzzzzzz.#
09 #......=vvvvvvvvvvv=..=zzzzzzzzzzz.#
10 #......=vvvvvvvvvvv=..szzzzzzzzzzz.#
11 #......=vvvvvvvvvvv=..szzzzzzzzzzz.#
12 D......=============..szzzzzzzzzzz.#
13 D......ggggggggggggg..=zzzzzzzzzzz.#
14 #......ggggggggggggg..=zzzzzzzzzzz.#
15 #......ggggggggggggg..=zzzzzzzzzzz.#
16 #.....................====sss=====.#
17 #..................................#
18 #..................................#
19 D..................................#
20 D..................................#
21 #...........========ll========.....#
22 #...........=wwwwwwwwwwwwwwww=.....#
23 #...........=wwwwwwwwwwwwwwww=.....#
24 #...........==================.....#
25 ####################################
```

### 3.2 Spawns and doors

| Spawn | Tile | Pixels | Facing |
| --- | --- | --- | --- |
| `from_u02` | `(22,4)` | `[360, 72]` | `down` |
| `from_u03` | `(2,12)` | `[40, 200]` | `right` |
| `from_p3` | `(2,19)` | `[40, 312]` | `right` |

| Door | Tiles | Rect | To | When | Blocked |
| --- | --- | --- | --- | --- | --- |
| `selenostat.u04.north_door` | `22-23,2` | `[352, 32, 32, 16]` | `selenostat.u02` `from_u04` | always | - |
| `selenostat.u04.west_door` | `0,12-13` | `[0, 192, 16, 32]` | `selenostat.u03` `from_u04` | `selenostat.u04_u03_hatch_open` | `selenostat.u04.u03_hatch.open` |

### 3.3 Entities

All IDs are `selenostat.u04.<slug>`.

| Slug | Prompt name | Tile / Footprint | Solid | Reach | When | Sprite | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `u03_hatch` | `Vault hatch` | `(1,11)` | yes | `(2,11) (1,12) (1,10)` | not `u04_u03_hatch_open` | `u03_hatch` | Unconditional release opening `U04` <-> `U03` |
| `p3_deadbolt` | `Passage deadbolt` | `(1,18)` | yes | `(2,18) (1,19) (1,17)` | always | `p3_deadbolt` | Unconditional release setting `selenostat.p3_pipefitter_open` (ready for `R05` P3 door) |
| `p3_stair_door` | `Clockmaker's Lane` | `0,19-20` `[0,304,16,32]` | yes | `(1,19) (1,20)` | always | `p3_stair_door` | Passage P3 maintenance door (entity until city overhaul adds `from_p3`) |
| `counterweight_west` | - | `(11,8)` | no | none | always | `counterweight` | Colossal iron counterweight hanging in shaft (dropped post-Change) |
| `counterweight_east` | - | `(15,8)` | no | none | always | `counterweight` | Second colossal iron counterweight (dropped post-Change) |
| `shaft_plaque` | `Counterweights` | `(13,12)` | no | `(13,13)` | always | `shaft_plaque` | Mounted on south shaft rail; inspect counterweights pre/post-Change |
| `trim_pan` | `Trim Balance Pan` | `(11,13)` | yes | `(11,14) (10,13) (12,13)` | always | `trim_pan` | PZL-203. Engraved `1.00 KG MERIDIAN`; accepts `calavero.meridian_brass_weight` |
| `clutch_gauge` | `Clutch Gauge` | `(15,13)` | yes | `(15,14) (14,13) (16,13)` | always | `clutch_gauge` | PZL-203. Reads `SURFACE SLUICE CLUTCH ENGAGED - PIER CAPSTAN` until capstan pulled |
| `interlock_console` | `Interlock Console` | `26-28,8` `[416,128,48,16]` | yes | `(26,9) (27,9) (28,9)` | always | `interlock_console` | PZL-202. Shows live status of AUX POWER / TELEMETRY / BALLAST; accepts `selenostat.telemetry_card` |
| `diagnostic_printer` | `Diagnostic Printer` | `(31,8)` | yes | `(31,9) (30,8) (32,8)` | always | `diagnostic_printer` | Silent pre-Change; prints Dry-Dock Calibration Lockdown & Act 3 checklist post-Change |
| `emergency_lever` | `Emergency Lever` | `(27,12)` | yes | `(27,13) (27,11) (26,12) (28,12)` | always | `emergency_lever` | PZL-204. Names missing interlocks when blocked; triggers Great City Change when all 3 are GREEN |
| `u05_ladder` | `Service ladder` | `20-21,21` `[320,336,32,16]` | yes | `(20,20) (21,20)` | always | `u05_ladder` | Flooded pre-Change; drained M3 frontier message ready for M4 `U05` |

## 4. Tileset additions

Added to `src/data/zones/selenostat/tileset.js` alongside the M2 Selenostat tiles:

| Char | Tile ID | Solid | Fallback today (`gfx/tiles.js`) | Target art (M3 Art) |
| --- | --- | --- | --- | --- |
| `o` | `optical_floor` | no | Basalt paving | Dark slate inlaid with brass optical degree tracks & quartz index lines |
| `s` | `basalt_steps` | no | Steps (`steps` regex) | Riveted industrial iron-and-basalt catwalk stairs |
| `w` | `brine_water` | yes | Animated dark cyan water (`water` regex) | Swirling dark subterranean tidal brine with faint sea-foam shimmer |

## 5. Flags, controls and notebook

### 5.1 Declared puzzle controls (`src/data/zones/selenostat/controls.js`)

`src/data/index.js` now merges `controls` from every zone into `CONTENT.controls`.

| Control ID | Default | Domain | Meaning |
| --- | --- | --- | --- |
| `selenostat.mirror_a` | `'off'` | `['off', 'aux', 'lunar']` | U03 Gimbal Mirror A detent: `'off'` (unaligned), `'aux'` (Act 2 auxiliary power relay), `'lunar'` (advanced automatically by `PZL-204` to aim south at the Phase Comparator for M4 `PZL-301`) |

### 5.2 Flags

| Flag ID | Set by | Meaning |
| --- | --- | --- |
| `selenostat.u03_door_open` | `u01.u03_wheel` or `u03.north_door` | Manual wheel door between `U01` and `U03` is open |
| `selenostat.u04_u03_hatch_open` | `u04.u03_hatch` or `u04.west_door` | Cross-gallery hatch between `U04` and `U03` is open |
| `selenostat.p3_pipefitter_open` | `u04.p3_deadbolt` | Passage `P3` deadbolt released from inside `U04` |
| `selenostat.trim_weight_placed` | `u04.trim_pan` | `calavero.meridian_brass_weight` installed on the 1 kg trim balance pan |
| `selenostat.act2_aux_power_on` | `selenostat.act2.check_aux_power` | Both `calavero.awning_retracted` and `selenostat.mirror_a === 'aux'` hold |
| `selenostat.act2_telemetry_on` | `u04.interlock_console` | `selenostat.telemetry_card` slotted into the U04 Control Gallery |
| `selenostat.act2_ballast_ready` | `selenostat.act2.check_ballast` | Both `selenostat.trim_weight_placed` and `calavero.harbor_capstan_pulled` hold |
| `selenostat.act2_complete` | `selenostat.act2.great_city_change` | Emergency Vent & Ballast Drop triggered (`state.cityPhase === 'changed'`) |

### 5.3 Notebook entries (`src/data/zones/selenostat/notes.js`)

| Note ID | Text | Added | Done |
| --- | --- | --- | --- |
| `selenostat.note.aux_power` | "U03 Shaft A is dark beneath Mosaic Plaza. Retract the cafe awning and aim Gimbal Mirror A at the Auxiliary Power Relay." | Mirror A / Relay / Plaque / Console / Blocked Lever | `selenostat.act2_aux_power_on` |
| `selenostat.note.telemetry` | "Slot Dr. Vane's brass telemetry card from the U01 mezzanine into the U04 Control Gallery console." | Console / Blocked Lever | `selenostat.act2_telemetry_on` |
| `selenostat.note.ballast` | "U04 Ballast needs the 1 kg Meridian weight on its trim pan and the harbor pier capstan clutch disengaged." | Trim Pan / Clutch Gauge / Console / Blocked Lever | `selenostat.act2_ballast_ready` |
| `selenostat.note.dry_dock` | "Dry-Dock Calibration Lockdown active. Before King Tide: align the 3 lunar beams, tune the 3 acoustic baffles, and equalize the foundation arch." | `PZL-204` Great City Change | M4 |

## 6. Scripts and puzzles

All scripts live in `src/data/zones/selenostat/scripts.js`.

### 6.1 `PZL-201` (Underground half -- Optical Auxiliary Power)

- **`selenostat.u03.mirror_a.use`**:
  - In `normal` phase, offers `(Aim at Auxiliary Power Relay)`, `(Return to Unaligned)`, and `(Leave it)` (cancel).
  - Writes `selenostat.mirror_a` via `writeControls`, plays `lever_latch`, and calls `selenostat.act2.check_aux_power`.
  - If `calavero.awning_retracted` is already true, `selenostat.act2_aux_power_on` immediately turns GREEN. Otherwise Mirror A stays at `'aux'` and logs `selenostat.note.aux_power`; whenever the surface awning script later sets `calavero.awning_retracted` and runs `selenostat.act2.check_aux_power`, AUX POWER turns GREEN automatically.
  - After `PZL-204`, `selenostat.mirror_a` is `'lunar'` (aimed south at the Phase Comparator) and `mirror_a` switches to examine-only until M4.

### 6.2 `PZL-202` (Telemetry Authorization)

- **`selenostat.u04.interlock_console.slot`** (`use` of `selenostat.telemetry_card` on `selenostat.u04.interlock_console`):
  - Takes `selenostat.telemetry_card`, sets `selenostat.act2_telemetry_on`, ticks off `selenostat.note.telemetry`, plays `lever_latch` + `puzzle_solve`.
  - Duplicate attempts return `{ end: true, success: false }` safely.
- **`selenostat.u04.interlock_console.look`**:
  - Displays the live GREEN/RED state of all three interlock lamps (`AUX POWER`, `TELEMETRY`, `BALLAST`) and adds any missing Act 2 notes.

### 6.3 `PZL-203` (Underground half -- Trim Balance & P3 Shortcut)

- **`selenostat.u04.p3_deadbolt.unbolt`**: Unconditionally sets `selenostat.p3_pipefitter_open`, plays `lever_latch` + `puzzle_solve`.
- **`selenostat.u04.u03_hatch.open`**: Unconditionally sets `selenostat.u04_u03_hatch_open`, plays `bulkhead_open` + `puzzle_solve`.
- **`selenostat.u04.trim_pan.place`** (`use` of `calavero.meridian_brass_weight` on `selenostat.u04.trim_pan`):
  - Takes `calavero.meridian_brass_weight`, sets `selenostat.trim_weight_placed`, plays `lever_latch`, and calls `selenostat.act2.check_ballast`.
  - Order-independent with `calavero.harbor_capstan_pulled`: whichever happens second flips `selenostat.act2_ballast_ready` to true.

### 6.4 `PZL-204` (Emergency Vent & Ballast Drop -- The Great City Change)

- **`selenostat.u04.emergency_lever.pull`**:
  - Already in `changed` phase: idempotent dry-dock reminder.
  - Any interlock missing: plays `ui_cancel` and names **every** missing interlock beside its RED lamp (`AUX POWER`, `TELEMETRY`, `BALLAST`), logging its note.
  - All three interlocks GREEN: runs **`selenostat.act2.great_city_change`**:
    1. `lever_latch` + `wrongness_thrum` + `shake: 0.35` (24 ticks) -- red lever clanks down, gauges snap amber.
    2. Camera pans to counterweight shaft `[216, 136]` (35 ticks) -- `shaft_drop` + `shake: 0.75` + `wrongness: 0.55` (48 ticks) -- twin counterweights plunge eighty feet.
    3. Camera pans to south brine sump `[336, 360]` (35 ticks) -- `shutter_slam` + `shake: 0.45` + `wrongness: 0.25` (32 ticks) -- `writeControls` sets `selenostat.mirror_a = 'lunar'`, `{ phase: 'changed' }` flips `state.cityPhase` to `'changed'` (draining the sump rows 22-23 from `w` to `v` live on camera!), sets `selenostat.act2_complete`, ticks off `critical` and `deeper`, and logs `selenostat.note.dry_dock`.
    4. Camera pans to Control Gallery printer `[472, 136]` (30 ticks) -- `magnetic_clack` + `puzzle_solve` -- ticker prints `DRY-DOCK CALIBRATION LOCKDOWN ACTIVE`.
    5. Camera returns to Cheryl (`camera: null, ticks: 24`).

### 6.5 M3 Underground Frontier Doors (ready for M4)

- **`selenostat.u03.iris_door`** (south wall of `U03`): monumental bronze Iris Door to `U07` (The Selenostat Core), displaying three dark red/off master lock lamps (`OPTICAL`, `ACOUSTIC`, `HYDRAULIC`).
- **`selenostat.u04.u05_ladder`** (south balcony of `U04`): flooded pre-Change; post-Change visibly dry over the drained `deep_shaft` sump with M3 frontier message ready for M4 `U05` Tidal Intake Siphon.

## 7. Art and audio hooks

All new entity sprites fall back cleanly to placeholder crates until M3 Art paints them; zero code changes in `selenostat/*` are needed when Art lands.

### 7.1 Sprites for M3 Art (`src/gfx/sprites.js` & `src/gfx/renderer.js`)

| Sprite slug | Room | Size (suggested) | Dynamic state hooks (`PROPS` by full entity ID) |
| --- | --- | --- | --- |
| `gimbal_mirror_a` | `u03` | `32x28` | State from `controlValue('selenostat.mirror_a')` (`off`, `aux`, `lunar`) + bright golden-cyan light beam west to `aux_power_relay` when `selenostat.act2_aux_power_on` |
| `gimbal_mirror_b`, `gimbal_mirror_c` | `u03` | `20x24` | Dim brass gimbal pre-Change; faint vertical cyan shafts in `changed` phase |
| `aux_power_relay` | `u03` | `20x26` | Dark glass cell pre-power; glowing emerald-cyan indicator lamp when `selenostat.act2_aux_power_on` |
| `shaft_plaque` | `u03`, `u04` | `16x20` | Engraved brass stanchion plaque |
| `phase_comparator` | `u03` | `36x40` | Central brass optical drum with 3 lamps (`A`, `B`, `C`), blinking amber in `changed` phase |
| `vane_log_3` | `u03` | `22x26` | Engraved brass wall plate (cyan-brass accent matching `vane_log_1`/`vane_log_2`) |
| `p4_ceiling_hatch` | `u03` | `32x24` | Sealed quartz rim pre-Change; open iron ladder shaft with curling mist in `changed` phase |
| `iris_door` | `u03` | `64x36` | Interlocking bronze iris petals with 3 dark master lock lamps |
| `u03_hatch` | `u04` | `20x24` | Bronze release wheel beside west doorway |
| `p3_deadbolt` | `u04` | `18x22` | Heavy horizontal sliding brass deadbolt (latched vs drawn via `selenostat.p3_pipefitter_open`) |
| `p3_stair_door` | `u04` | `20x36` | Riveted pipefitter's access door marked `P3` |
| `counterweight` | `u04` | `28x44` | Suspended high on chains pre-Change; dropped deep in shaft (`changed` phase) |
| `trim_pan` | `u04` | `22x24` | Tilted empty pan vs level pan holding the 1 kg Meridian brass weight (`selenostat.trim_weight_placed`) |
| `clutch_gauge` | `u04` | `18x26` | Red `ENGAGED` needle vs green `DISENGAGED` needle (`calavero.harbor_capstan_pulled`) |
| `interlock_console` | `u04` | `48x30` | 3 live lamps (`AUX`, `TEL`, `BAL`) flipping individually from vermilion to bright emerald + seated brass card when `selenostat.act2_telemetry_on` |
| `diagnostic_printer` | `u04` | `20x26` | Idle brass ticker pre-Change; trailing paper tape strip in `changed` phase |
| `emergency_lever` | `u04` | `20x28` | Tall vermilion floor lever (upright pre-Change; pulled down in `changed` phase) |
| `u05_ladder` | `u04` | `32x24` | Iron ladder descending into brine (pre-Change) vs dry dark shaft (post-Change) |

### 7.2 Audio hooks for M3 Audio

- `u01`–`u04` currently use `music.selenostat`. Once M3 Audio ships `music.selenostat_changed` (7/8, 104 BPM intensified pressure pulse), add `variants.changed.music = 'music.selenostat_changed'` to `u01.js`–`u04.js`.
- All SFX used in `u03`/`u04` scripts (`bulkhead_open`, `lever_latch`, `puzzle_solve`, `ui_cancel`, `wrongness_thrum`, `shaft_drop`, `shutter_slam`, `magnetic_clack`) already exist in `src/audio/synth.js`.

## 8. Future surface city wiring

Once the Calavero surface architecture overhaul lands and Act 2 surface quests are added:

1. **Cross-zone interlock triggers:**
   - When `PZL-201` retracts the Mosaic Plaza awning, set `calavero.awning_retracted` and call `{ run: 'selenostat.act2.check_aux_power' }`.
   - When `PZL-203` pulls the Harbor Pier Capstan, set `calavero.harbor_capstan_pulled` and call `{ run: 'selenostat.act2.check_ballast' }`.
2. **Passage `P3` (`U04` <-> `R05`):**
   - Replace `selenostat.u04.p3_stair_door` with door `selenostat.u04.p3_door` (`rect: [0, 304, 16, 32]`, `to: 'calavero.city'`, `spawn: 'from_p3'`, `when: { flag: 'selenostat.p3_pipefitter_open' }`, `blocked: 'selenostat.u04.p3_deadbolt.unbolt'`), paired with `calavero.city.p3_drain` pointing to `selenostat.u04` spawn `from_p3`.
3. **Passage `P4` (`U03` <-> `R03`):**
   - Add `variants.changed.doors` to `selenostat.u03` with `selenostat.u03.p4_hatch` (`rect: [352, 32, 32, 16]`, `to: 'calavero.city'`, `spawn: 'from_p4'`) and add `when: { not: { phase: 'changed' } }` to `p4_ceiling_hatch`, paired with `calavero.city` `variants.changed.doors` pointing to `selenostat.u03` spawn `from_p4`.

## 9. Verified reachability

All checks below are enforced automatically in `tests/underground-m3.test.js` using the engine's real `buildCollisionGrid`, `findPath`, `findPathToEntity`, `step`, and `createDriver`:

| Check | Result |
| --- | --- |
| Room dimensions & sump drain | `u03` is `34x26`; `u04` is `36x26`; `u04` rows 22-23 drain cleanly from `brine_water` (`w`) to `deep_shaft` (`v`) in `changed` phase |
| Full spawn-to-target reachability | Every spawn in `U01`, `U02`, `U03`, and `U04` reaches every interactive entity and every open doorway in both `normal` and `changed` phases |
| Standing props & keyboard interaction | Every solid prop in `U03` and `U04` blocks Cheryl and answers keyboard interaction from every walkable cardinal side |
| Four-room underground loop | `U01` <-> `U03` <-> `U04` <-> `U02` <-> `U01` traversed end-to-end by both keyboard-only and pointer-only drivers |
| Prompt width | All 13 carried items fit `Use ITEM on NAME` within `UI_LAYOUT.prompt.w - 12` on every `U03` and `U04` target |
| Puzzle mechanics | `PZL-201` (Mirror A control, both orders), `PZL-202` (Telemetry card slot), `PZL-203` (Trim Balance Pan + `P3` deadbolt), and `PZL-204` (every missing-interlock refusal + full Great City Change climax) verified via player intents |
| Software-canvas render smoke test | `U03` and `U04` render opaque full frames cleanly in both `normal` and `changed` phases |
