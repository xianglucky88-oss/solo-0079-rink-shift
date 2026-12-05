import { player, team } from './roster.js';
import { distance, inside } from './points.js';
import { goalPoint, attackX } from './goal.js';
import { laneBlocker } from './lane.js';
import { saves } from './goalie.js';
import { pressure } from './voronoi.js';
import { approach } from './path.js';
import { planStep, nearestReachable } from './route.js';
import { stepCost } from './move.js';
import { canEnter, cellKey } from './protect.js';
function shotReady(state, carrier) {
  const aim = [2, 4, 3].find(row => !saves(state, carrier, row) && !laneBlocker(state, carrier, goalPoint('away', row)));
  return aim ?? null;
}
function shotCells(state, carrier) {
  const cells = [];
  for (let x = 1; x < 10; x++) for (let y = 0; y < 7; y++) {
    const point = { x, y };
    if (!inside(point) || !canEnter(state, carrier, point) || occupantAt(state, point)) continue;
    const probe = { ...carrier, x, y };
    if ([2, 3, 4].some(aim => !saves(state, probe, aim) && !laneBlocker(state, probe, goalPoint('away', aim)))) cells.push(point);
  }
  return cells;
}
function occupantAt(state, point) {
  return state.players.some(p => p.x === point.x && p.y === point.y);
}
function idRank(id) {
  return Number(id.split('-')[1]);
}
function protectedAction(state) {
  const squad = team(state, 'away');
  const carrier = player(state, state.ball.holder);
  if (carrier?.side === 'away') return carryAction(state, squad, carrier);
  return chaseAction(state, squad, carrier);
}
function carryAction(state, squad, carrier) {
  const aim = shotReady(state, carrier);
  if (carrier.energy >= 2 && aim) return { player: carrier.id, kind: 'shoot', aim };
  const blocked = new Set([cellKey(carrier)]);
  const plan = nearestReachable(state, carrier, shotCells(state, carrier), blocked);
  if (plan && carrier.energy >= stepCost(state, carrier)) {
    return { player: carrier.id, kind: 'move', point: plan.first };
  }
  return { player: carrier.id, kind: 'shift' };
}
function chaseAction(state, squad, carrier) {
  const target = carrier ?? state.ball.loose;
  const ranked = squad.slice().sort((a, b) => b.energy - a.energy || idRank(a.id) - idRank(b.id));
  const poke = ranked.find(p => distance(p, target) === 1 && p.energy >= 2);
  if (poke) return { player: poke.id, kind: 'poke' };
  const walkers = ranked.filter(p => p.energy >= stepCost(state, p));
  let chosen = null;
  for (const p of walkers) {
    const blocked = new Set([cellKey(p)]);
    const plan = planStep(state, p, target, blocked);
    if (plan && (!chosen || plan.length < chosen.plan.length
      || (plan.length === chosen.plan.length && (p.energy > chosen.player.energy
        || (p.energy === chosen.player.energy && idRank(p.id) < idRank(chosen.player.id)))))) {
      chosen = { player: p, plan };
    }
  }
  if (chosen) return { player: chosen.player.id, kind: 'move', point: chosen.plan.first };
  const fallback = ranked[0];
  return { player: fallback.id, kind: 'shift' };
}
export function rivalAction(state) {
  if (!state.protection) return classicAction(state);
  return protectedAction(state);
}
function classicAction(state) {
  const squad = team(state, 'away');
  const carrier = player(state, state.ball.holder);
  if (carrier?.side === 'away') {
    const aim = [2, 4, 3].find(row => !saves(state, carrier, row) && !laneBlocker(state, carrier, goalPoint('away', row)));
    if (carrier.energy >= 2 && aim) return { player: carrier.id, kind: 'shoot', aim };
    const point = approach(state, carrier, { x: attackX('away'), y: 3 });
    if (point && carrier.energy >= (pressure(state, carrier) ? 2 : 1)) return { player: carrier.id, kind: 'move', point };
    return { player: carrier.id, kind: 'shift' };
  }
  const target = carrier ?? state.ball.loose;
  squad.sort((a, b) => distance(a, target) - distance(b, target) || b.energy - a.energy);
  const poke = carrier && squad.find(p => distance(p, target) === 1 && p.energy >= 2);
  if (poke) return { player: poke.id, kind: 'poke' };
  for (const p of squad) {
    const point = approach(state, p, target, carrier ? 1 : 0);
    if (p.energy && point && distance(point, target) < distance(p, target)) return { player: p.id, kind: 'move', point };
  }
  return { player: squad[0].id, kind: 'shift' };
}
