import { WIDTH } from './rules.js';
export const attackX = side => side === 'home' ? WIDTH - 1 : 0;
export const validAim = aim => Number.isInteger(aim) && aim >= 2 && aim <= 4;
export const goalPoint = (side, aim) => ({ x: attackX(side), y: aim });
