import { holds, claim } from './ball.js';
import { able, spend } from './energy.js';
import { validAim, goalPoint } from './goal.js';
import { laneBlocker } from './lane.js';
import { saves } from './goalie.js';
import { rebound } from './rebound.js';
import { faceoff } from './faceoff.js';
import { other } from './roster.js';
export function shoot(state, p, aim) {
  if (!holds(state, p) || !able(p, 2) || !validAim(aim)) throw Error('射门需要球权、两格体力和有效角度');
  spend(p, 2);
  const blocker = laneBlocker(state, p, goalPoint(p.side, aim));
  if (blocker) { claim(state, blocker); return { code: 'block', to: blocker.id }; }
  if (saves(state, p, aim)) return { code: 'save', to: rebound(state, p, aim) };
  state.score[p.side]++;
  faceoff(state, other(p.side));
  return { code: 'goal', side: p.side };
}
