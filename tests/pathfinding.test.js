import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath, findPathToEntity, hasClearLine, walkToward } from '../src/engine/pathfinding.js';
import { isBodyFree } from '../src/engine/world.js';

/** Build a grid from text, one character per 8x8 cell. */
function gridOf(...rows) {
  return {
    cols: rows[0].length,
    rows: rows.length,
    cell: 8,
    solid: Uint8Array.from(rows.join(''), (ch) => Number(ch === '#')),
  };
}
const cell = (cx, cy) => [cx * 8 + 4, cy * 8 + 4];

/** Walk the path a tick at a time and fail if the body ever touches something solid. */
function assertWalkable(grid, from, points) {
  let at = { x: from[0], y: from[1], facing: 'down' };
  for (const point of points) {
    for (let i = 0; !(at.x === point[0] && at.y === point[1]); i++) {
      assert.ok(i < 2000, 'arrives');
      at = walkToward(at, point, 1.5);
      assert.ok(isBodyFree(grid, at.x, at.y), `free at ${at.x},${at.y}`);
    }
  }
}

test('an open path is one straight segment to the exact point', () => {
  const grid = gridOf(...Array(10).fill('..........'));
  assert.deepEqual(findPath(grid, [12, 12], [61, 45]), [[61, 45]]);
});

test('a path to the current position is empty of movement', () => {
  const grid = gridOf('...', '...', '...');
  assert.deepEqual(findPath(grid, [12, 12], [12, 12]), []);
});

test('diagonal steps never cut a corner', () => {
  const grid = gridOf('.#', '..');
  assert.deepEqual(findPath(grid, cell(0, 0), cell(1, 1), { smooth: false }), [cell(0, 0), cell(0, 1), cell(1, 1), cell(1, 1)]);
  const sealed = gridOf('.#', '#.');
  assert.deepEqual(findPath(sealed, cell(0, 0), cell(1, 1)), [], 'a diagonal gap is shut');
});

test('smoothing keeps only the turns, and the body clears every wall', () => {
  const grid = gridOf(
    '............',
    '............',
    '..#######...',
    '........#...',
    '........#...',
    '..#######...',
    '............',
  );
  const from = cell(5, 3);
  const to = cell(11, 3);
  const every = findPath(grid, from, to, { smooth: false });
  const smooth = findPath(grid, from, to);
  assert.ok(smooth.length < every.length / 3, `${smooth.length} of ${every.length}`);
  assert.deepEqual(smooth.at(-1), to);
  assertWalkable(grid, from, smooth);
});

test('a blocked target walks to the nearest reachable cell', () => {
  const grid = gridOf('.....#..', '.....#..', '.....#..');
  assert.deepEqual(findPath(grid, cell(0, 1), cell(5, 1)).at(-1), cell(4, 1), 'a wall');
  assert.deepEqual(findPath(grid, cell(0, 1), cell(7, 1)).at(-1), cell(4, 1), 'beyond the wall');
  assert.deepEqual(findPath(grid, cell(4, 1), cell(7, 1)), [], 'already as near as it gets');
  assert.deepEqual(findPath(grid, cell(0, 1), [500, 12]).at(-1), cell(4, 1), 'outside the room');
  assert.equal(findPath(grid, [-20, 4], cell(1, 1)), null);
});

test('a point too tight for the body ends at the cell centre', () => {
  const grid = gridOf('...#', '...#');
  assert.deepEqual(findPath(grid, cell(0, 0), [23, 4]).at(-1), cell(2, 0));
});

test('entity paths end exactly on the nearest reach point, facing it', () => {
  const grid = gridOf(...Array(12).fill('............'));
  const entity = { x: 56, y: 40, footprint: [48, 32, 16, 16], reach: [[56, 56], [32, 40]] };
  assert.deepEqual(findPathToEntity(grid, cell(0, 5), entity), { points: [[32, 40]], facing: 'right', reached: true });
  assert.deepEqual(findPathToEntity(grid, cell(7, 11), entity), { points: [[56, 56]], facing: 'up', reached: true });
});

test('without reach points, an entity path ends beside its footprint', () => {
  const grid = gridOf('........', '........', '...##...', '...##...', '........');
  const entity = { x: 32, y: 24 };
  const path = findPathToEntity(grid, cell(0, 2), entity);
  assert.deepEqual(path, { points: [cell(2, 2)], facing: 'right', reached: true });
});

test('an unreachable entity gets a path but is not reached', () => {
  const grid = gridOf('...#.', '...#.', '...#.');
  const path = findPathToEntity(grid, cell(0, 1), { x: 36, y: 12, w: 8, h: 8, reach: [[36, 12]] });
  assert.equal(path.reached, false);
  assert.deepEqual(path.points.at(-1), cell(2, 1));
});

test('clear lines account for the whole body', () => {
  const grid = gridOf('....', '.#..', '....');
  assert.ok(hasClearLine(grid, cell(0, 0), cell(3, 0)), 'sliding along a wall is clear');
  assert.ok(!hasClearLine(grid, cell(0, 0), cell(2, 2)));
  assert.ok(!hasClearLine(grid, [4, 5], [28, 5]), 'one pixel into the block');
});

test('paths across random mazes are repeatable and never touch a wall', () => {
  let seed = 7;
  const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
  for (let round = 0; round < 150; round++) {
    const rows = Array.from({ length: 16 }, () => Array.from({ length: 22 }, () => (next() < 0.25 ? '#' : '.')).join(''));
    rows[8] = `.${rows[8].slice(1)}`;
    const grid = gridOf(...rows);
    const from = cell(0, 8);
    const to = [next() * 176, next() * 128].map(Math.floor);
    const points = findPath(grid, from, to);
    assert.deepEqual(findPath(grid, from, to), points);
    assertWalkable(grid, from, points);
  }
});
