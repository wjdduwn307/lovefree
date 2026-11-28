-- =====================================================================
-- 연애해방 3D 상담카페 · 되돌리기
-- schema.sql로 만든 카페 관련 것만 지운다. 앱 테이블(profiles 등)과 사용자(auth.users)는 건드리지 않음.
-- ⚠ 카페 데이터(카페 프로필·닉네임·상담 횟수·메시지·신고)는 전부 사라짐. 실행 전 백업 권장.
-- 여러 번 실행해도 안전 (if exists).
-- =====================================================================

-- 1. pg_cron 작업 (pg_cron이 켜져 있고 작업이 있을 때만)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'cafe-cleanup';
  end if;
end $$;

-- 2. Realtime 채널 권한
drop policy if exists "cafe floor channels"      on realtime.messages;
drop policy if exists "cafe floor channels send" on realtime.messages;
drop policy if exists "cafe room members read"   on realtime.messages;
drop policy if exists "cafe room members send"   on realtime.messages;

-- 3. 뷰
drop view if exists public.cafe_room_messages;

-- 4. 테이블 (트리거·정책·인덱스는 테이블과 함께 지워짐)
drop table if exists public.cafe_blocks          cascade;
drop table if exists public.cafe_reports         cascade;
drop table if exists public.cafe_session_credits cascade;
drop table if exists public.cafe_messages        cascade;
drop table if exists public.cafe_room_members    cascade;
drop table if exists public.cafe_rooms           cascade;
drop table if exists public.cafe_seats           cascade;
drop table if exists public.cafe_tables          cascade;
drop table if exists public.cafe_profiles        cascade;

-- 5. 함수
drop function if exists public.cafe_cleanup_stale();
drop function if exists public.cafe_broadcast_room();
drop function if exists public.cafe_broadcast_member();
drop function if exists public.cafe_broadcast_message();
drop function if exists public.report_message(bigint, text, boolean);
drop function if exists public.finish_session(uuid);
drop function if exists public.send_message(uuid, text);
drop function if exists public.leave_room(uuid);
drop function if exists public.join_sofa_chat();
drop function if exists public.heartbeat();
drop function if exists public.leave_seat();
drop function if exists public.claim_seat(text, int, text, text);
drop function if exists public.cafe_leave_rooms(uuid);
drop function if exists public.cafe_opposite(int);
drop function if exists public.cafe_display_name(uuid, text);
drop function if exists public.cafe_level(int);

-- 확인: 아무것도 안 나오면 깨끗하게 지워진 것
-- select table_name from information_schema.tables where table_schema = 'public' and table_name like 'cafe\_%';
-- select proname from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'cafe\_%'
--   or proname in ('claim_seat','leave_seat','heartbeat','join_sofa_chat','leave_room','send_message','finish_session','report_message'));
