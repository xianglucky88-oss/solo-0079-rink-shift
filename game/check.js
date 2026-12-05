import { player } from './roster.js';
import { holds, claim } from './ball.js';
import { distance } from './points.js';
import { able, spend } from './energy.js';
import { delayFoulHit } from './delay.js';
export function poke(state, attacker) {
  const carrier = player(state, state.ball.holder);
  if (!carrier || carrier.side === attacker.side || distance(carrier, attacker) !== 1 || !able(attacker, 2)) throw Error('贴近持球队员且有两格体力才能拦球');
  spend(attacker, 2);
  if (carrier.guarded) {
    // 先按“撞上时持球人仍护球”判定延迟犯规，再把本次护球用掉（两种结局都消耗防护）。
    const foul = delayFoulHit(state, attacker, carrier);
    carrier.guarded = false;
    // 延迟吹罚档：进攻半场内、已护球的持球人被守方贴身抢球，记犯规并开启试行。
    if (foul) {
      return {
        code: 'foul',
        fouledSide: carrier.side,
        tackler: attacker.id,
        carrier: carrier.id,
        at: { x: carrier.x, y: carrier.y },
      };
    }
    return { code: 'protected' };
  }
  if (holds(state, carrier)) claim(state, attacker);
  return { code: 'steal' };
}
