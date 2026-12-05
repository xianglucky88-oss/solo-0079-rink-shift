import { play } from './action.js';
import { rivalAction } from './rival.js';
export function round(state, command) {
  const first = play(state, command);
  const responses = [];
  // 原规则：一个合法指令后，若仍在比赛就补一个当前可行动客队的动作。
  // 延迟吹罚吹回后，场面可能把回合交回受犯队（自动客队受犯时即回到 away），
  // 这时按当前盘面继续让客队出招，直到回合回到主队或比赛结算。
  for (let guard = 0; state.status === 'playing' && state.active === 'away' && guard < state.limit + 2; guard += 1) {
    responses.push(play(state, rivalAction(state)));
  }
  return { first, response: responses[0] ?? null, responses };
}
