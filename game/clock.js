import { other } from './roster.js';
import { tickCooldown } from './bench.js';
export function advance(state, actor, result) {
  state.clock++;
  state.log.push({ clock: state.clock, actor: actor.id, ...result });
  // 换班是这次行动本身：下场者须等“随后”两次行动，因此换班当次不计冷却。
  if (result.code !== 'shift') tickCooldown(state, actor.side);
  state.active = other(state.active);
  if (state.clock >= state.limit) state.status = 'finished';
}
