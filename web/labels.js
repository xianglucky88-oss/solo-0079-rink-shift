export const names = {
  move: '滑步', pass: '传球', intercept: '断传', block: '封堵', save: '扑救', goal: '得分',
  shift: '换班', guard: '护球', poke: '拦球', protected: '护球挡住拦截', steal: '断球',
  foul: '延迟犯规', 'trial-goal': '试行进球成立', 'trial-rollback': '吹回犯规后场面', 'foul-final': '终场犯规·直接结算',
};
export function name(id) { return `${id.startsWith('home') ? '主队' : '客队'} ${id.at(-1)} 号`; }
export function sideName(side) { return side === 'home' ? '主队' : '客队'; }
