-- Life OS database. Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once.
--
-- Single-user app: every table has row level security, and every row belongs to
-- the signed-in owner (user_id = auth.uid()). Nobody else can read or write.

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '',
  ai_budget_usd numeric(10, 2) not null default 100 check (ai_budget_usd >= 0),
  labels jsonb not null default '{}'::jsonb,
  -- data carried over from the earlier, browser-only version of the app
  legacy jsonb,
  updated_at timestamptz not null default now()
);

-- added later: an optional savings goal shown on the Dashboard
alter table public.settings add column if not exists savings_goal numeric(14, 2) check (savings_goal > 0);

create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ticker text not null check (ticker ~ '^[A-Z0-9.\-]{1,12}$'),
  shares numeric(20, 6) not null check (shares > 0),
  buy_date date not null,
  buy_price numeric(20, 6) not null check (buy_price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  date date not null,
  kind text not null check (kind in ('sale', 'other')),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.skill_nodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.skill_nodes (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 400),
  status text not null default 'locked' check (status in ('locked', 'in_progress', 'done')),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- the sales funnel: stages of a face-to-face sale, the skills in each, lines to say and dated notes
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

-- one row per AI request: real token counts and their cost
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  model text not null,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  cost_usd numeric(12, 6) not null check (cost_usd >= 0)
);

-- what the AI changed, with the state before it, so the last change can be undone
create table if not exists public.ai_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  summary text not null,
  before jsonb not null,
  undone boolean not null default false
);

-- cached market data (quotes, daily history, intraday) so the price API is called rarely
create table if not exists public.price_cache (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol text not null,
  kind text not null check (kind in ('quote', 'daily', 'intraday')),
  data jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (user_id, symbol, kind)
);

create index if not exists holdings_user_idx on public.holdings (user_id);
create index if not exists income_user_date_idx on public.income (user_id, date desc);
create index if not exists skill_nodes_user_idx on public.skill_nodes (user_id);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, created_at desc);
create index if not exists ai_changes_user_idx on public.ai_changes (user_id, created_at desc);
create index if not exists funnel_stages_user_idx on public.funnel_stages (user_id, position);
create index if not exists funnel_skills_user_idx on public.funnel_skills (user_id);
create index if not exists funnel_skills_stage_idx on public.funnel_skills (stage_id, sort);
create index if not exists funnel_lines_skill_idx on public.funnel_lines (skill_id, sort);
create index if not exists funnel_lines_user_idx on public.funnel_lines (user_id);
create index if not exists funnel_notes_skill_idx on public.funnel_notes (skill_id, noted_on desc);
create index if not exists funnel_notes_user_idx on public.funnel_notes (user_id);

-- Lock every table to its owner.
do $$
declare
  t text;
begin
  foreach t in array array['settings', 'holdings', 'income', 'skill_nodes', 'ai_usage', 'ai_changes', 'price_cache', 'funnel_stages', 'funnel_skills', 'funnel_lines', 'funnel_notes']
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

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------
create table if not exists public.coach_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists coach_memory_user_idx on public.coach_memory (user_id, created_at);

-- Only the signed-in owner can read or write their own memory, like every other table.
alter table public.coach_memory enable row level security;
alter table public.coach_memory force row level security;
drop policy if exists owner_only on public.coach_memory;
create policy owner_only on public.coach_memory for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.coach_memory from anon;
grant select, insert, update, delete on public.coach_memory to authenticated;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------
-- What the app uses today. The tables above belong to earlier versions and are kept so nothing is lost.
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

-- level: 1 simple, 2 medium, 3 advanced, 4 super advanced (widened below).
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

-- side: 'cold', 'closing', or empty for both
alter table public.frameworks add column if not exists side text check (side in ('cold', 'closing'));
alter table public.cards add column if not exists side text check (side in ('cold', 'closing'));
alter table public.notes add column if not exists side text check (side in ('cold', 'closing'));
-- who the example is about
alter table public.frameworks add column if not exists example text not null default '' check (char_length(example) <= 120);
alter table public.framework_parts add column if not exists goal text not null default '' check (char_length(goal) <= 300);
alter table public.framework_parts add column if not exists example text not null default '' check (char_length(example) <= 10000);
-- level: 1 simple, 2 medium, 3 advanced, 4 super advanced
alter table public.framework_parts drop constraint if exists framework_parts_level_check;
alter table public.framework_parts add constraint framework_parts_level_check check (level between 1 and 4);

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

-- One new table for practice, calls, studios and what owners say.
-- Nothing that already exists is changed. To undo it all: drop table public.sales_log;
create table if not exists public.sales_log (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('try', 'line', 'call', 'studio', 'sales', 'coach')),
  at timestamptz not null,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000)
);
create index if not exists sales_log_user_idx on public.sales_log (user_id, type, at);
alter table public.sales_log enable row level security;
alter table public.sales_log force row level security;
drop policy if exists owner_only on public.sales_log;
create policy owner_only on public.sales_log for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.sales_log from anon;
grant select, insert, update, delete on public.sales_log to authenticated;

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
