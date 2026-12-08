-- Subscriptions: open Life OS to other people, each paying monthly through Stripe.
-- Paste this whole file into Supabase > SQL Editor and press Run. Safe to run more than once.
--
-- These tables are written only by the server, with the Supabase secret key
-- (SUPABASE_SECRET_KEY, a server-only setting). Signed-in users can read their
-- own billing row and nothing else here, so nobody can give themselves a plan.

-- One row per user who has started checkout: their Stripe customer and subscription.
create table if not exists public.billing (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  subscription_id text,
  status text,               -- Stripe's subscription status: trialing, active, past_due, canceled, ...
  price_id text,
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  had_trial boolean not null default false,  -- one free trial per account
  updated_at timestamptz not null default now()
);

alter table public.billing enable row level security;
alter table public.billing force row level security;
drop policy if exists read_own on public.billing;
create policy read_own on public.billing for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.billing from anon, authenticated;
grant select on public.billing to authenticated;

-- Stock market data shared by every user, so a ticker held by 100 people is looked up once.
create table if not exists public.market_cache (
  symbol text not null,
  kind text not null check (kind in ('quote', 'daily', 'intraday')),
  data jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (symbol, kind)
);

-- How many price lookups each user caused each day (the free price plan allows 800 a day in total).
create table if not exists public.price_lookups (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

do $$
declare
  t text;
begin
  foreach t in array array['market_cache', 'price_lookups']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    -- no policies: only the server's secret key can read or write these
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- The old per-user price cache is replaced by market_cache.
drop table if exists public.price_cache;

-- AI usage is now recorded by the server only, so it cannot be edited from the browser.
drop policy if exists owner_only on public.ai_usage;
drop policy if exists read_own on public.ai_usage;
create policy read_own on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.ai_usage from authenticated;

notify pgrst, 'reload schema';
