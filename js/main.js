// 시작점: 연결, 화면 전환, 두 폰의 게임 상태 맞추기. 규칙 판단은 rules.js에 맡긴다.
import {
  newGame, other, placeSquare, legalPlacements, legalMoves, movablePieces,
  applyMove, undoMove, placeWall, legalWalls, pieceAt,
} from './rules.js';
import { createUI } from './ui.js';
import { connect } from './net.js';

const ROOM = new URLSearchParams(location.search).get('room') || 'main';
const SAVE_KEY = `wallgo2-session-${ROOM}`;
const SAVE_MAX_AGE = 6 * 60 * 60 * 1000; // 6시간 지난 저장은 버린다

const startScreen = document.getElementById('start');
const gameScreen = document.getElementById('game');
const lobbyMsg = document.getElementById('lobby-msg');
const lobbySub = document.getElementById('lobby-sub');
const pickBox = document.getElementById('pick');

// ---------- 저장 ----------

function store(kind) {
  try { return window[kind]; } catch { return null; }
}
function load(key) {
  try { return JSON.parse(store('localStorage').getItem(key)); } catch { return null; }
}
function save(key, value) {
  try { store('localStorage').setItem(key, JSON.stringify(value)); } catch {}
}

/** 이 기기의 고유 id (어느 색을 맡았는지 기억하는 데 쓴다) */
const CID = (() => {
  let id = load('wallgo2-cid');
  if (!id) {
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    save('wallgo2-cid', id);
  }
  return id;
})();

// ---------- 공유 상태 ----------
// session은 두 폰이 똑같이 가지는 값. 더 최근(updated) 것을 서로 받아들인다.
//   chooser: 먼저 들어와 색을 고른 사람 {cid, color} / state: 게임 상태 / lastWall: 마지막 벽

const EMPTY = { updated: 0, seq: 0, chooser: null, state: null, lastWall: null };
let session = (() => {
  const s = load(SAVE_KEY);
  return s && Date.now() - s.updated < SAVE_MAX_AGE ? s : { ...EMPTY };
})();

let net = { role: null, connected: false, error: null };
let selected = null;

function me() {
  const c = session.chooser;
  if (!c) return null;
  return c.cid === CID ? c.color : other(c.color);
}

function isNewer(a, b) {
  return a.updated > b.updated || (a.updated === b.updated && a.seq > b.seq);
}

/** 내가 바꾼 상태를 저장하고 상대에게 보낸다. */
function commit(changes) {
  session = { ...session, ...changes, seq: session.seq + 1, updated: Date.now() };
  save(SAVE_KEY, session);
  link.send({ type: 'sync', session });
  draw();
}

const link = connect(ROOM, {
  onStatus(s) {
    net = s;
    draw();
  },
  onOpen() {
    link.send({ type: 'sync', session });
  },
  onMessage(msg) {
    if (msg && msg.type === 'sync' && isNewer(msg.session, session)) {
      session = msg.session;
      save(SAVE_KEY, session);
      selected = null;
      draw();
    }
  },
});

// ---------- 입력 ----------

const myTurn = () =>
  net.connected && session.state && session.state.phase !== 'over' && session.state.turn === me();

const ui = createUI({
  onCell(x, y) {
    if (!myTurn()) return;
    const state = session.state;

    if (state.phase === 'place') {
      if (legalPlacements(state).some(c => c.x === x && c.y === y)) {
        commit({ state: placeSquare(state, x, y) });
      }
      return;
    }

    if (state.phase === 'move') {
      const p = pieceAt(state, x, y);
      if (p && p.color === state.turn) {
        const canMove = movablePieces(state, state.turn).some(q => q.id === p.id);
        selected = canMove && selected !== p.id ? p.id : null;
        return draw();
      }
      if (selected && legalMoves(state, selected).some(m => m.x === x && m.y === y)) {
        const id = selected;
        selected = null;
        return commit({ state: applyMove(state, id, x, y) });
      }
      selected = null;
      return draw();
    }

    if (state.phase === 'wall') {
      // 방금 움직인 말을 다시 누르면 이동 취소
      const p = pieceAt(state, x, y);
      if (p && p.id === state.moved.pieceId) cancelMove();
    }
  },

  onWall(key) {
    if (!myTurn()) return;
    const state = session.state;
    if (state.phase !== 'wall' || !legalWalls(state).includes(key)) return;
    commit({ state: placeWall(state, key), lastWall: { key, color: state.turn } });
  },

  onCancelMove: cancelMove,

  onRestart() {
    if (!net.connected) return;
    selected = null;
    commit({ chooser: null, state: null, lastWall: null });
  },

  onShare: shareLink,
});

function cancelMove() {
  if (!myTurn() || session.state.phase !== 'wall') return;
  const id = session.state.moved.pieceId;
  selected = id;
  commit({ state: undoMove(session.state) });
}

function pickColor(color) {
  if (net.role !== 'host' || session.chooser) return;
  selected = null;
  commit({ chooser: { cid: CID, color }, state: newGame(), lastWall: null });
}

async function shareLink() {
  const url = location.href;
  try {
    if (navigator.share) { await navigator.share({ title: '벽바둑2', url }); return; }
  } catch { return; }
  try {
    await navigator.clipboard.writeText(url);
    alert('링크를 복사했습니다. 상대에게 보내세요.');
  } catch {
    prompt('이 링크를 상대에게 보내세요', url);
  }
}

// ---------- 화면 ----------

function draw() {
  if (session.state && session.chooser) {
    startScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    ui.render(session.state, {
      me: me(),
      selected,
      lastWall: session.lastWall,
      connected: net.connected,
      myTurn: myTurn(),
    });
    return;
  }

  gameScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  pickBox.classList.add('hidden');
  lobbySub.textContent = '';

  if (net.error) {
    lobbyMsg.textContent = net.error;
  } else if (!net.role) {
    lobbyMsg.textContent = '연결하는 중…';
  } else if (net.role === 'host') {
    lobbyMsg.textContent = '먼저 들어오셨습니다. 내 색을 고르세요.';
    pickBox.classList.remove('hidden');
    lobbySub.textContent = net.connected
      ? '상대가 들어와 있습니다.'
      : '상대가 아직 들어오지 않았습니다. 아래 버튼으로 링크를 보내세요.';
  } else {
    lobbyMsg.textContent = net.connected
      ? '상대가 색을 고르는 중입니다…'
      : '상대에게 연결하는 중…';
  }
}

for (const btn of document.querySelectorAll('.pick-btn')) {
  btn.addEventListener('click', () => pickColor(btn.dataset.color));
}
document.getElementById('share-btn').addEventListener('click', shareLink);

draw();
