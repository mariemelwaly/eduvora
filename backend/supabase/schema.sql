-- EDUVORA database schema
-- Run this ONCE in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- It is safe to run again (it skips things that already exist).

-- 1) One row per uploaded PDF
create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  file_name     text not null,
  storage_path  text,
  status        text not null default 'processing'
                check (status in ('processing', 'ready', 'failed')),
  created_at    timestamptz not null default now()
);

-- 2) Chapters of a document
create table if not exists public.chapters (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references public.documents(id) on delete cascade,
  title        text not null,
  position     int  not null
);

-- 3) Concepts inside a chapter. quiz is a JSON list of questions:
--    [{ "question": "...", "options": ["A","B","C","D"], "correctIndex": 0, "explanation": "..." }]
create table if not exists public.concepts (
  id          uuid primary key default gen_random_uuid(),
  chapter_id  uuid not null references public.chapters(id) on delete cascade,
  title       text not null,
  summary     text not null,
  quiz        jsonb not null default '[]'::jsonb,
  position    int  not null
);

create index if not exists chapters_document_id_idx on public.chapters(document_id);
create index if not exists concepts_chapter_id_idx  on public.concepts(chapter_id);

-- Security: turn on Row Level Security with NO policies.
-- This blocks the public (anon) key completely. Our backend uses the secret key,
-- which bypasses RLS, so only the backend can read/write these tables.
alter table public.documents enable row level security;
alter table public.chapters  enable row level security;
alter table public.concepts  enable row level security;

-- 4) Private Storage bucket for the uploaded PDFs (max 10 MB, PDF only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pdfs', 'pdfs', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

-- 5) Lessons v2: PDF page numbers and step-by-step lesson content
--    (same as supabase/migrations/002_lessons_v2.sql, for new projects)
alter table public.documents add column if not exists page_count int;
alter table public.chapters  add column if not exists from_page int;
alter table public.chapters  add column if not exists to_page   int;
alter table public.concepts  add column if not exists type      text;
alter table public.concepts  add column if not exists from_page int;
alter table public.concepts  add column if not exists to_page   int;
alter table public.concepts  add column if not exists lesson    jsonb;
notify pgrst, 'reload schema';
