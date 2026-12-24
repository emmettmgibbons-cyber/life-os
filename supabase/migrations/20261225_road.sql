-- Two new tables for My Road: one for weeks, lines, scores and finds, one for voice tapes.
-- Nothing that already exists is changed. To undo it all: drop table public.road_tapes, public.road;
create table if not exists public.road (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('info', 'mode', 'backup', 'skill', 'part', 'month', 'week', 'score', 'find', 'tape')),
  at timestamptz not null,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000)
);
create index if not exists road_user_idx on public.road (user_id, type, at);
create table if not exists public.road_tapes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mime text not null check (length(mime) <= 100),
  data text not null check (length(data) <= 8000000),
  created_at timestamptz not null default now()
);

-- A phone that was offline for a week can't write old words over newer ones.
create or replace function public.road_keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.at < old.at then return null; end if;
  -- a finished week keeps its line, even if another device moves that week without knowing.
  -- Only an undo takes it away, and it has to name that same line.
  if new.type = 'week' then
    if old.data ? 'done' and not new.data ? 'done' and new.data -> 'undid' is distinct from old.data -> 'done' then
      new.data := new.data || jsonb_build_object('done', old.data -> 'done');
    end if;
    new.data := new.data - 'undid';
  end if;
  return new;
end $$;
drop trigger if exists road_keep_newest on public.road;
create trigger road_keep_newest before update on public.road for each row execute function public.road_keep_newest();

do $$ declare t text; begin
  foreach t in array array['road', 'road_tapes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists owner_only on public.%I', t);
    execute format('create policy owner_only on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
