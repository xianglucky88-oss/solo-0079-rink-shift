import { WIDTH } from './rules.js';
import { distance, neighbors } from './points.js';
import { team, other } from './roster.js';
import { holds } from './ball.js';

// 中线列：x < MID_LINE 是主队己方半场，x > MID_LINE 是客队己方半场。
export const MID_LINE = (WIDTH - 1) / 2;

// 某队的进攻半场列集合（不含中线本身）。
export function inAttackHalf(side, point) {
  return side === 'home' ? point.x > MID_LINE : point.x < MID_LINE;
}

export function clearanceEnabled(state) {
  return state.training?.clearance === true;
}

export function pendingClearance(state, side) {
  return state.clearance?.side === side ? state.clearance : null;
}

export function isFlagged(state, side, id) {
  const episode = pendingClearance(state, side);
  return Boolean(episode && episode.flagged.includes(id));
}

export function enableClearance(state) {
  state.training = { ...(state.training ?? {}), clearance: true };
}

export function disableClearance(state) {
  if (state.training) state.training.clearance = false;
  state.clearance = null;
}

function beginEpisode(state, side, flagged) {
  state.clearance = { side, flagged: flagged.map(p => p.id), awayMoves: 0 };
}

// 动作执行前：还有人没退完时，进攻半场的射门、以及传给进攻半场队友的请求一律拒绝。
// 拒绝时直接抛错，动作不会落盘，因此球、体力和时钟都不变。
export function clearAction(state, command) {
  if (!clearanceEnabled(state)) return;
  const episode = state.clearance;
  if (!episode || episode.side !== command.side || episode.flagged.length === 0) return;
  if (command.kind === 'shoot') throw Error('清空练习：队员退出中线前不能在进攻半场射门');
  if (command.kind === 'pass') {
    const target = state.players.find(p => p.id === command.target);
    if (target && target.side === command.side && inAttackHalf(command.side, target)) {
      throw Error('清空练习：队员退出中线前不能把球传给进攻半场的队友');
    }
  }
}

function holder(state) {
  return state.ball.holder ? state.players.find(p => p.id === state.ball.holder) ?? null : null;
}

function cancelEpisode(state) {
  state.clearance = null;
}

// 动作执行后：登记本次限制、解除已退队员、在球回半场/无主/被对方控制时取消限制。
// 对方的普通动作（移动、护球等）不影响本队限制；但无主球或球权易主会取消当前限制。
export function trackClearance(state, command, before) {
  if (!clearanceEnabled(state)) return;
  const side = command.side;
  const carrier = holder(state);

  // 全局取消条件：球变成无主球，或被对方实际控制。这两条对任意一方的动作都生效，
  // 例如客队持球被主队捅掉时，由主队动作触发也能取消客队限制。
  if (state.ball.loose || (state.clearance && carrier && carrier.side !== state.clearance.side)) {
    cancelEpisode(state);
    return;
  }

  const episode = state.clearance && state.clearance.side === side ? state.clearance : null;

  // 客队待清空期间的每次本队移动都计入三次移动预算（连续退线移动不能重复领取预算）。
  // 预算在限制解除之前记账，因此完成清空的最后一步也占用预算。
  if (episode && command.kind === 'move') {
    episode.awayMoves++;
  }

  // 已有限制：登记名单中的人实际退到中线或己方半场即解除，之后再进也不重挂。
  if (episode) {
    episode.flagged = episode.flagged.filter(id => {
      const p = state.players.find(q => q.id === id);
      return p && inAttackHalf(side, p);
    });
    if (episode.flagged.length === 0 || (carrier && !inAttackHalf(side, carrier))) {
      cancelEpisode(state);
      return;
    }
  }

  // 新限制：球由中线或己方半场被本队实际控制带入、传入进攻半场。
  // 受截的传球只认实际球权和落点，因此这里只在动作后仍是本队持球时登记。
  if (!episode && carrier && carrier.side === side
    && inAttackHalf(side, carrier) && !inAttackHalf(side, before.ball)) {
    const flagged = team(state, side).filter(p => inAttackHalf(side, p));
    if (flagged.length) beginEpisode(state, side, flagged);
  }
}

// 对手（非本队）是否占据某格。
function occupied(state, point, ownIds) {
  return state.players.some(p => !ownIds.has(p.id) && p.x === point.x && p.y === point.y);
}

function moveCost(state, p) {
  const pressured = team(state, other(p.side)).some(q => q.energy > 0 && distance(q, p) <= 1);
  return holds(state, p) && pressured ? 2 : 1;
}

// 在当前占格和体力下，搜索三次本队合法移动内让所有登记队员退出进攻半场的走法。
// 对手占格视为静态阻挡；对手改变占格或球权后会从新盘面重新调用本函数。
export function clearanceMove(state, budget = 3) {
  const episode = pendingClearance(state, 'away');
  if (!episode || episode.flagged.length === 0) return null;
  const side = 'away';
  const own = team(state, side);
  const ownIds = new Set(own.map(p => p.id));
  const start = {
    positions: Object.fromEntries(own.map(p => [p.id, { x: p.x, y: p.y }])),
    energy: Object.fromEntries(own.map(p => [p.id, p.energy])),
    holderId: state.ball.holder && ownIds.has(state.ball.holder) ? state.ball.holder : null,
    depth: 0,
    path: []
  };
  // 按已用移动数分层展开（Dijkstra/BFS），保证最先找到的是步数最少的清空方案，
  // 不会因为先枚举某个队员而把它的深层分支排到其他队员的第一步之前。
  // 每层独立去重：同一站位经不同移动数到达是不同盘面（剩余预算不同），不能跨层剪枝。
  const layers = [[start]];
  for (let depth = 0; depth <= budget; depth++) {
    const seen = new Set();
    for (const node of layers[depth] ?? []) {
      const key = JSON.stringify([node.positions, node.energy, node.holderId]);
      if (seen.has(key)) continue;
      seen.add(key);
      const stillInside = episode.flagged.filter(id => inAttackHalf(side, node.positions[id]));
      if (stillInside.length === 0) return node.path[0] ?? null;
      if (depth === budget) continue;
      const nextLayer = layers[depth + 1] ?? (layers[depth + 1] = []);
      for (const p of own) {
        const here = node.positions[p.id];
        const cost = holdsAt(node, p.id)
          ? (team(state, other(side)).some(q => q.energy > 0 && distance(q, here) <= 1) ? 2 : 1)
          : 1;
        if (node.energy[p.id] < cost) continue;
        const choices = neighbors(here)
          .filter(point => !Object.values(node.positions).some(q => q.x === point.x && q.y === point.y))
          .filter(point => !occupied(state, point, ownIds));
        for (const point of choices.sort((a, b) => (a.x - b.x) || (a.y - b.y))) {
          const positions = { ...node.positions, [p.id]: point };
          const energy = { ...node.energy, [p.id]: node.energy[p.id] - cost };
          nextLayer.push({
            positions,
            energy,
            holderId: node.holderId === p.id ? p.id : node.holderId,
            depth: depth + 1,
            path: [...node.path, { player: p.id, kind: 'move', point, cost }]
          });
        }
      }
    }
  }
  return null;
}

function holdsAt(node, id) {
  return node.holderId === id;
}

// 搜索不到三次内的清空走法时，朝中线做一次最近的合法退线移动，保证不会沿旧走法撞占用格。
export function fallbackClearanceMove(state) {
  const episode = pendingClearance(state, 'away');
  if (!episode) return null;
  const side = 'away';
  const own = team(state, side);
  const ownIds = new Set(own.map(p => p.id));
  let best = null;
  for (const p of own) {
    const cost = moveCost(state, p);
    if (p.energy < cost) continue;
    for (const point of neighbors(p)) {
      if (occupied(state, point, ownIds)) continue;
      // 客队退向中线意味着 x 增大，进步越大越优先。
      const candidate = { player: p.id, kind: 'move', point, cost, progress: point.x - p.x };
      if (!best || candidate.progress > best.progress
        || (candidate.progress === best.progress
          && (candidate.point.y - best.point.y || candidate.player.localeCompare(best.player) < 0))) {
        best = candidate;
      }
    }
  }
  return best;
}
