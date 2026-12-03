import { play } from './action.js';
import { rivalAction } from './rival.js';
export function round(state, command) {
  const first = play(state, command);
  const response = state.status === 'playing' ? play(state, rivalAction(state)) : null;
  return { first, response };
}
