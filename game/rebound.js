import { attackX } from './goal.js';
import { occupant } from './roster.js';
import { claim, drop } from './ball.js';
export function rebound(state, shooter, aim) {
  const point = { x: attackX(shooter.side) + (shooter.side === 'home' ? -1 : 1), y: aim };
  const found = occupant(state, point);
  if (found) claim(state, found);
  else drop(state, point);
  return point;
}
