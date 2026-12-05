import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { player } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { report } from '../game/report.js';
import { enableClearance, pendingClearance } from '../game/clearance.js';
import { rivalAction } from '../game/rival.js';
const match = newMatch;
const home = 'home-1';
const command = (s, kind, values = {}) => play(s, { player: s.active === 'home' ? home : 'away-1', kind, ...values });
const show = (s, mark) => ({ mark, holder: s.ball.holder, loose: s.ball.loose, score: s.score, clock: s.clock, players: s.players, status: s.status, training: s.training, clearance: s.clearance });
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
  clearanceRegister() {
    const s = match({ clearance: true });
    Object.assign(player(s, home), { x: 5, y: 3 });
    play(s, { player: home, kind: 'move', point: { x: 6, y: 3 } });
    return show(s, { episode: pendingClearance(s, 'home') });
  },
  clearanceReject() {
    const s = match({ clearance: true });
    Object.assign(player(s, home), { x: 5, y: 3 });
    play(s, { player: home, kind: 'move', point: { x: 6, y: 3 } });
    const before = { clock: s.clock, energy: player(s, home).energy, holder: s.ball.holder };
    let rejection = null;
    try { play(s, { player: home, kind: 'shoot', aim: 3 }); } catch (error) { rejection = error.message; }
    return show(s, { rejection, unchanged: before, after: { clock: s.clock, energy: player(s, home).energy, holder: s.ball.holder } });
  },
  clearanceAway() {
    const s = match({ clearance: true });
    // 验收盘面：持球人 (4,3)；away-3 (4,4) 一步可退，away-2 (3,2) 两步，第一步贴近持球人。
    Object.assign(player(s, 'away-1'), { x: 4, y: 3 });
    Object.assign(player(s, 'away-2'), { x: 3, y: 2 });
    Object.assign(player(s, 'away-3'), { x: 4, y: 4 });
    Object.assign(player(s, 'home-1'), { x: 8, y: 3 });
    Object.assign(player(s, 'home-2'), { x: 8, y: 1 });
    Object.assign(player(s, 'home-3'), { x: 8, y: 5 });
    s.ball = { holder: 'away-1', loose: null };
    s.clearance = { side: 'away', flagged: ['away-2', 'away-3'], awayMoves: 0 };
    const steps = [];
    while (pendingClearance(s, 'away') && steps.length < 3) {
      const ai = rivalAction(s);
      s.active = 'away';
      play(s, ai);
      steps.push(ai);
    }
    return show(s, { steps, cleared: s.clearance === null });
  }
};
