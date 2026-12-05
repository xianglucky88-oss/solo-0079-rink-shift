import { WIDTH, HEIGHT } from './rules.js';
function column(x) {
  const cells = [];
  for (let y = 0; y < HEIGHT - 1; y++) cells.push({ x, y });
  return cells;
}
function row(y, side) {
  const cells = [];
  const range = side === 'home' ? [1, 4] : [6, WIDTH - 2];
  for (let x = range[0]; x <= range[1]; x++) cells.push({ x, y });
  return cells;
}
export const TRAINING_PRESETS = {
  edge: {
    label: '护门训练（立柱压开球位，追球绕边）',
    config: {
      home: { guard: 'home-1', cells: column(3) },
      away: { guard: 'away-1', cells: column(WIDTH - 4) }
    }
  },
  row: {
    label: '护门训练（横排护格）',
    config: {
      home: { guard: 'home-1', cells: row(3, 'home') },
      away: { guard: 'away-1', cells: row(3, 'away') }
    }
  }
};
