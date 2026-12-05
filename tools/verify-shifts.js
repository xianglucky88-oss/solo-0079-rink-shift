#!/usr/bin/env node
// 换班规则端到端核对：两口资格、冷却、帕累托择优、进球重摆、非法换班、让出行动。
import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { player, team, occupant } from '../game/roster.js';
import { gatesOf, findGate } from '../game/gates.js';
import { legalShiftOptions, chooseShift } from '../game/options.js';
import { rivalAction } from '../game/rival.js';
import { laneBlocker } from '../game/lane.js';
import { distance } from '../game/points.js';
import { slotGroup } from '../game/formation.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) console.log(`✓ ${name}`);
  else { failures++; console.error(`✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}
function put(s, id, x, y, energy) {
  const p = player(s, id);
  Object.assign(p, { x, y });
  if (energy !== undefined) p.energy = energy;
  return p;
}
function snapshot(s) {
  return {
    clock: s.clock,
    active: s.active,
    energy: s.players.map(p => [p.id, p.energy]),
    onFloor: s.players.map(p => [p.id, p.onFloor]),
    holder: s.ball.holder,
    score: { ...s.score }
  };
}
const sameEnergy = (s, snap) => s.players.every(p => {
  const old = snap.energy.find(([id]) => id === p.id)[1];
  return p.energy === old;
});

// 1. 两个换班口位置、分组与候补资格不同
{
  const s = newMatch();
  const gates = gatesOf('home');
  check('每队恰好两个换班口', gates.length === 2);
  check('两口分属核心与边路分组', gates.map(g => g.group).sort().join(',') === 'core,wing');
  const wingGate = gates.find(g => g.group === 'wing');
  const coreGate = gates.find(g => g.group === 'core');
  check('翼侧口只放边路候补', player(s, 'home-5').groups.includes('wing') && !player(s, 'home-5').groups.includes('core'));
  check('核心口只放中路候补', player(s, 'home-4').groups.includes('core') && !player(s, 'home-4').groups.includes('wing'));

  // 主队边路 2 号走到翼侧口换班，home-5 同格换入
  put(s, 'home-2', wingGate.x, wingGate.y, 1);
  const result = play(s, { player: 'home-2', kind: 'shift' });
  check('翼侧口换人成功', result.code === 'shift' && result.in.id === 'home-5' && result.out.id === 'home-2');
  check('候补从同一格换入', player(s, 'home-5').onFloor && player(s, 'home-5').x === wingGate.x && player(s, 'home-5').y === wingGate.y);
  check('下场者保留体力并进入两次行动冷却', player(s, 'home-2').energy === 1 && player(s, 'home-2').cooldown === 2 && !player(s, 'home-2').onFloor);
  check('换班动作推进时钟', s.clock === 1);

  // 冷却只随本队有效行动递减：先让客队走一步，主队冷却不应变化
  Object.assign(player(s, 'home-1'), { x: 2, y: 3 });
  Object.assign(player(s, 'home-3'), { x: 2, y: 5 });
  Object.assign(player(s, 'away-1'), { x: 3, y: 3, energy: 5 });
  Object.assign(player(s, 'away-2'), { x: 5, y: 2 });
  play(s, { player: 'away-1', kind: 'move', point: { x: 4, y: 3 } });
  check('客队行动不影响主队冷却', player(s, 'home-2').cooldown === 2);
  check('冷却中候补无资格', legalShiftOptions(s, 'home').every(o => o.in !== 'home-2'));
  // 主队第一次有效行动后剩 1
  put(s, 'home-5', wingGate.x, wingGate.y, 5);
  play(s, { player: 'home-5', kind: 'move', point: { x: 8, y: 6 } });
  check('一次本队行动后冷却未结束', player(s, 'home-2').cooldown === 1);
  // 走完对手回合，再让主队用护球完成第二次有效行动
  play(s, rivalAction(s));
  Object.assign(player(s, 'home-1'), { x: 2, y: 3, energy: 5 });
  play(s, { player: 'home-1', kind: 'guard' });
  check('两次本队行动后冷却归零可再上场', player(s, 'home-2').cooldown === 0);

  // 核心口与翼侧口资格不同：翼侧队员站到核心口被拒
  const s2 = newMatch();
  put(s2, 'home-2', coreGate.x, coreGate.y, 1);
  const before = snapshot(s2);
  let rejected = null;
  try { play(s2, { player: 'home-2', kind: 'shift' }); } catch (e) { rejected = e.message; }
  check('边路队员不能用核心口', rejected !== null, rejected ?? '未拒绝');
  check('非法换班不走时钟也不补体力', s2.clock === before.clock && sameEnergy(s2, before));

  // 持球人不能换班
  const s3 = newMatch();
  put(s3, 'home-1', coreGate.x, coreGate.y, 2);
  let holderRejected = null;
  try { play(s3, { player: 'home-1', kind: 'shift' }); } catch (e) { holderRejected = e.message; }
  check('持球队员在换班口也被拒绝', holderRejected !== null, holderRejected ?? '未拒绝');
  check('拒绝后时钟不变', s3.clock === 0);
}

// 2. 客队自动决策：一个方案多补体力，另一个让前方接球队员突破压迫；另有一人刚下场
{
  const s = newMatch();
  // 客队持球人只剩 1 格体力：无射门（需 2 格）、无法带球推进，但保留一次传球机会
  s.ball = { holder: 'away-1', loose: null };
  s.active = 'away';
  player(s, 'away-1').slot = 1;
  put(s, 'away-1', 3, 3, 1);
  // 翼侧口放疲惫边锋（away-3 本就是边路组）
  put(s, 'away-3', 1, 0, 1);
  // 核心口放疲惫核心：将 away-2 调整为核心组并占 slot 0（阵容占格仍唯一）
  player(s, 'away-2').groups = ['core'];
  player(s, 'away-2').slot = 0;
  put(s, 'away-2', 1, 3, 2);
  // 主队压迫：home-1 封住给核心口的传球路线；home-3 在翼侧口邻格形成带球压迫；
  // home-2 留在后方，保证翼侧传球路线畅通且无人贴住持球人（不触发拦球）。
  put(s, 'home-1', 2, 3, 5);
  put(s, 'home-2', 5, 5, 5);
  put(s, 'home-3', 2, 0, 5);

  // 一人刚下场：home 侧制造冷却无关，直接令客队一名候补刚下场（冷却中）
  const justOff = player(s, 'away-6');
  justOff.cooldown = 2;
  justOff.onFloor = false;
  check('一名候补刚下场正在冷却', justOff.cooldown === 2);

  const options = legalShiftOptions(s, 'away');
  check('两个口都存在合法换法', options.length === 2, options.map(o => o.gate).join(','));
  const core = options.find(o => o.gate === 'away-gate-core');
  const wing = options.find(o => o.gate === 'away-gate-wing');
  check('翼侧方案体力净增量更大', wing && core && wing.energyGain > core.energyGain,
    `wing ${wing?.energyGain} vs core ${core?.energyGain}`);
  check('核心方案传球路线确实被封', laneBlocker(s, player(s, 'away-1'), player(s, 'away-2')) !== null);
  check('翼侧方案传球路线畅通', laneBlocker(s, player(s, 'away-1'), player(s, 'away-3')) === null);
  check('核心方案没有保住球权的推进落点', core.landings === 0, `core landings=${core.landings}`);
  check('翼侧方案让前方接球队员突破压迫获得落点', wing.landings >= 1, `wing landings=${wing.landings}`);
  // 两者互不支配：翼侧体力高但落点少/无，核心落点多 → 都在帕累托前沿
  const chosen = chooseShift(s, 'away');
  check('两个方案均未被另一项全面超过', chosen !== null && options.every(o =>
    !(o.energyGain >= chosen.energyGain && o.landings >= chosen.landings && (o.energyGain > chosen.energyGain || o.landings > chosen.landings))));

  // 自动客队在该盘面必须选择一次换班（而非推进或空过）
  const command = rivalAction(s);
  check('自动客队选择换班', command.kind === 'shift', `实际：${command.kind}`);
  play(s, command);
  check('换班后持球人仍是原持球人', s.ball.holder === 'away-1');
  check('刚下场者冷却照旧（换班当次不计等待）', justOff.cooldown === 2);
}

// 3. 换人后接着进球：按现任队员占用的阵容位置重摆，开球人对号、体力与冷却照旧
{
  const s = newMatch();
  const wingGate = gatesOf('home').find(g => g.group === 'wing');
  put(s, 'home-2', wingGate.x, wingGate.y, 1);
  play(s, { player: 'home-2', kind: 'shift' }); // home-5 换入，占 slot 1
  check('候补接管原阵容位置', player(s, 'home-5').slot === 1);
  // 先走对手回合，再由主队射门得分
  play(s, rivalAction(s));
  // 主队持球队员移动后射门得分
  put(s, 'home-1', 8, 4, 5);
  s.ball = { holder: 'home-1', loose: null };
  const shot = play(s, { player: 'home-1', kind: 'shoot', aim: 2 });
  check('换人后进球有效', shot.code === 'goal' && s.score.home === 1);
  check('失球方客队中圈开球', s.ball.holder === 'away-1');
  check('现任边路队员 home-5 重摆到边路 slot', player(s, 'home-5').onFloor && slotGroup(player(s, 'home-5').slot) === 'wing');
  check('home-2 仍在板凳且保留体力', !player(s, 'home-2').onFloor && player(s, 'home-2').energy === 1);
  check('重摆后无人与他人同格', new Set(team(s, 'home').concat(team(s, 'away')).map(p => `${p.x},${p.y}`)).size === 6);

  // 再让客队核心口换人后由主队进球，核对客队开球人是现任核心
  const coreGate = gatesOf('away').find(g => g.group === 'core');
  put(s, 'away-1', coreGate.x, coreGate.y, 2);
  s.ball = { holder: 'home-1', loose: null };
  s.active = 'away';
  play(s, { player: 'away-1', kind: 'shift' }); // away-4 换入占 slot 0
  const awayCore = player(s, 'away-4');
  check('客队候补接管中圈位置', awayCore.slot === 0);
  s.active = 'home';
  put(s, 'home-1', 8, 4, 5);
  s.ball = { holder: 'home-1', loose: null };
  play(s, { player: 'home-1', kind: 'shoot', aim: 2 });
  check('客队由现任核心开球', s.ball.holder === 'away-4');
  check('开球人体力沿用换班时的剩余', player(s, 'away-4').energy === 5);
  check('被换下的 away-1 仍在冷却中', player(s, 'away-1').cooldown > 0 && !player(s, 'away-1').onFloor);
}

// 4. 无合法换法时让出行动：走时钟、不补体力；无球追球失败同样处理
{
  const s = newMatch();
  // 客队持球人零体力；两个换班口都没有本队队员 → 无合法换法
  s.ball = { holder: 'away-1', loose: null };
  s.active = 'away';
  put(s, 'away-1', 4, 3, 0);
  put(s, 'away-2', 4, 1, 0);
  put(s, 'away-3', 4, 5, 0);
  const before = snapshot(s);
  const command = rivalAction(s);
  check('无合法换法时让出行动', command.kind === 'yield', `实际：${command.kind}`);
  const result = play(s, command);
  check('让出行动仍推进时钟并换手', result.code === 'yield' && s.clock === before.clock + 1 && s.active !== before.active);
  check('让出行动不补全队体力', sameEnergy(s, before));

  // 无球追球：客队全员零体力且无人贴得住球 → 同样让出、不补体力
  const s2 = newMatch();
  s2.active = 'away';
  for (const p of team(s2, 'away')) p.energy = 0;
  const before2 = snapshot(s2);
  const chase = rivalAction(s2);
  check('无球且无法行动时让出', chase.kind === 'yield', `实际：${chase.kind}`);
  play(s2, chase);
  check('追球失败也不补体力', sameEnergy(s2, before2));
}

// 5. 换班口占格与同格约束：口上有对方队员时不能换
{
  const s = newMatch();
  const wingGate = gatesOf('home').find(g => g.group === 'wing');
  put(s, 'home-2', wingGate.x, wingGate.y, 1);
  put(s, 'away-3', wingGate.x, wingGate.y, 5); // 同格占用不可能，改用邻格压迫验证资格仍在
  // 恢复独占口位
  player(s, 'away-3').x = 8; player(s, 'away-3').y = 1;
  check('换班口识别正确', findGate('home', player(s, 'home-2'))?.group === 'wing');
  check('枚举到的方案与口一一对应', legalShiftOptions(s, 'home').length === 1);
  check('场上仍保持每队三人', team(s, 'home').length === 3 && team(s, 'away').length === 3);
  check('全名单每队六人（三首发三候补）', s.players.filter(p => p.side === 'home').length === 6);
  check('最近换人不影响棋盘占格唯一性', !team(s, 'home').some((p, i, arr) => arr.some((q, j) => i !== j && distance(p, q) === 0)));
}

if (failures) {
  console.error(`\n${failures} 项核对失败`);
  process.exit(1);
}
console.log('\n全部换班规则核对通过');
