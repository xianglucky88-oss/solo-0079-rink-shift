import { inside } from './points.js';
import { WIDTH, SIDES } from './rules.js';
export const cellKey = point => `${point.x},${point.y}`;
const isGuardId = (side, id) => new RegExp(`^${side}-[1-3]$`).test(id);
function buildGroup(side, group) {
  if (!group || !Array.isArray(group.cells) || !group.guard) throw Error('保护格训练需要格组与护门队员');
  const guard = String(group.guard);
  if (!isGuardId(side, guard)) throw Error('护门队员必须属于本队');
  const cells = [];
  const set = new Set();
  for (const raw of group.cells) {
    const point = { x: raw.x, y: raw.y };
    if (!inside(point)) throw Error('保护格必须在场地内');
    if (side === 'home' ? point.x >= WIDTH / 2 : point.x <= WIDTH / 2) throw Error('保护格不能越出指定半场');
    const key = cellKey(point);
    if (!set.has(key)) {
      set.add(key);
      cells.push(point);
    }
  }
  return { guard, cells, set };
}
export function createProtection(config) {
  if (!config) return null;
  const groups = Object.fromEntries(SIDES.map(side => [side, buildGroup(side, config[side])]));
  return groups;
}
export const protectionEnabled = state => Boolean(state.protection);
export function canEnter(state, player, point) {
  const protection = state.protection;
  if (!protection) return true;
  const key = cellKey(point);
  const foeSide = player.side === 'home' ? 'away' : 'home';
  if (protection[foeSide].set.has(key)) return false;
  const own = protection[player.side];
  if (own.set.has(key) && own.guard !== player.id) return false;
  return true;
}
export function cellProtection(state, point) {
  if (!state.protection) return null;
  const key = cellKey(point);
  if (state.protection.home.set.has(key)) return 'home';
  if (state.protection.away.set.has(key)) return 'away';
  return null;
}
export const guardOf = (state, side) => state.protection?.[side]?.guard ?? null;
