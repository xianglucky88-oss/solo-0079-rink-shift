import { player } from './roster.js';
import { holds, claim } from './ball.js';
import { distance } from './points.js';
import { able, spend } from './energy.js';
export function poke(state, attacker) {
  const carrier = player(state, state.ball.holder);
  if (!carrier || carrier.side === attacker.side || distance(carrier, attacker) !== 1 || !able(attacker, 2)) throw Error('贴近持球队员且有两格体力才能拦球');
  spend(attacker, 2);
  if (carrier.guarded) { carrier.guarded = false; return { code: 'protected' }; }
  if (holds(state, carrier)) claim(state, attacker);
  return { code: 'steal' };
}
