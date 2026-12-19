// 벽바둑2 규칙 (2인용). DOM을 전혀 모르는 순수 함수 모음.
// 상태는 바꾸지 않고, 바뀐 새 상태를 돌려준다.
//
// 좌표: (x,y) 1~7, 왼쪽 아래 칸이 (1,1). x는 오른쪽, y는 위쪽으로 커진다.
// 벽 키: "h:x,y" = (x,y)와 (x,y+1) 사이의 변
//        "v:x,y" = (x,y)와 (x+1,y) 사이의 변
// 판 바깥 테두리는 저장하지 않고 범위 검사로 막는다.

export const SIZE = 7;
export const COLORS = ['blue', 'red'];
export const PLACE_ORDER = ['blue', 'red', 'red', 'blue'];

const CIRCLE_START = {
  blue: [[2, 2], [6, 6]],
  red: [[2, 6], [6, 2]],
};

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function other(color) {
  return color === 'blue' ? 'red' : 'blue';
}

export function inBoard(x, y) {
  return x >= 1 && x <= SIZE && y >= 1 && y <= SIZE;
}

/** 인접한 두 칸 사이 변의 키. 인접하지 않으면 null. */
export function edgeKey(ax, ay, bx, by) {
  if (ax === bx && Math.abs(ay - by) === 1) return `h:${ax},${Math.min(ay, by)}`;
  if (ay === by && Math.abs(ax - bx) === 1) return `v:${Math.min(ax, bx)},${ay}`;
  return null;
}

/** 두 인접 칸 사이가 막혔는가 (벽 또는 판 바깥). */
export function isBlocked(walls, ax, ay, bx, by) {
  if (!inBoard(ax, ay) || !inBoard(bx, by)) return true;
  return walls.includes(edgeKey(ax, ay, bx, by));
}

/** (x,y) 칸에서 벽을 세울 수 있는 빈 변들의 키. */
export function freeEdges(walls, x, y) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (!isBlocked(walls, x, y, nx, ny)) out.push(edgeKey(x, y, nx, ny));
  }
  return out;
}

export function pieceAt(state, x, y) {
  return state.pieces.find(p => p.x === x && p.y === y) || null;
}

function isEmpty(state, x, y) {
  return inBoard(x, y) && !pieceAt(state, x, y);
}

export function newGame() {
  const pieces = [];
  for (const color of COLORS) {
    CIRCLE_START[color].forEach(([x, y], i) => {
      pieces.push({ id: `${color}-c${i}`, color, shape: 'circle', x, y });
    });
  }
  return {
    phase: 'place',   // 'place' | 'move' | 'wall' | 'over'
    turn: PLACE_ORDER[0],
    pieces,
    walls: [],
    placeIndex: 0,
    moved: null,      // { pieceId, from: {x,y} } : 이동했고 벽을 기다리는 중
    skipped: null,    // 방금 차례가 건너뛰어진 색
    result: null,
  };
}

// ---------- 사각 말 배치 ----------

export function legalPlacements(state) {
  if (state.phase !== 'place') return [];
  const out = [];
  for (let y = 1; y <= SIZE; y++)
    for (let x = 1; x <= SIZE; x++)
      if (isEmpty(state, x, y)) out.push({ x, y });
  return out;
}

export function placeSquare(state, x, y) {
  if (state.phase !== 'place') throw new Error('배치 단계가 아닙니다');
  if (!isEmpty(state, x, y)) throw new Error('빈칸에만 놓을 수 있습니다');
  const color = PLACE_ORDER[state.placeIndex];
  const n = state.pieces.filter(p => p.color === color && p.shape === 'square').length;
  const pieces = [...state.pieces, { id: `${color}-s${n}`, color, shape: 'square', x, y }];
  const placeIndex = state.placeIndex + 1;
  const next = { ...state, pieces, placeIndex };
  if (placeIndex < PLACE_ORDER.length) {
    return { ...next, turn: PLACE_ORDER[placeIndex] };
  }
  // 배치 끝: 파랑이 첫 턴.
  return startTurn({ ...next, phase: 'move' }, 'blue');
}

// ---------- 이동 ----------

/** 말 하나가 갈 수 있는 칸 목록 [{x,y}]. */
export function legalMoves(state, pieceId) {
  const p = state.pieces.find(q => q.id === pieceId);
  if (!p) return [];
  const { walls } = state;
  const cand = [];

  if (p.shape === 'square') {
    for (const [dx, dy] of DIRS) {
      let cx = p.x, cy = p.y;
      for (let step = 1; step <= 2; step++) {
        const nx = cx + dx, ny = cy + dy;
        if (isBlocked(walls, cx, cy, nx, ny) || !isEmpty(state, nx, ny)) break;
        cand.push({ x: nx, y: ny });
        cx = nx; cy = ny;
      }
    }
  } else {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const tx = p.x + dx, ty = p.y + dy;
        if (!isEmpty(state, tx, ty)) continue;
        if (dx === 0 || dy === 0) {
          if (!isBlocked(walls, p.x, p.y, tx, ty)) cand.push({ x: tx, y: ty });
        } else {
          // 가로 먼저: (p.x+dx, p.y) 경유 / 세로 먼저: (p.x, p.y+dy) 경유
          const viaOpen = (mx, my) =>
            isEmpty(state, mx, my) &&
            !isBlocked(walls, p.x, p.y, mx, my) &&
            !isBlocked(walls, mx, my, tx, ty);
          if (viaOpen(tx, p.y) || viaOpen(p.x, ty)) cand.push({ x: tx, y: ty });
        }
      }
    }
  }
  // 도착 칸에 세울 빈 변이 없으면 그 칸으로는 갈 수 없다.
  return cand.filter(c => freeEdges(walls, c.x, c.y).length > 0);
}

/** 해당 색에서 움직일 수 있는 말들. */
export function movablePieces(state, color) {
  return state.pieces.filter(p => p.color === color && legalMoves(state, p.id).length > 0);
}

export function applyMove(state, pieceId, x, y) {
  if (state.phase !== 'move') throw new Error('이동 단계가 아닙니다');
  const p = state.pieces.find(q => q.id === pieceId);
  if (!p || p.color !== state.turn) throw new Error('내 말이 아닙니다');
  if (!legalMoves(state, pieceId).some(m => m.x === x && m.y === y)) {
    throw new Error('갈 수 없는 칸입니다');
  }
  return {
    ...state,
    phase: 'wall',
    pieces: state.pieces.map(q => (q.id === pieceId ? { ...q, x, y } : q)),
    moved: { pieceId, from: { x: p.x, y: p.y } },
    skipped: null,
  };
}

/** 벽을 세우기 전에 이동을 취소한다. */
export function undoMove(state) {
  if (state.phase !== 'wall') return state;
  const { pieceId, from } = state.moved;
  return {
    ...state,
    phase: 'move',
    pieces: state.pieces.map(q => (q.id === pieceId ? { ...q, x: from.x, y: from.y } : q)),
    moved: null,
  };
}

// ---------- 벽 ----------

/** 지금 세울 수 있는 벽 키 목록 (움직인 말의 칸의 빈 변). */
export function legalWalls(state) {
  if (state.phase !== 'wall') return [];
  const p = state.pieces.find(q => q.id === state.moved.pieceId);
  return freeEdges(state.walls, p.x, p.y);
}

export function placeWall(state, key) {
  if (state.phase !== 'wall') throw new Error('벽 단계가 아닙니다');
  if (!legalWalls(state).includes(key)) throw new Error('세울 수 없는 변입니다');
  const next = { ...state, walls: [...state.walls, key], moved: null, phase: 'move' };

  // 종료 확인 (벽을 세운 직후)
  if (allRegionsSeparated(next) || noOneCanMove(next)) {
    return { ...next, phase: 'over', skipped: null, result: score(next) };
  }
  return startTurn(next, other(state.turn));
}

/** color의 차례를 시작한다. 움직일 말이 없으면 자동으로 건너뛴다. */
function startTurn(state, color) {
  if (movablePieces(state, color).length > 0) {
    return { ...state, turn: color, skipped: null };
  }
  const opp = other(color);
  if (movablePieces(state, opp).length > 0) {
    return { ...state, turn: opp, skipped: color };
  }
  return { ...state, phase: 'over', skipped: null, result: score(state) };
}

function noOneCanMove(state) {
  return COLORS.every(c => movablePieces(state, c).length === 0);
}

// ---------- 구역과 점수 ----------

/** 벽과 테두리로 나뉜 구역들. 각 구역은 [{x,y}] 칸 목록. */
export function regions(walls) {
  const seen = new Set();
  const out = [];
  for (let y = 1; y <= SIZE; y++) {
    for (let x = 1; x <= SIZE; x++) {
      if (seen.has(`${x},${y}`)) continue;
      const cells = [];
      const stack = [[x, y]];
      seen.add(`${x},${y}`);
      while (stack.length) {
        const [cx, cy] = stack.pop();
        cells.push({ x: cx, y: cy });
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          const k = `${nx},${ny}`;
          if (seen.has(k) || isBlocked(walls, cx, cy, nx, ny)) continue;
          seen.add(k);
          stack.push([nx, ny]);
        }
      }
      out.push(cells);
    }
  }
  return out;
}

/** 각 구역 + 그 안의 말 색 정보. owner: 'blue'|'red'|'mixed'|null */
export function regionInfo(state) {
  return regions(state.walls).map(cells => {
    const inside = state.pieces.filter(p => cells.some(c => c.x === p.x && c.y === p.y));
    const colors = new Set(inside.map(p => p.color));
    let owner = null;
    if (colors.size === 1) owner = [...colors][0];
    else if (colors.size === 2) owner = 'mixed';
    return { cells, pieces: inside, owner };
  });
}

function allRegionsSeparated(state) {
  return regionInfo(state).every(r => r.owner !== 'mixed');
}

/**
 * 점수 계산.
 * - 한 색만 있는 구역: 칸 수 전체가 그 색 점수
 * - 두 색이 섞인 구역: 각 말이 선 칸 1점씩 (크기 1짜리 구역으로 취급)
 * - 동점이면 점수에 들어간 가장 큰 구역 크기 비교, 그것도 같으면 무승부
 */
export function score(state) {
  const pts = { blue: 0, red: 0 };
  const best = { blue: 0, red: 0 };
  for (const r of regionInfo(state)) {
    if (r.owner === 'blue' || r.owner === 'red') {
      pts[r.owner] += r.cells.length;
      best[r.owner] = Math.max(best[r.owner], r.cells.length);
    } else if (r.owner === 'mixed') {
      for (const p of r.pieces) {
        pts[p.color] += 1;
        best[p.color] = Math.max(best[p.color], 1);
      }
    }
  }
  let winner = 'draw';
  if (pts.blue !== pts.red) winner = pts.blue > pts.red ? 'blue' : 'red';
  else if (best.blue !== best.red) winner = best.blue > best.red ? 'blue' : 'red';
  return {
    blue: pts.blue, red: pts.red,
    blueBest: best.blue, redBest: best.red,
    tieBreak: pts.blue === pts.red,
    winner,
  };
}

/** 게임 중 표시용: 한 색만 남은(확정된) 구역의 칸 수 합. */
export function securedScore(state) {
  const pts = { blue: 0, red: 0 };
  for (const r of regionInfo(state)) {
    if (r.owner === 'blue' || r.owner === 'red') pts[r.owner] += r.cells.length;
  }
  return pts;
}
