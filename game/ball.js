import { same } from './points.js';
export const holds = (s, p) => s.ball.holder === p.id;
export function claim(state, player) {
  state.ball = { holder: player.id, loose: null };
}
export function drop(state, point) {
  state.ball = { holder: null, loose: { x: point.x, y: point.y } };
}
export function pickup(state, p) {
  if (state.ball.loose && same(state.ball.loose, p)) claim(state, p);
}
