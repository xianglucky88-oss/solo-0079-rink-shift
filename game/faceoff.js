import { formation, legalFormation } from './formation.js';
export function faceoff(state, side) {
  const picked = state.protection ? legalFormation(state) : ['home', 'away'].flatMap(team => formation(team));
  state.players = picked.map(fresh => {
    const previous = state.players.find(p => p.id === fresh.id);
    return { ...fresh, energy: previous?.energy ?? fresh.energy };
  });
  state.ball = { holder: `${side}-1`, loose: null };
}
