import { other } from './roster.js';
export function advance(state, actor, result) {
  state.clock++;
  state.log.push({ clock: state.clock, actor: actor.id, ...result });
  state.active = other(state.active);
  if (state.clock >= state.limit) state.status = 'finished';
}
