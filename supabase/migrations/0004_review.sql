-- 간격 복습: 1·3·7·14·30일 간격으로 다시 풀 오답을 정하고, 다시 푼 결과를 기록합니다.
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run 하세요. (여러 번 실행해도 안전합니다)

-- 오답마다 복습 단계(0~4)와 다음 복습일 (0001에서 이미 만든 칸, 없을 때만 추가)
alter table public.notes add column if not exists review_stage integer not null default 0;
alter table public.notes add column if not exists next_review_at date;

-- 이미 있던 오답은 만든 날 다음 날부터 복습 (완료한 것은 제외)
update public.notes
   set next_review_at = (created_at at time zone 'Asia/Seoul')::date + 1
 where next_review_at is null and mastered = false;

create index if not exists notes_due_idx on public.notes (user_id, next_review_at) where mastered = false;

-- 다시 푼 기록
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null references public.notes (id) on delete cascade,
  result text not null check (result in ('correct', 'wrong')),
  mode text not null default 'normal' check (mode in ('normal', 'exam')),
  reviewed_at timestamptz not null default now()
);
create index if not exists reviews_note_idx on public.reviews (note_id, reviewed_at desc);
create index if not exists reviews_user_idx on public.reviews (user_id, reviewed_at desc);

alter table public.reviews enable row level security;
drop policy if exists "own rows" on public.reviews;
create policy "own rows" on public.reviews for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, delete on public.reviews to authenticated;

-- 복습 결과 남기기: 맞으면 다음 간격으로, 또 틀리면 처음(1일)으로.
-- 30일 복습까지 맞으면 완료(mastered). today 는 앱이 보내는 사용자 기기의 오늘 날짜.
drop function if exists public.record_review(uuid, text, date, text);
create function public.record_review(p_note_id uuid, p_result text, p_today date, p_mode text default 'normal')
returns table (review_stage integer, next_review_at date, mastered boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  intervals int[] := array[1, 3, 7, 14, 30];
  cur integer;
begin
  if p_result not in ('correct', 'wrong') then
    raise exception 'bad result';
  end if;

  select n.review_stage into cur from public.notes n where n.id = p_note_id for update;
  if not found then
    raise exception 'note not found';
  end if;

  insert into public.reviews (note_id, result, mode) values (p_note_id, p_result, p_mode);

  if p_result = 'wrong' then
    update public.notes n set review_stage = 0, next_review_at = p_today + intervals[1], mastered = false
     where n.id = p_note_id;
  elsif cur >= 4 then
    update public.notes n set mastered = true, next_review_at = null where n.id = p_note_id;
  else
    update public.notes n set review_stage = cur + 1, next_review_at = p_today + intervals[cur + 2]
     where n.id = p_note_id;
  end if;

  return query select n.review_stage, n.next_review_at, n.mastered from public.notes n where n.id = p_note_id;
end;
$$;

revoke all on function public.record_review(uuid, text, date, text) from public, anon;
grant execute on function public.record_review(uuid, text, date, text) to authenticated;
