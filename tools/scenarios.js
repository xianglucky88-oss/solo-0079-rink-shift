import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { player, team } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { report } from '../game/report.js';
import { rivalAction } from '../game/rival.js';
import { canEnter } from '../game/protect.js';
import { drop } from '../game/ball.js';
import { planStep } from '../game/route.js';
import { TRAINING_PRESETS } from '../game/presets.js';
const match = newMatch;
const home = 'home-1';
const command = (s, kind, values = {}) => play(s, { player: s.active === 'home' ? home : 'away-1', kind, ...values });
const show = (s, mark) => ({ mark, holder: s.ball.holder, loose: s.ball.loose, score: s.score, clock: s.clock, players: s.players, status: s.status });
const edge = () => TRAINING_PRESETS.edge.config;
const place = (s, id, x, y, extra = {}) => Object.assign(player(s, id), { x, y }, extra);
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
  trainingOpening() {
    const s = match(edge());
    return show(s, { protection: s.protection, note: '保护格启用后的开球阵型' });
  },
  trainingReset() {
    const s = match(edge());
    Object.assign(player(s, home), { x: 8, y: 4 });
    s.ball = { holder: home, loose: null };
    const action = command(s, 'shoot', { aim: 2 });
    return show(s, { action, note: '进球后按保护格规则重摆，保留体力' });
  },
  trainingChase() {
    const s = match(edge());
    for (const [id, x, y] of [['home-1', 1, 0], ['home-2', 2, 0], ['home-3', 1, 1], ['away-1', 8, 3], ['away-2', 8, 4], ['away-3', 9, 2]]) place(s, id, x, y);
    drop(s, { x: 2, y: 2 });
    const plans = team(s, 'away').map(p => ({ id: p.id, ...planStep(s, p, s.ball.loose) }));
    const edgeDetour = plans.every(p => p.path.some(cell => cell.y === 6));
    const action = rivalAction(s);
    const chosen = plans.find(p => p.id === action.player);
    return show(s, { plans, edgeDetour, action, firstMatches: action.point && chosen.first.x === action.point.x && chosen.first.y === action.point.y, note: '客队追活球必须经底边绕开立柱护格' });
  },
  trainingForbidden() {
    const s = match(edge());
    place(s, 'home-2', 4, 2);
    place(s, 'home-1', 4, 3);
    const checks = [
      { case: '非护门队员踏入己方保护格', allowed: canEnter(s, player(s, 'home-2'), { x: 3, y: 2 }) },
      { case: '护门队员进入己方保护格', allowed: canEnter(s, player(s, 'home-1'), { x: 3, y: 3 }) },
      { case: '任何人进入对手保护格', allowed: canEnter(s, player(s, 'home-1'), { x: 7, y: 3 }) }
    ];
    let rejected = null;
    try { play(s, { player: 'home-2', kind: 'move', point: { x: 3, y: 2 } }); } catch (error) { rejected = error.message; }
    return show(s, { checks, rejected });
  },
  trainingRefuse() {
    const grid = (lo, hi) => Array.from({ length: (hi - lo + 1) * 7 }, (_, i) => ({ x: lo + Math.floor(i / 7), y: i % 7 }));
    const blocked = { home: { guard: 'home-1', cells: grid(1, 5) }, away: { guard: 'away-1', cells: grid(6, 9) } };
    let refused = null;
    try { match(blocked); } catch (error) { refused = error.message; }
    return { refused };
  }
};
