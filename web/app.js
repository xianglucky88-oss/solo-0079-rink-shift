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
import { name, names, sideName } from './labels.js';
const byId = id => document.getElementById(id);
let state = newMatch();
let selected = 'home-1';
function delayConclusion(record) {
  if (!record) return '';
  if (record.outcome === 'goal') return '延迟吹罚：受犯队试行进球成立，进球与试行经过全部正式，按原规则开球。';
  if (record.outcome === 'rollback') return `延迟吹罚：吹回犯规一步刚结束的场面，球与体力、站位、用步复原，${sideName(record.side)}继续。`;
  if (record.outcome === 'final-foul') return '延迟吹罚：犯规动作已用完终场步，直接结算，未开启试行（犯规结论已记录）。';
  return '';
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
    const recordsBefore = state.delayRecords.length;
    const result = round(state, { player: selected, kind, ...details });
    const parts = [names[result.first.code] ?? result.first.code];
    for (const response of result.responses) parts.push(`对手 ${names[response.code] ?? response.code}`);
    let text = parts.join(' → ');
    if (state.delayRecords.length > recordsBefore) {
      text += `　【${delayConclusion(state.delayRecords[state.delayRecords.length - 1])}】`;
    } else if (state.trial) {
      text += `　【延迟吹罚试行中：${sideName(state.trial.side)}受犯，有效动作 ${state.trial.used}/${state.trial.max}】`;
    }
    byId('feedback').textContent = text;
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
  const trial = byId('trial');
  if (state.trial) {
    trial.hidden = false;
    trial.textContent = `延迟吹罚试行：${sideName(state.trial.side)}受犯（犯规于第 ${state.trial.foulClock} 步），受犯队最多再打 ${state.trial.max} 个有效动作，已用 ${state.trial.used}；试行中再遇同款抢球按原护球规则处理。`;
  } else {
    trial.hidden = true;
    trial.textContent = '';
  }
  paintBoard(byId('board'), state, selected, choose);
  showLineup(byId('lineup'), team(state, 'home'));
  showFeed(byId('feed'), state);
  const from = player(state, selected);
  byId('lanes').textContent = !holds(state, from) ? '选中持球队员后查看传球线路' : team(state, 'home').filter(q => q !== from).map(q => {
    try { return `${name(q.id)}：${passTarget(state, from, q) ? '有拦截风险' : '路线畅通'}`; }
    catch { return `${name(q.id)}：超出范围`; }
  }).join(' · ');
}
byId('restart').onclick = () => {
  state = newMatch({ delayWhistle: byId('delay-mode').checked });
  selected = 'home-1';
  byId('feedback').textContent = byId('delay-mode').checked
    ? '已开启延迟吹罚档：进攻半场内对已护球持球人的贴身抢球记犯规，进入最多两步的试行。'
    : '';
  byId('pass-mode').checked = false;
  render();
};
byId('delay-mode').addEventListener('change', event => {
  state = newMatch({ delayWhistle: event.target.checked });
  selected = 'home-1';
  byId('feedback').textContent = event.target.checked
    ? '延迟吹罚档已开启并重新开球：进攻半场内对已护球持球人的贴身抢球将记犯规，受犯队获得最多两步试行。'
    : '延迟吹罚档已关闭并重新开球：沿用常规训练原规则。';
  byId('pass-mode').checked = false;
  render();
});
byId('actions').onclick = event => {
  const { action, aim } = event.target.dataset;
  if (action) act(action, aim ? { aim: Number(aim) } : {});
};
byId('out').onclick = () => saveMatch(report(state));
render();
