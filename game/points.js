import { WIDTH, HEIGHT } from './rules.js';
export const same = (a, b) => a.x === b.x && a.y === b.y;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inside = ({ x, y } = {}) => Number.isInteger(x) && Number.isInteger(y) && x > 0 && x < WIDTH - 1 && y >= 0 && y < HEIGHT;
export const neighbors = ({ x, y }) => [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }].filter(inside);
