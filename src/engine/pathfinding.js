// A* over the 8x8 collision grid. Everything is integer or exact arithmetic with
// ties broken by insertion order, so the same request always gives the same path.
import { CARDINALS, DIRECTIONS, FACINGS } from './state.js';
import { BODY, CELL, isBodyFree, isSolidCell } from './world.js';

// Octile step costs, scaled to integers.
const STRAIGHT = 5;
const DIAGONAL = 7;
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

/** Binary heap ordered by priority, then by insertion. */
class Queue {
  #items = [];
  #count = 0;

  get size() { return this.#items.length; }

  push(value, priority) {
    const items = this.#items;
    const item = { value, priority, order: this.#count++ };
    let i = items.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(item, items[parent])) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = item;
  }

  pop() {
    const items = this.#items;
    const top = items[0];
    const last = items.pop();
    if (items.length === 0) return top.value;
    let i = 0;
    for (;;) {
      let child = i * 2 + 1;
      if (child >= items.length) break;
      if (child + 1 < items.length && before(items[child + 1], items[child])) child++;
      if (!before(items[child], last)) break;
      items[i] = items[child];
      i = child;
    }
    items[i] = last;
    return top.value;
  }
}

const before = (a, b) => a.priority < b.priority || (a.priority === b.priority && a.order < b.order);

const cellOf = (v) => Math.floor(v / CELL);
const centerOf = (c) => c * CELL + CELL / 2;

/**
 * Search from a pixel position to any of `goals` (a Map of cell index to end point).
 * Without a reachable goal, ends at the reachable cell closest to `near`.
 */
function search(grid, from, goals, near) {
  const sx = cellOf(from[0]);
  const sy = cellOf(from[1]);
  if (sx < 0 || sy < 0 || sx >= grid.cols || sy >= grid.rows) return null;
  const start = sy * grid.cols + sx;
  // Flat arrays, because districts can be 200x160 cells.
  const size = grid.cols * grid.rows;
  const cost = new Int32Array(size).fill(0x7fffffff);
  const parent = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const open = new Queue();
  cost[start] = 0;
  // One goal can guide the search. With several, plain cost order finds the nearest.
  const [goal] = goals.size === 1 ? goals.keys() : [null];
  const estimate = (cx, cy) => {
    if (goal === null) return 0;
    const dx = Math.abs(cx - (goal % grid.cols));
    const dy = Math.abs(cy - Math.floor(goal / grid.cols));
    return STRAIGHT * Math.max(dx, dy) + (DIAGONAL - STRAIGHT) * Math.min(dx, dy);
  };
  open.push(start, estimate(sx, sy));

  let end = null;
  let nearest = start;
  let nearestDistance = Infinity;
  // Each cell is expanded at most once, which bounds the search by the size of the grid.
  for (let expanded = 0; open.size > 0 && expanded < size;) {
    const cell = open.pop();
    if (closed[cell]) continue;
    closed[cell] = 1;
    expanded++;
    if (goals.has(cell)) {
      end = cell;
      break;
    }
    const cx = cell % grid.cols;
    const cy = Math.floor(cell / grid.cols);
    const distance = (centerOf(cx) - near[0]) ** 2 + (centerOf(cy) - near[1]) ** 2;
    if (distance < nearestDistance || (distance === nearestDistance && cost[cell] < cost[nearest])) {
      nearest = cell;
      nearestDistance = distance;
    }
    for (const [dx, dy] of STEPS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isSolidCell(grid, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (isSolidCell(grid, nx, cy) || isSolidCell(grid, cx, ny))) continue;
      const next = ny * grid.cols + nx;
      const nextCost = cost[cell] + (dx !== 0 && dy !== 0 ? DIAGONAL : STRAIGHT);
      if (closed[next] || nextCost >= cost[next]) continue;
      cost[next] = nextCost;
      parent[next] = cell;
      open.push(next, nextCost + estimate(nx, ny));
    }
  }

  const reached = end !== null;
  const last = reached ? end : nearest;
  const cells = [];
  for (let c = last; c !== -1; c = parent[c]) cells.push(c);
  cells.reverse();
  const points = cells.map((c) => [centerOf(c % grid.cols), centerOf(Math.floor(c / grid.cols))]);
  if (reached) {
    const goalPoint = goals.get(end);
    if (goalPoint) points.push(goalPoint);
  } else if (last === start) {
    return { points: [], reached }; // already as close as possible
  }
  return { points, reached };
}

/** Whether a body can slide straight from a to b without touching a solid cell. */
export function hasClearLine(grid, a, b) {
  // Walks are rounded to sixteenths of a pixel, so keep them a little off corners.
  const reach = BODY + 0.5;
  const dy = b[1] - a[1];
  const xAt = (y) => a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / dy));
  const y0 = cellOf(Math.min(a[1], b[1]) - reach);
  const y1 = cellOf(Math.max(a[1], b[1]) + reach);
  // Rounding cannot carry a walk over a cell edge that both of its ends are clear of.
  const isBeside = (p, q, c) =>
    Math.max(p, q) <= c * CELL - BODY || Math.min(p, q) >= (c + 1) * CELL + BODY;
  for (let cy = y0; cy <= y1; cy++) {
    // Only the part of the line near this row matters; scanning the whole box is slow on big maps.
    const xa = dy === 0 ? a[0] : xAt(cy * CELL - reach);
    const xb = dy === 0 ? b[0] : xAt((cy + 1) * CELL + reach);
    const x1 = cellOf(Math.max(xa, xb) + reach);
    for (let cx = cellOf(Math.min(xa, xb) - reach); cx <= x1; cx++) {
      if (!isSolidCell(grid, cx, cy)) continue;
      if (isBeside(a[0], b[0], cx) || isBeside(a[1], b[1], cy)) continue;
      // The body touches the cell when its centre enters the cell grown by the body.
      const box = [cx * CELL - reach, cy * CELL - reach, CELL + 2 * reach];
      if (crossesOpenBox(a, b, box)) return false;
    }
  }
  return true;
}

function crossesOpenBox(a, b, [bx, by, size]) {
  let enter = 0;
  let exit = 1;
  for (const [p, q, lo] of [[a[0], b[0], bx], [a[1], b[1], by]]) {
    const hi = lo + size;
    const d = q - p;
    if (d === 0) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    const t0 = ((d > 0 ? lo : hi) - p) / d;
    const t1 = ((d > 0 ? hi : lo) - p) / d;
    enter = Math.max(enter, t0);
    exit = Math.min(exit, t1);
    if (enter >= exit) return false;
  }
  return true;
}

/** Drop every waypoint that can be skipped in a clear straight line. */
function smooth(grid, from, points) {
  const out = [];
  let anchor = from;
  points.forEach((point, i) => {
    const next = points[i + 1];
    if (next && hasClearLine(grid, anchor, next)) return;
    if (point[0] === anchor[0] && point[1] === anchor[1]) return;
    out.push(point);
    anchor = point;
  });
  return out;
}

const finish = (grid, from, found, options) =>
  (options?.smooth === false ? found.points : smooth(grid, from, found.points));

/** The exact point when a body fits there, otherwise undefined for the cell centre. */
const exactPoint = (grid, x, y) => (isBodyFree(grid, x, y) ? [x, y] : undefined);

/**
 * Waypoints from one foot position to another, excluding the start. Ends as near as
 * possible when the target cannot be reached; [] means already there. Null only when
 * the start is outside the grid. `{ smooth: false }` keeps every cell on the way.
 */
export function findPath(grid, from, to, options) {
  const goals = new Map();
  const cx = cellOf(to[0]);
  const cy = cellOf(to[1]);
  if (!isSolidCell(grid, cx, cy)) goals.set(cy * grid.cols + cx, exactPoint(grid, to[0], to[1]));
  const found = search(grid, from, goals, to);
  return found && finish(grid, from, found, options);
}

/**
 * Cell centres within `radius` pixels of a point, nearest to it first, that can be walked to from
 * `from` in at most `limit` pixels. One bounded flood answers for all of them, so asking is cheap
 * even when most of the cells round the point are on the far side of a wall.
 */
export function reachableNear(grid, from, [x, y], radius, limit) {
  const start = cellOf(from[1]) * grid.cols + cellOf(from[0]);
  const cost = new Map([[start, 0]]);
  const closed = new Set();
  const open = new Queue();
  open.push(start, 0);
  const found = [];
  while (open.size > 0) {
    const cell = open.pop();
    if (closed.has(cell)) continue;
    closed.add(cell);
    const cx = cell % grid.cols;
    const cy = Math.floor(cell / grid.cols);
    const at = [centerOf(cx), centerOf(cy)];
    const distance = Math.sqrt((at[0] - x) ** 2 + (at[1] - y) ** 2);
    if (distance <= radius) found.push({ at, distance, cost: cost.get(cell) });
    for (const [dx, dy] of STEPS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isSolidCell(grid, nx, ny)) continue;
      const isDiagonal = dx !== 0 && dy !== 0;
      if (isDiagonal && (isSolidCell(grid, nx, cy) || isSolidCell(grid, cx, ny))) continue;
      const next = ny * grid.cols + nx;
      const nextCost = cost.get(cell) + (isDiagonal ? DIAGONAL : STRAIGHT);
      if (nextCost * CELL > limit * STRAIGHT || nextCost >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, nextCost);
      open.push(next, nextCost);
    }
  }
  return found.sort((a, b) => a.distance - b.distance || a.cost - b.cost).map(({ at }) => at);
}

/** How far a step of (dx, dy) goes in the direction of `facing`. */
const along = (facing, dx, dy) => DIRECTIONS[facing][0] * dx + DIRECTIONS[facing][1] * dy;

const nearestFacing = (facings, dx, dy) =>
  facings.reduce((best, facing) => (along(facing, dx, dy) > along(best, dx, dy) ? facing : best));

/** The one of the eight directions from one point that best faces another. */
export const facingToward = (from, to) => nearestFacing(FACINGS, to[0] - from[0], to[1] - from[1]);

// Cosines a little past the halfway angle between neighbouring facings. A walk keeps its
// facing inside these, or the sprite would flicker between two.
const KEEP_FACING = { 4: 0.62, 8: 0.87 };

/**
 * One tick of walking toward `target`: `{ x, y, facing, arrived }`. Positions are kept to
 * sixteenths of a pixel, which are exact in binary and never round across a cell edge.
 * Pass CARDINALS as `facings` for an actor drawn in only four directions.
 */
export function walkToward({ x, y, facing }, target, speed, facings = FACINGS) {
  const dx = target[0] - x;
  const dy = target[1] - y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  let turn = facing;
  if (distance > 0 && !(facings.includes(facing) && along(facing, dx, dy) > distance * KEEP_FACING[facings.length])) {
    turn = nearestFacing(facings, dx, dy);
  }
  if (distance <= speed) return { x: target[0], y: target[1], facing: turn, arrived: true };
  const snap = (v) => Math.round(v * 16) / 16;
  return { x: snap(x + (dx / distance) * speed), y: snap(y + (dy / distance) * speed), facing: turn, arrived: false };
}

/** An entity's `reach` as a list, whether authored as one point or several. */
export function reachPoints(entity) {
  const { reach } = entity;
  if (!reach || reach.length === 0) return [];
  return Array.isArray(reach[0]) ? reach : [reach];
}

const footprintOf = (e) => e.footprint ?? e.rect ??
  [e.x - (e.w ?? 16) / 2, e.y - (e.h ?? 16) / 2, e.w ?? 16, e.h ?? 16];

/**
 * A path into interaction range of an entity or door: `{ points, facing, reached }`.
 * It ends on the nearest `reach` point, or on a cell beside the footprint if there are none.
 * `reached` is false when it can only get close. Null when the start is outside the grid.
 */
export function findPathToEntity(grid, from, entity, options) {
  const [x, y, w, h] = footprintOf(entity);
  const center = [x + w / 2, y + h / 2];
  const goals = new Map();
  const authored = reachPoints(entity);
  for (const [rx, ry] of authored) {
    const cx = cellOf(rx);
    const cy = cellOf(ry);
    const cell = cy * grid.cols + cx;
    if (!isSolidCell(grid, cx, cy) && !goals.has(cell)) goals.set(cell, exactPoint(grid, rx, ry));
  }
  if (authored.length === 0) {
    const x0 = cellOf(x);
    const x1 = Math.ceil((x + w) / CELL) - 1;
    const y0 = cellOf(y);
    const y1 = Math.ceil((y + h) / CELL) - 1;
    const addCell = (cx, cy) => {
      if (!isSolidCell(grid, cx, cy)) goals.set(cy * grid.cols + cx, undefined);
    };
    for (let cx = x0; cx <= x1; cx++) {
      addCell(cx, y1 + 1);
      addCell(cx, y0 - 1);
    }
    for (let cy = y0; cy <= y1; cy++) {
      addCell(x0 - 1, cy);
      addCell(x1 + 1, cy);
    }
  }
  const found = search(grid, from, goals, center);
  if (!found) return null;
  const points = finish(grid, from, found, options);
  const end = points.at(-1) ?? from;
  // Beside a wide object, face it squarely rather than toward its middle.
  const target = [clampTo(end[0], x, w), clampTo(end[1], y, h)];
  return { points, facing: facingToward(end, target), reached: found.reached };
}

const clampTo = (v, start, size) => Math.min(Math.max(v, start), start + size);
