import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { round } from '../game/round.js';
import { player } from '../game/roster.js';
import { passTarget } from '../game/pass.js';
import { legalShiftOptions, chooseShift } from '../game/options.js';
import { rivalAction } from '../game/rival.js';
import { report } from '../game/report.js';
const match = newMatch;
const home = 'home-1';
const command = (s, kind, values = {}) => play(s, { player: s.active === 'home' ? home : 'away-1', kind, ...values });
const show = (s, mark) => ({ mark, holder: s.ball.holder, loose: s.ball.loose, score: s.score, clock: s.clock, players: s.players, status: s.status });
const rivalResponse = s => { s.active = 'away'; return play(s, rivalAction(s)); };
export const scenarios = {
  opening() { return show(match()); },
  movement() { const s = match(); const action = command(s, 'move', { point: { x: 4, y: 3 } }); return show(s, action); },
  passing() { const s = match(); const risk = passTarget(s, player(s, home), player(s, 'home-2')); return show(s, { risk, action: command(s, 'pass', { target: 'home-2' }) }); },
  interception() { const s = match(); Object.assign(player(s, 'away-2'), { x: 4, y: 2, guarded: true }); return show(s, command(s, 'pass', { target: 'home-2' })); },
  rebound() { const s = match(); player(s, home).x = 8; return show(s, command(s, 'shoot', { aim: 3 })); },
  guard() { const s = match(); Object.assign(player(s, 'away-1'), { x: 4, y: 3 }); command(s, 'guard'); return show(s, command(s, 'poke')); },
  shift() {
    const s = match();
    // 主队 2 号（边路）走到翼侧换班口，与资格匹配的边路候补同格换入。
    Object.assign(player(s, 'home-2'), { x: 9, y: 6 });
    const action = play(s, { player: 'home-2', kind: 'shift' });
    return show(s, { action, options: legalShiftOptions(s, 'home') });
  },
  rival() { const s = match(); return show(s, round(s, { player: home, kind: 'move', point: { x: 4, y: 3 } })); },
  score() { const s = match(); Object.assign(player(s, home), { x: 8, y: 4 }); return show(s, command(s, 'shoot', { aim: 2 })); },
  final() { const s = match(); while (s.status === 'playing') round(s, { player: home, kind: 'yield' }); return report(s); },
  autoShift() {
    const s = match();
    // 客队持球人只剩 1 格体力且无射门角度，翼侧口有一名疲惫队员，候补资格充足。
    s.ball = { holder: 'away-1', loose: null };
    s.active = 'away';
    Object.assign(player(s, 'away-1'), { x: 3, y: 3, energy: 1 });
    Object.assign(player(s, 'away-3'), { x: 1, y: 0, energy: 1 });
    const chosen = chooseShift(s, 'away');
    const response = rivalResponse(s);
    return show(s, { chosen, response });
  }
};
