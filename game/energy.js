export const able = (p, cost) => p.energy >= cost;
export const spend = (p, cost) => { p.energy -= cost; p.guarded = false; };
// 换班不回体力：上场与下场者各自保留当前体力，资格与冷却由 bench/shift 模块负责。
