// The entire game, from the title to the credits and round to a clean new game, by one kind of
// input each, with the save taken up again by Continue at every act boundary.
// Other orders and the saved night in detail are in playthrough-full-orders.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { createState, serialize } from '../src/engine/state.js';
import { UI_LAYOUT } from '../src/engine/ui-layout.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import {
  C, CITY, N, T, U04, enterCity, finishAct1, finishTerrace, interlocks, masterLocks, phaseLock, pullLever, walkThrough,
} from './helpers/story.js';

const world = createWorld(CONTENT);
const CLAIMED = 'terrace.epilogue_moonshine_claimed';
const openLeads = (d) => d.state.notebook.filter(({ done }) => !done).map(({ id }) => id);

/** Close the game and come back by the title's Continue. Nothing that matters may be lost. */
function comeBack(d, where) {
  const { flags, inventory, controls, notebook, cityPhase, currentRoom } = structuredClone(d.state);
  assert.ok(d.save, `${where}: there is an autosave`);
  d.state = createState(world, { hasSave: true });
  d.resume();
  const { state } = d;
  assert.deepEqual({
    flags: state.flags, inventory: state.inventory, controls: state.controls, notebook: state.notebook,
    cityPhase: state.cityPhase, currentRoom: state.currentRoom,
  }, { flags, inventory, controls, notebook, cityPhase, currentRoom }, where);
}

for (const [input, order] of [
  ['keyboard', ['hydraulic', 'acoustic', 'optical']], ['pointer', ['acoustic', 'optical', 'hydraulic']],
]) {
  test(`title to credits to a new game by ${input} alone, locks in order ${order.join(', ')}`, () => {
    const d = createDriver(world, { input });
    let mostCarried = 0;
    const tick = d.tick;
    d.tick = (intents) => {
      const events = tick(intents);
      mostCarried = Math.max(mostCarried, d.state.inventory.length);
      const dialog = d.state.script?.dialog;
      if (dialog && dialog.lines !== lastLines) said.push(dialog.lines.join(' '));
      lastLines = dialog?.lines;
      return events;
    };
    const said = [];
    let lastLines;

    assert.equal(d.state.mode, 'title');
    finishTerrace(d);
    comeBack(d, 'after Act 0');
    enterCity(d);
    comeBack(d, 'on arrival');
    finishAct1(d);
    comeBack(d, 'after Act 1');
    for (const name of ['telemetry', 'ballast', 'aux']) interlocks[name](d);
    comeBack(d, 'before the lever');
    pullLever(d);
    comeBack(d, 'after the Change');
    walkThrough(d, U04 + '.p3_deadbolt');
    assert.match(walkThrough(d, U04 + '.p3_door'), /not unplug the Mediterranean/);
    comeBack(d, 'after the Reveal');

    for (const lock of order) {
      assert.ok(!d.state.flags['selenostat.core_iris_open'], `the iris is shut before ${lock}`);
      masterLocks[lock](d);
      comeBack(d, `after the ${lock} lock`);
    }
    assert.ok(d.state.flags['selenostat.core_iris_open']);
    assert.match(phaseLock(d), /Hold together, Calavero\..*silent orbit.*The bay has come quietly back.*walk home to No\. 4 Terrace.*cold-box/);
    comeBack(d, 'on the saved night');
    assert.deepEqual(openLeads(d), [N + 'note.epilogue'], 'only the walk home is left');

    // The curtain call, then home.
    assert.match(walkThrough(d, N + 'bellini'), /Good evening, madam/);
    assert.match(walkThrough(d, N + 'tommaso'), /quiet aura/);
    walkThrough(d, C + 'terrace_door');
    comeBack(d, 'at home');
    const finale = walkThrough(d, T + 'garden_coldbox');
    assert.match(finale, /CLUNK\. HISS\. DING\..*1974 Bottle of Moonshine.*downstairs a tug.*To quiet competence.*MOONSHINE --/);
    assert.equal(d.state.screen.overlay, 'credits_roll');
    assert.deepEqual(openLeads(d), [], 'nothing is left to do');

    // The story's main beats come to a player who reads none of the optional plaques and logs.
    const story = said.join(' ');
    for (const optional of [/PERIGEE KING TIDE/, /KING TIDE GAUGE\. Perigee/, /19 October 1898/]) assert.doesNotMatch(story, optional);
    assert.match(story, /LOCKDOWN ACTIVE\. NEXT KING TIDE WILL BUCKLE THE HOLLOW SEA-ARCH.*Mediterranean\. When the next King Tide.*hammers on the outer sea-gates.*Hold together, Calavero/);
    assert.match(story, /Forty, forty, forty\..*stops being a home\. Tell nobody\. \.\.\.Right, Doctor\. Not a word\./);
    assert.match(story, /Twelve feet of harbor, gone! My plaza, on a pedestal!.*Clause Twelve-G.*remarkably interesting lamppost/);
    assert.match(story, /So this is where Margo got it\..*Definitely Margo\. To Margo, who kept my glass.*To quiet competence/);

    d.choose('(Return to Title)');
    d.idle();
    assert.deepEqual([d.state.mode, d.state.screen.overlay, d.state.camera], ['title', null, null]);
    // Continue leads back to the credits, and out of them.
    d.resume();
    d.read();
    assert.deepEqual([d.state.mode, d.state.screen.overlay], ['script', 'credits_roll']);
    d.choose('(Stay on the Terrace)');
    d.read();
    assert.deepEqual([d.state.mode, d.state.currentRoom, d.state.cityPhase], ['play', 'terrace.r00', 'saved']);
    assert.equal(d.state.flags[CLAIMED], true);
    comeBack(d, 'after the credits');

    walkThrough(d, T + 'garden_coldbox');
    d.choose('(Return to Title)');
    d.idle();
    d.start();
    d.read();
    const { mode, cityPhase, currentRoom, flags, inventory, controls, npcStates, equippedItem } = d.state;
    assert.deepEqual({ mode, cityPhase, currentRoom, flags, inventory, controls, equippedItem },
      { mode: 'play', cityPhase: 'normal', currentRoom: 'terrace.r00', flags: { 'terrace.arrival_seen': true }, inventory: [], controls: {}, equippedItem: null });
    assert.ok(Object.values(npcStates).every(({ anim }) => !anim), 'nobody is left in a pose from the last game');
    assert.deepEqual(d.state.notebook, createState(world).notebook);

    const { columns, rows } = UI_LAYOUT.inventory;
    assert.ok(mostCarried <= columns * rows, `${mostCarried} things fit in the satchel`);
    assert.ok(d.events.some(({ type, to }) => type === 'room' && to === CITY));
    assert.equal(serialize(d.state).includes('credits_roll'), false);
  });
}
