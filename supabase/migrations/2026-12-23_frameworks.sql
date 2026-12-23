-- Frameworks: reusable, ordered steps you can attach to any objection or topic.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once. It only adds; nothing existing is changed or removed.
-- Needs the sales funnel tables (2026-12-06_sales_funnel.sql) to exist already.

create table if not exists public.frameworks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  steps text[] not null default '{}' check (cardinality(steps) <= 20),
  created_at timestamptz not null default now()
);

-- each topic can point at one framework; deleting the framework just unlinks it
alter table public.funnel_skills add column if not exists framework_id uuid references public.frameworks (id) on delete set null;

create index if not exists frameworks_user_idx on public.frameworks (user_id, created_at);
create index if not exists funnel_skills_framework_idx on public.funnel_skills (framework_id);

-- Only the signed-in owner can read or write their own frameworks, like every other table.
alter table public.frameworks enable row level security;
alter table public.frameworks force row level security;
drop policy if exists owner_only on public.frameworks;
create policy owner_only on public.frameworks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.frameworks from anon;
grant select, insert, update, delete on public.frameworks to authenticated;

notify pgrst, 'reload schema';
