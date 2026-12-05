import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { rivalAction } from '../game/rival.js';
import { player } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { report } from '../game/report.js';
import { markingPlan, guardMatrix, guardRoute } from '../game/marking.js';
import { distance } from '../game/points.js';
const same = (a, b) => a && b && a.x === b.x && a.y === b.y;
const match = newMatch;
const home = 'home-1';
const command = (s, kind, values = {}) => play(s, { player: s.active === 'home' ? home : 'away-1', kind, ...values });
const show = (s, mark) => ({ mark, holder: s.ball.holder, loose: s.ball.loose, score: s.score, clock: s.clock, players: s.players, status: s.status });
const put = (s, id, x, y) => Object.assign(player(s, id), { x, y });

// 模拟「最近者优先」贪心：全局取距离最短的配对依次分配，被占过的主客队员跳过。
function greedyNearest(s) {
  const matrix = guardMatrix(s);
  const flat = [];
  for (const [away, row] of Object.entries(matrix)) for (const [hid, route] of Object.entries(row)) {
    if (route) flat.push({ away, home: hid, d: route.distance });
  }
  flat.sort((a, b) => a.d - b.d || a.home.localeCompare(b.home) || a.away.localeCompare(b.away));
  const usedHome = new Set(), usedAway = new Set(), picked = [];
  for (const e of flat) if (!usedHome.has(e.home) && !usedAway.has(e.away)) {
    usedHome.add(e.home); usedAway.add(e.away); picked.push(e);
  }
  return picked;
}
// 与运行中的比赛同阵型的独立状态，用来取客队即将执行的命令（此时主队动作尚未改变占格）。
function rivalCommandOf(s) {
  const copy = newMatch({ marking: s.marking });
  copy.players.forEach(p => { const src = player(s, p.id); p.x = src.x; p.y = src.y; p.energy = src.energy; p.guarded = src.guarded; });
  copy.ball = { holder: s.ball.holder, loose: s.ball.loose ? { ...s.ball.loose } : null };
  return rivalAction(copy);
}

export const scenarios = {
  opening() { return show(match()); },
  movement() { const s = match(); const action = command(s, 'move', { point: { x: 4, y: 3 } }); return show(s, action); },
  passing() { const s = match(); const risk = passTarget(s, player(s, home), player(s, 'home-2')); return show(s, { risk, action: command(s, 'pass', { target: 'home-2' }) }); },
  interception() { const s = match(); Object.assign(player(s, 'away-2'), { x: 4, y: 2, guarded: true }); return show(s, command(s, 'pass', { target: 'home-2' })); },
  rebound() { const s = match(); player(s, home).x = 8; return show(s, command(s, 'shoot', { aim: 3 })); },
  guard() { const s = match(); Object.assign(player(s, 'away-1'), { x: 4, y: 3 }); command(s, 'guard'); return show(s, command(s, 'poke')); },
  shift() { const s = match(); player(s, home).energy = 1; return show(s, command(s, 'shift')); },
  rival() { const s = match(); return show(s, round(s, { player: home, kind: 'move', point: { x: 4, y: 3 } })); },
  score() { const s = match(); Object.assign(player(s, home), { x: 8, y: 4 }); return show(s, command(s, 'shoot', { aim: 2 })); },
  final() { const s = match(); while (s.status === 'playing') round(s, { player: home, kind: 'shift' }); return report(s); },
  // 验收一：最近者优先会漏人。穷举最优方案盯满三人，贪心只抢到两对。
  markingNearest() {
    const s = newMatch({ marking: true });
    put(s, 'home-1', 1, 0); put(s, 'home-2', 1, 1); put(s, 'home-3', 1, 4);
    put(s, 'away-1', 2, 5); put(s, 'away-2', 2, 6); put(s, 'away-3', 3, 6);
    const plan = markingPlan(s, null);
    const greedy = greedyNearest(s);
    const expected = rivalCommandOf(s);
    const actor = plan.entries.find(p => p.away === expected.player);
    const result = round(s, { player: home, kind: 'shift' });
    return {
      optimal: plan.entries.map(({ home: hid, away, distance: d }) => ({ home: hid, away, distance: d })),
      optimalCount: plan.count,
      greedy: greedy.map(({ home: hid, away, d }) => ({ home: hid, away, distance: d })),
      greedyCount: greedy.length,
      command: expected,
      commandFromFarthest: actor?.distance === plan.maxDistance,
      commandOnShortestPath: expected.point && actor.path[0] && same(expected.point, actor.path[0]),
      battleLog: s.log.at(-1).marking,
      response: result.response
    };
  },
  // 验收二：有挡路者时空格绕行。直线四格被两名队友截断，BFS 绕行五步并按路径首格行动。
  markingDetour() {
    const s = newMatch({ marking: true });
    put(s, 'home-1', 1, 3); put(s, 'home-2', 2, 3); put(s, 'home-3', 4, 6);
    put(s, 'away-1', 5, 3); put(s, 'away-2', 3, 3); put(s, 'away-3', 4, 5);
    const manhattan = distance(player(s, 'away-1'), player(s, 'home-1'));
    const route = guardRoute(s, player(s, 'away-1'), player(s, 'home-1'));
    const plan = markingPlan(s, null);
    const expected = rivalCommandOf(s);
    const actor = plan.entries.find(p => p.away === expected.player);
    const result = round(s, { player: home, kind: 'shift' });
    return {
      manhattan,
      bfs: route,
      plan: plan.entries.map(({ home: hid, away, distance: d }) => ({ home: hid, away, distance: d })),
      command: expected,
      commandFromFarthest: actor?.distance === plan.maxDistance,
      commandOnShortestPath: expected.point && actor.path[0] && same(expected.point, actor.path[0]),
      battleLog: s.log.at(-1).marking,
      response: result.response
    };
  },
  // 验收三：有人体力见底时旧配对被撤掉。首轮三对，抽空 away-2 后重算只剩两对且换人计数>0。
  markingEnergy() {
    const s = newMatch({ marking: true });
    const firstRound = round(s, { player: home, kind: 'shift' });
    const first = s.log.at(-1).marking;
    player(s, 'away-2').energy = 0;
    const secondRound = round(s, { player: home, kind: 'move', point: { x: 3, y: 2 } });
    const second = s.log.at(-1).marking;
    const before = new Map(first.map(p => [p.home, p.away]));
    const after = new Map(second.map(p => [p.home, p.away]));
    let changes = 0;
    for (const hid of before.keys()) if ((before.get(hid) ?? null) !== (after.get(hid) ?? null)) changes++;
    return {
      first, firstResponse: firstRound.response,
      second, secondResponse: secondRound.response,
      exhaustedKept: second.some(p => p.away === 'away-2'),
      changes,
      battleLog: s.log.slice(-2).map(e => ({ clock: e.clock, actor: e.actor, code: e.code, marking: e.marking }))
    };
  },
  // 冒烟：盯人模式打满整场，战报持续记录分工与付费动作。
  markingFull() {
    const s = newMatch({ marking: true });
    while (s.status === 'playing') {
      const holder = player(s, s.ball.holder);
      let cmd;
      if (holder?.side === 'home') {
        const step = { x: holder.x + 1, y: holder.y };
        if (holder.energy >= 1 && !s.players.some(p => p.x === step.x && p.y === step.y) && step.x < 10) cmd = { player: holder.id, kind: 'move', point: step };
        else cmd = { player: holder.id, kind: 'shift' };
      } else cmd = { player: home, kind: 'shift' };
      round(s, cmd);
    }
    return report(s);
  }
};
