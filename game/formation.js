import { MAX_ENERGY, WIDTH } from './rules.js';
const lanes = [[3, 3], [4, 1], [4, 5]];
export function formation(side) {
  return lanes.map(([x, y], index) => ({ id: `${side}-${index + 1}`, side, x: side === 'home' ? x : WIDTH - 1 - x, y, energy: MAX_ENERGY, guarded: false }));
}
