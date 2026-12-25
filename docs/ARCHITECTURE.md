# Architecture

Moonshine is a static site: `index.html`, `style.css` and native ES modules under `src/`. There are no dependencies and no build step. This document fixes the contracts between modules so that several builders can work at once. If you must change a contract, change this file in the same commit.

**What exists today:** `src/main.js`, `src/gfx/surface.js`, `src/gfx/font.js`, `src/gfx/title.js`, `tools/` and `tests/`. Everything else here is the design to build to. All example ids and text are placeholders, not story.

## 1. The big picture

```
 keyboard / mouse / touch
          |
   browser/input-dom.js --> engine/input.js --> intents
                                                  |
                    data/ (rooms, dialog) --> engine/simulation.js step()
                                                  |
                                    GameState (JSON) + events
                                      |                    |
                              gfx/renderer.js         audio/music.js, synth.js
```

- The **model** (`src/engine/`, `src/data/`) is pure and deterministic. The same starting state and the same intents always give the same result.
- The **view** (`src/gfx/`, `src/audio/`) reads state and events and never changes state.
- The **glue** (`src/main.js`, `src/browser/`) owns the DOM, `requestAnimationFrame`, `localStorage` and the audio context.

### Module map

| Module | Responsibility |
| --- | --- |
| `src/main.js` | Boot, viewport scaling, frame loop, wiring |
| `src/browser/input-dom.js` | DOM event listeners, converted to raw input for `engine/input.js` |
| `src/browser/storage.js` | Save and settings in `localStorage`, tolerant of it being blocked |
| `src/engine/state.js` | `createState`, `serialize`, `deserialize`, migrations, seeded RNG |
| `src/engine/world.js` | Room lookup, phase variants, collision, entity queries |
| `src/engine/pathfinding.js` | A* over the nav grid |
| `src/engine/input.js` | Raw input to intents |
| `src/engine/ui-layout.js` | Rectangles of all UI elements, shared by hit-testing and drawing |
| `src/engine/script.js` | Conditions and the script interpreter |
| `src/engine/simulation.js` | `step()`: one tick of the game |
| `src/gfx/surface.js` | The only place canvases are created |
| `src/gfx/font.js` | Bitmap font |
| `src/gfx/palette.js` | Colour ramps |
| `src/gfx/tiles.js`, `sprites.js`, `portraits.js` | Procedural art, cached in atlases |
| `src/gfx/renderer.js` | Draws a frame from state |
| `src/gfx/ui.js` | Dialog box, inventory, notebook, HUD |
| `src/audio/synth.js`, `music.js` | Web Audio instruments, SFX, sequencer |
| `src/data/` | All game content |

## 2. Screen, coordinates and time

- The virtual screen is **384x216** (16:9), or 24x13.5 tiles of **16x16 px**. `VIEW_W` and `VIEW_H` are in `gfx/surface.js`.
- `main.js` scales the canvas by the largest whole number of *device* pixels that fits, and letterboxes the rest. Below 1x it shrinks fractionally.
- World coordinates are pixels from the room's top-left. An actor's `x, y` is the **centre of its feet**. The sprite is drawn upward from there, and `y` is its sort key.
- The camera centres on Cheryl, clamps to the room and rounds to whole pixels. A room smaller than the screen is centred. The camera is derived from state by one engine function, `cameraFor(state, world)`, because clicks need it too.
- The simulation runs at a **fixed 60 ticks per second**. `main.js` accumulates real time, runs at most 5 ticks per frame and drops the excess, so a background tab does not fast-forward.
- Authored durations are in ticks.

## 3. GameState: `engine/state.js`

One plain JSON object. No class instances, functions, `Map`, `Set`, `undefined` or cycles.

```js
{
  version: 2,              // bump when the shape changes, and add a migration
  tick: 0,
  rng: 12345,              // seeded generator state; use random(state)
  mode: 'play',            // 'play' | 'script' | 'inventory' | 'notebook' | 'help'
  currentRoom: 'harbor.quay',
  musicZone: null,        // last music zone entered in this room, or null
  cheryl: { x: 120, y: 88, facing: 'down', moving: false },
  push: null,              // the walker she is walking into: { id, ticks }
  path: null,              // click-to-walk: { points: [[x, y]], target: entityId | null }
  inventory: ['harbor.rope'],
  equippedItem: null,      // the item selected to use on the world
  flags: {},               // 'harbor.metFerryman': true. Absent means false.
  controls: {},            // sparse scalar overrides by control id
  notebook: [],            // [{ id, done }]
  npcStates: {},           // per-entity overrides: { room, x, y, facing, anim, hidden }
  cityPhase: 'normal',     // 'normal' | 'changed' | 'saved'
  script: null,            // running script, see section 7
  camera: null,            // cutscene override: { x, y }
  cutaway: null,           // another room on screen for a moment: { room, x, y }; never saved
  screen: { fade: 0, shake: 0, wrongness: 0 },  // each 0..1
  stats: { steps: 0, talks: 0, puzzles: 0 },
}
```

- `serialize(state)` returns a string. `deserialize(text)` validates, migrates old versions, and returns `null` for anything unusable rather than throwing.
- `random(state)` advances `state.rng` (mulberry32) and returns 0..1. Cosmetic randomness in the view must not use it.
- Autosave on room entry and when a script ends. Never save mid-script unless resuming has a test.
- Storage keys: `moonshine.save` and `moonshine.settings` (mute, volume). All of a user's Pages sites share one origin, so keep the prefix. Mute is a setting, not game state.

## 4. The tick: `engine/simulation.js`

```js
const world = createWorld(content);             // indexes src/data, read-only afterwards
const state = createState(world, { seed: 1 });
const events = step(state, world, intents);     // mutates state, returns this tick's events
```

`step()` always works in this order:

1. Increment `tick`.
2. Route intents by `mode`. Menus and scripts consume input before the world sees it.
3. If a script is running, advance it.
4. Otherwise move Cheryl, by held direction or along `path`. A held direction cancels `path`.
5. Resolve collision, then doors, then triggers. A path that reached its target interacts with it.
6. Update NPC routines.

Events are plain objects, such as `{ type: 'sfx', id: 'door' }`, `{ type: 'blip', voice: 'low' }`, `{ type: 'music', id: 'harbor' }`, `{ type: 'room', from, to }` and `{ type: 'save' }`. Nothing in the simulation may depend on whether an event was consumed. On load, the view derives current music and lighting from state, not from past events.

### Movement and collision

- Speeds are exact binary fractions: 1.5 px per tick on an axis, 1 px on each axis diagonally. On tiles marked `stairs: true` they are 1.1875 and 0.8125, about four fifths, and NPCs slow down in proportion. A jog is 2.25 (1.75 on stairs). In `calavero.city` she walks at 1.875 (1.4375) and jogs at 2.5 (1.875), by keys and by pointer alike.
- The collision grid has **8x8 px cells**: each tile covers four. Cheryl's body is one 8x8 box centred on her feet.
- Resolve X, then Y, so she slides along walls. When a single held direction is blocked by a corner of a wall or an object that a move of less than her own width (8 px) to one side would clear, she slides that way 1 px per tick, the nearer way if both would clear it. She never slides when both sides are blocked, or sideways into a doorway.
- Author walkways at least 16 px wide. The art is wider than her body.
- NPCs block movement unless `solid: false`. It must never be possible for one to trap her.
- A *walker* is any entity or NPC whose `routine` has a `to` step. Walkers are compared with Cheryl body to body rather than by cells. One that meets her waits 45 ticks, then goes round her, and gives up on that leg if it cannot. If she walks into one for 18 ticks, it steps aside. It stands still while she is on her way to it or talking with it. Walkers pass through one another. Put their stops in lanes at least two tiles wide.

## 5. Pathfinding: `engine/pathfinding.js`

```js
findPath(grid, from, to)                  // [[x, y], ...] or null
findPathToEntity(grid, from, entity)      // ends within interaction range, facing it
```

- A* on the 8 px grid, with eight directions, octile distance and no corner cutting. Break ties by insertion order so results are repeatable.
- Smooth the result by removing any waypoint whose neighbours have a clear line for the full 8x8 body.
- A click on a blocked or unreachable point walks to the nearest reachable cell.
- A click on an entity or door walks into range and then interacts. Interaction points come from the entity's `reach` if it has one, otherwise from cells next to its footprint. Use `reach` for counters and windows.
- Doors that a path only passes near do not fire; its destination door does.
- Recompute the path if something blocks it. Give up after three failures rather than walking on the spot.

## 6. Input: `engine/input.js`

Keyboard, mouse and touch all become the same **intents**, so every action can be done either way and tests can drive the game directly:

```js
{ move: { x: 0, y: 0 },       // held direction, each -1 | 0 | 1
  interact: false, cancel: false,
  inventory: false, notebook: false, help: false,
  run: false,                 // jog: a double click or tap, or a double-tapped direction still held
  click: null }               // { x, y } in virtual screen pixels
```

| Action | Keys | Mouse or touch |
| --- | --- | --- |
| Move | Arrows, WASD | Click or tap the ground |
| Jog | Double-tap a direction and hold it, in any room | Double-click or double-tap |
| Interact, advance, confirm | Z, Space, Enter | Click the target, or the dialog box |
| Inventory | X, I, Tab | Bag button |
| Notebook | N | Notebook button |
| Mute | M | Speaker button |
| Help | H | Help button |
| Back, cancel | Escape | Click outside the panel |

- Mute goes straight to the glue and never reaches the simulation.
- Use `KeyboardEvent.code` for WASD, so it works on other layouts. Call `preventDefault` for keys the game uses, but leave Ctrl, Cmd and Alt combinations alone. Ignore key repeat for button actions. Clear held keys when the window loses focus.
- Use Pointer Events for mouse and touch. Convert client coordinates using `getBoundingClientRect()`.
- Every UI rectangle lives in `engine/ui-layout.js`. `step()` hit-tests clicks against it and `gfx/ui.js` draws from it, so they cannot disagree. Touch targets are at least 20x20 px.
- By keyboard the prompt pill is always on the bottom row (y = 192), in the middle. By pointer it takes the middle, left or right of that row or of the row under the toasts (y = 50), or failing those a gap between: whichever hides the middle of the fewest things, then covers the fewest open doorways, then the fewest other targets, then the least of the ground she would tap to walk on (48 px either side of Cheryl, to the south, and to the north too when she is low on the screen), then the least area of doorways and targets, with the bottom row preferred between equals. A wide one that would hide the middle of something anywhere on those two rows (`Use Rust-Spotted Pruning Shears on ...`) goes to a row between. `isPromptVisible` hides it (no drawing, no hit area) once Cheryl has dealt with the thing it names. It comes back when she moves, changes rooms, faces something else, or equips or puts away an item. While it is visible, a tap anywhere inside it does what it says, whatever lies beneath. During a walk it names the destination, and a tap on it carries on there. The one exception is the short `tapGrace` after a script, when a tap on it is a tap on the ground.
- Nothing essential may depend on hover.

## 7. Content: `src/data/`

Content is **data, not code**: plain objects with no functions, so a validator can check every reference.

```
src/data/
  index.js              merges all zones; one import line per zone
  items.js              shared item definitions and combinations
  music/<track>.js
  zones/<zone>/
    index.js            exports { rooms, npcs, items, scripts, notes }
    rooms/<room>.js
    npcs.js
    scripts.js
```

Each builder owns whole zone folders. Runtime IDs consist of the owning zone followed by one or more dot-separated lowercase snake_case segments. The merge throws on duplicate IDs. The examples below use a fictional zone.

| Design reference | Runtime rule | Example |
| --- | --- | --- |
| Room `R00` or `U01` | `<zone>.<lowercase room code>` | `terrace.r00` |
| Surface quarters `R01`-`R08` | all on the one map `calavero.city` | `calavero.city.pier_bell` |
| Room entity, trigger or door endpoint | `<room id>.<local slug>` | `terrace.r00.laundry_pulley` |
| Item or flag | `<owning zone>.<design slug>` | `terrace.pruning_shears`, `terrace.pulley_freed` |
| Script or notebook entry | `<owning zone>.<noun>.<action or topic>` | `terrace.laundry_pulley.pull`, `terrace.note.coldbox` |
| Track `BGM_TERRACE` | `music.<lowercase slug without BGM_>` | `music.terrace` |

Zone ownership is fixed by room: `terrace` owns R00, `calavero` owns R01-R08 (the map `calavero.city` and the later `calavero.belfry`), and `selenostat` owns U01-U07. Items and flags keep the zone of their first authored source or setter wherever they are used. For a door opened from either side, the surface endpoint owns the shared latch flag, except P3, whose U04 deadbolt owns it. For example, P1 uses `calavero.p1_bakery_open` on both sides. Use the same fully qualified ID in definitions, scripts, saves and tests. Spawns are room-local snake_case keys. P0-P6 and PZL numbers are design labels. The puzzle spec uses short slugs as shorthand for these runtime IDs.

`state.cityPhase` is the only source for phase gates and variants. Use `{ phase: 'changed' }` and `{ phase: 'saved' }` for the transformation and epilogue.

### Rooms

```js
export default {
  id: 'harbor.quay',
  name: 'The Quay',
  tileset: 'city',
  music: 'harbor',
  legend: { '.': 'paving', '#': 'wall', '~': 'water' },
  ground: [               // one character per tile; every row the same length
    '########',
    '#......#',
    '~~~~~~~~',
  ],
  fringe: [ /* ... */ ],  // optional; drawn over ground, under actors; space = empty
  overhead: [ /* ... */ ],// optional; drawn over actors who are under it (see section 8)
  spawns: { start: { x: 40, y: 24, facing: 'down' } },
  doors: [
    { id: 'harbor.quay.north', rect: [48, 0, 16, 8], to: 'harbor.lane', spawn: 'south',
      oneWay: false, when: { flag: 'harbor.gateOpen' }, blocked: 'harbor.gateStuck' },
  ],
  entities: [
    { id: 'harbor.crate', sprite: 'crate', x: 72, y: 28, solid: true,
      interact: 'harbor.crate.look', use: { 'harbor.crowbar': 'harbor.crate.open' } },
  ],
  triggers: [{ id: 'harbor.firstView', rect: [0, 16, 64, 8], once: true, run: 'harbor.view' }],
  variants: { changed: { music: 'uneasy', /* replaces whole top-level fields */ } },
};
```

- Tile definitions set solidity as `solid: true | false`, or as four quadrants `'1100'` (top-left, top-right, bottom-left, bottom-right). `stairs: true` marks a flight of steps.
- City stairs run between walls and turn only on flat landings, as `tests/city.test.js` checks. Change a room's `saveLayout`, or give it one, whenever walls or solid footprints grow or move, so that a save made where they now stand loads on open ground (the city, `U06` and `U07` have one).
- Tall objects are entities, not fringe tiles, so that they sort by `y` against actors. Use `overhead` for arches, awnings and bridges she walks under.
- `variants[cityPhase]` replaces top-level fields when the phase changes. If only one entity differs, use `when` on that entity instead.
- Milestone 2 defines two optional room fields in [ACT-1](ACT-1.md#34-music-zones-and-district-banners). `musicZones` picks the first zone containing Cheryl and retains that zone across gaps in the same room. `musicFor(state, world)` falls back to the resolved room's default track if that zone is absent. `districts` supplies the named areas for the renderer's district banners.
- A large map may have its entities, NPCs and scripts split over several files in the zone folder, joined by the zone's `index.js`. The city has one file per quarter.
- `when` hides an entity or trigger. A door with a false `when` still exists, and runs its `blocked` script when tried.
- `oneWay: true` states that the missing way back is intended. The validator requires every other door to have a return.
- A phase swap must never leave Cheryl inside something solid. Do it behind a fade, and move her to a spawn.
- For an interior release, put the latch entity on the accessible side of the lock. Its script sets the shared flag and leaves the actor at the latch. Both door endpoints read that same flag. Validate actual spawn-to-latch and latch-to-exit paths in addition to checking return IDs.
- `reach` is an array of walkable foot positions `[x, y]`. The keyboard prompt accepts Cheryl within 8 px of a reach point and facing the target, and also from any other side when the footprint is within 14 px in front of her body. If that finds neither an entity nor a door, it accepts an entity whose footprint is within 16 px of her feet and whose middle or nearest edge is within 50 degrees of her facing, unless its middle is level with her or behind. If that finds nothing either, and no passer-by is in front of her, it accepts the nearest entity that is right beside her (side to side, within 8 px of her body) or one of whose reach points she is on, provided that part of it is level with her or ahead. Doors are never found that way. Where parts share a footprint, the one with the nearest reach point wins. A pointer path ends at the point and faces the target before dispatch. Resolve item-use and plain interaction on the same target for both input modes.

### Conditions

```js
{ flag: 'harbor.met' }   { item: 'harbor.rope' }   { phase: 'changed' }   { room: 'harbor.quay' }
{ all: [ ... ] }         { any: [ ... ] }          { not: { ... } }
{ tried: ['harbor.rope', 'harbor.quay.bollard'] }
```

A missing condition is true. An unknown key is an error, not false.

`tried: [item, entity]` is true only in the script that runs because that item was just used on that entity and the entity has no `use` entry for it: its `useAny`, or a shared refusal. Both ids must match. It lets a refusal answer a near miss, such as the shears on the pulley instead of the vine. The item stays in hand.

### Scripts

Dialog, object descriptions, item use and cutscenes are all **scripts**: arrays of steps with one operation each.

```js
'harbor.ferryman.talk': [
  { if: { flag: 'harbor.met' }, then: [{ say: 'Back again.', by: 'harbor.ferryman' }, { end: true }] },
  { say: 'Mind the rope.', by: 'harbor.ferryman' },
  { choice: [
    { text: '(Point at the boat)', then: [{ say: 'Not today.', by: 'harbor.ferryman' }] },
    { text: '(Leave)', then: [] },
  ] },
  { set: 'harbor.met' },
],
```

| Step | Effect |
| --- | --- |
| `say`, `by` | A line of dialog. Without `by` it is Cheryl's own narration or thought |
| `choice` | Options, each with `text`, optional `when`, and `then` |
| `if`, `then`, `else` | Branch on a condition |
| `set`, `unset` | Change a flag |
| `writeControls` | Atomically write a list of scalar control updates |
| `give`, `take` | Change the inventory |
| `note`, `noteDone` | Add or tick off a notebook entry |
| `walk`, `to` | Move an actor to `[x, y]`; waits unless `async: true` |
| `face`, `dir` | Turn an actor |
| `anim`, `play` | Play a named sprite animation on an actor or room prop |
| `npc`, `patch` | Merge into `npcStates` |
| `camera` | Pan to `[x, y]` over `ticks`, or `null` to return to Cheryl |
| `cutaway` | Show `{ room, x, y }` through a short fade, or `null` to come back. Only the view moves: `currentRoom`, Cheryl and the music stay put, and a save leaves it out. In the room she is in it pans instead |
| `wait`, `fade`, `shake`, `wrongness` | Timing and screen effects |
| `sfx`, `music` | Emit audio events |
| `phase` | Change `cityPhase` |
| `goto`, `spawn` | Change room |
| `run` | Call another script |
| `end` | Stop the whole script |

- Cheryl has no spoken lines with other characters. Her choices are gestures or intentions in brackets. Narration without `by` is in her voice.
- The interpreter keeps its position in `state.script` as a stack of `{ id, at }` frames, where `at` is a path of keys into the script (`[2, 'choice', 0, 'then', 1]`). It must stay plain JSON. Typewriter progress and choice cursor live there too.
- `walk` in a cutscene has a time limit, after which it places the actor at the destination. A cutscene must never hang.
- Cutscene art can use a named frame sequence activated by `anim` and rendered from the current script state and tick. An inset is a frame sequence drawn above world effects. Keep persistent appearance changes in flags or phase variants.
- Give items and set flags **before** a long run of dialog, not after.
- A successful item use clears the equipped selection before the next world input, even if the item stays in the bag. Failed use leaves the puzzle state unchanged except where the script explicitly applies an effect. Taking an item always clears its equipped selection. Pickups and trades must remember completion after the reward has been spent.

### Puzzle controls

Use entity interactions and ordinary choices for dials, mirrors, baffles and valves. The renderer selects sprites and readouts from state, and the simulation handles the same choice for a keyboard confirm or tap.

Declare each control with a qualified ID, default and domain (an enumerated list of strings or an inclusive integer range). The condition `{ control: id, equals: value }` reads the current value, including the default when no override exists. A `writeControls` step takes entries of the form `{ id, value }` for a literal or `{ id, delta }` for an integer change. Evaluate all entries against the old values and commit together. A value outside its domain rejects the entire write and runs the step's optional `else` steps. Validate IDs, literals, update forms and uniqueness within a write when loading content. Render visible values and lock labels from these same control values and completion predicates. Code for these operations belongs in the interpreter and tests, shared across mechanisms.

### Items

```js
'harbor.rope': { name: 'Rope', icon: 'rope', look: 'Forty feet, and none of it mine.' }
combinations: [{ a: 'harbor.rope', b: 'harbor.hook', run: 'harbor.makeGrapple' }]
```

Selecting an item sets `equippedItem`; interacting then looks for `entity.use[itemId]`, then `entity.useAny`, then a general refusal line. Combining works in either order.

A `use` entry is never the only way to do something outside No. 4 Terrace: the entity's `interact` script has to take the item, or offer it, as well. The rule is in [PUZZLES.md section 1.3](PUZZLES.md#13-using-items-one-rule-in-three-parts).

### Fair puzzles

- No dead ends: an item must not be lost or used up while it is still needed. Before a one-way door, the player must have, or be able to get on the far side, everything needed to return.
- Every obstacle gives a hint when examined, and active goals go in the notebook.
- Opening one area should leave at least two threads to follow where the design allows.

## 8. Graphics: `src/gfx/`

All art is **generated in code**. There are no image files.

- `palette.js` has named ramps of 4 to 6 colours. Sprites use at most 15 colours plus transparent. Changed-city and underground looks swap ramps rather than tinting whenever possible.
- `tiles.js`, `sprites.js` and `portraits.js` export builders that draw into a surface from `createSurface()` once. The renderer then only copies from these atlases. Never plot pixels one at a time each frame.
- Characters are 16x24 px, in four facings with a three-frame walk (`right` may mirror `left`). Cheryl has eight: `up`, `down`, `left`, `right`, `up-left`, `up-right`, `down-left` and `down-right`. Portraits are 48x48 px.

### Draw order

1. Ground, including animated tiles (chosen by `tick`)
2. Fringe
3. Actors and tall objects, sorted by `y` then `id`, over anything laid flat in the street. Calavero's arches, pergolas and bridges are sorted here too, by their south edge: they cover whoever is under or behind them, and nobody who has come out in front
4. Overhead (the R00 trellis) and props that hang over everyone
5. Particles
6. Lighting and Wrongness overlays
7. UI

`render(ctx, state, world, viewState)` draws one frame. `viewState` holds cosmetic data only, such as particles. Losing it must not matter.

### Allowed canvas calls

Tests and tools draw with a software canvas, `tools/pixel-canvas.js`, which **throws** on anything it lacks. Game art may use only:

- `fillRect`, `clearRect`, `strokeRect`, `drawImage` (3, 5 or 9 arguments)
- `save`, `restore`, `translate`, `scale`, `setTransform` without rotation, `resetTransform`
- `beginPath` + one `rect` + `clip`
- `createImageData`, `getImageData`, `putImageData`
- `fillStyle` and `strokeStyle` as hex, `rgb()` or `rgba()`; `lineWidth`; `globalAlpha`
- `globalCompositeOperation`: `source-over`, `source-atop`, `destination-over`, `destination-out`, `lighter`, `multiply`, `screen`

There are no gradients, curves, `fillText` or filters; draw light pools as dithered or banded rings. **Always pass whole-number coordinates.** The software canvas rounds them, but a browser blurs them, so a mistake would not show in a PNG.

Only `gfx/surface.js` creates canvases. Node scripts call `setCanvasFactory(createPixelCanvas)` before drawing anything.

### Text and UI

- `font.js` has a proportional 5x7 ASCII font. Validate printable ASCII in every bitmap-rendered string, including dialogue, choices, notebook text, signs and credits. Use straight quotes and apostrophes, hyphens, three dots, and `34 DEG SW` for the declination. Split lines before passing them to the font.
- The dialog box shows three lines beside a portrait, with the speaker's label above. Wrap whole words before the typewriter starts so they do not jump lines.
- The first confirm completes the line and the second advances it.

## 9. Audio: `src/audio/`

- `synth.js` builds eight voices in the spirit of the SPC700: pulse, triangle, noise and short generated wavetables, each with an ADSR envelope, plus one shared echo. No audio files.
- `music.js` plays tracks written as data: `{ id, bpm, loopFrom, channels: [{ instrument, volume, notes }] }`. It schedules about 100 ms ahead on `AudioContext.currentTime`, not on frames.
- Changing track crossfades over about a second. Asking for the current track does nothing.
- SFX use separate voices, so they never cut the melody. Each NPC has a `voice` (waveform, pitch, speed) for dialog blips.
- Browsers block audio until the player acts. Create or resume the context on the first key or pointer press, then start the track the state calls for. The game must work fully without audio.
- Mute fades the master gain and is remembered. Suspend audio when the tab is hidden.
- Keep the composition data and the scheduling arithmetic free of Web Audio calls so Node can test them.

## 10. Testing

| Layer | How |
| --- | --- |
| Engine units | `node --test`, plain states and intents |
| Content validator | One test that checks every id, room size, spawn, door return, script step and character |
| Playthrough | A driver in `tests/helpers/driver.js` that plays by intents: `walkTo`, `interact`, `use`, `choose` |
| Determinism | Replay the same intents and compare serialized states |
| Art | `node tools/render.js <view>`, then look at the PNG |
| Boot | `tests/boot.test.js` runs the real `main.js` with a stubbed DOM |

- Run the full playthrough twice: once with keyboard intents only, and once with clicks only.
- The driver must not set state directly. If it cannot do something, neither can a player.
- Add your own view to `VIEWS` in `tools/render.js` for new tilesets, sprite sheets, portraits and rooms.

## 11. File ownership

Work split along these lines should merge without conflicts:

| Area | Files |
| --- | --- |
| Engine | `src/engine/`, `src/browser/`, `src/main.js`, `tests/helpers/` |
| Art | `src/gfx/` (tiles, sprites and portraits can be separate tasks) |
| Audio | `src/audio/`, `src/data/music/` |
| Content | one or more folders in `src/data/zones/` |

Shared files are `src/data/index.js`, `src/data/items.js` and `tools/render.js`. Add single lines to them, and keep lists alphabetical.

If one art file grows too large to share, split it by zone (`src/gfx/tiles/city.js`) and merge the parts in the original module.

## 12. Deployment

`.github/workflows/deploy.yml` runs `node --test`, stages only `index.html`, `style.css`, `.nojekyll`, and `src/` into `_site/`, and deploys `_site/` to GitHub Pages on every push to `main` (or via `workflow_dispatch`). `.nojekyll` turns off Jekyll processing, and `docs/` / `tests/` / `tools/` are not published on the game site. In the repository settings, Pages must have "GitHub Actions" as its source.

Browsers may briefly cache old modules after a deploy; if a fresh build behaves oddly, do a hard reload first.
