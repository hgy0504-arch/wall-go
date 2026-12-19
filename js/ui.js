// 화면 그리기와 터치 입력. 상태를 바꾸지 않고, 입력은 handlers로 넘긴다.
import {
  SIZE, PLACE_ORDER, other, legalPlacements, legalMoves, movablePieces,
  legalWalls, regionInfo, securedScore,
} from './rules.js';

const C = 100; // 칸 하나의 SVG 크기
const NAME = { blue: '파랑', red: '빨강' };

/** style.css의 색 변수 값 (SVG 속성에는 var()를 쓸 수 없어서) */
const V = name =>
  getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

const cx = x => (x - 1) * C;          // 칸 왼쪽 SVG x
const cy = y => (SIZE - y) * C;       // 칸 위쪽 SVG y (y가 위로 커지므로 뒤집음)
const centerX = x => cx(x) + C / 2;
const centerY = y => cy(y) + C / 2;

/** 벽 키 → 선분 양 끝 [x1,y1,x2,y2] */
function edgeLine(key) {
  const [kind, rest] = key.split(':');
  const [x, y] = rest.split(',').map(Number);
  if (kind === 'h') return [cx(x), cy(y), cx(x) + C, cy(y)];
  return [cx(x) + C, cy(y), cx(x) + C, cy(y) + C];
}

/** 벽 후보 터치 영역: 변을 대각선으로 하는 마름모 (양쪽 칸 중심까지) */
function edgeHitPolygon(key) {
  const [x1, y1, x2, y2] = edgeLine(key);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const h = C / 2;
  const pts = y1 === y2
    ? [[x1, y1], [mx, my - h], [x2, y2], [mx, my + h]]
    : [[x1, y1], [mx + h, my], [x2, y2], [mx - h, my]];
  return pts.map(p => p.join(',')).join(' ');
}

export function createUI(handlers) {
  const svg = document.getElementById('board');
  const panels = {
    top: document.getElementById('panel-top'),
    bottom: document.getElementById('panel-bottom'),
  };

  svg.addEventListener('click', e => {
    const wall = e.target.closest('[data-wall]');
    if (wall) return handlers.onWall(wall.dataset.wall);
    const cell = e.target.closest('[data-cell]');
    if (cell) {
      const [x, y] = cell.dataset.cell.split(',').map(Number);
      handlers.onCell(x, y);
    }
  });

  for (const el of Object.values(panels)) {
    el.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'cancel') handlers.onCancelMove();
      else if (act === 'restart') handlers.onRestart();
      else if (act === 'quit') handlers.onQuit();
    });
  }

  function render(state, view) {
    renderBoard(svg, state, view);
    renderPanel(panels.bottom, view.bottom, state, view, true);
    renderPanel(panels.top, other(view.bottom), state, view, false);
  }

  return { render };
}

// ---------- 판 ----------

function renderBoard(svg, state, view) {
  const parts = [];
  const color = state.turn;

  // 바탕과 격자
  parts.push(`<rect x="0" y="0" width="${SIZE * C}" height="${SIZE * C}" rx="6" fill="${V("board")}"/>`);

  // 한 색만 남은 구역은 옅게 칠한다 (벽은 사라지지 않으므로 확정 구역)
  for (const r of regionInfo(state)) {
    if (r.owner !== 'blue' && r.owner !== 'red') continue;
    for (const c of r.cells) {
      parts.push(`<rect x="${cx(c.x)}" y="${cy(c.y)}" width="${C}" height="${C}" fill="${V(r.owner + "-soft")}"/>`);
    }
  }

  for (let i = 1; i < SIZE; i++) {
    parts.push(`<line x1="${i * C}" y1="0" x2="${i * C}" y2="${SIZE * C}" stroke="${V("grid")}" stroke-width="2"/>`);
    parts.push(`<line x1="0" y1="${i * C}" x2="${SIZE * C}" y2="${i * C}" stroke="${V("grid")}" stroke-width="2"/>`);
  }

  // 터치용 칸
  for (let y = 1; y <= SIZE; y++)
    for (let x = 1; x <= SIZE; x++)
      parts.push(`<rect class="cell" data-cell="${x},${y}" x="${cx(x)}" y="${cy(y)}" width="${C}" height="${C}"/>`);

  // 놓을 수 있는 칸 / 갈 수 있는 칸 표시
  if (state.phase === 'place') {
    const placer = PLACE_ORDER[state.placeIndex];
    for (const c of legalPlacements(state)) {
      parts.push(`<rect class="hint" x="${centerX(c.x) - 14}" y="${centerY(c.y) - 14}" width="28" height="28" rx="4" fill="${V(placer)}" opacity="0.28"/>`);
    }
  } else if (state.phase === 'move') {
    if (view.selected) {
      for (const m of legalMoves(state, view.selected)) {
        parts.push(`<circle class="hint" cx="${centerX(m.x)}" cy="${centerY(m.y)}" r="16" fill="${V(color)}" opacity="0.55"/>`);
      }
    } else {
      // 움직일 수 있는 내 말에 고리 표시
      for (const p of movablePieces(state, color)) {
        parts.push(`<circle class="hint" cx="${centerX(p.x)}" cy="${centerY(p.y)}" r="45" fill="none" stroke="${V(color)}" stroke-width="4" stroke-dasharray="8 8" opacity="0.8"/>`);
      }
    }
  } else if (state.phase === 'wall') {
    const { from } = state.moved;
    parts.push(`<rect class="hint" x="${cx(from.x) + 8}" y="${cy(from.y) + 8}" width="${C - 16}" height="${C - 16}" rx="10" fill="none" stroke="${V(color)}" stroke-width="3" stroke-dasharray="6 6" opacity="0.6"/>`);
  }

  // 테두리
  parts.push(`<rect x="0" y="0" width="${SIZE * C}" height="${SIZE * C}" rx="6" fill="none" stroke="${V("wall")}" stroke-width="12"/>`);

  // 세운 벽
  for (const key of state.walls) {
    const [x1, y1, x2, y2] = edgeLine(key);
    const last = view.lastWall && view.lastWall.key === key;
    const stroke = last ? V(view.lastWall.color) : V("wall");
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="13" stroke-linecap="round"/>`);
  }

  // 말
  for (const p of state.pieces) {
    const sel = p.id === view.selected || (state.moved && state.moved.pieceId === p.id);
    const stroke = sel ? '#fff' : 'rgba(0,0,0,0.35)';
    const sw = sel ? 6 : 3;
    const fill = V(p.color);
    if (p.shape === 'square') {
      parts.push(`<rect class="piece" x="${centerX(p.x) - 31}" y="${centerY(p.y) - 31}" width="62" height="62" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    } else {
      parts.push(`<circle class="piece" cx="${centerX(p.x)}" cy="${centerY(p.y)}" r="33" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    }
  }

  // 벽 후보 (말 위에 그려서 터치가 잘 되게)
  if (state.phase === 'wall') {
    for (const key of legalWalls(state)) {
      const [x1, y1, x2, y2] = edgeLine(key);
      parts.push(`<line class="cand" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${V(color)}" stroke-width="13" stroke-linecap="round" stroke-dasharray="18 12"/>`);
      parts.push(`<polygon class="wallhit" data-wall="${key}" points="${edgeHitPolygon(key)}"/>`);
    }
  }

  svg.innerHTML = parts.join('');
}

// ---------- 패널 ----------

function renderPanel(el, color, state, view, isBottom) {
  const active = state.phase !== 'over' && state.turn === color;
  el.className = `panel ${isBottom ? 'bottom' : 'top'} ${color}${active ? ' active' : ''}${state.phase === 'over' ? ' over' : ''}`;

  let scoreHtml;
  if (state.phase === 'over') {
    scoreHtml = `<span class="score"><b>${state.result[color]}</b>점</span>`;
  } else {
    scoreHtml = `<span class="score">확보 <b>${securedScore(state)[color]}</b>칸</span>`;
  }
  const head = `<div class="panel-head"><span class="chip"></span>${NAME[color]}${color === 'blue' ? ' (선공)' : ''}${scoreHtml}</div>`;

  let msg = '';
  let sub = '';
  const actions = [];

  if (state.phase === 'over') {
    const r = state.result;
    const opp = other(color);
    if (r.winner === 'draw') msg = '<div class="msg big">무승부</div>';
    else if (r.winner === color) msg = '<div class="msg big">승리!</div>';
    else msg = '<div class="msg big">패배</div>';
    sub = `나 ${r[color]}점 · 상대 ${r[opp]}점`;
    if (r.tieBreak) {
      sub += ` · 동점이라 가장 큰 구역 비교: 나 ${r[color + 'Best']}칸, 상대 ${r[opp + 'Best']}칸`;
    }
    actions.push(`<button class="primary ${color}" data-act="restart">다시 하기</button>`);
    actions.push(`<button class="quit" data-act="quit">처음 화면</button>`);
  } else if (state.phase === 'place') {
    const mine = PLACE_ORDER.slice(0, state.placeIndex).filter(c => c === color).length;
    if (active) msg = `<div class="msg">사각 말을 놓을 빈칸을 고르세요 (${mine + 1}/2)</div>`;
    else msg = '<div class="msg">상대가 사각 말을 놓는 중</div>';
  } else if (active) {
    if (state.skipped === other(color)) {
      sub = '상대가 움직일 말이 없어 내가 계속 둡니다';
    }
    if (state.phase === 'move') {
      msg = view.selected
        ? '<div class="msg">갈 칸을 고르세요</div>'
        : '<div class="msg">움직일 말을 고르세요</div>';
    } else {
      msg = '<div class="msg">말이 멈춘 칸의 변 하나에 벽을 세우세요</div>';
      actions.push('<button data-act="cancel">이동 취소</button>');
    }
  } else {
    msg = state.skipped === color
      ? '<div class="msg">움직일 말이 없어 차례를 넘겼습니다</div>'
      : '<div class="msg">상대 차례</div>';
  }

  if (state.phase !== 'over' && isBottom) {
    actions.push('<button class="quit" data-act="quit">그만하기</button>');
  }

  el.innerHTML = head + msg +
    (sub ? `<div class="sub">${sub}</div>` : '') +
    (actions.length ? `<div class="actions">${actions.join('')}</div>` : '');
}
