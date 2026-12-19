// 시작점: 화면 전환과 게임 상태 보관. 규칙 판단은 rules.js에 맡긴다.
import {
  newGame, placeSquare, legalPlacements, legalMoves, movablePieces,
  applyMove, undoMove, placeWall, legalWalls, pieceAt,
} from './rules.js';
import { createUI } from './ui.js';

const startScreen = document.getElementById('start');
const gameScreen = document.getElementById('game');

let state = null;
const view = { bottom: 'blue', selected: null, lastWall: null };

const ui = createUI({
  onCell(x, y) {
    if (state.phase === 'place') {
      if (legalPlacements(state).some(c => c.x === x && c.y === y)) {
        update(placeSquare(state, x, y));
      }
      return;
    }

    if (state.phase === 'move') {
      const p = pieceAt(state, x, y);
      if (p && p.color === state.turn) {
        const canMove = movablePieces(state, state.turn).some(q => q.id === p.id);
        view.selected = canMove && view.selected !== p.id ? p.id : null;
        return draw();
      }
      if (view.selected && legalMoves(state, view.selected).some(m => m.x === x && m.y === y)) {
        const id = view.selected;
        view.selected = null;
        return update(applyMove(state, id, x, y));
      }
      view.selected = null;
      return draw();
    }

    if (state.phase === 'wall') {
      // 방금 움직인 말을 다시 누르면 이동 취소
      const p = pieceAt(state, x, y);
      if (p && p.id === state.moved.pieceId) cancelMove();
    }
  },

  onWall(key) {
    if (state.phase !== 'wall' || !legalWalls(state).includes(key)) return;
    view.lastWall = { key, color: state.turn };
    update(placeWall(state, key));
  },

  onCancelMove: cancelMove,

  onRestart() {
    startGame(view.bottom);
  },

  onQuit() {
    if (state.phase !== 'over' && !confirm('게임을 그만하고 처음 화면으로 갈까요?')) return;
    gameScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
  },
});

function cancelMove() {
  if (state.phase !== 'wall') return;
  const id = state.moved.pieceId;
  state = undoMove(state);
  view.selected = id;
  draw();
}

function update(next) {
  state = next;
  draw();
}

function draw() {
  ui.render(state, view);
}

function startGame(bottomColor) {
  view.bottom = bottomColor;
  view.selected = null;
  view.lastWall = null;
  state = newGame();
  startScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  draw();
}

for (const btn of document.querySelectorAll('.pick-btn')) {
  btn.addEventListener('click', () => startGame(btn.dataset.color));
}
