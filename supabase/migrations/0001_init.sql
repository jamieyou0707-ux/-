-- 오답노트 1단계 DB 구조
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여 넣고 Run 하세요. (여러 번 실행해도 안전합니다)

-- 과목
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  color text not null default '#2563eb',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 단원
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, name)
);

-- 오답
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  unit_id uuid references public.units (id) on delete set null,
  title text not null default '',
  source text not null default '',
  solution_text text not null default '',
  my_answer text not null default '',
  correct_answer text not null default '',
  reasons text[] not null default '{}',
  reason_other text not null default '',
  mastered boolean not null default false,
  review_stage integer not null default 0,
  next_review_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 사진 (문제 사진 / 풀이 사진 / 손글씨)
create table if not exists public.note_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null references public.notes (id) on delete cascade,
  kind text not null check (kind in ('problem', 'solution', 'handwriting')),
  storage_path text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists units_subject_idx on public.units (subject_id, sort_order);
create index if not exists notes_subject_idx on public.notes (user_id, subject_id, created_at desc);
create index if not exists note_images_note_idx on public.note_images (note_id, sort_order);

-- 수정 시각 자동 갱신
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- 내 데이터는 나만 (Row Level Security)
alter table public.subjects enable row level security;
alter table public.units enable row level security;
alter table public.notes enable row level security;
alter table public.note_images enable row level security;

do $$
declare t text;
begin
  foreach t in array array['subjects', 'units', 'notes', 'note_images'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- 앱(로그인한 사용자)이 표를 쓸 수 있는 권한
-- (새 Supabase 프로젝트는 SQL로 만든 표에 권한을 자동으로 주지 않습니다)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.subjects, public.units, public.notes, public.note_images to authenticated;

-- 처음 로그인하면 기본 5과목 만들기 (이미 있으면 그대로)
create or replace function public.ensure_default_subjects() returns void
language sql security invoker as $$
  insert into public.subjects (user_id, name, color, sort_order)
  select auth.uid(), d.name, d.color, d.ord
  from (values
    ('국어', '#ef4444', 0),
    ('수학', '#2563eb', 1),
    ('영어', '#16a34a', 2),
    ('과학', '#9333ea', 3),
    ('사회', '#ea580c', 4)
  ) as d(name, color, ord)
  where auth.uid() is not null
    and not exists (select 1 from public.subjects s where s.user_id = auth.uid())
  on conflict (user_id, name) do nothing;
$$;

grant execute on function public.ensure_default_subjects() to authenticated;

-- 사진 저장소 (비공개, 내 폴더만): note-images/<user_id>/...
insert into storage.buckets (id, name, public)
values ('note-images', 'note-images', false)
on conflict (id) do nothing;

drop policy if exists "own note images" on storage.objects;
create policy "own note images" on storage.objects for all to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
