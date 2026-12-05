import { MATCH_LENGTH } from './rules.js';
import { faceoff } from './faceoff.js';
export function newMatch(options = {}) {
  const state = {
    clock: 0,
    limit: MATCH_LENGTH,
    status: 'playing',
    active: 'home',
    score: { home: 0, away: 0 },
    players: [],
    log: [],
    // 延迟吹罚档默认关闭：常规训练与既有演示完全沿用原规则。
    delayWhistle: options.delayWhistle === true
      || options.delayedWhistle === true
      || options.delay === true,
    trial: null,
    delayRecords: [],
  };
  faceoff(state, 'home');
  return state;
}
