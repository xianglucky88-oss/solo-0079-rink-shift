import { MATCH_LENGTH } from './rules.js';
import { faceoff } from './faceoff.js';
export function newMatch() {
  const state = { clock: 0, limit: MATCH_LENGTH, status: 'playing', active: 'home', score: { home: 0, away: 0 }, players: [], log: [] };
  faceoff(state, 'home');
  return state;
}
