import { neighbors, same } from './points.js';
import { occupant } from './roster.js';
import { canEnter, cellKey } from './protect.js';
function key(point) {
  return `${point.x},${point.y}`;
}
function sorted(points) {
  return points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
}
function pointLess(a, b) {
  return a.x < b.x || (a.x === b.x && a.y < b.y);
}
export function shortestPath(state, p, target, blocked = new Set()) {
  if (!canEnter(state, p, target)) return null;
  if (same(p, target)) return [];
  const goalKey = key(target);
  const goalOccupied = Boolean(occupant(state, target));
  const queue = [p];
  const seen = new Map([[key(p), null]]);
  while (queue.length) {
    const current = queue.shift();
    if (same(current, target)) {
      const path = [];
      let node = target;
      while (!same(node, p)) {
        path.push(node);
        node = seen.get(key(node));
      }
      const ordered = path.reverse();
      if (goalOccupied) ordered.pop();
      return ordered;
    }
    for (const step of sorted(neighbors(current))) {
      const mark = key(step);
      if (seen.has(mark) || blocked.has(mark) || !canEnter(state, p, step)) continue;
      if (occupant(state, step) && mark !== goalKey) continue;
      seen.set(mark, current);
      queue.push(step);
    }
  }
  return null;
}
export function planStep(state, p, goal, blocked = new Set()) {
  const path = shortestPath(state, p, goal, blocked);
  if (!path || path.length === 0) return null;
  return { first: path[0], target: path[path.length - 1], length: path.length, path };
}
export function nearestReachable(state, p, goals, blocked = new Set()) {
  let best = null;
  for (const goal of sorted(goals)) {
    const plan = planStep(state, p, goal, blocked);
    if (plan && (!best || plan.length < best.length || (plan.length === best.length && pointLess(plan.target, best.target)))) best = plan;
  }
  return best;
}
export { cellKey };
