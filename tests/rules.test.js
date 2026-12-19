// rules.js 테스트. tests.html에서 실행한다.
import * as R from '../js/rules.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${msg}\n  기대: ${e}\n  실제: ${a}`);
}
function ok(cond, msg = '조건 실패') { if (!cond) throw new Error(msg); }
function throws(fn, msg = '예외가 나야 함') {
  try { fn(); } catch { return; }
  throw new Error(msg);
}

const sq = (id, color, x, y) => ({ id, color, shape: 'square', x, y });
const ci = (id, color, x, y) => ({ id, color, shape: 'circle', x, y });

/** 이동 단계 상태를 직접 만든다. */
function S({ pieces, walls = [], turn = 'blue', phase = 'move' }) {
  return { phase, turn, pieces, walls, placeIndex: 4, moved: null, skipped: null, result: null };
}
const cells = list => list.map(c => `${c.x},${c.y}`).sort();
const xy = (...pairs) => pairs.map(([x, y]) => `${x},${y}`).sort();

/** 칸 (x,y)를 둘러싼 벽 4개 (테두리 쪽은 제외) */
function boxWalls(x, y) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (R.inBoard(x + dx, y + dy)) out.push(R.edgeKey(x, y, x + dx, y + dy));
  }
  return out;
}

// ---------- 시작과 배치 ----------

test('새 게임: 원형 말 시작 위치', () => {
  const g = R.newGame();
  eq(g.pieces.filter(p => p.color === 'blue').map(p => [p.x, p.y]), [[2, 2], [6, 6]]);
  eq(g.pieces.filter(p => p.color === 'red').map(p => [p.x, p.y]), [[2, 6], [6, 2]]);
  eq(g.phase, 'place');
  eq(g.turn, 'blue');
});

test('사각 말 배치 순서: 파랑 → 빨강 → 빨강 → 파랑, 그 뒤 파랑 첫 턴', () => {
  let g = R.newGame();
  const turns = [];
  for (const [x, y] of [[4, 4], [4, 5], [4, 3], [3, 4]]) {
    turns.push(g.turn);
    g = R.placeSquare(g, x, y);
  }
  eq(turns, ['blue', 'red', 'red', 'blue']);
  eq(g.phase, 'move');
  eq(g.turn, 'blue');
  eq(g.pieces.filter(p => p.shape === 'square').map(p => p.color), ['blue', 'red', 'red', 'blue']);
});

test('배치: 말이 있는 칸에는 놓을 수 없음', () => {
  const g = R.newGame();
  throws(() => R.placeSquare(g, 2, 2));
  eq(R.legalPlacements(g).length, 49 - 4);
});

// ---------- 원형 말 ----------

test('원형 말 (2,2): 주변 8칸', () => {
  const g = S({ pieces: [ci('a', 'blue', 2, 2)] });
  eq(cells(R.legalMoves(g, 'a')), xy([1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]));
});

test('원형 말 (1,1): 판 안의 3칸만', () => {
  const g = S({ pieces: [ci('a', 'blue', 1, 1)] });
  eq(cells(R.legalMoves(g, 'a')), xy([1, 2], [2, 1], [2, 2]));
});

test('원형 말: 대각선 두 경로가 모두 막히면 갈 수 없음', () => {
  // (4,4) → (5,5): 가로먼저는 (5,4) 경유, 세로먼저는 (4,5) 경유
  const g = S({
    pieces: [ci('a', 'blue', 4, 4)],
    walls: ['v:4,4', 'h:4,4'], // (4,4)-(5,4), (4,4)-(4,5)
  });
  ok(!R.legalMoves(g, 'a').some(m => m.x === 5 && m.y === 5));
});

test('원형 말: 대각선 한 경로만 열려도 갈 수 있음 (말로 막힘)', () => {
  const g = S({ pieces: [ci('a', 'blue', 4, 4), sq('b', 'red', 5, 4)] });
  ok(R.legalMoves(g, 'a').some(m => m.x === 5 && m.y === 5), '세로먼저 경로로 가능해야 함');
  const g2 = S({ pieces: [ci('a', 'blue', 4, 4), sq('b', 'red', 5, 4), sq('c', 'red', 4, 5)] });
  ok(!R.legalMoves(g2, 'a').some(m => m.x === 5 && m.y === 5), '두 경로 모두 말로 막힘');
});

test('원형 말: 대각선 경로의 두 번째 변이 막혀도 그 경로는 닫힘', () => {
  // 가로먼저: (4,4)-(5,4) 열림, (5,4)-(5,5) 막힘 / 세로먼저: (4,4)-(4,5) 막힘
  const g = S({ pieces: [ci('a', 'blue', 4, 4)], walls: ['h:5,4', 'h:4,4'] });
  ok(!R.legalMoves(g, 'a').some(m => m.x === 5 && m.y === 5));
  const g2 = S({ pieces: [ci('a', 'blue', 4, 4)], walls: ['h:5,4'] });
  ok(R.legalMoves(g2, 'a').some(m => m.x === 5 && m.y === 5));
});

test('원형 말: 상하좌우 벽이 있으면 그 방향 불가', () => {
  const g = S({ pieces: [ci('a', 'blue', 4, 4)], walls: ['v:4,4'] });
  ok(!R.legalMoves(g, 'a').some(m => m.x === 5 && m.y === 4));
});

// ---------- 사각 말 ----------

test('사각 말: 상하좌우 1~2칸 직진', () => {
  const g = S({ pieces: [sq('a', 'blue', 4, 4)] });
  eq(cells(R.legalMoves(g, 'a')), xy([5, 4], [6, 4], [3, 4], [2, 4], [4, 5], [4, 6], [4, 3], [4, 2]));
});

test('사각 말: 가장자리에서는 판 안만', () => {
  const g = S({ pieces: [sq('a', 'blue', 1, 1)] });
  eq(cells(R.legalMoves(g, 'a')), xy([2, 1], [3, 1], [1, 2], [1, 3]));
});

test('사각 말: 중간 칸에 말이 있으면 넘어갈 수 없음', () => {
  const g = S({ pieces: [sq('a', 'blue', 4, 4), ci('b', 'blue', 5, 4)] });
  const m = cells(R.legalMoves(g, 'a'));
  ok(!m.includes('5,4') && !m.includes('6,4'));
});

test('사각 말: 두 번째 변에 벽이 있으면 1칸만', () => {
  const g = S({ pieces: [sq('a', 'blue', 4, 4)], walls: ['v:5,4'] });
  const m = cells(R.legalMoves(g, 'a'));
  ok(m.includes('5,4') && !m.includes('6,4'));
});

test('사각 말: 대각선 이동 없음', () => {
  const g = S({ pieces: [sq('a', 'blue', 4, 4)] });
  ok(!cells(R.legalMoves(g, 'a')).includes('5,5'));
});

// ---------- 턴 진행과 벽 ----------

test('이동 후 벽: 멈춘 칸의 빈 변만, 테두리 불가', () => {
  let g = S({ pieces: [sq('a', 'blue', 1, 3), ci('r', 'red', 7, 7)] });
  g = R.applyMove(g, 'a', 1, 1);
  eq(g.phase, 'wall');
  eq(R.legalWalls(g).sort(), ['h:1,1', 'v:1,1']);
  throws(() => R.placeWall(g, 'h:2,1'));
  g = R.placeWall(g, 'v:1,1');
  ok(g.walls.includes('v:1,1'));
  eq(g.turn, 'red');
});

test('이미 벽이 있는 변에는 세울 수 없음', () => {
  let g = S({ pieces: [sq('a', 'blue', 4, 2), ci('r', 'red', 7, 7)], walls: ['v:4,4'] });
  g = R.applyMove(g, 'a', 4, 4);
  ok(!R.legalWalls(g).includes('v:4,4'));
});

test('남의 말, 갈 수 없는 칸은 이동 불가', () => {
  const g = S({ pieces: [sq('a', 'blue', 4, 4), sq('b', 'red', 1, 1)] });
  throws(() => R.applyMove(g, 'b', 1, 2));
  throws(() => R.applyMove(g, 'a', 5, 5));
});

test('이동 취소: 원래 칸으로 돌아가고 벽은 그대로', () => {
  let g = S({ pieces: [sq('a', 'blue', 4, 4), ci('r', 'red', 7, 7)] });
  g = R.undoMove(R.applyMove(g, 'a', 4, 6));
  eq(g.phase, 'move');
  eq([g.pieces[0].x, g.pieces[0].y], [4, 4]);
  eq(g.walls, []);
});

test('차례 건너뛰기: 상대가 못 움직이면 내가 계속 둔다', () => {
  // 빨강 말 (1,1)을 가둔다: (1,2)는 파랑 말, (2,1)과 (2,2)도 막는다.
  let g = S({
    pieces: [
      ci('r', 'red', 1, 1),
      sq('b1', 'blue', 1, 2), sq('b2', 'blue', 2, 1), sq('b3', 'blue', 2, 2),
      sq('b4', 'blue', 5, 5),
    ],
  });
  ok(R.movablePieces(g, 'red').length === 0);
  g = R.placeWall(R.applyMove(g, 'b4', 5, 6), 'h:5,6');
  eq(g.phase, 'move');
  eq(g.turn, 'blue');
  eq(g.skipped, 'red');
});

// ---------- 종료와 점수 ----------

test('구역 계산: 벽 없으면 49칸 하나', () => {
  const r = R.regions([]);
  eq(r.length, 1);
  eq(r[0].length, 49);
});

test('종료 조건 1: 모든 구역이 한 색이면 끝, 구역 칸 수가 점수', () => {
  // x=1 열과 나머지를 가르는 벽(v:1,1..v:1,7) 중 마지막 하나만 남긴 상태
  const walls = [1, 2, 3, 4, 5, 6].map(y => `v:1,${y}`);
  let g = S({
    pieces: [sq('b', 'blue', 1, 5), ci('r', 'red', 5, 5)],
    walls,
  });
  g = R.applyMove(g, 'b', 1, 7);
  g = R.placeWall(g, 'v:1,7');
  eq(g.phase, 'over');
  eq([g.result.blue, g.result.red], [7, 42]);
  eq(g.result.winner, 'red');
});

test('종료 안 됨: 섞인 구역이 남아 있으면 계속', () => {
  let g = S({ pieces: [sq('b', 'blue', 1, 5), ci('r', 'red', 5, 5)] });
  g = R.placeWall(R.applyMove(g, 'b', 1, 7), 'v:1,7');
  eq(g.phase, 'move');
  eq(g.turn, 'red');
});

test('종료 조건 2: 둘 다 움직일 수 없으면 끝, 섞인 구역은 말 칸 1점씩', () => {
  // 1행 (1,1)~(4,1)을 위쪽 벽으로 막고, 말로 가득 채운다. (5,1) 쪽은 벽으로 닫는다.
  const walls = ['h:1,1', 'h:2,1', 'h:3,1', 'h:4,1', 'v:4,1'];
  const pieces = [
    sq('b1', 'blue', 1, 1), sq('r1', 'red', 2, 1), sq('b2', 'blue', 3, 1), sq('r2', 'red', 4, 1),
  ];
  const g = S({ pieces, walls });
  eq(R.movablePieces(g, 'blue').length, 0);
  eq(R.movablePieces(g, 'red').length, 0);
  const s = R.score(g);
  eq([s.blue, s.red], [2, 2]);
  eq(s.winner, 'draw');
});

test('종료 조건 2는 벽 세운 직후 확인된다', () => {
  // 파랑 사각 말이 마지막 빈칸 (4,1)로 들어가 벽을 세우면 모두 못 움직인다.
  const walls = ['h:1,1', 'h:2,1', 'h:3,1', 'h:4,1'];
  let g = S({
    pieces: [sq('b1', 'blue', 1, 1), sq('r1', 'red', 2, 1), sq('b2', 'blue', 3, 1), sq('bm', 'blue', 5, 1)],
    walls,
  });
  g = R.applyMove(g, 'bm', 4, 1);
  g = R.placeWall(g, 'v:4,1');
  eq(g.phase, 'over');
  eq([g.result.blue, g.result.red], [3, 1]);
  eq(g.result.winner, 'blue');
});

test('점수: 한 구역에 내 말이 둘이어도 한 번만 센다', () => {
  const walls = [1, 2, 3, 4, 5, 6, 7].map(y => `v:1,${y}`);
  const g = S({
    pieces: [sq('b1', 'blue', 1, 1), sq('b2', 'blue', 1, 2), ci('r', 'red', 5, 5)],
    walls,
  });
  const s = R.score(g);
  eq([s.blue, s.red], [7, 42]);
});

test('점수: 말 없는 구역은 아무의 점수도 아님', () => {
  const walls = boxWalls(4, 4);
  const g = S({ pieces: [sq('b', 'blue', 1, 1)], walls });
  const s = R.score(g);
  eq([s.blue, s.red], [48, 0]);
});

test('동점: 가장 큰 구역이 큰 쪽이 승리', () => {
  // 파랑: 4칸 구역 하나 = 4점 / 빨강: 2칸 구역 둘 = 4점, 나머지 41칸은 빈 구역
  // 행 y=1을 위쪽으로 막고, 세로 벽으로 [1..4] [5..6] 나누고 (7,1)은 빈 구역.
  // 빨강 두 번째 구역은 (1,7),(2,7).
  const walls = [
    'h:1,1', 'h:2,1', 'h:3,1', 'h:4,1', 'h:5,1', 'h:6,1', 'h:7,1',
    'v:4,1', 'v:6,1',
    'h:1,6', 'h:2,6', 'v:2,7',
  ];
  const g = S({
    pieces: [sq('b', 'blue', 1, 1), sq('r1', 'red', 5, 1), sq('r2', 'red', 1, 7)],
    walls,
  });
  const s = R.score(g);
  eq([s.blue, s.red, s.blueBest, s.redBest], [4, 4, 4, 2]);
  ok(s.tieBreak);
  eq(s.winner, 'blue');
});

test('동점이고 가장 큰 구역도 같으면 무승부', () => {
  const walls = ['h:1,1', 'h:2,1', 'h:3,1', 'h:4,1', 'h:5,1', 'h:6,1', 'h:7,1', 'v:3,1', 'v:6,1'];
  const g = S({ pieces: [sq('b', 'blue', 1, 1), sq('r', 'red', 4, 1)], walls });
  const s = R.score(g);
  eq([s.blue, s.red], [3, 3]);
  eq(s.winner, 'draw');
});

// ---------- 실행 ----------

export function runAll() {
  const results = [];
  for (const t of tests) {
    try { t.fn(); results.push({ name: t.name, pass: true }); }
    catch (e) { results.push({ name: t.name, pass: false, error: e.message }); }
  }
  return results;
}
