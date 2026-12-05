import { name } from './labels.js';
import { guardOf } from '../game/protect.js';
export function showLineup(list, players, state) {
  list.replaceChildren(...players.map(p => {
    const row = document.createElement('li');
    const guard = guardOf(state, p.side) === p.id ? ' · 护门' : '';
    row.textContent = `${name(p.id)} · 体力 ${p.energy}/5${p.guarded ? ' · 防护中' : ''}${guard}`;
    return row;
  }));
}
