import { names, name } from './labels.js';
export function showFeed(node, state) {
  node.replaceChildren(...state.log.slice(-10).reverse().map(entry => {
    const row = document.createElement('li');
    if (entry.conclusion) {
      // 结论标记（犯规立案后的进球成立 / 吹回 / 终场犯规）不是动作步，没有 actor。
      row.className = `feed-conclusion ${entry.code}`;
      row.textContent = `${entry.clock} · ${names[entry.code] ?? entry.code}${entry.side ? `（${entry.side === 'home' ? '主队' : '客队'}受犯）` : ''}`;
      return row;
    }
    const tag = entry.trialId ? '［试行］' : '';
    row.textContent = `${entry.clock} · ${tag}${name(entry.actor)} · ${names[entry.code] ?? entry.code}`;
    return row;
  }));
}
