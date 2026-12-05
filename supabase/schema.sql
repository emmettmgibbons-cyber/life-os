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

-- Lock every table to its owner.
do $$
declare
  t text;
begin
  foreach t in array array['settings', 'holdings', 'income', 'skill_nodes', 'ai_usage', 'ai_changes', 'price_cache']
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
