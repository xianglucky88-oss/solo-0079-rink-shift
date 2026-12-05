import { names, name } from './labels.js';
export function showFeed(node, state) {
  node.replaceChildren(...state.log.slice(-8).reverse().map(entry => {
    const row = document.createElement('li');
    const marks = entry.marking?.length ? `（盯防：${entry.marking.map(pair => `${name(pair.away).slice(0, 4)}→${name(pair.home).slice(0, 4)} ${pair.distance}步`).join('，')}）` : '';
    row.textContent = `${entry.clock} · ${name(entry.actor)} · ${names[entry.code]}${marks}`;
    return row;
  }));
}
