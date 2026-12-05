import { newMatch } from '../game/match.js';
import { play } from '../game/action.js';
import { rivalAction } from '../game/rival.js';
import { player } from '../game/roster.js';
import { trackClearance, enableClearance, pendingClearance, inAttackHalf } from '../game/clearance.js';
import { faceoff } from '../game/faceoff.js';

const checks = [];
function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
}
function throws(name, fn, fragment) {
  try { fn(); check(name, false, '操作未被拒绝'); }
  catch (error) { check(name, error.message.includes(fragment), error.message); }
}
function make(setup = {}) {
  const s = newMatch();
  if (setup.players) for (const [id, patch] of Object.entries(setup.players)) {
    Object.assign(player(s, id), patch);
  }
  if (setup.holder) s.ball = { holder: setup.holder, loose: null };
  if (setup.loose) s.ball = { holder: null, loose: setup.loose };
  return s;
}
const asSide = (s, id) => { s.active = player(s, id).side; return s; };
const aiPlay = (s, command) => play(asSide(s, command.player), command);
const move = (s, id, point) => play(asSide(s, id), { player: id, kind: 'move', point });
const pass = (s, id, target) => play(asSide(s, id), { player: id, kind: 'pass', target });
const shoot = (s, id, aim) => play(asSide(s, id), { player: id, kind: 'shoot', aim });
const guard = (s, id) => play(asSide(s, id), { player: id, kind: 'guard' });
const flaggedOf = s => pendingClearance(s, s.clearance?.side)?.flagged ?? null;
const occupied = (s, point) => s.players.some(p => p.x === point.x && p.y === point.y);
const farHome = { 'home-1': { x: 8, y: 3 }, 'home-2': { x: 8, y: 1 }, 'home-3': { x: 8, y: 5 } };

// 1. 普通训练（练习关闭）不受这套规则影响：持球过线不登记、进攻半场射门不被清空规则拒绝。
{
  const s = make({ players: { 'home-1': { x: 5, y: 3 } }, holder: 'home-1' });
  move(s, 'home-1', { x: 6, y: 3 });
  check('普通训练：过线不登记清空', s.clearance === null);
  let rejectedByClearance = false;
  try { shoot(s, 'home-1', 3); } catch (e) { rejectedByClearance = e.message.includes('清空练习'); }
  check('普通训练：射门不受清空规则拦截', rejectedByClearance === false);
}

// 2. 主队：超前传球与射门被拒、实际退出、重入不挂名、退传照常、清空后进攻恢复。
{
  const s = make({
    players: {
      'home-1': { x: 4, y: 3 }, 'home-2': { x: 7, y: 1 }, 'home-3': { x: 7, y: 5 },
      'away-1': { x: 9, y: 3 }, 'away-2': { x: 8, y: 1 }, 'away-3': { x: 8, y: 5 }
    },
    holder: 'home-1'
  });
  enableClearance(s);
  move(s, 'home-1', { x: 5, y: 3 });
  move(s, 'home-1', { x: 6, y: 3 });
  check('主队：带入进攻半场登记三名在场队员', JSON.stringify(flaggedOf(s)) === JSON.stringify(['home-1', 'home-2', 'home-3']), JSON.stringify(flaggedOf(s)));

  const clockBefore = s.clock;
  const energyBefore = player(s, 'home-1').energy;
  const ballBefore = s.ball.holder;
  throws('主队：待清空时射门被拒', () => shoot(s, 'home-1', 3), '不能在进攻半场射门');
  throws('主队：传给进攻半场队友被拒', () => pass(s, 'home-1', 'home-2'), '不能把球传给进攻半场');
  check('主队：拒绝后时钟不变', s.clock === clockBefore);
  check('主队：拒绝后体力不变', player(s, 'home-1').energy === energyBefore);
  check('主队：拒绝后球权不变', s.ball.holder === ballBefore);

  // 退传照常：把 home-3 放到中线，回传不被拒绝，球回中线即取消限制。
  player(s, 'home-3').x = 5;
  pass(s, 'home-1', 'home-3');
  check('主队：退传照常且限制取消（球回中线）', s.clearance === null);

  // 重新建立限制，验证实际退出与重入不挂名。
  s.ball = { holder: 'home-1', loose: null };
  player(s, 'home-1').x = 5; player(s, 'home-3').x = 7;
  move(s, 'home-1', { x: 6, y: 3 });
  check('主队：第二次限制重新登记三人', flaggedOf(s)?.length === 3);
  move(s, 'home-2', { x: 6, y: 1 });
  move(s, 'home-2', { x: 5, y: 1 });
  check('主队：实际退到中线即解除', !flaggedOf(s).includes('home-2'));
  move(s, 'home-2', { x: 6, y: 1 });
  check('主队：解除后再进不重挂', !flaggedOf(s).includes('home-2'));

  // 清空其余登记队员，限制结束后射门请求重新被比赛规则受理。
  move(s, 'home-3', { x: 6, y: 5 });
  move(s, 'home-3', { x: 5, y: 5 });
  move(s, 'home-1', { x: 5, y: 3 });
  check('主队：持球队员退回中线后限制取消', s.clearance === null);
  let blockedByClearance = false;
  try { shoot(s, 'home-1', 3); } catch (e) { blockedByClearance = e.message.includes('清空练习'); }
  check('主队：清空后射门不再被清空规则拒绝', blockedByClearance === false);
}

// 3. 客队：一人一步可退、另一人两步且第一步可贴近持球队员；对手先保持退路。
{
  const s = make({
    players: {
      'away-1': { x: 4, y: 3 }, 'away-2': { x: 3, y: 2 }, 'away-3': { x: 4, y: 4 },
      ...farHome
    },
    holder: 'away-1'
  });
  enableClearance(s);
  // 持球人在 (4,3)，登记两名无球接应队员：away-3 一步可退，away-2 需两步。
  s.clearance = { side: 'away', flagged: ['away-2', 'away-3'], awayMoves: 0 };
  check('客队：away-3 (4,4) 一步即可退到中线 (5,4)', player(s, 'away-3').x === 4 && player(s, 'away-3').y === 4);
  check('客队：away-2 (3,2) 需两步，第一步 (4,2) 可贴近持球队员 (4,3)', player(s, 'away-2').x === 3);

  const first = rivalAction(s);
  check('客队：存在三次内清空走法并立即执行退线移动', first.kind === 'move', JSON.stringify(first));
  check('客队：第一步即 away-2 贴近持球人到 (4,2)', first.player === 'away-2' && first.point.x === 4 && first.point.y === 2, JSON.stringify(first));
  const movesBefore = pendingClearance(s, 'away')?.awayMoves ?? 0;
  aiPlay(s, first);
  check('客队：第一步退线移动占用一次预算', s.clearance === null || pendingClearance(s, 'away')?.awayMoves === movesBefore + 1);

  // 对手先保持退路：主队做原地护球，不改变占格。
  guard(s, 'home-1');
  const second = rivalAction(s);
  aiPlay(s, second);
  check('客队：交替行动后第二次移动，预算记 2 或已清空', s.clearance === null || pendingClearance(s, 'away').awayMoves === 2);
  if (pendingClearance(s, 'away')) {
    guard(s, 'home-1');
    aiPlay(s, rivalAction(s));
  }
  check('客队：三次本队移动内全部解除', s.clearance === null);
}

// 4. 客队：对手插步阻挡后从新盘面重新判断，不能沿旧走法走到占用格，也不能替仍在半场的人确认退出。
{
  const s = make({
    players: {
      'away-1': { x: 4, y: 3 }, 'away-2': { x: 3, y: 2 }, 'away-3': { x: 4, y: 4 },
      'home-1': { x: 8, y: 3 }, 'home-2': { x: 7, y: 2 }, 'home-3': { x: 7, y: 4 }
    },
    holder: 'away-1'
  });
  enableClearance(s);
  s.clearance = { side: 'away', flagged: ['away-2', 'away-3'], awayMoves: 0 };
  check('客队阻挡：限制已建立', flaggedOf(s).includes('away-2') && flaggedOf(s).includes('away-3'));
  const cmd = rivalAction(s);
  check('客队阻挡：自动走法落点不撞当前占用格', cmd.kind !== 'move' || !occupied(s, cmd.point), JSON.stringify(cmd));
  aiPlay(s, cmd);
  check('客队阻挡：连续退线移动累计预算（不重复领取）', s.clearance === null || pendingClearance(s, 'away').awayMoves === 1);

  // 对手插步：堵住 away-2 的退线出口 (5,2)，从新盘面重新判断。
  player(s, 'home-2').x = 5; player(s, 'home-2').y = 2;
  const replanned = rivalAction(s);
  check('客队阻挡：重判后不选被占用的 (5,2)', !(replanned.point?.x === 5 && replanned.point?.y === 2), JSON.stringify(replanned));
  check('客队阻挡：重判走法落点仍为空格', replanned.kind !== 'move' || !occupied(s, replanned.point));
  // 仍在进攻半场的人不会被代替确认：限制名单只随实际站位变化。
  const stillInside = flaggedOf(s)?.filter(id => inAttackHalf('away', player(s, id)));
  check('客队阻挡：未实际退出的队员仍在名单', Array.isArray(stillInside) && stillInside.length > 0);
}

// 5. 受截的传球只认实际球权和落点：被对方断下时不登记本队限制。
{
  const s = make({
    players: {
      'home-1': { x: 5, y: 3 }, 'home-2': { x: 8, y: 3 },
      'away-2': { x: 6, y: 3, energy: 5, guarded: true }
    },
    holder: 'home-1'
  });
  enableClearance(s);
  const result = pass(s, 'home-1', 'home-2');
  check('受截传球：结果为断传 intercept', result.code === 'intercept', result.code);
  check('受截传球：球权归对方', s.ball.holder === 'away-2');
  check('受截传球：不登记主队清空限制', s.clearance === null);
}

// 6. 球变成无主球即取消本次限制。
{
  const s = make({ players: { 'home-1': { x: 5, y: 3 }, 'home-2': { x: 7, y: 1 } }, holder: 'home-1' });
  enableClearance(s);
  move(s, 'home-1', { x: 6, y: 3 });
  check('无主球：限制已建立', s.clearance !== null);
  s.ball = { holder: null, loose: { x: 6, y: 3 } };
  trackClearance(s, { side: 'home', kind: 'move' }, { ball: { x: 5, y: 3 } });
  check('无主球：追踪后限制取消', s.clearance === null);
}

// 7. 进球重摆不继承限制，但练习开关保留。
{
  const s = make({ players: { 'home-1': { x: 8, y: 4 } }, holder: 'home-1' });
  enableClearance(s);
  s.clearance = { side: 'home', flagged: ['home-2'], awayMoves: 0 };
  faceoff(s, 'away');
  check('进球重摆：清空限制不继承', s.clearance === null);
  check('进球重摆：练习开关仍保留', s.training.clearance === true);
}

// 8. 持球退回中线/己方半场立即取消限制。
{
  const s = make({ players: { 'home-1': { x: 5, y: 3 }, 'home-2': { x: 7, y: 1 } }, holder: 'home-1' });
  enableClearance(s);
  move(s, 'home-1', { x: 6, y: 3 });
  check('回半场：限制已建立', s.clearance !== null);
  move(s, 'home-1', { x: 5, y: 3 });
  check('回半场：持球退到中线立即取消', s.clearance === null);
}

// 9. 球被对方实际控制即取消限制。
{
  const s = make({ players: { 'home-1': { x: 5, y: 3 } }, holder: 'home-1' });
  enableClearance(s);
  move(s, 'home-1', { x: 6, y: 3 });
  check('对方控制：限制已建立', s.clearance !== null);
  s.ball = { holder: 'away-1', loose: null };
  trackClearance(s, { side: 'home', kind: 'move' }, { ball: { x: 5, y: 3 } });
  check('对方控制：限制取消', s.clearance === null);
}

// 10. 对方的普通动作（护球、移动）不取消本队限制；只有无主球或球权易主才取消。
{
  const s = make({
    players: {
      'away-1': { x: 4, y: 3 }, 'away-2': { x: 3, y: 2 }, 'away-3': { x: 4, y: 4 },
      ...farHome
    },
    holder: 'away-1'
  });
  enableClearance(s);
  s.clearance = { side: 'away', flagged: ['away-2', 'away-3'], awayMoves: 0 };
  // 主队在自己回合护球，不应取消客队的待清空状态。
  guard(s, 'home-1');
  check('对方普通动作：客队限制保留', pendingClearance(s, 'away') !== null);
  // 主队捅球造成球权易主，应取消客队限制。home-1 贴到持球人相邻格 (5,3)。
  Object.assign(player(s, 'home-1'), { x: 5, y: 3, energy: 5 });
  s.active = 'home';
  play(s, { player: 'home-1', kind: 'poke' });
  check('球权易主：客队限制取消', s.clearance === null);
}

let failed = 0;
for (const c of checks) {
  if (!c.ok) failed++;
  console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok ? '' : `  —— ${c.detail}`}`);
}
console.log(`\n${checks.length - failed}/${checks.length} 项通过`);
process.exit(failed ? 1 : 0);
