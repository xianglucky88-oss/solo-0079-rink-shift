import { same } from './points.js';
export const player = (state, id) => state.players.find(p => p.id === id);
export const team = (state, side) => state.players.filter(p => p.side === side);
export const occupant = (state, point) => state.players.find(p => same(p, point));
export const other = side => side === 'home' ? 'away' : 'home';
