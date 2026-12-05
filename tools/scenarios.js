import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { player } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { report } from '../game/report.js';
import { runDelayCheck } from './delay-check.js';
const match = newMatch;
const home = 'home-1';
const command = (s, kind, values = {}) => play(s, { player: s.active === 'home' ? home : 'away-1', kind, ...values });
const show = (s, mark) => ({ mark, holder: s.ball.holder, loose: s.ball.loose, score: s.score, clock: s.clock, players: s.players, status: s.status });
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
  delay() { const result = runDelayCheck(); if (!result.ok) throw Error(`延迟吹罚核对未通过 ${result.passed}/${result.total}`); return result; }
};
