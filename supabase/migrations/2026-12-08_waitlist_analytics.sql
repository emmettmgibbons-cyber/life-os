-- Landing page: waitlist signups and first-party analytics events.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once.
--
-- Visitors who are not signed in may only INSERT into these two tables.
-- Nobody can read them through the app's public key: you read them in the
-- SQL Editor (see supabase/queries/funnel.sql), which runs as the database owner.

create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  builds text check (char_length(builds) <= 60),
  would_pay text check (char_length(would_pay) <= 30),
  visitor_id text check (char_length(visitor_id) <= 64),
  utm_source text check (char_length(utm_source) <= 100),
  utm_medium text check (char_length(utm_medium) <= 100),
  utm_campaign text check (char_length(utm_campaign) <= 100),
  referrer text check (char_length(referrer) <= 300),
  created_at timestamptz not null default now()
);

-- one row per email, whatever the capital letters
create unique index if not exists waitlist_email_key on public.waitlist (lower(email));

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  -- signup, checkout_started and paid are reserved for when accounts and payments exist
  name text not null check (name in ('landing_view', 'cta_click', 'waitlist_join', 'signup', 'checkout_started', 'paid')),
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 2000),
  path text check (char_length(path) <= 200),
  utm_source text check (char_length(utm_source) <= 100),
  utm_medium text check (char_length(utm_medium) <= 100),
  utm_campaign text check (char_length(utm_campaign) <= 100),
  referrer text check (char_length(referrer) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_name_idx on public.analytics_events (name, created_at);
create index if not exists analytics_events_visitor_idx on public.analytics_events (visitor_id);

do $$
declare
  t text;
begin
  foreach t in array array['waitlist', 'analytics_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists insert_only on public.%I', t);
    execute format('create policy insert_only on public.%I for insert to anon, authenticated with check (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- insert only, and only these columns (no id, no created_at)
grant insert (email, builds, would_pay, visitor_id, utm_source, utm_medium, utm_campaign, referrer) on public.waitlist to anon, authenticated;
grant insert (name, visitor_id, props, path, utm_source, utm_medium, utm_campaign, referrer) on public.analytics_events to anon, authenticated;

notify pgrst, 'reload schema';
