import { distance } from './points.js';
import { goalPoint } from './goal.js';
export function saves(state, shooter, aim) {
  const goalieRow = shooter.y <= 2 ? 2 : shooter.y >= 4 ? 4 : 3;
  const distanceToNet = distance(shooter, goalPoint(shooter.side, aim));
  return aim === goalieRow || distanceToNet > 5;
}
