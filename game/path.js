import { distance, neighbors } from './points.js';
import { occupant } from './roster.js';
export function approach(state, p, target, minimum = 0) {
  const candidates = neighbors(p).filter(point => !occupant(state, point) && distance(point, target) >= minimum);
  return candidates.sort((a, b) => distance(a, target) - distance(b, target))[0];
}
