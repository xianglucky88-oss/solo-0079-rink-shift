import { WIDTH } from './rules.js';
import { player } from './roster.js';

// 延迟吹罚（advantage）档：
// 守方一次原本合法的贴身抢球（poke），若撞上位于持球人自己进攻半场、且已护球的
// 持球人，记一次犯规并开启至多两个有效动作的试行；试行失败则吹回犯规一步刚结束时
// 的场面，试行期间被撤回的走位/体力/比分/用步一律不带入重开后的比赛。

export const DELAY_TRIAL_ACTIONS = 2;
// 球场共 11 列（x=0..10），中线落在 x=5；题目约定中线不算进攻半场。
export const MIDLINE_X = (WIDTH - 1) / 2;

export function delayEnabled(state) {
  return state?.delayWhistle === true
    || state?.delayedWhistle === true
    || state?.delay === true;
}

// 持球人所处的“自己进攻半场”：主队攻 x=10（x>5），客队攻 x=0（x<5），x=5 为中线。
export function inAttackingHalf(p) {
  if (!p) return false;
  return p.side === 'home' ? p.x > MIDLINE_X : p.x < MIDLINE_X;
}

// 仅在没有进行中的试行时，同样的抢球才可能新挂一次延迟吹罚；
// 试行中再发生同款抢球，check.js 会走原护球规则（protected）。
export function delayFoulHit(state, attacker, carrier) {
  return delayEnabled(state)
    && state.trial === null
    && carrier.guarded === true
    && inAttackingHalf(carrier);
}

const clonePlayers = players => players.map(p => ({ ...p }));
const cloneBall = ball => ball
  ? { holder: ball.holder ?? null, loose: ball.loose ? { ...ball.loose } : null }
  : null;

function takeSnapshot(state) {
  // 犯规这一步已经 advance（计时、入记录、换边），快照就是“犯规一步刚结束”的场面。
  return {
    clock: state.clock,
    active: state.active,
    status: state.status,
    score: { ...state.score },
    players: clonePlayers(state.players),
    ball: cloneBall(state.ball),
    log: state.log.slice(),
  };
}

function nextRecordId(state) {
  return `delay-${(state.delayRecords?.length ?? 0) + 1}`;
}

function tagLatestLog(state, tag) {
  const entry = state.log[state.log.length - 1];
  if (entry) Object.assign(entry, tag);
}

export function openTrial(state, result) {
  const id = nextRecordId(state);
  const trial = {
    id,
    side: result.fouledSide,          // 受犯队
    foulActor: result.tackler,        // 抢球的守方队员
    foulCarrier: result.carrier,      // 被犯的原持球人
    foulClock: state.clock,           // 犯规步号（照样计时）
    used: 0,                          // 受犯队已消耗的有效动作数
    max: DELAY_TRIAL_ACTIONS,
    events: [],                       // 试行每一步的完整经过（撤回后仍留档）
    snapshot: takeSnapshot(state),
  };
  state.trial = trial;
  tagLatestLog(state, { trialId: id, foul: true });
  return trial;
}

function archiveRecord(state, trial, outcome, reason) {
  const record = {
    id: trial.id,
    mode: 'delay-whistle',
    outcome,                        // goal | rollback | final-foul
    reason,                         // goal | possession | two-actions | steps | final-step-foul
    side: trial.side,
    foulClock: trial.foulClock,
    foulActor: trial.foulActor,
    foulCarrier: trial.foulCarrier,
    used: trial.used,
    max: trial.max,
    events: trial.events.map(event => ({ ...event })),
  };
  state.delayRecords = state.delayRecords ?? [];
  state.delayRecords.push(record);
  return record;
}

function confirmGoal(state, trial) {
  archiveRecord(state, trial, 'goal', 'goal');
  state.trial = null;
  // 结论标记：不是动作步，不推进时钟，只在正式记录里留下“进球成立”的结论。
  state.log.push({
    clock: state.clock, code: 'trial-goal', conclusion: true,
    trialId: trial.id, reason: 'goal', side: trial.side, used: trial.used,
  });
}

function rollbackToFoul(state, trial, reason) {
  const snap = trial.snapshot;
  const record = archiveRecord(state, trial, 'rollback', reason);
  record.restoredClock = snap.clock;
  record.restoredActive = snap.active;
  // 撤回试行期间的全部走位、体力、比分与用步，恢复到犯规一步刚结束时。
  state.clock = snap.clock;
  state.active = snap.active;
  state.status = snap.status;
  state.score = { ...snap.score };
  state.players = clonePlayers(snap.players);
  state.ball = cloneBall(snap.ball);
  state.log = snap.log.slice();
  state.trial = null;
  state.log.push({
    clock: state.clock, code: 'trial-rollback', conclusion: true,
    trialId: trial.id, reason, side: trial.side, used: trial.used,
  });
}

function fouledSideHoldsBall(state, side) {
  const holder = player(state, state.ball?.holder);
  return Boolean(holder && holder.side === side);
}

// 每个成功执行（已计时）的动作之后调用；无效指令在 action.play 中提前抛错，
// 不会走到这里，因此不消耗试行机会。
export function settleDelay(state, actor, result) {
  if (!delayEnabled(state)) return;

  const trial = state.trial;
  if (!trial) {
    if (result?.code !== 'foul') return;
    if (state.status === 'finished') {
      // 犯规动作本身已用完最后一步：直接结算终场，不能开启试行。
      const id = nextRecordId(state);
      state.delayRecords = state.delayRecords ?? [];
      state.delayRecords.push({
        id, mode: 'delay-whistle', outcome: 'final-foul', reason: 'final-step-foul',
        side: result.fouledSide, foulClock: state.clock,
        foulActor: result.tackler, foulCarrier: result.carrier,
        used: 0, max: DELAY_TRIAL_ACTIONS, events: [],
      });
      state.log.push({
        clock: state.clock, code: 'foul-final', conclusion: true,
        trialId: id, reason: 'final-step-foul', side: result.fouledSide,
      });
    } else {
      openTrial(state, result);
    }
    return;
  }

  // 试行进行中：留档这一步并在正式动作记录上挂试行标记（吹回时随快照一起撤掉）。
  trial.events.push({ clock: state.clock, actor: actor.id, side: actor.side, ...result });
  tagLatestLog(state, { trialId: trial.id });

  // 1) 受犯队在试行中进球：进球与此前试行经过全部正式，原规则已在 shoot 内开球。
  if (result.code === 'goal' && actor.side === trial.side) {
    confirmGoal(state, trial);
    return;
  }

  // 2) 先失去控球（被断、被拦截、被封堵、扑救成无人球等）：立即吹回。
  if (!fouledSideHoldsBall(state, trial.side)) {
    rollbackToFoul(state, trial, 'possession');
    return;
  }

  // 3) 受犯队每完成一个有效动作计一次，最多两个；打完仍未进即吹回。
  if (actor.side === trial.side) {
    trial.used += 1;
    if (trial.used >= trial.max) {
      rollbackToFoul(state, trial, 'two-actions');
      return;
    }
  }

  // 4) 剩余比赛步数用完仍没进（含终场步做的是非进球动作）：吹回并退还用步。
  if (state.status === 'finished') {
    rollbackToFoul(state, trial, 'steps');
  }
}

export function trialSummary(state) {
  const trial = state.trial;
  if (!trial) return null;
  return {
    id: trial.id, side: trial.side, used: trial.used, max: trial.max,
    foulClock: trial.foulClock, foulActor: trial.foulActor, foulCarrier: trial.foulCarrier,
    events: trial.events.map(event => ({ ...event })),
  };
}
