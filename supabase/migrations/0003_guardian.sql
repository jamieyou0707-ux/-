-- 보호자 동의 코드: 14세 미만 가입자의 보호자에게 메일로 보낸 동의 코드를 잠시 보관합니다.
-- 앱은 이 표를 직접 읽거나 쓸 수 없고, 서버 함수(guardian-consent)만 씁니다.
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run 하세요. (여러 번 실행해도 안전합니다)

create table if not exists public.guardian_consent_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code_hash text not null,          -- 코드 원문은 저장하지 않음
  expires_at timestamptz not null,
  attempts int not null default 0,  -- 틀린 횟수
  sent_on date not null default current_date,
  sent_count int not null default 0, -- 오늘 보낸 횟수
  last_sent_at timestamptz not null default now()
);

alter table public.guardian_consent_codes enable row level security;
-- 정책을 일부러 만들지 않음: 로그인한 사용자도 접근 불가, 서버 함수만 사용
revoke all on public.guardian_consent_codes from anon, authenticated;

-- 서버 함수(service_role)가 쓸 수 있게 권한 주기 (새 Supabase 프로젝트는 자동으로 안 줌)
grant select, insert, update, delete on public.guardian_consent_codes to service_role;
grant select, update on public.account_profiles to service_role;
