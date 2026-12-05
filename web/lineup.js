import { name } from './labels.js';
import { squad } from '../game/roster.js';
export function showLineup(list, state, side) {
  list.replaceChildren(...squad(state, side).map(p => {
    const row = document.createElement('li');
    const status = p.onFloor
      ? `位置 ${p.slot + 1} · 体力 ${p.energy}/5${p.guarded ? ' · 防护中' : ''}`
      : `板凳 · 体力 ${p.energy}/5${p.cooldown ? ` · 冷却剩 ${p.cooldown} 步` : ' · 可上场'}`;
    row.textContent = `${name(p.id)} · ${status}`;
    return row;
  }));
}
