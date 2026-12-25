# Milestone 2 build sheet - Calavero and the first descent

**This document spoils Act 1.** It covers PZL-101 to PZL-103, the whole surface town, and the chambers U01 and U02. Read [Architecture](ARCHITECTURE.md) and [Conventions](CONVENTIONS.md) first. [GDD section 4](GDD.md#4-map-atlas) has the wider world and [Puzzles](PUZZLES.md) has the later acts.

Contents: [1 Decision](#1-the-decision-one-continuous-town) - [2 City map](#2-the-city-map) - [3 Life, sightlines and music](#3-life-sightlines-and-music) - [4 City objects](#4-city-objects) - [5 U01](#5-u01-pneumatic-relay-hall) - [6 U02](#6-u02-acoustic-dampener-gallery) - [7 Cast](#7-cast) - [8 Items, flags, notes](#8-items-flags-and-notes) - [9 Scripts](#9-scripts) - [10 Leaving R00](#10-leaving-r00-and-the-end-of-milestone-2) - [11 Engine changes](#11-engine-and-renderer-changes) - [12 Work split](#12-work-split) - [13 Reachability](#13-reachability) - [14 Acceptance](#14-acceptance)

**Conventions in this sheet.** Tiles are `(column, row)` from the top-left, starting at 0. The foot position for a tile is `[16*c+8, 16*r+8]`. Ranges are inclusive, so solid `42-43,25` is the rect `[672, 400, 32, 16]`. All game text is printable ASCII. In-game text is in quotes.

## 1. The decision: one continuous town

Calavero is **one map**, `calavero.city`, 96x72 tiles (1536x1152 px), 4 screens wide and 5.3 tall. R01 to R08 stop being rooms and become **quarters** of that map. Their codes stay in use as names for places.

Why one map rather than two districts:

- The reveal works. Cheryl leaves a walled 28x20 terrace and the camera pans down over the entire town to the sea.
- Nothing loads between quarters, so streets can wind, meet and overlap. Two districts would put a fade across the footbridge, the South Steps and the Clockmaker stairs, which are the three routes the Great City Change plays with.
- R08 can be the actual harbor floor. When the bay drains, the water Cheryl has walked beside for two acts becomes ground, and she goes down the same steps.
- The cost is low. The map is smaller than the 100x80 district in `tests/engine.test.js`. Measured figures are in section 13.

The drawbacks, and what answers them: one music track would cover everything (music zones, 3.4), the room banner would show once (district banners, 3.4), and one room file would cause merge conflicts (one content file per quarter, section 12).

Total maps in the finished game: **10**. They are `terrace.r00`, `calavero.city`, `calavero.belfry` (a 16x12 lantern room, built in M4) and `selenostat.u01` to `u07`. The bakery, Aldo's workshop, the barber, the tavern and the archive are open fronts and courtyards on the street, with no interior rooms.

## 2. The city map

### 2.1 Overview

```
        WEST SEA                                                    EAST
   ~ |                     [R00 gate]
   ~ |                         |
   ~ |  R06 GLASS          R01 UPPER TERRACES ------ R04 BELL-TOWER ALLEY
   ~ |  CONSERVATORY ----- promenade / lower         piazza -> dogs -> tower P2
   ~ |  P5                 terrace                        |
   ~ |   |      \            /    \ grand                 | alley steps
   ~ |   |       CISTERN STAIR     \ switchback           |
   ~ |   |       /     \            \                     |
   ~ |  R05 CLOCKMAKER  \------ R02 MARKET SQUARE --------+
   ~ |  LANE, ARCHIVE           P1, cistern, bakery       |             ~
   ~ |  P3 (M3)                     |        \---- R03 MOSAIC PLAZA     ~
   ~ |   |                          | East            P4 (M3)           ~
   ~ |   | Clockmaker               | Footbridge       | South Steps    ~
   ~ |   | stairs                   | [X Change]       | [X Change]     ~
   ~ |  R07 HARBOR QUAY ------------+------------------+--------        ~
   ~ |                seawall steps |      | pier                       ~
   ~ ~ ~ ~ ~ ~ ~ ~ ~  R08 bay, then sea-bed (Change)  P6 (M4)  ~ ~ ~ ~ ~
```

### 2.2 Ground, normal phase

This is the authoritative layout. Copy the 96 characters after each row number verbatim into `calavero/map.js` as `CITY_GROUND`.

```city-normal
   0         1         2         3         4         5         6         7         8         9     
   012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345
00 ~~~~GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG
01 ~~~~GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG
02 ~~~~GGGGGGGGGGGGGGGGGGGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
03 ~~~~GGGGGGGGGGGGGGGGGGGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
04 ~~~~GGGGGGGGGGGGGGGGGGGGGGGBBBBBBBBBBBBBBBBBBBBDDBBBBBBBBBBBBGGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
05 ~~~~GGGGGGGGGGGGGGGGGGGGGGGBBBBBBBBB.........................GGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
06 ~~~~GGGGGGGGGGGGGGGGGGGGGGGBBBBBBBBB...............GG........GGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
07 ~~~~<BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.........................GGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
08 ~~~~<..GiiiiiiiiiiiiiiiBBBBBBBBBBBBB.........................GGGGGGBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
09 ~~~~<..GiiiiiiiiiiiiiiiG...BBBBBB####sss################sss####GGGGB.............BBBBBDDBBBBBBBB
10 ~~~~<..GiiiiiiiiiiiiiiiG...BBBBBB####sss################sss####BBBBB.............BB........BBBBB
11 ~~~~<..GiffffGffGfffGGiG...BBBBBB...........................G....................BB........BBBBB
12 ~~~~<..GifffffffffffffiG.........................................................ss........BBBBB
13 ~~~~<..GifffffffffffffiG.........................................................ss........BBBBB
14 ~~~~<..GiGffffffffffffiG.......................................BBBBB..GG.........BB........BBBBB
15 ~~~~<..GifffffffffffffiG...BBBBBB..............................BBBBB.............BB........BBBBB
16 ~~~~<..GifffffffffffffiG...BBBBBBsss###########sss#############GGGGGGGGBssssBBBBBBBBBBBBBBBBBBBB
17 ~~~~<..GiGGfffffffffGGiG...BBBBBBsssBBGGGGGGGGBsssBBBBBBBBBBBBGGGGGGGGGBssssBBBBBBBBBBBBBBBBBBBB
18 ~~~~<..GiiiiiifffiiiiiiG...BBBBBBsssBBGGGGGGGGBsssBBBBBBBBBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
19 ~~~~<...............................BBGGGGGGGGB..........BBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
20 ~~~~<.....GGG.....GGG...............BBGGGGGGGGB..........BBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
21 ~~~~<.....GGG.....GGG...............BBGGGGGGGGBBBBBBBBsssBBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
22 ~~~~<.......................ssssBBBBBBBBBBBBBBBBBBBBBBsssBBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
23 ~~~~<BBBsssBBBBBBBBBBBBBBBBBssssBBBBBBBBBBBBBBBBBBBBBBsssBBBBBGGGGGGGGGBssssBGGGGGGGGGGGGGGGBBBB
24 ~~~~<BBBsssBBBBBBBBBBGGGGGGBssssBBBBBBBBBBBBBBBBBBBBBBsssBBBBBBBBBBBBBBBssssBGGGGGGGGGGGGGGGBBBB
25 ~~~~<BBBsssBBBBBBBBBBGGGGGGBssssBBBBBBBBBBDDBBBBBBBBBBsssBBBBBBBBBBBBBBBssssBGGGGGGGGGGGGGGGBBBB
26 ~~~~<BBBsssBBBBBBBBBBGGGGGGBssssB...........................................BGGGGGGGGGGGGGGGBBBB
27 ~~~~<BBBsssBBBBBBBBBBGGGGGGBssssB...........................................BBBBBBBBBBBBBBBBBBBB
28 ~~~~<BBBsssBBBBBBBBBBGGGGGGB.................................BBBBBBBBBBBssssBBBBBBBBBBBBBBBB>~~~
29 ~~~~<B...............GGGGGGB.................................BBBBBBBBBBBssssBBBBBBBBBBBBBBBB>~~~
30 ~~~~<B...............GGGGGGB.................................BBBBBBBBBBBssssBBBBBBBBBBBBBBBB>~~~
31 ~~~~<B..GG...........GGGGGGBssssB............................BBBBBBBBBBBssssBBBBBBBBBBBBBBBB>~~~
32 ~~~~<B...............GGGGGGBssssB............................BBBBB..........................>~~~
33 ~~~~<B...............BBBBBBBssssB............................BBBBB.GG....................GG.>~~~
34 ~~~~<BBBBBBBBBBBB....BBBBBBBssssB...........................................................>~~~
35 ~~~~<BBffffffBBBB...............B.........................................,,,,,,,,,.........>~~~
36 ~~~~<BBffffffBBBB...............B.......GG.........GG.....................,,,,,,,,,.........>~~~
37 ~~~~<BBffffffBBBB...............B............................BBBBB........,,,,,,,,,.........>~~~
38 ~~~~<BBBBDDBBBBBB....BBBBBBBBBBBB............................BBBBB........,,,,,,,,,.........>~~~
39 ~~~~<B.................BBBBBBBBBB............................BBBBB........,,,,,,,,,.........>~~~
40 ~~~~<B.................BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBBBBBB........,,,,,,,,,.........>~~~
41 ~~~~<B.................BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBBBBBB........,,,,,,,,,.........>~~~
42 ~~~~<B............GG...BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGBsssBBBBBB........,,,,,,,,,.........>~~~
43 ~~~~<B.................BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGBsssBBBBBB........,,,,,,,,,.........>~~~
44 ~~~~<BBBBBBBBssssBBBBBBBBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGBbbbBBBBBB..........................>~~~
45 ~~~~<GGGGGGGBssssBBBBBBBBBBBBBBBBGGGGGGGGGGGGGGGGGGGGccccbbbcccccc.GG....................GG.>~~~
46 ~~~~<GGGGGGGBssssBBBBBBBBBBBBBBBBGGGGGGGGGGGGGGGGGGGGccccbbbcccccc..........................>~~~
47 ~~~~<GGGGGGGBssssBBBBBBBBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGBbbbBBBBBBBBBBBBBBBBBssssBBBBBBBBBBB>~~~
48 ~~~~<GGGGGGGBssssBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBGGGGGGGGGGGGGGGBssssBBBBBBBBBBB>~~~
49 ~~~~<GGGGGGGBssssBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBGGGGGGGGGGGGGGGBssssBBBBBBBBBBB>~~~
50 ~~~~<BBBBBBBBssssBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBBBBBBBBBBBBBBBBBssssBBBBBBBBBBB>~~~
51 ~~~~<BBBBBBBBssssBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssBBBBBBBBBBBBBBBBBssssBBBBBBBBBBB>~~~
52 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqBBBBBBBBqqqqqqqqqqqqqqqqqqqqqqqBBBBBBBqqqqqqqqqqqqqq###>~~~
53 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqBBBBBBBBqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq###>~~~
54 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq###>~~~
55 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq###>~~~
56 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq###>~~~
57 ~~~~<###qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq###>~~~
58 ~~~~##########################################ssss############wwww###########################~~~
59 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
60 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
61 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
62 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
63 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
64 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwwwwwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~
65 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwwwwwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~
66 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwwwwwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~
67 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~wwwwwwww~~~~~~~~~~~~~~~~~~~~~~~~~~~~
68 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
69 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
70 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
71 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

### 2.3 Ground, changed phase (M3)

Rows 0-57 do not change. `CITY_GROUND_CHANGED` replaces rows 58-71 with these. Supply it as `variants.changed.ground`. The `saved` phase uses the normal ground. Do not ship the variant in M2, because nothing can reach it, but do not paint or place anything in M2 that contradicts it.

```city-changed
   0         1         2         3         4         5         6         7         8         9     
   012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345
58 ~~~~##########################################ssss############wwww###########################~~~
59 ~~~~##########################################ssss###########kwwwwk#########DD###############~~~
60 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmssssmmmmmmmmmmmkwwwwkmmmmmmmmmmmmmmmmmmmmmm~~~~~~~
61 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmmmmmmkwwwwkmmmmmmmmmmmmmmmmmrmmmm~~~~~~~
62 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmmmmmmmkwwwwkmmmmmmmmmmmmmmmmmmmmm~~~~~~~~
63 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmrrmmmmkkwwwwkkmmmmmmmmmmmmrrmmmmmmm~~~~~~~
64 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmrrmmmmmmmmmmmmmmmmkwwwwwwwwkmmmmmmmmmmmrrmmmmmmm~~~~~~~
65 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmrrmmmmmmmmmmmmmmmmkwwwwwwwwkmmmmmmmmmmmmmmmmmm~~~~~~~~~
66 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmmmmkwwwwwwwwkmmmmmmmmmmmmmmmmm~~~~~~~~~~
67 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmrrmmmmmkwwwwwwwwkmmmrmmmmmmmmmmmm~~~~~~~~~~~
68 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmrrmmmmmkkkkkkkkkkmmmrmmmmmmmmmm~~~~~~~~~~~~~
69 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~
70 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~mmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~~~
71 ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

### 2.4 Tileset `city`

`tileKind()` in `gfx/tiles.js` guesses art from words in the tile name, and several natural names go wrong: anything with `house` is painted as Margo's cottage and anything with `sea` as water. Use these exact names. The art task adds an exact-name lookup ahead of the patterns.

| Char | Tile | Solid | Art |
| --- | --- | --- | --- |
| `.` | `street_paving` | no | Honey limestone paving, as in R00 |
| `,` | `plaza_mosaic` | no | Cobalt and gold compass rose. One 9x9 picture over 74-82,35-43 with clear quartz wedges in the middle 3x3 |
| `s` | `limestone_steps` | no | Stair treads. Every `s` run descends southward, except 81-82,12-13, which rises east |
| `#` | `retaining_wall` | yes | Terrace wall face, 2 rows where the drop is a whole storey |
| `B` | `town_building` | yes | Buildings. See the facade rule below |
| `G` | `planting_bed` | yes | Fig, rosemary and flower beds, or tree crowns in areas over 3x3 |
| `D` | `door_recess` | no | Dark doorway. The door or its entity closes it |
| `<` | `cliff_parapet_west` | yes | Parapet with the sea to its left, as in R00 |
| `>` | `cliff_parapet_east` | yes | Its mirror image |
| `~` | `bay_water` | yes | Animated bay |
| `c` | `outfall_water` | yes | Fast narrow runoff from the cistern, in a stone channel |
| `b` | `bridge_planks` | no | Footbridge, with low rails drawn on its outer edges |
| `q` | `quay_stone` | no | Bigger, darker, wetter slabs with iron rings |
| `w` | `pier_planks` | no | Timber deck |
| `i` | `conservatory_frame` | yes | Iron and glass wall |
| `f` | `courtyard_tile` | no | Glazed floor tile |
| `m` | `harbor_silt` | no | M3. Wet silt, ripple marks, kelp |
| `r` | `barnacle_rock` | yes | M3 |
| `k` | `pier_piling` | yes | M3. Pier legs, which stop Cheryl stepping between deck and mud |

**Facade rule.** For each `B` cell with walkable ground directly south, draw a house front in the two rows of `B` above that ground, and roof on everything behind. Fronts vary by stucco tint, shutters, balcony and door, chosen by `hash(c, r)`, and change every 4 to 7 columns. Do not reuse `drawCottage`: it paints the "4" plaque.

### 2.5 Quarters and elevation

Tiers descend from north to south. Stairs are the only change of level and have no effect on collision.

| Code | District (banner text) | Tiles | Tier | Holds |
| --- | --- | --- | --- | --- |
| R01 | Upper Terraces | 33-62,4-15 | 5 and 4 | R00 gate, promenade (row 5-8), two stairs down to the lower terrace (row 11-15), rain culvert, Widow, Laundry-Auntie |
| R04 | Bell-Tower Alley | 63-91,9-25 | 4 | Piazza, dog steps, tower forecourt, P2, long alley south |
| R06 | The Glass Conservatory | 5-27,8-22 | 4 | Glasshouse (enter from the south at 14-16,18), garden, west sea walk, P5 |
| R02 | Market Square | 33-60,26-39 | 3 | Bakery and P1, cistern, olive stall, post corner, bulletin board |
| R05 | Clockmaker's Lane | 6-27,29-43 | 3 and 2 | Aldo's open workshop (upper court), barber, archive court, drainage arch P3 |
| R03 | Mosaic Sun-Dial Plaza | 66-91,32-46 | 2 | Compass rose, awning, cafe, sea overlook, P4 plinth (M3) |
| R07 | Harbor Quay | 8-88,52-58 and the pier 60-67,58-67 | 1 | Tavern, net sheds, pier, capstan, pier bell, seawall steps |
| R08 | The Exposed Sea-Bed | 36-88,59-70 | 0 | Under water until the Change |

Connecting streets belong to no district, so the last banner stands: the **Fig Lane** (24-32,12-14), the **Cistern Stair** (28-35,16-37), the **Grand Switchback** (47-56,16-25), the **Arched Lane** (61-65,34-36), the **East Sea-Wall Footbridge** (57-59,40-51), the **South Steps** (77-80,47-51) and the **Clockmaker Stairs** (8-10,23-28 and 13-16,44-51).

Loops matter more than any one route. From the market there are four ways out in the normal phase: the switchback, the Cistern Stair, the tower lane and the Arched Lane, plus the footbridge.

### 2.6 Spawns and doors

| Room | Spawn | Tile | Facing | Milestone |
| --- | --- | --- | --- | --- |
| calavero.city | `from_r00` | (47,6) | down | M2 |
| calavero.city | `from_p1` | (42,27) | down | M2 |
| calavero.city | `from_p3` | (7,41) | right | M3 |
| calavero.city | `from_p4` | [1236, 664], south-west of the plinth | right | M3 |
| calavero.city | `from_p6` | (76,61) | down | M4 |
| selenostat.u01 | `from_p1` | (3,4) | down | M2 |
| selenostat.u01 | `from_p5` | (27,4) | left | M2 |
| selenostat.u01 | `from_u02` | (29,13) | left | M2 |
| selenostat.u02 | `from_p2` | (30,9) | down | M2 |
| selenostat.u02 | `from_u01` | (2,13) | right | M2 |

| Door | Tiles | To | When | Shut |
| --- | --- | --- | --- | --- |
| `calavero.city.terrace_door` | 47-48,4 | terrace.r00 `from_r01` | always | |
| `calavero.city.p1_cellar` | 42-43,25 | selenostat.u01 `from_p1` | `calavero.p1_bakery_open` (M4 adds: not phase saved) | `calavero.cellar_door.look` |
| `selenostat.u01.p1_ladder` | 3-4,2 | calavero.city `from_p1` | `calavero.p1_bakery_open` | `selenostat.crash_bar.push` |
| `selenostat.u01.east_door` | 31,13-14 | selenostat.u02 `from_u01` | `calavero.u02_bulkhead_open` | `selenostat.east_door.look` |
| `selenostat.u02.west_door` | 0,13-14 | selenostat.u01 `from_u02` | `calavero.u02_bulkhead_open` | `selenostat.west_door.look` |

Give each shut door a `reach` in front of it, so that a click can try it: `p1_ladder` (3,3) and (4,3), `east_door` (30,13) and (30,14), `west_door` (1,13) and (1,14).

P2 and P5 are entities with a choice and a `goto` step, not doors, so nobody falls down a one-way chute by brushing past it. P3, P4, P6, U03 and U04 lead to rooms that do not exist in M2. The validator rejects doors to unknown rooms, so those are plain entities until M3 and M4.

## 3. Life, sightlines and music

### 3.1 Sightlines

- **The arrival (the opposite of R00).** The first time Cheryl enters the city, run `calavero.arrival`: hold 20 ticks, pan the camera from the gate to `[880, 1000]` over 200 ticks, hold 60 on the harbor and pier, and pan back over 90. The pan passes the switchback, the market fountain and the footbridge on one line, which is why they sit where they do.
- **Three belvederes** repeat the trick on demand. Interacting pans out for 60 ticks, holds 90 with one line, and returns. They are the promenade bench (whole town), the conservatory sea walk (west sea) and the plaza rail (harbor and pier).
- The tower (84-89,2-9) and the glass dome stand taller than their footprint. Give each a sprite at least 80 px high so that it shows from the next quarter.
- A copper pipe line set in the paving, drawn as decoration only, runs from the cistern toward the plaza and the bakery. Sharp players will read the town as a machine.

### 3.2 Ambient life

These are room entities with a `routine`, `solid: false` and no `interact`. They have no dialogue. Being non-solid, they can never trap Cheryl. Steps between waypoints use ordinary pathfinding. Each starts with a different `wait` so that searches do not land on the same tick.

| Slug | Sprite | Speed | Route (tiles), then repeat |
| --- | --- | --- | --- |
| `stroller_basket` | `walker_basket` | 0.5 | (36,29) (43,30) (52,28) (53,37) (43,38) (39,34) |
| `stroller_porter` | `walker_porter` | 0.75 | (11,55) (45,56) (56,55) (83,55) (56,56) (34,56) |
| `stroller_couple` | `walker_couple` | 0.5 | (70,34) (87,34) (90,43) (84,45) (70,44) |
| `stroller_hoop` | `walker_child` | 1 | (35,13) (45,14) (59,13) (57,7) (38,6) |
| `stroller_errand` | `walker_maid` | 0.75 | (55,38) (55,20) (48,14) (30,13) (25,20) (30,29) (34,37) |
| `stroller_priest` | `walker_priest` | 0.5 | (69,11) (74,24) (74,33) (63,35) (63,26) (74,20) |
| `cat_ginger` | `cat_ginger` | 1 | (45,27) (49,28) (47,37) |
| `cat_grey` | `cat_grey` | 1 | (36,54) (45,55) (61,56) (63,60) |
| `cat_white` | `cat_white` | 1 | (6,10) (6,20) (15,20) (25,10) |

Between waypoints, put `wait` steps of 90 to 300 ticks. Cats wait longest and need sit and wash frames. In M3, add `when: { phase: 'normal' }` to all nine.

Fixed animated props, not solid unless noted: pigeons on the Widow's hat, the cistern rim and the tower ledge; laundry lines with `high: true` across 34-46,12 and 50-61,13 and across the Cistern Stair at 28-31,24; three skiffs in the bay at (40,62), (54,64) and (74,62) and one at the pier; gulls on the pier head; bunting over the market; steam at the bakery; the outfall; a windsock on the tower. Keep `high` props to 24 px of depth so they never hide Cheryl completely.

### 3.3 Signs of the Wrongness

Each quarter has at least one, on a shared 840-tick (14 s) beat so that players notice they agree: the market puddle rings, the cistern burps, the culvert hums with numbered ripple rings, the flagstone buzzes, Aldo's clocks stutter, the barber's scissors jump, the tavern stools creep, the polisher's wax tin slides. Drive all of them from `state.tick % 840`. All eight are visible with sound off.

### 3.4 Music zones and district banners

Both are optional room fields in room pixels.

```js
music: 'music.calavero',            // the default, and the value before any zone is entered
musicZones: [
  { id: 'upper', rect: [0, 0, 1536, 720], music: 'music.calavero' },      // rows 0-44
  { id: 'waterfront', rect: [0, 800, 1536, 352], music: 'music.harbor' }, // rows 50-71
],
districts: [{ id: 'r01', name: 'Upper Terraces', rect: [528, 64, 480, 192] }, /* one per 2.5 row */],
```

Rows 45-49 belong to no zone. Cheryl keeps the track she had, so loitering on the stairs cannot make the music flap. All three descents to the quay cross that band. In M3, `variants.changed.musicZones` swaps in the minor tracks and adds `{ id: 'seabed', rect: [0, 944, 1536, 208], music: 'music.seabed' }` first in the list, since the first match wins.

This moves the tower (R04) from the harbor track to the town track. It stands in the upper town now, about three screens above the water.

## 4. City objects

All ids are `calavero.city.<slug>` and all sprites are named after the slug unless noted. "Solid" is the footprint. Reach is the list of walkable tiles to act from; `-` means any neighboring tile. "When" is the condition for the entity to exist. NPCs are in section 7.

### 4.1 R01, `quarters/terraces.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `widow_branch` | Fig branch | (42,10) | - | (42,11) | always | PZL-101. Two states: snagging, cut |
| `basket_pulley` | Basket pulley | (54,10) | - | (54,11) | always | Look only. Comes down in the postcard script |
| `rain_culvert` | Rain culvert | (49,10) | - | (49,11) | always | Look. Hum with ripple rings. Chord source in M4 |
| `promenade_bench` | Overlook bench | (42,8) | 42,8 | (43,8) (41,8) | always | Belvedere pan |
| `laundry_post` | Laundry post | (46,12) | 46,12 | - | always | Look |

### 4.2 R02, `quarters/market.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `cellar_door` | Cellar door | (42,25) | 42-43,25 | (42,26) (43,26) | not `calavero.p1_bakery_open` | PZL-101. Takes the key. Covers the P1 door |
| `flour_shelf` | Sourdough shelf | (37,25) | - | (37,26) | always | Look |
| `whispering_cistern` | Cistern | (46,33) | 45-48,32-34 | (46,35) (47,31) (44,33) (49,33) | always | Look. Chord source in M4 |
| `market_puddle` | Puddle | (41,31) | - | (41,32) (40,31) | always | Look |
| `olive_stall` | Olive stall | (55,31) | 54-56,31 | (54,32) (56,32) | always | Look. Scale with the brass weight until traded |
| `bulletin_board` | Notice board | (50,25) | - | (50,26) | always | Look. Three notices, two of them hints |
| `postbox` | Postbox | (35,36) | 35,36 | (35,37) (35,35) | always | Look |

### 4.3 R03, `quarters/plaza.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `quartz_medallion` | Quartz medallion | (78,39) | - | (78,41) | always | Look |
| `plaza_awning` | Awning | (78,37) | - | none | always | Drawn `high` over 74-82,36-38 with a shade decal to row 41. Not interactive |
| `awning_crank` | Awning crank | (84,37) | 84,37 | (84,38) (83,37) | always | Bellini intervenes. Used in PZL-201 |
| `cafe_table_a` | Cafe table | (86,38) | 86,38 | - | always | Look |
| `cafe_table_b` | Cafe table | (88,41) | 88,41 | - | always | Look |
| `tourist_bench` | Bench | (83,40) | 83,40 | - | always | In the crank's sweep. The tourist sits beside it |
| `wax_kiosk` | Polish kiosk | (69,36) | 69,36 | (69,37) (70,36) | always | Look. Sliding tin |
| `plaza_rail` | Sea rail | (92,39) | - | (91,39) | always | Belvedere pan |

### 4.4 R04, `quarters/belltower.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `humming_flagstone` | Humming flagstone | (80,12) | - | (79,12) | always | PZL-103. Takes the mat. Two states |
| `terriers` | Three terriers | (81,12) | 81-82,12-13 | (80,13) | not `calavero.felt_mat_placed` | Block the forecourt only |
| `terriers_resting` | Three terriers | (76,14) | - | none | `calavero.felt_mat_placed` | Not interactive |
| `tower_door` | Tower door | (86,9) | 86-87,9 | (86,10) (87,10) | not `calavero.p2_tower_chute_open` | Look |
| `p2_chute` | Brass chute | (86,9) | 86-87,9 | (86,10) (87,10) | `calavero.p2_tower_chute_open` | One-way P2. M4 adds the belfry stair as a second choice |
| `tower_plaque` | Tower plaque | (83,9) | - | (83,10) | always | Look |

### 4.5 R05, `quarters/clockmakers.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `clock_wall` | Wall of clocks | (11,28) | - | (11,29) | always | Look |
| `clock_bench` | Workbench | (16,30) | 16-17,30 | (16,31) (17,31) | always | Look. Cork tray in M3 |
| `barber_mirror` | Barber's shelf | (21,38) | 20.5-22.5,38 | (21,39) | always | Pull the coil out of the radio. Scissors strain at it until it is taken, then hang on their rack |
| `archive_door` | Archive gate | (9,38) | 9-10,37-38 | (9,39) (10,39) | not `calavero.archive_open` | Look. Opens in PZL-201 |
| `drain_arch` | Drainage arch | (5,41) | - | (6,41) | always | Look. Becomes door P3 in M3 |

### 4.6 R06, `quarters/conservatory.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `skylight_crank` | Skylight crank | (11,12) | 11,12 | (11,13) | always | PZL-102. Takes oil, and shears too |
| `conservatory_vines` | Rosemary vines | (11,12) | - | (12,12) | not `calavero.conservatory_vines_cut` | PZL-102. Smaller hitRect over the gear-box |
| `p5_grate` | Floor grate | (18,14) | 18-19,14-15 | (18,16) (19,16) (17,14) | always | Look, then one-way P5 once open |
| `lemon_tree` | Lemon tree | (13,11) | - | (13,12) | always | Look |
| `sea_walk_rail` | Sea rail | (4,14) | - | (5,14) | always | Belvedere pan |

### 4.7 R07, `quarters/harbor.js`

| Slug | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `tavern_bar` | Tavern bar | (27,52) | 26-29,52 | none | always | The keeper stands behind it. A bronze rod shows |
| `bar_stools` | Bar stools | (31,53) | 31,53 | - | always | Look |
| `pier_bell` | Pier bell | (66,64) | 66,64 | (66,65) (65,64) | always | Look. No clapper until PZL-203 |
| `harbor_capstan` | Tide-pier capstan | (64,65) | 64,65 | (64,66) (64,64) | always | Look. The ferryman is against the lever until M3 |
| `seawall_steps` | Seawall steps | (47,59) | - | (47,58) | phase normal | Look. They carry on down under the water |
| `fish_crates` | Fish crates | (50,53) | 50-51,53 | - | always | Look |

### 4.8 The Great City Change on this map (M3, for placement only)

| Alteration | Tiles | How it is built |
| --- | --- | --- |
| Harbor drains, R08 opens | rows 58-71 | `variants.changed.ground`. The seawall steps continue to row 60 |
| Barricade on the East Footbridge | 57-59,41 | Solid entity, phase changed. Reach (58,40) on the public side. Bellini moves to (56,39) |
| South Steps crack | 77-80,48 | Solid entity, phase changed. Reach (78,47). Look from the quay at (78,49) |
| Plinth rises, P4 opens | 77-79,38-40 | Solid entity, phase changed, 3 ft tall. Hatch on its west face at (76,39), spawn at its south-west corner, so that a step east leads to the plinth and not back down. Rows 35-37 and 41-43 stay clear |
| Clockmaker Stairs stay open | 13-16,44-51 | No change. The only street to the quay |
| Belfry shutter opens | 84-89,2-9 | Sprite state on the tower, plus the stair choice at `p2_chute` in M4 |
| P5 seals | 18-19,14-15 | `p5_grate` gains an iron shutter state, phase changed or saved. Look only |
| P6 Sluice Arch | 76-77,59 | Recess in the seawall, reach (76,60). Shut in M3, a door in M4 |
| Damp Fisherman and `sluice_pin` | (72,64), (73,65) | He moves by `spriteStates`. Pin in M4 |

Both blockers span their whole street, so neither can be walked around. Section 13 checks that, and that the town is still one connected piece.

## 5. U01, Pneumatic Relay Hall

`selenostat.u01`, 32x22, tileset `selenostat`, `music.selenostat`. The mezzanine (18-29,3-6) hangs over the north-east corner and touches nothing but the ladder.

```u01
   0         1         2         3 
   01234567890123456789012345678901
00 ################################
01 ################################
02 ###DD############=##############
03 #........#####...=zzzzzzzzzzzz##
04 #................=zzzzzzzzzzzz##
05 #................=zzzzzzzzzzzz##
06 #................=zzzzzzzzzzzz##
07 #................======ll======#
08 #................=#####ll#######
09 #.......##.....................#
10 #.......##.ggggggggg...........#
11 #..........ggggggggg...........#
12 #..........ggggggggg.##........#
13 #..........ggggggggg.##........D
14 #..........ggggggggg...........D
15 #..........ggggggggg...........#
16 #..........ggggggggg...........#
17 #.......##...........##........#
18 #.......##...........##........#
19 #..............................#
20 #..............................#
21 ###############DD###############
```

Tileset `selenostat`, for both chambers:

| Char | Tile | Solid | Art |
| --- | --- | --- | --- |
| `.` | `basalt_floor` | no | Razor-cut slate slabs |
| `#` | `basalt_wall` | yes | Vaulted wall, or a pier where it stands alone |
| `g` | `iron_grating` | no | Grating over a slow cyan glow |
| `z` | `mezzanine_deck` | no | Riveted brass-edged deck, visibly higher |
| `=` | `catwalk_rail` | yes | Railing |
| `l` | `ladder_well` | no | Gap in the rail and the ladder's run |
| `D` | `door_recess_dark` | no | Doorway |
| `v` | `deep_shaft` | yes | Open drop with far lights |
| `t` | `baffle_track` | yes | Brass rail with four numbered notches |

| Slug (`selenostat.u01.`) | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `crash_bar` | Crash bar | (5,2) | - | (5,3) | not `calavero.p1_bakery_open` | Opens P1 from below. No conditions |
| `hatch_zero` | Hatch #0 | (11,3) | 9-13,3 | (11,4) (10,4) (12,4) | always | Glass manifold with Margo's bottle upright inside |
| `tube_bank` | Dispatch tubes | (14,2) | - | (14,3) | always | Look |
| `status_board` | Status board | (0,11) | - | (1,11) | always | Look. Three red interlock lamps and an arrow marked U04 |
| `maintenance_desk` | Desk | (5,15) | 5-6,15 | (5,16) | always | Look |
| `gear_tooth` | Brass gear-tooth | (6,15) | - | (6,16) | not `selenostat.gear_tooth_taken` | Pick up |
| `ladder_foot` | Raised ladder | (23,8) | 23-24,8 | (23,9) (24,9) | not `calavero.u01_mezzanine_ladder_down` | Look. The latch is on the deck above |
| `mezz_ladder` | Folded ladder | (23,7) | 23-24,7 | (23,6) (24,6) | not `calavero.u01_mezzanine_ladder_down` | Kick it down. No conditions |
| `ladder_down` | Ladder | (23,8) | - | none | `calavero.u01_mezzanine_ladder_down` | Art only |
| `relay_lectern` | Relay lectern | (19,4) | 19,4 | (20,4) | always | Look |
| `telemetry_card` | Telemetry card | (19,4) | - | (20,4) | not `selenostat.telemetry_card_taken` | Pick up. Smaller hitRect. Glints from the main floor |
| `vane_log_1` | Engraved plate | (22,2) | - | (22,3) | always | Log 1 |
| `u03_wheel` | Wheel door | (15,21) | 15-16,21 | (15,20) (16,20) | always | M2 frontier. A door in M3 |

Triggers: `arrive_floor` 1-6,3-5 and `arrive_mezz` 25-29,3-6 both run `selenostat.first_descent` when not `calavero.first_descent_seen`. `see_bottle` 6-14,4-9 runs `selenostat.bottle.reveal` when not `selenostat.bottle_seen`.

The crash bar stands beside the door on the inside. Walking into the shut door runs the same script, so a player who simply pushes on also gets out.

## 6. U02, Acoustic Dampener Gallery

`selenostat.u02`, 34x22, tileset `selenostat`, `music.selenostat`. P2 lands in the sealed east alcove (27-32,7-14).

```u02
   0         1         2         3   
   0123456789012345678901234567890123
00 ##################################
01 ##################################
02 ##################################
03 #.........................########
04 #.........................########
05 #.........................########
06 #.........................########
07 #.........................#......#
08 #.........................#......#
09 #.ttttttt.ttttttt.ttttttt.#......#
10 #.........................D......#
11 #....================.....D......#
12 #....=vvvvvvvvvvvvvv=.....#......#
13 D....=vvvvvvvvvvvvvv=.....#......#
14 D....=vvvvvvvvvvvvvv=.....#......#
15 #....=vvvvvvvvvvvvvv=.....########
16 #....================.....########
17 #.........................########
18 #.........................########
19 #.........................########
20 ######################DD##########
21 ##################################
```

| Slug (`selenostat.u02.`) | Prompt name | Tile | Solid | Reach | When | Role |
| --- | --- | --- | --- | --- | --- | --- |
| `bulkhead_lever` | Bulkhead lever | (28,6) | - | (28,7) | always | Unconditional release. A floor arrow and a sign point to it |
| `alcove_bulkhead` | Bulkhead | (26,10) | 26,10-11 | (27,10) (25,10) | not `calavero.u02_bulkhead_open` | Look from either side |
| `chute_mouth` | Chute mouth | (30,6) | - | (30,7) | always | Look. Too greasy to climb |
| `baffle_low` | Bass baffle | (4,9) | - | (4,10) (5,10) | always | Look. 12-ft fork at notch I of track 2-8. Tuned in M4 |
| `baffle_mid` | Tenor baffle | (12,9) | - | (12,10) (13,10) | always | Notch II of track 10-16 |
| `baffle_high` | Treble baffle | (22,9) | - | (22,10) (21,10) | always | Notch III of track 18-24 |
| `horn_cluster` | Acoustic horns | (13,2) | - | (13,3) | always | Look. The other ends of the culvert and the cistern |
| `vane_log_2` | Engraved plate | (7,2) | - | (7,3) | always | Log 2 |
| `u04_bulkhead` | South bulkhead | (22,20) | 22-23,20 | (22,19) (23,19) | always | M2 frontier. A door in M3 |

Trigger: `arrive_alcove` 27-32,7-14 runs `selenostat.first_descent` when not `calavero.first_descent_seen`.

The three forks shake out of step, each throwing red arcs marked with its Roman numeral. The tracks and shaft are solid, and rows 3-8, 10 and 17-19 stay open so the hall can be walked all round.

## 7. Cast

**Interactive NPCs stand still in M2.** `step()` plans Cheryl's walk to where an NPC is at the moment of the click and starts the talk on arrival, wherever that NPC has gone since. Life comes from `face` and `wait` routines and from idle frames. Only the ambient walkers in 3.2 move.

Register each as `calavero.<slug>` in the owning quarter's `npcs`, with `room: 'calavero.city'`, `sprite: 'npc_<slug>'`, `portrait: '<slug>'`, and `interact` and `useAny` both set to `'calavero.<slug>.talk'`. A wrong item then gets the ordinary talk, which carries the hint, and the item is kept. Do the same with `look` on objects. "Prompt name" is short so that "Use ITEM on NAME" fits the 308 px prompt. "Label" is the name over the dialogue box.

| Slug | Prompt name | Label | Tile | Facing | Reach | Voice (wave, Hz, speed) | Idle routine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `widow` | Widow | Pigeon-Hatted Widow | (44,12) | down | - | reed, 392, 0.9 | Looks up at the line, then down |
| `laundry_auntie` | Laundry-Auntie | Gossiping Laundry-Auntie | (53,10) | down | (53,11) | sine, 494, 1.35 | On her balcony. Looks left, right |
| `tommaso` | Tommaso | Tommaso | (39,27) | down | - | triangle, 220, 1.05 | Wipes hands. Glances at the cellar |
| `olive_seller` | Olive-Seller | Argumentative Olive-Seller | (55,30) | down | (55,32) | pulse, 196, 1.25 | Argues left, argues right |
| `postman` | Postman | Stiff-Necked Postman | (37,34) | left | - | reed, 233, 0.8 | Leans. Never turns his head |
| `bellini` | Inspector | The Municipal Inspector | (81,34) | down | - | pulse, 262, 1.15 | Looks at the awning, clipboard, awning |
| `waiter` | Waiter | Overheated Cafe Waiter | (87,36) | left | - | sine, 415, 1.3 | Fans himself |
| `tile_polisher` | Tile-Polisher | Sweaty Tile-Polisher | (75,42) | up | - | triangle, 247, 0.95 | Buffs. Catches the tin |
| `tourist` | Tourist | Sunburnt Tourist | (82,40) | left | - | sine, 523, 1.2 | Turns the map round |
| `dog_walker` | Dog-Walker | Suspicious Dog-Walker | (78,14) | right | - | reed, 440, 1.05 | Watches the dogs |
| `nina` | Bell-Tower Girl | The Bell-Tower Girl | (85,11) | left | - | sine, 659, 1.4 | Listens to the ground, scans |
| `aldo` | Clockmaker | The Old Clockmaker | (15,31) | right | - | triangle, 175, 0.75 | Winds. Checks his watch |
| `barber` | Barber | Magnetic Barber | (20,40) | right | - | pulse, 330, 1.1 | Pulls the scissors back |
| `vera` | Botanist | The Botanist | (13,14) | left | - | reed, 294, 0.95 | Peers through her loupe |
| `fisherman` | Fisherman | Damp Fisherman | (54,57) | down | - | triangle, 147, 0.85 | Watches the water. Drips |
| `tavern_keeper` | Tavern-Keeper | Nervous Tavern-Keeper | (28,51) | down | (28,53) | sine, 349, 1.45 | Eyes the stools |
| `ferryman` | Ferryman | Sleeping Ferryman | (63,65) | down | (63,66) (62,65) | triangle, 131, 0.6 | Asleep. Snore bubble |

Two of these stand on solid tiles behind a counter or rail (`laundry_auntie`, `tavern_keeper`), and `olive_seller` stands behind his stall, so their reach points are explicit.

**Learning a name.** The dialogue label comes from the registry and cannot depend on a flag. Add speaker-only entries without a room: `calavero.bellini_named` "Inspector Corrado Bellini" (portrait `bellini`), `calavero.vera_named` "Signora Vera", `calavero.nina_named` "Nina". Scripts use them from the line that gives the name. The prompt name changes through `spriteStates`: Bellini on flag `calavero.bellini_named`, Vera on `calavero.p5_conservatory_open`, Nina on `calavero.p2_tower_chute_open`. Aldo is named in M3. Logs use the speaker `selenostat.vane` "Dr. Helena Vane", portrait `vane`.

**Cheryl's beats.** She has no lines. Write a beat as `{ anim: 'cheryl', play: NAME, ticks: 30 }`: `eyebrow`, `nod`, `hold_up`, `hands_on_hips`. Section 9 shows them as [eyebrow] and so on. Her narration has no speaker.

## 8. Items, flags and notes

### 8.1 New items

Eleven. Put them in the owning zone's `items` export, not in the shared `src/data/items.js`. The icon is the slug.

| Id | Name | Look |
| --- | --- | --- |
| `calavero.anise_breadcrumbs` | Anise breadcrumbs | "A jar of crumbs that smells better than most restaurants." |
| `calavero.lead_sinker` | Lead sinker | "A kilo of plain dead lead. It has no opinions about north." |
| `calavero.meridian_brass_weight` | Brass weight | "MERIDIAN 1866 - 1 KG. It leans toward the plaza when nobody is looking." |
| `calavero.bakery_cellar_key` | Cellar key | "Flour in every notch. It has been used as a dough scraper." |
| `calavero.oil_can` | Oil can | "Clockmaker's oil. One drop would quiet a cathedral." |
| `calavero.auntie_postcard` | Terrace postcard | "Addressed to 'Her With The Pulley, Upper Terraces.' Apparently that is enough." |
| `calavero.felt_mat` | Felt mat | "Rubber below, felt above. It could take the edge off a marching band." |
| `calavero.copper_coil` | Copper coil | "Three layers of winding, done by hand. Too good for a barbershop radio." |
| `calavero.meridian_envelope` | Brass envelope | "To the Meridian Office, 1866. Inside the flap, three stamped digits: 1 - 8 - 6." |
| `selenostat.gear_tooth` | Gear-tooth | "One brass tooth, stamped MERIDIAN. Something large is missing it." |
| `selenostat.telemetry_card` | Telemetry card | "A brass card punched full of holes. VANE, H. - CONTROL GALLERY U04." |

The design slug `meridian_gear_tooth` becomes `selenostat.gear_tooth`. The others keep their slugs.

### 8.2 Flags

From the Puzzles registry, set in M2: `calavero.widow_branch_cut`, `calavero.p1_bakery_open`, `calavero.p5_conservatory_open`, `calavero.p2_tower_chute_open`, `calavero.postman_delivered`, `calavero.u01_mezzanine_ladder_down`, `calavero.u02_bulkhead_open`, `calavero.first_descent_seen`.

`first_descent_seen`, the ladder and the bulkhead have underground setters, but they are read on both sides or by town scripts, so they keep the `calavero` prefix. Use exactly these ids.

New, so that one-time rewards survive the item being spent:

| Flag | Set when |
| --- | --- |
| `calavero.arrival_seen` | The arrival pan has begun |
| `calavero.met_tommaso` | First talk with Tommaso |
| `calavero.crumbs_given` | The Widow has given the jar |
| `calavero.sinker_traded` | The Fisherman has traded |
| `calavero.weight_traded` | The Olive-Seller has traded |
| `calavero.scale_settled` | Tommaso has seen the weight. Ends PZL-101 |
| `calavero.conservatory_vines_cut` | Vines cut |
| `calavero.crank_oiled` | Crank oiled |
| `calavero.oil_can_lent` | Aldo has lent the can |
| `calavero.postcard_taken` | The Postman has handed over the card |
| `calavero.envelope_given` | The Postman has paid up |
| `calavero.flagstone_noticed` | Cheryl has met the hum, at the stone, the terriers or the Dog-Walker. The mat is offered from then on |
| `calavero.felt_mat_placed` | The mat is down |
| `calavero.coil_offered` | The Barber has said that the coil is hers if she can pry it out |
| `calavero.coil_taken` | Cheryl has pulled the coil out of the Barber's radio |
| `calavero.bellini_named` | Bellini has introduced himself |
| `calavero.act1_complete` | All three threads are finished |
| `selenostat.bottle_seen` | Cheryl has seen the bottle |
| `selenostat.gear_tooth_taken` | Picked up |
| `selenostat.telemetry_card_taken` | Picked up |

### 8.3 Notebook

| Note | Text | Added | Done |
| --- | --- | --- | --- |
| `calavero.note.bakery` | "Tommaso can't open his humming cellar until he finds a 1 kg weight. The olive-seller has one." | Tommaso's first talk | `scale_settled` |
| `calavero.note.plain_lead` | "The olive-seller will swap his haunted weight for plain lead, the kind fishermen use." | Olive-Seller talk | `weight_traded` |
| `calavero.note.anise` | "The fisherman wants anise crumbs. The Widow on the Upper Terraces makes them." | Fisherman talk | `sinker_traded` |
| `calavero.note.skylight` | "The conservatory crank is half jungle, half rust. Shears for one, good oil for the other." | Crank or vines, first look | `p5_conservatory_open` |
| `calavero.note.oil` | "The old clockmaker keeps the best machine oil in town." | Laundry-Auntie, or a crank tried without oil | `oil_can_lent` |
| `calavero.note.terriers` | "Three terriers won't cross a humming stone by the bell tower. Something thick might muffle it." | Flagstone, dogs or Dog-Walker | `felt_mat_placed` |
| `calavero.note.postcard` | "Deliver the postcard to the lady with the pulley on the Upper Terraces." | Postman's first talk | `postman_delivered` |
| `calavero.note.coil` | "The girl at the bell tower wants a copper coil. The barber's radio has one." | Nina's first talk, or the Barber's offer | `p2_tower_chute_open` |
| `calavero.note.envelope` | "A brass envelope for an office shut since 1898. Stamped inside: 1 - 8 - 6." | Envelope given | M3 |
| `selenostat.note.bottle` | "Margo's bottle is behind Hatch #0. The way to it is the machine itself." | Bottle reveal | M4 |
| `selenostat.note.critical` | "The status board says STRUCTURAL RESONANCE CRITICAL and points to a gallery marked U04." | Status board | M3 |
| `selenostat.note.deeper` | "Two ways deeper: the wheel door in the relay hall and the bulkhead past the tuning forks." | Act 1 complete | M3 |

`terrace.note.under_calavero` is ticked off by the bottle reveal.

## 9. Scripts

Each entry lists cases in the order to test them. The first match runs. "Set", "give" and "take" happen **before** the lines. `calavero.` is left off flags and items here. After a successful trade or pickup play `pickup`; after a passage opens play `puzzle_solve`.

### 9.1 Thread 1A, PZL-101: opens P1

**`tommaso.talk`**
1. `scale_settled`: "Rising like a cathedral! And the badgers downstairs are very punctual today."
2. Has the weight: run `tommaso.weigh`.
3. `met_tommaso`: "Still one kilo short. That loudmouth across the square has a brass one. Bring earplugs."
4. Else set `met_tommaso`, note `bakery`: "Ah! The new lady from Number Four! Welcome to Calavero. Mind the puddle, it does the little geometric ripples. Probably a very polite eel." [eyebrow] "Oh, don't look at me like that! Grandfather's sourdough rises twice as fast on the shelf over the cellar. You can't argue with ancestral yeast!" "But my one-kilo weight has walked off, and the cellar stays shut till this batch is portioned. The olive-seller across the square has a heavy antique one, if you fancy hearing a man argue with a caper."

**`tommaso.weigh`** (also `use` of the weight on Tommaso). Set `scale_settled`, note done `bakery`. The weight is **not** taken. [hold_up] "One kilo of brass! Let me clear the counter, and... ha! My own weight. Under the flour bin the whole time!" "Keep yours, please. It keeps pointing at my spoons." Then:
- `p1_bakery_open` already: "And somebody has had my cellar door open. If you meet the badger, tell it to wipe its feet."
- Else give `bakery_cellar_key`: "Here, the cellar key. If you find what's making that racket, tell it some of us get up at four."

Then run `act1.check`.

**`cellar_door.look`**: "Locked, floury, and humming in a key no oven uses. There is a draft under it that smells of ozone."
**`cellar_door.unlock`** (`use` of the key). Set `p1_bakery_open`, sound `padlock_open`: "The key turns. Behind the flour sacks there is an iron service grate, and below that a ladder nobody has mentioned." The key is kept.

**`olive_seller.talk`**
1. `weight_traded`: "Plain lead! Sits still! That's all I ever asked of a weight, and people call me difficult!"
2. Has the sinker: run `olive_seller.trade`.
3. Else note `plain_lead`: "Don't tell me these olives are salty! They're SUPPOSED to be salty!" [nod] "And don't agree with me either! Look at this weight. Haunted Genoese antique. Slides toward the plaza the moment I turn my back!" "Give me plain dead lead, like a fisherman uses, and you can have it. Ghost included."

**`olive_seller.trade`** (also `use` of the sinker). Take `lead_sinker`, give `meridian_brass_weight`, set `weight_traded`, note done `plain_lead`: "Dull! Grey! Motionless! Now THAT is a weight. Take the haunted one, and don't you dare thank me!"

**`fisherman.talk`**
1. `sinker_traded`: "One nibble so far. It might be my own boot. I had two when I started."
2. Has the crumbs: run `fisherman.trade`.
3. Else note `anise`: "Tide's forty minutes late. Pure disrespect." [eyebrow] "Three years I've been after my tackle-box down there. Now the bream won't bite either. They only take anise crumbs, the ones that Widow up on the terraces makes." "I'd trade my best lead sinker for a jar. A kilo, dead weight, never moved on its own in its life."

**`fisherman.trade`** (also `use`). Take `anise_breadcrumbs`, give `lead_sinker`, set `sinker_traded`, note done `anise`: "Smell that! That's a Sunday lunch, that is. Here, the sinker's yours. Mind your toes."

**`widow_branch.look`**: cut: "One less argument on the terrace." Else: "A fig branch has the Widow's washing by the collar. My shears have views on this."
**`widow_branch.cut`** (`use` of `terrace.pruning_shears`). Set `widow_branch_cut`, sound `snip`: "Snip. A pillowcase sails free with real dignity."

**`widow.talk`**
1. `crumbs_given`: "Margo always hung heavy things on that wire. Eccentric woman. Lovely cordial."
2. `widow_branch_cut`: set `crumbs_given`, give `anise_breadcrumbs`: "My linens! You've Margo's wrists, dear, and better manners." "Take a jar of my anise crumbs. The pigeons are watching their figures."
3. Else: "Number Four has a tenant! I had you down for Thursday." "Mind the branch, dear. That fig has had my line since Tuesday, and I can't lift my arms without upsetting Umberto." [eyebrow] "Umberto is the one on the left."

### 9.2 Thread 1B, PZL-102: opens P5

**`skylight_crank.turn`** (interact)
1. `p5_conservatory_open`: "It turns with one finger now. Good machinery only ever wanted a little attention."
2. Vines cut and crank oiled: run `skylight_crank.open`.
3. Otherwise note `skylight`, plus note `oil` unless oiled or `oil_can` is held. Neither done: "Half jungle, half rust. I have shears for one and nothing slippery for the other." Only vines cut: "The leaves are off. Now it is only rust, all the way through. This wants proper oil." Only oiled: "Beautifully oiled. Also still tied up in rosemary."

**`conservatory_vines.cut`** (`use` of the shears on the vines **or** the crank). Already cut: "No more rosemary to cut. The rust is a different conversation." and end with `success: false`. Else set `conservatory_vines_cut`, `snip`: "Down it comes. I smell like a roast."
**`skylight_crank.oil`** (`use` of `oil_can`). Set `crank_oiled`, sound `oil_squirt`: "One drop, then a second for the century it missed." If the vines are cut, add "Now it only needs turning." The can is kept.

Shears and oil work in either order.

**`skylight_crank.open`**. Set `p5_conservatory_open`, note done `skylight`. Anim `dome_open`, sound `dome_crank`, 60 ticks while light crosses the floor. Botanist: "Oh! Oh, that's the sky! I'd quite forgotten it was up there." Then as `vera_named`: "Vera. Signora Vera, if there's post. You've saved forty lemons and one old woman's temper." "That grate behind you is unlocked now. Do bring a sweater, dear. The root cellar goes down rather further than the blueprint claims." Run `act1.check`.

**`vera.talk`**
1. `p5_conservatory_open`: "They bloom by the moon, you know. Those marvelous columns of light under the tiles. Whoever built this was simply mad about citrus."
2. Else note `skylight`: "Don't step on the seedlings! Or the labels. I can regrow the seedlings." "The skylight's stuck. Rosemary in the gears, rust in the spindle, and my lemons sulking in the dark." [hands_on_hips] "You look like a person who owns shears."

**`p5_grate.use`**
1. `p5_conservatory_open`: "An iron ladder that stops halfway, then a short drop to a brass deck. I would not be coming back this way." Choice "(Climb down)" / "(Not yet)" (cancel). Climb down: fade out 16, `goto` `selenostat.u01` spawn `from_p5`, fade in 16.
2. Else: "Glass, and a great deal of nothing under it. Then brass catwalks, glittering. That is not a root cellar."

**`aldo.talk`**
1. `oil_can_lent`: "Four minutes and twelve seconds, all of them. My gears are not wrong, signora. The tide is running behind."
2. Else set `oil_can_lent`, give `oil_can`, note done `oil`: "Come in, come in. Do not trust the time. Forty-two clocks, and every one is four minutes twelve seconds slow." [eyebrow] "I have checked each gear. It is not the gears. Someone has stolen four minutes out of the bay." "You have a squeak to see to? Take my oil can. Only keep it away from the barber. His magnets are terrible gossips."

**`clock_wall.look`**: "Forty-two meticulously maintained timepieces, all agreeing it is 3:14 when my wristwatch reads 3:18:12. Either every mainspring went on strike together, or gravity is having a mood."

### 9.3 Thread 1C, PZL-103: opens P2

**`postman.talk`**
1. Not `postcard_taken`: set it, give `auntie_postcard`, note `postcard`: "Don't make me turn my head, signora. It goes back on Thursday." "Brass letters! Who posts brass? And all for an office that shut in 1898. My lumbar has filed a complaint." [nod] "You're going up? This is for the lady with the pulley. Spare me those stairs and I'll owe you."
2. `postman_delivered` and not `envelope_given`: set it, give `meridian_envelope`, note `envelope`: "You did the stairs? All of them?" "Then take one of the brass ones. Nobody's collecting it, and that's two pounds off my spine."
3. `envelope_given`: "Two pounds lighter. I can almost see the sky."
4. Else: "Upper Terraces, east end. Look for the balcony with an opinion."

**`laundry_auntie.talk`**
1. `postman_delivered`: "Did you try the clockmaker? Finest machine oil in town, and he lends it to anyone who listens." Note `oil` unless `oil_can_lent`.
2. Has the postcard: run `laundry_auntie.deliver`.
3. Else: "You're Margo's! You've her walk. Suspicious." "The dogs won't pass the tower, the barber's scissors have gone religious, and the postman hasn't been up since Friday. You didn't hear it from me."

**`laundry_auntie.deliver`** (also `use`). Take `auntie_postcard`, give `felt_mat`, set `postman_delivered`, note done `postcard`, anim the basket down and up: "Postman's knees gone again? Send it up the line, dear!" "It's my sister. She's still right about everything. Here, have this old mat. It hushed my mangle for eleven years." "And if you need anything oiled, ask the clockmaker." Note `oil` unless `oil_can_lent`.

**`humming_flagstone.look`**: placed: "Not a murmur. The mat has earned its keep." Else note `terriers`: "One paving stone, humming. The gravel on it is walking in circles. Something thick would settle it."
**`humming_flagstone.muffle`** (`use` of `felt_mat`, also accepted on `terriers` and `dog_walker`). Take the mat, set `felt_mat_placed`, note done `terriers`, sound `mat_thud`: "The hum goes out like a lamp." Then the Dog-Walker: "Barnaby! He's walking! At last, somebody in this town understands underfloor manners!"

**`terriers.look`**: note `terriers`: "Three terriers, one opinion. They are looking at that flagstone the way I look at a time-share."

**`dog_walker.talk`**: placed: "They've gone to sit in the sun. They so rarely approve of anything." Else note `terriers`: "Look at Barnaby's ears! He simply cannot abide sloppy masonry." "They'll not cross that stone, and I'll not drag them. A good thick pad over the dreadful thing might settle their paws."

**`nina.talk`**
1. `p2_tower_chute_open`: "Don't wake the whale, lady. Just poke its ribs gently."
2. Has the coil: run `nina.coil`.
3. Else note `coil`: "Hey! Watch where you put your sensible shoes! You're on my acoustic perimeter!" "This is a sea-monster listening post. Nobody goes in, not without a proper copper coil. The barber's got one in his radio and he HATES it."

**`nina.coil`** (also `use`). Take `copper_coil`, set `p2_tower_chute_open`, note done `coil`: "Whoa. Is that real triple-wound copper? Hand it here, let me clip it on the sardine can..." Sound `whale_thump` with three pulse rings on screen. "Thump, thump, HISS! See? I KNEW it! They all say it's pure moonshine, but there's a giant clockwork whale under the cobbles and its stomach's upset!" [nod] As `nina_named`: "Name's Nina. You've got good quiet-spy energy. Tower's open. There's a slick brass slide inside, if you're brave." Run `act1.check`.

**`tower_door.look`**: "Locked, with a hand-lettered sign: DANGER, WHALE. It is the most honest notice in town."

**`p2_chute.use`**: "A brass chute, greased with tallow and polished by falling weights. Down only, by the look of it." Choice "(Slide down)" / "(Not yet)" (cancel). Slide: sound `chute_slide`, fade out 16, `goto` `selenostat.u02` spawn `from_p2`, fade in 16.

**`barber.talk`**
1. `coil_taken`: "Look! They go where I point them! Though I still blame the tonic."
2. `coil_offered`: "The radio, behind the shears! Pull hard, and mind the eyebrows!"
3. Else: "Sit, sit! No, don't sit, the scissors are in a mood." "It's this Milanese tonic. Excessive dietary iron. Or it's that cursed coil in my radio." Run `barber.offer_coil`.

**`barber.offer_coil`**: set `coil_offered`, note `coil`: "If you can pry that singing coil out without losing an eyebrow, it's yours -- my scissors won't stop saluting it!"

**`barber_mirror.look`**: taken: "The scissors are resting. One pair still twitches in its sleep." Else, unless `coil_offered`: "Every pair of shears in the window is pointing at the radio with religious conviction. Good thing I wasn't planning on a trim." and run `barber.offer_coil`. Then she pulls: two tugs that rattle the window, and on the third set `coil_taken`, give `copper_coil`, and every pair snaps home to the rack at once. Barber: "Well! First time they've faced south since April!"

### 9.4 Town voices with no Act 1 task

**`bellini.talk`**, and `awning_crank.look`. First time, set `bellini_named`: "Halt! Step back from the municipal awning crank, madam!" As `bellini_named`: "Inspector Corrado Bellini, Senior Office of Heritage and Civic Order! That canopy is protected under the Summer Comfort Ordinance." [eyebrow] "We cannot have sunstroke. We have a rating." After: "I see you looking at that crank, madam. The crank sees you too."

**`waiter.talk`**: "Touch that crank and he fines me half my tips! Only an older bylaw could budge that man, and who reads those?"

**`tile_polisher.talk`**: "That awning ruins my glaze cure! No sun, no shine. And my wax tin keeps wandering off. Aggressive dew, that's what it is."

**`tourist.talk`**: "Excuse me, when does the famous Sidewalk Hum start? My guidebook doesn't list hours!" [nod] "Wonderful. So authentic!"

**`tavern_keeper.talk`**: "Did you see that? The stools moved. Three inches seaward, every afternoon. It's those mainland disco ferries." If it is a second talk: "What rod? There's no rod behind the bar. It's a... decorative rod."

**`ferryman.talk`**: "Zzz... six-fifteen to the mainland... zzz..." then narration: "He is asleep standing up, with one arm round the capstan. I have worked with worse."

### 9.5 Things worth a look

| Script | Line |
| --- | --- |
| `rain_culvert.look` | "A bronze rain culvert, bone dry and humming. Little rings of dust run along the lip. It sounds like a cello thinking." |
| `basket_pulley.look` | "A basket on a wire. Half the town's news has come down in it." |
| `laundry_post.look` | "The line is dead level. Everything on it leans east." |
| `flour_shelf.look` | "The loaves on this shelf are twice the size of their brothers. The shelf is warm." |
| `whispering_cistern.look` | "A bronze dolphin spitting lukewarm water and faint ozone. The locals toss coins in for luck; judging by the air pressure, it's mostly returning pennies to orbit." |
| `market_puddle.look` | "Perfect concentric rings every fourteen seconds, dead calm wind. Either there's a metronomic goldfish in the storm drain or the town is sitting on a giant subwoofer." |
| `olive_stall.look` | "Nine kinds of olive and one kind of customer service." |
| `postbox.look` | "The slot is whistling. Quietly, but on pitch." |
| `bulletin_board.look` | "LOST: 1 KG WEIGHT, SENTIMENTAL. T., BAKERY." then "MACHINE OIL LENT, CONVERSATION EXPECTED. CLOCKMAKER'S LANE." then "THE HUM IS NOT A HUM. BY ORDER, C. BELLINI." |
| `quartz_medallion.look` | "Cobalt glaze, gold leaf, and... wait. Those center wedges aren't marble, they're optical-grade ground quartz. Somebody put a telescope lens in the sidewalk and charged the town for a patio." |
| `cafe_table.look` | "The espresso has rings in it. So has the saucer." |
| `tourist_bench.look` | "Bolted down, right where the awning crank would swing. Somebody did not check clearances." |
| `wax_kiosk.look` | "A tin of brass polish is crossing the counter on its own. It has nearly made it." |
| `tower_plaque.look` | "SEA-BEACON, GIFT OF THE MERIDIAN COMMISSION, 1871. Generous people. They gave this town a remarkable number of holes." |
| `clock_bench.look` | "Every tool square to the edge of the bench. I could retire here." |
| `archive_door.look` | "MUNICIPAL RECORDS ANNEX, 1866. Locked, naturally. Nothing guards a secret like a filing system." |
| `drain_arch.look` | "A storm drain with a machined bronze frame and a deadbolt on the inside. That is a lot of door for some rain." |
| `lemon_tree.look` | "In full bloom on the shady side only. Nobody told it about seasons." |
| `bar_stools.look` | "There are scrape marks across the flagstones, all heading out to sea." |
| `pier_bell.look` | "A fine bronze bell with no clapper. Somebody wanted a quiet life." |
| `harbor_capstan.look` | "Painted charming harbor-blue over three inches of marine-grade cast bronze. Nobody builds a mooring cleat with a vernier clutch unless they're parking a submarine. Or a peninsula." |
| `seawall_steps.look` | "The steps carry on down under the water, neat as you like. Somebody expected to use them." |
| `fish_crates.look` | "Empty. The bream are holding out for anise." |
| `promenade_bench.look` | "The whole town, stacked like a dresser with every drawer open. The sea at the bottom." |
| `sea_walk_rail.look` | "Margo's terrace is just up there. Same sea, better lemons." |
| `plaza_rail.look` | "One red pier, four boats, and a man asleep against the machinery." |

### 9.6 Underground

**`selenostat.first_descent`**. Set `first_descent_seen`. Hold control for 40 ticks while the title banner shows, then on the U01 floor: "Of course. Every charming coastal village comes with a secret Victorian battleship buried under the bakery." On the mezzanine: "Of course. Every charming coastal village keeps a secret Victorian battleship under the lemons." In U02: "Of course. Every charming coastal village keeps a secret Victorian battleship under the bell tower. And it is ticking." Branch on `{ room }` and, in U01, on which trigger fired: give the mezzanine its own wrapper script. Run `calavero.act1.check`.

**`selenostat.bottle.reveal`** (trigger, or interacting with `hatch_zero`). Set `selenostat.bottle_seen`, note done `terrace.note.under_calavero`, note `selenostat.note.bottle`. Pan to `[184, 48]` over 40 ticks, hold 60: "There it is. Aunt Margo's 1974 Moonshine, sitting upright behind half an inch of pressurized plate glass like the crown jewels." "Wait right there. I am not letting a hundred-year-old plumbing system drink my cordial." Later looks: "Still there. Still upright. At least the condensation suggests it's chilling nicely."

**`selenostat.crash_bar.push`** (interact, or walking into the shut P1 door). Set `calavero.p1_bakery_open`, sounds `lever_latch` and `padlock_open`: "One shove on the bar and both locks let go, the grate and the door above. Whoever built this believed in getting out." No conditions, ever.

**`selenostat.mezz_ladder.kick`**. Set `calavero.u01_mezzanine_ladder_down`, sound `ladder_drop`, shake 0.2 for 12: "One kick and it unfolds all the way to the floor. My knees would like that noted." No conditions, ever.

**`selenostat.bulkhead.release`**. If open: "The bulkhead is open and staying that way." Else set `calavero.u02_bulkhead_open`, sound `bulkhead_open`: "The lever drops. The bulkhead slides back, and farther off a second door answers it." No conditions, ever.

| Script | Line |
| --- | --- |
| `selenostat.gear_tooth.take` | Set, give: "Stamped MERIDIAN, like everything else down here. Somebody liked a matching set." |
| `selenostat.telemetry_card.take` | Set, give: "A brass card, clean as the day it was cut. Dr. Vane labelled her things. I like her already." |
| `selenostat.status_board.look` | Note `critical`: "STRUCTURAL RESONANCE CRITICAL." Then: "Three red lamps: AUX POWER, TELEMETRY, BALLAST. An arrow points to CONTROL GALLERY U04." |
| `selenostat.vane_log_1.read` | Vane: "14 March 1866. The Council laughed. Pure moonshine, said the Mayor, and moved on to olives." Vane: "Very well. We shall build it quietly, and they may go on arguing on top of it. H. Vane." |
| `selenostat.vane_log_2.read` | Vane: "The forks take the shake out of the stone before the stone can notice. Each to its own notch." Vane: "Should they ever fall out of step, you will hear it in the street. No one will mention it. H. Vane." |
| `selenostat.tube_bank.look` | "Pneumatic tubes, numbered 0 to 40. Number 0 goes to Margo's patio. She had the cheap seats." |
| `selenostat.maintenance_desk.look` | "A desk, a lamp, a mug ring. Someone finished a shift here and meant to come back." |
| `selenostat.relay_lectern.look` | "A reading stand for people who read brass." |
| `selenostat.ladder_foot.look` | "A folding ladder, folded. The catch is up on the deck, next to something that glints." |
| `selenostat.east_door.look` | "Dogged shut from the far side. No handle here at all." |
| `selenostat.alcove_bulkhead.look` | "Solid bronze. The sign says RELEASE LEVER, with an arrow. I do like a sign." |
| `selenostat.chute_mouth.look` | "Greased from top to bottom. That was a one-way conversation." |
| `selenostat.baffle.look` | "Twelve-foot tuning forks, collars bolted solid to the rails for now. Somebody treated an entire town like an out-of-tune cello." |
| `selenostat.horn_cluster.look` | "Bronze horns running up into the rock. One is marked CULVERT, one CISTERN. So that is who has been humming." |

`selenostat.west_door.look` reuses the bulkhead line.

### 9.7 Act 1 completion

**`calavero.act1.check`**. When `scale_settled`, `p5_conservatory_open`, `p2_tower_chute_open` and `first_descent_seen` are all set and `act1_complete` is not: set it, add `selenostat.note.deeper`, sound `puzzle_solve`, wait 20: "Three ways under one small town, and nobody up there has noticed any of them." "That stopped being a plumbing problem some time ago."

**`selenostat.frontier.look`** (`u03_wheel` and `u04_bulkhead`, M2 only). Before `act1_complete`: "It gives a quarter turn and stops. There is more to do upstairs before this lets anyone by." After: "It gives a quarter turn and stops. Something behind it is turning too, slowly, the other way." "This is as deep as Calavero goes for now. The town is still open, and so is the bakery."

## 10. Leaving R00 and the end of milestone 2

1. In `src/data/index.js`, set `verticalSliceEnd: null`. Control returns to the player as soon as the Act 0 cutscene ends. Keep the engine's end card support, which the fixture tests use.
2. Add the door `terrace.r00.city_door`, rect `[320, 304, 32, 16]`, to `calavero.city` spawn `from_r00`, when `terrace.terrace_gate_open`, blocked script `terrace.terrace_gate.look`.
3. Split the gate entity. A click prefers an entity to the door beneath it, so today's gate would keep saying "The chain has snapped" and never let a mouse player leave. Give `terrace_gate` `when: { not: { flag: 'terrace.terrace_gate_open' } }`, and add `terrace.r00.open_gate` at the same place with `sprite: 'gate_open'`, `solid: false`, the opposite condition, and no `interact` or `useAny`.
4. **Migrate old saves.** M1 autosaves in the same tick that the end card goes up, so every finished M1 save contains `screen.overlay: 'm1_end_card'` and a fixed `camera`. Loaded into M2 without a migration, Cheryl can walk but the view stays on the gate, every click is swallowed and no prompt appears. Raise `STATE_VERSION` to 2, with a migration that sets `camera` to null, `screen.overlay` to null, `screen.overlayTick` to 0 and `musicZone` to null.
5. M2 has no end card. Act 1 completion is the short scene in 9.7 and a notebook lead. The town and both chambers stay open, and a threaded save carries on into M3.

M1 tests that must change: the two playthrough cases that expect `END_CARD` after the climax and the return to the title. Assert instead that control returns, that the gate leads to `calavero.city`, and that a stored v1 save resumes with a free camera.

## 11. Engine and renderer changes

| # | Change | Where | Owner |
| --- | --- | --- | --- |
| E1 | `musicZones`. Add `state.musicZone` (zone id or null) and `musicFor(state, world)`: the zone's track if the resolved room has that zone, otherwise `room.music`. Update the zone after Cheryl moves and in `changeRoom` and the `phase` step. Outside all zones, keep the current id if this room has it. Emit `music` only when `musicFor` changes. `changeRoom`, `phase`, `startNewGame` and `audio/index.js` `musicForState` all use it, so a reload picks the same track | `engine/world.js`, `script.js`, `simulation.js`, `state.js`, `audio/index.js` | Foundation |
| E2 | Save version 2 (section 10) | `engine/state.js` | Foundation |
| E3 | Validator: check `musicZones`, `districts` and registry-placed NPCs (tile, reach, `spriteStates`), and that every ambient waypoint is walkable | `tests/validate-data.test.js` | Foundation |
| E4 | District banner. Keep the last district in `viewState`, show the banner on entering a different one, and use the room name where there are none. Cosmetic, so no game state | `gfx/renderer.js` | Art |
| E5 | `high: true` on an entity draws it above Cheryl, as `PROPS` can already | `gfx/renderer.js` | Art |
| E6 | Walking sprites. For `npc_*`, `walker_*` and `cat_*`, choose facing from `entity.facing` and the frame from `entity.moving` and `moveTicks`. Today every entity plays frame `tick / 12` with no facing | `gfx/renderer.js`, `sprites.js` | Art |
| E7 | Exact tile names before the patterns in `tileKind` (section 2.4) | `gfx/tiles.js` | Art |
| E8 | `PROPS` is keyed by the last part of the id. Key new entries by the full id, and do not reuse an R00 slug in the city | `gfx/renderer.js` | Art |
| E9 | Widen `dialog.name` from 140 to 160 px, in the engine layout and in its copy in `gfx/ui.js`. "Argumentative Olive-Seller" is 143 px wide | `engine/ui-layout.js`, `gfx/ui.js` | Foundation |

Two existing behaviors to design around rather than change:

- If a routine's destination is solid, `startWalk` sends the walker there in a straight line, through walls. E3 exists to prevent it.
- `bakeRoom` keeps two room-sized canvases per palette. The city is about 14 MB per phase. Drop the other phases of the same room when baking a new one.

## 12. Work split

**Step 0, Foundation (one agent, lands first, small).** It creates every file below with empty exports and the shared names, so that the four parallel tasks never add to the same file. It also makes E1 to E3, E9 and all of section 10.

```
src/data/index.js                     + calavero and selenostat import lines, slice end
src/data/zones/calavero/index.js      merges the quarters; tileset `city`
src/data/zones/calavero/map.js        CITY_GROUND, from 2.2
src/data/zones/calavero/rooms/city.js spawns, doors, musicZones, districts, entities from the quarters
src/data/zones/calavero/shared.js     arrival, act1.check, named speakers
src/data/zones/calavero/quarters/     terraces market plaza belltower clockmakers conservatory harbor
src/data/zones/selenostat/index.js    merges; tileset `selenostat`
src/data/zones/selenostat/rooms/      u01.js u02.js
src/data/zones/selenostat/            scripts.js notes.js items.js npcs.js
src/data/music/                       calavero.js harbor.js selenostat.js (valid stubs)
```

Each quarter file exports `{ entities, triggers, npcs, items, scripts, notes }` and `calavero/index.js` concatenates them.

| Task | Owns | Delivers |
| --- | --- | --- |
| **A. City quarters** | `zones/calavero/quarters/*`, `shared.js` | Sections 3.2, 4, 7, 8, 9.1 to 9.5. Can be split into west and south (terraces, conservatory, clockmakers, harbor) and east (market, plaza, belltower) |
| **B. Underground** | `zones/selenostat/*` | Sections 5, 6, 9.6 and the frontier in 9.7 |
| **C. Art and portraits** | `src/gfx/*`, `tools/render*.js`, `tests/gfx.test.js` | E4 to E8, both tilesets, landmarks, props, 17 NPC sprites (4 facings, 3 frames), 18 portraits with Vane, 9 ambient sprites, 11 icons, Cheryl's 4 beats |
| **D. Audio** | `src/audio/synth.js`, `music.js`, `src/data/music/*`, `tests/audio.test.js` | `music.calavero` (3/4, 112), `music.harbor` (4/4, 104), `music.selenostat` (7/8, 96), 17 voices, SFX below |
| **E. Integration** (last) | `tests/playthrough-act1.test.js`, `tests/city.test.js` | Section 14 |

New SFX: `oil_squirt`, `dome_crank`, `mat_thud`, `whale_thump`, `chute_slide`, `ladder_drop`, `bulkhead_open`, `basket_pulley`, `cistern_burp`, `stone_hum`.

A and B can merge before C: an unknown sprite is drawn as a crate and an unknown sound is ignored. Item ids that cross zones (`terrace.pruning_shears` in the city) already exist or are created by Foundation.

If art is late, the order of value is: tilesets and facades, the seven landmarks, the eleven NPCs in the three threads, their portraits, then the rest.

## 13. Reachability

### 13.1 Topology checks

These were run on the maps and tables in this document through the game's own `buildCollisionGrid`, `findPath` and `findPathToEntity`, with every solid object and NPC in place.

| Check | Result |
| --- | --- |
| City, first arrival | All 52 objects and people are reachable from the gate, except the three things behind the terriers: Nina, the tower door and its plaque |
| City, mat placed | All 54 are reachable |
| P2 landing | Sealed in the alcove with the lever in reach. After the lever, the west door and everything in U02 are reachable |
| P5 landing | Isolated on the mezzanine with the ladder, the card and Log 1 in reach. After the ladder, the crash bar and everything in U01 are reachable |
| U01 from the U02 door | The crash bar is reachable. The mezzanine is not, until P5 has been used |
| Great City Change | From P1, P3, P4 and P6 alike, the whole town, quay and sea-bed are reachable. With the Clockmaker Stairs closed too, the quay is cut off, so both blockers hold |
| Ambient walkers | Every waypoint is clear and every leg can be walked |
| Prompts | The widest "Use ITEM on NAME" is 293 px of 308 |
| Cost (Node, one run on one machine) | Path from the west quay to the plaza 0.4 ms, unreachable click 1.3 ms, whole tick with 17 NPCs and 9 walkers 0.25 ms. 200 s of play with no walker entering a wall |

### 13.2 Walking times

At 1.5 px per tick, following the engine's own path.

| From | To | Seconds |
| --- | --- | --- |
| R00 gate | R01 Upper Terraces | 3.5 |
| R01 Upper Terraces | R02 Market | 4.4 |
| R01 Upper Terraces | R04 Tower piazza | 5.0 |
| R01 Upper Terraces | R06 Conservatory | 6.5 |
| R01 Upper Terraces | R05 Clockmaker (Aldo) | 8.6 |
| R02 Market | R03 Plaza | 6.2 |
| R02 Market | R04 Tower piazza | 7.4 |
| R02 Market | R05 Clockmaker (Aldo) | 6.1 |
| R02 Market | R06 Conservatory | 6.5 |
| R02 Market | R07 Quay | 6.4 |
| R03 Plaza | R04 Tower piazza | 5.4 |
| R03 Plaza | R07 Quay | 7.1 |
| R05 Clockmaker (Aldo) | R06 Conservatory | 3.7 |
| R05 lower court | R07 Tavern | 4.1 |
| R07 Quay | Pier capstan | 4.2 |
| R00 gate | R07 Quay | 12.3 |
| R06 Conservatory | R04 Tower piazza | 11.5 |
| R02 Market | R07 Quay, after the Change (by R05) | 13.5 |
| R07 Quay | P6 Sluice Arch, after the Change | 7.0 |

### 13.3 No dead ends

| Situation | Way out |
| --- | --- |
| P2 first, everything else shut | Land at (30,9). The lever is in the alcove and has no conditions. It opens the alcove and the U01 door. Cross to the crash bar and climb to the market |
| P5 first, everything else shut | Land at (27,4) on the mezzanine. The ladder has no conditions. Then the crash bar |
| P1 opened from below, before the bakery trade | The trade still works in full and still ends in `scale_settled`. Tommaso skips the key, which would open nothing |
| The key is held, then P1 is opened from below | The cellar door entity is gone, so the key is only a keepsake |
| Leaving the mezzanine without the telemetry card | The ladder stays down. The card can be reached from the floor for good |
| An item is offered early or to the wrong person | `useAny` runs the ordinary talk or look. Nothing is taken and the item stays in hand |
| A reward script is replayed | Every gift is guarded by its flag, not by whether the item is held |
| Talking before or after fetching | Each trade also runs from plain talk when the item is held |
| Terriers | They fill 81-82,12-13 only. The piazza and the alley south stay open |
| Ambient walkers | Not solid |
| Great City Change (M3) | Footbridge and South Steps shut. R05 leads to R07 and R08. P1, P3, P4 and P6 all arrive in the same connected area |
| Resuming an M1 save | Migrated, section 10 |

Items needed for a return trip: none. Every release on the far side of a one-way drop is free of conditions.

## 14. Acceptance

- **City map test** (`tests/city.test.js`): 96x72; the checks in 13.1 as assertions, from every spawn; both one-way landings can reach the market with no items and no other flags; ambient waypoints walkable.
- **Playthrough**, keyboard and pointer: steps 08 to 20 of [Puzzles section 6](PUZZLES.md#6-qa-automation-walkthrough-table-start--credits), then all six orders of the three threads. Repeat with each of P1, P2 and P5 as the first descent, saving and reloading after each release. Every order ends with `act1_complete`, the weight, the gear-tooth, the envelope and the telemetry card obtainable. Where the walkthrough's shorthand differs from a slug here (`damp_fisherman`, `magnetic_barber`, `mezzanine_ladder`), this sheet's slug is the real one.
- Offer each item early, late and to the wrong person. Decline both one-way drops.
- Enter the city from an M1 save.
- Walk down and up the footbridge five times: the music changes at most once each way.
- Performance: a path across the city stays under 16 ms in the browser, and the first bake is hidden behind the door fade.
- Look at rendered PNGs of each quarter, U01 and U02. Check that the arrival pan shows the market, the footbridge and the pier, and that no overhead prop hides an NPC or a reach point.
- "Use ITEM on NAME" fits the prompt for all 13 items and every target.
