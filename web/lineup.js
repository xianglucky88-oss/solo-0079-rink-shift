import { name } from './labels.js';
export function showLineup(list, players) {
  list.replaceChildren(...players.map(p => {
    const row = document.createElement('li');
    row.textContent = `${name(p.id)} · 体力 ${p.energy}/5${p.guarded ? ' · 防护中' : ''}`;
    return row;
  }));
}
