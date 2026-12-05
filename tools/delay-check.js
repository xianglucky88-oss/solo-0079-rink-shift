// 延迟吹罚档核对球（可独立运行：node tools/delay-check.js）。
// 核对题目给定的一球：客队在主队进攻半场对已护球的主队持球人犯规 →
// 主队前传前面的队友 → 客队上前逼抢 → 正好只剩最后一步：
//   A. 最后一步主队进球：进球与试行经过全部正式，按终场结算；
//   B. 最后一步改做恢复体力：吹回犯规一步刚结束的场面，球/站位/体力/剩余步数
//      全部复原，主队立即可以继续。
// 另覆盖：默认关闭走原规则、中线不算进攻半场、试行中同款抢球走原护球、
// 无效指令不消耗试行、犯规本身用完最后一步不开试行。

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { report } from '../game/report.js';
import { player } from '../game/roster.js';

const HOME = 'home-1';     // 被犯的原持球人
const FORWARD = 'home-2';  // 前面的队友
const TACKLER = 'away-1';  // 客队抢球人

function buildBall({ delay = true, clock = 26, active = 'away' } = {}) {
  const s = newMatch({ delayWhistle: delay });
  // 人工摆好核对球的边界盘面（与 tools/scenarios.js 同样的造场景方式）：
  // 尾部四步正好是第 27（客犯）、28（主传）、29（客逼）、30（主终步）步。
  s.clock = clock;
  s.active = active;
  Object.assign(player(s, HOME), { x: 7, y: 3, energy: 4, guarded: true }); // 已花 1 格护球
  Object.assign(player(s, FORWARD), { x: 9, y: 3, energy: 5, guarded: false });
  Object.assign(player(s, TACKLER), { x: 7, y: 2, energy: 5, guarded: false });
  return s;
}

const codes = entries => entries.map(e => e.code);
const at = (s, id) => {
  const p = player(s, id);
  return { id, x: p.x, y: p.y, energy: p.energy, guarded: p.guarded };
};

function runGoalBranch(check) {
  const s = buildBall();
  const foul = play(s, { player: TACKLER, kind: 'poke' });
  const stageFoul = { code: foul.code, holder: s.ball.holder, clock: s.clock, trialSide: s.trial?.side ?? null, used: s.trial?.used ?? null };
  const pass = play(s, { player: HOME, kind: 'pass', target: FORWARD });
  const stagePass = { code: pass.code, used: s.trial?.used ?? null, holder: s.ball.holder };
  const press = play(s, { player: TACKLER, kind: 'move', point: { x: 8, y: 2 } });
  const stagePress = { code: press.code, to: press.to };
  const shot = play(s, { player: FORWARD, kind: 'shoot', aim: 2 });

  const rec = s.delayRecords[0];
  const officialCodes = s.log.filter(e => !e.conclusion).map(e => e.code);
  const rep = report(s);
  const summary = {
    stages: { foul: stageFoul, pass: stagePass, press: stagePress, shot: shot.code },
    final: { score: { ...s.score }, clock: s.clock, status: s.status, active: s.active },
    logCodes: codes(s.log), officialCodes,
    trialEvents: rec?.events.map(e => e.code),
    record: rec && { outcome: rec.outcome, reason: rec.reason, side: rec.side, used: rec.used },
    reportActions: rep.actions, winner: rep.winner,
  };

  check('A1 客队抢球记为延迟犯规且球仍在主队手里', stageFoul.code === 'foul' && stageFoul.holder === HOME, JSON.stringify(stageFoul));
  check('A2 犯规步照样计时（第 27 步）并开启主队受犯试行', stageFoul.clock === 27 && stageFoul.trialSide === 'home' && stageFoul.used === 0, JSON.stringify(stageFoul));
  check('A3 主队前传成功（第 1 个有效动作）', stagePass.code === 'pass' && stagePass.used === 1 && stagePass.holder === FORWARD, JSON.stringify(stagePass));
  check('A4 客队逼抢为正常轮流的对手动作', stagePress.code === 'move' && stagePress.to.x === 8 && stagePress.to.y === 2, JSON.stringify(stagePress));
  check('A5 终场步主队射进（aim=2 避开中路门将与线路封堵）', shot.code === 'goal' && s.score.home === 1, shot.code);
  check('A6 终场步进球先算进球并结算终场', s.status === 'finished' && s.clock === 30, `${s.status}/${s.clock}`);
  check('A7 试行进球成立：记录 outcome=goal，试行经过全部留正式记录', rec?.outcome === 'goal' && rec.reason === 'goal'
    && JSON.stringify(officialCodes) === JSON.stringify(['foul', 'pass', 'move', 'goal'])
    && codes(s.log).includes('trial-goal'), JSON.stringify(summary));
  check('A8 导出正式动作数只计实际比赛步（30）且 delay 段保留结论', rep.actions === 30 && rep.delay.enabled && rep.delay.trials.length === 1 && rep.winner === 'home', `actions=${rep.actions}`);
  return summary;
}

function runRollbackBranch(check) {
  const s = buildBall();
  play(s, { player: TACKLER, kind: 'poke' });
  play(s, { player: HOME, kind: 'pass', target: FORWARD });
  play(s, { player: TACKLER, kind: 'move', point: { x: 8, y: 2 } });
  const recover = play(s, { player: FORWARD, kind: 'shift' }); // 最后一步改做恢复体力

  const rec = s.delayRecords[0];
  const restored = {
    clock: s.clock, active: s.active, status: s.status, score: { ...s.score },
    ball: { holder: s.ball.holder, loose: s.ball.loose ? { ...s.ball.loose } : null },
    home1: at(s, HOME), home2: at(s, FORWARD), away1: at(s, TACKLER),
    home3: at(s, 'home-3'), away2: at(s, 'away-2'), away3: at(s, 'away-3'),
    logCodes: codes(s.log),
  };

  check('B1 最后一步恢复体力是有效动作（shift）', recover.code === 'shift', recover.code);
  check('B2 两次有效动作/步数用尽未进球 → 吹回并重新进入可打状态', s.trial === null && s.status === 'playing' && s.clock === 27 && s.active === 'home',
    `${s.status} clock=${s.clock} active=${s.active}`);
  check('B3 比分撤回为 0:0', s.score.home === 0 && s.score.away === 0, JSON.stringify(s.score));
  check('B4 球回到原持球人 home-1 且无无人球', restored.ball.holder === HOME && restored.ball.loose === null, JSON.stringify(restored.ball));
  check('B5 站位回到刚犯规后（home-1(7,3)、home-2(9,3)、away-1(7,2)，其余回阵型）',
    restored.home1.x === 7 && restored.home1.y === 3
    && restored.home2.x === 9 && restored.home2.y === 3
    && restored.away1.x === 7 && restored.away1.y === 2
    && restored.home3.x === 4 && restored.home3.y === 5
    && restored.away2.x === 6 && restored.away2.y === 1
    && restored.away3.x === 6 && restored.away3.y === 5,
    JSON.stringify({ home1: restored.home1, home2: restored.home2, away1: restored.away1 }));
  check('B6 体力回到刚犯规后：抢球人已扣 2（5→3，逼抢消耗撤回），护球人护球已用掉且体力回到 4，恢复量撤回',
    restored.away1.energy === 3 && restored.away1.guarded === false
    && restored.home1.energy === 4 && restored.home1.guarded === false
    && restored.home2.energy === 5 && restored.home2.guarded === false,
    JSON.stringify({ home1: restored.home1, home2: restored.home2, away1: restored.away1 }));
  check('B7 正式记录只剩犯规步与吹回结论标记，试行三步行被撤出',
    JSON.stringify(restored.logCodes) === JSON.stringify(['foul', 'trial-rollback'])
    && rec?.outcome === 'rollback' && rec.reason === 'two-actions' && rec.restoredClock === 27
    && JSON.stringify(rec.events.map(e => e.code)) === JSON.stringify(['pass', 'move', 'shift']),
    JSON.stringify({ logCodes: restored.logCodes, reason: rec?.reason, events: rec?.events.map(e => e.code) }));
  check('B8 导出的正式动作数回到犯规步（27），撤回经过保留在 delay.trials', report(s).actions === 27 && report(s).delay.trials[0].events.length === 3, `actions=${report(s).actions}`);

  // 主队能立即继续打：用恢复后的盘面发一个合法移动，应成功并从 27 继续计时。
  const cont = play(s, { player: HOME, kind: 'move', point: { x: 8, y: 3 } });
  const continuation = { code: cont.code, to: cont.to, cost: cont.cost, clock: s.clock, active: s.active, home1: at(s, HOME) };
  check('B9 吹回后主队立即继续：home-1 可滑到 (8,3) 并从第 28 步继续',
    cont.code === 'move' && s.clock === 28 && s.active === 'away' && s.players.find(p => p.id === HOME).x === 8,
    JSON.stringify(continuation));

  return { restored, continuation, record: { outcome: rec.outcome, reason: rec.reason, events: rec.events.map(e => e.code) } };
}

function runRuleEdges(check) {
  // C1 不开档位：同样的球只走原护球规则（protected），不立案。
  {
    const s = buildBall({ delay: false });
    const r = play(s, { player: TACKLER, kind: 'poke' });
    check('C1 常规训练（未开档）沿用原规则：护球挡住拦截，不记犯规',
      r.code === 'protected' && s.trial === null && s.delayRecords.length === 0 && s.clock === 27, r.code);
  }
  // C2 中线列 x=5 不算进攻半场：主队持球人站中线且已护球，抢球仍是 protected。
  {
    const s = buildBall({ clock: 26, active: 'away' });
    Object.assign(player(s, HOME), { x: 5, y: 3, energy: 4, guarded: true });
    Object.assign(player(s, TACKLER), { x: 6, y: 3, energy: 5 });
    const r = play(s, { player: TACKLER, kind: 'poke' });
    check('C2 中线不算进攻半场：中线护球被抢按原护球规则处理', r.code === 'protected' && s.trial === null, r.code);
  }
  // C2b 客队对称：客队持球人在中线 x=5 同样不触发。
  {
    const s = newMatch({ delayWhistle: true });
    s.clock = 26; s.active = 'home';
    Object.assign(player(s, 'away-1'), { x: 5, y: 3, energy: 4, guarded: true });
    Object.assign(player(s, 'home-1'), { x: 4, y: 3, energy: 5 });
    s.ball = { holder: 'away-1', loose: null }; // 客队持球人在中线
    const r = play(s, { player: 'home-1', kind: 'poke' });
    check('C2b 客队在中线同样不构成延迟犯规', r.code === 'protected' && s.trial === null, r.code);
  }
  // C3 试行中再发生同款抢球：按原护球规则，不另挂延迟吹罚。
  {
    const s = buildBall();
    play(s, { player: TACKLER, kind: 'poke' }); // 犯规立案，active=home
    const guard = play(s, { player: HOME, kind: 'guard' }); // 主队重新护球（有效动作 1/2）
    const trialId = s.trial.id;
    const repeat = play(s, { player: TACKLER, kind: 'poke' }); // 客队再抢同款
    check('C3 试行中同款抢球走原护球规则且不另开试行',
      guard.code === 'guard' && repeat.code === 'protected'
      && s.trial?.id === trialId && s.delayRecords.length === 0 && s.trial.used === 1
      && s.ball.holder === HOME && player(s, TACKLER).energy === 1
      && player(s, HOME).guarded === false,
      JSON.stringify({ guard: guard.code, repeat: repeat.code, used: s.trial?.used, tacklerEnergy: player(s, TACKLER).energy }));
  }
  // C4 无效指令不消耗试行机会、不推进时钟。
  {
    const s = buildBall();
    play(s, { player: TACKLER, kind: 'poke' });
    let rejected = null;
    try {
      play(s, { player: HOME, kind: 'shoot', aim: 9 }); // 无效角度
    } catch (error) { rejected = error.message; }
    check('C4 无效指令被拒绝且不消耗试行机会/不计时',
      rejected !== null && s.clock === 27 && s.trial.used === 0 && s.active === 'home',
      rejected ?? '未拒绝');
  }
  // C5 犯规动作本身用完最后一步：直接结算，不能开启试行，但保留犯规结论。
  {
    const s = buildBall({ clock: 29, active: 'away' });
    const r = play(s, { player: TACKLER, kind: 'poke' });
    const rec = s.delayRecords[0];
    check('C5 犯规发生在终场步：直接结算且不开试行，犯规结论保留',
      r.code === 'foul' && s.status === 'finished' && s.clock === 30 && s.trial === null
      && rec?.outcome === 'final-foul' && rec.reason === 'final-step-foul'
      && codes(s.log).includes('foul-final'),
      JSON.stringify({ code: r.code, status: s.status, clock: s.clock, record: rec?.outcome }));
  }
  // C6 自动客队受犯同样走这套规则：主队（玩家）在客队进攻半场对已护球客队犯规，
  // 随后 round 编排会让自动客队按盘面打试行；这里直接核对立案方向与快照回合。
  {
    const s = newMatch({ delayWhistle: true });
    s.clock = 10; s.active = 'home';
    Object.assign(player(s, 'away-1'), { x: 3, y: 3, energy: 4, guarded: true }); // 客队进攻半场 x<5
    Object.assign(player(s, 'home-1'), { x: 4, y: 3, energy: 5 });
    s.ball = { holder: 'away-1', loose: null };
    const r = play(s, { player: 'home-1', kind: 'poke' });
    check('C6 主队犯规、自动客队受犯：同样立案且受犯队为 away，快照把回合交给客队',
      r.code === 'foul' && s.trial?.side === 'away' && s.trial.snapshot.active === 'away'
      && s.ball.holder === 'away-1', r.code);
  }
  // C7 剩余步数用完且受犯队只用了 1 个有效动作（终场步是其恢复动作）：按 steps 吹回。
  {
    const s = buildBall({ clock: 28, active: 'away' }); // 犯规落在第 29 步
    const foul = play(s, { player: TACKLER, kind: 'poke' });
    const recover = play(s, { player: HOME, kind: 'shift' }); // 第 30 步，used 0→1
    const rec = s.delayRecords[0];
    check('C7 步数用尽未进（未达两次上限）：reason=steps 吹回至第 29 步后，主队可继续',
      foul.code === 'foul' && recover.code === 'shift'
      && rec?.outcome === 'rollback' && rec.reason === 'steps' && rec.used === 1
      && s.status === 'playing' && s.clock === 29 && s.active === 'home'
      && s.ball.holder === HOME,
      JSON.stringify({ reason: rec?.reason, used: rec?.used, clock: s.clock, status: s.status }));
  }
}

// 走 web 入口同款编排 round()：玩家一个主队指令 + 引擎自动补客队动作，
// 吹回后若回合回到客队会继续按盘面出招，回到主队或终场才把控制权交回页面。
function runRoundEntry(check) {
  // D1/D2：题目核对球的进球分支，经 round 编排（传球那一轮自动带出客队逼抢）。
  {
    const s = buildBall();
    play(s, { player: TACKLER, kind: 'poke' }); // 边界造球：客队犯规（第 27 步）
    const passRound = round(s, { player: HOME, kind: 'pass', target: FORWARD });
    const pressResponse = passRound.response;
    const d1 = {
      firstCode: passRound.first.code,
      responseCode: pressResponse?.code ?? null,
      to: pressResponse?.to ?? null,
      used: s.trial?.used ?? null,
      clock: s.clock,
    };
    check('D1 round 入口：主队传球轮自动补的客队动作是上前逼抢（move 到 (8,2)）',
      d1.firstCode === 'pass' && d1.responseCode === 'move'
      && d1.to?.x === 8 && d1.to?.y === 2 && d1.used === 1 && d1.clock === 29,
      JSON.stringify(d1));
    const goalRound = round(s, { player: FORWARD, kind: 'shoot', aim: 2 });
    check('D2 round 入口：最后一步主队射门进球，round 不再补对手动作，终场与试行成立结论正确',
      goalRound.first.code === 'goal' && goalRound.response === null
      && s.status === 'finished' && s.clock === 30 && s.delayRecords[0]?.outcome === 'goal'
      && report(s).winner === 'home', goalRound.first.code);
  }
  // D3：恢复体力分支经 round：终场步 shift 触发吹回，round 不向主队指令后强补客队动作，
  // 随后同一入口的下一个 round 即可让主队立即继续。
  {
    const s = buildBall();
    play(s, { player: TACKLER, kind: 'poke' });
    round(s, { player: HOME, kind: 'pass', target: FORWARD });
    const recoverRound = round(s, { player: HOME, kind: 'shift' });
    const rec = s.delayRecords[0];
    check('D3 round 入口：终场步换班恢复触发吹回，状态复原且 round 未抛错、未误补客队动作',
      recoverRound.first.code === 'shift' && recoverRound.response === null
      && s.status === 'playing' && s.clock === 27 && s.active === 'home' && s.trial === null
      && rec?.outcome === 'rollback' && s.ball.holder === HOME,
      JSON.stringify({ code: recoverRound.first.code, clock: s.clock, active: s.active, outcome: rec?.outcome }));
    const next = round(s, { player: HOME, kind: 'move', point: { x: 8, y: 3 } });
    check('D3b 吹回后经原入口立即继续：主队移动成功且本轮按原规则补一个客队动作',
      next.first.code === 'move' && next.first.to.x === 8
      && next.responses.length === 1 && s.clock === 29 && s.active === 'home',
      JSON.stringify({ first: next.first.code, responses: next.responses.map(r => r.code), clock: s.clock }));
  }
  // D5：玩家主队犯规、自动客队受犯；犯规那一轮的自动补招就是客队试行第 1 个有效动作
  // （拥挤盘面 + 低体力使 AI 只能换班）。下一轮主队动作后，客队第 2 个试行动作触发吹回，
  // 快照把回合交回 away，round 必须继续让客队打“重开后”的第一步并回到主队，全程不抛错。
  {
    const s = newMatch({ delayWhistle: true });
    s.clock = 20; s.active = 'home';
    Object.assign(player(s, 'away-1'), { x: 3, y: 3, energy: 1, guarded: true }); // 客队进攻半场
    Object.assign(player(s, 'home-1'), { x: 4, y: 3, energy: 5, guarded: false }); // 犯规抢球人（与持球相邻）
    Object.assign(player(s, 'home-2'), { x: 2, y: 3, energy: 5, guarded: false }); // 围住四个邻格
    Object.assign(player(s, 'home-3'), { x: 3, y: 2, energy: 5, guarded: false });
    Object.assign(player(s, 'away-2'), { x: 3, y: 4, energy: 5, guarded: false });
    Object.assign(player(s, 'away-3'), { x: 6, y: 1, energy: 5, guarded: false });
    s.ball = { holder: 'away-1', loose: null };
    let threw = null;
    let foulRound, finalRound;
    try {
      foulRound = round(s, { player: 'home-1', kind: 'poke' }); // 主队犯规 + 同轮自动客队试行 1/2（换班）
      if (s.trial?.used !== 1) throw Error(`犯规轮后试行计数=${s.trial?.used}`);
      finalRound = round(s, { player: 'home-1', kind: 'shift' }); // 主队正常轮流 + 客队试行 2/2 → 吹回 → 续打
    } catch (error) { threw = error.message; }
    const rec = s.delayRecords[0];
    check('D5 自动客队受犯：round 内吹回后继续驱动客队重开第一步，最终回合回到主队且无异常',
      !threw && foulRound?.first.code === 'foul'
      && foulRound.responses.length === 1 && foulRound.responses[0].code === 'shift'
      && finalRound?.responses.length === 2 // 被撤回的客队第 2 动作 + 吹回后客队继续动作
      && rec?.outcome === 'rollback' && rec.reason === 'two-actions'
      && JSON.stringify(rec.events.map(e => e.code)) === JSON.stringify(['shift', 'shift', 'shift'])
      && s.status === 'playing' && s.clock === 22 && s.active === 'home' && s.trial === null
      && s.ball.holder === 'away-1' && player(s, 'away-1').x === 3 && player(s, 'away-1').y === 3,
      JSON.stringify({ threw, responses: finalRound?.responses.map(r => r.code), reason: rec?.reason, clock: s.clock, active: s.active }));
    const after = round(s, { player: 'home-1', kind: 'shift' });
    check('D5b 吹回重开后原入口继续完整回合（主队指令 + 客队应对）',
      after.first.code === 'shift' && after.responses.length === 1 && s.active === 'home',
      JSON.stringify({ first: after.first.code, responses: after.responses.map(r => r.code) }));
  }
  // D4：开档打满一整场（主队每轮换班恢复，客队按确定性 AI 应对），编排全程不抛错，
  // 终场导出结构完整；关档基线场景 final 已在 npm run demo -- final 覆盖。
  {
    const s = newMatch({ delayWhistle: true });
    let rounds = 0;
    let threw = null;
    try {
      while (s.status === 'playing' && rounds < 100) {
        round(s, { player: 'home-1', kind: 'shift' });
        rounds += 1;
        if (s.status === 'playing' && s.active !== 'home') throw Error(`编排后回合停在 ${s.active}`);
      }
    } catch (error) { threw = error.message; }
    const rep = report(s);
    check('D4 延迟档可经原入口打完整场：30 步终场、报告与 delay 段结构完整',
      threw === null && s.status === 'finished' && s.clock === 30 && rounds === 15
      && rep.actions === 30 && Array.isArray(rep.log) && rep.delay.enabled === true
      && Array.isArray(rep.delay.trials),
      JSON.stringify({ threw, status: s.status, clock: s.clock, rounds, records: s.delayRecords.length }));
  }
}

export function runDelayCheck() {
  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail: detail ?? null });
  const goal = runGoalBranch(check);
  const rollback = runRollbackBranch(check);
  runRuleEdges(check);
  runRoundEntry(check);
  return {
    ok: checks.every(c => c.pass),
    total: checks.length,
    passed: checks.filter(c => c.pass).length,
    checks,
    ball: { goal, rollback },
  };
}

function main() {
  const reportData = runDelayCheck();
  for (const c of reportData.checks) {
    console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}${c.pass ? '' : `\n       详情: ${JSON.stringify(c.detail)}`}`);
  }
  console.log(`\n延迟吹罚核对：${reportData.passed}/${reportData.total} 项通过`);
  if (!reportData.ok) {
    console.error('延迟吹罚核对存在失败项');
    process.exit(1);
  }
  console.log('核对球 A（终场步进球）：', JSON.stringify(reportData.ball.goal));
  console.log('核对球 B（终场步恢复→吹回→立即继续）：', JSON.stringify(reportData.ball.rollback));
}

const invoked = process.argv[1] ? resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
if (invoked) main();
