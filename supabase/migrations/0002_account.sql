-- 회원 탈퇴: 로그인한 사용자가 자기 계정을 지웁니다.
-- 사진 파일은 앱이 먼저 지우고, 이 함수가 계정을 지우면 과목·단원·오답 기록은 연결된 규칙(on delete cascade)으로 함께 지워집니다.
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run 하세요. (여러 번 실행해도 안전합니다)

create or replace function public.delete_my_account() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 약관 동의와 나이 확인 기록 (가입한 사람마다 한 줄)
create table if not exists public.account_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  age_group text not null check (age_group in ('14plus', 'under14')),
  terms_version text not null,
  agreed_at timestamptz not null default now(),
  guardian_name text,
  guardian_email text,
  -- 보호자 동의 상태: 14세 이상은 not_required, 14세 미만은 pending → granted (서버만 바꿀 수 있음)
  guardian_status text not null default 'not_required' check (guardian_status in ('not_required', 'pending', 'granted')),
  guardian_consented_at timestamptz,
  check (age_group = '14plus' or (guardian_email is not null and char_length(guardian_email) > 3))
);

alter table public.account_profiles enable row level security;

drop policy if exists "read own profile" on public.account_profiles;
create policy "read own profile" on public.account_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- 처음 한 번만 만들 수 있고, 보호자 동의 상태는 스스로 'granted'로 넣을 수 없음
drop policy if exists "create own profile" on public.account_profiles;
create policy "create own profile" on public.account_profiles for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and guardian_consented_at is null
    and guardian_status = case when age_group = 'under14' then 'pending' else 'not_required' end
  );

grant select, insert on public.account_profiles to authenticated;
