import { MAX_ENERGY } from './rules.js';
import { slotGroup } from './formation.js';

// 每队三名候补，分别覆盖中路和两个边路位置；cooling 为还需等待本队完成的有效行动数。
export function bench(side) {
  return [
    { id: `${side}-4`, side, x: null, y: null, energy: MAX_ENERGY, guarded: false, onFloor: false, slot: null, groups: [slotGroup(0)], cooldown: 0 },
    { id: `${side}-5`, side, x: null, y: null, energy: MAX_ENERGY, guarded: false, onFloor: false, slot: null, groups: [slotGroup(1)], cooldown: 0 },
    { id: `${side}-6`, side, x: null, y: null, energy: MAX_ENERGY, guarded: false, onFloor: false, slot: null, groups: [slotGroup(2)], cooldown: 0 }
  ];
}

// 资格：在板凳上、冷却已结束，且能顶该换班口对应的位置分组。
export function eligibleReserve(state, side, group) {
  return state.players
    .filter(p => p.side === side && !p.onFloor && p.cooldown === 0 && p.groups.includes(group))
    .sort((a, b) => b.energy - a.energy || a.id.localeCompare(b.id))[0] ?? null;
}

// 每次有效行动后：本队所有队员冷却减一（最低为 0），换班当次行动不计入该队员自己的等待。
export function tickCooldown(state, side) {
  for (const p of state.players) {
    if (p.side === side && p.cooldown > 0) p.cooldown -= 1;
  }
}
