import { player } from './roster.js';
import { move } from './move.js';
import { pass } from './pass.js';
import { shoot } from './shot.js';
import { poke } from './check.js';
import { shift } from './shift.js';
import { guard } from './guard.js';
import { advance } from './clock.js';
import { settleDelay } from './delay.js';
const actions = { move: (s, p, a) => move(s, p, a.point), pass: (s, p, a) => pass(s, p, a.target), shoot: (s, p, a) => shoot(s, p, a.aim), poke, shift, guard: (_, p) => guard(p) };
export function play(state, command) {
  if (state.status !== 'playing') throw Error('比赛已经结束');
  const p = player(state, command.player);
  if (!p || p.side !== state.active) throw Error('请选择当前进攻方的队员');
  if (!Object.hasOwn(actions, command.kind)) throw Error('未知的球场动作');
  const result = actions[command.kind](state, p, command);
  advance(state, p, result);
  // 延迟吹罚档的犯规立案、试行结算与吹回都在这一个出口完成；
  // 动作函数抛错时不会计时、不会走到这里，无效指令不消耗试行机会。
  settleDelay(state, p, result);
  return result;
}
