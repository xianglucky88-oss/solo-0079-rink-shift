import { findGate } from './gates.js';
import { eligibleReserve } from './bench.js';
import { holds } from './ball.js';
import { slotGroup } from './formation.js';

// 非持球队员只有在本队换班口，才能用一个有效动作让资格匹配的候补从同一格换入。
export function shift(state, p, a) {
  const gate = findGate(p.side, p);
  if (!gate) throw Error('只有站在本队换班口的队员才能发起换班');
  if (holds(state, p)) throw Error('持球队员不能直接换班，先把球交出去');
  if (!p.groups.includes(gate.group) || slotGroup(p.slot) !== gate.group) {
    throw Error('该换班口不接收这个场上位置');
  }
  const reserve = eligibleReserve(state, p.side, gate.group);
  if (!reserve) throw Error('换班口没有资格匹配且冷却结束的候补');

  // 同格换人：候补进入该格并接管阵容位置，下场者保留体力并开始两次有效行动的冷却。
  const point = { x: p.x, y: p.y };
  const slot = p.slot;
  const outgoing = { id: p.id, energy: p.energy };
  const incoming = { id: reserve.id, energy: reserve.energy };
  p.onFloor = false;
  p.slot = null;
  p.x = null;
  p.y = null;
  p.guarded = false;
  p.cooldown = 2;
  reserve.onFloor = true;
  reserve.slot = slot;
  reserve.x = point.x;
  reserve.y = point.y;
  reserve.guarded = false;

  return { code: 'shift', gate: gate.id, out: outgoing, in: incoming, energyGain: incoming.energy - outgoing.energy };
}
