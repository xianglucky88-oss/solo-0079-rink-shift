import { gatesOf, findGate } from './gates.js';
import { eligibleReserve } from './bench.js';
import { shift } from './shift.js';
import { holds } from './ball.js';
import { player, team, occupant } from './roster.js';
import { neighbors, distance, same } from './points.js';
import { attackX } from './goal.js';
import { pressure } from './voronoi.js';
import { passTarget } from './pass.js';
import { slotGroup } from './formation.js';

const goalCenter = side => ({ x: attackX(side), y: 3 });

// 只计实际保住球权并向对方球门更近的带球落点（换班后的盘面为准）。
function dribbleLandings(state, carrier) {
  const cost = pressure(state, carrier) > 0 ? 2 : 1;
  if (carrier.energy < cost) return [];
  const target = goalCenter(carrier.side);
  return neighbors(carrier).filter(point =>
    !occupant(state, point) && distance(point, target) < distance(carrier, target));
}

function addLanding(set, point) {
  if (![...set].some(p => same(p, point))) set.push(point);
}

// 本方随后各有一次传球和带球机会：可免去传球，统计所有合法推进落点的并集。
function countLandings(state, side) {
  const carrier = player(state, state.ball.holder);
  const landings = [];
  if (!carrier || carrier.side !== side) return 0;
  for (const point of dribbleLandings(state, carrier)) addLanding(landings, point);
  if (carrier.energy < 1) return landings.length;
  for (const mate of team(state, side)) {
    if (mate.id === carrier.id) continue;
    let blocked = null;
    try { blocked = passTarget(state, carrier, mate); } catch { continue; }
    if (blocked) continue; // 被拦截就没有保住球权，不计落点
    for (const point of dribbleLandings(state, mate)) addLanding(landings, point);
  }
  return landings.length;
}

export function legalShiftOptions(state, side) {
  const options = [];
  for (const gate of gatesOf(side)) {
    const p = occupant(state, gate);
    if (!p || p.side !== side || holds(state, p)) continue;
    if (findGate(side, p)?.id !== gate.id) continue;
    if (!p.groups.includes(gate.group) || slotGroup(p.slot) !== gate.group) continue;
    const reserve = eligibleReserve(state, side, gate.group);
    if (!reserve) continue;
    const clone = structuredClone(state);
    const result = shift(clone, player(clone, p.id), {});
    options.push({
      gate: gate.id,
      out: p.id,
      in: reserve.id,
      energyGain: result.energyGain,
      landings: countLandings(clone, side)
    });
  }
  return options;
}

// 若另一个换法能改善一项又不损害另一项，被超过的换法不可接受（帕累托前沿）。
export function chooseShift(state, side) {
  const options = legalShiftOptions(state, side);
  const front = options.filter(o => !options.some(q =>
    q !== o && q.energyGain >= o.energyGain && q.landings >= o.landings &&
    (q.energyGain > o.energyGain || q.landings > o.landings)));
  front.sort((a, b) =>
    b.energyGain - a.energyGain ||
    b.landings - a.landings ||
    a.out.localeCompare(b.out) ||
    a.in.localeCompare(b.in));
  return front[0] ?? null;
}
