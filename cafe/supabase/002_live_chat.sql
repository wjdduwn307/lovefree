-- =====================================================================
-- 연애해방 3D 상담카페 · 002 실시간 1:1 대화 연결
-- Supabase 대시보드 → SQL Editor에 통째로 붙여넣고 Run. 여러 번 실행해도 안전.
--
-- 1. 대화 내용은 24시간만 보관 후 자동 삭제 (신고 확인 + 들어준 횟수 확인용)
--    신고된 메시지는 신고 기록에 내용·보낸 사람을 따로 남김 (메시지가 지워져도 운영자가 확인 가능)
-- 2. 좌석 현황판: 누가 어느 자리에서 기다리는지 (user_id 없이) → 다른 사람 화면에 캐릭터로 보임
-- 3. 좌석·방이 바뀌면 층 채널(cafe:f1)로 'seats' 알림 → 화면이 현황판을 다시 불러옴
-- 4. 로그인 안 한 사용자(anon)는 카페 함수를 못 부르게 정리
-- =====================================================================

-- ---------- 1. 24시간 보관 ----------
create index if not exists cafe_messages_created_at on public.cafe_messages(created_at);

alter table public.cafe_reports add column if not exists body_snapshot text;
alter table public.cafe_reports add column if not exists sender_name   text;
alter table public.cafe_reports add column if not exists reported_user uuid references auth.users(id) on delete set null;

create or replace function public.cafe_purge_old() returns void
language sql security definer set search_path = public as $$
  -- 끝난 지 24시간 지난 방(메시지·참여자·횟수 인정 기록이 같이 지워짐)과, 24시간 지난 메시지
  delete from public.cafe_rooms where status = 'closed' and closed_at < now() - interval '24 hours';
  delete from public.cafe_messages where created_at < now() - interval '24 hours';
$$;

-- 일어날 때마다 오래된 대화를 정리 (claim_seat도 처음에 leave_seat를 부르므로 자주 실행됨 → pg_cron 없이도 동작)
create or replace function public.leave_seat() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.cafe_leave_rooms(auth.uid());
  update public.cafe_seats set occupant = null, role = null, title = null, heartbeat_at = null where occupant = auth.uid();
  perform public.cafe_purge_old();
end $$;

-- 신고: 메시지 내용과 보낸 사람을 신고 기록에 복사해 둠
create or replace function public.report_message(p_message bigint, p_reason text, p_block boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare msg public.cafe_messages;
begin
  select * into msg from public.cafe_messages where id = p_message;
  if not found or not exists (select 1 from public.cafe_room_members where room_id = msg.room_id and user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  insert into public.cafe_reports(reporter_id, message_id, room_id, reason, body_snapshot, sender_name, reported_user)
    values (auth.uid(), p_message, msg.room_id, left(p_reason, 200), msg.body, msg.display_name, msg.sender_id);
  if p_block and msg.sender_id <> auth.uid() then
    insert into public.cafe_blocks(blocker_id, blocked_id) values (auth.uid(), msg.sender_id) on conflict do nothing;
  end if;
end $$;

-- ---------- 2. 좌석 현황판 (user_id 없음) ----------
-- 고민 말하는 사람(talk)은 제목만, 들어주는 사람(listen)은 닉네임·레벨·겉모습만 공개
create or replace function public.cafe_seat_board()
returns table(table_id text, idx smallint, role text, title text, nickname text, level int, color text, hair text, busy boolean)
language sql stable security definer set search_path = public as $$
  select s.table_id, s.idx, s.role,
         case when s.role = 'talk' then s.title end,
         case when s.role = 'listen' then coalesce(nullif(btrim(cp.nickname), ''), '익명') end,
         case when s.role = 'listen' then public.cafe_level(coalesce(cp.listen_count, 0)) end,
         case when s.role = 'listen' then cp.color end,
         case when s.role = 'listen' then cp.hair end,
         exists (select 1 from public.cafe_rooms r where r.table_id = s.table_id and r.status = 'active')
  from public.cafe_seats s
  left join public.cafe_profiles cp on cp.user_id = s.occupant
  where s.occupant is not null
    and s.occupant <> auth.uid()
    and s.heartbeat_at > now() - interval '45 seconds'
$$;

-- ---------- 3. 좌석·방 변경 알림 ----------
create or replace function public.cafe_broadcast_seats() returns trigger
language plpgsql security definer set search_path = public as $$
declare f smallint;
begin
  select floor into f from public.cafe_tables where id = new.table_id;
  perform realtime.send('{}'::jsonb, 'seats', 'cafe:f' || coalesce(f, 1), true);
  return new;
end $$;

drop trigger if exists cafe_seat_broadcast on public.cafe_seats;
create trigger cafe_seat_broadcast after update on public.cafe_seats
  for each row when (old.occupant is distinct from new.occupant or old.role is distinct from new.role or old.title is distinct from new.title)
  execute function public.cafe_broadcast_seats();

drop trigger if exists cafe_room_seats_broadcast on public.cafe_rooms;
create trigger cafe_room_seats_broadcast after insert or update of status on public.cafe_rooms
  for each row execute function public.cafe_broadcast_seats();

-- ---------- 4. 권한 정리 ----------
-- 로그인한 사용자만 부를 수 있는 함수
revoke execute on function public.claim_seat(text, int, text, text)        from public, anon;
revoke execute on function public.leave_seat()                             from public, anon;
revoke execute on function public.heartbeat()                              from public, anon;
revoke execute on function public.join_sofa_chat()                         from public, anon;
revoke execute on function public.leave_room(uuid)                         from public, anon;
revoke execute on function public.send_message(uuid, text)                 from public, anon;
revoke execute on function public.finish_session(uuid)                     from public, anon;
revoke execute on function public.report_message(bigint, text, boolean)    from public, anon;
revoke execute on function public.cafe_seat_board()                        from public, anon;
grant  execute on function public.claim_seat(text, int, text, text)        to authenticated;
grant  execute on function public.leave_seat()                             to authenticated;
grant  execute on function public.heartbeat()                              to authenticated;
grant  execute on function public.join_sofa_chat()                         to authenticated;
grant  execute on function public.leave_room(uuid)                         to authenticated;
grant  execute on function public.send_message(uuid, text)                 to authenticated;
grant  execute on function public.finish_session(uuid)                     to authenticated;
grant  execute on function public.report_message(bigint, text, boolean)    to authenticated;
grant  execute on function public.cafe_seat_board()                        to authenticated;
-- 내부용 (사용자가 직접 부를 수 없음)
revoke execute on function public.cafe_purge_old()       from public, anon, authenticated;
revoke execute on function public.cafe_cleanup_stale()   from public, anon, authenticated;
revoke execute on function public.cafe_broadcast_seats() from public, anon, authenticated;

-- (선택) pg_cron을 켰다면 1분마다 끊긴 자리 정리 + 오래된 대화 삭제
-- select cron.schedule('cafe-cleanup', '* * * * *', 'select public.cafe_cleanup_stale(); select public.cafe_purge_old();');
