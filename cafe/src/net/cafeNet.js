// Supabase 연결 레이어. 지금은 1층 1:1 자리(칸막이석·2인석)의 자리 잡기 + 채팅에 쓰임 (net/live.js)
// 층 채널(joinFloor): 같은 층 사람들의 presence + 이동 + 좌석 변경 알림('seats') → net/walkers.js, net/live.js
// 채널 구조는 docs/ARCHITECTURE.md, 테이블/RPC는 supabase/schema.sql 참고.
//
//   cafe:f1 / cafe:f2   presence(역할, 겉모습, 1:1 자리에 앉았는지) + broadcast 'mv'(이동, 초당 5회) + 'seats'(DB 트리거)
//   room:<uuid>         DB 트리거가 보내는 'message' / 'member' / 'room' + 클라이언트 'typing'
//
// 익명성: presence/broadcast에 user_id를 절대 넣지 않는다. 접속마다 새로 만든 pid만 쓴다.

const MOVE_HZ = 5, HEARTBEAT_MS = 20000;

export function createCafeNet(supabase) {
  const pid = crypto.randomUUID();            // 이번 접속에서만 쓰는 익명 id
  let floorCh = null, floorReady = false, roomCh = null, curRoom = null, me = null, lastMove = 0, lastSent = '', hbTimer = 0;
  const on = { peers: () => {}, move: () => {}, seats: () => {}, floorJoined: () => {}, message: () => {}, member: () => {}, room: () => {}, typing: () => {} };

  // ---------- 층 채널 ----------
  // 같은 topic으로 channel()을 또 부르면 supabase-js가 기존 채널을 돌려주므로, 층마다 채널은 이것 하나만 씀
  async function joinFloor(floor, state) {     // state: { role, name, lv, color, hair, live, x, z, ry, y }
    await leaveFloor();
    me = { pid, ...state };
    const ch = floorCh = supabase.channel(`cafe:f${floor}`, { config: { private: true, presence: { key: pid }, broadcast: { self: false } } });
    ch
      .on('presence', { event: 'sync' }, () => on.peers(Object.values(ch.presenceState()).map(a => a[0])))
      .on('presence', { event: 'join' }, () => { lastSent = ''; })   // 새로 온 사람에게 내 현재 위치를 한 번 더 보냄
      .on('broadcast', { event: 'mv' }, ({ payload }) => on.move(payload))
      .on('broadcast', { event: 'seats' }, () => on.seats())
      .subscribe(async status => {
        if (status !== 'SUBSCRIBED' || floorCh !== ch) return;
        floorReady = true; await ch.track(me); on.floorJoined();
      });
  }
  async function leaveFloor() {
    const ch = floorCh; floorCh = null; floorReady = false; lastSent = '';
    if (ch) await supabase.removeChannel(ch);
  }
  // 겉모습/자리/음료/제목이 바뀌면 presence만 갱신 (DB 안 거침)
  // 채널 연결 전에는 me만 바꿔 두고, 연결되면 그 값으로 track함 (연결 전 send는 REST로 새어 나가므로 막음)
  const updateMe = patch => { me = { ...me, ...patch }; if (floorCh && floorReady) return floorCh.track(me); };
  // 매 프레임 불러도 됨: 초당 10회 + 실제로 움직였을 때만 보냄
  function sendMove(x, z, ry, y, now = performance.now()) {
    if (!floorCh || !floorReady || now - lastMove < 1000 / MOVE_HZ) return;
    const p = { pid, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), y: +y.toFixed(2) }, key = `${p.x},${p.z},${p.ry},${p.y}`;
    if (key === lastSent) return;
    lastMove = now; lastSent = key;
    floorCh.send({ type: 'broadcast', event: 'mv', payload: p });
  }

  // supabase.rpc()는 await/then을 붙여야 실제로 요청이 나감 (안 붙이면 아무것도 안 보내짐 → 45초 뒤 자리가 끊긴 것으로 처리됨)
  const sendHeartbeat = () => supabase.rpc('heartbeat').then(({ error }) => { if (error) console.warn('[cafe] heartbeat 실패', error); });

  // ---------- 좌석 (DB가 권위: 동시에 앉으면 한 명만 성공) ----------
  async function claimSeat(tableId, idx, role, title = null) {
    const { data, error } = await supabase.rpc('claim_seat', { p_table: tableId, p_idx: idx, p_role: role, p_title: title });
    if (error) throw error;
    if (data.ok) {
      clearInterval(hbTimer); hbTimer = setInterval(sendHeartbeat, HEARTBEAT_MS);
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
    const { data, error } = await supabase.rpc('finish_session', { p_room: id }); await updateMe({ seat: null, title: null });
    if (error) { console.warn('[cafe] 상담 마치기 실패', error); return null; }
    return data;
  }
  const report = (messageId, reason, block = false) => supabase.rpc('report_message', { p_message: messageId, p_reason: reason, p_block: block });

  // 좌석 현황판: 누가 어느 자리에서 기다리는지 (user_id 없음, 002_live_chat.sql)
  async function seatBoard() {
    const { data, error } = await supabase.rpc('cafe_seat_board');
    if (error) { console.warn('[cafe] 좌석 현황을 불러오지 못했어요', error); return null; }
    return data;
  }
  async function disconnect() { clearInterval(hbTimer); await leaveRoomChannel(); await leaveFloor(); }

  return { pid, on, joinFloor, leaveFloor, updateMe, sendMove, claimSeat, leaveSeat, joinRoom, sendMessage, sendTyping, joinSofaChat, leaveRoom, finishSession, report, disconnect, seatBoard, roomId };
}
