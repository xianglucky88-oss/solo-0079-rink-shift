import { distance } from './points.js';
import { player } from './roster.js';
import { holds, claim } from './ball.js';
import { able, spend } from './energy.js';
import { laneBlocker } from './lane.js';
export function passTarget(state, from, to) {
  if (!to || to.id === from.id || to.side !== from.side || distance(from, to) > 8) throw Error('目标必须是传球范围内的队友');
  return laneBlocker(state, from, to);
}
export function pass(state, from, id) {
  if (!holds(state, from) || !able(from, 1)) throw Error('传球需要球权与一格体力');
  const to = player(state, id);
  const blocker = passTarget(state, from, to);
  spend(from, 1);
  claim(state, blocker ?? to);
  return { code: blocker ? 'intercept' : 'pass', to: (blocker ?? to).id };
}
