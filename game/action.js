import { player } from './roster.js';
import { move } from './move.js';
import { pass } from './pass.js';
import { shoot } from './shot.js';
import { poke } from './check.js';
import { shift } from './shift.js';
import { guard } from './guard.js';
import { advance } from './clock.js';
const actions = { move: (s, p, a) => move(s, p, a.point), pass: (s, p, a) => pass(s, p, a.target), shoot: (s, p, a) => shoot(s, p, a.aim), poke, shift, guard: (_, p) => guard(p), yield: (_, p) => ({ code: 'yield', player: p.id }) };
export function play(state, command) {
  if (state.status !== 'playing') throw Error('比赛已经结束');
  const p = player(state, command.player);
  if (!p || p.side !== state.active) throw Error('请选择当前进攻方的队员');
  if (!Object.hasOwn(actions, command.kind)) throw Error('未知的球场动作');
  const result = actions[command.kind](state, p, command);
  advance(state, p, result);
  return result;
}
