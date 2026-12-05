import { inside, distance } from './points.js';
import { occupant } from './roster.js';
import { able, spend } from './energy.js';
import { holds, pickup } from './ball.js';
import { pressure } from './voronoi.js';
import { canEnter } from './protect.js';
export function move(state, p, point) {
  const cost = holds(state, p) && pressure(state, p) > 0 ? 2 : 1;
  if (!inside(point) || distance(p, point) !== 1 || occupant(state, point)) throw Error('只能滑到相邻空格');
  if (!canEnter(state, p, point)) throw Error('保护格只有护门队员可以进入');
  if (!able(p, cost)) throw Error('体力不足，先换班');
  spend(p, cost);
  p.x = point.x;
  p.y = point.y;
  pickup(state, p);
  return { code: 'move', to: point, cost };
}
export function stepCost(state, p) {
  return holds(state, p) && pressure(state, p) > 0 ? 2 : 1;
}
