import { formation } from './formation.js';
export function faceoff(state, side) {
  state.players = ['home', 'away'].flatMap(team => formation(team)).map(fresh => {
    const previous = state.players.find(p => p.id === fresh.id);
    return { ...fresh, energy: previous?.energy ?? fresh.energy };
  });
  state.ball = { holder: `${side}-1`, loose: null };
  // 进球重摆不继承任何清空限制。
  state.clearance = null;
}
