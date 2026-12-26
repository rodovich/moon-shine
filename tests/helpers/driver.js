// Plays the game the way a person does: by intents only. It reads state to decide what
// to press but never writes to it, so whatever it cannot do, a player cannot do either.
import { DIRECTIONS, createState, deserialize, serialize } from '../../src/engine/state.js';
import { step } from '../../src/engine/simulation.js';
import {
  buildCollisionGrid, cameraFor, currentRoom, findEntity, getFootprint, getHitRect, getVisibleEntities, inRect, isDoorOpen,
  rectCenter, targetAt,
} from '../../src/engine/world.js';
import { findPath, findPathToEntity } from '../../src/engine/pathfinding.js';
import {
  UI_LAYOUT, VIEW_H, VIEW_W, choiceGrid, choiceRects, hitTestUI, inventorySlotRect, titleButtons,
} from '../../src/engine/ui-layout.js';
import { needsGoal, nextStageMove } from '../../tools/stage-solvers.mjs';
import { CORE_RINGS } from '../../src/engine/live-core.js';
import { STEP_BACK } from '../../src/engine/stage-frame.js';

const LIMIT = 3000; // ticks any single action may take
const middle = (r) => ({ x: Math.floor(r.x + r.w / 2), y: Math.floor(r.y + r.h / 2) });

/**
 * `input` is 'keyboard' or 'pointer'. Each driver uses only that kind of intent.
 * It stands in for the browser glue too: it keeps the save and answers `load` events.
 */
export function createDriver(world, { input = 'keyboard', ...stateOptions } = {}) {
  const keyboard = input === 'keyboard';
  if (!keyboard && input !== 'pointer') throw new Error(`Unknown input: ${input}`);

  const driver = {
    world,
    state: createState(world, stateOptions),
    events: [], // everything that has happened
    log: [], // every intent sent, for replays
    save: null,

    /** Run one tick. */
    tick(intents = {}) {
      driver.log.push(structuredClone(intents));
      const events = step(driver.state, world, intents);
      driver.events.push(...events);
      for (const { type } of events) {
        if (type === 'save') driver.save = serialize(driver.state);
        if (type === 'load') driver.state = deserialize(driver.save, world) ?? driver.state;
      }
      return events;
    },

    idle(ticks = 1) {
      for (let i = 0; i < ticks; i++) driver.tick();
    },

    /** Tick until `done()`; `act()` supplies each tick's intents. */
    until(done, act = () => ({}), what = 'condition') {
      for (let i = 0; !done(); i++) {
        if (i >= LIMIT) throw new Error(`Gave up waiting for ${what} at ${describe()}`);
        driver.tick(act());
      }
    },

    /** Press a button for one tick, then release it. */
    press(button) {
      requireKeyboard(button);
      driver.tick({ [button]: true });
      driver.tick();
    },

    /** Tap a direction for one tick, then release it. */
    tap(x, y) {
      requireKeyboard('direction');
      driver.tick({ move: { x, y } });
      driver.tick();
    },

    /** Click a screen point. */
    click(x, y) {
      if (keyboard) throw new Error('This driver has no pointer');
      driver.tick({ click: { x, y } });
    },

    clickRect: (rect) => {
      const { x, y } = middle(rect);
      driver.click(x, y);
    },

    // --- Title ---

    chooseTitle(id) {
      const index = titleButtons(driver.state).findIndex((b) => b.id === id);
      if (driver.state.mode !== 'title' || index < 0) throw new Error(`No title option ${id} at ${describe()}`);
      if (!keyboard) {
        driver.clickRect(titleButtons(driver.state)[index].rect);
        return;
      }
      while (driver.state.ui.titleCursor !== index) driver.tap(1, 0);
      driver.press('interact');
    },
    start: () => driver.chooseTitle('start'),
    resume: () => driver.chooseTitle('continue'),

    // --- Moving ---

    /** Walk to a foot position in room pixels, or as near as it allows. */
    walkTo(goal) {
      requireMode('play');
      const { state } = driver;
      const grid = gridNow();
      const points = findPath(grid, here(), goal, { smooth: false });
      if (keyboard) {
        followByKeys(points);
        return;
      }
      const [ex, ey] = points.at(-1) ?? here();
      const isThere = () => Math.abs(state.cheryl.x - ex) <= 8 && Math.abs(state.cheryl.y - ey) <= 8;
      for (let hops = 0; !isThere() && state.mode === 'play'; hops++) {
        if (hops > 12) throw new Error(`Cannot click a way to ${goal} at ${describe()}`);
        clickToward(findPath(gridNow(), here(), goal, { smooth: false }));
        driver.until(() => state.path === null || state.mode !== 'play', undefined, 'walk');
      }
    },

    /** Walk to an entity or door by id and interact with it. Leaves any script running. */
    interact(id) {
      requireMode('play');
      if (keyboard) interactByKeys(id);
      else interactByPointer(id);
    },

    /** Select an item, then interact with a target while holding it. */
    use(item, id) {
      driver.equip(item);
      driver.interact(id);
    },

    // --- Inventory ---

    equip(item) {
      if (driver.state.equippedItem === item) return;
      openInventory();
      selectItem(item);
      if (driver.state.mode === 'inventory') pickItem(item);
      if (driver.state.equippedItem !== item) throw new Error(`Could not select ${item} at ${describe()}`);
    },

    combine(a, b) {
      openInventory();
      selectItem(a);
      if (keyboard) {
        while (driver.state.ui.invFocus === 'items') driver.tap(0, 1);
        while (driver.state.ui.invFocus !== 'combine') driver.tap(1, 0);
        driver.press('interact');
      } else {
        driver.clickRect(UI_LAYOUT.inventory.buttons.combine);
      }
      if (driver.state.ui.combineWith !== a) throw new Error(`Could not start combining ${a}`);
      pickItem(b);
    },

    // --- Scripts ---

    /** Confirm once: finish typing a line or move past it. */
    confirm() {
      if (keyboard) driver.press('interact');
      else driver.clickRect(UI_LAYOUT.dialog.box);
    },

    // --- Close-ups ---

    /** Make the next press towards solving the open stage, or towards `goal` in one that has several ends. */
    playStage(goal) {
      const next = nextStageMove(requireStage(), goal);
      if (!next) driver.tick();
      else if (!keyboard) driver.clickRect(next.rect);
      else if (next.move) driver.tap(next.move.x, next.move.y);
      else driver.press('interact');
    },

    /** At the azimuth collimator, turn the mirror to a detent one click at a time. */
    sweep(detent) {
      driver.read();
      const { data } = requireStage('beacons_eye');
      while (data.detent !== detent) driver.playStage(detent);
    },

    /** Turn the mirror to a detent and lock it. */
    sight(detent) {
      driver.sweep(detent);
      const stage = requireStage('beacons_eye');
      while (driver.state.script?.stage === stage) driver.playStage(detent);
    },

    /** At the Vernier Console, turn one ring to a stop by its name and let the needle come to rest. */
    setRing(ring, stop) {
      const { data } = requireStage('live_core');
      const wanted = CORE_RINGS[ring].stops.indexOf(stop);
      if (wanted < 0) throw new Error(`Ring ${ring} has no stop ${stop}`);
      const goal = data.at.with(ring, wanted);
      while (data.at[ring] !== wanted) driver.playStage(goal);
      driver.idle(36);
    },

    /** At the cold-box, set something in the saucer from the tray and wait for the arm to come to rest. */
    weigh(slug) {
      driver.read(({ id }) => id === 'cold_box');
      const { data } = requireStage('cold_box');
      while (data.on !== slug) driver.playStage(slug);
      driver.until(() => !driver.state.script?.stage, undefined, 'the arm to settle');
    },

    /** Leave the open stage without solving it. */
    stepBack() {
      if (!driver.state.script?.stage) driver.read(() => true); // to where a miss leads back to
      requireStage();
      if (keyboard) driver.press('cancel');
      else driver.clickRect(STEP_BACK);
    },

    /**
     * Read on, solving any close-up, until the script ends, a choice opens, or a close-up opens that
     * could end in several ways or that `stop` picks out. Returns the lines read.
     */
    read(stop = () => false) {
      const lines = [];
      let last = null;
      const isDecision = ({ choice, stage }) => choice !== null || Boolean(stage && (needsGoal(stage) || stop(stage)));
      for (let i = 0; driver.state.mode === 'script' && !isDecision(driver.state.script); i++) {
        if (i >= LIMIT) throw new Error(`Script does not end at ${describe()}`);
        const { dialog, wait, stage } = driver.state.script;
        const page = dialog && `${driver.state.script.stack.map((f) => f.at)} ${dialog.page}`;
        if (dialog && page !== last) lines.push(dialog.lines.join(' '));
        last = page;
        if (stage) driver.playStage();
        else if (wait.type === 'say' && wait.left === null) driver.confirm();
        else driver.tick();
      }
      return lines;
    },

    /** Pick an option of the open choice by its text or position. */
    choose(option) {
      driver.read();
      const { choice } = driver.state.script ?? {};
      const index = typeof option === 'number' ? option : choice?.options.findIndex((o) => o.text === option);
      if (!choice?.options[index]) throw new Error(`No option ${option} at ${describe()}`);
      if (!keyboard) {
        driver.clickRect(choiceRects(driver.state)[index]);
        return;
      }
      const { columns } = choiceGrid(driver.state);
      while (driver.state.script.choice.cursor !== index) {
        const gap = index - choice.cursor;
        if (columns === 1 || Math.abs(gap) >= columns) driver.tap(0, Math.sign(gap));
        else driver.tap(Math.sign(gap), 0);
      }
      driver.press('interact');
    },
  };

  const here = () => [driver.state.cheryl.x, driver.state.cheryl.y];
  const gridNow = () => buildCollisionGrid(currentRoom(driver.state, world), driver.state, world);
  const describe = () => {
    const { mode, currentRoom: room, cheryl, script } = driver.state;
    return `${mode} in ${room} at ${cheryl.x},${cheryl.y} ${script ? JSON.stringify(script.stack) : ''}`;
  };

  function requireKeyboard(what) {
    if (!keyboard) throw new Error(`This driver has no keyboard: ${what}`);
  }

  function requireStage(id = null) {
    const { stage } = driver.state.script ?? {};
    if (!stage || (id && stage.id !== id)) throw new Error(`Expected ${id ?? 'a'} stage at ${describe()}`);
    return stage;
  }

  function requireMode(mode) {
    if (driver.state.mode !== mode) throw new Error(`Expected ${mode} mode at ${describe()}`);
  }

  /** Hold directions along a list of cells, stopping early if something takes over. */
  function followByKeys(points) {
    const room = driver.state.currentRoom;
    for (const [x, y] of points) {
      const toward = (goal, at) => (Math.abs(goal - at) <= 1 ? 0 : Math.sign(goal - at));
      const heading = () => ({ x: toward(x, driver.state.cheryl.x), y: toward(y, driver.state.cheryl.y) });
      const isDone = () => {
        const move = heading();
        return driver.state.mode !== 'play' || driver.state.currentRoom !== room || (move.x === 0 && move.y === 0);
      };
      driver.until(isDone, () => ({ move: heading() }), `walk to ${x},${y}`);
    }
    if (driver.state.mode === 'play') driver.tick();
  }

  function locate(id) {
    const door = (currentRoom(driver.state, world).doors ?? []).find((d) => d.id === id);
    if (door) {
      const reach = isDoorOpen(door, driver.state, world) ? rectCenter(door.rect) : door.reach;
      return { door, place: { reach, footprint: door.rect } };
    }
    const entity = findEntity(driver.state, world, id);
    if (!entity) throw new Error(`No ${id} here at ${describe()}`);
    return { entity, place: { ...entity, footprint: getFootprint(entity, world) } };
  }

  function interactByKeys(id) {
    const { door, place } = locate(id);
    const isDoorway = door && isDoorOpen(door, driver.state, world);
    const { points, facing, reached } = findPathToEntity(gridNow(), here(), place, { smooth: false });
    if (!reached) throw new Error(`Cannot reach ${id} at ${describe()}`);
    followByKeys(points);
    if (isDoorway || driver.state.mode !== 'play') return; // walking in was enough, or a trigger fired
    const turn = DIRECTIONS[facing].map(Math.sign);
    if (driver.state.cheryl.facing !== facing) driver.tap(...turn);
    if (driver.state.mode !== 'play') return; // walked into a shut door
    if (driver.state.ui.focusTarget !== id) {
      throw new Error(`Facing ${driver.state.ui.focusTarget}, not ${id}, at ${describe()}`);
    }
    driver.press('interact');
  }

  /** A visible screen point where a click would land on `id`, or null. */
  function findClickPoint(id) {
    const { door, entity } = locate(id);
    const [x, y, w, h] = door ? door.hitRect ?? door.rect : getHitRect(entity, world);
    const camera = cameraFor(driver.state, world);
    // Try the middle first, then the rest of the rectangle.
    const spots = [[x + w / 2, y + h / 2]];
    for (let sy = y; sy < y + h; sy += 2) for (let sx = x; sx < x + w; sx += 2) spots.push([sx, sy]);
    for (const [wx, wy] of spots) {
      const at = { x: Math.floor(wx - camera.x), y: Math.floor(wy - camera.y) };
      const isOnScreen = at.x >= 0 && at.y >= 0 && at.x < VIEW_W && at.y < VIEW_H;
      if (isOnScreen && !hitTestUI(at.x, at.y, driver.state, world) &&
        targetAt(driver.state, world, at.x + camera.x, at.y + camera.y)?.id === id) return at;
    }
    return null;
  }

  function interactByPointer(id) {
    const { state } = driver;
    let at = findClickPoint(id);
    for (let hops = 0; !at; hops++) {
      if (hops > 12) throw new Error(`Cannot see ${id} at ${describe()}`);
      clickToward(findPathToEntity(gridNow(), here(), locate(id).place, { smooth: false }).points);
      driver.until(() => state.path === null, undefined, 'walk');
      if (state.mode !== 'play') return;
      at = findClickPoint(id);
    }
    driver.click(at.x, at.y);
    driver.until(() => state.path === null, undefined, `reaching ${id}`);
  }

  /** Click the farthest point along a path that is on screen and is plain ground. */
  function clickToward(points) {
    const camera = cameraFor(driver.state, world);
    for (const [px, py] of [...points].reverse()) {
      const at = { x: Math.floor(px - camera.x), y: Math.floor(py - camera.y) };
      if (at.x < 0 || at.y < 0 || at.x >= VIEW_W || at.y >= VIEW_H) continue;
      if (hitTestUI(at.x, at.y, driver.state, world)) continue;
      if (targetAt(driver.state, world, at.x + camera.x, at.y + camera.y)) continue;
      // A click on a passer-by goes nowhere, so click beside them, as anyone would.
      const isCovered = getVisibleEntities(currentRoom(driver.state, world), driver.state, world)
        .some((e) => e.ambient && inRect(getHitRect(e, world), at.x + camera.x, at.y + camera.y));
      if (isCovered) continue;
      driver.click(at.x, at.y);
      return;
    }
    throw new Error(`No ground to click at ${describe()}`);
  }

  function openInventory() {
    requireMode('play');
    if (keyboard) driver.press('inventory');
    else driver.clickRect(UI_LAYOUT.hud.bag);
    requireMode('inventory');
  }

  const slotOf = (item) => {
    const index = driver.state.inventory.indexOf(item);
    if (index < 0) throw new Error(`Not carrying ${item}`);
    return index;
  };

  /** Put the cursor on an item. */
  function selectItem(item) {
    const index = slotOf(item);
    if (keyboard) {
      const { columns } = UI_LAYOUT.inventory;
      while (driver.state.ui.invFocus !== 'items') driver.tap(0, -1);
      while (driver.state.ui.invCursor !== index) {
        const gap = index - driver.state.ui.invCursor;
        if (Math.abs(gap) >= columns) driver.tap(0, Math.sign(gap));
        else driver.tap(Math.sign(gap), 0);
      }
    } else if (driver.state.ui.invCursor !== index) {
      driver.clickRect(inventorySlotRect(index));
    }
  }

  /** Confirm an item: select it for use, or complete a combination with it. */
  function pickItem(item) {
    if (keyboard) {
      selectItem(item);
      driver.press('interact');
    } else {
      driver.clickRect(inventorySlotRect(slotOf(item)));
    }
  }

  return driver;
}
