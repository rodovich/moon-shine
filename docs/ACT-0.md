# Milestone 1 build sheet — No. 4 Terrace

This room implements PZL-001 through PZL-003. From the title, Start opens a fresh terrace or resumes an accepted terrace autosave. Cheryl starts alone with an empty satchel and a notebook lead to find Margo's bottle and have a quiet drink. The porch note provides the key clue on demand. Enter/Z and Start by pointer use the same intent. X or the bag opens the satchel, Z or a tap selects an item, and Escape or a tap outside closes the panel. N or the notebook button opens the leads. Give each item a visible label and icon. Inventory, narrative panels, choices, and the final card use the shared input and layout contracts in Architecture.

## Room and tile plan

Runtime room `terrace.r00`, module `src/data/zones/terrace/rooms/r00.js`, music `music.terrace`. Use a 28x20 grid of 16 px tiles, with columns 0-27 and rows 0-19. The ranges below are inclusive. A tile centre at column c, row r has foot position `[16*c+8, 16*r+8]`. Camera clamps to the 448x320 room.

| Region (columns, rows) | Tile and collision |
| --- | --- |
| All cells by default | Warm limestone paving, walkable |
| Outer ring at columns 0 and 27 or rows 0 and 19 | Honey limestone wall, solid. West wall is a low parapet with a painted bay beyond it. South gate at columns 20-21, row 19 replaces the wall there. |
| 2-12, 1-3 | Cottage front and roof, solid. Kitchen sill faces the porch at row 4. |
| 2-12, 4-7 | Porch flagstones, walkable. No height change for collision. |
| 17-24, 3-6 | Garden paving with fig planter and trellis props. The trellis canopy goes overhead. The foot of each trellis post is solid. |
| 15-21, 9-10, then 21, 11-12 | Copper pipe on paving, walkable. Runs from the basin's east side toward the latch and can be followed on screen. |
| 20-21, 14-18 | Broad limestone steps and inset threshold, walkable to the gate. |

Start at tile (6,6) facing up. The later return spawn from R01 is at (20,17) facing up. Keep the central court and approach points clear of set dressing. The table lists object anchor and explicit reach tiles. Solid props block their anchor tile (both tiles where given as a range) and sort by their feet. The watering can stands on the floor, so it is solid until taken. Other pickups and small visible components rest on something solid and have no collision of their own. Register all slugs below under `terrace.r00`. Inventory rewards use `terrace.<item slug>`.

| Entity slug | Anchor tile | Reach tile | Art and interaction |
| --- | --- | --- | --- |
| `porch_table_note` | (6,4) | (6,5) | Solid table with visible cream note. Read Margo's note and make the key lead available. |
| `rubber_stopper` | (10,3) | (10,4) | Black stopper in an unused cider jug at the sill. Pick up directly. |
| `watering_can` | (19,6) | (19,7) | Tin can beside the fig planter. Pick up directly. |
| `pruning_shears` | (18,5) | (18,6) | Rust-spotted shears visible on the near lip of the solid planter. Pick up directly. |
| `trellis_vine` | (18,4) | (17,4) | Snag in the fig vine, reachable from the west. Use shears to clear the snag. |
| `laundry_pulley` | (24,5) | (24,6) | Solid brass post with wire and visible key glint. Interact to pull when freed. |
| `terrace_tap` | (26,8) | (25,8) | Tap on a solid stone stand with visible drips. Use can to fill. |
| `catch_basin` | (14,9) | (13,9) | Solid basin with marked ballast fill line. Use filled can here. |
| `basin_drain` | (14,9) | (14,10) | Open drain on basin's south lip. Use stopper here. |
| `garden_coldbox` | (21-22,13) | (21,12) | Solid stone box. Interact to inspect or lift the lid. |
| `coldbox_padlock` | (22,13) | (22,12) | Visible lock on east half of box. Use key here. |
| `terrace_gate` | (20-21,19) | (20,18) | Chained shut initially. After opening, M1 ends on the reveal card. M2 replaces the card with the R01 exit. |

Overlapping components share art. Give the basin and padlock distinct pointer hit regions on that art. At the cold-box, using the equipped key on the lid also dispatches to the padlock. At the basin, the equipped stopper or can likewise selects the correct component from either hit region. Both inputs must highlight the selected target. Adjacent ground must remain clickable.

## Script and state rules

All flags below are owned by `terrace` and start absent. Remember each initial pickup and the pulley award with persistent one-time flags, including after consumption. Item names, notebook text and art labels are printable ASCII. Dialogue attribution uses the letter's author in the note text. Cheryl's inspection text and brief thoughts use unattributed narration.

| Action | Mutations and visible feedback |
| --- | --- |
| Read note | Set `margo_note_read`. Show "The '74 is in the garden cold-box. I left the key somewhere the gulls couldn't swallow it. Check the high wire. Love, Margo." Add a notebook key lead. Reading is optional for solving. |
| Pull jammed pulley | Show the hung key and snag. Say "A remarkably ambitious fig vine has wedged itself into the wheel." |
| Cut vine | Set `pulley_freed`. Swap the snag sprite for a cut stem. Keep the shears for later acts. |
| Pull freed pulley | Slide the key along the wire, then grant `coldbox_key` once and complete the key lead. Further pulls show the empty hook. |
| Use key at cold-box | Take key, set `coldbox_padlock_open`, hide padlock. Recheck latch. If still latched, show "BALLAST RELEASE" and the pipe leading to the catch-basin. |
| Use can at tap | Set `watering_can_full`. Update inventory description to "Full of water." The tap stays usable for retries. |
| Use stopper at drain | Take stopper, set `basin_plugged`, show stopper seated in drain. |
| Use can at basin | If empty, point to the tap. Otherwise unset `watering_can_full`. Without stopper, show water streaming out of the drain and say "I've watered the cliff." With stopper, set `basin_filled`, show water to the ballast line and the weighted float arm dropping, and recheck latch. The full basin then stays full. |
| Recheck latch | When both `coldbox_padlock_open` and `basin_filled` are true, set `coldbox_unlatched` and show the latch moving away from the lid. Apply this after either action completes, so filling early works. |
| Interact with cold-box | Show the first unsatisfied condition in padlock-then-ballast order. With the latch released, run the cutscene if `act0_complete` is absent. |
| Interact with gate | Before the tremor, show the rusted chain and the stairs beyond it. The gate has no key or independent opening puzzle. |

Successful item use deselects the item. Failed uses of unrelated items preserve inventory and puzzle progress. The can remains in the satchel and retains its full/empty state across saves. The note, tap, basin, pipe and padlock provide their clues through inspection and visible art even while muted.

## Cutscene and end of slice

Run one modal script after the successful lid interaction. Clear queued movement and paths on entry. Cheryl stays at the lid reach point facing down. Timings are elapsed fixed ticks and sum to 390 ticks before Cheryl's line, which waits for the player.

| Ticks | Picture and state |
| --- | --- |
| 0-59 | Pan to the box with Cheryl in frame. Lift the lid and clearly show the green bottle and "MOONSHINE '74" label. |
| 60-119 | Cheryl reaches for the bottle. Begin the tremor. Animate the basin water running uphill along the pipe and ferrous fittings snapping, with a low shake and brief sound if audio is available. |
| 120-299 | Bottle and shelf drop. Show an inset view through the open shaft with spinning brass gyroscopes and cyan relay lamps for 180 ticks. This is an authored cutscene view inside R00, with no U01 room transition. |
| 300-329 | Iron shutter closes over the shaft. Pan toward the south gate as the chain snaps. |
| 330-389 | Set `terrace_gate_open`. Hold on the open gate and exposed descending stairs. |
| 390, until Z or tap | Clear the Wrongness, then show Cheryl's thought over the gate: "...Right. So much for a quiet afternoon." Once the player moves on, return the camera, set `act0_complete`, complete the quiet-drink lead, and add "Find Margo's bottle and see what's under Calavero." |
| After the line | End the script and autosave. M1 renders "To Be Continued in Calavero..." over the revealed gate. Confirm by Z or tap returns to the title. The terminal card is derived from `act0_complete` for M1, including on resume. Play Again starts a fresh state. M2 restores playable control and the R01 exit after the reveal. |

Visual cues carry every beat. Use the canvas effects in Architecture. Autosave only stable states, so a reload during the cutscene restores the previous playable checkpoint.

## Acceptance

Run steps 01-07 of the puzzle walkthrough from a fresh title using keyboard alone and using clicks/taps alone. Include a muted run. Exercise filling before unlocking the padlock, spilling before plugging, trying the gate early, and resuming after a pickup and after the end card. Verify that all reach tiles are accessible with a full 8x8 body, that clicking the basin and padlock resolves their intended interactions, and that the shaft view never attempts to load U01. Check the reveal in a rendered frame for the bottle, shutter and open gate.
