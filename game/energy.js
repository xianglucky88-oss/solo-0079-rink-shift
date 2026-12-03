import { MAX_ENERGY } from './rules.js';
export const able = (p, cost) => p.energy >= cost;
export const spend = (p, cost) => { p.energy -= cost; p.guarded = false; };
export function recover(p, amount) {
  p.energy = Math.min(MAX_ENERGY, p.energy + amount);
  p.guarded = false;
}
