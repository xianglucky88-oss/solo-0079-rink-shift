import { MAX_ENERGY, WIDTH, HEIGHT } from './rules.js';
import { distance } from './points.js';
import { canEnter } from './protect.js';
const lanes = [[3, 3], [4, 1], [4, 5]];
export function formation(side) {
  return lanes.map(([x, y], index) => ({ id: `${side}-${index + 1}`, side, x: side === 'home' ? x : WIDTH - 1 - x, y, energy: MAX_ENERGY, guarded: false }));
}
function allCells() {
  const cells = [];
  for (let x = 1; x < WIDTH - 1; x++) for (let y = 0; y < HEIGHT; y++) cells.push({ x, y });
  return cells;
}
function pointLess(a, b) {
  return a.x < b.x || (a.x === b.x && a.y < b.y);
}
function tupleLess(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (pointLess(a[i], b[i])) return true;
    if (pointLess(b[i], a[i])) return false;
  }
  return false;
}
export function optimizePlacement(choices) {
  if (choices.some(list => list.length === 0)) throw Error('没有合法阵型，拒绝开赛');
  const minCost = choices.map(list => Math.min(...list.map(choice => choice.cost)));
  const memo = new Map();
  function lowerBound(index) {
    if (memo.has(index)) return memo.get(index);
    let total = 0;
    for (let i = index; i < choices.length; i++) total += minCost[i];
    memo.set(index, total);
    return total;
  }
  function feasibleStart() {
    const taken = new Set();
    const picked = [];
    function fill(index) {
      if (index === choices.length) return true;
      for (const choice of choices[index]) {
        const key = `${choice.point.x},${choice.point.y}`;
        if (taken.has(key)) continue;
        taken.add(key);
        picked[index] = choice;
        if (fill(index + 1)) return true;
        taken.delete(key);
      }
      return false;
    }
    return fill(0) ? picked : null;
  }
  const start = feasibleStart();
  if (!start) throw Error('没有合法阵型，拒绝开赛');
  let best = { cost: start.reduce((sum, c) => sum + c.cost, 0), points: start.map(c => c.point) };
  const occupied = new Set();
  const placed = [];
  function dfs(index, spent) {
    if (index === choices.length) {
      if (spent < best.cost || (spent === best.cost && tupleLess(placed, best.points))) {
        best = { cost: spent, points: placed.map(p => ({ ...p })) };
      }
      return;
    }
    if (spent + lowerBound(index) > best.cost) return;
    const list = choices[index].slice().sort((a, b) => a.cost - b.cost
      || (pointLess(a.point, b.point) ? -1 : pointLess(b.point, a.point) ? 1 : 0));
    for (const { point, cost } of list) {
      const key = `${point.x},${point.y}`;
      if (occupied.has(key)) continue;
      occupied.add(key);
      placed[index] = point;
      dfs(index + 1, spent + cost);
      occupied.delete(key);
    }
  }
  dfs(0, 0);
  return best.points.map(point => ({ ...point }));
}
function squadOrder(state) {
  return ['home-1', 'home-2', 'home-3', 'away-1', 'away-2', 'away-3']
    .map(id => state.players.find(p => p.id === id) ?? { id, side: id.split('-')[0] });
}
export function legalFormation(state) {
  if (!state.protection) return ['home', 'away'].flatMap(side => formation(side));
  const order = squadOrder(state);
  const choices = order.map(p => allCells().filter(point => canEnter(state, p, point))
    .map(point => ({ point, cost: distance(originalSpot(p), point) })));
  const points = optimizePlacement(choices);
  return order.map((p, index) => ({ id: p.id, side: p.side, ...points[index], energy: MAX_ENERGY, guarded: false }));
}
function originalSpot(player) {
  return formation(player.side).find(p => p.id === player.id);
}
