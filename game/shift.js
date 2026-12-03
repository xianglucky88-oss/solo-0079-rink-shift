import { recover } from './energy.js';
import { team } from './roster.js';
export function shift(state, p) {
  for (const teammate of team(state, p.side)) recover(teammate, teammate === p ? 3 : 1);
  return { code: 'shift', player: p.id };
}
