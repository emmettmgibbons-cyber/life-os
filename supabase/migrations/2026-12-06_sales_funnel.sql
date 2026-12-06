-- Sales funnel: stages, skills, lines to say and dated notes.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once. It only adds tables; nothing existing is changed
-- or removed (the old skill_nodes table stays as it is).

create table if not exists public.funnel_stages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  purpose text not null default '' check (char_length(purpose) <= 240),
  position integer not null,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create table if not exists public.funnel_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  stage_id uuid not null references public.funnel_stages (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{1,48}$'),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  level smallint not null default 0 check (level between 0 and 5),
  level_updated_at timestamptz,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  unique (stage_id, slug)
);

create table if not exists public.funnel_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_id uuid not null references public.funnel_skills (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 240),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.funnel_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill_id uuid not null references public.funnel_skills (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  noted_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists funnel_stages_user_idx on public.funnel_stages (user_id, position);
create index if not exists funnel_skills_user_idx on public.funnel_skills (user_id);
create index if not exists funnel_skills_stage_idx on public.funnel_skills (stage_id, sort);
create index if not exists funnel_lines_skill_idx on public.funnel_lines (skill_id, sort);
create index if not exists funnel_lines_user_idx on public.funnel_lines (user_id);
create index if not exists funnel_notes_skill_idx on public.funnel_notes (skill_id, noted_on desc);
create index if not exists funnel_notes_user_idx on public.funnel_notes (user_id);

-- Lock every new table to its owner, exactly like the rest of the app.
do $$
declare
  t text;
begin
  foreach t in array array['funnel_stages', 'funnel_skills', 'funnel_lines', 'funnel_notes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists owner_only on public.%I', t);
    execute format(
      'create policy owner_only on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Tell the API layer about the new tables right away.
notify pgrst, 'reload schema';
