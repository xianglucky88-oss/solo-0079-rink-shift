import { WIDTH, HEIGHT } from '../game/rules.js';
import { occupant } from '../game/roster.js';
import { holds } from '../game/ball.js';
import { same } from '../game/points.js';
import { cellProtection, guardOf } from '../game/protect.js';
import { name } from './labels.js';
export function paintBoard(board, state, selected, choose) {
  const squares = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const point = { x, y };
    const p = occupant(state, point);
    const ball = p ? holds(state, p) : state.ball.loose && same(state.ball.loose, point);
    const zone = cellProtection(state, point);
    const guardHere = p && guardOf(state, p.side) === p.id;
    const square = document.createElement('button');
    square.className = ['square', p?.side, p?.id === selected && 'selected', ball && 'ball',
      (x === 0 || x === WIDTH - 1) && y >= 2 && y <= 4 && 'net',
      zone && `protect ${zone}`].filter(Boolean).join(' ');
    square.textContent = p ? p.id.at(-1) : ball ? '●' : '';
    square.setAttribute('aria-label', p ? name(p.id) + (ball ? '，持球' : '') + (guardHere ? '，护门' : '') : `${x + 1} 列 ${y + 1} 排`);
    square.disabled = state.status === 'finished' || x === 0 || x === WIDTH - 1;
    square.onclick = () => choose(point, p);
    squares.push(square);
  }
  board.replaceChildren(...squares);
}
