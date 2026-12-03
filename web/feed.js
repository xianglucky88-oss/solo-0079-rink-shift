import { names, name } from './labels.js';
export function showFeed(node, state) {
  node.replaceChildren(...state.log.slice(-8).reverse().map(entry => {
    const row = document.createElement('li');
    row.textContent = `${entry.clock} · ${name(entry.actor)} · ${names[entry.code]}`;
    return row;
  }));
}
