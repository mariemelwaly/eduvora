-- EDUVORA migration 002: step-by-step lessons (v2) and PDF page numbers.
-- Run this ONCE in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- It is safe to run again. Old courses keep working (the new columns stay empty for them).

alter table public.documents add column if not exists page_count int;

alter table public.chapters  add column if not exists from_page int;
alter table public.chapters  add column if not exists to_page   int;

-- type: definition | relationship | calculation | procedure | application
-- lesson: { bigIdea, activity, keyPoints, explanation, source } (see backend/src/types/lesson.ts)
alter table public.concepts  add column if not exists type      text;
alter table public.concepts  add column if not exists from_page int;
alter table public.concepts  add column if not exists to_page   int;
alter table public.concepts  add column if not exists lesson    jsonb;

-- Tell the Supabase API about the new columns right away.
notify pgrst, 'reload schema';
