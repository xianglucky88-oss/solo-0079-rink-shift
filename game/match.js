import { MATCH_LENGTH } from './rules.js';
import { faceoff } from './faceoff.js';
export function newMatch(options = {}) {
  const state = { clock: 0, limit: MATCH_LENGTH, status: 'playing', active: 'home', score: { home: 0, away: 0 }, players: [], log: [], training: { clearance: options.clearance === true }, clearance: null };
  faceoff(state, 'home');
  return state;
}
