import { trialSummary } from './delay.js';
export function report(state) {
  const winner = state.score.home === state.score.away ? 'draw' : state.score.home > state.score.away ? 'home' : 'away';
  return {
    score: { ...state.score },
    // 只计实际带入正式比赛的动作步；吹回会把试行用步从 clock 中撤回。
    actions: state.clock,
    winner: state.status === 'finished' ? winner : null,
    // 正式动作记录 + 犯规/吹回/进球成立的结论标记（conclusion 条目不是动作步）。
    log: state.log.slice(),
    delay: {
      enabled: state.delayWhistle === true,
      active: trialSummary(state),
      // 每次延迟吹罚的完整结论与试行经过（含被吹回撤回的动作），供导出核对。
      trials: (state.delayRecords ?? []).map(record => ({
        ...record,
        events: (record.events ?? []).map(event => ({ ...event })),
      })),
    },
  };
}
