export const names = { move: '滑步', pass: '传球', intercept: '断传', block: '封堵', save: '扑救', goal: '得分', shift: '换班', guard: '护球', poke: '拦球', protected: '护球挡住拦截', steal: '断球', yield: '让出行动' };
export function name(id) { return `${id.startsWith('home') ? '主队' : '客队'} ${id.at(-1)} 号`; }
