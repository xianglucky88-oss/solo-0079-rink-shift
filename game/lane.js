import { segment } from './segment.js';
export function laneBlocker(state, origin, end) {
  const project = segment(origin, end);
  return state.players.filter(p => p.onFloor && p.side !== origin.side && p.energy > 0).map(p => ({ p, ...project(p) }))
    .filter(hit => hit.t > 0 && hit.t < 1 && hit.offset <= (hit.p.guarded ? 0.8 : 0.45))
    .sort((a, b) => a.t - b.t || a.offset - b.offset || a.p.id.localeCompare(b.p.id))[0]?.p ?? null;
}
