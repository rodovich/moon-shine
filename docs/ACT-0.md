# Milestone 1 build sheet — No. 4 Terrace

This room implements PZL-001 through PZL-003. From the title, Start opens a fresh terrace or resumes an accepted terrace autosave. A new game opens with the two-line arrival (`terrace.arrival`, named by `start.script`), which says who Cheryl is, who Margo was and why the bottle matters. Cheryl starts with an empty satchel and one notebook lead: get Margo's bottle out of the cold-box. Enter/Z and Start by pointer use the same intent. X or the bag opens the satchel, Z or a tap selects an item, and Escape or a tap outside closes the panel. N or the notebook button opens the leads. Give each item a visible label and icon. Inventory, narrative panels, choices, and the final card use the shared input and layout contracts in Architecture.

## Room and tile plan

Runtime room `terrace.r00`, module `src/data/zones/terrace/rooms/r00.js`, music `music.terrace`. Use a 28x20 grid of 16 px tiles, with columns 0-27 and rows 0-19. The ranges below are inclusive. A tile centre at column c, row r has foot position `[16*c+8, 16*r+8]`. Camera clamps to the 448x320 room.

| Region (columns, rows) | Tile and collision |
| --- | --- |
| All cells by default | Warm limestone paving, walkable |
| Outer ring at columns 0 and 27 or rows 0 and 19 | Honey limestone wall, solid. West wall is a low parapet with a painted bay beyond it. South gate at columns 20-21, row 19 replaces the wall there. |
| 2-12, 1-3 | Cottage front and roof, solid. Kitchen sill faces the porch at row 4. |
| 2-12, 4-7 | Porch flagstones, walkable. No height change for collision. |
| 17-24, 3-6 | Garden paving with fig planter and trellis props. The trellis canopy goes overhead. The foot of each trellis post is solid. |
| 20-21, 14-18 | Broad limestone steps and inset threshold, walkable to the gate. |

Start at tile (6,6) facing up. The later return spawn from R01 is at (20,17) facing up. Keep the central court and approach points clear of set dressing. The table lists object anchor and explicit reach tiles. Solid props block their anchor tile (both tiles where given as a range) and sort by their feet. Pickups and small visible components rest on something solid and have no collision of their own. Register all slugs below under `terrace.r00`. Inventory rewards use `terrace.<item slug>`.

| Entity slug | Anchor tile | Reach tile | Art and interaction |
| --- | --- | --- | --- |
| `porch_table_note` | (6,4) | (6,5) | Solid table with Margo's heavy cut glass standing on her black-edged letter. Reading the letter gives the glass. |
| `margo_glass` | (6,4) | (7,4) | The glass itself, on the same table. Taking it reads the letter. |
| `pruning_shears` | (18,5) | (18,6) | Rust-spotted shears visible on the near lip of the solid planter. Pick up directly. |
| `trellis_vine` | (18,4) | (17,4) | Snag in the fig vine, reachable from the west. Snipped by the shears, in hand or in the satchel. |
| `laundry_pulley` | (24,5) | (24,6) | Solid brass post with the wire. Pull it, once it is freed, to bring the basket down. |
| `hanging_basket` | (22,4) | (22,5) | Woven basket on the wire with Cheryl's glass glinting in it. Out of reach. |
| `terrace_tap` | (26,8) | (25,8) | Tap on a solid stone stand with visible drips. Fills Cheryl's glass, in hand or in the satchel. |
| `catch_basin` | (14,9) | (13,9) | Margo's bird bath, plain stone with nothing leading to it. With Cheryl's empty glass in the satchel or in hand, she says to use the tap. |
| `garden_coldbox` | (21-22,13) | (21,12) | Solid stone box with a brass-rimmed glass lid and the green '74 bottle in view under it. No lock. |
| `brass_pipe` | (23,13) | (24,13) | The heavy 1866 pipe, out of the side of the cold-box and into the bedrock. Solid. |
| `terrace_gate` | (20-21,19) | (20,18) | Chained shut initially. After opening, M1 ends on the reveal card. M2 replaces the card with the R01 exit. |

The glass and the letter share art and a table, and have distinct pointer regions on it. Adjacent ground must remain clickable.

## Script and state rules

All flags below are owned by `terrace` and start absent. Remember each initial pickup and the pulley award with persistent one-time flags, including after consumption. Item names, notebook text and art labels are printable ASCII. Dialogue attribution uses the letter's author in the note text. Cheryl's inspection text and brief thoughts use unattributed narration.

| Action | Mutations and visible feedback |
| --- | --- |
| First opening of the cold-box | The bottle sinks out of reach as the lid rises: "I have been avoided by experts. That was very good." Set `coldbox_ducked`. The neighbor, unasked, hears the clunk: every Sunday up to March, two glasses on the porch, and never a girl. Cheryl only raises an eyebrow. This happens once and cannot be skipped, whatever she is holding. |
| Read letter or take glass | Set `margo_note_read` and `got_margo_glass`, give `margo_glass`, add the lead about the high wire. |
| Pull jammed pulley | The basket and the vine round the far wheel both jerk, and the basket stays put. The first time (`pulley_tried`) say only that something has hold of the far end. From the second, name the fig vine. |
| Cut vine | By the shears on the vine or on the fig tree, or by interacting with either while carrying them. Set `pulley_freed`. Swap the snag sprite for a cut stem. Keep the shears for later acts. |
| Pull freed pulley | Without the letter, a luggage tag says LETTER FIRST. PORCH TABLE. With it, slide the basket down the wire, grant `cheryl_glass` once and complete the lead. |
| Use Cheryl's glass at tap | Set `cheryl_glass_full`. The item shows as full from then on. |
| Later openings of the cold-box | Open the balance (below). |
| Interact with gate | Before the tremor, show the rusted chain and the stairs beyond it. The gate has no key or independent opening puzzle. |

Successful item use deselects the item. Failed uses of unrelated items preserve inventory and puzzle progress. The letter, tap, wire, saucer and balance arm provide their clues through inspection and visible art even while muted.

### The balance

`src/engine/cold-box.js` is the `cold_box` stage and `src/gfx/cold-box.js` draws it. The bottle stands on one end of a brass arm under a guard with a single notch for its neck. The other end carries a saucer stamped BALLAST -- MERIDIAN 1866, and the frame is engraved MERIDIAN 1866 -- LEVEL TO CLEAR THE NOTCH. The satchel's three candidates are keys along the bottom: Left and Right choose, Z or a tap sets one down or takes it back, and Escape or Step back shuts the lid, which brings the bottle up again. An item used on the box from the hand goes straight into the saucer.

The tray, Step back and the hint are drawn only while `isReady` holds, which is exactly when a key or a tap is acted on. The first opening has the full duck. Every later one is ready in about ten ticks.

| In the saucer | The bottle | Cheryl |
| --- | --- | --- |
| Nothing | Sunk out of reach | (nothing after the first time) |
| `margo_glass` | Overshoots and jams under the guard | "Too much. People said that about her as well." |
| `pruning_shears` | Overshoots, rattling | "Definitely too heavy, and I still need those." |
| `cheryl_glass`, empty | Stops short of the notch | "Almost level -- just a few ounces shy." Sets `glass_fell_short`, after which the neighbor will say that Margo filled it at the tap. |
| `cheryl_glass`, full | Level with the notch | "A worn ring in the brass, the exact size of a child's glass. Every Sunday. ...You might have written, Margo. I might have, too." Then the climax. |

The mechanism is a small copy of the trim balance in U04 (PZL-203).

### Saves from before the balance

`coldbox_key`, `rubber_stopper`, `watering_can` and the note `terrace.note.coldbox_key` are no longer given out. They stay defined because a save that names an unknown item or note is refused. A save from the middle of the old puzzle can still be finished: the glasses are wherever its flags have not already put them. The climax takes away the key and stopper, and Calavero the can, as before.

## Cutscene and end of slice

Run one modal script (`terrace.act0.climax`) once the bottle is level. Clear queued movement and paths on entry. Cheryl stays at the lid reach point facing down. Timings are elapsed fixed ticks. Cheryl's three lines each wait for the player and add nothing to them.

| Ticks | Picture and state |
| --- | --- |
| 0-59 | Pan to the box with Cheryl in frame. Show the green bottle and "MOONSHINE '74" label close up, and her hand coming in through the notch to close on its neck. |
| 60-119 | Begin the tremor. Animate the bird bath's water climbing out of the bowl, with rings going out through the paving, with a low shake and brief sound if audio is available. |
| 120-299 | Bottle and small glass drop together, side by side and close at first, with a folded paper taped under the bottle and Cheryl's empty hand reaching after them. `cheryl_glass` is taken, and Margo's glass goes back on her letter. Show an inset view through the open shaft with spinning brass gyroscopes and cyan relay lamps for 180 ticks. This is an authored cutscene view inside R00, with no U01 room transition. |
| 300-341 | Iron shutter slams over the shaft and the Wrongness clears. The shut box stays in view. |
| 342, until Z or tap | "It just took the bottle. And my glass. Straight down into the rock." |
| 342-385 | The jolt runs down the steps to the gate, which rattles as it arrives. No dialog from here until 502. |
| 386-421 | The chain bursts, links and padlock fly, and the gate swings open. |
| 422-501 | Set `terrace_gate_open`. Hold on the open gate and exposed descending stairs. |
| 502, until Z or tap | "Fifty years she kept those two for me, and the floor just walked off with both. All right, Margo -- let's see what you were sitting on." Once the player moves on, return the camera, set `act0_complete`, complete the bottle lead, and add "Find Margo's bottle and see what's under Calavero." |
| After the last line | End the script and autosave. M1 renders "To Be Continued in Calavero..." over the revealed gate. Confirm by Z or tap returns to the title. The terminal card is derived from `act0_complete` for M1, including on resume. Play Again starts a fresh state. M2 restores playable control and the R01 exit after the reveal. |

Visual cues carry every beat. Use the canvas effects in Architecture. Autosave only stable states, so a reload during the cutscene restores the previous playable checkpoint.

## Acceptance

Run steps 01-07 of the puzzle walkthrough from a fresh title using keyboard alone and using clicks/taps alone. Include a muted run. Exercise each verdict of the balance, fetching the glass before ever opening the box, pulling the freed pulley before reading the letter, trying the gate early, and resuming after a pickup and after the end card. Verify that all reach tiles are accessible with a full 8x8 body, that the glass and the letter each answer a click, and that the shaft view never attempts to load U01. Check the reveal in a rendered frame for the bottle, shutter and open gate: `node tools/render-second-glass.js` plays the whole opening and writes a proof sheet to `out/second-glass.png`.
