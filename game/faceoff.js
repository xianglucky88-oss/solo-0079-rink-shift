import { formation, lanePoint, slotGroup } from './formation.js';
import { bench } from './bench.js';

export function faceoff(state, side) {
  if (state.players.length === 0) {
    state.players = ['home', 'away'].flatMap(s => [...formation(s), ...bench(s)]);
  }
  // 进球后按现任队员占用的阵容位置重摆：在场者回到各自 slot，候补留在板凳。
  for (const p of state.players) {
    if (!p.onFloor) {
      p.x = null;
      p.y = null;
      continue;
    }
    const point = lanePoint(p.side, p.slot);
    p.x = point.x;
    p.y = point.y;
    p.guarded = false;
  }
  // 开球权归当前占用中圈位置（slot 0，原属该位置）的在场队员。
  const taker = state.players.find(p => p.side === side && p.onFloor && slotGroup(p.slot) === 'core');
  state.ball = { holder: taker.id, loose: null };
}
