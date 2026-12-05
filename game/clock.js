import { other } from './roster.js';
export function advance(state, actor, result) {
  state.clock++;
  const entry = { clock: state.clock, actor: actor.id, ...result };
  if (state.pendingDetail) Object.assign(entry, state.pendingDetail);
  state.pendingDetail = null;
  state.log.push(entry);
  state.active = other(state.active);
  if (state.clock >= state.limit) state.status = 'finished';
}
