// Supabase 연결 레이어 (아직 게임에 연결 안 됨 — 다음 단계에서 NPC 자리를 이걸로 바꿔 끼움)
// 채널 구조는 docs/ARCHITECTURE.md, 테이블/RPC는 supabase/schema.sql 참고.
//
//   cafe:f1 / cafe:f2   presence(누가 어디에, 겉모습, 앉은 자리, 든 음료) + broadcast 'mv'(이동, 초당 10회)
//   room:<uuid>         DB 트리거가 보내는 'message' / 'member' / 'room' + 클라이언트 'typing'
//
// 익명성: presence/broadcast에 user_id를 절대 넣지 않는다. 접속마다 새로 만든 pid만 쓴다.

const MOVE_HZ = 10, HEARTBEAT_MS = 20000;

export function createCafeNet(supabase) {
  const pid = crypto.randomUUID();            // 이번 접속에서만 쓰는 익명 id
  let floorCh = null, roomCh = null, curRoom = null, me = null, lastMove = 0, lastSent = '', hbTimer = 0;
  const on = { peers: () => {}, move: () => {}, message: () => {}, member: () => {}, room: () => {}, typing: () => {} };

  // ---------- 층 채널 ----------
  async function joinFloor(floor, state) {     // state: { name, lv, look:{color,hair}, role, seat, held, title }
    if (floorCh) await supabase.removeChannel(floorCh);
    me = { pid, ...state };
    floorCh = supabase.channel(`cafe:f${floor}`, { config: { private: true, presence: { key: pid }, broadcast: { self: false } } });
    floorCh
      .on('presence', { event: 'sync' }, () => on.peers(Object.values(floorCh.presenceState()).map(a => a[0])))
      .on('broadcast', { event: 'mv' }, ({ payload }) => on.move(payload))
      .subscribe(async status => { if (status === 'SUBSCRIBED') await floorCh.track(me); });
  }
  // 겉모습/자리/음료/제목이 바뀌면 presence만 갱신 (DB 안 거침)
  const updateMe = patch => { if (!floorCh) return; me = { ...me, ...patch }; return floorCh.track(me); };
  // 매 프레임 불러도 됨: 초당 10회 + 실제로 움직였을 때만 보냄
  function sendMove(x, z, ry, y, now = performance.now()) {
    if (!floorCh || now - lastMove < 1000 / MOVE_HZ) return;
    const p = { pid, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), y: +y.toFixed(2) }, key = `${p.x},${p.z},${p.ry},${p.y}`;
    if (key === lastSent) return;
    lastMove = now; lastSent = key;
    floorCh.send({ type: 'broadcast', event: 'mv', payload: p });
  }

  // ---------- 좌석 (DB가 권위: 동시에 앉으면 한 명만 성공) ----------
  async function claimSeat(tableId, idx, role, title = null) {
    const { data, error } = await supabase.rpc('claim_seat', { p_table: tableId, p_idx: idx, p_role: role, p_title: title });
    if (error) throw error;
    if (data.ok) {
      clearInterval(hbTimer); hbTimer = setInterval(() => supabase.rpc('heartbeat'), HEARTBEAT_MS);
      await updateMe({ seat: `${tableId}.${idx}`, title: role === 'talk' ? title : null });
      if (data.room_id) await joinRoom(data.room_id);
    }
    return data;                               // { ok, room_id, room_status } | { ok:false, reason:'taken'|'same_role'|'role_full' }
  }
  async function leaveSeat() {
    clearInterval(hbTimer); await leaveRoomChannel();
    await supabase.rpc('leave_seat'); await updateMe({ seat: null, title: null });
  }

  // ---------- 방 ----------
  async function joinRoom(roomId) {
    await leaveRoomChannel(); curRoom = roomId;
    roomCh = supabase.channel(`room:${roomId}`, { config: { private: true } });
    roomCh
      .on('broadcast', { event: 'message' }, ({ payload }) => on.message(payload))   // { id, name, body, at }
      .on('broadcast', { event: 'member' }, ({ payload }) => on.member(payload))     // { name, role, left }
      .on('broadcast', { event: 'room' }, ({ payload }) => on.room(payload))         // { status, topic }
      .on('broadcast', { event: 'typing' }, () => on.typing())
      .subscribe();
    const { data } = await supabase.from('cafe_room_messages').select('*').eq('room_id', roomId).order('id');
    return { roomId, history: data || [] };    // 재접속 시 이전 대화 (mine으로 내 말풍선 구분)
  }
  async function leaveRoomChannel() { if (roomCh) { await supabase.removeChannel(roomCh); roomCh = null; } }
  const roomId = () => curRoom;
  async function sendMessage(body) {
    const { data, error } = await supabase.rpc('send_message', { p_room: roomId(), p_body: body });
    if (error) throw error;                    // 'slow down' = 도배 방지
    return data;                               // 내 메시지 id → 받은 broadcast의 id와 같으면 내 말풍선
  }
  const sendTyping = () => roomCh && roomCh.send({ type: 'broadcast', event: 'typing', payload: {} });
  async function joinSofaChat() { const { data, error } = await supabase.rpc('join_sofa_chat'); if (error) throw error; return joinRoom(data); }
  async function leaveRoom() { const id = roomId(); await leaveRoomChannel(); curRoom = null; if (id) await supabase.rpc('leave_room', { p_room: id }); }
  async function finishSession() {             // 상담 마치기 → 새 들어준 횟수
    const id = roomId(); clearInterval(hbTimer); await leaveRoomChannel(); curRoom = null;
    const { data } = await supabase.rpc('finish_session', { p_room: id }); await updateMe({ seat: null, title: null });
    return data;
  }
  const report = (messageId, reason, block = false) => supabase.rpc('report_message', { p_message: messageId, p_reason: reason, p_block: block });

  async function disconnect() { clearInterval(hbTimer); await leaveRoomChannel(); if (floorCh) await supabase.removeChannel(floorCh); floorCh = null; }

  return { pid, on, joinFloor, updateMe, sendMove, claimSeat, leaveSeat, joinRoom, sendMessage, sendTyping, joinSofaChat, leaveRoom, finishSession, report, disconnect };
}
