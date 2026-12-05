import { MATCH_LENGTH } from './rules.js';
import { faceoff } from './faceoff.js';
import { createProtection } from './protect.js';
export function newMatch(training = null) {
  const state = { clock: 0, limit: MATCH_LENGTH, status: 'playing', active: 'home', score: { home: 0, away: 0 }, players: [], log: [], protection: createProtection(training) };
  faceoff(state, 'home');
  return state;
}
