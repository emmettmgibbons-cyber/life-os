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

notify pgrst, 'reload schema';
