-- Dashboard, frameworks, notecards and notes.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once. Your old tables and notes are copied from, never deleted.

create table if not exists public.frameworks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 500),
  created_at timestamptz not null default now()
);
alter table public.frameworks add column if not exists sort integer not null default 0;

-- the parts of a framework, in order: what to say, and a tip on how
create table if not exists public.framework_parts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  framework_id uuid not null references public.frameworks (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  say text not null default '' check (char_length(say) <= 10000),
  tip text not null default '' check (char_length(tip) <= 2000),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- level: 1 simple, 2 advanced, 3 super advanced.
-- replies: [{"they": "...", "you": "..."}], what to say to each way they might answer
alter table public.framework_parts add column if not exists level smallint not null default 1 check (level between 1 and 3);
alter table public.framework_parts add column if not exists replies jsonb not null default '[]' check (jsonb_typeof(replies) = 'array' and length(replies::text) <= 30000);

-- one row per thing worked on per day; the streak is worked out from the days
create table if not exists public.activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('note', 'framework')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, day, kind, item_id)
);

-- notecards: what they say on the front, what you say on the back.
-- level counts right answers in a row, 0 to 3
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  front text not null check (char_length(front) between 1 and 300),
  back text not null default '' check (char_length(back) <= 2000),
  level smallint not null default 0 check (level between 0 and 3),
  practiced_at timestamptz,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.note_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- deleting an area keeps its notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid references public.note_areas (id) on delete set null,
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 50000),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists frameworks_user_idx on public.frameworks (user_id);
create index if not exists framework_parts_user_idx on public.framework_parts (user_id);
create index if not exists framework_parts_framework_idx on public.framework_parts (framework_id, sort);
create index if not exists cards_user_idx on public.cards (user_id);
create index if not exists note_areas_user_idx on public.note_areas (user_id);
create index if not exists notes_user_idx on public.notes (user_id, updated_at desc);
create index if not exists notes_area_idx on public.notes (area_id);

-- Lock every new table to its owner, exactly like the rest of the app.
do $$
declare
  t text;
begin
  foreach t in array array['frameworks', 'framework_parts', 'cards', 'note_areas', 'notes', 'activity']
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

-- Carry over the old sales funnel, once per account: its stages become one
-- framework, and every dated note becomes a note. The old tables are only read.
do $$
declare
  u uuid;
  f uuid;
  a uuid;
  old_name constant text := 'In-person sale (old funnel)';
begin
  if to_regclass('public.funnel_stages') is null then return; end if;
  for u in select distinct user_id from public.funnel_stages loop
    continue when exists (select 1 from public.frameworks where user_id = u and name = old_name);
    insert into public.frameworks (user_id, name, description, sort)
    values (u, old_name, 'Everything from the sales funnel you had before. Keep what is useful, delete the rest.', 100)
    returning id into f;
    insert into public.framework_parts (user_id, framework_id, title, say, tip, sort)
    select u, f, s.name,
      left(coalesce((
        select string_agg(k.name || coalesce(E'\n' || (select string_agg(l.text, E'\n' order by l.sort) from public.funnel_lines l where l.skill_id = k.id), ''), E'\n\n' order by k.sort)
        from public.funnel_skills k where k.stage_id = s.id), ''), 10000),
      s.purpose, s.position
    from public.funnel_stages s where s.user_id = u;

    if exists (select 1 from public.funnel_notes where user_id = u) then
      insert into public.note_areas (user_id, name, sort) values (u, 'From the old funnel', 100) returning id into a;
      insert into public.notes (user_id, area_id, title, body, created_at, updated_at)
      select u, a, k.name, n.text, n.created_at, n.noted_on + time '12:00'
      from public.funnel_notes n join public.funnel_skills k on k.id = n.skill_id where n.user_id = u;
    end if;
    if to_regclass('public.coach_memory') is not null and exists (select 1 from public.coach_memory where user_id = u) then
      insert into public.notes (user_id, title, body)
      select u, 'What the coach remembered about me', string_agg('- ' || text, E'\n' order by created_at) from public.coach_memory where user_id = u;
    end if;
  end loop;
end $$;

-- If you made frameworks in the version before this one, turn their steps into parts.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'frameworks' and column_name = 'steps') then return; end if;
  -- that version allowed shorter names and descriptions
  alter table public.frameworks drop constraint if exists frameworks_name_check, drop constraint if exists frameworks_description_check;
  alter table public.frameworks
    add constraint frameworks_name_check check (char_length(name) between 1 and 120),
    add constraint frameworks_description_check check (char_length(description) <= 500);
  execute $q$
    insert into public.framework_parts (user_id, framework_id, title, say, sort)
    select f.user_id, f.id, left(t.step, 120), case when char_length(t.step) > 120 then t.step else '' end, t.n - 1
    from public.frameworks f, jsonb_array_elements_text(to_jsonb(f.steps)) with ordinality as t(step, n)
    where t.step <> '' and not exists (select 1 from public.framework_parts p where p.framework_id = f.id)
  $q$;
  -- moved, so that running this again cannot bring back parts you deleted
  execute $q$ update public.frameworks set steps = default where cardinality(steps) > 0 $q$;
end $$;

notify pgrst, 'reload schema';
