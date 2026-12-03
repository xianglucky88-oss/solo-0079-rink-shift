import { distance } from './points.js';
import { other, team } from './roster.js';
export function pressure(state, p) {
  return team(state, other(p.side)).filter(q => q.energy > 0 && distance(p, q) <= 1).length;
}
