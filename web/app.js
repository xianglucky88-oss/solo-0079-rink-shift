import { newMatch } from '../game/match.js';
import { round } from '../game/round.js';
import { report } from '../game/report.js';
import { player, team } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { holds } from '../game/ball.js';
import { enableClearance, disableClearance, pendingClearance } from '../game/clearance.js';
import { paintBoard } from './board.js';
import { showLineup } from './lineup.js';
import { showFeed } from './feed.js';
import { saveMatch } from './export.js';
import { name, names } from './labels.js';
const byId = id => document.getElementById(id);
let clearanceOn = false;
let state = newMatch({ clearance: clearanceOn }), selected = 'home-1';
function choose(point, p) {
  if (p?.side !== 'home') return act(p ? 'poke' : 'move', { point });
  if (byId('pass-mode').checked && p.id !== selected) {
    return act('pass', { target: p.id });
  }
  selected = p.id;
  render();
}
function act(kind, details = {}) {
  try {
    const result = round(state, { player: selected, kind, ...details });
    byId('feedback').textContent = [result.first, result.response].filter(Boolean).map(e => names[e.code]).join(' · 对手：');
    byId('pass-mode').checked = false;
    render();
  } catch (error) { byId('feedback').textContent = error.message; }
}
function renderClearanceStatus() {
  const node = byId('clearance-status');
  if (!clearanceOn) { node.textContent = ''; return; }
  const home = pendingClearance(state, 'home');
  const away = pendingClearance(state, 'away');
  const parts = [];
  if (home) parts.push(`主队待退出 ${home.flagged.length} 人`);
  if (away) parts.push(`客队待退出 ${away.flagged.length} 人（移动预算剩 ${Math.max(0, 3 - away.awayMoves)}）`);
  node.textContent = parts.length ? parts.join('；') : '清空练习进行中';
}
function render() {
  byId('score').textContent = `${state.score.home} : ${state.score.away}`;
  byId('clock').textContent = state.status === 'finished' ? '终场' : `第 ${state.clock + 1} / ${state.limit} 步`;
  byId('selected').textContent = name(selected);
  byId('out').disabled = state.status !== 'finished';
  byId('actions').disabled = state.status === 'finished';
  paintBoard(byId('board'), state, selected, choose);
  showLineup(byId('lineup'), state, team(state, 'home'));
  showFeed(byId('feed'), state);
  renderClearanceStatus();
  const from = player(state, selected);
  byId('lanes').textContent = !holds(state, from) ? '选中持球队员后查看传球线路' : team(state, 'home').filter(q => q !== from).map(q => {
    try { return `${name(q.id)}：${passTarget(state, from, q) ? '有拦截风险' : '路线畅通'}`; }
    catch { return `${name(q.id)}：超出范围`; }
  }).join(' · ');
}
byId('restart').onclick = () => { state = newMatch({ clearance: clearanceOn }); selected = 'home-1'; byId('feedback').textContent = ''; byId('pass-mode').checked = false; render(); };
byId('clearance-mode').onchange = event => {
  clearanceOn = event.target.checked;
  if (clearanceOn) enableClearance(state); else disableClearance(state);
  byId('feedback').textContent = clearanceOn ? '已开启持球过线清空练习' : '已关闭清空练习，恢复普通训练';
  render();
};
byId('actions').onclick = event => {
  const { action, aim } = event.target.dataset;
  if (action) act(action, aim ? { aim: Number(aim) } : {});
};
byId('out').onclick = () => saveMatch(report(state));
render();
