-- =====================================================================
-- 연애해방 3D 상담카페 · Supabase schema
-- 원칙
--   1. DB = 권위(좌석 점유, 방, 메시지, 상담 횟수). 위치/애니메이션은 DB를 거치지 않음(Realtime만).
--   2. 익명성: 클라이언트는 다른 사람의 user_id를 절대 받지 않는다.
--      → 테이블은 본인 행만 select 가능, 다른 사람에게 가는 데이터는 트리거가 정리한 payload로 broadcast.
--   3. 쓰기는 전부 security definer RPC로만 (테이블 직접 insert/update 금지).
-- 전제: 연애해방 Supabase 프로젝트(구글 로그인)를 같이 씀. 앱의 public.profiles는 읽지도 바꾸지도 않음.
--       카페 닉네임은 사이트와 별개 → cafe_profiles.nickname (사이트는 닉네임 없이 '익명의 해방이').
-- =====================================================================

-- ---------- 카페 프로필 (외형 + 들어준 횟수) ----------
create table public.cafe_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  nickname     text check (char_length(btrim(nickname)) between 1 and 12),   -- 카페 전용 닉네임 (null이면 첫 입장 때 설정 화면)
  color        text not null default '#ff8fab',
  hair         text not null default '#4a2f3a',
  listen_count int  not null default 0,          -- finish_session()만 올릴 수 있음
  updated_at   timestamptz not null default now()
);
-- 레벨 = 5회마다 1
create or replace function public.cafe_level(c int) returns int language sql immutable as $$ select c / 5 $$;

-- ---------- 테이블 / 좌석 (고정 데이터 + 점유 상태) ----------
create table public.cafe_tables (
  id    text primary key,                         -- 'q0', 's1', 'e0' … (클라이언트 TABLES 키와 동일)
  floor smallint not null check (floor in (1, 2)),
  kind  text not null check (kind in ('booth','two','four','bar','sofa','quad','massage','eight'))
);
create table public.cafe_seats (
  table_id     text not null references public.cafe_tables(id),
  idx          smallint not null,
  occupant     uuid references auth.users(id) on delete set null,
  role         text check (role in ('talk','listen')),
  title        text check (char_length(title) <= 40),   -- 해방이가 쓴 고민 제목
  heartbeat_at timestamptz,
  primary key (table_id, idx)
);
create unique index cafe_one_seat_per_user on public.cafe_seats(occupant) where occupant is not null;

-- ---------- 대화방 ----------
-- pair  : 칸막이석/2인석 1:1 (해방이 1 + 들어주는 사람 1)
-- group : 4인석 (해방이 1 + 들어주는 사람 3, 4명 모이면 active)
-- sofa  : 2층 소파석 자유 채팅 (테이블마다 1개, 앉은 사람만 선택 참여)
create table public.cafe_rooms (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('pair','group','sofa')),
  table_id   text not null references public.cafe_tables(id),
  topic      text,
  status     text not null default 'waiting' check (status in ('waiting','active','closed')),
  created_at timestamptz not null default now(),
  closed_at  timestamptz
);
create unique index cafe_one_open_room_per_table on public.cafe_rooms(table_id) where status <> 'closed';

create table public.cafe_room_members (
  room_id      uuid not null references public.cafe_rooms(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null check (role in ('talker','listener','free')),
  display_name text not null,                     -- 남에게 보이는 이름: '해방이'(고민 말하는 쪽) 또는 '닉네임 Lv.n'
  joined_at    timestamptz not null default now(),
  left_at      timestamptz,
  primary key (room_id, user_id)
);

create table public.cafe_messages (
  id           bigint generated always as identity primary key,
  room_id      uuid not null references public.cafe_rooms(id) on delete cascade,
  sender_id    uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  body         text not null check (char_length(body) between 1 and 300),
  flagged      boolean not null default false,    -- 욕설/위기 표현 → 운영자 확인
  created_at   timestamptz not null default now()
);
create index on public.cafe_messages(room_id, id);
create index on public.cafe_messages(sender_id, created_at);

-- 상담 1회 인정 기록 (중복 방지)
create table public.cafe_session_credits (
  room_id     uuid not null references public.cafe_rooms(id) on delete cascade,
  listener_id uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (room_id, listener_id)
);

-- ---------- 신고 / 차단 ----------
create table public.cafe_reports (
  id          bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  message_id  bigint references public.cafe_messages(id) on delete set null,
  room_id     uuid references public.cafe_rooms(id) on delete set null,
  reason      text not null check (char_length(reason) <= 200),
  created_at  timestamptz not null default now()
);
create table public.cafe_blocks (                  -- 상대 user_id는 서버만 앎(메시지 id로 차단)
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- =====================================================================
-- RLS: 본인 것만 읽기, 쓰기는 RPC로만
-- =====================================================================
alter table public.cafe_profiles        enable row level security;
alter table public.cafe_tables          enable row level security;
alter table public.cafe_seats           enable row level security;
alter table public.cafe_rooms           enable row level security;
alter table public.cafe_room_members    enable row level security;
alter table public.cafe_messages        enable row level security;
alter table public.cafe_session_credits enable row level security;
alter table public.cafe_reports         enable row level security;
alter table public.cafe_blocks          enable row level security;

create policy "own cafe profile" on public.cafe_profiles for select to authenticated using (user_id = auth.uid());
create policy "update own look"  on public.cafe_profiles for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "create own cafe profile" on public.cafe_profiles for insert to authenticated with check (user_id = auth.uid());
revoke insert, update on public.cafe_profiles from authenticated;
grant insert (user_id, nickname, color, hair) on public.cafe_profiles to authenticated;   -- listen_count는 못 건드림
grant update (nickname, color, hair) on public.cafe_profiles to authenticated;
create policy "tables are public" on public.cafe_tables for select to authenticated using (true);
create policy "own seat"          on public.cafe_seats  for select to authenticated using (occupant = auth.uid());
create policy "my rooms" on public.cafe_rooms for select to authenticated using (
  exists (select 1 from public.cafe_room_members m where m.room_id = cafe_rooms.id and m.user_id = auth.uid()));
create policy "own membership" on public.cafe_room_members for select to authenticated using (user_id = auth.uid());
create policy "own blocks"     on public.cafe_blocks       for select to authenticated using (blocker_id = auth.uid());
-- 메시지 기록(재접속 시 불러오기)은 sender_id 없는 뷰로만
create view public.cafe_room_messages with (security_invoker = false) as
  select m.id, m.room_id, m.display_name, m.body, m.created_at, (m.sender_id = auth.uid()) as mine
  from public.cafe_messages m
  where exists (select 1 from public.cafe_room_members rm
                where rm.room_id = m.room_id and rm.user_id = auth.uid() and rm.left_at is null)
    and not exists (select 1 from public.cafe_blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.sender_id);
grant select on public.cafe_room_messages to authenticated;

-- =====================================================================
-- helpers
-- =====================================================================
create or replace function public.cafe_display_name(p_user uuid, p_role text) returns text
language sql stable security definer set search_path = public as $$
  -- 고민 말하는 쪽(talk)은 닉네임과 상관없이 항상 '해방이'
  select case when p_role = 'talk' then '해방이'
              else coalesce(nullif(btrim(cp.nickname), ''), '익명') || ' Lv.' || public.cafe_level(coalesce(cp.listen_count, 0)) end
  from (select p_user as id) u
  left join public.cafe_profiles cp on cp.user_id = u.id
$$;

-- 맞은편 좌석 (클라이언트 oppositeOf와 같은 규칙: 2인 좌석은 0↔1)
create or replace function public.cafe_opposite(p_idx int) returns int language sql immutable as $$ select case p_idx when 0 then 1 else 0 end $$;

-- 내 방 정리 (자리에서 일어날 때 / 끊겼을 때)
create or replace function public.cafe_leave_rooms(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in update public.cafe_room_members set left_at = now()
           where user_id = p_user and left_at is null returning room_id loop
    -- 1:1/4인석은 누가 나가면 종료, 소파방은 아무도 없을 때 종료
    update public.cafe_rooms set status = 'closed', closed_at = now()
     where id = r.room_id and status <> 'closed'
       and (kind in ('pair','group')
            or not exists (select 1 from public.cafe_room_members where room_id = r.room_id and left_at is null));
  end loop;
end $$;

-- =====================================================================
-- RPC
-- =====================================================================

-- 앉기: 좌석을 원자적으로 차지하고, 좌석 종류에 맞는 방에 넣는다
-- 반환: { ok, room_id, room_status } / { ok:false, reason }
create or replace function public.claim_seat(p_table text, p_idx int, p_role text, p_title text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); t public.cafe_tables; room public.cafe_rooms; n_talk int; n_listen int; opp public.cafe_seats; has_room boolean;
begin
  if me is null then raise exception 'login required'; end if;
  if p_role not in ('talk','listen') then raise exception 'bad role'; end if;
  select * into t from public.cafe_tables where id = p_table;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_table'); end if;

  -- 다른 자리에 앉아 있었다면 먼저 정리
  perform public.leave_seat();

  update public.cafe_seats
     set occupant = me, role = p_role, title = case when p_role = 'talk' then left(p_title, 40) end, heartbeat_at = now()
   where table_id = p_table and idx = p_idx
     and (occupant is null or heartbeat_at < now() - interval '45 seconds');
  if not found then return jsonb_build_object('ok', false, 'reason', 'taken'); end if;

  if t.kind in ('booth','two') then                                     -- 1:1
    select * into opp from public.cafe_seats where table_id = p_table and idx = public.cafe_opposite(p_idx);
    select * into room from public.cafe_rooms where table_id = p_table and status <> 'closed';
    has_room := found;
    if has_room and opp.occupant is not null and opp.role = p_role then
      perform public.leave_seat();                                      -- 같은 역할끼리는 마주 앉을 수 없음
      return jsonb_build_object('ok', false, 'reason', 'same_role');
    elsif has_room and opp.occupant is not null then                    -- 맞은편이 기다리는 중 → 바로 시작
      update public.cafe_rooms set status = 'active', topic = coalesce(topic, left(p_title, 40)) where id = room.id returning * into room;
    elsif opp.occupant is not null and opp.role <> p_role then          -- 맞은편이 앉아 있는데 (이전 상대가 나가서) 방이 없음 → 둘이 새 방
      insert into public.cafe_rooms(kind, table_id, topic, status) values ('pair', p_table, coalesce(opp.title, left(p_title, 40)), 'active') returning * into room;
      insert into public.cafe_room_members(room_id, user_id, role, display_name)
        values (room.id, opp.occupant, case opp.role when 'talk' then 'talker' else 'listener' end, public.cafe_display_name(opp.occupant, opp.role));
    elsif opp.occupant is not null then
      perform public.leave_seat();
      return jsonb_build_object('ok', false, 'reason', 'same_role');
    else                                                                -- 빈 테이블 → 새 방에서 대기
      if has_room then update public.cafe_rooms set status = 'closed', closed_at = now() where id = room.id; end if;
      insert into public.cafe_rooms(kind, table_id, topic) values ('pair', p_table, left(p_title, 40)) returning * into room;
    end if;
    insert into public.cafe_room_members(room_id, user_id, role, display_name)
      values (room.id, me, case p_role when 'talk' then 'talker' else 'listener' end, public.cafe_display_name(me, p_role));

  elsif t.kind = 'four' then                                            -- 4인석: 해방이 1 + 들어주는 사람 3
    select * into room from public.cafe_rooms where table_id = p_table and status <> 'closed';
    if not found then insert into public.cafe_rooms(kind, table_id) values ('group', p_table) returning * into room; end if;
    select count(*) filter (where role = 'talker'), count(*) filter (where role = 'listener')
      into n_talk, n_listen from public.cafe_room_members where room_id = room.id and left_at is null;
    if (p_role = 'talk' and n_talk >= 1) or (p_role = 'listen' and n_listen >= 3) then
      perform public.leave_seat();
      return jsonb_build_object('ok', false, 'reason', 'role_full');
    end if;
    insert into public.cafe_room_members(room_id, user_id, role, display_name)
      values (room.id, me, case p_role when 'talk' then 'talker' else 'listener' end, public.cafe_display_name(me, p_role))
      on conflict (room_id, user_id) do update set left_at = null, joined_at = now();
    update public.cafe_rooms set topic = case when p_role = 'talk' then left(p_title, 40) else topic end,
           status = case when n_talk + n_listen + 1 = 4 then 'active' else status end
     where id = room.id returning * into room;
  end if;                                                               -- 그 외(바/소파/안마/8인석)는 앉기만

  return jsonb_build_object('ok', true, 'room_id', room.id, 'room_status', room.status);
end $$;

-- 일어나기
create or replace function public.leave_seat() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.cafe_leave_rooms(auth.uid());
  update public.cafe_seats set occupant = null, role = null, title = null, heartbeat_at = null where occupant = auth.uid();
end $$;

-- 앉아 있는 동안 20초마다 호출 (45초 넘게 없으면 끊긴 것으로 보고 자리 해제)
create or replace function public.heartbeat() returns void
language sql security definer set search_path = public as $$
  update public.cafe_seats set heartbeat_at = now() where occupant = auth.uid();
$$;

-- 소파석 자유 채팅 참여 (그 소파 테이블에 앉아 있어야 함)
create or replace function public.join_sofa_chat() returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); s public.cafe_seats; room public.cafe_rooms;
begin
  select cs.* into s from public.cafe_seats cs join public.cafe_tables t on t.id = cs.table_id
   where cs.occupant = me and t.kind = 'sofa';
  if not found then raise exception 'not seated at a sofa'; end if;
  select * into room from public.cafe_rooms where table_id = s.table_id and status <> 'closed';
  if not found then insert into public.cafe_rooms(kind, table_id, status) values ('sofa', s.table_id, 'active') returning * into room; end if;
  insert into public.cafe_room_members(room_id, user_id, role, display_name)
    values (room.id, me, 'free', public.cafe_display_name(me, s.role))
    on conflict (room_id, user_id) do update set left_at = null, joined_at = now();
  return room.id;
end $$;

create or replace function public.leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.cafe_room_members set left_at = now() where room_id = p_room and user_id = auth.uid() and left_at is null;
  update public.cafe_rooms set status = 'closed', closed_at = now()
   where id = p_room and status <> 'closed'
     and (kind in ('pair','group') or not exists (select 1 from public.cafe_room_members where room_id = p_room and left_at is null));
end $$;

-- 메시지 보내기 (멤버 확인 + 도배 방지). 반환: 내 메시지 id (내 말풍선 구분용)
create or replace function public.send_message(p_room uuid, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mem public.cafe_room_members; new_id bigint; body text := btrim(p_body);
begin
  select m.* into mem from public.cafe_room_members m join public.cafe_rooms r on r.id = m.room_id
   where m.room_id = p_room and m.user_id = me and m.left_at is null and r.status = 'active';
  if not found then raise exception 'not in an active room'; end if;
  if (select count(*) from public.cafe_messages where sender_id = me and created_at > now() - interval '5 seconds') >= 5 then
    raise exception 'slow down';
  end if;
  insert into public.cafe_messages(room_id, sender_id, display_name, body)
    values (p_room, me, mem.display_name, body) returning id into new_id;
  return new_id;
end $$;

-- 상담 마치기: 들어주는 사람이 2번 이상 답했으면 1회 인정 (방마다 1번)
create or replace function public.finish_session(p_room uuid) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if exists (select 1 from public.cafe_room_members where room_id = p_room and user_id = me and role = 'listener')
     and exists (select 1 from public.cafe_room_members where room_id = p_room and role = 'talker')
     and (select count(*) from public.cafe_messages where room_id = p_room and sender_id = me) >= 2 then
    insert into public.cafe_session_credits(room_id, listener_id) values (p_room, me) on conflict do nothing;
    if found then
      insert into public.cafe_profiles(user_id, listen_count) values (me, 1)
        on conflict (user_id) do update set listen_count = public.cafe_profiles.listen_count + 1, updated_at = now();
    end if;
  end if;
  perform public.leave_seat();
  select listen_count into n from public.cafe_profiles where user_id = me;
  return coalesce(n, 0);
end $$;

create or replace function public.report_message(p_message bigint, p_reason text, p_block boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare msg public.cafe_messages;
begin
  select * into msg from public.cafe_messages where id = p_message;
  if not found or not exists (select 1 from public.cafe_room_members where room_id = msg.room_id and user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  insert into public.cafe_reports(reporter_id, message_id, room_id, reason) values (auth.uid(), p_message, msg.room_id, left(p_reason, 200));
  if p_block and msg.sender_id <> auth.uid() then
    insert into public.cafe_blocks(blocker_id, blocked_id) values (auth.uid(), msg.sender_id) on conflict do nothing;
  end if;
end $$;

revoke execute on function public.cafe_leave_rooms(uuid) from public, anon, authenticated;
revoke execute on function public.cafe_display_name(uuid, text) from public, anon, authenticated;

-- =====================================================================
-- Realtime: 트리거가 정리한 payload만 방 채널로 broadcast (user_id 없음)
-- =====================================================================
create or replace function public.cafe_broadcast_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(
    jsonb_build_object('id', new.id, 'name', new.display_name, 'body', new.body, 'at', new.created_at),
    'message', 'room:' || new.room_id, true);
  return new;
end $$;
create trigger cafe_message_broadcast after insert on public.cafe_messages
  for each row execute function public.cafe_broadcast_message();

create or replace function public.cafe_broadcast_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(
    jsonb_build_object('name', new.display_name, 'role', new.role, 'left', new.left_at is not null),
    'member', 'room:' || new.room_id, true);
  return new;
end $$;
create trigger cafe_member_broadcast after insert or update of left_at on public.cafe_room_members
  for each row execute function public.cafe_broadcast_member();

create or replace function public.cafe_broadcast_room() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or new.topic is distinct from old.topic then
    perform realtime.send(jsonb_build_object('status', new.status, 'topic', new.topic), 'room', 'room:' || new.id, true);
  end if;
  return new;
end $$;
create trigger cafe_room_broadcast after update on public.cafe_rooms
  for each row execute function public.cafe_broadcast_room();

-- 채널 권한 (클라이언트는 channel(topic, { config: { private: true } }))
--   cafe:f1 / cafe:f2  : 로그인한 누구나 presence + broadcast(이동)
--   room:<uuid>        : 그 방 멤버만 (받기 + 입력 중 표시 보내기)
create policy "cafe floor channels" on realtime.messages for select to authenticated
  using (realtime.topic() in ('cafe:f1', 'cafe:f2') and extension in ('broadcast', 'presence'));
create policy "cafe floor channels send" on realtime.messages for insert to authenticated
  with check (realtime.topic() in ('cafe:f1', 'cafe:f2') and extension in ('broadcast', 'presence'));
create policy "cafe room members read" on realtime.messages for select to authenticated
  using (realtime.topic() like 'room:%' and exists (
    select 1 from public.cafe_room_members m
     where m.room_id::text = split_part(realtime.topic(), ':', 2) and m.user_id = auth.uid() and m.left_at is null));
create policy "cafe room members send" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'room:%' and extension = 'broadcast' and exists (
    select 1 from public.cafe_room_members m
     where m.room_id::text = split_part(realtime.topic(), ':', 2) and m.user_id = auth.uid() and m.left_at is null));

-- =====================================================================
-- 끊긴 사람 정리 (pg_cron, 1분마다): 45초 넘게 heartbeat 없는 좌석/방 해제
-- =====================================================================
create or replace function public.cafe_cleanup_stale() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in select occupant from public.cafe_seats where occupant is not null and heartbeat_at < now() - interval '45 seconds' loop
    perform public.cafe_leave_rooms(u);
    update public.cafe_seats set occupant = null, role = null, title = null, heartbeat_at = null where occupant = u;
  end loop;
end $$;
-- select cron.schedule('cafe-cleanup', '* * * * *', 'select public.cafe_cleanup_stale()');

-- =====================================================================
-- seed: 좌석 (클라이언트 TABLES와 1:1)
-- =====================================================================
insert into public.cafe_tables(id, floor, kind) values
  ('b0',1,'booth'),('b1',1,'booth'),('b2',1,'booth'),('b3',1,'booth'),
  ('t0',1,'two'),('t1',1,'two'),('t2',1,'two'),('t3',1,'two'),
  ('q0',1,'four'),('q1',1,'four'),('q2',1,'four'),('q3',1,'four'),
  ('w0',2,'bar'),('s0',2,'sofa'),('s1',2,'sofa'),('s2',2,'sofa'),('s3',2,'sofa'),
  ('q2_0',2,'quad'),('q2_1',2,'quad'),('m0',2,'massage'),('e0',2,'eight');
insert into public.cafe_seats(table_id, idx)
  select t.id, g.i from public.cafe_tables t
  cross join lateral generate_series(0, (case t.kind when 'booth' then 2 when 'two' then 2 when 'massage' then 2
                                                    when 'bar' then 6 when 'eight' then 8 else 4 end) - 1) as g(i);
