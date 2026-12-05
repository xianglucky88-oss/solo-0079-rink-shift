import { player, team } from './roster.js';
import { distance } from './points.js';
import { attackX, goalPoint } from './goal.js';
import { laneBlocker } from './lane.js';
import { saves } from './goalie.js';
import { pressure } from './voronoi.js';
import { approach } from './path.js';
import { able } from './energy.js';
import { markingPlan } from './marking.js';

function legacyDefense(state, squad, carrier) {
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

export function rivalAction(state) {
  const squad = team(state, 'away');
  const carrier = player(state, state.ball.holder);
  if (carrier?.side === 'away') {
    const aim = [2, 4, 3].find(row => !saves(state, carrier, row) && !laneBlocker(state, carrier, goalPoint('away', row)));
    if (carrier.energy >= 2 && aim) return { player: carrier.id, kind: 'shoot', aim };
    const point = approach(state, carrier, { x: attackX('away'), y: 3 });
    if (point && carrier.energy >= (pressure(state, carrier) ? 2 : 1)) return { player: carrier.id, kind: 'move', point };
    return { player: carrier.id, kind: 'shift' };
  }
  if (state.marking) {
    // 每次都按当前实际占格重算；旧配对只用于换人数量比较，绝不固定分工。
    const plan = markingPlan(state, state.lastMarking);
    state.lastMarking = plan.pairs;
    state.pendingDetail = { marking: plan.entries.map(({ home, away, distance: d }) => ({ home, away, distance: d })) };
    if (plan.entries.length === 0) return legacyDefense(state, squad, carrier);
    // 有配对的防守人能合法抢断自己盯防的持球人时，按原抢球规则执行。
    if (carrier) {
      const tackler = plan.entries
        .filter(pair => pair.home === carrier.id && pair.distance === 0 && able(player(state, pair.away), 2))
        .sort((a, b) => a.away.localeCompare(b.away))[0];
      if (tackler) return { player: tackler.away, kind: 'poke' };
    }
    // 已经全部贴身（所有配对距离都是零）则交回原有合法动作决策。
    if (plan.maxDistance === 0) return legacyDefense(state, squad, carrier);
    // 最远的配对中按固定顺序选一人，沿最短路径走一步。
    const farthest = plan.entries
      .filter(pair => pair.distance === plan.maxDistance)
      .sort((a, b) => a.away.localeCompare(b.away))[0];
    const defender = player(state, farthest.away);
    const point = farthest.path[0];
    if (point && defender.energy >= 1) return { player: defender.id, kind: 'move', point };
    return legacyDefense(state, squad, carrier);
  }
  return legacyDefense(state, squad, carrier);
}
