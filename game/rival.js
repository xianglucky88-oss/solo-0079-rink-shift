import { player, team } from './roster.js';
import { distance } from './points.js';
import { attackX, goalPoint } from './goal.js';
import { laneBlocker } from './lane.js';
import { saves } from './goalie.js';
import { pressure } from './voronoi.js';
import { approach } from './path.js';
import { chooseShift } from './options.js';

const yieldAction = (state, squad) => ({ player: (squad[0] ?? state.players.find(p => p.side === 'away')).id, kind: 'yield' });

export function rivalAction(state) {
  const squad = team(state, 'away');
  const carrier = player(state, state.ball.holder);
  if (carrier?.side === 'away') {
    // 有可得分射门时优先射门。
    const aim = [2, 4, 3].find(row => !saves(state, carrier, row) && !laneBlocker(state, carrier, goalPoint('away', row)));
    if (carrier.energy >= 2 && aim) return { player: carrier.id, kind: 'shoot', aim };

    // 持球人还能采取合法推进（保住球权并向对方球门更近的带球）时照常推进。
    const point = approach(state, carrier, { x: attackX('away'), y: 3 });
    if (point && carrier.energy >= (pressure(state, carrier) ? 2 : 1)) {
      return { player: carrier.id, kind: 'move', point };
    }

    // 有球、没有可得分射门且持球人无法合法推进：在可换方案中完成一次换班；无合法换法就让出行动。
    const chosen = chooseShift(state, 'away');
    if (chosen) return { player: chosen.out, kind: 'shift' };
    return yieldAction(state, squad);
  }

  // 无球时仍按原规则追球，无法行动时同样让出这次行动，不补全队体力。
  const target = carrier ?? state.ball.loose;
  const ordered = squad.toSorted((a, b) => distance(a, target) - distance(b, target) || b.energy - a.energy);
  const poke = carrier && ordered.find(p => distance(p, target) === 1 && p.energy >= 2);
  if (poke) return { player: poke.id, kind: 'poke' };
  for (const p of ordered) {
    const next = approach(state, p, target, carrier ? 1 : 0);
    if (p.energy && next && distance(next, target) < distance(p, target)) return { player: p.id, kind: 'move', point: next };
  }
  return yieldAction(state, ordered);
}
