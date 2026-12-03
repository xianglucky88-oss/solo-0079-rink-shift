export function report(state) {
  const winner = state.score.home === state.score.away ? 'draw' : state.score.home > state.score.away ? 'home' : 'away';
  return { score: { ...state.score }, actions: state.clock, winner: state.status === 'finished' ? winner : null, log: state.log.slice() };
}
