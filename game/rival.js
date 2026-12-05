import { player, team } from './roster.js';
import { distance } from './points.js';
import { attackX, goalPoint } from './goal.js';
import { laneBlocker } from './lane.js';
import { saves } from './goalie.js';
import { pressure } from './voronoi.js';
import { approach } from './path.js';
import { clearanceEnabled, pendingClearance, clearanceMove, fallbackClearanceMove } from './clearance.js';
const CLEARANCE_BUDGET = 3;
export function rivalAction(state) {
  const squad = team(state, 'away');
  const carrier = player(state, state.ball.holder);
  if (carrier?.side === 'away') {
    const clearance = clearanceEnabled(state) ? pendingClearance(state, 'away') : null;
    if (clearance) {
      // 对手改变占格或球权后从新盘面重新判断；剩余预算内的走法才被采纳。
      const planned = clearanceMove(state, Math.max(0, CLEARANCE_BUDGET - clearance.awayMoves));
      if (planned) return planned;
      const retreat = fallbackClearanceMove(state);
      if (retreat) return retreat;
      // 退传、原地护球照常；没有可走格时护球或换班，不会替仍在半场的人确认退出。
      if (carrier.energy >= 1) return { player: carrier.id, kind: 'guard' };
      return { player: carrier.id, kind: 'shift' };
    }
    const aim = [2, 4, 3].find(row => !saves(state, carrier, row) && !laneBlocker(state, carrier, goalPoint('away', row)));
    if (carrier.energy >= 2 && aim) return { player: carrier.id, kind: 'shoot', aim };
    const point = approach(state, carrier, { x: attackX('away'), y: 3 });
    if (point && carrier.energy >= (pressure(state, carrier) ? 2 : 1)) return { player: carrier.id, kind: 'move', point };
    return { player: carrier.id, kind: 'shift' };
  }
  const target = carrier ?? state.ball.loose;
  squad.sort((a, b) => distance(a, target) - distance(b, target) || b.energy - a.energy);
  const poke = carrier && squad.find(p => distance(p, target) === 1 && p.energy >= 2);
  if (poke) return { player: poke.id, kind: 'poke' };
  for (const p of squad) {
    const point = approach(state, p, target, carrier ? 1 : 0);
    if (p.energy && point && distance(point, target) < distance(p, target)) return { player: p.id, kind: 'move', point };
  }
  return { player: squad[0].id, kind: 'shift' };
}
