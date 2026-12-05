import { newMatch } from '../game/match.js';
import { round } from '../game/round.js';
import { report } from '../game/report.js';
import { player, team } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { holds } from '../game/ball.js';
import { paintBoard } from './board.js';
import { showLineup } from './lineup.js';
import { showFeed } from './feed.js';
import { saveMatch } from './export.js';
import { name, names } from './labels.js';
import { TRAINING_PRESETS } from '../game/presets.js';
const byId = id => document.getElementById(id);
let state = newMatch(), selected = 'home-1';
function trainingConfig() {
  const mode = byId('training').value;
  return mode === 'off' ? null : TRAINING_PRESETS[mode].config;
}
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
function render() {
  byId('score').textContent = `${state.score.home} : ${state.score.away}`;
  byId('clock').textContent = state.status === 'finished' ? '终场' : `第 ${state.clock + 1} / ${state.limit} 步`;
  byId('selected').textContent = name(selected);
  byId('out').disabled = state.status !== 'finished';
  byId('actions').disabled = state.status === 'finished';
  paintBoard(byId('board'), state, selected, choose);
  showLineup(byId('lineup'), team(state, 'home'), state);
  showFeed(byId('feed'), state);
  const from = player(state, selected);
  byId('lanes').textContent = !holds(state, from) ? '选中持球队员后查看传球线路' : team(state, 'home').filter(q => q !== from).map(q => {
    try { return `${name(q.id)}：${passTarget(state, from, q) ? '有拦截风险' : '路线畅通'}`; }
    catch { return `${name(q.id)}：超出范围`; }
  }).join(' · ');
}
byId('restart').onclick = () => {
  try {
    state = newMatch(trainingConfig());
    selected = 'home-1';
    byId('feedback').textContent = state.protection ? '护门训练已启用：保护格仅护门队员可入' : '';
    byId('pass-mode').checked = false;
    render();
  } catch (error) { byId('feedback').textContent = error.message; }
};
byId('actions').onclick = event => {
  const { action, aim } = event.target.dataset;
  if (action) act(action, aim ? { aim: Number(aim) } : {});
};
byId('out').onclick = () => saveMatch(report(state));
render();
