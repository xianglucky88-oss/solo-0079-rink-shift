import { team } from './roster.js';
import { same, neighbors, distance } from './points.js';

const key = point => `${point.x},${point.y}`;
const byId = (a, b) => a.id.localeCompare(b.id);

// 防守人到目标主队球员四个相邻格中某个可达格的最短走位。
// 其他队员所在格一律不可穿；已经相邻（自身格就是对手相邻格）算零步。
// neighbors 的返回顺序固定为西、东、北、南，BFS 同层并列时由此给出固定路径。
export function guardRoute(state, defender, mark) {
  if (distance(defender, mark) === 1) return { distance: 0, path: [] };
  const blocked = new Set(state.players.filter(p => p.id !== defender.id).map(key));
  const goals = neighbors(mark).filter(point => !blocked.has(key(point)));
  if (goals.length === 0) return null;
  const startKey = key(defender);
  const previous = new Map([[startKey, null]]);
  const queue = [defender];
  let reached = null;
  while (queue.length > 0) {
    const current = queue.shift();
    if (goals.some(point => same(point, current))) { reached = current; break; }
    for (const next of neighbors(current)) {
      const nextKey = key(next);
      if (blocked.has(nextKey) || previous.has(nextKey)) continue;
      previous.set(nextKey, current);
      queue.push(next);
    }
  }
  if (!reached) return null;
  const path = [];
  let cursor = reached;
  while (key(cursor) !== startKey) {
    path.unshift(cursor);
    cursor = previous.get(key(cursor));
  }
  return { distance: path.length, path };
}

// 全部有体力客队队员对三名主队球员的可达性矩阵，供战报与验收核对。
export function guardMatrix(state) {
  const defenders = team(state, 'away').filter(p => p.energy > 0).sort(byId);
  const homes = team(state, 'home').sort(byId);
  return Object.fromEntries(defenders.map(defender => [
    defender.id,
    Object.fromEntries(homes.map(home => [home.id, guardRoute(state, defender, home)]))
  ]));
}

function changesAgainst(previous, assignment) {
  if (!previous) return 0;
  const last = new Map(previous.map(pair => [pair.home, pair.away]));
  let changes = 0;
  for (const [home, away] of assignment.entries()) {
    if ((last.get(home) ?? null) !== (away ?? null)) changes++;
  }
  return changes;
}

// 每次按当前占格重新穷举所有一对一配对（允许主队球员空配对）。
// 择优顺序：配对人数最多 → 最远盯防距离最短 → 距离总和最少 →
// 相对上一次客队实际防守动作的换人最少（首次不计）→ 固定字典顺序。
export function markingPlan(state, previous) {
  const defenders = team(state, 'away').filter(p => p.energy > 0).sort(byId);
  const homes = team(state, 'home').sort(byId);
  const routes = new Map(defenders.map(defender => [
    defender.id,
    new Map(homes.map(home => [home.id, guardRoute(state, defender, home)]))
  ]));
  const candidates = [];
  const assignment = new Map(homes.map(home => [home.id, null]));
  const visit = homeIndex => {
    if (homeIndex === homes.length) {
      const entries = [];
      let maxDistance = 0;
      let totalDistance = 0;
      for (const home of homes) {
        const awayId = assignment.get(home.id);
        if (!awayId) continue;
        const route = routes.get(awayId).get(home.id);
        entries.push({ home: home.id, away: awayId, distance: route.distance, path: route.path });
        maxDistance = Math.max(maxDistance, route.distance);
        totalDistance += route.distance;
      }
      const pairs = homes.map(home => ({ home: home.id, away: assignment.get(home.id) }));
      candidates.push({
        entries: entries.sort((a, b) => a.away.localeCompare(b.away)),
        count: entries.length,
        maxDistance,
        totalDistance,
        changes: changesAgainst(previous, pairs),
        signature: JSON.stringify(pairs.map(pair => pair.away)),
        pairs
      });
      return;
    }
    const home = homes[homeIndex];
    visit(homeIndex + 1);
    for (const defender of defenders) {
      if ([...assignment.values()].includes(defender.id)) continue;
      if (!routes.get(defender.id).get(home.id)) continue;
      assignment.set(home.id, defender.id);
      visit(homeIndex + 1);
      assignment.set(home.id, null);
    }
  };
  visit(0);
  candidates.sort((a, b) =>
    b.count - a.count ||
    a.maxDistance - b.maxDistance ||
    a.totalDistance - b.totalDistance ||
    a.changes - b.changes ||
    a.signature.localeCompare(b.signature)
  );
  return candidates[0];
}
