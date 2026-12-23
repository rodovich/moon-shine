// PZL-201, 202 and 203 in all six orders, each from the same real end of Act 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../src/data/index.js';
import { deserialize, serialize } from '../src/engine/state.js';
import { createWorld } from '../src/engine/world.js';
import { createDriver } from './helpers/driver.js';
import { CITY, N, U04, finishAct1, interlocks, pullLever, travel, walkThrough } from './helpers/story.js';

const world = createWorld(CONTENT);
const names = Object.keys(interlocks);
const orders = names.flatMap((a) => names.filter((b) => b !== a)
  .map((b) => [a, b, names.find((c) => c !== a && c !== b)]));

const act1 = createDriver(world, { room: CITY, startMode: 'play' });
// Act 0 is covered elsewhere; this is the one tool it leaves her with.
act1.state.inventory.push('terrace.pruning_shears');
act1.idle();
act1.read();
finishAct1(act1);
const SAVE = serialize(act1.state);

for (const [i, order] of orders.entries()) {
  test(`the interlocks can be set in order ${order.join(' -> ')}`, () => {
    const d = createDriver(world, { input: i % 2 ? 'pointer' : 'keyboard' });
    d.state = deserialize(SAVE, world);
    for (const [at, name] of order.entries()) {
      interlocks[name](d);
      if (at < 2) {
        // Not before all three.
        travel(d, U04);
        assert.match(walkThrough(d, U04 + '.emergency_lever'), /refuses to budge/);
        assert.equal(d.state.cityPhase, 'normal');
      }
      const save = serialize(d.state);
      d.state = deserialize(save, world);
      assert.equal(serialize(d.state), save);
    }
    pullLever(d);
    travel(d, CITY);
    assert.equal(d.state.flags[N + 'changed_reveal_seen'], true);
    assert.equal(d.state.mode, 'play');
    // Every Act 2 lead has been ticked off; only those for Act 3 stay open.
    // (Act 0's own note is still open only because Act 0 was skipped.)
    const open = d.state.notebook.filter(({ id, done }) => !done && !CONTENT.start.notebook.includes(id))
      .map(({ id }) => id).sort();
    assert.deepEqual(open, [N + 'note.belfry', N + 'note.blueprint', N + 'note.chord', N + 'note.plinth',
      N + 'note.seabed', 'selenostat.note.bottle', 'selenostat.note.dry_dock'].sort());
  });
}
