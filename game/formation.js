import { MAX_ENERGY, WIDTH } from './rules.js';

// 三个场上位置（slot 0 为中圈开球位）：0 中路核心，1/2 两翼。
export const lanes = [[3, 3], [4, 1], [4, 5]];

export const slotGroup = slot => slot === 0 ? 'core' : 'wing';

export function lanePoint(side, slot) {
  const [x, y] = lanes[slot];
  return { x: side === 'home' ? x : WIDTH - 1 - x, y };
}

export function formation(side) {
  return lanes.map(([x, y], slot) => ({
    id: `${side}-${slot + 1}`,
    side,
    x: side === 'home' ? x : WIDTH - 1 - x,
    y,
    energy: MAX_ENERGY,
    guarded: false,
    onFloor: true,
    slot,
    groups: [slotGroup(slot)],
    cooldown: 0
  }));
}
