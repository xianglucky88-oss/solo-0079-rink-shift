import { player } from './roster.js';
import { move } from './move.js';
import { pass } from './pass.js';
import { shoot } from './shot.js';
import { poke } from './check.js';
import { shift } from './shift.js';
import { guard } from './guard.js';
import { advance } from './clock.js';
import { MID_LINE, clearAction, trackClearance } from './clearance.js';
const actions = { move: (s, p, a) => move(s, p, a.point), pass: (s, p, a) => pass(s, p, a.target), shoot: (s, p, a) => shoot(s, p, a.aim), poke, shift, guard: (_, p) => guard(p) };
export function play(state, command) {
  if (state.status !== 'playing') throw Error('比赛已经结束');
  const p = player(state, command.player);
  if (!p || p.side !== state.active) throw Error('请选择当前进攻方的队员');
  if (!Object.hasOwn(actions, command.kind)) throw Error('未知的球场动作');
  const tracked = { ...command, side: p.side, before: ballPosition(state) };
  // 清空练习的拒绝在体力花费与时钟推进之前抛出，球、体力和时钟保持不变。
  clearAction(state, tracked);
  const result = actions[command.kind](state, p, command);
  trackClearance(state, tracked, { ball: tracked.before });
  advance(state, p, result);
  return result;
}
function ballPosition(state) {
  if (state.ball.holder) {
    const carrier = player(state, state.ball.holder);
    return carrier ? { x: carrier.x, y: carrier.y } : { x: MID_LINE, y: MID_LINE };
  }
  return state.ball.loose ? { x: state.ball.loose.x, y: state.ball.loose.y } : { x: MID_LINE, y: MID_LINE };
}
