import { same } from './points.js';

// 每队两个换班口：核心口只接中路组，翼侧口只接边路组，两队镜像布置在各自攻击端。
export const GATES = {
  home: [
    { id: 'home-gate-core', side: 'home', group: 'core', x: 9, y: 3 },
    { id: 'home-gate-wing', side: 'home', group: 'wing', x: 9, y: 6 }
  ],
  away: [
    { id: 'away-gate-core', side: 'away', group: 'core', x: 1, y: 3 },
    { id: 'away-gate-wing', side: 'away', group: 'wing', x: 1, y: 0 }
  ]
};

export const gatesOf = side => GATES[side];

export function findGate(side, point) {
  return GATES[side].find(g => same(g, point)) ?? null;
}
