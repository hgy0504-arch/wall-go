// 두 폰 연결 (PeerJS: 무료 공개 중계 서버로 서로를 찾은 뒤 WebRTC로 직접 통신).
// 같은 방 이름의 고정 ID를 먼저 차지한 쪽이 방장(host), 이미 차지돼 있으면 손님(guest)으로 붙는다.
// 규칙과 무관하며, 메시지를 주고받는 일만 한다.

const PREFIX = 'wallgo2-q7x3-';
const GUEST_TIMEOUT = 10000;

/**
 * @param {string} room
 * @param {{onStatus:(s:{role:string|null, connected:boolean, error?:string})=>void,
 *          onOpen:()=>void, onMessage:(msg:any)=>void}} h
 */
export function connect(room, h) {
  const hostId = PREFIX + room.replace(/[^a-zA-Z0-9_-]/g, '');
  let peer = null;
  let conn = null;
  let role = null;
  let guestTimer = null;

  const status = error => h.onStatus({ role, connected: !!(conn && conn.open), error });

  function reset() {
    clearTimeout(guestTimer);
    if (conn) { try { conn.close(); } catch {} }
    if (peer) { try { peer.destroy(); } catch {} }
    conn = null; peer = null; role = null;
  }

  function retry(delay) {
    reset();
    status();
    setTimeout(tryHost, delay);
  }

  function attach(c) {
    conn = c;
    c.on('open', () => {
      clearTimeout(guestTimer);
      status();
      h.onOpen();
    });
    c.on('data', msg => {
      if (msg && msg.type === 'full') {
        reset();
        status('이미 두 명이 게임 중인 방입니다.');
        return;
      }
      h.onMessage(msg);
    });
    c.on('close', () => {
      if (conn !== c) return;
      conn = null;
      status();
      // 손님은 방장이 나가면 처음부터 다시 시도 (방장 ID를 차지하거나, 다시 들어온 방장에게 붙음)
      if (role === 'guest') retry(1500);
    });
    c.on('error', () => {});
  }

  function tryHost() {
    peer = new window.Peer(hostId);
    peer.on('open', () => { role = 'host'; status(); });
    peer.on('connection', c => {
      if (conn && conn.open) {
        c.on('open', () => { c.send({ type: 'full' }); setTimeout(() => c.close(), 500); });
        return;
      }
      if (conn) { try { conn.close(); } catch {} }
      attach(c);
    });
    peer.on('disconnected', () => { if (peer && !peer.destroyed) peer.reconnect(); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') {
        try { peer.destroy(); } catch {}
        tryGuest();
      } else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') {
        status('연결 서버에 접속할 수 없습니다. 다시 시도하는 중…');
        retry(3000);
      }
    });
  }

  function tryGuest() {
    peer = new window.Peer();
    peer.on('open', () => {
      role = 'guest';
      status();
      attach(peer.connect(hostId, { reliable: true }));
      guestTimer = setTimeout(() => {
        if (!(conn && conn.open)) retry(500);
      }, GUEST_TIMEOUT);
    });
    peer.on('error', e => {
      // 방장이 막 나간 경우 등: 다시 방장 자리부터 시도
      if (e.type === 'peer-unavailable') retry(1000);
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') {
        status('연결 서버에 접속할 수 없습니다. 다시 시도하는 중…');
        retry(3000);
      }
    });
  }

  if (!window.Peer) {
    status('연결 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요.');
  } else {
    tryHost();
  }

  return {
    send(msg) { if (conn && conn.open) conn.send(msg); },
    get role() { return role; },
  };
}
