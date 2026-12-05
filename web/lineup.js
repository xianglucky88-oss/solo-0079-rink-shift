import { name } from './labels.js';
import { isFlagged } from '../game/clearance.js';
export function showLineup(list, state, players) {
  list.replaceChildren(...players.map(p => {
    const row = document.createElement('li');
    const waiting = isFlagged(state, p.side, p.id);
    row.textContent = `${name(p.id)} · 体力 ${p.energy}/5${p.guarded ? ' · 防护中' : ''}${waiting ? ' · 待退出进攻半场' : ''}`;
    if (waiting) row.className = 'flagged';
    return row;
  }));
}
