import { WIDTH, HEIGHT } from '../game/rules.js';
import { occupant } from '../game/roster.js';
import { holds } from '../game/ball.js';
import { same } from '../game/points.js';
import { isFlagged, MID_LINE } from '../game/clearance.js';
import { name } from './labels.js';
export function paintBoard(board, state, selected, choose) {
  const squares = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const p = occupant(state, { x, y });
    const ball = p ? holds(state, p) : state.ball.loose && same(state.ball.loose, { x, y });
    const flagged = p && (isFlagged(state, 'home', p.id) || isFlagged(state, 'away', p.id));
    const square = document.createElement('button');
    square.className = ['square', p?.side, p?.id === selected && 'selected', ball && 'ball', (x === 0 || x === WIDTH - 1) && y >= 2 && y <= 4 && 'net', x === MID_LINE && 'midline', flagged && 'flagged'].filter(Boolean).join(' ');
    square.textContent = p ? p.id.at(-1) : ball ? '●' : '';
    square.setAttribute('aria-label', p ? name(p.id) + (ball ? '，持球' : '') + (flagged ? '，待退出' : '') : `${x + 1} 列 ${y + 1} 排`);
    square.disabled = state.status === 'finished' || x === 0 || x === WIDTH - 1;
    square.onclick = () => choose({ x, y }, p);
    squares.push(square);
  }
  board.replaceChildren(...squares);
}
